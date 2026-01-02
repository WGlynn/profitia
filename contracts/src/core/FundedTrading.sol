// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "../interfaces/IPandoraMarket.sol";
import "../risk/RiskManager.sol";

/**
 * @title FundedTrading
 * @notice Live capital allocation for passed traders
 * @dev Tiered risk access, pre-execution rule enforcement
 */
contract FundedTrading is AccessControl, ReentrancyGuard {
    bytes32 public constant FUND_MANAGER_ROLE = keccak256("FUND_MANAGER_ROLE");

    enum AccountTier {
        Starter,
        Intermediate,
        Advanced,
        Professional
    }

    struct FundedAccount {
        address trader;
        uint256 allocatedCapital;
        uint256 currentCapital;
        uint256 maxRiskPerTrade;
        AccountTier tier;
        uint256 createdAt;
        uint256 lastTradeTime;
        int256 totalPnL;
        uint256 totalTrades;
        bool active;
    }

    struct Trade {
        uint256 accountId;
        uint256 marketId;
        uint256 outcomeId;
        uint256 amount;
        uint256 entryPrice;
        uint256 exitPrice;
        bool isLong;
        bool closed;
        uint256 openTime;
        uint256 closeTime;
        int256 pnl;
    }

    struct TierLimits {
        uint256 maxCapital;
        uint256 maxRiskPct;
        uint256 maxPositions;
        uint256 scalingThreshold;
    }

    IPandoraMarket public pandoraMarket;
    RiskManager public riskManager;

    mapping(uint256 => FundedAccount) public fundedAccounts;
    mapping(address => uint256) public traderToAccountId;
    mapping(uint256 => Trade[]) public accountTrades;
    mapping(AccountTier => TierLimits) public tierLimits;

    uint256 private _accountIdCounter;

    event AccountFunded(uint256 indexed accountId, address indexed trader, uint256 capital, AccountTier tier);
    event TradeOpened(uint256 indexed accountId, uint256 indexed tradeId, uint256 marketId, uint256 amount);
    event TradeClosed(uint256 indexed accountId, uint256 indexed tradeId, int256 pnl);
    event AccountScaled(uint256 indexed accountId, AccountTier newTier, uint256 newCapital);
    event AccountSuspended(uint256 indexed accountId, string reason);

    constructor(address _pandoraMarket, address _riskManager) {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(FUND_MANAGER_ROLE, msg.sender);

        pandoraMarket = IPandoraMarket(_pandoraMarket);
        riskManager = RiskManager(_riskManager);

        // Set tier limits
        tierLimits[AccountTier.Starter] = TierLimits({
            maxCapital: 10000 * 1e18,
            maxRiskPct: 100, // 1%
            maxPositions: 3,
            scalingThreshold: 1000 * 1e18 // $1000 profit
        });

        tierLimits[AccountTier.Intermediate] = TierLimits({
            maxCapital: 50000 * 1e18,
            maxRiskPct: 200, // 2%
            maxPositions: 5,
            scalingThreshold: 5000 * 1e18
        });

        tierLimits[AccountTier.Advanced] = TierLimits({
            maxCapital: 100000 * 1e18,
            maxRiskPct: 300, // 3%
            maxPositions: 10,
            scalingThreshold: 10000 * 1e18
        });

        tierLimits[AccountTier.Professional] = TierLimits({
            maxCapital: 500000 * 1e18,
            maxRiskPct: 500, // 5%
            maxPositions: 20,
            scalingThreshold: 0 // No further scaling
        });
    }

    /**
     * @notice Create funded account for trader
     */
    function fundAccount(address trader, uint256 capital, AccountTier tier)
        external
        onlyRole(FUND_MANAGER_ROLE)
        returns (uint256)
    {
        require(traderToAccountId[trader] == 0, "Account already exists");
        require(capital <= tierLimits[tier].maxCapital, "Capital exceeds tier limit");

        _accountIdCounter++;
        uint256 accountId = _accountIdCounter;

        uint256 maxRiskPerTrade = (capital * tierLimits[tier].maxRiskPct) / 10000;

        fundedAccounts[accountId] = FundedAccount({
            trader: trader,
            allocatedCapital: capital,
            currentCapital: capital,
            maxRiskPerTrade: maxRiskPerTrade,
            tier: tier,
            createdAt: block.timestamp,
            lastTradeTime: 0,
            totalPnL: 0,
            totalTrades: 0,
            active: true
        });

        traderToAccountId[trader] = accountId;

        emit AccountFunded(accountId, trader, capital, tier);
        return accountId;
    }

    /**
     * @notice Open new trade
     */
    function openTrade(
        uint256 accountId,
        uint256 marketId,
        uint256 outcomeId,
        uint256 amount,
        bool isLong
    ) external nonReentrant returns (uint256) {
        FundedAccount storage account = fundedAccounts[accountId];
        require(account.active, "Account not active");
        require(msg.sender == account.trader, "Not account owner");

        // Check position limits
        uint256 openPositions = _countOpenPositions(accountId);
        require(openPositions < tierLimits[account.tier].maxPositions, "Max positions reached");

        // Get current price
        uint256 price = pandoraMarket.getPrice(marketId, outcomeId);
        uint256 notionalValue = (amount * price) / 1e18;

        // Check risk limits
        require(notionalValue <= account.maxRiskPerTrade, "Exceeds max risk per trade");
        require(notionalValue <= account.currentCapital, "Insufficient capital");

        // Check with risk manager
        (bool allowed, string memory reason) = riskManager.checkTradeAllowed(
            account.trader,
            marketId,
            outcomeId,
            amount,
            price
        );
        require(allowed, reason);

        // Execute trade on Pandora
        if (isLong) {
            pandoraMarket.buy(marketId, outcomeId, amount);
        } else {
            pandoraMarket.sell(marketId, outcomeId, amount);
        }

        // Record trade
        uint256 tradeId = accountTrades[accountId].length;
        accountTrades[accountId].push(
            Trade({
                accountId: accountId,
                marketId: marketId,
                outcomeId: outcomeId,
                amount: amount,
                entryPrice: price,
                exitPrice: 0,
                isLong: isLong,
                closed: false,
                openTime: block.timestamp,
                closeTime: 0,
                pnl: 0
            })
        );

        // Update account
        account.currentCapital -= notionalValue;
        account.lastTradeTime = block.timestamp;
        account.totalTrades++;

        // Record position with risk manager
        riskManager.recordPosition(account.trader, marketId, outcomeId, amount, price, isLong);

        emit TradeOpened(accountId, tradeId, marketId, amount);
        return tradeId;
    }

    /**
     * @notice Close trade
     */
    function closeTrade(uint256 accountId, uint256 tradeId) external nonReentrant {
        FundedAccount storage account = fundedAccounts[accountId];
        require(msg.sender == account.trader, "Not account owner");
        require(tradeId < accountTrades[accountId].length, "Invalid trade ID");

        Trade storage trade = accountTrades[accountId][tradeId];
        require(!trade.closed, "Trade already closed");

        // Get exit price
        uint256 exitPrice = pandoraMarket.getPrice(trade.marketId, trade.outcomeId);

        // Execute close on Pandora
        if (trade.isLong) {
            pandoraMarket.sell(trade.marketId, trade.outcomeId, trade.amount);
        } else {
            pandoraMarket.buy(trade.marketId, trade.outcomeId, trade.amount);
        }

        // Calculate PnL
        int256 priceDiff = int256(exitPrice) - int256(trade.entryPrice);
        if (!trade.isLong) {
            priceDiff = -priceDiff;
        }
        int256 pnl = (int256(trade.amount) * priceDiff) / 1e18;

        // Update trade
        trade.exitPrice = exitPrice;
        trade.closed = true;
        trade.closeTime = block.timestamp;
        trade.pnl = pnl;

        // Update account
        uint256 returnAmount = (trade.amount * exitPrice) / 1e18;
        account.currentCapital += returnAmount;
        account.totalPnL += pnl;

        // Close position with risk manager
        riskManager.closePosition(account.trader, trade.marketId, trade.outcomeId, trade.amount, exitPrice);

        emit TradeClosed(accountId, tradeId, pnl);

        // Check for tier scaling
        _checkScaling(accountId);
    }

    /**
     * @notice Check and apply tier scaling
     */
    function _checkScaling(uint256 accountId) internal {
        FundedAccount storage account = fundedAccounts[accountId];

        if (account.tier == AccountTier.Professional) {
            return; // Max tier
        }

        TierLimits memory currentLimits = tierLimits[account.tier];

        if (account.totalPnL >= int256(currentLimits.scalingThreshold)) {
            AccountTier newTier = AccountTier(uint8(account.tier) + 1);
            TierLimits memory newLimits = tierLimits[newTier];

            account.tier = newTier;
            account.allocatedCapital = newLimits.maxCapital;
            account.maxRiskPerTrade = (newLimits.maxCapital * newLimits.maxRiskPct) / 10000;

            emit AccountScaled(accountId, newTier, newLimits.maxCapital);
        }
    }

    /**
     * @notice Suspend account
     */
    function suspendAccount(uint256 accountId, string calldata reason)
        external
        onlyRole(FUND_MANAGER_ROLE)
    {
        fundedAccounts[accountId].active = false;
        emit AccountSuspended(accountId, reason);
    }

    /**
     * @notice Count open positions
     */
    function _countOpenPositions(uint256 accountId) internal view returns (uint256) {
        uint256 count = 0;
        Trade[] storage trades = accountTrades[accountId];

        for (uint256 i = 0; i < trades.length; i++) {
            if (!trades[i].closed) {
                count++;
            }
        }

        return count;
    }

    /**
     * @notice Get account details
     */
    function getAccountDetails(uint256 accountId)
        external
        view
        returns (
            address trader,
            uint256 allocatedCapital,
            uint256 currentCapital,
            AccountTier tier,
            int256 totalPnL,
            uint256 totalTrades,
            bool active
        )
    {
        FundedAccount storage account = fundedAccounts[accountId];
        return (
            account.trader,
            account.allocatedCapital,
            account.currentCapital,
            account.tier,
            account.totalPnL,
            account.totalTrades,
            account.active
        );
    }

    /**
     * @notice Get account trades
     */
    function getAccountTrades(uint256 accountId) external view returns (Trade[] memory) {
        return accountTrades[accountId];
    }

    /**
     * @notice Update tier limits
     */
    function updateTierLimits(
        AccountTier tier,
        uint256 maxCapital,
        uint256 maxRiskPct,
        uint256 maxPositions,
        uint256 scalingThreshold
    ) external onlyRole(DEFAULT_ADMIN_ROLE) {
        tierLimits[tier] = TierLimits({
            maxCapital: maxCapital,
            maxRiskPct: maxRiskPct,
            maxPositions: maxPositions,
            scalingThreshold: scalingThreshold
        });
    }
}
