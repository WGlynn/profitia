import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { logger } from './utils/logger';
import { errorHandler } from './middleware/errorHandler';
import tradersRouter from './api/routes/traders';
import marketsRouter from './api/routes/markets';
import evaluationRouter from './api/routes/evaluation';
import fundedRouter from './api/routes/funded';
import riskRouter from './api/routes/risk';
import statsRouter from './api/routes/stats';

dotenv.config();

const app = express();
const PORT = process.env.API_PORT || 3001;

// Middleware
app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
  credentials: true,
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Request logging
app.use((req, res, next) => {
  logger.info(`${req.method} ${req.path}`, {
    query: req.query,
    body: req.body,
  });
  next();
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// API Routes
app.use('/api/traders', tradersRouter);
app.use('/api/markets', marketsRouter);
app.use('/api/evaluation', evaluationRouter);
app.use('/api/funded', fundedRouter);
app.use('/api/risk', riskRouter);
app.use('/api/stats', statsRouter);

// Error handling
app.use(errorHandler);

// Start server
app.listen(PORT, () => {
  logger.info(`Profitia API server running on port ${PORT}`);
  logger.info(`Environment: ${process.env.NODE_ENV || 'development'}`);
});

export default app;
