// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {IMemeFactory} from "./interfaces/IMemeFactory.sol";

contract ArenaEngagement is Ownable {
    error InvalidToken();
    error CooldownActive(uint8 action, uint256 availableBlock);
    error InvalidCooldowns();

    uint8 public constant ACTION_GM = 1;
    uint8 public constant ACTION_ENGAGE = 2;
    uint8 public constant ACTION_BOOST = 3;

    uint256 public constant GM_POINTS = 1;
    uint256 public constant ENGAGE_POINTS = 3;
    uint256 public constant BOOST_POINTS = 10;

    struct UserTokenStats {
        uint32 gmCount;
        uint32 engageCount;
        uint32 boostCount;
        uint64 totalActions;
        uint40 lastGMBlock;
        uint40 lastEngageBlock;
        uint40 lastBoostBlock;
    }

    event CooldownsUpdated(uint40 gmBlocks, uint40 engageBlocks, uint40 boostBlocks);

    event TokenGM(
        address indexed token,
        address indexed user,
        uint256 tokenScore,
        uint256 userScore,
        uint32 tokenGMCount,
        uint32 userTokenGMCount,
        uint40 blockTimestamp
    );

    event TokenEngaged(
        address indexed token,
        address indexed user,
        uint256 tokenScore,
        uint256 userScore,
        uint32 tokenEngageCount,
        uint32 userTokenEngageCount,
        uint40 blockTimestamp
    );

    event TokenBoosted(
        address indexed token,
        address indexed user,
        uint256 tokenScore,
        uint256 userScore,
        uint32 tokenBoostCount,
        uint32 userTokenBoostCount,
        uint40 blockTimestamp
    );

    IMemeFactory public immutable factory;

    uint40 public gmCooldownBlocks;
    uint40 public engageCooldownBlocks;
    uint40 public boostCooldownBlocks;

    mapping(address token => uint256 score) public tokenScore;
    mapping(address user => uint256 score) public userScore;

    mapping(address token => uint32) public tokenGMCount;
    mapping(address token => uint32) public tokenEngageCount;
    mapping(address token => uint32) public tokenBoostCount;

    mapping(address user => uint64) public userTotalActions;
    mapping(address token => uint64) public tokenTotalActions;

    mapping(address user => mapping(address token => UserTokenStats)) private _userTokenStats;

    constructor(address owner_, address factory_, uint40 gmCdBlocks_, uint40 engageCdBlocks_, uint40 boostCdBlocks_)
        Ownable(owner_)
    {
        factory = IMemeFactory(factory_);
        _setCooldowns(gmCdBlocks_, engageCdBlocks_, boostCdBlocks_);
    }

    function setCooldowns(uint40 gmCdBlocks_, uint40 engageCdBlocks_, uint40 boostCdBlocks_) external onlyOwner {
        _setCooldowns(gmCdBlocks_, engageCdBlocks_, boostCdBlocks_);
    }

    function _setCooldowns(uint40 gmCdBlocks_, uint40 engageCdBlocks_, uint40 boostCdBlocks_) internal {
        // Keep it simple + sane: GM < Engage < Boost, and all nonzero.
        if (gmCdBlocks_ == 0 || engageCdBlocks_ == 0 || boostCdBlocks_ == 0) revert InvalidCooldowns();
        if (!(gmCdBlocks_ < engageCdBlocks_ && engageCdBlocks_ < boostCdBlocks_)) revert InvalidCooldowns();

        gmCooldownBlocks = gmCdBlocks_;
        engageCooldownBlocks = engageCdBlocks_;
        boostCooldownBlocks = boostCdBlocks_;

        emit CooldownsUpdated(gmCdBlocks_, engageCdBlocks_, boostCdBlocks_);
    }

    function gmToken(address token) external {
        _requireValidToken(token);
        UserTokenStats storage s = _userTokenStats[msg.sender][token];
        _enforceCooldown(ACTION_GM, s.lastGMBlock, gmCooldownBlocks);

        s.lastGMBlock = uint40(block.number);
        s.gmCount++;
        s.totalActions++;

        tokenGMCount[token]++;
        tokenTotalActions[token]++;
        userTotalActions[msg.sender]++;

        tokenScore[token] += GM_POINTS;
        userScore[msg.sender] += GM_POINTS;

        emit TokenGM(
            token,
            msg.sender,
            tokenScore[token],
            userScore[msg.sender],
            tokenGMCount[token],
            s.gmCount,
            uint40(block.timestamp)
        );
    }

    function engageToken(address token) external {
        _requireValidToken(token);
        UserTokenStats storage s = _userTokenStats[msg.sender][token];
        _enforceCooldown(ACTION_ENGAGE, s.lastEngageBlock, engageCooldownBlocks);

        s.lastEngageBlock = uint40(block.number);
        s.engageCount++;
        s.totalActions++;

        tokenEngageCount[token]++;
        tokenTotalActions[token]++;
        userTotalActions[msg.sender]++;

        tokenScore[token] += ENGAGE_POINTS;
        userScore[msg.sender] += ENGAGE_POINTS;

        emit TokenEngaged(
            token,
            msg.sender,
            tokenScore[token],
            userScore[msg.sender],
            tokenEngageCount[token],
            s.engageCount,
            uint40(block.timestamp)
        );
    }

    function boostToken(address token) external {
        _requireValidToken(token);
        UserTokenStats storage s = _userTokenStats[msg.sender][token];
        _enforceCooldown(ACTION_BOOST, s.lastBoostBlock, boostCooldownBlocks);

        s.lastBoostBlock = uint40(block.number);
        s.boostCount++;
        s.totalActions++;

        tokenBoostCount[token]++;
        tokenTotalActions[token]++;
        userTotalActions[msg.sender]++;

        tokenScore[token] += BOOST_POINTS;
        userScore[msg.sender] += BOOST_POINTS;

        emit TokenBoosted(
            token,
            msg.sender,
            tokenScore[token],
            userScore[msg.sender],
            tokenBoostCount[token],
            s.boostCount,
            uint40(block.timestamp)
        );
    }

    function userTokenStats(address user, address token) external view returns (UserTokenStats memory) {
        return _userTokenStats[user][token];
    }

    function nextAvailableBlocks(address user, address token)
        external
        view
        returns (uint256 gmBlock, uint256 engageBlock, uint256 boostBlock)
    {
        UserTokenStats storage s = _userTokenStats[user][token];
        gmBlock = uint256(s.lastGMBlock) + uint256(gmCooldownBlocks);
        engageBlock = uint256(s.lastEngageBlock) + uint256(engageCooldownBlocks);
        boostBlock = uint256(s.lastBoostBlock) + uint256(boostCooldownBlocks);
    }

    function _requireValidToken(address token) internal view {
        if (!factory.isMemeToken(token)) revert InvalidToken();
    }

    function _enforceCooldown(uint8 action, uint40 lastActionBlock, uint40 cooldownBlocks) internal view {
        if (lastActionBlock == 0) return;
        uint256 available = uint256(lastActionBlock) + uint256(cooldownBlocks);
        if (block.number < available) revert CooldownActive(action, available);
    }
}

