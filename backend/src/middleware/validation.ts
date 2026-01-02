import { Request, Response, NextFunction } from 'express';
import Joi from 'joi';
import { APIError } from './errorHandler';

/**
 * Validation middleware factory
 */
export const validate = (schema: Joi.Schema) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const { error, value } = schema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true,
    });

    if (error) {
      const errors = error.details.map((detail) => ({
        field: detail.path.join('.'),
        message: detail.message,
      }));

      throw new APIError(
        `Validation error: ${errors.map((e) => e.message).join(', ')}`,
        400
      );
    }

    req.body = value;
    next();
  };
};

/**
 * Validation schemas
 */
export const schemas = {
  // Trader schemas
  registerTrader: Joi.object({
    address: Joi.string()
      .pattern(/^0x[a-fA-F0-9]{40}$/)
      .required()
      .messages({
        'string.pattern.base': 'Invalid Ethereum address format',
      }),
  }),

  // Evaluation schemas
  startEvaluation: Joi.object({
    address: Joi.string()
      .pattern(/^0x[a-fA-F0-9]{40}$/)
      .required(),
    startingBalance: Joi.string()
      .pattern(/^\d+$/)
      .required()
      .custom((value, helpers) => {
        const num = BigInt(value);
        if (num < BigInt(1000)) {
          return helpers.error('any.min');
        }
        if (num > BigInt(1000000)) {
          return helpers.error('any.max');
        }
        return value;
      })
      .messages({
        'any.min': 'Starting balance must be at least 1000',
        'any.max': 'Starting balance cannot exceed 1000000',
      }),
  }),

  executeTrade: Joi.object({
    evaluationId: Joi.string().required(),
    marketId: Joi.string()
      .pattern(/^\d+$/)
      .required(),
    outcomeId: Joi.string()
      .pattern(/^\d+$/)
      .required(),
    amount: Joi.string()
      .pattern(/^\d+$/)
      .required(),
    entryPrice: Joi.string()
      .pattern(/^\d+$/)
      .required(),
    exitPrice: Joi.string()
      .pattern(/^\d+$/)
      .optional(),
    isLong: Joi.boolean().required(),
  }),

  // Funded trading schemas
  fundedTrade: Joi.object({
    accountId: Joi.string().required(),
    marketId: Joi.string()
      .pattern(/^\d+$/)
      .required(),
    outcomeId: Joi.string()
      .pattern(/^\d+$/)
      .required(),
    amount: Joi.string()
      .pattern(/^\d+$/)
      .required(),
    isLong: Joi.boolean().required(),
    minReturn: Joi.string()
      .pattern(/^\d+$/)
      .optional(), // Slippage protection
    deadline: Joi.number()
      .integer()
      .min(Math.floor(Date.now() / 1000))
      .optional(), // Front-running protection
  }),

  closeTrade: Joi.object({
    positionId: Joi.string().required(),
    minReturn: Joi.string()
      .pattern(/^\d+$/)
      .optional(),
  }),

  // Risk check schemas
  checkTrade: Joi.object({
    trader: Joi.string()
      .pattern(/^0x[a-fA-F0-9]{40}$/)
      .required(),
    marketId: Joi.string()
      .pattern(/^\d+$/)
      .required(),
    outcomeId: Joi.string()
      .pattern(/^\d+$/)
      .required(),
    amount: Joi.string()
      .pattern(/^\d+$/)
      .required(),
    price: Joi.string()
      .pattern(/^\d+$/)
      .required(),
  }),

  // Query validation
  paginationQuery: Joi.object({
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(100).default(20),
    sortBy: Joi.string().optional(),
    sortOrder: Joi.string().valid('asc', 'desc').default('desc'),
  }),

  addressParam: Joi.object({
    address: Joi.string()
      .pattern(/^0x[a-fA-F0-9]{40}$/)
      .required(),
  }),

  idParam: Joi.object({
    id: Joi.string().required(),
  }),
};

/**
 * Validate Ethereum address
 */
export const isValidAddress = (address: string): boolean => {
  return /^0x[a-fA-F0-9]{40}$/.test(address);
};

/**
 * Validate BigInt string
 */
export const isValidBigInt = (value: string): boolean => {
  try {
    BigInt(value);
    return true;
  } catch {
    return false;
  }
};

/**
 * Sanitize user input to prevent XSS
 */
export const sanitize = (input: string): string => {
  return input
    .replace(/[<>]/g, '')
    .replace(/javascript:/gi, '')
    .trim();
};
