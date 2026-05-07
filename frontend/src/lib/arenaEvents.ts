import type { Address, Hash, PublicClient } from "viem";
import { decodeEventLog } from "viem";
import { ArenaEngagementAbi, MemeFactoryAbi } from "@/contracts/abi";

export type ArenaEvent =
  | {
      kind: "MemeTokenCreated";
      token: Address;
      creator: Address;
      name: string;
      symbol: string;
      supply: bigint;
      metadataURI: string;
      txHash: Hash;
      blockNumber: bigint;
    }
  | {
      kind: "TokenGM" | "TokenEngaged" | "TokenBoosted";
      token: Address;
      user: Address;
      tokenScore: bigint;
      userScore: bigint;
      txHash: Hash;
      blockNumber: bigint;
    };

export async function loadArenaEvents(params: {
  publicClient: PublicClient;
  memeFactory: Address;
  arenaEngagement: Address;
  fromBlock: bigint;
  toBlock: bigint;
  /** Max events returned after merge (newest first). */
  limit?: number;
  /**
   * Guaranteed slots for `MemeTokenCreated` so deploys are not crowded out by noisy GM/Engage/Boost spam
   * when we cap the list length.
   */
  createReserve?: number;
}): Promise<ArenaEvent[]> {
  const { publicClient, memeFactory, arenaEngagement, fromBlock, toBlock, limit = 100, createReserve = 40 } = params;

  // Ritual RPC caps eth_getLogs block range (commonly 100,000). Chunk to be safe.
  const MAX_RANGE = 100_000n;

  async function getLogsChunked(address: Address) {
    const out: Awaited<ReturnType<PublicClient["getLogs"]>> = [];
    if (toBlock < fromBlock) return out;

    let start = fromBlock;
    while (start <= toBlock) {
      const end = start + MAX_RANGE - 1n <= toBlock ? start + MAX_RANGE - 1n : toBlock;
      const chunk = await publicClient.getLogs({ address, fromBlock: start, toBlock: end });
      out.push(...chunk);
      start = end + 1n;
    }
    return out;
  }

  const [factoryLogs, arenaLogs] = await Promise.all([getLogsChunked(memeFactory), getLogsChunked(arenaEngagement)]);

  const out: ArenaEvent[] = [];

  for (const log of factoryLogs) {
    try {
      const decoded = decodeEventLog({ abi: MemeFactoryAbi, data: log.data, topics: log.topics });
      if (decoded.eventName !== "MemeTokenCreated") continue;
      const a = decoded.args as unknown as {
        token: Address;
        creator: Address;
        name: string;
        symbol: string;
        supply: bigint;
        metadataURI: string;
      };
      out.push({
        kind: "MemeTokenCreated",
        token: a.token,
        creator: a.creator,
        name: a.name,
        symbol: a.symbol,
        supply: a.supply,
        metadataURI: a.metadataURI,
        txHash: log.transactionHash as Hash,
        blockNumber: log.blockNumber!,
      });
    } catch {}
  }

  for (const log of arenaLogs) {
    try {
      const decoded = decodeEventLog({ abi: ArenaEngagementAbi, data: log.data, topics: log.topics });
      if (
        decoded.eventName !== "TokenGM" &&
        decoded.eventName !== "TokenEngaged" &&
        decoded.eventName !== "TokenBoosted"
      )
        continue;
      const a = decoded.args as unknown as {
        token: Address;
        user: Address;
        tokenScore: bigint;
        userScore: bigint;
      };
      out.push({
        kind: decoded.eventName,
        token: a.token,
        user: a.user,
        tokenScore: a.tokenScore,
        userScore: a.userScore,
        txHash: log.transactionHash as Hash,
        blockNumber: log.blockNumber!,
      });
    } catch {}
  }

  out.sort((x, y) => (x.blockNumber > y.blockNumber ? -1 : x.blockNumber < y.blockNumber ? 1 : 0));

  const creates = out.filter((e) => e.kind === "MemeTokenCreated");
  const rest = out.filter((e) => e.kind !== "MemeTokenCreated");
  const capCreates = Math.min(createReserve, creates.length, limit);
  const takeCreates = creates.slice(0, capCreates);
  const takeRest = rest.slice(0, Math.max(0, limit - takeCreates.length));

  const merged = [...takeCreates, ...takeRest];
  merged.sort((x, y) => (x.blockNumber > y.blockNumber ? -1 : x.blockNumber < y.blockNumber ? 1 : 0));
  return merged.slice(0, limit);
}

function eventDedupeKey(e: ArenaEvent): string {
  if (e.kind === "MemeTokenCreated") return `c:${e.txHash}`;
  return `${e.kind}:${e.txHash}`;
}

/** Merge two event lists (e.g. overlapping windows), newest first, cap length. */
export function mergeArenaEvents(a: ArenaEvent[], b: ArenaEvent[], limit = 300): ArenaEvent[] {
  const map = new Map<string, ArenaEvent>();
  for (const e of a) map.set(eventDedupeKey(e), e);
  for (const e of b) map.set(eventDedupeKey(e), e);
  const merged = [...map.values()];
  merged.sort((x, y) => (x.blockNumber > y.blockNumber ? -1 : x.blockNumber < y.blockNumber ? 1 : 0));
  return merged.slice(0, limit);
}

