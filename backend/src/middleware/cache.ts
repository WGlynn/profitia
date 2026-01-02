import { Request, Response, NextFunction } from 'express';
import Redis from 'ioredis';
import { logger } from '../utils/logger';

const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');

interface CacheOptions {
  ttl: number; // Time to live in seconds
  keyPrefix?: string;
  vary?: string[]; // Headers to include in cache key
  excludeQuery?: boolean;
}

/**
 * Generate cache key from request
 */
const generateCacheKey = (req: Request, options: CacheOptions): string => {
  const { keyPrefix = 'cache:', vary = [], excludeQuery = false } = options;

  const parts: string[] = [keyPrefix, req.method, req.path];

  // Include query params if not excluded
  if (!excludeQuery && Object.keys(req.query).length > 0) {
    const queryString = new URLSearchParams(req.query as any).toString();
    parts.push(queryString);
  }

  // Include varying headers
  vary.forEach((header) => {
    const value = req.get(header);
    if (value) {
      parts.push(`${header}:${value}`);
    }
  });

  return parts.join(':');
};

/**
 * Cache middleware for GET requests
 */
export const cache = (options: CacheOptions) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    // Only cache GET requests
    if (req.method !== 'GET') {
      return next();
    }

    const key = generateCacheKey(req, options);

    try {
      // Try to get cached response
      const cached = await redis.get(key);

      if (cached) {
        logger.debug(`Cache hit: ${key}`);
        res.setHeader('X-Cache', 'HIT');
        res.setHeader('Content-Type', 'application/json');
        return res.send(JSON.parse(cached));
      }

      logger.debug(`Cache miss: ${key}`);
      res.setHeader('X-Cache', 'MISS');

      // Capture response
      const originalSend = res.send;
      res.send = function (body: any) {
        // Only cache successful responses
        if (res.statusCode === 200) {
          const bodyString = typeof body === 'string' ? body : JSON.stringify(body);

          // Store in cache
          redis
            .setex(key, options.ttl, bodyString)
            .catch((err) => logger.error('Cache set error:', err));
        }

        return originalSend.call(this, body);
      };

      next();
    } catch (error) {
      logger.error('Cache middleware error:', error);
      next(); // Fail open
    }
  };
};

/**
 * Invalidate cache by pattern
 */
export const invalidateCache = async (pattern: string): Promise<number> => {
  try {
    const keys = await redis.keys(pattern);

    if (keys.length === 0) {
      return 0;
    }

    const deleted = await redis.del(...keys);
    logger.info(`Invalidated ${deleted} cache entries matching pattern: ${pattern}`);

    return deleted;
  } catch (error) {
    logger.error('Cache invalidation error:', error);
    return 0;
  }
};

/**
 * Invalidate all cache
 */
export const invalidateAllCache = async (): Promise<void> => {
  try {
    await redis.flushdb();
    logger.info('All cache invalidated');
  } catch (error) {
    logger.error('Cache flush error:', error);
  }
};

/**
 * Predefined cache strategies
 */
export const cacheStrategies = {
  // Short-lived cache for frequently changing data
  short: cache({ ttl: 60, keyPrefix: 'short:' }), // 1 minute

  // Medium cache for moderately changing data
  medium: cache({ ttl: 5 * 60, keyPrefix: 'medium:' }), // 5 minutes

  // Long cache for rarely changing data
  long: cache({ ttl: 60 * 60, keyPrefix: 'long:' }), // 1 hour

  // Market data cache
  market: cache({ ttl: 10, keyPrefix: 'market:' }), // 10 seconds

  // Stats cache
  stats: cache({ ttl: 2 * 60, keyPrefix: 'stats:' }), // 2 minutes

  // Trader profile cache
  profile: cache({ ttl: 5 * 60, keyPrefix: 'profile:' }), // 5 minutes
};

/**
 * Cache warming utility
 */
export const warmCache = async (
  key: string,
  fetcher: () => Promise<any>,
  ttl: number
): Promise<void> => {
  try {
    const data = await fetcher();
    const dataString = JSON.stringify(data);
    await redis.setex(key, ttl, dataString);
    logger.info(`Cache warmed: ${key}`);
  } catch (error) {
    logger.error('Cache warming error:', error);
  }
};

/**
 * Get or set cache pattern
 */
export const getOrSet = async <T>(
  key: string,
  fetcher: () => Promise<T>,
  ttl: number
): Promise<T> => {
  try {
    // Try to get from cache
    const cached = await redis.get(key);

    if (cached) {
      return JSON.parse(cached) as T;
    }

    // Fetch data
    const data = await fetcher();

    // Store in cache
    const dataString = JSON.stringify(data);
    await redis.setex(key, ttl, dataString);

    return data;
  } catch (error) {
    logger.error('Get or set cache error:', error);
    // On error, just fetch data without caching
    return await fetcher();
  }
};
