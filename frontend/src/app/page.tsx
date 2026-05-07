'use client';

import { AppShell } from "@/components/AppShell";
import { ChainGuard } from "@/components/ChainGuard";
import { SetupWarning } from "@/components/SetupWarning";
import { Card, InlineLink } from "@/components/ui";
import { contractsConfig, getMemeFactoryAddressList, hasContractsConfigured } from "@/lib/contracts";
import { fetchMergedMemeTokenAddresses, filterFactoriesWithBytecode } from "@/lib/memeTokens";
import { isConfigured } from "@/lib/setup";
import { ArenaEngagementAbi } from "@/contracts/abi";
import { useEffect, useState } from "react";
import type { Address } from "viem";
import { loadArenaEvents, type ArenaEvent } from "@/lib/arenaEvents";
import { ritualChain } from "@/lib/chain";
import { getRitualPublicClient } from "@/lib/ritualPublicClient";

export default function Home() {
  const [topTokens, setTopTokens] = useState<Array<{ token: Address; score: bigint }> | null>(null);
  const [recent, setRecent] = useState<ArenaEvent[] | null>(null);
  const [totalArenaTokens, setTotalArenaTokens] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function run() {
      const publicClient = getRitualPublicClient();
      if (!hasContractsConfigured()) return;

      try {
        const primary = contractsConfig.memeFactory!;
        const requestedFactories = getMemeFactoryAddressList();
        const liveFactories = await filterFactoriesWithBytecode(publicClient, requestedFactories);
        const primaryLive = liveFactories.find((a) => a.toLowerCase() === primary.toLowerCase());
        if (!primaryLive) {
          if (!cancelled) {
            setTopTokens([]);
            setRecent([]);
            setTotalArenaTokens(null);
          }
          return;
        }

        const orderedFactories = [
          primaryLive,
          ...liveFactories.filter((a) => a.toLowerCase() !== primary.toLowerCase()),
        ];

        const mergedAddresses = await fetchMergedMemeTokenAddresses(publicClient, orderedFactories);

        const totalN = mergedAddresses.length;
        if (!cancelled) setTotalArenaTokens(totalN);

        const max = 25;
        const tokens = mergedAddresses.slice(0, max);

        const scores = await Promise.all(
          tokens.map((t) =>
            publicClient.readContract({
              address: contractsConfig.arenaEngagement!,
              abi: ArenaEngagementAbi,
              functionName: "tokenScore",
              args: [t],
            }),
          ),
        );

        const rows = tokens
          .map((token, i) => ({ token, score: scores[i] as bigint }))
          .sort((a, b) => (a.score > b.score ? -1 : a.score < b.score ? 1 : 0))
          .slice(0, 5);

        const latest = await publicClient.getBlockNumber();
        const span = 15_000n;
        const fromBlock = latest > span ? latest - span : 0n;
        const events = await loadArenaEvents({
          publicClient,
          memeFactory: contractsConfig.memeFactory!,
          arenaEngagement: contractsConfig.arenaEngagement!,
          fromBlock,
          toBlock: latest,
          limit: 8,
        });

        if (!cancelled) {
          setTopTokens(rows);
          setRecent(events);
        }
      } catch {
        if (!cancelled) {
          setTopTokens([]);
          setRecent([]);
          setTotalArenaTokens(null);
        }
      }
    }
    void run();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <AppShell>
      <ChainGuard>
        <div className="space-y-8">
          <SetupWarning />

          <section className="relative overflow-hidden rounded-2xl border border-gray-900 bg-[radial-gradient(1200px_circle_at_20%_0%,rgba(25,209,132,0.18),transparent_45%),radial-gradient(900px_circle_at_80%_10%,rgba(255,29,206,0.10),transparent_40%)]">
            <div className="px-6 py-14 md:px-10">
              <div className="text-xs uppercase tracking-wider text-gray-500">Onchain engagement</div>
              <h1 className="mt-2 text-3xl md:text-5xl font-semibold tracking-tight text-gray-100">
                Ritual Void Arena
              </h1>
              <p className="mt-4 max-w-2xl text-sm md:text-base leading-relaxed text-gray-400">
                Summon. Compete. Ascend. Create arena tokens on Ritual testnet and battle for attention onchain. No trading,
                no swaps — only reputation, engagement, and the leaderboard.
              </p>

              <div className="mt-8 flex flex-col sm:flex-row gap-3 sm:items-center flex-wrap">
                <InlineLink href="/create">Enter the Forge →</InlineLink>
                <InlineLink href="/activity">Watch the Arena →</InlineLink>
                <span className="text-xs font-mono uppercase tracking-widest text-emerald-400/90 px-3 py-1.5 rounded-full border border-emerald-500/25 bg-emerald-950/30">
                  Live on Ritual testnet
                </span>
              </div>
            </div>
          </section>

          <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card className="lg:col-span-2 border-white/[0.08] bg-[radial-gradient(800px_circle_at_100%_0%,rgba(139,92,246,0.14),transparent_50%)]">
              <div className="text-xs uppercase tracking-wider text-violet-300/90">For teams &amp; communities</div>
              <h2 className="mt-2 text-xl font-semibold text-gray-100">Make the arena impossible to ignore</h2>
              <p className="mt-3 text-sm text-gray-400 max-w-3xl leading-relaxed">
                Every arena token is a public scoreboard: your group can coordinate onchain without a separate game server.
                Pin rivals on <InlineLink href="/watchlist">Watchlist</InlineLink>, flex on the{" "}
                <InlineLink href="/leaderboard">Leaderboard</InlineLink>, and keep an eye on the pulse via{" "}
                <InlineLink href="/activity">Activity</InlineLink>.
              </p>
              <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="rounded-xl border border-white/[0.06] bg-black/30 px-4 py-3">
                  <div className="text-[11px] uppercase tracking-wider text-gray-500">Arena tokens</div>
                  <div className="mt-2 font-mono text-2xl text-gray-100">
                    {totalArenaTokens === null ? "…" : totalArenaTokens.toLocaleString()}
                  </div>
                  <div className="mt-1 text-xs text-gray-600">Factory index (onchain)</div>
                </div>
                <div className="rounded-xl border border-white/[0.06] bg-black/30 px-4 py-3">
                  <div className="text-[11px] uppercase tracking-wider text-gray-500">Attention loop</div>
                  <p className="mt-2 text-sm text-gray-400 leading-snug">
                    GM → Engage → Boost: visible events on <InlineLink href="/activity">Activity</InlineLink>.
                  </p>
                </div>
                <div className="rounded-xl border border-white/[0.06] bg-black/30 px-4 py-3">
                  <div className="text-[11px] uppercase tracking-wider text-gray-500">Builders</div>
                  <p className="mt-2 text-sm text-gray-400 leading-snug">
                    Open source flow: deploy contracts, point env addresses, ship a ritual-native culture loop.
                  </p>
                </div>
              </div>
              <p className="mt-4 text-xs text-gray-600">
                Chain explorer:{" "}
                <a
                  href="https://explorer.ritualfoundation.org"
                  className="text-violet-300/90 hover:text-violet-200 underline underline-offset-4"
                  target="_blank"
                  rel="noreferrer"
                >
                  explorer.ritualfoundation.org
                </a>
              </p>
            </Card>
          </section>

          <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <Card className="lg:col-span-2">
              <div className="text-xs uppercase tracking-wider text-gray-500">Arena overview</div>
              <div className="mt-2 text-lg text-gray-200 font-semibold">Trending & featured</div>
              <p className="mt-2 text-sm text-gray-400">Top arena tokens by score (onchain reads).</p>

              {!isConfigured() ? (
                <div className="mt-4 text-sm text-gray-500">Configure contracts to see live data.</div>
              ) : topTokens === null ? (
                <div className="mt-4 text-sm text-gray-500">Loading…</div>
              ) : topTokens.length === 0 ? (
                <div className="mt-4 text-sm text-gray-500">No arena tokens yet.</div>
              ) : (
                <div className="mt-4 divide-y divide-gray-800">
                  {topTokens.map((t, i) => (
                    <div key={t.token} className="py-3 flex items-center justify-between">
                      <div className="text-sm text-gray-200">
                        <span className="text-gray-500 font-mono mr-2">{String(i + 1).padStart(2, "0")}</span>
                        <InlineLink href={`/token/${t.token}`}>
                          <span className="font-mono text-xs">{t.token.slice(0, 6)}…{t.token.slice(-4)}</span>
                        </InlineLink>
                      </div>
                      <div className="font-mono text-sm text-gray-200">{t.score.toString()}</div>
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-4 text-sm text-gray-500">
                Full rankings on <InlineLink href="/leaderboard">Leaderboard</InlineLink>.
              </div>
            </Card>

            <Card>
              <div className="text-xs uppercase tracking-wider text-gray-500">Live pulse</div>
              <div className="mt-2 text-lg text-gray-200 font-semibold">Recent activity</div>
              <p className="mt-2 text-sm text-gray-400">
                New arena token forges, GM, Engage, and Boost — streamed from onchain events.
              </p>
              {!isConfigured() ? (
                <div className="mt-4 text-sm text-gray-500">Configure contracts to see live data.</div>
              ) : recent === null ? (
                <div className="mt-4 text-sm text-gray-500">Loading…</div>
              ) : recent.length === 0 ? (
                <div className="mt-4 text-sm text-gray-500">No recent events found.</div>
              ) : (
                <div className="mt-4 space-y-2">
                  {recent.slice(0, 5).map((ev, idx) => (
                    <div key={idx} className="text-xs text-gray-400 flex items-center justify-between gap-3">
                      <div className="truncate">
                        {ev.kind === "MemeTokenCreated" ? (
                          <>
                            <span className="text-gray-500">Created</span>{" "}
                            <InlineLink href={`/token/${ev.token}`}>
                              <span className="font-mono">{ev.token.slice(0, 6)}…{ev.token.slice(-4)}</span>
                            </InlineLink>
                          </>
                        ) : (
                          <>
                            <span className="text-gray-500">{ev.kind.replace("Token", "")}</span>{" "}
                            <InlineLink href={`/token/${ev.token}`}>
                              <span className="font-mono">{ev.token.slice(0, 6)}…{ev.token.slice(-4)}</span>
                            </InlineLink>
                          </>
                        )}
                      </div>
                      <span className="font-mono text-gray-500">{ev.blockNumber.toString()}</span>
                    </div>
                  ))}
                </div>
              )}
              <div className="mt-4">
                <InlineLink href="/activity">Open Activity Feed →</InlineLink>
              </div>
            </Card>
          </section>
        </div>
      </ChainGuard>
    </AppShell>
  );
}
