import type { Address, PublicClient } from "viem";
import { MemeFactoryAbi } from "@/contracts/abi";

/** Drop addresses with no contract bytecode (bad env or wrong chain). */
export async function filterFactoriesWithBytecode(
  publicClient: PublicClient,
  factories: Address[],
): Promise<Address[]> {
  const out: Address[] = [];
  for (const f of factories) {
    const code = await publicClient.getBytecode({ address: f });
    if (code && code !== "0x") out.push(f);
  }
  return out;
}

/**
 * Walk one MemeFactory's index and return token addresses in creation order.
 */
export async function fetchMemeTokenAddressesFromFactory(
  publicClient: PublicClient,
  factory: Address,
): Promise<Address[]> {
  const len = (await publicClient.readContract({
    address: factory,
    abi: MemeFactoryAbi,
    functionName: "allTokensLength",
  })) as bigint;

  const n = Number(len);
  if (n === 0) return [];

  const indices = Array.from({ length: n }, (_, i) => BigInt(i));
  const reads = await Promise.all(
    indices.map((i) =>
      publicClient.readContract({
        address: factory,
        abi: MemeFactoryAbi,
        functionName: "allTokens",
        args: [i],
      }),
    ),
  );
  return reads as Address[];
}

/**
 * Merge multiple factory deployments on the same chain: primary order first, then
 * tokens from extra factories that were not already registered (e.g. older deploys).
 */
export async function fetchMergedMemeTokenAddresses(
  publicClient: PublicClient,
  factories: Address[],
): Promise<Address[]> {
  const seen = new Set<string>();
  const merged: Address[] = [];

  for (const factory of factories) {
    const batch = await fetchMemeTokenAddressesFromFactory(publicClient, factory);
    for (const token of batch) {
      const key = token.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push(token);
    }
  }

  return merged;
}
