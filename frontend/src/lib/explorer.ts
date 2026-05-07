import type { Address, Hash } from "viem";

const EXPLORER_BASE = "https://explorer.ritualfoundation.org";

export function explorerTxUrl(txHash: Hash): string {
  return `${EXPLORER_BASE}/tx/${txHash}`;
}

export function explorerAddressUrl(address: Address): string {
  return `${EXPLORER_BASE}/address/${address}`;
}

