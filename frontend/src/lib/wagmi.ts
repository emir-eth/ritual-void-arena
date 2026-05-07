import { createConfig, http } from "wagmi";
// Import from @wagmi/core — `wagmi/connectors` re-exports the whole @wagmi/connectors
// barrel (WalletConnect, Gemini, …) which pulls `pino` → optional `pino-pretty` and breaks Next/webpack.
import { injected } from "@wagmi/core";
import { ritualChain } from "@/lib/chain";

export const wagmiConfig = createConfig({
  chains: [ritualChain],
  connectors: [injected({ shimDisconnect: true })],
  transports: {
    [ritualChain.id]: http(process.env.NEXT_PUBLIC_RITUAL_RPC_URL ?? "https://rpc.ritualfoundation.org"),
  },
  ssr: true,
});

