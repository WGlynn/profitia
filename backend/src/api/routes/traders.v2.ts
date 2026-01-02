import express from 'express';
import { asyncHandler } from '../../middleware/errorHandler';
import { validate, schemas } from '../../middleware/validation';
import { authenticate, requireOwnership, optionalAuth } from '../../middleware/auth';
import { apiRateLimit, strictRateLimit } from '../../middleware/rateLimit';
import { cacheStrategies } from '../../middleware/cache';
import { TraderController } from '../controllers/TraderController';

const router = express.Router();
const traderController = new TraderController();

/**
 * @route   POST /api/v1/traders/register
 * @desc    Register new trader
 * @access  Public (Rate limited)
 */
router.post(
  '/register',
  strictRateLimit,
  validate(schemas.registerTrader),
  asyncHandler(traderController.register)
);

/**
 * @route   GET /api/v1/traders/:address
 * @desc    Get trader profile
 * @access  Public (Cached)
 */
router.get(
  '/:address',
  apiRateLimit,
  optionalAuth,
  cacheStrategies.profile,
  asyncHandler(traderController.getProfile)
);

/**
 * @route   GET /api/v1/traders/:address/stats
 * @desc    Get trader statistics
 * @access  Public (Cached)
 */
router.get(
  '/:address/stats',
  apiRateLimit,
  cacheStrategies.stats,
  asyncHandler(traderController.getStats)
);

/**
 * @route   GET /api/v1/traders/:address/evaluations
 * @desc    Get trader evaluations
 * @access  Private (Requires ownership or public if trader allows)
 */
router.get(
  '/:address/evaluations',
  apiRateLimit,
  authenticate,
  requireOwnership('address'),
  asyncHandler(traderController.getEvaluations)
);

/**
 * @route   GET /api/v1/traders/:address/positions
 * @desc    Get trader positions
 * @access  Private (Requires ownership)
 */
router.get(
  '/:address/positions',
  apiRateLimit,
  authenticate,
  requireOwnership('address'),
  asyncHandler(traderController.getPositions)
);

/**
 * @route   PUT /api/v1/traders/:address/profile
 * @desc    Update trader profile
 * @access  Private (Requires ownership)
 */
router.put(
  '/:address/profile',
  apiRateLimit,
  authenticate,
  requireOwnership('address'),
  asyncHandler(traderController.updateProfile)
);

export default router;
