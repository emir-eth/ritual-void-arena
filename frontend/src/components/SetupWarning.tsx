'use client';

import { Card, InlineLink } from '@/components/ui';
import { isConfigured } from '@/lib/setup';

export function SetupWarning() {
  const ok = isConfigured();
  if (ok) return null;

  return (
    <Card className="border-yellow-500/30">
      <div className="text-xs uppercase tracking-wider text-gray-500">Unavailable</div>
      <div className="mt-1 text-lg text-gray-200 font-semibold">Arena is not connected</div>
      <p className="mt-2 text-sm text-gray-400 leading-relaxed">
        This deployment is missing chain configuration, so minting and arena reads cannot run. Please try again later.
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <InlineLink href="/">Home</InlineLink>
      </div>
    </Card>
  );
}

