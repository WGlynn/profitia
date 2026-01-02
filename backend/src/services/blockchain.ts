import { ethers } from 'ethers';
import { logger } from '../utils/logger';
import ProfitiaABI from '../abis/Profitia.json';
import RiskManagerABI from '../abis/RiskManager.json';
import EvaluationEngineABI from '../abis/EvaluationEngine.json';
import FundedTradingABI from '../abis/FundedTrading.json';

export class BlockchainService {
  private provider: ethers.JsonRpcProvider;
  private profitiaContract: ethers.Contract;
  private riskManagerContract: ethers.Contract;
  private evaluationEngineContract: ethers.Contract;
  private fundedTradingContract: ethers.Contract;

  constructor() {
    const rpcUrl = process.env.ETHEREUM_RPC_URL || 'http://localhost:8545';
    this.provider = new ethers.JsonRpcProvider(rpcUrl);

    const profitiaAddress = process.env.PROFITIA_CONTRACT_ADDRESS!;
    const riskManagerAddress = process.env.RISK_MANAGER_ADDRESS!;
    const evaluationEngineAddress = process.env.EVALUATION_ENGINE_ADDRESS!;
    const fundedTradingAddress = process.env.FUNDED_TRADING_ADDRESS!;

    this.profitiaContract = new ethers.Contract(
      profitiaAddress,
      ProfitiaABI,
      this.provider
    );

    this.riskManagerContract = new ethers.Contract(
      riskManagerAddress,
      RiskManagerABI,
      this.provider
    );

    this.evaluationEngineContract = new ethers.Contract(
      evaluationEngineAddress,
      EvaluationEngineABI,
      this.provider
    );

    this.fundedTradingContract = new ethers.Contract(
      fundedTradingAddress,
      FundedTradingABI,
      this.provider
    );

    logger.info('Blockchain service initialized');
  }

  async getTraderInfo(address: string) {
    try {
      const [status, registeredAt, totalEvaluations, passedEvaluations, fundedAccountId] =
        await this.profitiaContract.getTraderInfo(address);

      return {
        status: Number(status),
        registeredAt: Number(registeredAt),
        totalEvaluations: Number(totalEvaluations),
        passedEvaluations: Number(passedEvaluations),
        fundedAccountId: fundedAccountId.toString(),
      };
    } catch (error) {
      logger.error('Error getting trader info:', error);
      throw error;
    }
  }

  async getEvaluationStatus(evaluationId: bigint) {
    try {
      const [trader, status, currentPnL, totalTrades, tradingDays] =
        await this.evaluationEngineContract.getEvaluationStatus(evaluationId);

      return {
        trader,
        status: Number(status),
        currentPnL: currentPnL.toString(),
        totalTrades: Number(totalTrades),
        tradingDays: Number(tradingDays),
      };
    } catch (error) {
      logger.error('Error getting evaluation status:', error);
      throw error;
    }
  }

  async getFundedAccountDetails(accountId: bigint) {
    try {
      const [trader, allocatedCapital, currentCapital, tier, totalPnL, totalTrades, active] =
        await this.fundedTradingContract.getAccountDetails(accountId);

      return {
        trader,
        allocatedCapital: allocatedCapital.toString(),
        currentCapital: currentCapital.toString(),
        tier: Number(tier),
        totalPnL: totalPnL.toString(),
        totalTrades: Number(totalTrades),
        active,
      };
    } catch (error) {
      logger.error('Error getting funded account details:', error);
      throw error;
    }
  }

  async getRiskMetrics(traderAddress: string) {
    try {
      const [totalExposure, utilizationPct] =
        await this.riskManagerContract.getTraderMetrics(traderAddress);

      return {
        totalExposure: totalExposure.toString(),
        utilizationPct: Number(utilizationPct),
      };
    } catch (error) {
      logger.error('Error getting risk metrics:', error);
      throw error;
    }
  }

  async checkTradeAllowed(
    trader: string,
    marketId: bigint,
    outcomeId: bigint,
    amount: bigint,
    price: bigint
  ) {
    try {
      const [allowed, reason] = await this.riskManagerContract.checkTradeAllowed(
        trader,
        marketId,
        outcomeId,
        amount,
        price
      );

      return { allowed, reason };
    } catch (error) {
      logger.error('Error checking trade allowed:', error);
      throw error;
    }
  }

  async getProtocolStats() {
    try {
      const [totalTraders, totalFundedTraders, firmExposure, paused] =
        await this.profitiaContract.getProtocolStats();

      return {
        totalTraders: Number(totalTraders),
        totalFundedTraders: Number(totalFundedTraders),
        firmExposure: firmExposure.toString(),
        paused,
      };
    } catch (error) {
      logger.error('Error getting protocol stats:', error);
      throw error;
    }
  }

  setupEventListeners() {
    // Listen for trader registrations
    this.profitiaContract.on('TraderRegistered', (trader) => {
      logger.info('Trader registered:', { trader });
    });

    // Listen for evaluation completions
    this.evaluationEngineContract.on(
      'EvaluationCompleted',
      (evaluationId, status, finalPnL) => {
        logger.info('Evaluation completed:', {
          evaluationId: evaluationId.toString(),
          status: Number(status),
          finalPnL: finalPnL.toString(),
        });
      }
    );

    // Listen for trades
    this.fundedTradingContract.on('TradeOpened', (accountId, tradeId, marketId, amount) => {
      logger.info('Trade opened:', {
        accountId: accountId.toString(),
        tradeId: tradeId.toString(),
        marketId: marketId.toString(),
        amount: amount.toString(),
      });
    });

    logger.info('Event listeners set up');
  }
}

export const blockchainService = new BlockchainService();
