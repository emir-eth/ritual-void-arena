# frontend/

Next.js 16 App Router UI for Ritual Meme Arena.

## Install

```bash
npm install
```

## Configure env

Copy `./.env.example` to `./.env.local` and set:

- `NEXT_PUBLIC_RITUAL_RPC_URL` (default is fine)
- `NEXT_PUBLIC_MEME_FACTORY_ADDRESS`
- `NEXT_PUBLIC_ARENA_ENGAGEMENT_ADDRESS`

Those addresses are exported by the contracts workspace into `src/contracts/addresses.env` after deployment.

## Run

```bash
npm run dev
```

## v1 constraints

- **Onchain-only**: reads + event logs, no backend/indexer
- **No trading**: no swaps/buy/sell/liquidity/bonding curves
- UI shows success only after a **confirmed** transaction receipt

