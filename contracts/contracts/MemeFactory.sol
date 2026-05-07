// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {MemeToken} from "./MemeToken.sol";

contract MemeFactory is Ownable {
    error InvalidSupply();
    error EmptyString();

    event MemeTokenCreated(
        address indexed token,
        address indexed creator,
        string name,
        string symbol,
        uint256 supply,
        string metadataURI,
        uint40 blockTimestamp
    );

    address[] private _allTokens;
    mapping(address token => bool) private _isMemeToken;
    mapping(address creator => address[] tokens) private _tokensByCreator;

    constructor(address owner_) Ownable(owner_) {}

    function createMemeToken(
        string calldata name_,
        string calldata symbol_,
        uint256 supply_,
        string calldata metadataURI_
    ) external returns (address token) {
        if (bytes(name_).length == 0 || bytes(symbol_).length == 0) revert EmptyString();
        if (supply_ == 0) revert InvalidSupply();

        MemeToken t = new MemeToken(msg.sender, name_, symbol_, supply_, metadataURI_);
        token = address(t);

        _allTokens.push(token);
        _isMemeToken[token] = true;
        _tokensByCreator[msg.sender].push(token);

        emit MemeTokenCreated(
            token,
            msg.sender,
            name_,
            symbol_,
            supply_,
            metadataURI_,
            uint40(block.timestamp)
        );
    }

    function allTokensLength() external view returns (uint256) {
        return _allTokens.length;
    }

    function allTokens(uint256 index) external view returns (address) {
        return _allTokens[index];
    }

    function tokensByCreatorLength(address creator) external view returns (uint256) {
        return _tokensByCreator[creator].length;
    }

    function tokensByCreator(address creator, uint256 index) external view returns (address) {
        return _tokensByCreator[creator][index];
    }

    function isMemeToken(address token) external view returns (bool) {
        return _isMemeToken[token];
    }
}

