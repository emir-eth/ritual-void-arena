'use client';

import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { useAccount } from 'wagmi';
import type { Abi, Address } from 'viem';
import { ritualChain } from '@/lib/chain';
import { getRitualPublicClient } from '@/lib/ritualPublicClient';

export type ContractGasEstimateData = {
  gasLimit: bigint;
  feeWei: bigint;
};

function stableArgsKey(args: readonly unknown[] | undefined): string {
  if (args === undefined) return '__none__';
  return JSON.stringify(args, (_, v) => (typeof v === 'bigint' ? v.toString() : v));
}

type Options = {
  chainId?: number;
  contractAddress?: Address;
  abi: Abi;
  functionName: string;
  args?: readonly unknown[];
  enabled?: boolean;
};

export function useContractGasEstimate({
  chainId = ritualChain.id,
  contractAddress,
  abi,
  functionName,
  args,
  enabled = true,
}: Options): UseQueryResult<ContractGasEstimateData, Error> {
  const { address: account } = useAccount();

  const canRun = Boolean(enabled && chainId === ritualChain.id && account && contractAddress);

  return useQuery({
    queryKey: ['contractGasEstimate', chainId, account, contractAddress, functionName, stableArgsKey(args)],
    enabled: canRun,
    staleTime: 15_000,
    refetchOnWindowFocus: false,
    retry: 1,
    queryFn: async (): Promise<ContractGasEstimateData> => {
      if (!account || !contractAddress) {
        throw new Error('Missing wallet or contract.');
      }
      const publicClient = getRitualPublicClient();
      const base = {
        address: contractAddress,
        abi,
        functionName,
        account,
        chain: ritualChain,
      } as const;

      const gasLimit = await publicClient.estimateContractGas(
        args === undefined ? { ...base } : { ...base, args },
      );

      let maxFeePerGas: bigint;
      try {
        const fees = await publicClient.estimateFeesPerGas({ chain: ritualChain });
        maxFeePerGas = fees.maxFeePerGas ?? (await publicClient.getGasPrice());
      } catch {
        maxFeePerGas = await publicClient.getGasPrice();
      }

      return { gasLimit, feeWei: gasLimit * maxFeePerGas };
    },
  });
}
