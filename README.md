# OrbitEscrow

Milestone escrow for freelancers and AI agents, enforced by Stellar claimable
balances. The worker can claim before the deadline; if nobody claims, the
payer reclaims after it. The ledger predicate enforces both sides, so there
is no custodian, no contract to deploy, and fees are a fraction of a cent.

Built for **Stellar Hacks: Full Orbit** (payments + agent payments).

**Live demo:** https://taniarestu.github.io/orbit-escrow/ — milestone planner,
live testnet proof, and an escrow status checker against Horizon.

## The problem

Paying a freelancer or an AI agent for a milestone is a trust standoff: pay
up front and the work may never land; pay on delivery and the worker carries
all the risk. Centralized escrow platforms solve it with custody, accounts,
and percentage fees. OrbitEscrow solves it with a ledger primitive Stellar
already has: the claimable balance with time predicates.

## How it works

`createClaimableBalance` with two claimants on the same locked amount:

- **Worker**: `predicateBeforeAbsoluteTime(deadline)` — can claim any time
  before the deadline.
- **Payer**: `predicateNot(predicateBeforeAbsoluteTime(deadline))` — can
  reclaim only after the deadline passes.

```
payer locks XLM --> claimable balance --> worker claims (before deadline)
                                      \-> payer reclaims (after deadline)
```

Exactly one side can ever take the funds, and the Stellar ledger — not a
server, not a multisig, not a smart contract — enforces which one. A budget
can be split into milestones (`planMilestones`) so each deliverable gets its
own escrow and its own deadline: design 30%, build 50%, ship 20%.

Why this fits agent payments: an orchestrator can fund a sub-agent's task
escrow programmatically, the sub-agent claims on delivery, and unclaimed
funds return automatically. No custody of agent keys, no stuck balances.

## Run it (one command each)

```bash
npm install
npm test             # 10 unit tests: predicates, validation, milestone splits, phases
npm run demo         # testnet: friendbot accounts, lock 25 XLM, worker claims
npm run demo:reclaim # testnet: lock 10 XLM, deadline passes, payer reclaims
npm start            # UI at http://localhost:4173 with live testnet proof
npm run status -- <balanceId>  # live escrow phase from Horizon (settled/worker/payer)
```

No environment variables or secrets needed. The demos create throwaway
testnet accounts, fund them with friendbot, and keep keys in `.local/`
(gitignored, mode 600).

## Verified on Stellar testnet

Both flows are proven with real transactions — see `proof.json` and
`proof-reclaim.json`, or check any hash at
https://stellar.expert/explorer/testnet

| Flow | Escrow tx | Settlement tx |
|---|---|---|
| Worker claims 25 XLM | `cf846d51…cf4317` | claim `7f5e85d9…d64f5` |
| Payer reclaims 10 XLM after deadline | `c81c2a19…7dc2d` | reclaim `5d5041da…70c41d` |

## Code map

- `src/escrow.js` — validation, claimant predicates, `createEscrow`,
  `claimEscrow`, `planMilestones`, `escrowPhase`, `getEscrowStatus` (unit-tested)
- `src/status.js` — CLI escrow status checker
- `docs/` — GitHub Pages build of the UI (same page as `public/`)
- `src/demo.js` / `src/demo-reclaim.js` — end-to-end testnet flows that
  write the proof files
- `src/server.js` + `public/index.html` — zero-dependency UI showing the
  live proof and a milestone planner
- `test/escrow.test.js` — `node --test`, no test framework needed

## Roadmap

Stablecoin assets (USDC on Stellar), wallet signing in the hosted UI
(Freighter), per-task spend caps for agent orchestrators, and optional
Soroban dispute arbitration for contested milestones.

## License

MIT
