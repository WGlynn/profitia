// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/access/AccessControl.sol";

/**
 * @title Reputation
 * @notice Soulbound NFT for trader reputation
 * @dev Non-transferable reputation tokens earned via performance
 */
contract Reputation is ERC721, AccessControl {
    bytes32 public constant ISSUER_ROLE = keccak256("ISSUER_ROLE");

    uint256 private _tokenIdCounter;

    struct ReputationData {
        uint256 score;
        uint256 earnedAt;
        uint256 level;
        bool active;
    }

    mapping(uint256 => ReputationData) public reputations;
    mapping(address => uint256) public traderToTokenId;

    event ReputationIssued(address indexed trader, uint256 indexed tokenId, uint256 score);
    event ReputationUpdated(uint256 indexed tokenId, uint256 newScore, uint256 newLevel);
    event ReputationRevoked(uint256 indexed tokenId);

    constructor() ERC721("Profitia Reputation", "PROF-REP") {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(ISSUER_ROLE, msg.sender);
    }

    /**
     * @notice Issue reputation token to trader
     */
    function issueReputation(address trader, uint256 initialScore) external onlyRole(ISSUER_ROLE) returns (uint256) {
        require(traderToTokenId[trader] == 0, "Reputation already exists");

        _tokenIdCounter++;
        uint256 tokenId = _tokenIdCounter;

        _safeMint(trader, tokenId);

        reputations[tokenId] = ReputationData({
            score: initialScore,
            earnedAt: block.timestamp,
            level: _calculateLevel(initialScore),
            active: true
        });

        traderToTokenId[trader] = tokenId;

        emit ReputationIssued(trader, tokenId, initialScore);
        return tokenId;
    }

    /**
     * @notice Update reputation score
     */
    function updateReputation(uint256 tokenId, uint256 newScore) external onlyRole(ISSUER_ROLE) {
        require(reputations[tokenId].active, "Reputation not active");

        reputations[tokenId].score = newScore;
        reputations[tokenId].level = _calculateLevel(newScore);

        emit ReputationUpdated(tokenId, newScore, reputations[tokenId].level);
    }

    /**
     * @notice Revoke reputation token
     */
    function revokeReputation(uint256 tokenId) external onlyRole(ISSUER_ROLE) {
        require(reputations[tokenId].active, "Already revoked");

        reputations[tokenId].active = false;
        address owner = ownerOf(tokenId);
        traderToTokenId[owner] = 0;

        emit ReputationRevoked(tokenId);
    }

    /**
     * @notice Get trader's reputation data
     */
    function getReputationByTrader(address trader) external view returns (ReputationData memory) {
        uint256 tokenId = traderToTokenId[trader];
        require(tokenId != 0, "No reputation");
        return reputations[tokenId];
    }

    /**
     * @notice Check if trader meets minimum reputation level
     */
    function meetsMinimumLevel(address trader, uint256 minLevel) external view returns (bool) {
        uint256 tokenId = traderToTokenId[trader];
        if (tokenId == 0) return false;
        return reputations[tokenId].active && reputations[tokenId].level >= minLevel;
    }

    /**
     * @notice Calculate level from score
     */
    function _calculateLevel(uint256 score) internal pure returns (uint256) {
        if (score < 100) return 1;
        if (score < 500) return 2;
        if (score < 1000) return 3;
        if (score < 5000) return 4;
        return 5;
    }

    /**
     * @notice Prevent transfers (soulbound)
     */
    function _update(address to, address from, uint256 tokenId, address auth)
        internal
        override
        returns (address)
    {
        require(from == address(0) || to == address(0), "Soulbound: transfer not allowed");
        return super._update(to, from, tokenId, auth);
    }

    // Required overrides
    function supportsInterface(bytes4 interfaceId)
        public
        view
        override(ERC721, AccessControl)
        returns (bool)
    {
        return super.supportsInterface(interfaceId);
    }
}
