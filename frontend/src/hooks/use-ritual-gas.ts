'use client';

import { useAccount } from 'wagmi';
import { ritualChain } from '@/lib/chain';
import { useRitualNativeWei } from '@/hooks/use-ritual-native-wei';

/** Native RITUAL balance + submit gating via direct RPC reads (matches `getRitualPublicClient`). */
export function useRitualGas() {
  const { isConnected, chainId } = useAccount();
  const onRitual = chainId === ritualChain.id;

  const { data: wei, isFetched, isFetching, isError, error } = useRitualNativeWei();

  const hasRitualGas = Boolean(isConnected && onRitual && isFetched && !isError && wei !== undefined && wei > 0n);

  const balancePendingOnRitual = Boolean(isConnected && onRitual && (!isFetched || isFetching));

  const balanceUnavailableOnRitual = Boolean(
    isConnected && onRitual && isFetched && (isError || wei === undefined),
  );

  const canSubmitRitualTx = Boolean(
    isConnected && onRitual && isFetched && !isError && wei !== undefined && wei > 0n,
  );

  return {
    onRitual,
    hasRitualGas,
    canSubmitRitualTx,
    balancePendingOnRitual,
    balanceUnavailableOnRitual,
    balanceError: error,
    ritualBalanceWei: wei,
  };
}
