// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "./core/Treasury.sol";
import "./core/MarketIntake.sol";
import "./core/EvaluationEngine.sol";
import "./core/FundedTrading.sol";
import "./risk/RiskManager.sol";
import "./token/ProfitiaToken.sol";
import "./token/Reputation.sol";

/**
 * @title Profitia
 * @notice Main protocol coordinator for on-chain prop firm
 * @dev Coordinates all sub-systems and provides unified interface
 */
contract Profitia is AccessControl, ReentrancyGuard {
    bytes32 public constant ADMIN_ROLE = keccak256("ADMIN_ROLE");

    // Core contracts
    ProfitiaToken public token;
    Reputation public reputation;
    Treasury public treasury;
    MarketIntake public marketIntake;
    EvaluationEngine public evaluationEngine;
    FundedTrading public fundedTrading;
    RiskManager public riskManager;

    enum TraderStatus {
        Registered,
        Evaluating,
        Funded,
        Suspended
    }

    struct Trader {
        address addr;
        TraderStatus status;
        uint256 registeredAt;
        uint256 currentEvaluationId;
        uint256 fundedAccountId;
        uint256 totalEvaluations;
        uint256 passedEvaluations;
    }

    mapping(address => Trader) public traders;
    mapping(address => bool) public isRegistered;

    uint256 public totalTraders;
    uint256 public totalFundedTraders;

    event TraderRegistered(address indexed trader);
    event TraderStatusUpdated(address indexed trader, TraderStatus newStatus);
    event SystemPaused();
    event SystemUnpaused();

    bool public paused;

    constructor(
        address _token,
        address _reputation,
        address _treasury,
        address _marketIntake,
        address _evaluationEngine,
        address _fundedTrading,
        address _riskManager
    ) {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(ADMIN_ROLE, msg.sender);

        token = ProfitiaToken(_token);
        reputation = Reputation(_reputation);
        treasury = Treasury(payable(_treasury));
        marketIntake = MarketIntake(_marketIntake);
        evaluationEngine = EvaluationEngine(_evaluationEngine);
        fundedTrading = FundedTrading(_fundedTrading);
        riskManager = RiskManager(_riskManager);

        paused = false;
    }

    /**
     * @notice Register as a trader
     */
    function registerTrader() external {
        require(!isRegistered[msg.sender], "Already registered");
        require(!paused, "System paused");

        traders[msg.sender] = Trader({
            addr: msg.sender,
            status: TraderStatus.Registered,
            registeredAt: block.timestamp,
            currentEvaluationId: 0,
            fundedAccountId: 0,
            totalEvaluations: 0,
            passedEvaluations: 0
        });

        isRegistered[msg.sender] = true;
        totalTraders++;

        emit TraderRegistered(msg.sender);
    }

    /**
     * @notice Start evaluation
     */
    function startEvaluation(uint256 startingBalance) external payable nonReentrant {
        require(isRegistered[msg.sender], "Not registered");
        require(!paused, "System paused");

        Trader storage trader = traders[msg.sender];
        require(
            trader.status == TraderStatus.Registered || trader.status == TraderStatus.Evaluating,
            "Invalid status"
        );

        // Forward to evaluation engine
        uint256 evaluationId = evaluationEngine.startEvaluation{value: msg.value}(
            msg.sender,
            startingBalance
        );

        trader.currentEvaluationId = evaluationId;
        trader.status = TraderStatus.Evaluating;
        trader.totalEvaluations++;

        emit TraderStatusUpdated(msg.sender, TraderStatus.Evaluating);
    }

    /**
     * @notice Complete evaluation and fund account if passed
     */
    function completeEvaluation(address traderAddr) external onlyRole(ADMIN_ROLE) {
        require(isRegistered[traderAddr], "Not registered");

        Trader storage trader = traders[traderAddr];
        require(trader.status == TraderStatus.Evaluating, "Not evaluating");

        // Get evaluation status
        (, EvaluationEngine.EvaluationStatus status, , , ) = evaluationEngine.getEvaluationStatus(
            trader.currentEvaluationId
        );

        if (status == EvaluationEngine.EvaluationStatus.Passed) {
            trader.passedEvaluations++;

            // Issue reputation if first pass
            try reputation.getReputationByTrader(traderAddr) returns (
                Reputation.ReputationData memory
            ) {
                // Reputation exists, update it
                uint256 tokenId = reputation.traderToTokenId(traderAddr);
                reputation.updateReputation(tokenId, 100);
            } catch {
                // Issue new reputation
                reputation.issueReputation(traderAddr, 100);
            }

            // Fund account
            uint256 accountId = fundedTrading.fundAccount(
                traderAddr,
                10000 * 1e18, // Starting capital
                FundedTrading.AccountTier.Starter
            );

            trader.fundedAccountId = accountId;
            trader.status = TraderStatus.Funded;
            totalFundedTraders++;

            emit TraderStatusUpdated(traderAddr, TraderStatus.Funded);
        } else {
            trader.status = TraderStatus.Registered;
            emit TraderStatusUpdated(traderAddr, TraderStatus.Registered);
        }
    }

    /**
     * @notice Suspend trader
     */
    function suspendTrader(address traderAddr, string calldata reason)
        external
        onlyRole(ADMIN_ROLE)
    {
        require(isRegistered[traderAddr], "Not registered");

        Trader storage trader = traders[traderAddr];
        trader.status = TraderStatus.Suspended;

        // Suspend funded account if exists
        if (trader.fundedAccountId != 0) {
            fundedTrading.suspendAccount(trader.fundedAccountId, reason);
        }

        emit TraderStatusUpdated(traderAddr, TraderStatus.Suspended);
    }

    /**
     * @notice Get trader info
     */
    function getTraderInfo(address traderAddr)
        external
        view
        returns (
            TraderStatus status,
            uint256 registeredAt,
            uint256 totalEvaluations,
            uint256 passedEvaluations,
            uint256 fundedAccountId
        )
    {
        Trader memory trader = traders[traderAddr];
        return (
            trader.status,
            trader.registeredAt,
            trader.totalEvaluations,
            trader.passedEvaluations,
            trader.fundedAccountId
        );
    }

    /**
     * @notice Get protocol statistics
     */
    function getProtocolStats()
        external
        view
        returns (
            uint256 _totalTraders,
            uint256 _totalFundedTraders,
            uint256 firmExposure,
            bool _paused
        )
    {
        return (
            totalTraders,
            totalFundedTraders,
            riskManager.firmTotalExposure(),
            paused
        );
    }

    /**
     * @notice Pause system
     */
    function pause() external onlyRole(ADMIN_ROLE) {
        paused = true;
        emit SystemPaused();
    }

    /**
     * @notice Unpause system
     */
    function unpause() external onlyRole(ADMIN_ROLE) {
        paused = false;
        emit SystemUnpaused();
    }

    /**
     * @notice Emergency shutdown
     */
    function emergencyShutdown() external onlyRole(DEFAULT_ADMIN_ROLE) {
        paused = true;
        riskManager.activateKillSwitch("Emergency shutdown");
        emit SystemPaused();
    }
}
