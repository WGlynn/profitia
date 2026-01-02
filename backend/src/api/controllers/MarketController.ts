import { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { APIError } from '../../middleware/errorHandler';

const prisma = new PrismaClient();

export class MarketController {
  async listMarkets(req: Request, res: Response) {
    const { category, approved, active } = req.query;

    const markets = await prisma.market.findMany({
      where: {
        ...(category && { category: category as string }),
        ...(approved !== undefined && { approved: approved === 'true' }),
        ...(active !== undefined && { active: active === 'true' }),
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ markets });
  }

  async getMarket(req: Request, res: Response) {
    const { id } = req.params;

    const market = await prisma.market.findUnique({
      where: { pandoraMarketId: BigInt(id) },
    });

    if (!market) {
      throw new APIError('Market not found', 404);
    }

    res.json({ market });
  }

  async getPositions(req: Request, res: Response) {
    const { id } = req.params;

    const positions = await prisma.position.findMany({
      where: {
        marketId: BigInt(id),
        closed: false,
      },
      include: {
        trader: {
          select: {
            address: true,
          },
        },
      },
    });

    res.json({ positions });
  }

  async getPrice(req: Request, res: Response) {
    const { id } = req.params;

    // This would integrate with Pandora API to get real-time prices
    // For now, return placeholder
    res.json({
      marketId: id,
      prices: {
        outcome1: '0.5',
        outcome2: '0.5',
      },
      timestamp: new Date().toISOString(),
    });
  }
}
