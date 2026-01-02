import { expect } from 'chai';
import { ethers } from 'hardhat';
import { SignerWithAddress } from '@nomicfoundation/hardhat-ethers/signers';

describe('Profitia', function () {
  let profitia: any;
  let token: any;
  let reputation: any;
  let treasury: any;
  let riskManager: any;
  let evaluationEngine: any;
  let owner: SignerWithAddress;
  let trader1: SignerWithAddress;
  let trader2: SignerWithAddress;

  beforeEach(async function () {
    [owner, trader1, trader2] = await ethers.getSigners();

    // Deploy ProfitiaToken
    const ProfitiaToken = await ethers.getContractFactory('ProfitiaToken');
    token = await ProfitiaToken.deploy();

    // Deploy Reputation
    const Reputation = await ethers.getContractFactory('Reputation');
    reputation = await Reputation.deploy();

    // Deploy Treasury
    const Treasury = await ethers.getContractFactory('Treasury');
    treasury = await Treasury.deploy(
      ethers.parseEther('10000'),
      ethers.parseEther('50000')
    );

    // Deploy RiskManager
    const RiskManager = await ethers.getContractFactory('RiskManager');
    riskManager = await RiskManager.deploy(
      ethers.parseEther('10000'),
      ethers.parseEther('50000'),
      ethers.parseEther('25000'),
      ethers.parseEther('500000'),
      ethers.parseEther('0.7')
    );

    // Deploy MarketIntake (with zero address for Pandora)
    const MarketIntake = await ethers.getContractFactory('MarketIntake');
    const marketIntake = await MarketIntake.deploy(ethers.ZeroAddress);

    // Deploy EvaluationEngine
    const EvaluationEngine = await ethers.getContractFactory('EvaluationEngine');
    evaluationEngine = await EvaluationEngine.deploy(
      500, // 5% max daily loss
      1000, // 10% max drawdown
      ethers.parseEther('1000'),
      10, // min trading days
      30 * 24 * 60 * 60, // 30 days
      ethers.parseEther('100') // evaluation fee
    );

    // Deploy FundedTrading
    const FundedTrading = await ethers.getContractFactory('FundedTrading');
    const fundedTrading = await FundedTrading.deploy(
      ethers.ZeroAddress,
      await riskManager.getAddress()
    );

    // Deploy Profitia
    const Profitia = await ethers.getContractFactory('Profitia');
    profitia = await Profitia.deploy(
      await token.getAddress(),
      await reputation.getAddress(),
      await treasury.getAddress(),
      await marketIntake.getAddress(),
      await evaluationEngine.getAddress(),
      await fundedTrading.getAddress(),
      await riskManager.getAddress()
    );

    // Setup roles
    const EVALUATOR_ROLE = ethers.keccak256(ethers.toUtf8Bytes('EVALUATOR_ROLE'));
    const ISSUER_ROLE = ethers.keccak256(ethers.toUtf8Bytes('ISSUER_ROLE'));

    await evaluationEngine.grantRole(EVALUATOR_ROLE, await profitia.getAddress());
    await reputation.grantRole(ISSUER_ROLE, await profitia.getAddress());
  });

  describe('Trader Registration', function () {
    it('Should allow trader registration', async function () {
      await profitia.connect(trader1).registerTrader();

      const isRegistered = await profitia.isRegistered(trader1.address);
      expect(isRegistered).to.be.true;

      const totalTraders = await profitia.totalTraders();
      expect(totalTraders).to.equal(1);
    });

    it('Should prevent duplicate registration', async function () {
      await profitia.connect(trader1).registerTrader();

      await expect(profitia.connect(trader1).registerTrader()).to.be.revertedWith(
        'Already registered'
      );
    });

    it('Should track trader info correctly', async function () {
      await profitia.connect(trader1).registerTrader();

      const [status, , totalEvaluations, passedEvaluations, fundedAccountId] =
        await profitia.getTraderInfo(trader1.address);

      expect(status).to.equal(0); // Registered
      expect(totalEvaluations).to.equal(0);
      expect(passedEvaluations).to.equal(0);
      expect(fundedAccountId).to.equal(0);
    });
  });

  describe('Evaluation', function () {
    beforeEach(async function () {
      await profitia.connect(trader1).registerTrader();
    });

    it('Should allow starting evaluation with fee', async function () {
      const evaluationFee = ethers.parseEther('100');

      await expect(
        profitia.connect(trader1).startEvaluation(ethers.parseEther('10000'), {
          value: evaluationFee,
        })
      ).to.emit(profitia, 'TraderStatusUpdated');

      const [status, , totalEvaluations] = await profitia.getTraderInfo(trader1.address);

      expect(status).to.equal(1); // Evaluating
      expect(totalEvaluations).to.equal(1);
    });

    it('Should reject evaluation without sufficient fee', async function () {
      await expect(
        profitia.connect(trader1).startEvaluation(ethers.parseEther('10000'), {
          value: ethers.parseEther('50'),
        })
      ).to.be.revertedWith('Insufficient fee');
    });
  });

  describe('Token', function () {
    it('Should have correct initial supply', async function () {
      const totalSupply = await token.totalSupply();
      expect(totalSupply).to.equal(ethers.parseEther('100000000')); // 100M
    });

    it('Should have correct max supply', async function () {
      const maxSupply = await token.MAX_SUPPLY();
      expect(maxSupply).to.equal(ethers.parseEther('1000000000')); // 1B
    });

    it('Should allow token transfers', async function () {
      const amount = ethers.parseEther('1000');

      await token.transfer(trader1.address, amount);

      const balance = await token.balanceOf(trader1.address);
      expect(balance).to.equal(amount);
    });
  });

  describe('Treasury', function () {
    it('Should accept deposits to operating pool', async function () {
      const amount = ethers.parseEther('1000');

      await treasury.deposit(0, amount, { value: amount }); // Pool.Operating = 0

      const poolBalance = await treasury.pools(0);
      expect(poolBalance.balance).to.equal(amount);
    });

    it('Should track pool totals correctly', async function () {
      const amount = ethers.parseEther('1000');

      await treasury.deposit(0, amount, { value: amount });

      const poolBalance = await treasury.pools(0);
      expect(poolBalance.totalIn).to.equal(amount);
      expect(poolBalance.totalOut).to.equal(0);
    });
  });

  describe('Risk Manager', function () {
    it('Should enforce trader exposure limits', async function () {
      const marketId = 1;
      const outcomeId = 1;
      const amount = ethers.parseEther('1000');
      const price = ethers.parseEther('0.5');

      const [allowed] = await riskManager.checkTradeAllowed(
        trader1.address,
        marketId,
        outcomeId,
        amount,
        price
      );

      expect(allowed).to.be.true;
    });

    it('Should reject trades exceeding trader limits', async function () {
      const marketId = 1;
      const outcomeId = 1;
      const amount = ethers.parseEther('100000'); // Exceeds limit
      const price = ethers.parseEther('0.5');

      const [allowed, reason] = await riskManager.checkTradeAllowed(
        trader1.address,
        marketId,
        outcomeId,
        amount,
        price
      );

      expect(allowed).to.be.false;
      expect(reason).to.equal('Trader exposure limit exceeded');
    });

    it('Should activate kill switch', async function () {
      await riskManager.activateKillSwitch('Test');

      const killSwitch = await riskManager.globalKillSwitch();
      expect(killSwitch).to.be.true;
    });
  });

  describe('System Control', function () {
    it('Should allow admin to pause system', async function () {
      await profitia.pause();

      const paused = await profitia.paused();
      expect(paused).to.be.true;
    });

    it('Should prevent operations when paused', async function () {
      await profitia.pause();

      await expect(profitia.connect(trader1).registerTrader()).to.be.revertedWith(
        'System paused'
      );
    });

    it('Should allow admin to unpause system', async function () {
      await profitia.pause();
      await profitia.unpause();

      const paused = await profitia.paused();
      expect(paused).to.be.false;
    });
  });

  describe('Reputation', function () {
    it('Should issue reputation NFT', async function () {
      await reputation.issueReputation(trader1.address, 100);

      const tokenId = await reputation.traderToTokenId(trader1.address);
      expect(tokenId).to.equal(1);

      const repData = await reputation.reputations(tokenId);
      expect(repData.score).to.equal(100);
      expect(repData.active).to.be.true;
    });

    it('Should prevent reputation transfers (soulbound)', async function () {
      await reputation.issueReputation(trader1.address, 100);

      const tokenId = await reputation.traderToTokenId(trader1.address);

      await expect(
        reputation.connect(trader1).transferFrom(trader1.address, trader2.address, tokenId)
      ).to.be.revertedWith('Soulbound: transfer not allowed');
    });

    it('Should calculate reputation levels correctly', async function () {
      await reputation.issueReputation(trader1.address, 100);

      const tokenId = await reputation.traderToTokenId(trader1.address);
      const repData = await reputation.reputations(tokenId);

      expect(repData.level).to.equal(2); // 100-499 = level 2
    });
  });
});
