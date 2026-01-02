import { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { blockchainService } from '../../services/blockchain';
import { APIError } from '../../middleware/errorHandler';

const prisma = new PrismaClient();

export class EvaluationController {
  async start(req: Request, res: Response) {
    const { address, startingBalance } = req.body;

    if (!address || !startingBalance) {
      throw new APIError('Address and starting balance required', 400);
    }

    const trader = await prisma.trader.findUnique({ where: { address } });

    if (!trader) {
      throw new APIError('Trader not registered', 404);
    }

    // Create evaluation record (on-chain transaction would be handled by frontend)
    const evaluation = await prisma.evaluation.create({
      data: {
        traderId: trader.id,
        evaluationId: BigInt(0), // Would be set after on-chain tx
        startingBalance: BigInt(startingBalance),
        startTime: new Date(),
        endTime: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
      },
    });

    res.status(201).json({ evaluation });
  }

  async executeTrade(req: Request, res: Response) {
    const { evaluationId, marketId, outcomeId, amount, entryPrice, exitPrice, isLong } = req.body;

    const evaluation = await prisma.evaluation.findUnique({
      where: { evaluationId: BigInt(evaluationId) },
    });

    if (!evaluation) {
      throw new APIError('Evaluation not found', 404);
    }

    // Create simulated trade
    const trade = await prisma.simulatedTrade.create({
      data: {
        evaluationId: evaluation.id,
        marketId: BigInt(marketId),
        outcomeId: BigInt(outcomeId),
        amount: BigInt(amount),
        entryPrice: BigInt(entryPrice),
        exitPrice: exitPrice ? BigInt(exitPrice) : null,
        isLong,
        openTime: new Date(),
      },
    });

    res.status(201).json({ trade });
  }

  async getStatus(req: Request, res: Response) {
    const { id } = req.params;

    const evaluation = await prisma.evaluation.findUnique({
      where: { evaluationId: BigInt(id) },
      include: {
        trades: true,
      },
    });

    if (!evaluation) {
      throw new APIError('Evaluation not found', 404);
    }

    // Get on-chain status
    const onChainStatus = await blockchainService.getEvaluationStatus(BigInt(id));

    res.json({
      evaluation: {
        ...evaluation,
        onChain: onChainStatus,
      },
    });
  }

  async getTrades(req: Request, res: Response) {
    const { id } = req.params;

    const evaluation = await prisma.evaluation.findUnique({
      where: { evaluationId: BigInt(id) },
    });

    if (!evaluation) {
      throw new APIError('Evaluation not found', 404);
    }

    const trades = await prisma.simulatedTrade.findMany({
      where: { evaluationId: evaluation.id },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ trades });
  }

  async getPerformance(req: Request, res: Response) {
    const { id } = req.params;

    const evaluation = await prisma.evaluation.findUnique({
      where: { evaluationId: BigInt(id) },
      include: {
        trades: true,
      },
    });

    if (!evaluation) {
      throw new APIError('Evaluation not found', 404);
    }

    const totalTrades = evaluation.trades.length;
    const winningTrades = evaluation.trades.filter((t) => parseFloat(t.pnl.toString()) > 0);

    const performance = {
      totalTrades,
      winRate: totalTrades > 0 ? (winningTrades.length / totalTrades) * 100 : 0,
      currentPnL: evaluation.currentPnL.toString(),
      maxDrawdown: evaluation.maxDrawdown.toString(),
      tradingDays: evaluation.tradingDays,
    };

    res.json({ performance });
  }
}
