import { createPublicClient, http, type PublicClient } from "viem";
import { ritualChain } from "@/lib/chain";

let client: PublicClient | null = null;

export function getRitualPublicClient(): PublicClient {
  if (client) return client;
  client = createPublicClient({
    chain: ritualChain,
    transport: http(process.env.NEXT_PUBLIC_RITUAL_RPC_URL ?? "https://rpc.ritualfoundation.org"),
  });
  return client;
}

