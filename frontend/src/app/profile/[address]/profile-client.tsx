'use client';

import { AppShell } from '@/components/AppShell';
import { ChainGuard } from '@/components/ChainGuard';
import { SetupWarning } from '@/components/SetupWarning';
import { AddressExternalLink, Card, InlineLink, TxExternalLink } from '@/components/ui';
import { contractsConfig, hasContractsConfigured } from '@/lib/contracts';
import { loadArenaEvents, mergeArenaEvents, type ArenaEvent } from '@/lib/arenaEvents';
import { MemeFactoryAbi, ArenaEngagementAbi } from '@/contracts/abi';
import { useEffect, useMemo, useState } from 'react';
import type { Address, Hash } from 'viem';
import { isAddress } from 'viem';
import { getRitualPublicClient } from '@/lib/ritualPublicClient';

const PROFILE_LOOKBACK_SPANS = [20_000n, 200_000n, 1_000_000n, 5_000_000n, 15_000_000n] as const;
const PROFILE_EVENT_CAP = 400;

type ProfileActionRow =
  | { kind: 'Created'; token: Address; txHash: Hash; blockNumber: bigint }
  | { kind: 'GM' | 'Engaged' | 'Boosted'; token: Address; txHash: Hash; blockNumber: bigint };

function rankLabel(score: bigint) {
  if (score >= 500n) return 'Apex Ritualist';
  if (score >= 200n) return 'Arena Veteran';
  if (score >= 50n) return 'Challenger';
  if (score >= 10n) return 'Initiate';
  return 'Observer';
}

