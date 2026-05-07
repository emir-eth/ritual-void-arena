'use client';

import { AppShell } from '@/components/AppShell';
import { ChainGuard } from '@/components/ChainGuard';
import { SetupWarning } from '@/components/SetupWarning';
import { Card, InlineLink } from '@/components/ui';
import { ArenaEngagementAbi, MemeTokenAbi } from '@/contracts/abi';
import { contractsConfig, getMemeFactoryAddressList, hasContractsConfigured } from '@/lib/contracts';
import { fetchMergedMemeTokenAddresses, filterFactoriesWithBytecode } from '@/lib/memeTokens';
import { loadArenaEvents } from '@/lib/arenaEvents';
import { useEffect, useMemo, useState } from 'react';
import type { Address } from 'viem';
import { getRitualPublicClient } from '@/lib/ritualPublicClient';

type TokenRow = { token: Address; creator: Address; score: bigint; boosts: bigint };
type UserRow = { user: Address; score: bigint };

export default function LeaderboardPage() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [topTokens, setTopTokens] = useState<TokenRow[] | null>(null);
  const [topUsers, setTopUsers] = useState<UserRow[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function run() {
      const publicClient = getRitualPublicClient();
      if (!hasContractsConfigured()) {
        setTopTokens([]);
        setTopUsers([]);
        return;
      }
      setLoading(true);
      setError(null);
      try {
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

        const max = 200;
        const tokens = mergedAddresses.slice(0, max);

        // 2) Read tokenScore + tokenBoostCount for each token (onchain read)
        const scores = await Promise.all(
          tokens.map((t) =>
            publicClient.readContract({
              address: contractsConfig.arenaEngagement!,
              abi: ArenaEngagementAbi,
              functionName: 'tokenScore',
              args: [t],
            }),
          ),
        );
        const boosts = await Promise.all(
          tokens.map((t) =>
            publicClient.readContract({
              address: contractsConfig.arenaEngagement!,
              abi: ArenaEngagementAbi,
              functionName: 'tokenBoostCount',
              args: [t],
            }),
          ),
        );

        const creators = await Promise.all(
          tokens.map((t) =>
            publicClient.readContract({
              address: t,
              abi: MemeTokenAbi,
              functionName: 'creator',
            }),
          ),
        );

        const tokenRows: TokenRow[] = tokens.map((token, i) => ({
          token,
          creator: creators[i] as Address,
          score: scores[i] as bigint,
          boosts: boosts[i] as bigint,
        }));

        tokenRows.sort((a, b) => (a.score > b.score ? -1 : a.score < b.score ? 1 : 0));

        // 3) Top users (best-effort): derive user addresses from recent events only (no indexer).
        const latest = await publicClient.getBlockNumber();
        const span = 40_000n;
        const fromBlock = latest > span ? latest - span : 0n;
        const events = await loadArenaEvents({
          publicClient,
          memeFactory: contractsConfig.memeFactory!,
          arenaEngagement: contractsConfig.arenaEngagement!,
          fromBlock,
          toBlock: latest,
          limit: 500,
        });

        const userBest = new Map<Address, bigint>();
        for (const ev of events) {
          if (ev.kind === 'TokenGM' || ev.kind === 'TokenEngaged' || ev.kind === 'TokenBoosted') {
            const current = userBest.get(ev.user) ?? 0n;
            // event args already include updated userScore post-action; keep max
            if (ev.userScore > current) userBest.set(ev.user, ev.userScore);
          }
        }
        const userRows: UserRow[] = [...userBest.entries()].map(([user, score]) => ({ user, score }));
        userRows.sort((a, b) => (a.score > b.score ? -1 : a.score < b.score ? 1 : 0));

        if (!cancelled) {
          setTopTokens(tokenRows.slice(0, 25));
          setTopUsers(userRows.slice(0, 25));
        }
      } catch (e) {
        if (!cancelled) {
          console.error(e);
          setError('Could not load the leaderboard. Please try again later.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void run();
    return () => {
      cancelled = true;
    };
  }, []);

  const mostBoosted = useMemo(() => {
    if (!topTokens) return null;
    const rows = [...topTokens];
    rows.sort((a, b) => (a.boosts > b.boosts ? -1 : a.boosts < b.boosts ? 1 : 0));
    return rows.slice(0, 10);
  }, [topTokens]);

  return (
    <AppShell>
      <ChainGuard>
        <div className="space-y-6">
          <div>
            <div className="text-xs uppercase tracking-wider text-gray-500">Leaderboard</div>
            <h1 className="mt-1 text-2xl font-semibold text-gray-100">Arena rankings</h1>
            <p className="mt-2 text-sm text-gray-400">
              v1 uses only onchain reads and event logs. “Top users” is computed from recent activity (no indexer).
            </p>
            <p className="mt-2 text-sm text-gray-500">
              Points per action (on-chain): <span className="font-mono text-gray-400">GM +1</span>,{' '}
              <span className="font-mono text-gray-400">Engage +3</span>, <span className="font-mono text-gray-400">Boost +10</span>{' '}
              — each applies to both token Arena score and your profile score.
            </p>
          </div>

          <SetupWarning />

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <Card className="lg:col-span-2">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs uppercase tracking-wider text-gray-500">Top arena tokens</div>
                  <div className="mt-1 text-lg text-gray-200 font-semibold">By arena score</div>
                </div>
                <InlineLink href="/activity">View activity</InlineLink>
              </div>

              {loading ? <div className="mt-4 text-sm text-gray-400">Loading…</div> : null}
              {error ? <div className="mt-4 text-sm text-red-300">{error}</div> : null}
              {!loading && !error && topTokens && topTokens.length === 0 ? (
                <div className="mt-4 text-sm text-gray-400">No arena tokens found.</div>
              ) : null}

              {!error && topTokens && topTokens.length > 0 ? (
                <div className="mt-4 divide-y divide-gray-800">
                  {topTokens.map((row, i) => (
                    <div key={row.token} className="py-3 flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 text-xs text-gray-500 font-mono">{String(i + 1).padStart(2, '0')}</div>
                        <div>
                          <div className="text-sm text-gray-200">
                            <span className="text-gray-500">Token</span>{' '}
                            <InlineLink href={`/token/${row.token}`}>
                              {row.token.slice(0, 6)}…{row.token.slice(-4)}
                            </InlineLink>
                          </div>
                          <div className="mt-0.5 text-xs text-gray-500">
                            creator{' '}
                            <InlineLink href={`/profile/${row.creator}`}>
                              <span className="font-mono">{row.creator.slice(0, 6)}…{row.creator.slice(-4)}</span>
                            </InlineLink>
                            <span className="mx-2 text-gray-700">·</span>
                            boosts <span className="font-mono text-gray-300">{row.boosts.toString()}</span>
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-sm font-mono text-gray-200">{row.score.toString()}</div>
                        <div className="text-xs text-gray-500">score</div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
            </Card>

            <Card>
              <div className="text-xs uppercase tracking-wider text-gray-500">Top users</div>
              <div className="mt-1 text-lg text-gray-200 font-semibold">Recent reputation</div>
              <p className="mt-2 text-sm text-gray-400">
                Computed from recent engagement events only.
              </p>

              {loading ? <div className="mt-4 text-sm text-gray-400">Loading…</div> : null}
              {!loading && !error && topUsers && topUsers.length === 0 ? (
                <div className="mt-4 text-sm text-gray-400">No users observed yet.</div>
              ) : null}
              {!error && topUsers && topUsers.length > 0 ? (
                <div className="mt-4 divide-y divide-gray-800">
                  {topUsers.map((u, i) => (
                    <div key={u.user} className="py-3 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-8 text-xs text-gray-500 font-mono">{String(i + 1).padStart(2, '0')}</div>
                        <InlineLink href={`/profile/${u.user}`}>
                          <span className="font-mono text-xs">{u.user.slice(0, 6)}…{u.user.slice(-4)}</span>
                        </InlineLink>
                      </div>
                      <div className="font-mono text-xs text-gray-200">{u.score.toString()}</div>
                    </div>
                  ))}
                </div>
              ) : null}
            </Card>
          </div>

          {mostBoosted ? (
            <Card>
              <div className="text-xs uppercase tracking-wider text-gray-500">Most boosted</div>
              <div className="mt-1 text-lg text-gray-200 font-semibold">Boost count leaderboard</div>
              <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
                {mostBoosted.map((row) => (
                  <div key={row.token} className="flex items-center justify-between border border-gray-800 rounded-lg px-4 py-3 bg-black/20">
                    <div className="min-w-0">
                      <div className="text-xs text-gray-500">
                        Token{' '}
                        <InlineLink href={`/token/${row.token}`}>
                          <span className="font-mono text-xs">{row.token.slice(0, 6)}…{row.token.slice(-4)}</span>
                        </InlineLink>
                      </div>
                      <div className="mt-1 text-[11px] text-gray-500">
                        creator{' '}
                        <InlineLink href={`/profile/${row.creator}`}>
                          <span className="font-mono">{row.creator.slice(0, 6)}…{row.creator.slice(-4)}</span>
                        </InlineLink>
                      </div>
                    </div>
                    <div className="text-xs text-gray-400">
                      boosts <span className="font-mono text-gray-200">{row.boosts.toString()}</span>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          ) : null}
        </div>
      </ChainGuard>
    </AppShell>
  );
}

