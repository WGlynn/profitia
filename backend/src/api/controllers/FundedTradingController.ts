import { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { blockchainService } from '../../services/blockchain';
import { APIError } from '../../middleware/errorHandler';

const prisma = new PrismaClient();

export class FundedTradingController {
  async executeTrade(req: Request, res: Response) {
    const { accountId, marketId, outcomeId, amount, isLong } = req.body;

    const account = await prisma.fundedAccount.findUnique({
      where: { accountId: BigInt(accountId) },
    });

    if (!account) {
      throw new APIError('Funded account not found', 404);
    }

    // On-chain transaction would be handled by frontend
    // Record position in database
    const position = await prisma.position.create({
      data: {
        traderId: account.traderId,
        fundedAccountId: account.id,
        marketId: BigInt(marketId),
        outcomeId: BigInt(outcomeId),
        amount: BigInt(amount),
        entryPrice: BigInt(0), // Would be set from actual execution
        isLong,
      },
    });

    res.status(201).json({ position });
  }

  async closeTrade(req: Request, res: Response) {
    const { positionId } = req.body;

    const position = await prisma.position.findUnique({
      where: { id: positionId },
    });

    if (!position) {
      throw new APIError('Position not found', 404);
    }

    // Update position as closed
    const updated = await prisma.position.update({
      where: { id: positionId },
      data: {
        closed: true,
        closeTime: new Date(),
      },
    });

    res.json({ position: updated });
  }

  async getPositions(req: Request, res: Response) {
    const { accountId } = req.params;

    const account = await prisma.fundedAccount.findUnique({
      where: { accountId: BigInt(accountId) },
    });

    if (!account) {
      throw new APIError('Funded account not found', 404);
    }

    const positions = await prisma.position.findMany({
      where: {
        fundedAccountId: account.id,
        closed: false,
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ positions });
  }

  async getPnL(req: Request, res: Response) {
    const { accountId } = req.params;

    const onChainData = await blockchainService.getFundedAccountDetails(BigInt(accountId));

    res.json({
      totalPnL: onChainData.totalPnL,
      currentCapital: onChainData.currentCapital,
      allocatedCapital: onChainData.allocatedCapital,
    });
  }

  async getHistory(req: Request, res: Response) {
    const { accountId } = req.params;

    const account = await prisma.fundedAccount.findUnique({
      where: { accountId: BigInt(accountId) },
    });

    if (!account) {
      throw new APIError('Funded account not found', 404);
    }

    const positions = await prisma.position.findMany({
      where: { fundedAccountId: account.id },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ positions });
  }
}
