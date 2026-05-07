'use client';

import { AppShell } from '@/components/AppShell';
import { ChainGuard } from '@/components/ChainGuard';
import { SetupWarning } from '@/components/SetupWarning';
import { Button, Card, TxExternalLink, AddressExternalLink, InlineLink } from '@/components/ui';
import { contractsConfig, hasContractsConfigured } from '@/lib/contracts';
import { MemeFactoryAbi } from '@/contracts/abi';
import { useAccount, useWriteContract } from 'wagmi';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { useContractGasEstimate } from '@/hooks/use-contract-gas-estimate';
import { useRitualGas } from '@/hooks/use-ritual-gas';
import { GasEstimateCard } from '@/components/tx/GasEstimateCard';
import type { Address, Hash } from 'viem';
import { decodeEventLog } from 'viem';
import { useConfirmedTx } from '@/hooks/useConfirmedTx';
import { ritualChain } from '@/lib/chain';
import { getRitualPublicClient } from '@/lib/ritualPublicClient';
import { isUserRejectedTx } from '@/lib/txErrors';
import { TxStatusBanner } from '@/components/tx/TxStatusBanner';
import { playRitualConfetti } from '@/lib/play-ritual-confetti';
import { useWatchlist } from '@/hooks/use-watchlist';

type CreateForm = {
  name: string;
  symbol: string;
  supply: string;
  metadataURI: string;
};

