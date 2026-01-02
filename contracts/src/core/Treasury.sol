// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title Treasury
 * @notice Multi-pool treasury system for Profitia
 * @dev Separate pools: Operating, Payout, Risk Reserve
 */
contract Treasury is AccessControl, ReentrancyGuard {
    using SafeERC20 for IERC20;

    bytes32 public constant MANAGER_ROLE = keccak256("MANAGER_ROLE");
    bytes32 public constant PAYOUT_ROLE = keccak256("PAYOUT_ROLE");

    enum Pool {
        Operating,      // Evaluation fees
        Payout,         // Trader profits
        RiskReserve     // Insurance pool
    }

    struct PoolBalance {
        uint256 balance;
        uint256 reserved;
        uint256 totalIn;
        uint256 totalOut;
    }

    mapping(Pool => PoolBalance) public pools;
    mapping(address => uint256) public pendingPayouts;

    uint256 public weeklyPayoutCap;
    uint256 public monthlyPayoutCap;
    uint256 public currentWeekPayouts;
    uint256 public currentMonthPayouts;
    uint256 public weekStartTime;
    uint256 public monthStartTime;

    event Deposit(Pool indexed pool, address indexed from, uint256 amount);
    event Withdrawal(Pool indexed pool, address indexed to, uint256 amount);
    event PayoutScheduled(address indexed trader, uint256 amount);
    event PayoutProcessed(address indexed trader, uint256 amount);
    event PayoutCapUpdated(uint256 weeklyCap, uint256 monthlyCap);

    constructor(uint256 _weeklyPayoutCap, uint256 _monthlyPayoutCap) {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(MANAGER_ROLE, msg.sender);

        weeklyPayoutCap = _weeklyPayoutCap;
        monthlyPayoutCap = _monthlyPayoutCap;
        weekStartTime = block.timestamp;
        monthStartTime = block.timestamp;
    }

    /**
     * @notice Deposit funds to specific pool
     */
    function deposit(Pool pool, uint256 amount) external payable {
        require(amount > 0, "Amount must be > 0");
        require(msg.value == amount, "Value mismatch");

        pools[pool].balance += amount;
        pools[pool].totalIn += amount;

        emit Deposit(pool, msg.sender, amount);
    }

    /**
     * @notice Deposit token to specific pool
     */
    function depositToken(Pool pool, address token, uint256 amount) external {
        require(amount > 0, "Amount must be > 0");

        IERC20(token).safeTransferFrom(msg.sender, address(this), amount);

        pools[pool].balance += amount;
        pools[pool].totalIn += amount;

        emit Deposit(pool, msg.sender, amount);
    }

    /**
     * @notice Schedule payout for trader
     */
    function schedulePayout(address trader, uint256 amount) external onlyRole(PAYOUT_ROLE) {
        require(amount > 0, "Amount must be > 0");
        require(pools[Pool.Payout].balance >= amount, "Insufficient payout pool");

        pools[Pool.Payout].reserved += amount;
        pendingPayouts[trader] += amount;

        emit PayoutScheduled(trader, amount);
    }

    /**
     * @notice Process pending payout with throttling
     */
    function processPayout(address trader) external nonReentrant {
        uint256 amount = pendingPayouts[trader];
        require(amount > 0, "No pending payout");

        _resetPayoutPeriods();

        require(currentWeekPayouts + amount <= weeklyPayoutCap, "Weekly cap exceeded");
        require(currentMonthPayouts + amount <= monthlyPayoutCap, "Monthly cap exceeded");

        pendingPayouts[trader] = 0;
        pools[Pool.Payout].balance -= amount;
        pools[Pool.Payout].reserved -= amount;
        pools[Pool.Payout].totalOut += amount;

        currentWeekPayouts += amount;
        currentMonthPayouts += amount;

        (bool success, ) = trader.call{value: amount}("");
        require(success, "Transfer failed");

        emit PayoutProcessed(trader, amount);
    }

    /**
     * @notice Transfer between pools
     */
    function transferBetweenPools(Pool from, Pool to, uint256 amount) external onlyRole(MANAGER_ROLE) {
        require(amount > 0, "Amount must be > 0");
        require(pools[from].balance - pools[from].reserved >= amount, "Insufficient available balance");

        pools[from].balance -= amount;
        pools[to].balance += amount;
    }

    /**
     * @notice Emergency withdrawal from operating pool
     */
    function emergencyWithdraw(address to, uint256 amount) external onlyRole(DEFAULT_ADMIN_ROLE) {
        require(amount > 0, "Amount must be > 0");
        require(pools[Pool.Operating].balance >= amount, "Insufficient balance");

        pools[Pool.Operating].balance -= amount;
        pools[Pool.Operating].totalOut += amount;

        (bool success, ) = to.call{value: amount}("");
        require(success, "Transfer failed");

        emit Withdrawal(Pool.Operating, to, amount);
    }

    /**
     * @notice Update payout caps
     */
    function updatePayoutCaps(uint256 _weeklyPayoutCap, uint256 _monthlyPayoutCap)
        external
        onlyRole(DEFAULT_ADMIN_ROLE)
    {
        weeklyPayoutCap = _weeklyPayoutCap;
        monthlyPayoutCap = _monthlyPayoutCap;
        emit PayoutCapUpdated(_weeklyPayoutCap, _monthlyPayoutCap);
    }

    /**
     * @notice Get available balance in pool (excluding reserved)
     */
    function getAvailableBalance(Pool pool) external view returns (uint256) {
        return pools[pool].balance - pools[pool].reserved;
    }

    /**
     * @notice Reset payout periods if time has elapsed
     */
    function _resetPayoutPeriods() internal {
        if (block.timestamp >= weekStartTime + 1 weeks) {
            currentWeekPayouts = 0;
            weekStartTime = block.timestamp;
        }

        if (block.timestamp >= monthStartTime + 30 days) {
            currentMonthPayouts = 0;
            monthStartTime = block.timestamp;
        }
    }

    receive() external payable {
        // Default deposits to operating pool
        pools[Pool.Operating].balance += msg.value;
        pools[Pool.Operating].totalIn += msg.value;
        emit Deposit(Pool.Operating, msg.sender, msg.value);
    }
}
