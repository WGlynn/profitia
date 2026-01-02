import { ethers } from 'hardhat';

async function main() {
  const [deployer] = await ethers.getSigners();

  console.log('Deploying contracts with account:', deployer.address);
  console.log('Account balance:', (await ethers.provider.getBalance(deployer.address)).toString());

  // Deploy ProfitiaToken
  console.log('\n1. Deploying ProfitiaToken...');
  const ProfitiaToken = await ethers.getContractFactory('ProfitiaToken');
  const token = await ProfitiaToken.deploy();
  await token.waitForDeployment();
  const tokenAddress = await token.getAddress();
  console.log('ProfitiaToken deployed to:', tokenAddress);

  // Deploy Reputation
  console.log('\n2. Deploying Reputation...');
  const Reputation = await ethers.getContractFactory('Reputation');
  const reputation = await Reputation.deploy();
  await reputation.waitForDeployment();
  const reputationAddress = await reputation.getAddress();
  console.log('Reputation deployed to:', reputationAddress);

  // Deploy Treasury
  console.log('\n3. Deploying Treasury...');
  const weeklyPayoutCap = ethers.parseEther('10000');
  const monthlyPayoutCap = ethers.parseEther('50000');
  const Treasury = await ethers.getContractFactory('Treasury');
  const treasury = await Treasury.deploy(weeklyPayoutCap, monthlyPayoutCap);
  await treasury.waitForDeployment();
  const treasuryAddress = await treasury.getAddress();
  console.log('Treasury deployed to:', treasuryAddress);

  // Deploy RiskManager
  console.log('\n4. Deploying RiskManager...');
  const maxTraderExposure = ethers.parseEther('10000');
  const maxMarketExposure = ethers.parseEther('50000');
  const maxOutcomeExposure = ethers.parseEther('25000');
  const maxFirmExposure = ethers.parseEther('500000');
  const correlationThreshold = ethers.parseEther('0.7');

  const RiskManager = await ethers.getContractFactory('RiskManager');
  const riskManager = await RiskManager.deploy(
    maxTraderExposure,
    maxMarketExposure,
    maxOutcomeExposure,
    maxFirmExposure,
    correlationThreshold
  );
  await riskManager.waitForDeployment();
  const riskManagerAddress = await riskManager.getAddress();
  console.log('RiskManager deployed to:', riskManagerAddress);

  // Deploy mock Pandora (for testing)
  console.log('\n5. Deploying MockPandoraMarket...');
  const pandoraAddress = ethers.ZeroAddress; // Replace with actual Pandora address
  console.log('Using Pandora at:', pandoraAddress);

  // Deploy MarketIntake
  console.log('\n6. Deploying MarketIntake...');
  const MarketIntake = await ethers.getContractFactory('MarketIntake');
  const marketIntake = await MarketIntake.deploy(pandoraAddress);
  await marketIntake.waitForDeployment();
  const marketIntakeAddress = await marketIntake.getAddress();
  console.log('MarketIntake deployed to:', marketIntakeAddress);

  // Deploy EvaluationEngine
  console.log('\n7. Deploying EvaluationEngine...');
  const maxDailyLossPct = 500; // 5%
  const maxTotalDrawdownPct = 1000; // 10%
  const maxPositionSize = ethers.parseEther('1000');
  const minTradingDays = 10;
  const evaluationDuration = 30 * 24 * 60 * 60; // 30 days
  const evaluationFee = ethers.parseEther('100');

  const EvaluationEngine = await ethers.getContractFactory('EvaluationEngine');
  const evaluationEngine = await EvaluationEngine.deploy(
    maxDailyLossPct,
    maxTotalDrawdownPct,
    maxPositionSize,
    minTradingDays,
    evaluationDuration,
    evaluationFee
  );
  await evaluationEngine.waitForDeployment();
  const evaluationEngineAddress = await evaluationEngine.getAddress();
  console.log('EvaluationEngine deployed to:', evaluationEngineAddress);

  // Deploy FundedTrading
  console.log('\n8. Deploying FundedTrading...');
  const FundedTrading = await ethers.getContractFactory('FundedTrading');
  const fundedTrading = await FundedTrading.deploy(pandoraAddress, riskManagerAddress);
  await fundedTrading.waitForDeployment();
  const fundedTradingAddress = await fundedTrading.getAddress();
  console.log('FundedTrading deployed to:', fundedTradingAddress);

  // Deploy Profitia (main contract)
  console.log('\n9. Deploying Profitia...');
  const Profitia = await ethers.getContractFactory('Profitia');
  const profitia = await Profitia.deploy(
    tokenAddress,
    reputationAddress,
    treasuryAddress,
    marketIntakeAddress,
    evaluationEngineAddress,
    fundedTradingAddress,
    riskManagerAddress
  );
  await profitia.waitForDeployment();
  const profitiaAddress = await profitia.getAddress();
  console.log('Profitia deployed to:', profitiaAddress);

  // Deploy Timelock for Governance
  console.log('\n10. Deploying TimelockController...');
  const minDelay = 2 * 24 * 60 * 60; // 2 days
  const proposers = [deployer.address];
  const executors = [deployer.address];
  const admin = deployer.address;

  const TimelockController = await ethers.getContractFactory('TimelockController');
  const timelock = await TimelockController.deploy(minDelay, proposers, executors, admin);
  await timelock.waitForDeployment();
  const timelockAddress = await timelock.getAddress();
  console.log('TimelockController deployed to:', timelockAddress);

  // Deploy Governance
  console.log('\n11. Deploying ProfitiaGovernance...');
  const votingDelay = 1; // 1 block
  const votingPeriod = 50400; // ~1 week
  const proposalThreshold = ethers.parseEther('1000');
  const quorumPercentage = 4; // 4%

  const Governance = await ethers.getContractFactory('ProfitiaGovernance');
  const governance = await Governance.deploy(
    tokenAddress,
    timelockAddress,
    votingDelay,
    votingPeriod,
    proposalThreshold,
    quorumPercentage
  );
  await governance.waitForDeployment();
  const governanceAddress = await governance.getAddress();
  console.log('ProfitiaGovernance deployed to:', governanceAddress);

  // Setup roles and permissions
  console.log('\n12. Setting up roles and permissions...');

  // Grant roles to Profitia contract
  const EVALUATOR_ROLE = ethers.keccak256(ethers.toUtf8Bytes('EVALUATOR_ROLE'));
  const ISSUER_ROLE = ethers.keccak256(ethers.toUtf8Bytes('ISSUER_ROLE'));
  const TRADER_ROLE = ethers.keccak256(ethers.toUtf8Bytes('TRADER_ROLE'));
  const FUND_MANAGER_ROLE = ethers.keccak256(ethers.toUtf8Bytes('FUND_MANAGER_ROLE'));

  await evaluationEngine.grantRole(EVALUATOR_ROLE, profitiaAddress);
  await reputation.grantRole(ISSUER_ROLE, profitiaAddress);
  await riskManager.grantRole(TRADER_ROLE, fundedTradingAddress);
  await fundedTrading.grantRole(FUND_MANAGER_ROLE, profitiaAddress);

  console.log('Roles configured successfully');

  // Summary
  console.log('\n=== Deployment Summary ===');
  console.log('ProfitiaToken:', tokenAddress);
  console.log('Reputation:', reputationAddress);
  console.log('Treasury:', treasuryAddress);
  console.log('RiskManager:', riskManagerAddress);
  console.log('MarketIntake:', marketIntakeAddress);
  console.log('EvaluationEngine:', evaluationEngineAddress);
  console.log('FundedTrading:', fundedTradingAddress);
  console.log('Profitia:', profitiaAddress);
  console.log('TimelockController:', timelockAddress);
  console.log('ProfitiaGovernance:', governanceAddress);

  // Save deployment addresses
  const fs = require('fs');
  const deploymentData = {
    network: (await ethers.provider.getNetwork()).name,
    chainId: (await ethers.provider.getNetwork()).chainId.toString(),
    deployer: deployer.address,
    timestamp: new Date().toISOString(),
    contracts: {
      ProfitiaToken: tokenAddress,
      Reputation: reputationAddress,
      Treasury: treasuryAddress,
      RiskManager: riskManagerAddress,
      MarketIntake: marketIntakeAddress,
      EvaluationEngine: evaluationEngineAddress,
      FundedTrading: fundedTradingAddress,
      Profitia: profitiaAddress,
      TimelockController: timelockAddress,
      ProfitiaGovernance: governanceAddress,
    },
  };

  fs.writeFileSync(
    'deployment.json',
    JSON.stringify(deploymentData, null, 2)
  );

  console.log('\nDeployment addresses saved to deployment.json');
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
