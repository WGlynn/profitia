// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title EvaluationEngine
 * @notice Trader evaluation with simulated trading
 * @dev Tracks simulated PnL, enforces evaluation rules
 */
contract EvaluationEngine is AccessControl, ReentrancyGuard {
    bytes32 public constant EVALUATOR_ROLE = keccak256("EVALUATOR_ROLE");

    enum EvaluationStatus {
        Active,
        Passed,
        Failed,
        Abandoned
    }

    struct EvaluationRules {
        uint256 maxDailyLossPct;       // Basis points (e.g., 500 = 5%)
        uint256 maxTotalDrawdownPct;    // Basis points
        uint256 maxPositionSize;
        uint256 minTradingDays;
        uint256 evaluationDuration;
        uint256 evaluationFee;
    }

    struct Evaluation {
        address trader;
        uint256 startTime;
        uint256 endTime;
        uint256 startingBalance;
        int256 currentPnL;
        int256 maxDrawdown;
        uint256 tradingDays;
        uint256 totalTrades;
        EvaluationStatus status;
        mapping(uint256 => int256) dailyPnL;
        uint256 lastTradeDay;
    }

    struct SimulatedTrade {
        uint256 marketId;
        uint256 outcomeId;
        uint256 amount;
        uint256 price;
        bool isLong;
        uint256 timestamp;
        int256 pnl;
    }

    EvaluationRules public rules;

    mapping(uint256 => Evaluation) public evaluations;
    mapping(address => uint256[]) public traderEvaluations;
    mapping(uint256 => SimulatedTrade[]) public evaluationTrades;

    uint256 private _evaluationIdCounter;

    event EvaluationStarted(uint256 indexed evaluationId, address indexed trader, uint256 fee);
    event SimulatedTradeExecuted(uint256 indexed evaluationId, uint256 marketId, uint256 outcomeId, int256 pnl);
    event EvaluationCompleted(uint256 indexed evaluationId, EvaluationStatus status, int256 finalPnL);
    event RulesUpdated(uint256 maxDailyLoss, uint256 maxDrawdown, uint256 evaluationFee);

    constructor(
        uint256 _maxDailyLossPct,
        uint256 _maxTotalDrawdownPct,
        uint256 _maxPositionSize,
        uint256 _minTradingDays,
        uint256 _evaluationDuration,
        uint256 _evaluationFee
    ) {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(EVALUATOR_ROLE, msg.sender);

        rules = EvaluationRules({
            maxDailyLossPct: _maxDailyLossPct,
            maxTotalDrawdownPct: _maxTotalDrawdownPct,
            maxPositionSize: _maxPositionSize,
            minTradingDays: _minTradingDays,
            evaluationDuration: _evaluationDuration,
            evaluationFee: _evaluationFee
        });
    }

    /**
     * @notice Start evaluation for trader
     */
    function startEvaluation(address trader, uint256 startingBalance)
        external
        payable
        nonReentrant
        returns (uint256)
    {
        require(msg.value >= rules.evaluationFee, "Insufficient fee");

        _evaluationIdCounter++;
        uint256 evaluationId = _evaluationIdCounter;

        Evaluation storage eval = evaluations[evaluationId];
        eval.trader = trader;
        eval.startTime = block.timestamp;
        eval.endTime = block.timestamp + rules.evaluationDuration;
        eval.startingBalance = startingBalance;
        eval.currentPnL = 0;
        eval.maxDrawdown = 0;
        eval.tradingDays = 0;
        eval.totalTrades = 0;
        eval.status = EvaluationStatus.Active;

        traderEvaluations[trader].push(evaluationId);

        emit EvaluationStarted(evaluationId, trader, msg.value);
        return evaluationId;
    }

    /**
     * @notice Execute simulated trade
     */
    function executeSimulatedTrade(
        uint256 evaluationId,
        uint256 marketId,
        uint256 outcomeId,
        uint256 amount,
        uint256 entryPrice,
        uint256 exitPrice,
        bool isLong
    ) external onlyRole(EVALUATOR_ROLE) {
        Evaluation storage eval = evaluations[evaluationId];
        require(eval.status == EvaluationStatus.Active, "Evaluation not active");
        require(block.timestamp <= eval.endTime, "Evaluation expired");
        require(amount <= rules.maxPositionSize, "Position too large");

        // Calculate PnL
        int256 priceDiff = int256(exitPrice) - int256(entryPrice);
        if (!isLong) {
            priceDiff = -priceDiff;
        }
        int256 tradePnL = (int256(amount) * priceDiff) / 1e18;

        // Update evaluation metrics
        eval.currentPnL += tradePnL;
        eval.totalTrades++;

        // Track daily PnL
        uint256 currentDay = (block.timestamp - eval.startTime) / 1 days;
        if (currentDay != eval.lastTradeDay) {
            eval.tradingDays++;
            eval.lastTradeDay = currentDay;
        }
        eval.dailyPnL[currentDay] += tradePnL;

        // Update max drawdown
        if (eval.currentPnL < eval.maxDrawdown) {
            eval.maxDrawdown = eval.currentPnL;
        }

        // Record trade
        evaluationTrades[evaluationId].push(
            SimulatedTrade({
                marketId: marketId,
                outcomeId: outcomeId,
                amount: amount,
                price: entryPrice,
                isLong: isLong,
                timestamp: block.timestamp,
                pnl: tradePnL
            })
        );

        emit SimulatedTradeExecuted(evaluationId, marketId, outcomeId, tradePnL);

        // Check if evaluation should fail
        _checkEvaluationRules(evaluationId, currentDay);
    }

    /**
     * @notice Complete evaluation
     */
    function completeEvaluation(uint256 evaluationId) external onlyRole(EVALUATOR_ROLE) {
        Evaluation storage eval = evaluations[evaluationId];
        require(eval.status == EvaluationStatus.Active, "Evaluation not active");

        bool passed = _checkEvaluationPassed(evaluationId);

        if (passed) {
            eval.status = EvaluationStatus.Passed;
        } else {
            eval.status = EvaluationStatus.Failed;
        }

        emit EvaluationCompleted(evaluationId, eval.status, eval.currentPnL);
    }

    /**
     * @notice Check evaluation rules
     */
    function _checkEvaluationRules(uint256 evaluationId, uint256 currentDay) internal {
        Evaluation storage eval = evaluations[evaluationId];

        // Check daily loss limit
        int256 dailyLoss = eval.dailyPnL[currentDay];
        int256 maxDailyLoss = int256((eval.startingBalance * rules.maxDailyLossPct) / 10000);

        if (dailyLoss < -maxDailyLoss) {
            eval.status = EvaluationStatus.Failed;
            emit EvaluationCompleted(evaluationId, EvaluationStatus.Failed, eval.currentPnL);
            return;
        }

        // Check total drawdown limit
        int256 maxAllowedDrawdown = int256((eval.startingBalance * rules.maxTotalDrawdownPct) / 10000);

        if (eval.maxDrawdown < -maxAllowedDrawdown) {
            eval.status = EvaluationStatus.Failed;
            emit EvaluationCompleted(evaluationId, EvaluationStatus.Failed, eval.currentPnL);
            return;
        }
    }

    /**
     * @notice Check if evaluation passed
     */
    function _checkEvaluationPassed(uint256 evaluationId) internal view returns (bool) {
        Evaluation storage eval = evaluations[evaluationId];

        // Must meet minimum trading days
        if (eval.tradingDays < rules.minTradingDays) {
            return false;
        }

        // Must have positive PnL
        if (eval.currentPnL <= 0) {
            return false;
        }

        // Must not have violated rules
        if (eval.status == EvaluationStatus.Failed) {
            return false;
        }

        return true;
    }

    /**
     * @notice Update evaluation rules
     */
    function updateRules(
        uint256 _maxDailyLossPct,
        uint256 _maxTotalDrawdownPct,
        uint256 _maxPositionSize,
        uint256 _minTradingDays,
        uint256 _evaluationDuration,
        uint256 _evaluationFee
    ) external onlyRole(DEFAULT_ADMIN_ROLE) {
        rules = EvaluationRules({
            maxDailyLossPct: _maxDailyLossPct,
            maxTotalDrawdownPct: _maxTotalDrawdownPct,
            maxPositionSize: _maxPositionSize,
            minTradingDays: _minTradingDays,
            evaluationDuration: _evaluationDuration,
            evaluationFee: _evaluationFee
        });

        emit RulesUpdated(_maxDailyLossPct, _maxTotalDrawdownPct, _evaluationFee);
    }

    /**
     * @notice Get evaluation status
     */
    function getEvaluationStatus(uint256 evaluationId)
        external
        view
        returns (
            address trader,
            EvaluationStatus status,
            int256 currentPnL,
            uint256 totalTrades,
            uint256 tradingDays
        )
    {
        Evaluation storage eval = evaluations[evaluationId];
        return (eval.trader, eval.status, eval.currentPnL, eval.totalTrades, eval.tradingDays);
    }

    /**
     * @notice Get trader's evaluations
     */
    function getTraderEvaluations(address trader) external view returns (uint256[] memory) {
        return traderEvaluations[trader];
    }

    /**
     * @notice Get evaluation trades
     */
    function getEvaluationTrades(uint256 evaluationId)
        external
        view
        returns (SimulatedTrade[] memory)
    {
        return evaluationTrades[evaluationId];
    }

    /**
     * @notice Get daily PnL
     */
    function getDailyPnL(uint256 evaluationId, uint256 day) external view returns (int256) {
        return evaluations[evaluationId].dailyPnL[day];
    }
}
