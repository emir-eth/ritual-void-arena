import type { Abi, Address, PublicClient } from "viem";
import { decodeEventLog } from "viem";

export async function getRecentLogs({
  publicClient,
  address,
  eventAbi,
  fromBlock,
  toBlock,
}: {
  publicClient: PublicClient;
  address: Address;
  eventAbi: Abi;
  fromBlock: bigint;
  toBlock: bigint;
}) {
  const logs = await publicClient.getLogs({
    address,
    fromBlock,
    toBlock,
  });

  // decode best-effort (ignore non-matching)
  const decoded: unknown[] = [];
  for (const log of logs) {
    try {
      decoded.push(
        decodeEventLog({
          abi: eventAbi,
          data: log.data,
          topics: log.topics,
        }),
      );
    } catch {
      // ignore
    }
  }
  return decoded;
}

