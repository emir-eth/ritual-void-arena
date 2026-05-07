'use client';

export function isUserRejectedTx(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  if (msg.includes('user rejected') || msg.includes('rejected the request') || msg.includes('denied') || msg.includes('declined')) {
    return true;
  }

  // Common EIP-1193 / MetaMask code for user rejection.
  const code = extractErrorCode(err);
  return code === 4001;
}

function extractErrorCode(err: unknown, depth = 0): number | undefined {
  if (!err || depth > 4) return undefined;
  if (typeof err === 'object') {
    const anyErr = err as { code?: unknown; cause?: unknown; data?: unknown; error?: unknown };
    if (typeof anyErr.code === 'number') return anyErr.code;
    if (typeof anyErr.code === 'string' && /^\d+$/.test(anyErr.code)) return Number(anyErr.code);
    return (
      extractErrorCode(anyErr.cause, depth + 1) ??
      extractErrorCode(anyErr.data, depth + 1) ??
      extractErrorCode(anyErr.error, depth + 1)
    );
  }
  return undefined;
}

