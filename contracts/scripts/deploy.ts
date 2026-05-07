import { network } from "hardhat";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

type Address = `0x${string}`;

const networkName = process.env.HARDHAT_NETWORK ?? "hardhat";
const { ethers } = await network.create(networkName);

async function main() {
  const [deployer] = await ethers.getSigners();
  const deployerAddress = (await deployer.getAddress()) as Address;

  console.log("Deploying with:", deployerAddress);
  console.log("Balance:", ethers.formatEther(await ethers.provider.getBalance(deployerAddress)), "RITUAL");

  const MemeFactory = await ethers.getContractFactory("MemeFactory");
  const factory = await MemeFactory.deploy(deployerAddress);
  await factory.waitForDeployment();
  const factoryAddress = (await factory.getAddress()) as Address;

  // Cooldowns in blocks (Ritual ~350ms per block, conservative)
  // GM: ~7s (20 blocks), Engage: ~21s (60 blocks), Boost: ~105s (300 blocks)
  const ArenaEngagement = await ethers.getContractFactory("ArenaEngagement");
  const arena = await ArenaEngagement.deploy(deployerAddress, factoryAddress, 20, 60, 300);
  await arena.waitForDeployment();
  const arenaAddress = (await arena.getAddress()) as Address;

  console.log("MemeFactory:", factoryAddress);
  console.log("ArenaEngagement:", arenaAddress);

  const chainId = Number((await ethers.provider.getNetwork()).chainId);
  const outDir = path.join(process.cwd(), "deployments");
  await mkdir(outDir, { recursive: true });
  const outPath = path.join(outDir, `${chainId}.json`);

  const payload = {
    chainId,
    deployedAt: new Date().toISOString(),
    deployer: deployerAddress,
    contracts: {
      MemeFactory: factoryAddress,
      ArenaEngagement: arenaAddress,
    },
  };

  await writeFile(outPath, JSON.stringify(payload, null, 2), "utf8");
  console.log("Wrote deployment:", outPath);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});

