import * as StellarSdk from '@stellar/stellar-sdk';
import {writeFileSync,mkdirSync} from 'node:fs';
import {friendbot,createEscrow,claimEscrow,balances} from './escrow.js';
// Proves the other side of the predicate: a short-deadline escrow nobody
// claims, then the payer reclaims it after the deadline. Testnet only.
const payer=StellarSdk.Keypair.random(), worker=StellarSdk.Keypair.random();
mkdirSync(new URL('../.local',import.meta.url),{recursive:true});
writeFileSync(new URL('../.local/demo-reclaim-keys.json',import.meta.url),
  JSON.stringify({payer:payer.secret(),worker:worker.secret()},null,2),{mode:0o600});
console.log('payer ',payer.publicKey()); console.log('worker',worker.publicKey());
await friendbot(payer.publicKey()); await friendbot(worker.publicKey());
const deadline=Math.floor(Date.now()/1000)+25;
const esc=await createEscrow({payerKeys:payer,worker:worker.publicKey(),amount:'10',deadline,memo:'OrbitEscrow reclaim demo'});
console.log('escrow tx',esc.hash,'balance',esc.balanceId,'deadline',deadline);
const waitMs=Math.max(0,(deadline+3)*1000-Date.now());
console.log('waiting',Math.round(waitMs/1000),'s for deadline to pass...');
await new Promise(r=>setTimeout(r,waitMs));
const reclaim=await claimEscrow({workerKeys:payer,balanceId:esc.balanceId});
console.log('reclaim tx',reclaim.hash);
console.log('payer balances',await balances(payer.publicKey()));
const proof={network:'testnet',flow:'payer-reclaim-after-deadline',payer:payer.publicKey(),worker:worker.publicKey(),
  amountXLM:'10',deadline,escrowTx:esc.hash,balanceId:esc.balanceId,reclaimTx:reclaim.hash,
  explorer:`https://stellar.expert/explorer/testnet/tx/${reclaim.hash}`};
writeFileSync(new URL('../proof-reclaim.json',import.meta.url),JSON.stringify(proof,null,2));
console.log(JSON.stringify(proof,null,2));
