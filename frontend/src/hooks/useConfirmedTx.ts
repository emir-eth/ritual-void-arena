'use client';

import { useEffect, useMemo } from 'react';
import type { Hash } from 'viem';
import { useWaitForTransactionReceipt } from 'wagmi';

export function useConfirmedTx(hash?: Hash) {
  const receipt = useWaitForTransactionReceipt({
    hash,
    query: { enabled: Boolean(hash) },
  });

  const status = useMemo(() => {
    if (!hash) return 'idle' as const;
    if (receipt.isLoading) return 'confirming' as const;
    if (receipt.isError) return 'error' as const;
    if (receipt.data) return 'confirmed' as const;
    return 'confirming' as const;
  }, [hash, receipt.isLoading, receipt.isError, receipt.data]);

  // When hash changes, wagmi handles refetch internally; we only expose state.
  useEffect(() => {}, [hash]);

  return { status, receipt: receipt.data, error: receipt.error, isLoading: receipt.isLoading };
}

