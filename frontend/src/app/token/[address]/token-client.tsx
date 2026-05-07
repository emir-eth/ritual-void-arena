'use client';

import { AppShell } from '@/components/AppShell';
import { ChainGuard } from '@/components/ChainGuard';
import { SetupWarning } from '@/components/SetupWarning';
import { Button, Card, TxExternalLink, AddressExternalLink, InlineLink } from '@/components/ui';
import { ArenaEngagementAbi } from '@/contracts/abi';
import { contractsConfig } from '@/lib/contracts';
import { useAccount, useReadContracts, useWriteContract } from 'wagmi';
import type { Address, Hash } from 'viem';
import { isAddress } from 'viem';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useConfirmedTx } from '@/hooks/useConfirmedTx';
import { ritualChain } from '@/lib/chain';
import { useContractGasEstimate } from '@/hooks/use-contract-gas-estimate';
import { useRitualGas } from '@/hooks/use-ritual-gas';
import { GasEstimateCard } from '@/components/tx/GasEstimateCard';
import { useMemeTokenCreator } from '@/hooks/use-meme-token-creator';
import { useTokenPageChainReads } from '@/hooks/use-token-page-chain-reads';
import { isUserRejectedTx } from '@/lib/txErrors';
import { TxStatusBanner } from '@/components/tx/TxStatusBanner';
import { playRitualConfetti } from '@/lib/play-ritual-confetti';
import { useWatchlist } from '@/hooks/use-watchlist';

function friendlyArenaError(message: string) {
  if (message.includes('CooldownActive')) return 'Cooldown active. Wait a few blocks and try again.';
  if (message.includes('InvalidToken')) return 'Invalid arena token (not registered in the arena factory).';
  return 'Could not complete this action. Please try again.';
}

function friendlyCreatorError(err: unknown): string {
  const m = err instanceof Error ? err.message : String(err);
  if (m.includes('No contract')) return 'No contract at this address.';
  if (m.toLowerCase().includes('revert')) return 'This contract is not a Void Arena token.';
  return 'Could not load creator.';
}

/** Matches `ArenaEngagement` defaults if RPC reads fail */
const FALLBACK_GM_POINTS = 1n;
const FALLBACK_ENGAGE_POINTS = 3n;
const FALLBACK_BOOST_POINTS = 10n;

