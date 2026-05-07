import type { Address } from "viem";
import { isAddress } from "viem";

function optionalAddress(value: string | undefined): Address | null {
  if (!value) return null;
  return value as Address;
}

/** Comma- or space-separated list of additional MemeFactory contracts on the same chain (older deploys). */
function parseExtraFactoryAddresses(raw: string | undefined): Address[] {
  if (!raw?.trim()) return [];
  const parts = raw
    .split(/[,;\s]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const out: Address[] = [];
  const seen = new Set<string>();
  for (const p of parts) {
    if (!isAddress(p)) continue;
    const k = p.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(p as Address);
  }
  return out;
}

export const contractsConfig: { memeFactory: Address | null; arenaEngagement: Address | null } = {
  memeFactory: optionalAddress(process.env.NEXT_PUBLIC_MEME_FACTORY_ADDRESS),
  arenaEngagement: optionalAddress(process.env.NEXT_PUBLIC_ARENA_ENGAGEMENT_ADDRESS),
};

export function hasContractsConfigured() {
  return Boolean(contractsConfig.memeFactory && contractsConfig.arenaEngagement);
}

/**
 * Primary factory plus optional legacy factories (same chain/RPC). Used to keep older
 * token creations visible after redeploying a new MemeFactory.
 */
export function getMemeFactoryAddressList(): Address[] {
  const primary = contractsConfig.memeFactory;
  if (!primary) return [];
  const extras = parseExtraFactoryAddresses(process.env.NEXT_PUBLIC_EXTRA_MEME_FACTORY_ADDRESSES).filter(
    (a) => a.toLowerCase() !== primary.toLowerCase(),
  );
  return [primary, ...extras];
}

