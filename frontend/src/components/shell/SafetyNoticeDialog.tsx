"use client";

import { useEffect, useId, useRef } from "react";
import { Button } from "@/components/ui";

type Props = {
  open: boolean;
  onDismiss: () => void;
};

export function SafetyNoticeDialog({ open, onDismiss }: Props) {
  const titleId = useId();
  const descId = useId();
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const t = window.setTimeout(() => closeBtnRef.current?.focus(), 80);
    return () => {
      window.clearTimeout(t);
      document.body.style.overflow = prev;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onDismiss();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onDismiss]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 sm:p-6" role="presentation">
      <button
        type="button"
        aria-label="Dismiss overlay"
        className="absolute inset-0 bg-[#030308]/85 backdrop-blur-[6px]"
        onClick={onDismiss}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        className="relative z-10 w-full max-w-lg overflow-hidden rounded-2xl border border-violet-500/25 bg-gradient-to-b from-[#101018] via-[#0a0a12] to-[#06060c] shadow-[0_0_60px_-12px_rgba(124,58,237,0.45),inset_0_1px_0_rgba(255,255,255,0.04)]"
      >
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-400/50 to-transparent"
          aria-hidden
        />
        <div className="relative px-5 py-6 sm:px-7 sm:py-8">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-violet-300/85">Safety</p>
          <h2 id={titleId} className="mt-2 text-2xl font-semibold tracking-tight text-slate-50 sm:text-[1.65rem]">
            Before you connect
          </h2>
          <div id={descId} className="mt-5 space-y-4 text-[14px] leading-relaxed text-slate-400 sm:text-[15px]">
            <p>
              This app runs against the <strong className="font-medium text-slate-300">Ritual testnet</strong>. Treat it
              as experimental software — bugs and changing behaviour are expected.
            </p>
            <p>
              <strong className="font-medium text-slate-200">Use a fresh test wallet only.</strong> Don’t connect the
              wallet you use for anything important.
            </p>
            <div className="rounded-xl border border-emerald-500/20 bg-emerald-950/15 px-4 py-3">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-emerald-300/90">
                Recommended
              </p>
              <p className="mt-2 text-[13px] leading-relaxed text-slate-300">
                Use <strong className="text-slate-100">MetaMask</strong> for the most reliable experience.
              </p>
            </div>
          </div>
          <div className="mt-8 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button ref={closeBtnRef} type="button" className="w-full sm:w-auto sm:min-w-[11rem]" onClick={onDismiss}>
              I understand
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

