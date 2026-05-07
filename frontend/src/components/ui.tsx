/* Ported from ritual-app for identical look/feel */
'use client';

import Link from 'next/link';
import type { Address, Hash } from 'viem';
import { explorerAddressUrl, explorerTxUrl } from '@/lib/explorer';
import { type ButtonHTMLAttributes, forwardRef } from 'react';

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
};

export const Button = forwardRef<HTMLButtonElement, BtnProps>(function Button(
  { className = '', variant = 'primary', disabled, ...props },
  ref,
) {
  const base =
    'inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition-all duration-200 ' +
    'focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--ritual-accent-2)]/30 focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--ritual-void)] ' +
    'disabled:cursor-not-allowed disabled:opacity-45';

  const styles: Record<NonNullable<BtnProps['variant']>, string> = {
    primary:
      'relative overflow-hidden bg-white/[0.06] text-white border border-white/[0.14] ' +
      'shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08),0_18px_60px_-36px_rgba(124,58,237,0.55)] ' +
      'hover:bg-white/[0.08] hover:border-white/[0.18] active:scale-[0.99]',
    secondary:
      'border border-white/[0.12] bg-black/20 text-slate-100 backdrop-blur-md ' +
      'hover:border-white/[0.18] hover:bg-white/[0.05] hover:shadow-[0_0_0_1px_rgba(255,255,255,0.04),0_18px_44px_-30px_rgba(0,0,0,0.8)]',
    ghost:
      'text-slate-300 hover:bg-white/[0.04] hover:text-white hover:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.10)]',
    danger: 'border border-red-900/60 bg-red-950/40 text-red-200 hover:bg-red-950/60',
  };

  return (
    <button
      ref={ref}
      type={props.type ?? 'button'}
      disabled={disabled}
      className={`${base} ${styles[variant]} ${className}`}
      {...props}
    />
  );
});

export function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`arena-card arena-card-hover p-6 ${className}`}>{children}</div>;
}

export function AddressExternalLink({ address, label }: { address: Address; label?: string }) {
  return (
    <a
      href={explorerAddressUrl(address)}
      target="_blank"
      rel="noreferrer"
      className="font-mono text-xs text-slate-400 hover:text-white"
      title={address}
    >
      {label ?? `${address.slice(0, 6)}…${address.slice(-4)}`}
    </a>
  );
}

export function TxExternalLink({ hash, label }: { hash: Hash; label?: string }) {
  return (
    <a
      href={explorerTxUrl(hash)}
      target="_blank"
      rel="noreferrer"
      className="font-mono text-xs text-slate-400 hover:text-white"
      title={hash}
    >
      {label ?? `${hash.slice(0, 10)}…${hash.slice(-6)}`}
    </a>
  );
}

export function InlineLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="text-slate-100 hover:text-white underline underline-offset-4 decoration-white/20">
      {children}
    </Link>
  );
}

