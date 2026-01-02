import express from 'express';
import { asyncHandler } from '../../middleware/errorHandler';
import { TraderController } from '../controllers/TraderController';

const router = express.Router();
const traderController = new TraderController();

/**
 * @route   POST /api/traders/register
 * @desc    Register new trader
 * @access  Public
 */
router.post('/register', asyncHandler(traderController.register));

/**
 * @route   GET /api/traders/:address
 * @desc    Get trader profile
 * @access  Public
 */
router.get('/:address', asyncHandler(traderController.getProfile));

/**
 * @route   GET /api/traders/:address/stats
 * @desc    Get trader statistics
 * @access  Public
 */
router.get('/:address/stats', asyncHandler(traderController.getStats));

/**
 * @route   GET /api/traders/:address/evaluations
 * @desc    Get trader evaluations
 * @access  Public
 */
router.get('/:address/evaluations', asyncHandler(traderController.getEvaluations));

/**
 * @route   GET /api/traders/:address/positions
 * @desc    Get trader positions
 * @access  Public
 */
router.get('/:address/positions', asyncHandler(traderController.getPositions));

export default router;
