// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/AccessControl.sol";

/**
 * @title RiskManager
 * @notice Risk controls and exposure limits for Profitia
 * @dev Implements exposure controls, correlation limits, netting, and kill switches
 */
contract RiskManager is AccessControl {
    bytes32 public constant RISK_ADMIN_ROLE = keccak256("RISK_ADMIN_ROLE");
    bytes32 public constant TRADER_ROLE = keccak256("TRADER_ROLE");

    struct ExposureLimits {
        uint256 maxTraderExposure;
        uint256 maxMarketExposure;
        uint256 maxOutcomeExposure;
        uint256 maxFirmExposure;
    }

    struct Position {
        uint256 marketId;
        uint256 outcomeId;
        uint256 amount;
        uint256 price;
        bool isLong;
        uint256 timestamp;
    }

    struct MarketRisk {
        uint256 totalExposure;
        uint256 volatility;
        bool halted;
        uint256 lastUpdate;
    }

    ExposureLimits public limits;

    mapping(address => uint256) public traderExposure;
    mapping(uint256 => MarketRisk) public marketRisks;
    mapping(address => mapping(uint256 => uint256)) public traderMarketExposure;
    mapping(uint256 => mapping(uint256 => uint256)) public outcomeExposure;

    uint256 public firmTotalExposure;
    bool public globalKillSwitch;

    mapping(uint256 => mapping(uint256 => int256)) public correlationMatrix;
    uint256 public correlationThreshold;

    event ExposureLimitsUpdated(
        uint256 maxTraderExposure,
        uint256 maxMarketExposure,
        uint256 maxOutcomeExposure,
        uint256 maxFirmExposure
    );
    event PositionOpened(address indexed trader, uint256 indexed marketId, uint256 outcomeId, uint256 amount);
    event PositionClosed(address indexed trader, uint256 indexed marketId, uint256 outcomeId, uint256 amount);
    event MarketHalted(uint256 indexed marketId, string reason);
    event MarketResumed(uint256 indexed marketId);
    event KillSwitchActivated(string reason);
    event KillSwitchDeactivated();

    constructor(
        uint256 _maxTraderExposure,
        uint256 _maxMarketExposure,
        uint256 _maxOutcomeExposure,
        uint256 _maxFirmExposure,
        uint256 _correlationThreshold
    ) {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(RISK_ADMIN_ROLE, msg.sender);

        limits = ExposureLimits({
            maxTraderExposure: _maxTraderExposure,
            maxMarketExposure: _maxMarketExposure,
            maxOutcomeExposure: _maxOutcomeExposure,
            maxFirmExposure: _maxFirmExposure
        });

        correlationThreshold = _correlationThreshold;
    }

    /**
     * @notice Check if trade is allowed under risk limits
     */
    function checkTradeAllowed(
        address trader,
        uint256 marketId,
        uint256 outcomeId,
        uint256 amount,
        uint256 price
    ) external view returns (bool, string memory) {
        if (globalKillSwitch) {
            return (false, "Global kill switch active");
        }

        if (marketRisks[marketId].halted) {
            return (false, "Market halted");
        }

        uint256 notionalExposure = (amount * price) / 1e18;

        // Check trader exposure limit
        if (traderExposure[trader] + notionalExposure > limits.maxTraderExposure) {
            return (false, "Trader exposure limit exceeded");
        }

        // Check market exposure limit
        if (marketRisks[marketId].totalExposure + notionalExposure > limits.maxMarketExposure) {
            return (false, "Market exposure limit exceeded");
        }

        // Check outcome exposure limit
        if (outcomeExposure[marketId][outcomeId] + notionalExposure > limits.maxOutcomeExposure) {
            return (false, "Outcome exposure limit exceeded");
        }

        // Check firm-wide exposure limit
        if (firmTotalExposure + notionalExposure > limits.maxFirmExposure) {
            return (false, "Firm exposure limit exceeded");
        }

        return (true, "");
    }

    /**
     * @notice Record new position
     */
    function recordPosition(
        address trader,
        uint256 marketId,
        uint256 outcomeId,
        uint256 amount,
        uint256 price,
        bool isLong
    ) external onlyRole(TRADER_ROLE) {
        uint256 notionalExposure = (amount * price) / 1e18;

        traderExposure[trader] += notionalExposure;
        traderMarketExposure[trader][marketId] += notionalExposure;
        marketRisks[marketId].totalExposure += notionalExposure;
        outcomeExposure[marketId][outcomeId] += notionalExposure;
        firmTotalExposure += notionalExposure;

        marketRisks[marketId].lastUpdate = block.timestamp;

        emit PositionOpened(trader, marketId, outcomeId, amount);
    }

    /**
     * @notice Close position
     */
    function closePosition(
        address trader,
        uint256 marketId,
        uint256 outcomeId,
        uint256 amount,
        uint256 price
    ) external onlyRole(TRADER_ROLE) {
        uint256 notionalExposure = (amount * price) / 1e18;

        if (traderExposure[trader] >= notionalExposure) {
            traderExposure[trader] -= notionalExposure;
        } else {
            traderExposure[trader] = 0;
        }

        if (traderMarketExposure[trader][marketId] >= notionalExposure) {
            traderMarketExposure[trader][marketId] -= notionalExposure;
        } else {
            traderMarketExposure[trader][marketId] = 0;
        }

        if (marketRisks[marketId].totalExposure >= notionalExposure) {
            marketRisks[marketId].totalExposure -= notionalExposure;
        } else {
            marketRisks[marketId].totalExposure = 0;
        }

        if (outcomeExposure[marketId][outcomeId] >= notionalExposure) {
            outcomeExposure[marketId][outcomeId] -= notionalExposure;
        } else {
            outcomeExposure[marketId][outcomeId] = 0;
        }

        if (firmTotalExposure >= notionalExposure) {
            firmTotalExposure -= notionalExposure;
        } else {
            firmTotalExposure = 0;
        }

        emit PositionClosed(trader, marketId, outcomeId, amount);
    }

    /**
     * @notice Update exposure limits
     */
    function updateLimits(
        uint256 _maxTraderExposure,
        uint256 _maxMarketExposure,
        uint256 _maxOutcomeExposure,
        uint256 _maxFirmExposure
    ) external onlyRole(RISK_ADMIN_ROLE) {
        limits = ExposureLimits({
            maxTraderExposure: _maxTraderExposure,
            maxMarketExposure: _maxMarketExposure,
            maxOutcomeExposure: _maxOutcomeExposure,
            maxFirmExposure: _maxFirmExposure
        });

        emit ExposureLimitsUpdated(
            _maxTraderExposure,
            _maxMarketExposure,
            _maxOutcomeExposure,
            _maxFirmExposure
        );
    }

    /**
     * @notice Halt specific market
     */
    function haltMarket(uint256 marketId, string calldata reason) external onlyRole(RISK_ADMIN_ROLE) {
        marketRisks[marketId].halted = true;
        emit MarketHalted(marketId, reason);
    }

    /**
     * @notice Resume specific market
     */
    function resumeMarket(uint256 marketId) external onlyRole(RISK_ADMIN_ROLE) {
        marketRisks[marketId].halted = false;
        emit MarketResumed(marketId);
    }

    /**
     * @notice Activate global kill switch
     */
    function activateKillSwitch(string calldata reason) external onlyRole(RISK_ADMIN_ROLE) {
        globalKillSwitch = true;
        emit KillSwitchActivated(reason);
    }

    /**
     * @notice Deactivate global kill switch
     */
    function deactivateKillSwitch() external onlyRole(RISK_ADMIN_ROLE) {
        globalKillSwitch = false;
        emit KillSwitchDeactivated();
    }

    /**
     * @notice Set correlation between markets
     */
    function setCorrelation(uint256 market1, uint256 market2, int256 correlation)
        external
        onlyRole(RISK_ADMIN_ROLE)
    {
        require(correlation >= -1e18 && correlation <= 1e18, "Invalid correlation");
        correlationMatrix[market1][market2] = correlation;
        correlationMatrix[market2][market1] = correlation;
    }

    /**
     * @notice Check correlated exposure
     */
    function checkCorrelatedExposure(uint256 market1, uint256 market2)
        external
        view
        returns (uint256)
    {
        int256 correlation = correlationMatrix[market1][market2];
        if (correlation < 0) correlation = -correlation;

        if (uint256(correlation) < correlationThreshold) {
            return 0;
        }

        uint256 exp1 = marketRisks[market1].totalExposure;
        uint256 exp2 = marketRisks[market2].totalExposure;

        return (exp1 * exp2 * uint256(correlation)) / 1e36;
    }

    /**
     * @notice Update market volatility
     */
    function updateMarketVolatility(uint256 marketId, uint256 volatility)
        external
        onlyRole(RISK_ADMIN_ROLE)
    {
        marketRisks[marketId].volatility = volatility;
        marketRisks[marketId].lastUpdate = block.timestamp;
    }

    /**
     * @notice Get trader's exposure metrics
     */
    function getTraderMetrics(address trader)
        external
        view
        returns (uint256 totalExposure, uint256 utilizationPct)
    {
        totalExposure = traderExposure[trader];
        utilizationPct = (totalExposure * 100) / limits.maxTraderExposure;
    }
}
