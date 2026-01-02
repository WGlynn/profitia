import { Request, Response, NextFunction } from 'express';
import Redis from 'ioredis';
import { APIError } from './errorHandler';
import { logger } from '../utils/logger';

const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');

interface RateLimitOptions {
  windowMs: number; // Time window in milliseconds
  maxRequests: number; // Max requests per window
  keyPrefix?: string;
  skipSuccessfulRequests?: boolean;
  skipFailedRequests?: boolean;
}

/**
 * Redis-based rate limiting middleware
 */
export const rateLimit = (options: RateLimitOptions) => {
  const {
    windowMs,
    maxRequests,
    keyPrefix = 'ratelimit:',
    skipSuccessfulRequests = false,
    skipFailedRequests = false,
  } = options;

  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      // Generate key from IP or authenticated user
      const identifier = req.ip || req.connection.remoteAddress || 'unknown';
      const key = `${keyPrefix}${identifier}`;

      // Get current count
      const current = await redis.get(key);
      const count = current ? parseInt(current, 10) : 0;

      // Check if limit exceeded
      if (count >= maxRequests) {
        throw new APIError('Rate limit exceeded. Please try again later.', 429);
      }

      // Increment counter
      const newCount = await redis.incr(key);

      // Set expiry on first request
      if (newCount === 1) {
        await redis.pexpire(key, windowMs);
      }

      // Set rate limit headers
      const ttl = await redis.pttl(key);
      const remaining = Math.max(0, maxRequests - newCount);

      res.setHeader('X-RateLimit-Limit', maxRequests.toString());
      res.setHeader('X-RateLimit-Remaining', remaining.toString());
      res.setHeader('X-RateLimit-Reset', (Date.now() + ttl).toString());

      // Handle response
      const originalSend = res.send;
      res.send = function (body: any) {
        const statusCode = res.statusCode;

        // Decrement on skip conditions
        if (
          (skipSuccessfulRequests && statusCode < 400) ||
          (skipFailedRequests && statusCode >= 400)
        ) {
          redis.decr(key).catch((err) => logger.error('Redis decr error:', err));
        }

        return originalSend.call(this, body);
      };

      next();
    } catch (error) {
      if (error instanceof APIError) {
        throw error;
      }
      logger.error('Rate limit error:', error);
      next(); // Fail open - don't block requests if Redis is down
    }
  };
};

/**
 * Sliding window rate limiter (more accurate)
 */
export const slidingWindowRateLimit = (options: RateLimitOptions) => {
  const { windowMs, maxRequests, keyPrefix = 'sliding:' } = options;

  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const identifier = req.ip || req.connection.remoteAddress || 'unknown';
      const key = `${keyPrefix}${identifier}`;
      const now = Date.now();
      const windowStart = now - windowMs;

      // Remove old entries
      await redis.zremrangebyscore(key, '-inf', windowStart);

      // Count requests in window
      const count = await redis.zcard(key);

      if (count >= maxRequests) {
        throw new APIError('Rate limit exceeded. Please try again later.', 429);
      }

      // Add current request
      await redis.zadd(key, now, `${now}-${Math.random()}`);
      await redis.pexpire(key, windowMs);

      // Set headers
      const remaining = Math.max(0, maxRequests - count - 1);
      res.setHeader('X-RateLimit-Limit', maxRequests.toString());
      res.setHeader('X-RateLimit-Remaining', remaining.toString());

      next();
    } catch (error) {
      if (error instanceof APIError) {
        throw error;
      }
      logger.error('Sliding window rate limit error:', error);
      next();
    }
  };
};

/**
 * Rate limit by trader address (for authenticated endpoints)
 */
export const traderRateLimit = (maxPerMinute: number = 60) => {
  return rateLimit({
    windowMs: 60 * 1000, // 1 minute
    maxRequests: maxPerMinute,
    keyPrefix: 'trader:',
  });
};

/**
 * Strict rate limit for sensitive operations
 */
export const strictRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  maxRequests: 5,
  keyPrefix: 'strict:',
});

/**
 * Default API rate limit
 */
export const apiRateLimit = slidingWindowRateLimit({
  windowMs: 60 * 1000, // 1 minute
  maxRequests: 100,
  keyPrefix: 'api:',
});