export function TokenClient({ address }: { address: Address }) {
  const token = address;
  const isValid = isAddress(token);

  const { address: user, isConnected, chainId } = useAccount();
  const { has: isWatched, add: addToWatchlist, remove: removeFromWatchlist } = useWatchlist();
  const queryClient = useQueryClient();
  const { writeContractAsync, isPending } = useWriteContract();
  const { canSubmitRitualTx, balancePendingOnRitual, balanceUnavailableOnRitual, onRitual } = useRitualGas();

  const [txHash, setTxHash] = useState<Hash | undefined>();
  const [actionError, setActionError] = useState<string | null>(null);
  const { status: txStatus, receipt } = useConfirmedTx(txHash);
  const celebratedHash = useRef<Hash | undefined>(undefined);

  const chainReads = useTokenPageChainReads(isValid ? token : undefined, user);

  const creatorRpc = useMemeTokenCreator(isValid ? token : undefined);

  const arenaAddr = contractsConfig.arenaEngagement;
  const arenaCfgReads = useReadContracts({
    contracts:
      isValid && arenaAddr
        ? [
            { address: arenaAddr, abi: ArenaEngagementAbi, functionName: 'GM_POINTS', chainId: ritualChain.id },
            { address: arenaAddr, abi: ArenaEngagementAbi, functionName: 'ENGAGE_POINTS', chainId: ritualChain.id },
            { address: arenaAddr, abi: ArenaEngagementAbi, functionName: 'BOOST_POINTS', chainId: ritualChain.id },
            { address: arenaAddr, abi: ArenaEngagementAbi, functionName: 'gmCooldownBlocks', chainId: ritualChain.id },
            { address: arenaAddr, abi: ArenaEngagementAbi, functionName: 'engageCooldownBlocks', chainId: ritualChain.id },
            { address: arenaAddr, abi: ArenaEngagementAbi, functionName: 'boostCooldownBlocks', chainId: ritualChain.id },
          ]
        : [],
    query: { enabled: Boolean(isValid && arenaAddr) },
  });

  useEffect(() => {
    if (txStatus !== 'confirmed' || !txHash) return;
    void queryClient.invalidateQueries({ queryKey: ['tokenPageChainReads'] });
    if (celebratedHash.current !== txHash) {
      celebratedHash.current = txHash;
      void playRitualConfetti();
    }
  }, [txStatus, txHash, queryClient]);

  const arenaRules = useMemo(() => {
    const row = arenaCfgReads.data;
    const base = {
      gmPts: FALLBACK_GM_POINTS,
      engagePts: FALLBACK_ENGAGE_POINTS,
      boostPts: FALLBACK_BOOST_POINTS,
      gmCd: undefined as bigint | undefined,
      engageCd: undefined as bigint | undefined,
      boostCd: undefined as bigint | undefined,
    };
    if (!row || row.length < 6) return base;
    const r = (i: number) => row[i]?.result as bigint | undefined;
    return {
      gmPts: r(0) ?? base.gmPts,
      engagePts: r(1) ?? base.engagePts,
      boostPts: r(2) ?? base.boostPts,
      gmCd: r(3),
      engageCd: r(4),
      boostCd: r(5),
    };
  }, [arenaCfgReads.data]);

  const tokenInfo = useMemo(() => {
    const d = chainReads.data;
    if (!d) {
      return {
        name: null as string | null,
        symbol: null as string | null,
        totalSupply: null as bigint | null,
        creator: (creatorRpc.data as Address | undefined) ?? null,
        metadataURI: null as string | null,
        score: null as bigint | null,
        gmCount: null as bigint | null,
        engageCount: null as bigint | null,
        boostCount: null as bigint | null,
        nextAvail: null as readonly [bigint, bigint, bigint] | null,
      };
    }
    return {
      name: d.name?.trim() ? d.name : null,
      symbol: d.symbol?.trim() ? d.symbol : null,
      totalSupply: d.totalSupply,
      creator: (creatorRpc.data as Address | undefined) ?? null,
      metadataURI: d.metadataURI,
      score: d.score,
      gmCount: d.gmCount,
      engageCount: d.engageCount,
      boostCount: d.boostCount,
      nextAvail: d.nextAvail,
    };
  }, [chainReads.data, creatorRpc.data]);

  const arenaGasEnabled = Boolean(
    contractsConfig.arenaEngagement &&
      user &&
      isConnected &&
      chainId === ritualChain.id &&
      isValid &&
      !isPending,
  );

  const arenaAddrForGas = contractsConfig.arenaEngagement ?? undefined;

  const estGm = useContractGasEstimate({
    contractAddress: arenaAddrForGas,
    abi: ArenaEngagementAbi,
    functionName: 'gmToken',
    args: [token],
    enabled: arenaGasEnabled,
  });
  const estEngage = useContractGasEstimate({
    contractAddress: arenaAddrForGas,
    abi: ArenaEngagementAbi,
    functionName: 'engageToken',
    args: [token],
    enabled: arenaGasEnabled,
  });
  const estBoost = useContractGasEstimate({
    contractAddress: arenaAddrForGas,
    abi: ArenaEngagementAbi,
    functionName: 'boostToken',
    args: [token],
    enabled: arenaGasEnabled,
  });

  async function act(fn: 'gmToken' | 'engageToken' | 'boostToken') {
    setActionError(null);
    try {
      const hash = await writeContractAsync({
        address: contractsConfig.arenaEngagement!,
        abi: ArenaEngagementAbi,
        functionName: fn,
        args: [token],
      });
      setTxHash(hash);
    } catch (e) {
      if (isUserRejectedTx(e)) {
        setActionError('Transaction cancelled in wallet.');
        return;
      }
      const msg = e instanceof Error ? e.message : '';
      console.error(e);
      setActionError(friendlyArenaError(msg));
    }
  }

  return (
    <AppShell>
      <ChainGuard>
        <div className="space-y-6">
          <SetupWarning />

          <div>
            <div className="text-xs uppercase tracking-wider text-gray-500">Arena token</div>
            <h1 className="mt-1 text-2xl font-semibold text-gray-100">
              {tokenInfo.name ? tokenInfo.name : 'Arena token'}{' '}
              {tokenInfo.symbol ? <span className="text-gray-500 font-mono text-base">({tokenInfo.symbol})</span> : null}
            </h1>
            <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-3 sm:gap-y-2 text-sm text-gray-400">
              <span>
                <AddressExternalLink address={token} />
              </span>
              {isValid ? (
                <>
                  <span className="hidden sm:inline text-gray-700" aria-hidden="true">
                    ·
                  </span>
                  {isWatched(token) ? (
                    <Button type="button" variant="ghost" onClick={() => removeFromWatchlist(token)}>
                      Remove from watchlist
                    </Button>
                  ) : (
                    <Button type="button" variant="secondary" onClick={() => void addToWatchlist(token)}>
                      Add to watchlist
                    </Button>
                  )}
                  <InlineLink href="/watchlist">View list →</InlineLink>
                </>
              ) : null}
            </div>
            <div className="mt-2 text-sm text-gray-400">
              {tokenInfo.creator ? (
                <>
                  creator{' '}
                  <InlineLink href={`/profile/${tokenInfo.creator}`}>
                    {tokenInfo.creator.slice(0, 6)}…{tokenInfo.creator.slice(-4)}
                  </InlineLink>
                </>
              ) : creatorRpc.isPending || creatorRpc.isFetching ? (
                'loading creator…'
              ) : creatorRpc.isError ? (
                <span className="text-amber-200/90">{friendlyCreatorError(creatorRpc.error)}</span>
              ) : (
                <span className="text-amber-200/90">creator unavailable</span>
              )}
            </div>
          </div>

          {!isValid ? (
            <Card>
              <div className="text-sm text-red-300">Invalid address.</div>
            </Card>
          ) : null}

          {txHash && txStatus === 'confirmed' ? (
            <TxStatusBanner
              variant="success"
              title="Action confirmed on-chain"
              detail="Arena score updated. Refresh if numbers look stale."
              hash={txHash}
            />
          ) : null}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <Card className="lg:col-span-2">
              <div className="text-xs uppercase tracking-wider text-gray-500">Arena score</div>
              <div className="mt-1 text-3xl font-mono text-gray-100">
                {chainReads.isPending ? (
                  <span className="text-xl text-gray-500">…</span>
                ) : chainReads.isError ? (
                  '—'
                ) : tokenInfo.score !== null ? (
                  tokenInfo.score.toString()
                ) : contractsConfig.arenaEngagement ? (
                  '0'
                ) : (
                  '—'
                )}
              </div>
              <div className="mt-4 grid grid-cols-3 gap-3">
                <div className="border border-gray-800 rounded-lg px-4 py-3 bg-black/20">
                  <div className="text-xs text-gray-500 uppercase tracking-wider">GM</div>
                  <div className="mt-1 font-mono text-sm text-gray-200">
                    {chainReads.isPending ? (
                      '…'
                    ) : chainReads.isError ? (
                      '—'
                    ) : !contractsConfig.arenaEngagement ? (
                      '—'
                    ) : tokenInfo.gmCount !== null ? (
                      tokenInfo.gmCount.toString()
                    ) : (
                      '0'
                    )}
                  </div>
                </div>
                <div className="border border-gray-800 rounded-lg px-4 py-3 bg-black/20">
                  <div className="text-xs text-gray-500 uppercase tracking-wider">Engage</div>
                  <div className="mt-1 font-mono text-sm text-gray-200">
                    {chainReads.isPending ? (
                      '…'
                    ) : chainReads.isError ? (
                      '—'
                    ) : !contractsConfig.arenaEngagement ? (
                      '—'
                    ) : tokenInfo.engageCount !== null ? (
                      tokenInfo.engageCount.toString()
                    ) : (
                      '0'
                    )}
                  </div>
                </div>
                <div className="border border-gray-800 rounded-lg px-4 py-3 bg-black/20">
                  <div className="text-xs text-gray-500 uppercase tracking-wider">Boost</div>
                  <div className="mt-1 font-mono text-sm text-gray-200">
                    {chainReads.isPending ? (
                      '…'
                    ) : chainReads.isError ? (
                      '—'
                    ) : !contractsConfig.arenaEngagement ? (
                      '—'
                    ) : tokenInfo.boostCount !== null ? (
                      tokenInfo.boostCount.toString()
                    ) : (
                      '0'
                    )}
                  </div>
                </div>
              </div>

              {contractsConfig.arenaEngagement ? (
                <div className="mt-5 rounded-xl border border-emerald-500/20 bg-emerald-950/[0.12] px-4 py-3">
                  <div className="text-xs font-semibold uppercase tracking-wider text-emerald-400/90">How actions score</div>
                  <p className="mt-2 text-sm leading-relaxed text-gray-400">
                    Each confirmed transaction adds the same points to this arena token&apos;s Arena score and to your profile
                    score (leaderboard). Gas is paid in RITUAL; only arena tokens deployed through the factory are valid.
                  </p>
                  <ul className="mt-3 grid gap-2 text-sm sm:grid-cols-3">
                    <li className="rounded-lg border border-white/[0.06] bg-black/20 px-3 py-2">
                      <span className="font-mono text-xs uppercase tracking-wider text-gray-500">GM</span>
                      <div className="mt-0.5 font-mono text-gray-100">
                        +{arenaRules.gmPts.toString()}{' '}
                        <span className="text-xs font-sans font-normal text-gray-500">pt</span>
                      </div>
                      <p className="mt-1 text-[11px] leading-snug text-gray-500">Light tap, shortest spacing between repeats.</p>
                    </li>
                    <li className="rounded-lg border border-white/[0.06] bg-black/20 px-3 py-2">
                      <span className="font-mono text-xs uppercase tracking-wider text-gray-500">Engage</span>
                      <div className="mt-0.5 font-mono text-gray-100">
                        +{arenaRules.engagePts.toString()}{' '}
                        <span className="text-xs font-sans font-normal text-gray-500">pt</span>
                      </div>
                      <p className="mt-1 text-[11px] leading-snug text-gray-500">Mid weight; longer cooldown than GM.</p>
                    </li>
                    <li className="rounded-lg border border-white/[0.06] bg-black/20 px-3 py-2">
                      <span className="font-mono text-xs uppercase tracking-wider text-gray-500">Boost</span>
                      <div className="mt-0.5 font-mono text-gray-100">
                        +{arenaRules.boostPts.toString()}{' '}
                        <span className="text-xs font-sans font-normal text-gray-500">pt</span>
                      </div>
                      <p className="mt-1 text-[11px] leading-snug text-gray-500">Largest bump; longest cooldown.</p>
                    </li>
                  </ul>
                  {arenaRules.gmCd !== undefined &&
                  arenaRules.engageCd !== undefined &&
                  arenaRules.boostCd !== undefined ? (
                    <p className="mt-3 text-xs leading-relaxed text-gray-500">
                      Cooldowns are per wallet and this token: after each action, wait at least{' '}
                      <span className="font-mono text-gray-400">{arenaRules.gmCd.toString()}</span> blocks (GM),{' '}
                      <span className="font-mono text-gray-400">{arenaRules.engageCd.toString()}</span> (Engage),{' '}
                      <span className="font-mono text-gray-400">{arenaRules.boostCd.toString()}</span> (Boost) before using
                      that same action again here. The numbers below update when you&apos;re connected.
                    </p>
                  ) : (
                    <p className="mt-3 text-xs text-gray-600">Loading on-chain cooldown settings…</p>
                  )}
                </div>
              ) : null}

              <div className="mt-6 flex flex-col sm:flex-row gap-3">
                <Button
                  disabled={!contractsConfig.arenaEngagement || !isConnected || isPending || !canSubmitRitualTx}
                  onClick={() => act('gmToken')}
                >
                  GM
                </Button>
                <Button
                  disabled={!contractsConfig.arenaEngagement || !isConnected || isPending || !canSubmitRitualTx}
                  onClick={() => act('engageToken')}
                  variant="ghost"
                >
                  Engage
                </Button>
                <Button
                  disabled={!contractsConfig.arenaEngagement || !isConnected || isPending || !canSubmitRitualTx}
                  onClick={() => act('boostToken')}
                  variant="secondary"
                >
                  Boost
                </Button>
              </div>

              {arenaGasEnabled ? (
                <GasEstimateCard
                  className="mt-5"
                  rows={[
                    { label: 'GM', estimate: estGm },
                    { label: 'Engage', estimate: estEngage },
                    { label: 'Boost', estimate: estBoost },
                  ]}
                  bottomHint="Each button sends its own transaction. Cooldowns still apply at send time."
                />
              ) : null}

              {isConnected && chainId !== ritualChain.id ? (
                <p className="mt-4 text-sm text-amber-200/90">
                  <strong className="text-slate-200">Wrong network.</strong> Switch to Ritual testnet from the top bar.
                </p>
              ) : null}
              {isConnected && onRitual && balancePendingOnRitual ? (
                <p className="mt-3 text-sm text-gray-500">Checking RITUAL balance…</p>
              ) : null}
              {isConnected && onRitual && balanceUnavailableOnRitual ? (
                <p className="mt-3 text-sm text-amber-200/90">
                  <strong className="text-slate-200">Balance unavailable.</strong> RPC couldn&apos;t read your RITUAL
                  balance right now.
                </p>
              ) : null}
              {isConnected && onRitual && !balancePendingOnRitual && !balanceUnavailableOnRitual && !canSubmitRitualTx ? (
                <p className="mt-3 text-sm text-amber-100/95">
                  <strong className="text-slate-200">Insufficient RITUAL for gas.</strong> Fund the wallet on chain{' '}
                  {ritualChain.id} to use the arena.
                </p>
              ) : null}

              {user && tokenInfo.nextAvail ? (
                <div className="mt-4 text-xs text-gray-500">
                  next blocks: GM <span className="font-mono text-gray-300">{tokenInfo.nextAvail[0].toString()}</span> ·
                  Engage <span className="font-mono text-gray-300">{tokenInfo.nextAvail[1].toString()}</span> · Boost{' '}
                  <span className="font-mono text-gray-300">{tokenInfo.nextAvail[2].toString()}</span>
                </div>
              ) : null}

              {txHash ? (
                <div className="mt-4 text-sm text-gray-400">
                  Tx: <TxExternalLink hash={txHash} /> ·{' '}
                  <span className="text-gray-300">
                    {txStatus === 'confirming' ? 'Confirming…' : txStatus === 'confirmed' ? 'Confirmed' : txStatus}
                  </span>
                  {receipt ? <span className="ml-2 text-xs text-gray-500">block {receipt.blockNumber.toString()}</span> : null}
                </div>
              ) : null}
              {actionError ? (
                <TxStatusBanner
                  variant={actionError.includes('cancelled') ? 'warning' : 'error'}
                  title={actionError.includes('cancelled') ? 'Cancelled' : 'Transaction failed'}
                  detail={actionError}
                  className="mt-4"
                />
              ) : null}
            </Card>

            <Card>
              <div className="text-xs uppercase tracking-wider text-gray-500">Token info</div>
              <div className="mt-3 space-y-3 text-sm">
                <div className="flex items-center justify-between gap-4">
                  <span className="text-gray-500">Supply</span>
                  <span className="font-mono text-gray-200">
                    {chainReads.isPending ? (
                      '…'
                    ) : chainReads.isError ? (
                      '—'
                    ) : (
                      tokenInfo.totalSupply?.toString() ?? '—'
                    )}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <span className="text-gray-500">Metadata</span>
                  <span className="font-mono text-xs text-gray-300 truncate max-w-[14rem]" title={tokenInfo.metadataURI ?? undefined}>
                    {tokenInfo.metadataURI?.trim() ? tokenInfo.metadataURI : '—'}
                  </span>
                </div>
              </div>
              {chainReads.isError ? (
                <p className="mt-3 text-xs leading-relaxed text-amber-200/90">
                  RPC couldn&apos;t read token fields. If this is a valid arena token, try refreshing.
                </p>
              ) : null}
              <div className="mt-4 text-xs text-gray-500">Links: <AddressExternalLink address={token} label="Explorer" /></div>
            </Card>
          </div>
        </div>
      </ChainGuard>
    </AppShell>
  );
}

