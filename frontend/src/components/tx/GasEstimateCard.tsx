'use client';

import { formatEther } from 'viem';
import type { ContractGasEstimateData } from '@/hooks/use-contract-gas-estimate';
import { ritualChain } from '@/lib/chain';

function formatGasUnits(gas: bigint): string {
  const n = Number(gas);
  if (!Number.isFinite(n)) return gas.toString();
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 10_000) return `${Math.round(n / 1000)}k`;
  return n.toLocaleString();
}

function trimFeeDisplay(ethDecimalString: string): string {
  const x = Number(ethDecimalString);
  if (!Number.isFinite(x) || x < 0) return ethDecimalString;
  if (x === 0) return '0';
  if (x < 1e-8) return '<0.00000001';
  if (x < 0.0001) return x.toFixed(8).replace(/\.?0+$/, '') || '0';
  return x.toPrecision(4).replace(/\.?0+$/, '') || '0';
}

export type GasEstimateQueryLike = {
  data: ContractGasEstimateData | undefined;
  isPending: boolean;
  isFetching: boolean;
  isError: boolean;
};

function GasZapIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M13 2L3 14h8l-1 8 10-12h-8l1-8z" />
    </svg>
  );
}

function GasEstimateRow({ label, estimate }: { label?: string; estimate: GasEstimateQueryLike }) {
  const { data, isPending, isFetching, isError } = estimate;
  const sym = ritualChain.nativeCurrency.symbol;
  const busy = isPending || isFetching;

  return (
    <div className="rounded-lg border border-white/[0.08] bg-black/35 px-3 py-2.5 sm:px-4 sm:py-3">
      {label ? (
        <p className="mb-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-400/85">{label}</p>
      ) : null}
      {busy ? (
        <div className="space-y-2">
          <div className="h-6 w-36 max-w-full animate-pulse rounded-md bg-emerald-500/10" />
          <div className="h-3 w-24 animate-pulse rounded bg-white/[0.06]" />
        </div>
      ) : isError || !data ? (
        <p className="text-[12px] leading-snug text-amber-200/95">
          Couldn&apos;t run a simulation (RPC or network). You can still submit; the wallet shows the real limit.
        </p>
      ) : (
        <div className="flex flex-wrap items-end gap-x-3 gap-y-1">
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl font-semibold tabular-nums tracking-tight text-emerald-100">
              ~{trimFeeDisplay(formatEther(data.feeWei))}
            </span>
            <span className="pb-0.5 font-mono text-[12px] font-medium text-emerald-400/90">{sym}</span>
          </div>
          <span className="pb-1 font-mono text-[11px] text-slate-500">≈ {formatGasUnits(data.gasLimit)} gas</span>
        </div>
      )}
    </div>
  );
}

export type GasEstimateCardRow = {
  label?: string;
  estimate: GasEstimateQueryLike;
};

type GasEstimateCardProps = {
  rows: GasEstimateCardRow[];
  /** Shown under the rows (e.g. debounce hint). */
  footnote?: string;
  /** Footer note; omit for default Void Arena copy, pass "" to hide. */
  bottomHint?: string;
  className?: string;
};

const DEFAULT_BOTTOM_HINT =
  'Deploy and arena actions use RITUAL for gas. Your wallet sets the final max fee.';

export function GasEstimateCard({ rows, footnote, bottomHint, className }: GasEstimateCardProps) {
  const hintText = bottomHint === undefined ? DEFAULT_BOTTOM_HINT : bottomHint;
  return (
    <div
      className={`relative overflow-hidden rounded-xl border border-emerald-500/30 bg-gradient-to-br from-emerald-950/40 via-[#070a0d] to-violet-950/25 p-4 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06),0_0_40px_-12px_rgba(52,211,153,0.22)] ${className ?? ''}`}
    >
      <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-emerald-500/10 blur-2xl" aria-hidden />
      <div className="relative flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-400/25 bg-emerald-500/15 text-emerald-300 shadow-[0_0_20px_-4px_rgba(52,211,153,0.35)]">
          <GasZapIcon className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-emerald-400/95">Gas estimate</p>
          <p className="mt-0.5 text-[11px] leading-snug text-slate-500">Dry-run on Ritual. Your wallet sets the final max fee.</p>
          <div className={`mt-3 grid gap-2 ${rows.length > 1 ? 'sm:grid-cols-2 sm:gap-3' : ''}`}>
            {rows.map((row, i) => (
              <GasEstimateRow key={row.label ?? `row-${i}`} label={row.label} estimate={row.estimate} />
            ))}
          </div>
          {footnote ? <p className="mt-2 text-[11px] leading-relaxed text-slate-500">{footnote}</p> : null}
          {hintText ? (
            <p className="mt-2 border-t border-white/[0.06] pt-2 text-[10px] leading-relaxed text-slate-600">{hintText}</p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
