// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title DataTypes
 * @notice Shared data structures for gas-efficient storage packing
 * @dev Pack variables to optimize storage slots
 */
library DataTypes {
    /**
     * @notice Packed trader account data (fits in 3 storage slots)
     */
    struct PackedAccount {
        address trader;          // 20 bytes
        uint96 allocatedCapital; // 12 bytes (slot 1: 32 bytes)
        uint96 currentCapital;   // 12 bytes
        uint32 createdAt;        // 4 bytes
        uint8 tier;              // 1 byte
        bool active;             // 1 byte (slot 2: 30 bytes)
        uint128 totalPnL;        // 16 bytes (signed, using int128 in actual implementation)
        uint64 totalTrades;      // 8 bytes
        uint32 lastTradeTime;    // 4 bytes (slot 3: 28 bytes)
    }

    /**
     * @notice Packed trade data (fits in 3 storage slots)
     */
    struct PackedTrade {
        uint128 amount;          // 16 bytes
        uint64 marketId;         // 8 bytes
        uint32 outcomeId;        // 4 bytes
        uint32 openTime;         // 4 bytes (slot 1: 32 bytes)
        uint128 entryPrice;      // 16 bytes
        uint64 accountId;        // 8 bytes
        uint32 closeTime;        // 4 bytes
        bool isLong;             // 1 byte
        bool closed;             // 1 byte (slot 2: 30 bytes)
        uint128 exitPrice;       // 16 bytes
        int128 pnl;              // 16 bytes (slot 3: 32 bytes)
    }

    /**
     * @notice Risk limits configuration
     */
    struct RiskLimits {
        uint128 maxTraderExposure;
        uint128 maxMarketExposure;
        uint128 maxOutcomeExposure;
        uint128 maxFirmExposure;
        uint64 correlationThreshold;
        uint32 lastUpdate;
    }

    /**
     * @notice Evaluation parameters
     */
    struct EvaluationParams {
        uint16 maxDailyLossBps;      // Basis points (e.g., 500 = 5%)
        uint16 maxTotalDrawdownBps;  // Basis points
        uint128 maxPositionSize;
        uint32 minTradingDays;
        uint32 evaluationDuration;
        uint128 evaluationFee;
    }
}
