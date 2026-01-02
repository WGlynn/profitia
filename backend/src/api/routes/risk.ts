import express from 'express';
import { asyncHandler } from '../../middleware/errorHandler';
import { RiskController } from '../controllers/RiskController';

const router = express.Router();
const riskController = new RiskController();

/**
 * @route   GET /api/risk/exposure
 * @desc    Get exposure metrics
 * @access  Public
 */
router.get('/exposure', asyncHandler(riskController.getExposure));

/**
 * @route   GET /api/risk/limits
 * @desc    Get risk limits
 * @access  Public
 */
router.get('/limits', asyncHandler(riskController.getLimits));

/**
 * @route   GET /api/risk/trader/:address
 * @desc    Get trader risk metrics
 * @access  Public
 */
router.get('/trader/:address', asyncHandler(riskController.getTraderRisk));

/**
 * @route   POST /api/risk/check
 * @desc    Check if trade is allowed
 * @access  Public
 */
router.post('/check', asyncHandler(riskController.checkTrade));

export default router;
