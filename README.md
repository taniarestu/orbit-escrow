# OrbitEscrow

Milestone escrow for freelancers and AI agents, enforced by Stellar claimable
balances. The worker can claim before the deadline; if nobody claims, the
payer reclaims after it. The ledger predicate enforces both sides, so there
is no custodian and no contract to deploy.

Built for Stellar Hacks: Full Orbit (agent payments + payments tracks).

## How to run

```bash
npm install
npm test     # unit tests for claimant predicates and validation
npm run demo # full testnet flow: friendbot accounts, lock 25 XLM, worker claims
npm start    # UI at http://localhost:4173 showing live testnet proof
```

No environment variables or secrets needed. The demo creates throwaway
testnet accounts, funds them with friendbot, and keeps keys in `.local/`
(gitignored, mode 600).

## Verified on Stellar testnet

See `proof.json` for the payer/worker accounts, escrow transaction, claimable
balance ID, and claim transaction from the latest demo run. Verify any hash at
https://stellar.expert/explorer/testnet

## How it works

`createClaimableBalance` with two claimants:

- Worker: `predicateBeforeAbsoluteTime(deadline)`
- Payer: `predicateNot(predicateBeforeAbsoluteTime(deadline))`

## Roadmap

Stablecoin assets (USDC), multi-milestone splits, agent spend policies with
per-task caps, and a hosted UI with wallet signing.
