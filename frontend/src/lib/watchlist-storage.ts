import type { Address } from 'viem';
import { getAddress, isAddress } from 'viem';

export const WATCHLIST_STORAGE_KEY = 'ritual-meme-arena:watchlist:v1';

export function parseWatchlistJson(raw: string | null): Address[] {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw) as unknown;
    if (!Array.isArray(v)) return [];
    const out: Address[] = [];
    const seen = new Set<string>();
    for (const x of v) {
      if (typeof x !== 'string' || !isAddress(x)) continue;
      const a = getAddress(x);
      const k = a.toLowerCase();
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(a);
    }
    return out;
  } catch {
    return [];
  }
}

export function readWatchlistFromStorage(): Address[] {
  if (typeof window === 'undefined') return [];
  return parseWatchlistJson(localStorage.getItem(WATCHLIST_STORAGE_KEY));
}

export function writeWatchlistToStorage(addresses: Address[]): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(WATCHLIST_STORAGE_KEY, JSON.stringify(addresses));
}
