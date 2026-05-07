'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Address } from 'viem';
import { getAddress, isAddress } from 'viem';
import {
  parseWatchlistJson,
  readWatchlistFromStorage,
  writeWatchlistToStorage,
  WATCHLIST_STORAGE_KEY,
} from '@/lib/watchlist-storage';

export function useWatchlist() {
  const [tokens, setTokens] = useState<Address[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setTokens(readWatchlistFromStorage());
    setReady(true);
    const onStorage = (e: StorageEvent) => {
      if (e.key === WATCHLIST_STORAGE_KEY) setTokens(parseWatchlistJson(e.newValue));
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const persist = useCallback((next: Address[]) => {
    writeWatchlistToStorage(next);
    setTokens(next);
  }, []);

  const add = useCallback((raw: string) => {
    const t = raw.trim();
    if (!isAddress(t)) return { ok: false as const, reason: 'invalid' as const };
    const a = getAddress(t);
    const prev = readWatchlistFromStorage();
    if (prev.some((x) => x.toLowerCase() === a.toLowerCase())) {
      return { ok: false as const, reason: 'duplicate' as const };
    }
    const next = [...prev, a];
    writeWatchlistToStorage(next);
    setTokens(next);
    return { ok: true as const };
  }, []);

  const remove = useCallback((addr: Address) => {
    const lower = addr.toLowerCase();
    setTokens((prev) => {
      const next = prev.filter((x) => x.toLowerCase() !== lower);
      writeWatchlistToStorage(next);
      return next;
    });
  }, []);

  const move = useCallback((index: number, dir: -1 | 1) => {
    setTokens((prev) => {
      const j = index + dir;
      if (j < 0 || j >= prev.length) return prev;
      const next = [...prev];
      const tmp = next[index]!;
      next[index] = next[j]!;
      next[j] = tmp;
      writeWatchlistToStorage(next);
      return next;
    });
  }, []);

  const clear = useCallback(() => persist([]), [persist]);

  const has = useCallback(
    (addr: Address) => tokens.some((x) => x.toLowerCase() === addr.toLowerCase()),
    [tokens],
  );

  const count = useMemo(() => tokens.length, [tokens]);

  return { tokens, ready, add, remove, move, clear, has, count };
}
