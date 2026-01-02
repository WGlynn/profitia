import { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { blockchainService } from '../../services/blockchain';
import { APIError } from '../../middleware/errorHandler';

const prisma = new PrismaClient();

export class TraderController {
  async register(req: Request, res: Response) {
    const { address } = req.body;

    if (!address) {
      throw new APIError('Address is required', 400);
    }

    // Check if already registered
    const existing = await prisma.trader.findUnique({ where: { address } });

    if (existing) {
      throw new APIError('Trader already registered', 400);
    }

    // Create trader in database
    const trader = await prisma.trader.create({
      data: {
        address,
        status: 'REGISTERED',
      },
    });

    res.status(201).json({ trader });
  }

  async getProfile(req: Request, res: Response) {
    const { address } = req.params;

    const trader = await prisma.trader.findUnique({
      where: { address },
      include: {
        evaluations: {
          orderBy: { createdAt: 'desc' },
          take: 5,
        },
        fundedAccount: true,
      },
    });

    if (!trader) {
      throw new APIError('Trader not found', 404);
    }

    // Get on-chain data
    const onChainInfo = await blockchainService.getTraderInfo(address);

    res.json({
      trader: {
        ...trader,
        onChain: onChainInfo,
      },
    });
  }

  async getStats(req: Request, res: Response) {
    const { address } = req.params;

    const trader = await prisma.trader.findUnique({
      where: { address },
      include: {
        evaluations: true,
        fundedAccount: {
          include: {
            positions: true,
          },
        },
        positions: true,
      },
    });

    if (!trader) {
      throw new APIError('Trader not found', 404);
    }

    const totalEvaluations = trader.evaluations.length;
    const passedEvaluations = trader.evaluations.filter((e) => e.status === 'PASSED').length;
    const totalTrades = trader.positions.length;

    const stats = {
      totalEvaluations,
      passedEvaluations,
      successRate: totalEvaluations > 0 ? (passedEvaluations / totalEvaluations) * 100 : 0,
      totalTrades,
      fundedAccount: trader.fundedAccount
        ? {
            tier: trader.fundedAccount.tier,
            totalPnL: trader.fundedAccount.totalPnL.toString(),
            winRate: this.calculateWinRate(trader.fundedAccount.positions),
          }
        : null,
    };

    res.json({ stats });
  }

  async getEvaluations(req: Request, res: Response) {
    const { address } = req.params;

    const trader = await prisma.trader.findUnique({
      where: { address },
    });

    if (!trader) {
      throw new APIError('Trader not found', 404);
    }

    const evaluations = await prisma.evaluation.findMany({
      where: { traderId: trader.id },
      orderBy: { createdAt: 'desc' },
      include: {
        trades: {
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    res.json({ evaluations });
  }

  async getPositions(req: Request, res: Response) {
    const { address } = req.params;
    const { closed } = req.query;

    const trader = await prisma.trader.findUnique({
      where: { address },
    });

    if (!trader) {
      throw new APIError('Trader not found', 404);
    }

    const positions = await prisma.position.findMany({
      where: {
        traderId: trader.id,
        ...(closed !== undefined && { closed: closed === 'true' }),
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ positions });
  }

  private calculateWinRate(positions: any[]): number {
    if (positions.length === 0) return 0;

    const closedPositions = positions.filter((p) => p.closed);
    if (closedPositions.length === 0) return 0;

    const winningTrades = closedPositions.filter((p) => parseFloat(p.pnl) > 0);
    return (winningTrades.length / closedPositions.length) * 100;
  }
}
