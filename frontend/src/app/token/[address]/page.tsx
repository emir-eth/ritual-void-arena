import type { Metadata } from 'next';
import type { Address } from 'viem';
import { isAddress } from 'viem';
import { MemeTokenAbi } from '@/contracts/abi';
import { getRitualPublicClient } from '@/lib/ritualPublicClient';
import { getSiteUrl } from '@/lib/site-url';
import { TokenClient } from './token-client';

export async function generateMetadata({ params }: { params: Promise<{ address: string }> }): Promise<Metadata> {
  const { address } = await params;
  const site = getSiteUrl();
  const path = `/token/${address}`;

  if (!isAddress(address)) {
    return {
      title: 'Arena token',
      description: 'Arena token page — Ritual Void Arena.',
    };
  }

  try {
    const client = getRitualPublicClient();
    const [nameRaw, symbolRaw] = await Promise.all([
      client.readContract({
        address,
        abi: MemeTokenAbi,
        functionName: 'name',
      }) as Promise<string>,
      client.readContract({
        address,
        abi: MemeTokenAbi,
        functionName: 'symbol',
      }) as Promise<string>,
    ]);
    const name = nameRaw?.trim() || 'Arena token';
    const symbol = symbolRaw?.trim() || '???';
    const title = `${name} (${symbol}) · Ritual Void Arena`;
    const description = `${name} — onchain arena on Ritual testnet. Summon. Compete. Ascend.`;

    return {
      title,
      description,
      openGraph: {
        title,
        description,
        url: `${site}${path}`,
        siteName: 'Ritual Void Arena',
        type: 'website',
        locale: 'en',
      },
      alternates: { canonical: `${site}${path}` },
    };
  } catch {
    const title = 'Arena token · Ritual Void Arena';
    const description = 'Arena token — Summon. Compete. Ascend. (Ritual testnet)';
    return {
      title,
      description,
      openGraph: {
        title,
        description,
        url: `${site}${path}`,
        siteName: 'Ritual Void Arena',
        type: 'website',
      },
    };
  }
}

export default async function TokenPage({ params }: { params: Promise<{ address: string }> }) {
  const { address } = await params;
  return <TokenClient address={address as Address} />;
}
