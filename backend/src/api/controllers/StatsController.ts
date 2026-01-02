import { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { blockchainService } from '../../services/blockchain';

const prisma = new PrismaClient();

export class StatsController {
  async getProtocolStats(req: Request, res: Response) {
    const onChainStats = await blockchainService.getProtocolStats();

    const totalEvaluations = await prisma.evaluation.count();
    const passedEvaluations = await prisma.evaluation.count({
      where: { status: 'PASSED' },
    });

    const totalPositions = await prisma.position.count();
    const openPositions = await prisma.position.count({
      where: { closed: false },
    });

    res.json({
      protocol: onChainStats,
      evaluations: {
        total: totalEvaluations,
        passed: passedEvaluations,
        passRate: totalEvaluations > 0 ? (passedEvaluations / totalEvaluations) * 100 : 0,
      },
      positions: {
        total: totalPositions,
        open: openPositions,
      },
    });
  }

  async getLeaderboard(req: Request, res: Response) {
    const topTraders = await prisma.fundedAccount.findMany({
      where: { active: true },
      orderBy: { totalPnL: 'desc' },
      take: 100,
      include: {
        trader: {
          select: {
            address: true,
          },
        },
      },
    });

    res.json({ leaderboard: topTraders });
  }

  async getMarketStats(req: Request, res: Response) {
    const markets = await prisma.market.findMany({
      where: { approved: true, active: true },
    });

    const marketStats = await Promise.all(
      markets.slice(0, 10).map(async (market) => {
        const positions = await prisma.position.count({
          where: { marketId: market.pandoraMarketId },
        });

        return {
          marketId: market.pandoraMarketId.toString(),
          question: market.question,
          liquidity: market.liquidity.toString(),
          positions,
        };
      })
    );

    res.json({ markets: marketStats });
  }
}
