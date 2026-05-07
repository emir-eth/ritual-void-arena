'use client';

import { useQuery } from '@tanstack/react-query';
import type { Address } from 'viem';
import { isAddress } from 'viem';
import { MemeTokenAbi } from '@/contracts/abi';
import { getRitualPublicClient } from '@/lib/ritualPublicClient';

export function useMemeTokenCreator(token: Address | undefined) {
  const ok = Boolean(token && isAddress(token));

  return useQuery({
    queryKey: ['memeTokenCreator', token],
    enabled: ok,
    staleTime: 60_000,
    retry: 1,
    queryFn: async () => {
      const pc = getRitualPublicClient();
      const code = await pc.getBytecode({ address: token! });
      if (!code || code === '0x') {
        throw new Error('No contract at this address.');
      }
      return pc.readContract({
        address: token!,
        abi: MemeTokenAbi,
        functionName: 'creator',
      }) as Promise<Address>;
    },
  });
}
