'use client';

import type { Hash } from 'viem';
import { TxExternalLink } from '@/components/ui';

function CheckIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden>
      <path
        d="M20 6L9 17l-5-5"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function XIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden>
      <path
        d="M18 6L6 18M6 6l12 12"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function TxStatusBanner({
  variant,
  title,
  detail,
  hash,
  className,
}: {
  variant: 'success' | 'warning' | 'error';
  title: string;
  detail?: string;
  hash?: Hash;
  className?: string;
}) {
  const styles =
    variant === 'success'
      ? {
          wrap:
            'border-emerald-500/30 bg-gradient-to-br from-emerald-950/40 via-[#070a0d] to-violet-950/25 text-emerald-50',
          icon: 'border-emerald-400/25 bg-emerald-500/15 text-emerald-300',
          Icon: CheckIcon,
        }
      : variant === 'warning'
        ? {
            wrap: 'border-amber-500/25 bg-amber-950/15 text-amber-50',
            icon: 'border-amber-400/25 bg-amber-500/10 text-amber-200',
            Icon: XIcon,
          }
        : {
            wrap: 'border-rose-500/25 bg-rose-950/20 text-rose-50',
            icon: 'border-rose-400/25 bg-rose-500/10 text-rose-200',
            Icon: XIcon,
          };

  const Icon = styles.Icon;

  return (
    <div
      className={[
        'relative overflow-hidden rounded-xl border p-4 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)]',
        'animate-ritual-pop',
        styles.wrap,
        className ?? '',
      ].join(' ')}
    >
      <div className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-white/[0.06] blur-2xl" aria-hidden />
      <div className="relative flex items-start gap-3">
        <div className={['flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border', styles.icon].join(' ')}>
          <Icon />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold">{title}</div>
          {detail ? <div className="mt-1 text-[12px] leading-relaxed text-white/70">{detail}</div> : null}
          {hash ? (
            <div className="mt-2 text-[12px] text-white/70">
              Tx: <TxExternalLink hash={hash} />
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

