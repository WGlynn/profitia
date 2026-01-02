// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title Errors
 * @notice Custom errors for gas optimization (saves ~50-100 gas per revert)
 * @dev Use custom errors instead of require strings
 */
library Errors {
    // Access Control
    error Unauthorized();
    error NotOwner();
    error InvalidRole();

    // Validation
    error ZeroAddress();
    error ZeroAmount();
    error InvalidAmount();
    error InvalidParameter();
    error ArrayLengthMismatch();

    // State
    error AlreadyExists();
    error NotFound();
    error NotActive();
    error AlreadyClosed();
    error Expired();
    error NotExpired();

    // Trading
    error InsufficientBalance();
    error InsufficientCapital();
    error InsufficientLiquidity();
    error ExceedsLimit();
    error TradeNotAllowed(string reason);
    error PositionLimitReached();
    error SlippageExceeded();

    // Risk
    error ExposureLimitExceeded();
    error DrawdownLimitExceeded();
    error DailyLossLimitExceeded();
    error CorrelationLimitExceeded();

    // System
    error SystemPaused();
    error KillSwitchActive();
    error MarketHalted();

    // Evaluation
    error EvaluationNotActive();
    error EvaluationFailed();
    error InsufficientFee();
    error MinimumRequirementNotMet();

    // Payout
    error PayoutCapExceeded();
    error NoPayoutPending();
    error PayoutFailed();
}
