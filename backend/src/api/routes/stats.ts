import express from 'express';
import { asyncHandler } from '../../middleware/errorHandler';
import { StatsController } from '../controllers/StatsController';

const router = express.Router();
const statsController = new StatsController();

/**
 * @route   GET /api/stats/protocol
 * @desc    Get protocol statistics
 * @access  Public
 */
router.get('/protocol', asyncHandler(statsController.getProtocolStats));

/**
 * @route   GET /api/stats/leaderboard
 * @desc    Get trader leaderboard
 * @access  Public
 */
router.get('/leaderboard', asyncHandler(statsController.getLeaderboard));

/**
 * @route   GET /api/stats/markets
 * @desc    Get market statistics
 * @access  Public
 */
router.get('/markets', asyncHandler(statsController.getMarketStats));

export default router;
