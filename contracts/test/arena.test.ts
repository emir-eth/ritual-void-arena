import { expect } from "chai";
import { network } from "hardhat";

const { ethers } = await network.create();

describe("Ritual Void Arena v1", function () {
  async function mineBlocks(n: number) {
    // Hardhat expects hex-encoded count
    await ethers.provider.send("hardhat_mine", [`0x${n.toString(16)}`]);
  }

  async function deploy() {
    const [owner, alice, bob] = await ethers.getSigners();

    const MemeFactory = await ethers.getContractFactory("MemeFactory");
    const factory = await MemeFactory.deploy(await owner.getAddress());
    await factory.waitForDeployment();

    const ArenaEngagement = await ethers.getContractFactory("ArenaEngagement");
    const arena = await ArenaEngagement.deploy(await owner.getAddress(), await factory.getAddress(), 2, 4, 8);
    await arena.waitForDeployment();

    return { owner, alice, bob, factory, arena };
  }

  it("creates a meme token via factory and emits event", async () => {
    const { alice, factory } = await deploy();

    const tx = await factory.connect(alice).createMemeToken("Meme One", "MEME1", 1_000n, "ipfs://meme1");
    const receipt = await tx.wait();
    expect(receipt).to.not.equal(null);

    const events = await factory.queryFilter(factory.filters.MemeTokenCreated(), receipt!.blockNumber, receipt!.blockNumber);
    expect(events.length).to.equal(1);
    const evt = events[0];
    expect(evt.args.creator).to.equal(await alice.getAddress());
    expect(evt.args.name).to.equal("Meme One");
    expect(evt.args.symbol).to.equal("MEME1");
    expect(evt.args.supply).to.equal(1_000n);
    expect(evt.args.metadataURI).to.equal("ipfs://meme1");

    const token = evt.args.token;
    expect(await factory.isMemeToken(token)).to.equal(true);
    expect(await factory.allTokensLength()).to.equal(1n);
    expect(await factory.allTokens(0)).to.equal(token);
    expect(await factory.tokensByCreatorLength(await alice.getAddress())).to.equal(1n);
  });

  it("updates tokenScore and userScore via GM/Engage/Boost and emits events", async () => {
    const { alice, bob, factory, arena } = await deploy();
    const created = await factory.connect(alice).createMemeToken("Meme", "MEME", 1_000n, "ipfs://m");
    const createdReceipt = await created.wait();
    const evt = (await factory.queryFilter(factory.filters.MemeTokenCreated(), createdReceipt!.blockNumber, createdReceipt!.blockNumber))[0];
    const token = evt.args.token;

    await expect(arena.connect(bob).gmToken(token)).to.emit(arena, "TokenGM");
    expect(await arena.tokenScore(token)).to.equal(1n);
    expect(await arena.userScore(await bob.getAddress())).to.equal(1n);
    expect(await arena.tokenGMCount(token)).to.equal(1n);
    expect(await arena.userTotalActions(await bob.getAddress())).to.equal(1n);

    await mineBlocks(3);
    await expect(arena.connect(bob).engageToken(token)).to.emit(arena, "TokenEngaged");
    expect(await arena.tokenScore(token)).to.equal(4n);
    expect(await arena.userScore(await bob.getAddress())).to.equal(4n);
    expect(await arena.tokenEngageCount(token)).to.equal(1n);
    expect(await arena.userTotalActions(await bob.getAddress())).to.equal(2n);

    await mineBlocks(5);
    await expect(arena.connect(bob).boostToken(token)).to.emit(arena, "TokenBoosted");
    expect(await arena.tokenScore(token)).to.equal(14n);
    expect(await arena.userScore(await bob.getAddress())).to.equal(14n);
    expect(await arena.tokenBoostCount(token)).to.equal(1n);
    expect(await arena.userTotalActions(await bob.getAddress())).to.equal(3n);

    const stats = await arena.userTokenStats(await bob.getAddress(), token);
    expect(stats.gmCount).to.equal(1);
    expect(stats.engageCount).to.equal(1);
    expect(stats.boostCount).to.equal(1);
    expect(stats.totalActions).to.equal(3);
  });

  it("enforces cooldowns per-user per-token", async () => {
    const { alice, bob, factory, arena } = await deploy();
    const created = await factory.connect(alice).createMemeToken("Meme", "MEME", 1_000n, "");
    const createdReceipt = await created.wait();
    const evt = (await factory.queryFilter(factory.filters.MemeTokenCreated(), createdReceipt!.blockNumber, createdReceipt!.blockNumber))[0];
    const token = evt.args.token;

    await arena.connect(bob).gmToken(token);
    await expect(arena.connect(bob).gmToken(token)).to.be.revertedWithCustomError(arena, "CooldownActive");

    await mineBlocks(2);
    await expect(arena.connect(bob).gmToken(token)).to.emit(arena, "TokenGM");

    await arena.connect(bob).boostToken(token);
    await expect(arena.connect(bob).boostToken(token)).to.be.revertedWithCustomError(arena, "CooldownActive");
    await mineBlocks(8);
    await expect(arena.connect(bob).boostToken(token)).to.emit(arena, "TokenBoosted");
  });

  it("allows different users to interact independently", async () => {
    const { alice, bob, factory, arena } = await deploy();
    const created = await factory.connect(alice).createMemeToken("Meme", "MEME", 1_000n, "");
    const createdReceipt = await created.wait();
    const evt = (await factory.queryFilter(factory.filters.MemeTokenCreated(), createdReceipt!.blockNumber, createdReceipt!.blockNumber))[0];
    const token = evt.args.token;

    await arena.connect(alice).gmToken(token);
    await arena.connect(bob).gmToken(token);

    expect(await arena.tokenScore(token)).to.equal(2n);
    expect(await arena.userScore(await alice.getAddress())).to.equal(1n);
    expect(await arena.userScore(await bob.getAddress())).to.equal(1n);
  });

  it("reverts for invalid (non-factory) token interactions", async () => {
    const { bob, arena } = await deploy();

    const Dummy = await ethers.getContractFactory("MemeToken");
    const dummy = await Dummy.deploy(await bob.getAddress(), "NotAFactory", "NAF", 100n, "");
    await dummy.waitForDeployment();

    await expect(arena.connect(bob).gmToken(await dummy.getAddress())).to.be.revertedWithCustomError(
      arena,
      "InvalidToken",
    );
  });

  it("owner can update cooldowns; non-owner cannot", async () => {
    const { owner, bob, arena } = await deploy();

    await expect(arena.connect(bob).setCooldowns(1, 2, 3)).to.be.revertedWithCustomError(arena, "OwnableUnauthorizedAccount");
    await expect(arena.connect(owner).setCooldowns(1, 2, 3)).to.emit(arena, "CooldownsUpdated");

    // invalid ordering should revert
    await expect(arena.connect(owner).setCooldowns(5, 2, 9)).to.be.revertedWithCustomError(arena, "InvalidCooldowns");
  });
});