export function ProfileClient({ address }: { address: string }) {
  const user = address as Address;
  const isValid = isAddress(user);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [score, setScore] = useState<bigint | null>(null);
  const [totalActions, setTotalActions] = useState<bigint | null>(null);
  const [createdTokens, setCreatedTokens] = useState<Address[] | null>(null);
  const [recent, setRecent] = useState<ProfileActionRow[]>([]);

  useEffect(() => {
    let cancelled = false;
    async function run() {
      const publicClient = getRitualPublicClient();
      if (!isValid) return;
      if (!hasContractsConfigured()) {
        setScore(0n);
        setTotalActions(0n);
        setCreatedTokens([]);
        setRecent([]);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const [s, ta] = await Promise.all([
          publicClient.readContract({
            address: contractsConfig.arenaEngagement!,
            abi: ArenaEngagementAbi,
            functionName: 'userScore',
            args: [user],
          }) as Promise<bigint>,
          publicClient.readContract({
            address: contractsConfig.arenaEngagement!,
            abi: ArenaEngagementAbi,
            functionName: 'userTotalActions',
            args: [user],
          }) as Promise<bigint>,
        ]);
        if (!cancelled) {
          setScore(s);
          setTotalActions(ta);
        }

        const len = (await publicClient.readContract({
          address: contractsConfig.memeFactory!,
          abi: MemeFactoryAbi,
          functionName: 'tokensByCreatorLength',
          args: [user],
        })) as bigint;
        const max = 50n;
        const count = len > max ? max : len;
        const indices = Array.from({ length: Number(count) }, (_, i) => BigInt(i));
        const tokens = (await Promise.all(
          indices.map((i) =>
            publicClient.readContract({
              address: contractsConfig.memeFactory!,
              abi: MemeFactoryAbi,
              functionName: 'tokensByCreator',
              args: [user, i],
            }),
          ),
        )) as Address[];
        if (!cancelled) setCreatedTokens(tokens);

        const latest = await publicClient.getBlockNumber();
        let merged: ArenaEvent[] = [];
        for (const span of PROFILE_LOOKBACK_SPANS) {
          const fromBlock = latest > span ? latest - span : 0n;
          const batch = await loadArenaEvents({
            publicClient,
            memeFactory: contractsConfig.memeFactory!,
            arenaEngagement: contractsConfig.arenaEngagement!,
            fromBlock,
            toBlock: latest,
            limit: PROFILE_EVENT_CAP,
            createReserve: 70,
          });
          merged = mergeArenaEvents(merged, batch, PROFILE_EVENT_CAP);
        }

        const byKey = new Map<string, ProfileActionRow>();
        const ul = user.toLowerCase();
        for (const ev of merged) {
          if (ev.kind === 'MemeTokenCreated' && ev.creator.toLowerCase() === ul) {
            const row: ProfileActionRow = {
              kind: 'Created',
              token: ev.token,
              txHash: ev.txHash,
              blockNumber: ev.blockNumber,
            };
            byKey.set(`Created:${ev.txHash}:${ev.token}`, row);
          }
          if (
            (ev.kind === 'TokenGM' || ev.kind === 'TokenEngaged' || ev.kind === 'TokenBoosted') &&
            ev.user.toLowerCase() === ul
          ) {
            const kind = ev.kind === 'TokenGM' ? 'GM' : ev.kind === 'TokenEngaged' ? 'Engaged' : 'Boosted';
            const row: ProfileActionRow = { kind, token: ev.token, txHash: ev.txHash, blockNumber: ev.blockNumber };
            byKey.set(`${kind}:${ev.txHash}:${ev.token}`, row);
          }
        }
        const r = [...byKey.values()].sort((a, b) => (a.blockNumber > b.blockNumber ? -1 : 1)).slice(0, 25);
        if (!cancelled) setRecent(r);
      } catch (e) {
        if (!cancelled) {
          console.error(e);
          setTotalActions(null);
          setError('Could not load this profile.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void run();
    return () => {
      cancelled = true;
    };
  }, [isValid, user]);

  const rank = useMemo(() => (score !== null ? rankLabel(score) : null), [score]);

  return (
    <AppShell>
      <ChainGuard>
        <div className="space-y-6">
          <SetupWarning />

          <div>
            <div className="text-xs uppercase tracking-wider text-gray-500">Profile</div>
            <h1 className="mt-1 text-2xl font-semibold text-gray-100">Arena identity</h1>
            <div className="mt-2 text-sm text-gray-400">
              <AddressExternalLink address={user} />
            </div>
          </div>

          {!isValid ? (
            <Card>
              <div className="text-sm text-red-300">Invalid address.</div>
            </Card>
          ) : null}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <Card>
              <div className="text-xs uppercase tracking-wider text-gray-500">Score</div>
              <div className="mt-2 text-3xl font-mono text-gray-100">{score !== null ? score.toString() : '—'}</div>
              <div className="mt-2 text-sm text-gray-400">
                Rank: <span className="text-gray-200">{rank ?? '—'}</span>
              </div>
              <div className="mt-4 text-xs uppercase tracking-wider text-gray-500">Arena actions (onchain)</div>
              <div className="mt-1 text-lg font-mono text-gray-200">
                {totalActions !== null ? totalActions.toString() : '—'}
              </div>
              <p className="mt-1 text-xs text-gray-600">GM + Engage + Boost count from ArenaEngagement.</p>
              {loading ? <div className="mt-3 text-sm text-gray-500">Loading…</div> : null}
              {error ? <div className="mt-3 text-sm text-red-300">{error}</div> : null}
            </Card>

            <Card className="lg:col-span-2">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs uppercase tracking-wider text-gray-500">Forged arena tokens</div>
                  <div className="mt-1 text-lg text-gray-200 font-semibold">From the arena factory</div>
                </div>
              </div>

              {!loading && !error && createdTokens && createdTokens.length === 0 ? (
                <div className="mt-4 text-sm text-gray-400">No arena tokens forged yet.</div>
              ) : null}

              {createdTokens && createdTokens.length > 0 ? (
                <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
                  {createdTokens.map((t) => (
                    <div
                      key={t}
                      className="border border-gray-800 rounded-lg px-4 py-3 bg-black/20 flex items-center justify-between"
                    >
                      <InlineLink href={`/token/${t}`}>
                        <span className="font-mono text-xs">
                          {t.slice(0, 6)}…{t.slice(-4)}
                        </span>
                      </InlineLink>
                      <AddressExternalLink address={t} label="Explorer" />
                    </div>
                  ))}
                </div>
              ) : null}
            </Card>
          </div>

          <Card>
            <div className="text-xs uppercase tracking-wider text-gray-500">Recent actions</div>
            <div className="mt-1 text-lg text-gray-200 font-semibold">Onchain activity (merged lookback)</div>
            <p className="mt-2 text-xs text-gray-600">
              Same multi-span scan as the Activity page (up to ~15M blocks from head), merged and deduped, then filtered
              to this address.
            </p>
            {!loading && recent.length === 0 ? (
              <div className="mt-4 text-sm text-gray-400">No recent actions observed in the scanned range.</div>
            ) : null}
            {recent.length > 0 ? (
              <div className="mt-4 divide-y divide-gray-800">
                {recent.map((r, idx) => (
                  <div key={idx} className="py-3 flex items-center justify-between gap-4">
                    <div className="text-sm text-gray-200">
                      <span className="text-gray-500">{r.kind}</span> ·{' '}
                      <InlineLink href={`/token/${r.token}`}>
                        <span className="font-mono text-xs">
                          {r.token.slice(0, 6)}…{r.token.slice(-4)}
                        </span>
                      </InlineLink>
                      <div className="mt-1 text-xs text-gray-500">
                        block <span className="font-mono">{r.blockNumber.toString()}</span>
                      </div>
                    </div>
                    <TxExternalLink hash={r.txHash} />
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
