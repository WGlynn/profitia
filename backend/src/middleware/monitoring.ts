import { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger';
import Redis from 'ioredis';

const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');

interface Metrics {
  requests: number;
  errors: number;
  responseTime: number[];
  statusCodes: Record<number, number>;
}

const metrics: Metrics = {
  requests: 0,
  errors: 0,
  responseTime: [],
  statusCodes: {},
};

/**
 * Request monitoring middleware
 */
export const monitorRequest = (req: Request, res: Response, next: NextFunction) => {
  const startTime = Date.now();

  // Increment request counter
  metrics.requests++;

  // Capture response
  res.on('finish', () => {
    const duration = Date.now() - startTime;

    // Record response time
    metrics.responseTime.push(duration);
    if (metrics.responseTime.length > 1000) {
      metrics.responseTime.shift(); // Keep last 1000
    }

    // Record status code
    const statusCode = res.statusCode;
    metrics.statusCodes[statusCode] = (metrics.statusCodes[statusCode] || 0) + 1;

    // Record error
    if (statusCode >= 400) {
      metrics.errors++;
    }

    // Log slow requests
    if (duration > 1000) {
      logger.warn('Slow request detected', {
        method: req.method,
        path: req.path,
        duration,
        statusCode,
      });
    }

    // Store metrics in Redis for aggregation
    const metricsKey = `metrics:${new Date().toISOString().split('T')[0]}`;
    redis
      .hincrby(metricsKey, 'requests', 1)
      .then(() => redis.hincrby(metricsKey, `status_${statusCode}`, 1))
      .then(() => redis.hset(metricsKey, 'last_response_time', duration))
      .then(() => redis.expire(metricsKey, 7 * 24 * 60 * 60)) // Keep for 7 days
      .catch((err) => logger.error('Metrics storage error:', err));
  });

  next();
};

/**
 * Get current metrics
 */
export const getMetrics = () => {
  const avgResponseTime =
    metrics.responseTime.length > 0
      ? metrics.responseTime.reduce((a, b) => a + b, 0) / metrics.responseTime.length
      : 0;

  const p95ResponseTime = calculatePercentile(metrics.responseTime, 95);
  const p99ResponseTime = calculatePercentile(metrics.responseTime, 99);

  return {
    requests: metrics.requests,
    errors: metrics.errors,
    errorRate: metrics.requests > 0 ? (metrics.errors / metrics.requests) * 100 : 0,
    avgResponseTime: Math.round(avgResponseTime),
    p95ResponseTime,
    p99ResponseTime,
    statusCodes: metrics.statusCodes,
    uptime: process.uptime(),
    memory: process.memoryUsage(),
  };
};

/**
 * Calculate percentile
 */
function calculatePercentile(arr: number[], percentile: number): number {
  if (arr.length === 0) return 0;

  const sorted = [...arr].sort((a, b) => a - b);
  const index = Math.ceil((percentile / 100) * sorted.length) - 1;

  return sorted[index] || 0;
}

/**
 * Reset metrics
 */
export const resetMetrics = () => {
  metrics.requests = 0;
  metrics.errors = 0;
  metrics.responseTime = [];
  metrics.statusCodes = {};
};

/**
 * Health check endpoint handler
 */
export const healthCheck = async (req: Request, res: Response) => {
  const health = {
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    metrics: getMetrics(),
    dependencies: await checkDependencies(),
  };

  const isHealthy = Object.values(health.dependencies).every((dep: any) => dep.healthy);

  res.status(isHealthy ? 200 : 503).json(health);
};

/**
 * Check external dependencies
 */
async function checkDependencies() {
  const dependencies: Record<string, any> = {};

  // Check Redis
  try {
    await redis.ping();
    dependencies.redis = { healthy: true, latency: 0 };
  } catch (error) {
    dependencies.redis = { healthy: false, error: 'Connection failed' };
  }

  // Check Database (would integrate with Prisma)
  dependencies.database = { healthy: true }; // Implement actual check

  // Check Blockchain RPC
  dependencies.blockchain = { healthy: true }; // Implement actual check

  return dependencies;
}

/**
 * Circuit breaker pattern
 */
class CircuitBreaker {
  private failures = 0;
  private lastFailureTime = 0;
  private state: 'CLOSED' | 'OPEN' | 'HALF_OPEN' = 'CLOSED';

  constructor(
    private threshold: number = 5,
    private timeout: number = 60000 // 1 minute
  ) {}

  async execute<T>(fn: () => Promise<T>): Promise<T> {
    if (this.state === 'OPEN') {
      if (Date.now() - this.lastFailureTime > this.timeout) {
        this.state = 'HALF_OPEN';
      } else {
        throw new Error('Circuit breaker is OPEN');
      }
    }

    try {
      const result = await fn();

      if (this.state === 'HALF_OPEN') {
        this.state = 'CLOSED';
        this.failures = 0;
      }

      return result;
    } catch (error) {
      this.failures++;
      this.lastFailureTime = Date.now();

      if (this.failures >= this.threshold) {
        this.state = 'OPEN';
        logger.error('Circuit breaker opened', { failures: this.failures });
      }

      throw error;
    }
  }

  getState() {
    return this.state;
  }

  reset() {
    this.state = 'CLOSED';
    this.failures = 0;
    this.lastFailureTime = 0;
  }
}

export const circuitBreaker = new CircuitBreaker();

/**
 * Alert on critical metrics
 */
export const checkAlerts = () => {
  const currentMetrics = getMetrics();

  // High error rate
  if (currentMetrics.errorRate > 10) {
    logger.error('HIGH ERROR RATE ALERT', { errorRate: currentMetrics.errorRate });
  }

  // Slow response time
  if (currentMetrics.p95ResponseTime > 2000) {
    logger.warn('SLOW RESPONSE TIME ALERT', { p95: currentMetrics.p95ResponseTime });
  }

  // High memory usage
  const memoryUsage = (currentMetrics.memory.heapUsed / currentMetrics.memory.heapTotal) * 100;
  if (memoryUsage > 90) {
    logger.error('HIGH MEMORY USAGE ALERT', { usage: memoryUsage });
  }
};

// Check alerts every minute
setInterval(checkAlerts, 60000);
