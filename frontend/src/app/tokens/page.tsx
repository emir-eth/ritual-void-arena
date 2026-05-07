'use client';

import { AppShell } from '@/components/AppShell';
import { ChainGuard } from '@/components/ChainGuard';
import { SetupWarning } from '@/components/SetupWarning';
import { Button, Card, InlineLink, AddressExternalLink } from '@/components/ui';
import { ArenaEngagementAbi, MemeTokenAbi } from '@/contracts/abi';
import { contractsConfig, getMemeFactoryAddressList, hasContractsConfigured } from '@/lib/contracts';
import { fetchMergedMemeTokenAddresses, filterFactoriesWithBytecode } from '@/lib/memeTokens';
import { getRitualPublicClient } from '@/lib/ritualPublicClient';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Address } from 'viem';
import { isAddress } from 'viem';

const PAGE_SIZE = 20;

type TokenRow = {
  token: Address;
  index: number;
  name: string | null;
  symbol: string | null;
  creator: Address | null;
  score: bigint;
};

function rowMatchesQuery(row: TokenRow, q: string): boolean {
  const s = q.trim().toLowerCase();
  if (!s) return true;
  if (row.token.toLowerCase().includes(s)) return true;
  if (row.creator && row.creator.toLowerCase().includes(s)) return true;
  if (row.name && row.name.toLowerCase().includes(s)) return true;
  if (row.symbol && row.symbol.toLowerCase().includes(s)) return true;
  return false;
}

