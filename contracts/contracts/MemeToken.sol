// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

contract MemeToken is ERC20 {
    address public immutable creator;
    string public metadataURI;

    constructor(
        address creator_,
        string memory name_,
        string memory symbol_,
        uint256 supply_,
        string memory metadataURI_
    ) ERC20(name_, symbol_) {
        creator = creator_;
        metadataURI = metadataURI_;
        _mint(creator_, supply_);
    }
}

