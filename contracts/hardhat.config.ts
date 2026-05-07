import hardhatToolboxMochaEthersPlugin from "@nomicfoundation/hardhat-toolbox-mocha-ethers";
import { configVariable, defineConfig } from "hardhat/config";
import "dotenv/config";

export default defineConfig({
  plugins: [hardhatToolboxMochaEthersPlugin],
  solidity: {
    profiles: {
      default: {
        version: "0.8.24",
        settings: {
          optimizer: { enabled: true, runs: 200 },
        },
      },
      production: {
        version: "0.8.24",
        settings: {
          optimizer: { enabled: true, runs: 500 },
        },
      },
    },
  },
  networks: {
    hardhat: {
      type: "edr-simulated",
      chainType: "l1",
    },
    ritual: {
      type: "http",
      chainType: "l1",
      url: configVariable("RITUAL_RPC_URL"),
      chainId: 1979,
      accounts: [configVariable("RITUAL_PRIVATE_KEY")],
    },
  },
  etherscan: {
    apiKey: {
      ritual: "unused",
    },
    customChains: [
      {
        network: "ritual",
        chainId: 1979,
        urls: {
          apiURL: configVariable("RITUAL_VERIFIER_URL"),
          browserURL: "https://explorer.ritualfoundation.org",
        },
      },
    ],
  },
});

