import express from 'express';
import { asyncHandler } from '../../middleware/errorHandler';
import { EvaluationController } from '../controllers/EvaluationController';

const router = express.Router();
const evaluationController = new EvaluationController();

/**
 * @route   POST /api/evaluation/start
 * @desc    Start evaluation
 * @access  Public
 */
router.post('/start', asyncHandler(evaluationController.start));

/**
 * @route   POST /api/evaluation/trade
 * @desc    Execute simulated trade
 * @access  Public
 */
router.post('/trade', asyncHandler(evaluationController.executeTrade));

/**
 * @route   GET /api/evaluation/:id/status
 * @desc    Get evaluation status
 * @access  Public
 */
router.get('/:id/status', asyncHandler(evaluationController.getStatus));

/**
 * @route   GET /api/evaluation/:id/trades
 * @desc    Get evaluation trades
 * @access  Public
 */
router.get('/:id/trades', asyncHandler(evaluationController.getTrades));

/**
 * @route   GET /api/evaluation/:id/performance
 * @desc    Get evaluation performance metrics
 * @access  Public
 */
router.get('/:id/performance', asyncHandler(evaluationController.getPerformance));

export default router;
