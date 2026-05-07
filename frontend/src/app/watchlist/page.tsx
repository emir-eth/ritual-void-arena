'use client';

import { AppShell } from '@/components/AppShell';
import { ChainGuard } from '@/components/ChainGuard';
import { SetupWarning } from '@/components/SetupWarning';
import { Button, Card, InlineLink, AddressExternalLink } from '@/components/ui';
import { MemeTokenAbi, ArenaEngagementAbi } from '@/contracts/abi';
import { contractsConfig, hasContractsConfigured } from '@/lib/contracts';
import { getRitualPublicClient } from '@/lib/ritualPublicClient';
import { useWatchlist } from '@/hooks/use-watchlist';
import { MemeFactoryAbi } from '@/contracts/abi';
import { useAccount } from 'wagmi';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Address } from 'viem';

type Row = {
  token: Address;
  name: string | null;
  symbol: string | null;
  score: bigint | null;
};

export default function WatchlistPage() {
  const { tokens, ready, add, remove, move, clear, count } = useWatchlist();
  const { address: connectedAddress, isConnected } = useAccount();
  const [input, setInput] = useState('');
  const [addMsg, setAddMsg] = useState<string | null>(null);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [loadingMeta, setLoadingMeta] = useState(false);
  const [metaError, setMetaError] = useState<string | null>(null);
  const [myTokens, setMyTokens] = useState<Address[] | null>(null);
  const [myTokensLoading, setMyTokensLoading] = useState(false);
  const [myTokensError, setMyTokensError] = useState<string | null>(null);

  const loadMeta = useCallback(async () => {
    if (!ready) return;
    if (tokens.length === 0) {
      setRows([]);
      return;
    }
    setLoadingMeta(true);
    setMetaError(null);
    try {
      const publicClient = getRitualPublicClient();
      const arena = contractsConfig.arenaEngagement;
      const nextRows: Row[] = await Promise.all(
        tokens.map(async (token) => {
          let name: string | null = null;
          let symbol: string | null = null;
          let score: bigint | null = null;
          try {
            const [n, s] = await Promise.all([
              publicClient.readContract({ address: token, abi: MemeTokenAbi, functionName: 'name' }) as Promise<string>,
              publicClient.readContract({ address: token, abi: MemeTokenAbi, functionName: 'symbol' }) as Promise<string>,
            ]);
            name = n?.trim() ? n : null;
            symbol = s?.trim() ? s : null;
          } catch {
            name = null;
            symbol = null;
          }
          if (arena) {
            try {
              score = (await publicClient.readContract({
                address: arena,
                abi: ArenaEngagementAbi,
                functionName: 'tokenScore',
                args: [token],
              })) as bigint;
            } catch {
              score = null;
            }
          }
          return { token, name, symbol, score };
        }),
      );
      setRows(nextRows);
    } catch (e) {
      console.error(e);
      setMetaError('Could not load arena token details.');
      setRows(null);
    } finally {
      setLoadingMeta(false);
    }
  }, [ready, tokens]);

  useEffect(() => {
    void loadMeta();
  }, [loadMeta]);

  function submitAdd() {
    setAddMsg(null);
    const r = add(input);
    if (r.ok) {
      setInput('');
      setAddMsg('Added to watchlist.');
      return;
    }
    if (r.reason === 'invalid') setAddMsg('Enter a valid 0x arena token contract address.');
    else setAddMsg('That address is already on your watchlist.');
  }

  const loadMyTokens = useCallback(async () => {
    if (!isConnected || !connectedAddress || !contractsConfig.memeFactory) {
      setMyTokens(null);
      return;
    }
    setMyTokensLoading(true);
    setMyTokensError(null);
    try {
      const publicClient = getRitualPublicClient();
      const len = (await publicClient.readContract({
        address: contractsConfig.memeFactory,
        abi: MemeFactoryAbi,
        functionName: 'tokensByCreatorLength',
        args: [connectedAddress],
      })) as bigint;
      const max = 50n;
      const count = len > max ? max : len;
      const indices = Array.from({ length: Number(count) }, (_, i) => BigInt(i));
      const addrs = (await Promise.all(
        indices.map((i) =>
          publicClient.readContract({
            address: contractsConfig.memeFactory!,
            abi: MemeFactoryAbi,
            functionName: 'tokensByCreator',
            args: [connectedAddress, i],
          }),
        ),
      )) as Address[];
      setMyTokens(addrs);
    } catch (e) {
      console.error(e);
      setMyTokens([]);
      setMyTokensError('Could not load your forged arena tokens.');
    } finally {
      setMyTokensLoading(false);
    }
  }, [isConnected, connectedAddress]);

  useEffect(() => {
    void loadMyTokens();
  }, [loadMyTokens]);

  const myTokensNotInWatchlist = useMemo(() => {
    if (!myTokens) return [];
    const set = new Set(tokens.map((t) => t.toLowerCase()));
    return myTokens.filter((t) => !set.has(t.toLowerCase()));
  }, [myTokens, tokens]);

  return (
    <AppShell>
      <ChainGuard>
        <div className="space-y-6">
          <SetupWarning />

          <div>
            <div className="text-xs uppercase tracking-wider text-gray-500">Watchlist</div>
            <h1 className="mt-1 text-2xl font-semibold text-gray-100">Pinned arena tokens</h1>
            <p className="mt-2 max-w-2xl text-sm text-gray-400">
              Saved only in this browser (localStorage). Use it to jump back to arena tokens you care about — no wallet
              required.
            </p>
          </div>

          <Card>
            <div className="text-xs uppercase tracking-wider text-gray-500">Your forged arena tokens</div>
            <p className="mt-2 text-sm text-gray-500">
              If your wallet is connected, we can list arena tokens you forged at the factory and add them to your watchlist
              with one click.
            </p>
            {!isConnected ? (
              <div className="mt-3 text-sm text-gray-400">Connect a wallet to see arena tokens you forged.</div>
            ) : !contractsConfig.memeFactory ? (
              <div className="mt-3 text-sm text-amber-200/90">Arena registry is unavailable.</div>
            ) : myTokensLoading ? (
              <div className="mt-3 text-sm text-gray-400">Loading your factory deployments…</div>
            ) : myTokensError ? (
              <div className="mt-3 text-sm text-red-300">{myTokensError}</div>
            ) : myTokens && myTokens.length === 0 ? (
              <div className="mt-3 text-sm text-gray-400">No arena tokens forged by this wallet yet.</div>
            ) : myTokens ? (
              <div className="mt-4 space-y-3">
                {myTokensNotInWatchlist.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => {
                        for (const t of myTokensNotInWatchlist) add(t);
                        setAddMsg(`Added ${myTokensNotInWatchlist.length} arena token(s) from your factory list.`);
                      }}
                    >
                      Add all to watchlist ({myTokensNotInWatchlist.length})
                    </Button>
                    <Button type="button" variant="ghost" onClick={() => void loadMyTokens()}>
                      Refresh
                    </Button>
                  </div>
                ) : (
                  <div className="text-sm text-gray-400">All your forged arena tokens are already on the watchlist.</div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {myTokens.slice(0, 12).map((t) => (
                    <div
                      key={t}
                      className="rounded-xl border border-white/[0.06] bg-black/20 px-4 py-3 flex items-center justify-between gap-3"
                    >
                      <InlineLink href={`/token/${t}`}>
                        <span className="font-mono text-xs">{t.slice(0, 6)}…{t.slice(-4)}</span>
                      </InlineLink>
                      <Button type="button" variant="secondary" onClick={() => submitAddFrom(t, add, setAddMsg)}>
                        Add
                      </Button>
                    </div>
                  ))}
                </div>
                {myTokens.length > 12 ? (
                  <p className="text-xs text-gray-600">
                    Showing first 12. Use “Add all” to pin the rest (up to 50).
                  </p>
                ) : null}
              </div>
            ) : null}
          </Card>

          <Card>
            <div className="text-xs uppercase tracking-wider text-gray-500">Add arena token</div>
            <p className="mt-2 text-sm text-gray-500">
              Paste an ERC-20 contract address for an arena token deployed via this app&apos;s factory.
            </p>
            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
              <label className="flex-1 block">
                <span className="sr-only">Arena token address</span>
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="0x…"
                  className="w-full bg-[color:var(--ritual-surface)] border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-gray-200 font-mono"
                />
              </label>
              <Button type="button" onClick={submitAdd} disabled={!input.trim()}>
                Add
              </Button>
            </div>
            {addMsg ? <p className="mt-2 text-sm text-gray-400">{addMsg}</p> : null}
            {count > 0 ? (
              <div className="mt-4 flex flex-wrap gap-2">
                <Button type="button" variant="ghost" onClick={() => void loadMeta()} disabled={loadingMeta}>
                  {loadingMeta ? 'Refreshing…' : 'Refresh scores'}
                </Button>
                <Button type="button" variant="ghost" onClick={() => clear()}>
                  Clear all
                </Button>
              </div>
            ) : null}
          </Card>

          {!ready ? (
            <Card>
              <div className="text-sm text-gray-500">Loading watchlist…</div>
            </Card>
          ) : count === 0 ? (
            <Card>
              <div className="text-sm text-gray-400">
                Nothing pinned yet. Add an address above, or open any{' '}
                <InlineLink href="/tokens">arena token</InlineLink> and use <span className="text-gray-300">Watchlist</span>{' '}
                there.
              </div>
            </Card>
          ) : (
            <Card>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="text-sm text-gray-400">
                  <span className="font-mono text-gray-300">{count}</span> arena token{count === 1 ? '' : 's'}
                  {hasContractsConfigured() ? null : (
                    <span className="block mt-1 text-xs text-amber-200/90">
                      Configure ArenaEngagement to see scores here.
                    </span>
                  )}
                </div>
              </div>
              {metaError ? <div className="mt-3 text-sm text-red-300">{metaError}</div> : null}
              {loadingMeta && !rows ? <div className="mt-3 text-sm text-gray-500">Loading…</div> : null}
              {rows && rows.length > 0 ? (
                <div className="mt-4 divide-y divide-gray-800">
                  {rows.map((r, i) => (
                    <div key={r.token} className="py-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <div className="text-sm text-gray-200">
                          {r.name ? (
                            <>
                              {r.name}{' '}
                              {r.symbol ? <span className="font-mono text-xs text-gray-500">({r.symbol})</span> : null}
                            </>
                          ) : (
                            <span className="font-mono text-xs text-gray-500">Metadata unavailable</span>
                          )}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-gray-500">
                          <InlineLink href={`/token/${r.token}`}>
                            <span className="font-mono">Open →</span>
                          </InlineLink>
                          <span aria-hidden="true">·</span>
                          <AddressExternalLink address={r.token} label="Explorer" />
                        </div>
                        {r.score !== null ? (
                          <div className="mt-2 text-xs text-gray-500">
                            Arena score <span className="font-mono text-gray-300">{r.score.toString()}</span>
                          </div>
                        ) : null}
                      </div>
                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        <Button type="button" variant="secondary" disabled={i === 0} onClick={() => move(i, -1)}>
                          Up
                        </Button>
                        <Button type="button" variant="secondary" disabled={i === rows.length - 1} onClick={() => move(i, 1)}>
                          Down
                        </Button>
                        <Button type="button" variant="ghost" onClick={() => remove(r.token)}>
                          Remove
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
            </Card>
          )}
        </div>
      </ChainGuard>
    </AppShell>
  );
}

function submitAddFrom(
  t: Address,
  add: (raw: string) => { ok: true } | { ok: false; reason: 'invalid' | 'duplicate' },
  setAddMsg: (m: string | null) => void,
) {
  const r = add(t);
  if (r.ok) setAddMsg('Added to watchlist.');
  else setAddMsg('That address is already on your watchlist.');
}
