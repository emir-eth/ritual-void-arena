'use client';

import { AppShell } from '@/components/AppShell';
import { ChainGuard } from '@/components/ChainGuard';
import { SetupWarning } from '@/components/SetupWarning';
import { AddressExternalLink, Button, Card, TxExternalLink, InlineLink } from '@/components/ui';
import { contractsConfig, hasContractsConfigured } from '@/lib/contracts';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { loadArenaEvents, mergeArenaEvents, type ArenaEvent } from '@/lib/arenaEvents';
import { getRitualPublicClient } from '@/lib/ritualPublicClient';

type ActivityItem = ArenaEvent;

const LOOKBACK_SPANS = [20_000n, 200_000n, 1_000_000n, 5_000_000n, 15_000_000n] as const;
const OLDER_CHUNK = 2_000_000n;
const EVENT_CAP = 280;

export default function ActivityPage() {
  const [items, setItems] = useState<ActivityItem[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [olderLoading, setOlderLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [latestHead, setLatestHead] = useState<bigint | null>(null);
  /** Oldest block included in any `getLogs` window toward the head (inclusive). */
  const [cursorLow, setCursorLow] = useState<bigint | null>(null);
  const [factoryOk, setFactoryOk] = useState<boolean | null>(null);
  const [arenaOk, setArenaOk] = useState<boolean | null>(null);

  const runInitialScan = useCallback(async () => {
    const publicClient = getRitualPublicClient();
    if (!hasContractsConfigured()) {
      setItems([]);
      setCursorLow(null);
      setLatestHead(null);
      setFactoryOk(null);
      setArenaOk(null);
      return;
    }

    setLoading(true);
    setError(null);
    setItems(null);

    try {
      const [latest, fc, ac] = await Promise.all([
        publicClient.getBlockNumber(),
        publicClient.getBytecode({ address: contractsConfig.memeFactory! }),
        publicClient.getBytecode({ address: contractsConfig.arenaEngagement! }),
      ]);
      setLatestHead(latest);
      setFactoryOk(Boolean(fc && fc !== '0x'));
      setArenaOk(Boolean(ac && ac !== '0x'));

      let deepestFrom = latest;
      let found: ActivityItem[] = [];

      for (const span of LOOKBACK_SPANS) {
        const fromBlock = latest > span ? latest - span : 0n;
        deepestFrom = fromBlock < deepestFrom ? fromBlock : deepestFrom;

        const candidate = await loadArenaEvents({
          publicClient,
          memeFactory: contractsConfig.memeFactory!,
          arenaEngagement: contractsConfig.arenaEngagement!,
          fromBlock,
          toBlock: latest,
          limit: EVENT_CAP,
          createReserve: 70,
        });

        if (candidate.length > 0) {
          found = candidate;
          setCursorLow(fromBlock);
          break;
        }
      }

      if (found.length === 0) {
        setCursorLow(deepestFrom);
      }

      setItems(found);
    } catch (e) {
      console.error(e);
      setError('Could not load activity. Please try again later.');
      setItems([]);
      setCursorLow(null);
      setLatestHead(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void runInitialScan();
  }, [runInitialScan]);

  const loadOlder = useCallback(async () => {
    if (!hasContractsConfigured() || cursorLow === null || latestHead === null) return;
    if (cursorLow === 0n) return;

    setOlderLoading(true);
    setError(null);
    try {
      const publicClient = getRitualPublicClient();
      const newTo = cursorLow - 1n;
      const rawFrom = newTo - OLDER_CHUNK + 1n;
      const newFrom = rawFrom < 0n ? 0n : rawFrom;

      const batch = await loadArenaEvents({
        publicClient,
        memeFactory: contractsConfig.memeFactory!,
        arenaEngagement: contractsConfig.arenaEngagement!,
        fromBlock: newFrom,
        toBlock: newTo,
        limit: EVENT_CAP,
        createReserve: 70,
      });

      setItems((prev) => mergeArenaEvents(prev ?? [], batch, EVENT_CAP));
      setCursorLow(newFrom);
    } catch (e) {
      console.error(e);
      setError('Could not load older activity. Please try again.');
    } finally {
      setOlderLoading(false);
    }
  }, [cursorLow, latestHead]);

  const canLoadOlder = Boolean(cursorLow !== null && cursorLow > 0n && !loading && !olderLoading);

  const feedSummary = useMemo(() => {
    if (!items?.length) return null;
    let minB = items[0].blockNumber;
    let maxB = items[0].blockNumber;
    for (const it of items) {
      if (it.blockNumber < minB) minB = it.blockNumber;
      if (it.blockNumber > maxB) maxB = it.blockNumber;
    }
    return { count: items.length, minB, maxB };
  }, [items]);

  return (
    <AppShell>
      <ChainGuard>
        <div className="space-y-6">
          <div>
            <div className="text-xs uppercase tracking-wider text-gray-500">Activity</div>
            <h1 className="mt-1 text-2xl font-semibold text-gray-100">Live arena feed</h1>
            <p className="mt-2 text-sm text-gray-400">
              Recent summons and arena actions on Ritual. If nothing appears yet, try{' '}
              <span className="text-gray-300">Refresh</span> or{' '}
              <span className="text-gray-300">Scan older blocks</span> for deeper history.
            </p>
          </div>

          <SetupWarning />

          <Card>
            {hasContractsConfigured() ? (
              <div className="mb-4 space-y-2 rounded-lg border border-white/[0.06] bg-black/25 px-3 py-2.5 text-xs text-gray-500">
                <div>
                  Arena factory <AddressExternalLink address={contractsConfig.memeFactory!} />{' '}
                  {factoryOk === null ? (
                    <span className="text-gray-600">· checking…</span>
                  ) : factoryOk ? (
                    <span className="text-emerald-400/90">· reachable</span>
                  ) : (
                    <span className="text-amber-200/90">· unreachable</span>
                  )}
                </div>
                <div>
                  Arena scoring <AddressExternalLink address={contractsConfig.arenaEngagement!} />{' '}
                  {arenaOk === null ? (
                    <span className="text-gray-600">· checking…</span>
                  ) : arenaOk ? (
                    <span className="text-emerald-400/90">· reachable</span>
                  ) : (
                    <span className="text-amber-200/90">· unreachable</span>
                  )}
                </div>
              </div>
            ) : null}

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <Button type="button" variant="secondary" disabled={loading} onClick={() => void runInitialScan()}>
                {loading ? 'Refreshing…' : 'Refresh'}
              </Button>
              <Button type="button" variant="ghost" disabled={!canLoadOlder} onClick={() => void loadOlder()}>
                {olderLoading ? 'Scanning older…' : 'Scan older blocks (+2M)'}
              </Button>
            </div>

            {loading ? <div className="mt-3 text-sm text-gray-400">Loading recent logs…</div> : null}
            {error ? <div className="mt-3 text-sm text-red-300">{error}</div> : null}

            {!loading && !error && cursorLow !== null && latestHead !== null ? (
              <div className="mt-3 text-xs leading-relaxed text-gray-500">
                History window · latest block{' '}
                <span className="font-mono text-gray-400">{latestHead.toString()}</span> · oldest scanned{' '}
                <span className="font-mono text-gray-400">{cursorLow.toString()}</span>
                <span className="text-gray-600"> — use Scan older blocks for earlier activity.</span>
              </div>
            ) : null}

            {!loading && !error && (!items || items.length === 0) ? (
              <div className="mt-4 space-y-3 text-sm leading-relaxed text-gray-400">
                <p>No recent arena activity matched this view.</p>
                <ul className="list-disc space-y-1 pl-5 text-gray-500">
                  <li>The network may have been quiet — try again later or use Scan older blocks.</li>
                  <li>
                    Full history is always available on the{' '}
                    <InlineLink href="https://explorer.ritualfoundation.org">Ritual explorer</InlineLink>.
                  </li>
                </ul>
              </div>
            ) : null}

            {!error && feedSummary ? (
              <div className="mt-3 rounded-lg border border-white/[0.06] bg-black/20 px-3 py-2 text-xs text-gray-500">
                Showing <span className="font-mono text-gray-300">{feedSummary.count}</span> events · newest block{' '}
                <span className="font-mono text-gray-300">{feedSummary.maxB.toString()}</span> · oldest in this list{' '}
                <span className="font-mono text-gray-300">{feedSummary.minB.toString()}</span>
              </div>
            ) : null}

            {!error && items && items.length > 0 ? (
              <div className="mt-3 divide-y divide-gray-800">
                {items.map((it, idx) => (
                  <div key={idx} className="flex flex-col gap-2 py-4 md:flex-row md:items-center md:justify-between">
                    <div className="text-sm">
                      {it.kind === 'MemeTokenCreated' ? (
                        <div className="text-gray-200">
                          <span className="text-gray-500">Created</span> {it.name}{' '}
                          <span className="font-mono text-xs text-gray-400">({it.symbol})</span>{' '}
                          <span className="text-gray-500">by</span> <AddressExternalLink address={it.creator} />
                        </div>
                      ) : (
                        <div className="text-gray-200">
                          <span className="text-gray-500">{it.kind.replace('Token', '')}</span>{' '}
                          <AddressExternalLink address={it.user} /> <span className="text-gray-500">→</span>{' '}
                          <AddressExternalLink address={it.token} />
                          <span className="ml-2 text-xs text-gray-500">
                            tokenScore <span className="font-mono text-gray-300">{it.tokenScore.toString()}</span>
                          </span>
                        </div>
                      )}
                      <div className="mt-1 text-xs text-gray-500">
                        block <span className="font-mono">{it.blockNumber.toString()}</span>
                        {it.kind === 'MemeTokenCreated' ? (
                          <>
                            {' '}
                            · token <InlineLink href={`/token/${it.token}`}>detail</InlineLink>
                          </>
                        ) : null}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <TxExternalLink hash={it.txHash} />
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
          </Card>
        </div>
      </ChainGuard>
    </AppShell>
  );
}
