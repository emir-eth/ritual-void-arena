'use client';

import { ritualChain } from '@/lib/chain';
import { useAccount, useSwitchChain } from 'wagmi';

export function ChainGuard({ children }: { children: React.ReactNode }) {
  const { chain, isConnected } = useAccount();
  const { switchChain, isPending } = useSwitchChain();

  if (isConnected && chain?.id !== ritualChain.id) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center px-6">
        <div className="w-full max-w-md border border-gray-800 bg-[color:var(--ritual-elevated)] rounded-xl shadow-[0_4px_40px_-12px_rgba(0,0,0,0.5)] p-6">
          <div className="text-sm text-gray-400">Wrong network</div>
          <div className="mt-1 text-lg text-gray-200 font-semibold">Switch to Ritual Testnet</div>
          <button
            onClick={() => switchChain({ chainId: ritualChain.id })}
            disabled={isPending}
            className="mt-4 w-full border border-[color:var(--ritual-gold)] text-[color:var(--ritual-gold)] hover:bg-yellow-400/10 px-4 py-2.5 rounded-lg font-semibold
                       focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400/50 focus-visible:ring-offset-2 focus-visible:ring-offset-black disabled:opacity-60"
          >
            {isPending ? 'Switching…' : 'Switch network'}
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

