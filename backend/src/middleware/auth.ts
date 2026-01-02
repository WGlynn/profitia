import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { ethers } from 'ethers';
import { APIError } from './errorHandler';
import { logger } from '../utils/logger';

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';
const JWT_EXPIRES_IN = '24h';

interface AuthPayload {
  address: string;
  nonce: string;
  timestamp: number;
}

interface JWTPayload {
  address: string;
  iat: number;
  exp: number;
}

/**
 * Extend Express Request type
 */
declare global {
  namespace Express {
    interface Request {
      user?: {
        address: string;
      };
    }
  }
}

/**
 * Generate authentication challenge
 */
export const generateNonce = (): string => {
  return ethers.hexlify(ethers.randomBytes(32));
};

/**
 * Generate authentication message
 */
export const generateAuthMessage = (nonce: string, timestamp: number): string => {
  return `Sign this message to authenticate with Profitia.\n\nNonce: ${nonce}\nTimestamp: ${timestamp}`;
};

/**
 * Verify signature and issue JWT
 */
export const verifySignature = async (
  address: string,
  signature: string,
  nonce: string,
  timestamp: number
): Promise<string> => {
  // Check timestamp (valid for 5 minutes)
  const now = Date.now();
  if (Math.abs(now - timestamp) > 5 * 60 * 1000) {
    throw new APIError('Authentication challenge expired', 401);
  }

  // Verify signature
  const message = generateAuthMessage(nonce, timestamp);
  const recoveredAddress = ethers.verifyMessage(message, signature);

  if (recoveredAddress.toLowerCase() !== address.toLowerCase()) {
    throw new APIError('Invalid signature', 401);
  }

  // Generate JWT
  const token = jwt.sign({ address: address.toLowerCase() }, JWT_SECRET, {
    expiresIn: JWT_EXPIRES_IN,
  });

  return token;
};

/**
 * Authentication middleware
 */
export const authenticate = async (req: Request, res: Response, next: NextFunction) => {
  try {
    // Extract token from header
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new APIError('No authentication token provided', 401);
    }

    const token = authHeader.substring(7);

    // Verify JWT
    const decoded = jwt.verify(token, JWT_SECRET) as JWTPayload;

    // Attach user to request
    req.user = {
      address: decoded.address,
    };

    next();
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      throw new APIError('Invalid authentication token', 401);
    }
    if (error instanceof jwt.TokenExpiredError) {
      throw new APIError('Authentication token expired', 401);
    }
    throw error;
  }
};

/**
 * Optional authentication (doesn't fail if no token)
 */
export const optionalAuth = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const authHeader = req.headers.authorization;

    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7);
      const decoded = jwt.verify(token, JWT_SECRET) as JWTPayload;
      req.user = { address: decoded.address };
    }

    next();
  } catch (error) {
    // Ignore errors, proceed without authentication
    next();
  }
};

/**
 * Require trader ownership
 */
export const requireOwnership = (addressParam: string = 'address') => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      throw new APIError('Authentication required', 401);
    }

    const targetAddress = req.params[addressParam];

    if (!targetAddress) {
      throw new APIError('Address parameter missing', 400);
    }

    if (req.user.address.toLowerCase() !== targetAddress.toLowerCase()) {
      throw new APIError('Unauthorized access', 403);
    }

    next();
  };
};

/**
 * Admin role check
 */
export const requireAdmin = (req: Request, res: Response, next: NextFunction) => {
  if (!req.user) {
    throw new APIError('Authentication required', 401);
  }

  // Check if user is admin (implement your logic)
  const adminAddresses = (process.env.ADMIN_ADDRESSES || '')
    .split(',')
    .map((addr) => addr.toLowerCase());

  if (!adminAddresses.includes(req.user.address.toLowerCase())) {
    throw new APIError('Admin access required', 403);
  }

  next();
};

/**
 * Request signing verification for sensitive operations
 */
export const verifyRequestSignature = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const signature = req.headers['x-signature'] as string;
    const timestamp = req.headers['x-timestamp'] as string;

    if (!signature || !timestamp) {
      throw new APIError('Signature required for this operation', 400);
    }

    if (!req.user) {
      throw new APIError('Authentication required', 401);
    }

    // Check timestamp
    const timestampNum = parseInt(timestamp, 10);
    if (Math.abs(Date.now() - timestampNum) > 60 * 1000) {
      throw new APIError('Request timestamp expired', 401);
    }

    // Create message to verify
    const message = JSON.stringify({
      method: req.method,
      path: req.path,
      body: req.body,
      timestamp: timestampNum,
    });

    const recoveredAddress = ethers.verifyMessage(message, signature);

    if (recoveredAddress.toLowerCase() !== req.user.address.toLowerCase()) {
      throw new APIError('Invalid request signature', 401);
    }

    next();
  } catch (error) {
    if (error instanceof APIError) {
      throw error;
    }
    logger.error('Signature verification error:', error);
    throw new APIError('Signature verification failed', 401);
  }
};
