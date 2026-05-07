'use client';

import { useQuery } from '@tanstack/react-query';
import { useAccount } from 'wagmi';
import { ritualChain } from '@/lib/chain';
import { getRitualPublicClient } from '@/lib/ritualPublicClient';

/**
 * Native RITUAL balance via direct RPC (viem).
 * wagmi useBalance occasionally fails against some Ritual RPC endpoints — this path matches our other reads.
 */
export function useRitualNativeWei() {
  const { address, isConnected, chainId } = useAccount();
  const onRitual = chainId === ritualChain.id;

  return useQuery({
    queryKey: ['ritualNativeWei', ritualChain.id, address],
    enabled: Boolean(address && isConnected && onRitual),
    staleTime: 12_000,
    refetchOnWindowFocus: true,
    retry: 2,
    queryFn: async () => {
      const pc = getRitualPublicClient();
      return pc.getBalance({ address: address! });
    },
  });
}
