"use client";

import Link from "next/link";
import { formatEther } from "viem";
import { useAccount, useConnect, useDisconnect, useSwitchChain } from "wagmi";
import { ritualChain } from "@/lib/chain";
import { Button } from "@/components/ui";
import { RitualAnimatedLogo } from "@/components/shell/RitualAnimatedLogo";
import { useRitualNativeWei } from "@/hooks/use-ritual-native-wei";

function trimEthDisplay(ethDecimalString: string): string {
  const x = Number(ethDecimalString);
  if (!Number.isFinite(x) || x < 0) return ethDecimalString;
  if (x === 0) return "0";
  if (x < 1e-8) return "<0.00000001";
  if (x < 0.0001) return x.toFixed(8).replace(/\.?0+$/, "") || "0";
  return x.toFixed(4).replace(/\.?0+$/, "") || "0";
}

type TopBarProps = {
  gateConnectWallet: (proceed: () => void) => void;
};

export function TopBar({ gateConnectWallet }: TopBarProps) {
  const { address, isConnected, chainId } = useAccount();
  const { connect, connectors, isPending: connectPending } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChainAsync, isPending: switchPending } = useSwitchChain();
  const ritualWeiQ = useRitualNativeWei();

  const onRitual = chainId === ritualChain.id;
  const primary = connectors.find((c) => c.id === "injected") ?? connectors[0];

  return (
    <header className="sticky top-0 z-30 flex min-h-[4.75rem] shrink-0 items-center gap-3 border-b border-white/[0.06] bg-[#05050a]/85 px-3 py-2 backdrop-blur-xl supports-[backdrop-filter]:bg-[#05050a]/70 md:gap-4 md:px-5 md:py-2.5">
      <div className="min-w-0 flex-1">
        <Link
          href="/"
          className="group flex shrink-0 items-center gap-3.5 transition-[filter] duration-200 md:gap-4"
        >
          <div className="shrink-0">
            <RitualAnimatedLogo context="header" />
          </div>

          <div className="min-w-0">
            <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="ritual-mark-mono font-mono text-2xl font-semibold uppercase tracking-[0.22em] md:text-3xl">
                RITUAL
              </span>
              <span className="ritual-mark-mono font-mono text-2xl font-semibold tracking-tight md:text-3xl">
                Void Arena
              </span>
            </div>

            <div className="mt-1 hidden flex-wrap items-center gap-x-3 gap-y-1 md:flex">
              <span className="truncate font-mono text-[12px] uppercase leading-snug tracking-[0.16em] text-slate-500">
                Summon. Compete. Ascend.
              </span>
              <span className="text-slate-700" aria-hidden="true">
                ·
              </span>
              <span className="truncate font-mono text-[12px] uppercase leading-snug tracking-[0.16em] text-slate-500">
                Ritual testnet · chain {ritualChain.id}
              </span>
            </div>
          </div>
        </Link>
      </div>

      <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-2 md:flex-nowrap md:gap-3">
        {!isConnected ? (
          <Button
            variant="primary"
            className="!px-4 !py-2.5 text-sm"
            disabled={!primary || connectPending}
            onClick={() => {
              if (!primary || connectPending) return;
              gateConnectWallet(() => connect({ connector: primary, chainId: ritualChain.id }));
            }}
          >
            {connectPending ? "…" : "Connect Wallet"}
          </Button>
        ) : (
          <div className="flex w-full max-w-full flex-col gap-2 rounded-2xl border border-white/[0.1] bg-gradient-to-r from-white/[0.06] via-white/[0.02] to-transparent px-2.5 py-2 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] sm:w-auto sm:flex-initial sm:flex-row sm:flex-wrap sm:items-center sm:gap-3 sm:px-3 sm:py-2.5">
            {address && (
              <div className="flex w-full min-w-0 flex-wrap items-center gap-y-2 sm:w-auto sm:flex-nowrap sm:gap-x-0">
                {!onRitual ? (
                  <div className="flex min-w-0 flex-wrap items-center gap-2 sm:gap-x-3">
                    <span
                      className="shrink-0 truncate rounded-lg border px-2.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-wide border-amber-600/35 bg-amber-950/40 text-amber-100/95 sm:text-[12px]"
                      title="Wrong network"
                    >
                      Off-net
                    </span>
                    <span className="font-mono text-[12px] font-medium text-slate-200 md:text-[13px]">
                      Switch to see balance
                    </span>
                  </div>
                ) : (
                  <div className="flex h-7 shrink-0 items-center gap-1.5">
                    <span
                      className="flex items-center font-mono text-[12px] tabular-nums font-semibold leading-none text-slate-50 md:text-[13px]"
                      title="Native balance on Ritual (RPC)"
                    >
                      {ritualWeiQ.isPending || ritualWeiQ.isFetching ? (
                        <span className="font-medium leading-none text-slate-200">…</span>
                      ) : ritualWeiQ.isError ? (
                        <span className="font-medium leading-none text-amber-200/90">?</span>
                      ) : ritualWeiQ.data !== undefined ? (
                        trimEthDisplay(formatEther(ritualWeiQ.data))
                      ) : (
                        <span className="font-medium leading-none text-slate-200">—</span>
                      )}
                    </span>
                    <span
                      className="flex h-7 shrink-0 items-center rounded-lg border border-emerald-600/35 bg-emerald-950/40 px-2 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-emerald-100/95 sm:text-[12px]"
                      title="Native currency: RITUAL"
                    >
                      RITUAL
                    </span>
                  </div>
                )}
                <span
                  className="flex h-7 max-w-full items-center truncate border-l border-white/[0.08] pl-3 font-mono text-[12px] text-slate-400 ml-2.5 sm:ml-3 sm:max-w-[11rem] md:max-w-[14rem] md:text-[13px]"
                  title={address}
                >
                  {address.slice(0, 6)}…{address.slice(-4)}
                </span>
              </div>
            )}

            <div className="flex w-full shrink-0 items-center gap-2 border-t border-white/[0.08] pt-2 sm:ml-0 sm:w-auto sm:border-l sm:border-t-0 sm:pl-3 sm:pt-0">
              {!onRitual && (
                <Button
                  variant="secondary"
                  className="!px-3 !py-2 text-sm"
                  disabled={switchPending}
                  onClick={async () => {
                    await switchChainAsync({ chainId: ritualChain.id });
                  }}
                >
                  {switchPending ? "…" : "Switch"}
                </Button>
              )}
              <Button
                variant="ghost"
                className="!px-3 !py-2 text-sm text-slate-300 hover:border-white/10 hover:bg-white/[0.06] hover:text-white"
                onClick={() => disconnect()}
              >
                Disconnect
              </Button>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}

