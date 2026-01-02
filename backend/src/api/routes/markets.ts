import express from 'express';
import { asyncHandler } from '../../middleware/errorHandler';
import { MarketController } from '../controllers/MarketController';

const router = express.Router();
const marketController = new MarketController();

/**
 * @route   GET /api/markets
 * @desc    List approved markets
 * @access  Public
 */
router.get('/', asyncHandler(marketController.listMarkets));

/**
 * @route   GET /api/markets/:id
 * @desc    Get market details
 * @access  Public
 */
router.get('/:id', asyncHandler(marketController.getMarket));

/**
 * @route   GET /api/markets/:id/positions
 * @desc    Get market positions
 * @access  Public
 */
router.get('/:id/positions', asyncHandler(marketController.getPositions));

/**
 * @route   GET /api/markets/:id/price
 * @desc    Get market price data
 * @access  Public
 */
router.get('/:id/price', asyncHandler(marketController.getPrice));

export default router;