export default function CreatePage() {
  const router = useRouter();
  const { isConnected, address, chainId } = useAccount();
  const { add: addToWatchlist } = useWatchlist();
  const { writeContractAsync, isPending } = useWriteContract();
  const { canSubmitRitualTx, balancePendingOnRitual, balanceUnavailableOnRitual, onRitual } = useRitualGas();

  const [form, setForm] = useState<CreateForm>({
    name: '',
    symbol: '',
    supply: '1000000',
    metadataURI: '',
  });

  const [txHash, setTxHash] = useState<Hash | undefined>();
  const [createdToken, setCreatedToken] = useState<Address | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [redirectSecs, setRedirectSecs] = useState<number | null>(null);

  const { status: txStatus, receipt } = useConfirmedTx(txHash);
  const celebratedDeploy = useRef<Hash | undefined>(undefined);

  useEffect(() => {
    if (txStatus !== 'confirmed' || !txHash) return;
    if (celebratedDeploy.current === txHash) return;
    celebratedDeploy.current = txHash;
    void playRitualConfetti();
  }, [txStatus, txHash]);

  useEffect(() => {
    if (!createdToken || txStatus !== 'confirmed') {
      setRedirectSecs(null);
      return;
    }
    setRedirectSecs(3);
    let remaining = 3;
    const id = setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        clearInterval(id);
        setRedirectSecs(null);
        router.push(`/token/${createdToken}`);
        return;
      }
      setRedirectSecs(remaining);
    }, 1000);
    return () => clearInterval(id);
  }, [createdToken, txStatus, router]);

  const debouncedName = useDebouncedValue(form.name.trim(), 400);
  const debouncedSymbol = useDebouncedValue(form.symbol.trim(), 400);
  const debouncedSupply = useDebouncedValue(form.supply, 400);
  const debouncedMetadata = useDebouncedValue(form.metadataURI.trim(), 400);

  const debouncedSupplyOk = /^\d+$/.test(debouncedSupply) && BigInt(debouncedSupply) > 0n;

  // Estimate even before name/symbol are filled — factory rejects empty strings, so use placeholders (like Ritual deploy sample).
  const nameForGas = debouncedName || 'Token';
  const symbolForGas = debouncedSymbol || 'TKN';

  const gasEstEnabled = Boolean(
    contractsConfig.memeFactory &&
      isConnected &&
      chainId === ritualChain.id &&
      address &&
      debouncedSupplyOk &&
      !isPending,
  );

  const createGasEst = useContractGasEstimate({
    contractAddress: contractsConfig.memeFactory ?? undefined,
    abi: MemeFactoryAbi,
    functionName: 'createMemeToken',
    args: [nameForGas, symbolForGas, BigInt(debouncedSupply), debouncedMetadata],
    enabled: gasEstEnabled,
  });

  const canSubmit = useMemo(() => {
    const supplyOk = /^\d+$/.test(form.supply) && BigInt(form.supply) > 0n;
    return Boolean(
      contractsConfig.memeFactory &&
        form.name.trim() &&
        form.symbol.trim() &&
        supplyOk &&
        isConnected &&
        !isPending &&
        canSubmitRitualTx,
    );
  }, [form, isConnected, isPending, canSubmitRitualTx]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setCreatedToken(undefined);

    try {
      const supply = BigInt(form.supply);
      const hash = await writeContractAsync({
        address: contractsConfig.memeFactory!,
        abi: MemeFactoryAbi,
        functionName: 'createMemeToken',
        args: [form.name.trim(), form.symbol.trim(), supply, form.metadataURI.trim()],
      });
      setTxHash(hash);
    } catch (err) {
      if (isUserRejectedTx(err)) {
        setError('Transaction cancelled in wallet.');
      } else {
        console.error(err);
        setError('Transaction failed. Please try again.');
      }
    }
  }

  // After confirmation, attempt to extract token address from MemeTokenCreated log.
  async function extractCreatedToken() {
    if (!txHash) return;
    const publicClient = getRitualPublicClient();
    const r = await publicClient.getTransactionReceipt({ hash: txHash });
    for (const log of r.logs) {
      try {
        const decoded = decodeEventLog({
          abi: MemeFactoryAbi,
          data: log.data,
          topics: log.topics,
        });
        if (decoded.eventName === 'MemeTokenCreated') {
          const args = decoded.args as unknown as { token?: Address };
          const token = args.token;
          if (token) setCreatedToken(token);
        }
      } catch {
        // ignore unrelated logs
      }
    }
  }

  // Trigger extraction once confirmed.
  if (txStatus === 'confirmed' && !createdToken) {
    // fire and forget; React strict mode may call twice but idempotent
    void extractCreatedToken();
  }

  return (
    <AppShell>
      <ChainGuard>
        <div className="space-y-6">
          <div>
            <div className="text-xs uppercase tracking-wider text-gray-500">Create</div>
            <h1 className="mt-1 text-2xl font-semibold text-gray-100">Forge an arena token</h1>
            <p className="mt-2 text-sm text-gray-400 max-w-2xl">
              Deploys a real ERC20 on Ritual testnet via the factory. Success is only shown after the transaction is
              confirmed.
            </p>
          </div>

          <SetupWarning />

          <Card>
            <form onSubmit={onSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="space-y-2">
                <div className="text-xs uppercase tracking-wider text-gray-500">Arena token name</div>
                <input
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  className="w-full bg-[color:var(--ritual-surface)] border border-gray-700 rounded-lg px-4 py-3 text-sm text-gray-200"
                  placeholder="Ritual Goblin"
                />
              </label>

              <label className="space-y-2">
                <div className="text-xs uppercase tracking-wider text-gray-500">Symbol</div>
                <input
                  value={form.symbol}
                  onChange={(e) => setForm((f) => ({ ...f, symbol: e.target.value.toUpperCase() }))}
                  className="w-full bg-[color:var(--ritual-surface)] border border-gray-700 rounded-lg px-4 py-3 text-sm text-gray-200"
                  placeholder="GOB"
                />
              </label>

              <label className="space-y-2">
                <div className="text-xs uppercase tracking-wider text-gray-500">Supply (whole units)</div>
                <input
                  value={form.supply}
                  onChange={(e) => setForm((f) => ({ ...f, supply: e.target.value }))}
                  className="w-full bg-[color:var(--ritual-surface)] border border-gray-700 rounded-lg px-4 py-3 text-sm text-gray-200 font-mono"
                  placeholder="1000000"
                />
              </label>

              <label className="space-y-2">
                <div className="text-xs uppercase tracking-wider text-gray-500">Metadata URI / Image URL / Lore</div>
                <input
                  value={form.metadataURI}
                  onChange={(e) => setForm((f) => ({ ...f, metadataURI: e.target.value }))}
                  className="w-full bg-[color:var(--ritual-surface)] border border-gray-700 rounded-lg px-4 py-3 text-sm text-gray-200 font-mono"
                  placeholder="ipfs://... or https://... or onchain lore pointer"
                />
              </label>

              {gasEstEnabled ? (
                <div className="md:col-span-2">
                  <GasEstimateCard
                    rows={[{ estimate: createGasEst }]}
                    footnote={[
                      !debouncedName || !debouncedSymbol
                        ? 'Baseline uses placeholder name/symbol until both fields are non-empty.'
                        : null,
                      debouncedName !== form.name.trim() ||
                      debouncedSymbol !== form.symbol.trim() ||
                      debouncedSupply !== form.supply ||
                      debouncedMetadata !== form.metadataURI.trim()
                        ? 'Estimate tightens after you pause typing.'
                        : null,
                    ]
                      .filter(Boolean)
                      .join(' ')}
                  />
                </div>
              ) : null}

              <div className="md:col-span-2 flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between pt-2">
                <div className="text-sm text-gray-400">
                  {txHash ? (
                    <div className="space-y-1">
                      <div>
                        Tx: <TxExternalLink hash={txHash} />
                      </div>
                      <div className="text-xs text-gray-500">
                        Status:{' '}
                        <span className="text-gray-300">
                          {txStatus === 'confirming' ? 'Confirming…' : txStatus === 'confirmed' ? 'Confirmed' : txStatus}
                        </span>
                      </div>
                      {createdToken ? (
                        <div>
                          Arena token: <AddressExternalLink address={createdToken} />
                        </div>
                      ) : null}
                    </div>
                  ) : (
                    hasContractsConfigured()
                      ? 'Submit a real Ritual testnet transaction.'
                      : 'Arena is not connected yet — try again later.'
                  )}
                </div>

                <Button type="submit" disabled={!canSubmit}>
                  {isPending ? 'Submitting…' : 'Forge arena token'}
                </Button>
              </div>

              {isConnected && chainId !== ritualChain.id ? (
                <p className="md:col-span-2 text-sm text-amber-200/90">
                  <strong className="text-slate-200">Wrong network.</strong> Switch to Ritual testnet from the top bar.
                </p>
              ) : null}
              {isConnected && onRitual && balancePendingOnRitual ? (
                <p className="md:col-span-2 text-sm text-gray-500">Checking RITUAL balance…</p>
              ) : null}
              {isConnected && onRitual && balanceUnavailableOnRitual ? (
                <p className="md:col-span-2 text-sm text-amber-200/90">
                  <strong className="text-slate-200">Balance unavailable.</strong> RPC couldn&apos;t read your RITUAL
                  balance right now.
                </p>
              ) : null}
              {isConnected && onRitual && !balancePendingOnRitual && !balanceUnavailableOnRitual && !canSubmitRitualTx ? (
                <p className="md:col-span-2 text-sm text-amber-100/95">
                  <strong className="text-slate-200">Insufficient RITUAL for gas.</strong> Fund the wallet on chain{' '}
                  {ritualChain.id} to deploy.
                </p>
              ) : null}

              {txHash && txStatus === 'confirmed' ? (
                <div className="md:col-span-2 space-y-2">
                  <TxStatusBanner
                    variant="success"
                    title="Arena token forged"
                    detail={
                      createdToken
                        ? 'Your arena token contract is live.'
                        : 'Confirmed on-chain. Parsing the new arena token address…'
                    }
                    hash={txHash}
                  />
                  {createdToken ? (
                    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                      <p className="text-sm text-gray-400">
                        <InlineLink href={`/token/${createdToken}`}>Open arena token page now</InlineLink>
                        {redirectSecs !== null ? (
                          <span className="text-gray-600"> · auto-redirect in {redirectSecs}s</span>
                        ) : null}
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() => {
                            const r = addToWatchlist(createdToken);
                            if (!r.ok) return;
                          }}
                        >
                          Add to Watchlist
                        </Button>
                        <InlineLink href="/watchlist">Open Watchlist →</InlineLink>
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : null}

              {error ? <div className="md:col-span-2 text-sm text-red-300">{error}</div> : null}
              {receipt && txStatus === 'confirmed' ? (
                <div className="md:col-span-2 text-sm text-[color:var(--ritual-green)]">
                  Confirmed in block {receipt.blockNumber.toString()}.
                </div>
              ) : null}
            </form>
          </Card>
        </div>
      </ChainGuard>
    </AppShell>
  );
}

