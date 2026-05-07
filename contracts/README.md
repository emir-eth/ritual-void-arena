## contracts/

Hardhat (v3) + Solidity **0.8.24** contracts for Ritual Void Arena.

### Install

```bash
npm install
```

### Configure env

Copy `./.env.example` to `./.env` and set:

- `RITUAL_RPC_URL` (default is fine)
- `RITUAL_PRIVATE_KEY` (funded testnet wallet)
- `RITUAL_VERIFIER_URL` (default is fine)

### Test

```bash
npx hardhat test
```

### Deploy to Ritual testnet

```bash
npm run deploy:ritual
```

This writes `./deployments/1979.json`.

### Export ABIs + addresses into the frontend

```bash
npm run export:frontend
```

Outputs into `../frontend/src/contracts/`.

