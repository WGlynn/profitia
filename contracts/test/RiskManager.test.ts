import { expect } from 'chai';
import { ethers } from 'hardhat';
import { SignerWithAddress } from '@nomicfoundation/hardhat-ethers/signers';
import { loadFixture } from '@nomicfoundation/hardhat-network-helpers';

describe('RiskManager - Comprehensive Tests', function () {
  async function deployRiskManagerFixture() {
    const [owner, trader1, trader2, admin] = await ethers.getSigners();

    const RiskManager = await ethers.getContractFactory('RiskManager');
    const riskManager = await RiskManager.deploy(
      ethers.parseEther('10000'), // maxTraderExposure
      ethers.parseEther('50000'), // maxMarketExposure
      ethers.parseEther('25000'), // maxOutcomeExposure
      ethers.parseEther('500000'), // maxFirmExposure
      ethers.parseEther('0.7') // correlationThreshold
    );

    const TRADER_ROLE = await riskManager.TRADER_ROLE();
    await riskManager.grantRole(TRADER_ROLE, owner.address);

    return { riskManager, owner, trader1, trader2, admin, TRADER_ROLE };
  }

  describe('Deployment', function () {
    it('Should set correct exposure limits', async function () {
      const { riskManager } = await loadFixture(deployRiskManagerFixture);

      const limits = await riskManager.limits();
      expect(limits.maxTraderExposure).to.equal(ethers.parseEther('10000'));
      expect(limits.maxMarketExposure).to.equal(ethers.parseEther('50000'));
      expect(limits.maxFirmExposure).to.equal(ethers.parseEther('500000'));
    });

    it('Should grant roles correctly', async function () {
      const { riskManager, owner } = await loadFixture(deployRiskManagerFixture);

      const hasAdminRole = await riskManager.hasRole(
        await riskManager.DEFAULT_ADMIN_ROLE(),
        owner.address
      );

      expect(hasAdminRole).to.be.true;
    });
  });

  describe('Trade Validation', function () {
    it('Should allow trades within limits', async function () {
      const { riskManager, trader1 } = await loadFixture(deployRiskManagerFixture);

      const [allowed, reason] = await riskManager.checkTradeAllowed(
        trader1.address,
        1, // marketId
        1, // outcomeId
        ethers.parseEther('1000'), // amount
        ethers.parseEther('0.5') // price
      );

      expect(allowed).to.be.true;
      expect(reason).to.equal('');
    });

    it('Should reject trades exceeding trader limit', async function () {
      const { riskManager, trader1 } = await loadFixture(deployRiskManagerFixture);

      const [allowed, reason] = await riskManager.checkTradeAllowed(
        trader1.address,
        1,
        1,
        ethers.parseEther('50000'), // Exceeds trader limit
        ethers.parseEther('0.5')
      );

      expect(allowed).to.be.false;
      expect(reason).to.equal('Trader exposure limit exceeded');
    });

    it('Should reject trades exceeding market limit', async function () {
      const { riskManager, trader1, TRADER_ROLE } = await loadFixture(
        deployRiskManagerFixture
      );

      // Record large position first
      await riskManager.recordPosition(
        trader1.address,
        1,
        1,
        ethers.parseEther('40000'),
        ethers.parseEther('0.5'),
        true
      );

      // Try to add more
      const [allowed, reason] = await riskManager.checkTradeAllowed(
        trader1.address,
        1,
        1,
        ethers.parseEther('30000'),
        ethers.parseEther('0.5')
      );

      expect(allowed).to.be.false;
      expect(reason).to.equal('Market exposure limit exceeded');
    });

    it('Should reject trades when kill switch active', async function () {
      const { riskManager, trader1 } = await loadFixture(deployRiskManagerFixture);

      await riskManager.activateKillSwitch('Emergency');

      const [allowed, reason] = await riskManager.checkTradeAllowed(
        trader1.address,
        1,
        1,
        ethers.parseEther('1000'),
        ethers.parseEther('0.5')
      );

      expect(allowed).to.be.false;
      expect(reason).to.equal('Global kill switch active');
    });

    it('Should reject trades when market halted', async function () {
      const { riskManager, trader1 } = await loadFixture(deployRiskManagerFixture);

      await riskManager.haltMarket(1, 'Oracle dispute');

      const [allowed, reason] = await riskManager.checkTradeAllowed(
        trader1.address,
        1,
        1,
        ethers.parseEther('1000'),
        ethers.parseEther('0.5')
      );

      expect(allowed).to.be.false;
      expect(reason).to.equal('Market halted');
    });
  });

  describe('Position Management', function () {
    it('Should record positions correctly', async function () {
      const { riskManager, trader1 } = await loadFixture(deployRiskManagerFixture);

      await riskManager.recordPosition(
        trader1.address,
        1,
        1,
        ethers.parseEther('1000'),
        ethers.parseEther('0.5'),
        true
      );

      const exposure = await riskManager.traderExposure(trader1.address);
      expect(exposure).to.equal(ethers.parseEther('500')); // 1000 * 0.5
    });

    it('Should close positions correctly', async function () {
      const { riskManager, trader1 } = await loadFixture(deployRiskManagerFixture);

      await riskManager.recordPosition(
        trader1.address,
        1,
        1,
        ethers.parseEther('1000'),
        ethers.parseEther('0.5'),
        true
      );

      await riskManager.closePosition(
        trader1.address,
        1,
        1,
        ethers.parseEther('1000'),
        ethers.parseEther('0.5')
      );

      const exposure = await riskManager.traderExposure(trader1.address);
      expect(exposure).to.equal(0);
    });

    it('Should track firm-wide exposure', async function () {
      const { riskManager, trader1, trader2 } = await loadFixture(deployRiskManagerFixture);

      await riskManager.recordPosition(
        trader1.address,
        1,
        1,
        ethers.parseEther('1000'),
        ethers.parseEther('0.5'),
        true
      );

      await riskManager.recordPosition(
        trader2.address,
        2,
        1,
        ethers.parseEther('2000'),
        ethers.parseEther('0.6'),
        true
      );

      const firmExposure = await riskManager.firmTotalExposure();
      const expected = ethers.parseEther('500') + ethers.parseEther('1200'); // 1000*0.5 + 2000*0.6
      expect(firmExposure).to.equal(expected);
    });
  });

  describe('Correlation Controls', function () {
    it('Should set correlation between markets', async function () {
      const { riskManager } = await loadFixture(deployRiskManagerFixture);

      await riskManager.setCorrelation(1, 2, ethers.parseEther('0.8'));

      const correlation = await riskManager.correlationMatrix(1, 2);
      expect(correlation).to.equal(ethers.parseEther('0.8'));
    });

    it('Should calculate correlated exposure', async function () {
      const { riskManager, trader1 } = await loadFixture(deployRiskManagerFixture);

      // Set high correlation
      await riskManager.setCorrelation(1, 2, ethers.parseEther('0.9'));

      // Record positions in both markets
      await riskManager.recordPosition(
        trader1.address,
        1,
        1,
        ethers.parseEther('10000'),
        ethers.parseEther('0.5'),
        true
      );

      await riskManager.recordPosition(
        trader1.address,
        2,
        1,
        ethers.parseEther('10000'),
        ethers.parseEther('0.5'),
        true
      );

      const corrExposure = await riskManager.checkCorrelatedExposure(1, 2);
      expect(corrExposure).to.be.greaterThan(0);
    });
  });

  describe('Admin Functions', function () {
    it('Should update exposure limits', async function () {
      const { riskManager } = await loadFixture(deployRiskManagerFixture);

      await riskManager.updateLimits(
        ethers.parseEther('20000'),
        ethers.parseEther('100000'),
        ethers.parseEther('50000'),
        ethers.parseEther('1000000')
      );

      const limits = await riskManager.limits();
      expect(limits.maxTraderExposure).to.equal(ethers.parseEther('20000'));
    });

    it('Should halt and resume markets', async function () {
      const { riskManager } = await loadFixture(deployRiskManagerFixture);

      await riskManager.haltMarket(1, 'Test');
      let marketRisk = await riskManager.marketRisks(1);
      expect(marketRisk.halted).to.be.true;

      await riskManager.resumeMarket(1);
      marketRisk = await riskManager.marketRisks(1);
      expect(marketRisk.halted).to.be.false;
    });

    it('Should activate and deactivate kill switch', async function () {
      const { riskManager } = await loadFixture(deployRiskManagerFixture);

      await riskManager.activateKillSwitch('Emergency');
      expect(await riskManager.globalKillSwitch()).to.be.true;

      await riskManager.deactivateKillSwitch();
      expect(await riskManager.globalKillSwitch()).to.be.false;
    });
  });

  describe('Events', function () {
    it('Should emit PositionOpened event', async function () {
      const { riskManager, trader1 } = await loadFixture(deployRiskManagerFixture);

      await expect(
        riskManager.recordPosition(
          trader1.address,
          1,
          1,
          ethers.parseEther('1000'),
          ethers.parseEther('0.5'),
          true
        )
      )
        .to.emit(riskManager, 'PositionOpened')
        .withArgs(trader1.address, 1, 1, ethers.parseEther('1000'));
    });

    it('Should emit KillSwitchActivated event', async function () {
      const { riskManager } = await loadFixture(deployRiskManagerFixture);

      await expect(riskManager.activateKillSwitch('Test'))
        .to.emit(riskManager, 'KillSwitchActivated')
        .withArgs('Test');
    });
  });

  describe('Gas Optimization Tests', function () {
    it('Should efficiently handle batch position updates', async function () {
      const { riskManager, trader1 } = await loadFixture(deployRiskManagerFixture);

      const tx = await riskManager.recordPosition(
        trader1.address,
        1,
        1,
        ethers.parseEther('1000'),
        ethers.parseEther('0.5'),
        true
      );

      const receipt = await tx.wait();
      const gasUsed = receipt!.gasUsed;

      // Should use less than 100k gas
      expect(gasUsed).to.be.lessThan(100000);
    });
  });

  describe('Edge Cases', function () {
    it('Should handle zero exposure gracefully', async function () {
      const { riskManager, trader1 } = await loadFixture(deployRiskManagerFixture);

      const [allowed] = await riskManager.checkTradeAllowed(
        trader1.address,
        1,
        1,
        0,
        ethers.parseEther('0.5')
      );

      expect(allowed).to.be.true;
    });

    it('Should prevent exposure from going negative', async function () {
      const { riskManager, trader1 } = await loadFixture(deployRiskManagerFixture);

      await riskManager.closePosition(
        trader1.address,
        1,
        1,
        ethers.parseEther('1000'),
        ethers.parseEther('0.5')
      );

      const exposure = await riskManager.traderExposure(trader1.address);
      expect(exposure).to.equal(0);
    });
  });
});
