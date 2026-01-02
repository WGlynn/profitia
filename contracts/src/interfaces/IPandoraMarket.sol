// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title IPandoraMarket
 * @notice Interface for Pandora prediction market
 */
interface IPandoraMarket {
    struct Market {
        string question;
        uint256 liquidity;
        uint256 expiryTime;
        uint256 resolutionTime;
        bool resolved;
        uint8 outcomeCount;
        address oracle;
    }

    struct Outcome {
        uint256 id;
        string name;
        uint256 price;
        uint256 volume;
    }

    function getMarket(uint256 marketId) external view returns (Market memory);
    function getOutcome(uint256 marketId, uint256 outcomeId) external view returns (Outcome memory);
    function getPrice(uint256 marketId, uint256 outcomeId) external view returns (uint256);
    function buy(uint256 marketId, uint256 outcomeId, uint256 amount) external returns (uint256);
    function sell(uint256 marketId, uint256 outcomeId, uint256 amount) external returns (uint256);
    function getLiquidity(uint256 marketId) external view returns (uint256);
}
