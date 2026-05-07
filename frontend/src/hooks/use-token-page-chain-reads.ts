'use client';

import { useQuery } from '@tanstack/react-query';
import type { Address } from 'viem';
import { isAddress } from 'viem';
import { MemeTokenAbi, ArenaEngagementAbi } from '@/contracts/abi';
import { contractsConfig } from '@/lib/contracts';
import { ritualChain } from '@/lib/chain';
import { getRitualPublicClient } from '@/lib/ritualPublicClient';

export type TokenPageChainReads = {
  name: string;
  symbol: string;
  totalSupply: bigint;
  metadataURI: string;
  score: bigint | null;
  gmCount: bigint | null;
  engageCount: bigint | null;
  boostCount: bigint | null;
  nextAvail: readonly [bigint, bigint, bigint] | null;
};

/**
 * Direct viem reads via Ritual public client (avoids flaky wagmi multicall / chain binding for this page).
 */
export function useTokenPageChainReads(token: Address | undefined, user: Address | undefined) {
  const arena = contractsConfig.arenaEngagement;

  return useQuery({
    queryKey: ['tokenPageChainReads', ritualChain.id, token, user, arena],
    enabled: Boolean(token && isAddress(token)),
    staleTime: 10_000,
    queryFn: async (): Promise<TokenPageChainReads> => {
      const pc = getRitualPublicClient();
      const t = token!;

      const [name, symbol, totalSupply, metadataURI] = await Promise.all([
        pc.readContract({ address: t, abi: MemeTokenAbi, functionName: 'name' }),
        pc.readContract({ address: t, abi: MemeTokenAbi, functionName: 'symbol' }),
        pc.readContract({ address: t, abi: MemeTokenAbi, functionName: 'totalSupply' }),
        pc.readContract({ address: t, abi: MemeTokenAbi, functionName: 'metadataURI' }),
      ]);

      let score: bigint | null = null;
      let gmCount: bigint | null = null;
      let engageCount: bigint | null = null;
      let boostCount: bigint | null = null;
      let nextAvail: readonly [bigint, bigint, bigint] | null = null;

      if (arena) {
        const scores = await Promise.all([
          pc.readContract({ address: arena, abi: ArenaEngagementAbi, functionName: 'tokenScore', args: [t] }),
          pc.readContract({ address: arena, abi: ArenaEngagementAbi, functionName: 'tokenGMCount', args: [t] }),
          pc.readContract({ address: arena, abi: ArenaEngagementAbi, functionName: 'tokenEngageCount', args: [t] }),
          pc.readContract({ address: arena, abi: ArenaEngagementAbi, functionName: 'tokenBoostCount', args: [t] }),
        ]);
        score = scores[0] as bigint;
        gmCount = scores[1] as bigint;
        engageCount = scores[2] as bigint;
        boostCount = scores[3] as bigint;

        if (user && isAddress(user)) {
          nextAvail = (await pc.readContract({
            address: arena,
            abi: ArenaEngagementAbi,
            functionName: 'nextAvailableBlocks',
            args: [user, t],
          })) as readonly [bigint, bigint, bigint];
        }
      }

      return {
        name: name as string,
        symbol: symbol as string,
        totalSupply: totalSupply as bigint,
        metadataURI: metadataURI as string,
        score,
        gmCount,
        engageCount,
        boostCount,
        nextAvail,
      };
    },
  });
}
