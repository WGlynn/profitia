import express from 'express';
import { asyncHandler } from '../../middleware/errorHandler';
import { FundedTradingController } from '../controllers/FundedTradingController';

const router = express.Router();
const fundedController = new FundedTradingController();

/**
 * @route   POST /api/funded/trade
 * @desc    Execute live trade
 * @access  Public
 */
router.post('/trade', asyncHandler(fundedController.executeTrade));

/**
 * @route   POST /api/funded/close
 * @desc    Close trade
 * @access  Public
 */
router.post('/close', asyncHandler(fundedController.closeTrade));

/**
 * @route   GET /api/funded/:accountId/positions
 * @desc    Get funded positions
 * @access  Public
 */
router.get('/:accountId/positions', asyncHandler(fundedController.getPositions));

/**
 * @route   GET /api/funded/:accountId/pnl
 * @desc    Get profit/loss
 * @access  Public
 */
router.get('/:accountId/pnl', asyncHandler(fundedController.getPnL));

/**
 * @route   GET /api/funded/:accountId/history
 * @desc    Get trading history
 * @access  Public
 */
router.get('/:accountId/history', asyncHandler(fundedController.getHistory));

export default router;
