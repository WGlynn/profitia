// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/AccessControl.sol";
import "../interfaces/IPandoraMarket.sol";

/**
 * @title MarketIntake
 * @notice Ingests and filters Pandora markets
 * @dev Read-only access to Pandora, applies filtering rules
 */
contract MarketIntake is AccessControl {
    bytes32 public constant CURATOR_ROLE = keccak256("CURATOR_ROLE");

    IPandoraMarket public pandoraMarket;

    struct MarketFilter {
        uint256 minLiquidity;
        uint256 minTimeToExpiry;
        uint256 maxVolatility;
        bool requiresOracle;
    }

    struct ApprovedMarket {
        uint256 pandoraMarketId;
        uint256 approvedAt;
        bool active;
        string category;
    }

    MarketFilter public filter;
    mapping(uint256 => ApprovedMarket) public approvedMarkets;
    mapping(string => uint256) public categoryExposureCaps;

    uint256[] public approvedMarketIds;

    event MarketApproved(uint256 indexed marketId, string category);
    event MarketRemoved(uint256 indexed marketId);
    event FilterUpdated(uint256 minLiquidity, uint256 minTimeToExpiry, uint256 maxVolatility);
    event CategoryCapUpdated(string category, uint256 cap);

    constructor(address _pandoraMarket) {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(CURATOR_ROLE, msg.sender);

        pandoraMarket = IPandoraMarket(_pandoraMarket);

        filter = MarketFilter({
            minLiquidity: 10000 * 1e18,
            minTimeToExpiry: 1 days,
            maxVolatility: 50, // 50%
            requiresOracle: true
        });
    }

    /**
     * @notice Evaluate and approve market
     */
    function approveMarket(uint256 pandoraMarketId, string calldata category)
        external
        onlyRole(CURATOR_ROLE)
    {
        require(!approvedMarkets[pandoraMarketId].active, "Already approved");

        IPandoraMarket.Market memory market = pandoraMarket.getMarket(pandoraMarketId);

        require(market.liquidity >= filter.minLiquidity, "Insufficient liquidity");
        require(market.expiryTime >= block.timestamp + filter.minTimeToExpiry, "Expiry too soon");
        if (filter.requiresOracle) {
            require(market.oracle != address(0), "Oracle required");
        }

        approvedMarkets[pandoraMarketId] = ApprovedMarket({
            pandoraMarketId: pandoraMarketId,
            approvedAt: block.timestamp,
            active: true,
            category: category
        });

        approvedMarketIds.push(pandoraMarketId);

        emit MarketApproved(pandoraMarketId, category);
    }

    /**
     * @notice Remove market from approved list
     */
    function removeMarket(uint256 marketId) external onlyRole(CURATOR_ROLE) {
        require(approvedMarkets[marketId].active, "Not approved");

        approvedMarkets[marketId].active = false;

        emit MarketRemoved(marketId);
    }

    /**
     * @notice Update filter criteria
     */
    function updateFilter(
        uint256 _minLiquidity,
        uint256 _minTimeToExpiry,
        uint256 _maxVolatility,
        bool _requiresOracle
    ) external onlyRole(CURATOR_ROLE) {
        filter = MarketFilter({
            minLiquidity: _minLiquidity,
            minTimeToExpiry: _minTimeToExpiry,
            maxVolatility: _maxVolatility,
            requiresOracle: _requiresOracle
        });

        emit FilterUpdated(_minLiquidity, _minTimeToExpiry, _maxVolatility);
    }

    /**
     * @notice Set category exposure cap
     */
    function setCategoryCap(string calldata category, uint256 cap) external onlyRole(CURATOR_ROLE) {
        categoryExposureCaps[category] = cap;
        emit CategoryCapUpdated(category, cap);
    }

    /**
     * @notice Check if market is approved
     */
    function isMarketApproved(uint256 marketId) external view returns (bool) {
        return approvedMarkets[marketId].active;
    }

    /**
     * @notice Get all approved market IDs
     */
    function getApprovedMarkets() external view returns (uint256[] memory) {
        uint256 activeCount = 0;
        for (uint256 i = 0; i < approvedMarketIds.length; i++) {
            if (approvedMarkets[approvedMarketIds[i]].active) {
                activeCount++;
            }
        }

        uint256[] memory active = new uint256[](activeCount);
        uint256 index = 0;
        for (uint256 i = 0; i < approvedMarketIds.length; i++) {
            if (approvedMarkets[approvedMarketIds[i]].active) {
                active[index] = approvedMarketIds[i];
                index++;
            }
        }

        return active;
    }

    /**
     * @notice Get market category
     */
    function getMarketCategory(uint256 marketId) external view returns (string memory) {
        require(approvedMarkets[marketId].active, "Market not approved");
        return approvedMarkets[marketId].category;
    }

    /**
     * @notice Batch approve markets
     */
    function batchApproveMarkets(uint256[] calldata marketIds, string[] calldata categories)
        external
        onlyRole(CURATOR_ROLE)
    {
        require(marketIds.length == categories.length, "Length mismatch");

        for (uint256 i = 0; i < marketIds.length; i++) {
            if (!approvedMarkets[marketIds[i]].active) {
                approvedMarkets[marketIds[i]] = ApprovedMarket({
                    pandoraMarketId: marketIds[i],
                    approvedAt: block.timestamp,
                    active: true,
                    category: categories[i]
                });

                approvedMarketIds.push(marketIds[i]);
                emit MarketApproved(marketIds[i], categories[i]);
            }
        }
    }
}
