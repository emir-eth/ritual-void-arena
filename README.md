# Ritual Void Arena

Ritual Void Arena is a **Ritual testnet social engagement arena**.

**Summon. Compete. Ascend.**

- Create meme tokens (onchain deployments via `MemeFactory`)
- Compete via engagement actions: **GM (1)**, **Engage (3)**, **Boost (10)** scores on `ArenaEngagement`
- Leaderboards and activity use **onchain reads + event logs** (no backend database in v1)

## Repo layout

| Path | Contents |
|------|----------|
| `contracts/` | Hardhat + Solidity 0.8.24, tests, deploy & ABI export scripts |
| `frontend/` | Next.js 16 (App Router), wagmi + viem, Ritual chain guard |

Root uses **npm workspaces** (`frontend`, `contracts`).

---

## Quick start (local, Ritual testnet)

### 1) Deploy contracts

From `contracts/`:

1. Copy `contracts/.env.example` → `contracts/.env`
2. Set `RITUAL_PRIVATE_KEY` ( funded wallet on Ritual testnet, chain **1979** )
3. Install and deploy:

```bash
cd contracts
npm install
npx hardhat test
npm run deploy:ritual
```

Writes `contracts/deployments/1979.json` with `MemeFactory` and `ArenaEngagement` addresses.

### 2) Export ABIs + addresses into the frontend

Still from `contracts/`:

```bash
npm run export:frontend
```

Populates `frontend/src/contracts/` (`abi/*.abi.json`, `meta.ts`, `addresses.json`, `addresses.env`).

### 3) Configure the frontend

Copy `frontend/.env.example` → `frontend/.env` or `frontend/.env.local` and set variables below.

You can paste deploy outputs from `frontend/src/contracts/addresses.env`.

### 4) Run the app

```bash
cd frontend
npm install   # or: pnpm install (if you use pnpm in this folder)
npm run dev
```

Open the site, connect a wallet, switch to **Ritual Testnet (chain 1979)**, then use **Create** and **Tokens**.

---

## Environment variables (frontend)

Values prefixed with `NEXT_PUBLIC_` are embedded in the client bundle (they are not secrets).

| Variable | Required | Description |
|----------|----------|-------------|
| `NEXT_PUBLIC_RITUAL_RPC_URL` | Yes | e.g. `https://rpc.ritualfoundation.org` |
| `NEXT_PUBLIC_MEME_FACTORY_ADDRESS` | Yes | Deployed `MemeFactory` on chain 1979 |
| `NEXT_PUBLIC_ARENA_ENGAGEMENT_ADDRESS` | Yes | Deployed `ArenaEngagement` on chain 1979 |
| `NEXT_PUBLIC_SITE_URL` | Recommended for production | Canonical site URL for OG / metadata (**no** trailing slash), e.g. `https://your-app.vercel.app` |
| `NEXT_PUBLIC_WC_PROJECT_ID` | Optional | WalletConnect Cloud project id (injected wallets work without it) |
| `NEXT_PUBLIC_EXTRA_MEME_FACTORY_ADDRESSES` | Optional | Comma-separated extra `MemeFactory` addresses on the **same** chain (e.g. older deploys). Merged into `/tokens` and related lists |

After changing env vars, restart the dev server or redeploy Vercel.

---

## Deploying to Vercel

1. Connect the Git repo and create a project.
2. Set **Root Directory** to `frontend` (only the Next.js app needs hosting).
3. **Framework preset:** Next.js (auto-detect is fine).
4. **Install command:** `npm install` or `pnpm install` — match whatever you use locally in `frontend/` (that folder contains the lockfile you rely on).
5. **Build command:** `npm run build` or `pnpm run build`.
6. **Output:** default (`.next`).
7. Under **Environment Variables**, add every `NEXT_PUBLIC_*` key from the table above for **Production** (and Preview if you want previews to hit Ritual too).

Use your production URL for `NEXT_PUBLIC_SITE_URL` once the first deployment URL is stable.

Whenever you **redeploy contracts** on Ritual, update `NEXT_PUBLIC_MEME_FACTORY_ADDRESS` and `NEXT_PUBLIC_ARENA_ENGAGEMENT_ADDRESS` in Vercel and trigger a redeploy. Old meme tokens remain on the previous factory contract; add previous factories to `NEXT_PUBLIC_EXTRA_MEME_FACTORY_ADDRESSES` if you still want them listed.

---

## Operational notes

- **Tokens list** reads `MemeFactory.allTokens*` from RPC. If the factory shows zero tokens on-chain, the UI will too (not a browser cache issue).
- **Local Hardhat / Anvil:** restarting the node wipes state; use Ritual testnet for data you need to keep.
- This v1 intentionally has **no swaps, liquidity, or bonding curves** — engagement scoring only.
- UI treats transactions as successful only after a **confirmed** receipt.

## Contracts-only docs

See [`contracts/README.md`](contracts/README.md) for Hardhat-specific commands.
