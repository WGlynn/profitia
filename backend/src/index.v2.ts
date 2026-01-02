import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { logger } from './utils/logger';
import { errorHandler } from './middleware/errorHandler';
import { monitorRequest, healthCheck } from './middleware/monitoring';
import { apiRateLimit } from './middleware/rateLimit';

// Import v2 routes with middleware
import tradersRouter from './api/routes/traders.v2';
import marketsRouter from './api/routes/markets';
import evaluationRouter from './api/routes/evaluation';
import fundedRouter from './api/routes/funded';
import riskRouter from './api/routes/risk';
import statsRouter from './api/routes/stats';

dotenv.config();

const app = express();
const PORT = process.env.API_PORT || 3001;

// Trust proxy (for rate limiting behind load balancer)
app.set('trust proxy', 1);

// Middleware
app.use(
  cors({
    origin: process.env.CORS_ORIGIN?.split(',') || ['http://localhost:3000'],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Signature', 'X-Timestamp'],
  })
);

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Monitoring
app.use(monitorRequest);

// Request logging (development only)
if (process.env.NODE_ENV !== 'production') {
  app.use((req, res, next) => {
    logger.debug(`${req.method} ${req.path}`, {
      query: req.query,
      body: req.body,
    });
    next();
  });
}

// Health check (no rate limiting)
app.get('/health', healthCheck);
app.get('/ready', async (req, res) => {
  // Readiness check for k8s
  res.json({ status: 'ready' });
});

// Metrics endpoint (authenticated in production)
app.get('/metrics', (req, res) => {
  if (process.env.NODE_ENV === 'production') {
    const token = req.headers.authorization;
    if (token !== `Bearer ${process.env.METRICS_TOKEN}`) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
  }

  const { getMetrics } = require('./middleware/monitoring');
  res.json(getMetrics());
});

// API Routes (v1) with rate limiting
app.use('/api/v1/traders', apiRateLimit, tradersRouter);
app.use('/api/v1/markets', apiRateLimit, marketsRouter);
app.use('/api/v1/evaluation', apiRateLimit, evaluationRouter);
app.use('/api/v1/funded', apiRateLimit, fundedRouter);
app.use('/api/v1/risk', apiRateLimit, riskRouter);
app.use('/api/v1/stats', apiRateLimit, statsRouter);

// Legacy API routes (redirect to v1)
app.use('/api/traders', (req, res, next) => {
  req.url = `/api/v1${req.url}`;
  next();
}, tradersRouter);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    error: {
      message: 'Endpoint not found',
      statusCode: 404,
      path: req.path,
    },
  });
});

// Error handling
app.use(errorHandler);

// Graceful shutdown
const server = app.listen(PORT, () => {
  logger.info(`Profitia API server running on port ${PORT}`);
  logger.info(`Environment: ${process.env.NODE_ENV || 'development'}`);
  logger.info(`CORS enabled for: ${process.env.CORS_ORIGIN || 'http://localhost:3000'}`);
});

// Handle shutdown signals
const shutdown = (signal: string) => {
  logger.info(`${signal} signal received: closing HTTP server`);

  server.close(() => {
    logger.info('HTTP server closed');
    process.exit(0);
  });

  // Force close after 10 seconds
  setTimeout(() => {
    logger.error('Forced shutdown after timeout');
    process.exit(1);
  }, 10000);
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  logger.error('Uncaught exception:', error);
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled rejection at:', promise, 'reason:', reason);
  process.exit(1);
});

export default app;
