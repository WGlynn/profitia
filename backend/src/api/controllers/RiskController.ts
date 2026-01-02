import { Request, Response } from 'express';
import { blockchainService } from '../../services/blockchain';

export class RiskController {
  async getExposure(req: Request, res: Response) {
    const stats = await blockchainService.getProtocolStats();

    res.json({
      firmTotalExposure: stats.firmExposure,
      totalTraders: stats.totalTraders,
      totalFundedTraders: stats.totalFundedTraders,
    });
  }

  async getLimits(req: Request, res: Response) {
    // Return configured risk limits
    res.json({
      maxTraderExposure: process.env.MAX_TRADER_EXPOSURE || '10000',
      maxMarketExposure: process.env.MAX_MARKET_EXPOSURE || '50000',
      maxFirmExposure: process.env.MAX_FIRM_EXPOSURE || '500000',
      correlationThreshold: process.env.CORRELATION_THRESHOLD || '0.7',
    });
  }

  async getTraderRisk(req: Request, res: Response) {
    const { address } = req.params;

    const metrics = await blockchainService.getRiskMetrics(address);

    res.json({
      address,
      totalExposure: metrics.totalExposure,
      utilizationPct: metrics.utilizationPct,
    });
  }

  async checkTrade(req: Request, res: Response) {
    const { trader, marketId, outcomeId, amount, price } = req.body;

    const result = await blockchainService.checkTradeAllowed(
      trader,
      BigInt(marketId),
      BigInt(outcomeId),
      BigInt(amount),
      BigInt(price)
    );

    res.json(result);
  }
}