export default function TokensPage() {
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState<number | null>(null);
  const [rows, setRows] = useState<TokenRow[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filterRaw, setFilterRaw] = useState('');
  const filterDebounced = useDebouncedValue(filterRaw.trim(), 300);

  const load = useCallback(async () => {
    if (!hasContractsConfigured()) {
      setTotal(0);
      setRows([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const publicClient = getRitualPublicClient();
      const primary = contractsConfig.memeFactory!;
      const requestedFactories = getMemeFactoryAddressList();
      const liveFactories = await filterFactoriesWithBytecode(publicClient, requestedFactories);
      const primaryLive = liveFactories.find((a) => a.toLowerCase() === primary.toLowerCase());
      if (!primaryLive) {
        throw new Error('registry_unavailable');
      }

      const orderedFactories = [
        primaryLive,
        ...liveFactories.filter((a) => a.toLowerCase() !== primary.toLowerCase()),
      ];

      const mergedAddresses = await fetchMergedMemeTokenAddresses(publicClient, orderedFactories);

      const totalN = mergedAddresses.length;
      setTotal(totalN);

      if (totalN === 0) {
        setRows([]);
        return;
      }

      const start = page * PAGE_SIZE;
      if (start >= totalN) {
        setPage(Math.max(0, Math.ceil(totalN / PAGE_SIZE) - 1));
        return;
      }
      const end = Math.min(start + PAGE_SIZE, totalN);
      const addresses = mergedAddresses.slice(start, end);

      const details = await Promise.all(
        addresses.map(async (token, idx) => {
          const globalIndex = start + idx;
          try {
            const [name, symbol, creator, score] = await Promise.all([
              publicClient.readContract({ address: token, abi: MemeTokenAbi, functionName: 'name' }) as Promise<string>,
              publicClient.readContract({ address: token, abi: MemeTokenAbi, functionName: 'symbol' }) as Promise<string>,
              publicClient.readContract({ address: token, abi: MemeTokenAbi, functionName: 'creator' }) as Promise<Address>,
              publicClient.readContract({
                address: contractsConfig.arenaEngagement!,
                abi: ArenaEngagementAbi,
                functionName: 'tokenScore',
                args: [token],
              }) as Promise<bigint>,
            ]);
            return {
              token,
              index: globalIndex,
              name,
              symbol,
              creator,
              score,
            } satisfies TokenRow;
          } catch {
            return {
              token,
              index: globalIndex,
              name: null,
              symbol: null,
              creator: null,
              score: 0n,
            } satisfies TokenRow;
          }
        }),
      );

      setRows(details);
    } catch (e) {
      console.error(e);
      setError('Could not load arena tokens. Please try again later.');
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    void load();
  }, [load]);

  const totalPages = total === null ? 0 : Math.max(1, Math.ceil(total / PAGE_SIZE));
  const canPrev = page > 0;
  const canNext = total !== null && page + 1 < totalPages;

  const displayRows = useMemo(() => {
    if (!rows) return [];
    return rows.filter((r) => rowMatchesQuery(r, filterDebounced));
  }, [rows, filterDebounced]);

  const jumpAddr =
    filterDebounced.length === 42 && isAddress(filterDebounced as `0x${string}`)
      ? (filterDebounced as Address)
      : null;

  return (
    <AppShell>
      <ChainGuard>
        <div className="space-y-6">
          <div>
            <div className="text-xs uppercase tracking-wider text-gray-500">Arena</div>
            <h1 className="mt-1 text-2xl font-semibold text-gray-100">All arena tokens</h1>
            <p className="mt-2 text-sm text-gray-400">
              Live list from the arena factory. Each row is an <span className="text-gray-300">arena token contract</span>,
              not a wallet balance.
            </p>
          </div>

          <SetupWarning />

          <Card>
            <div className="mb-4 space-y-2">
              <label className="block text-xs uppercase tracking-wider text-gray-500">Filter this page</label>
              <input
                value={filterRaw}
                onChange={(e) => setFilterRaw(e.target.value)}
                placeholder="Name, symbol, arena token or creator substring…"
                className="w-full max-w-xl bg-[color:var(--ritual-surface)] border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-gray-200"
              />
              <p className="text-xs text-gray-600">
                Applies to this page view only ({PAGE_SIZE} arena tokens per page). Paste a full contract address to jump.
              </p>
              {jumpAddr ? (
                <p className="text-sm text-gray-400">
                  Open arena token:{' '}
                  <InlineLink href={`/token/${jumpAddr}`}>
                    <span className="font-mono">{jumpAddr}</span>
                  </InlineLink>
                </p>
              ) : null}
            </div>

            {loading ? <div className="text-sm text-gray-400">Loading…</div> : null}
            {error ? <div className="text-sm text-red-300">{error}</div> : null}

            {!loading && !error && total === 0 ? (
              <div className="space-y-3 text-sm text-gray-400 leading-relaxed">
                <p>No arena tokens are registered yet.</p>
                <p>
                  Forge one from <InlineLink href="/create">Create</InlineLink> — it will show up here after the
                  transaction succeeds.
                </p>
                <p className="text-xs text-gray-500">
                  Looking for something you minted before? Paste its contract address in the filter above, or open it from
                  your wallet history.
                </p>
              </div>
            ) : null}

            {!loading && !error && rows && rows.length > 0 ? (
              <>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="text-xs text-gray-500">
                    showing{' '}
                    <span className="font-mono text-gray-300">
                      {page * PAGE_SIZE + 1}–{page * PAGE_SIZE + rows.length}
                    </span>{' '}
                    of <span className="font-mono text-gray-300">{total ?? '—'}</span>
                    {filterDebounced ? (
                      <>
                        {' '}
                        · filtered to <span className="font-mono text-gray-300">{displayRows.length}</span> on this page
                      </>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button type="button" variant="secondary" disabled={!canPrev} onClick={() => setPage((p) => p - 1)}>
                      Previous
                    </Button>
                    <Button type="button" variant="secondary" disabled={!canNext} onClick={() => setPage((p) => p + 1)}>
                      Next
                    </Button>
                  </div>
                </div>

                {filterDebounced && displayRows.length === 0 ? (
                  <div className="mt-4 text-sm text-amber-200/90">
                    No rows match this filter on page {page + 1}. Clear the filter or step to another page.
                  </div>
                ) : null}

                <div className="mt-4 divide-y divide-gray-800">
                  {displayRows.map((r) => (
                    <div key={r.token} className="py-4">
                      <div className="flex flex-col gap-2 lg:flex-row lg:items-start lg:justify-between">
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="text-sm text-gray-200">
                            <span className="text-gray-500">#{String(r.index + 1).padStart(3, '0')}</span>{' '}
                            {r.name ? <span className="font-semibold">{r.name}</span> : <span className="text-gray-500">Unknown name</span>}
                            {r.symbol ? <span className="ml-2 font-mono text-xs text-gray-400">({r.symbol})</span> : null}
                          </div>
                          <div className="text-xs text-gray-500">
                            Arena token{' '}
                            <InlineLink href={`/token/${r.token}`}>
                              <span className="font-mono">{r.token.slice(0, 6)}…{r.token.slice(-4)}</span>
                            </InlineLink>
                            <span className="mx-2 text-gray-700">·</span>
                            <AddressExternalLink address={r.token} label="Explorer" />
                          </div>
                          <div className="text-xs text-gray-500">
                            Creator{' '}
                            {r.creator ? (
                              <InlineLink href={`/profile/${r.creator}`}>
                                <span className="font-mono">{r.creator.slice(0, 6)}…{r.creator.slice(-4)}</span>
                              </InlineLink>
                            ) : (
                              <span className="font-mono text-gray-600">—</span>
                            )}
                          </div>
                        </div>
                        <div className="shrink-0 text-right">
                          <div className="text-xs uppercase tracking-wider text-gray-500">Arena score</div>
                          <div className="mt-1 font-mono text-lg text-gray-100">{r.score.toString()}</div>
                          <div className="mt-2">
                            <InlineLink href={`/token/${r.token}`}>Open arena token →</InlineLink>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : null}
          </Card>
        </div>
      </ChainGuard>
    </AppShell>
  );
}
