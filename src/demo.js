import * as StellarSdk from '@stellar/stellar-sdk';
import {writeFileSync,mkdirSync} from 'node:fs';
import {friendbot,createEscrow,claimEscrow,balances} from './escrow.js';
// Demo creates throwaway TESTNET accounts, funds via friendbot, locks 25 XLM in
// a claimable-balance escrow, then the worker claims it. Secrets stay local.
const payer=StellarSdk.Keypair.random(), worker=StellarSdk.Keypair.random();
mkdirSync(new URL('../.local',import.meta.url),{recursive:true});
writeFileSync(new URL('../.local/demo-keys.json',import.meta.url),
  JSON.stringify({payer:payer.secret(),worker:worker.secret()},null,2),{mode:0o600});
console.log('payer ',payer.publicKey()); console.log('worker',worker.publicKey());
await friendbot(payer.publicKey()); await friendbot(worker.publicKey());
const deadline=Math.floor(Date.now()/1000)+7*86400;
const esc=await createEscrow({payerKeys:payer,worker:worker.publicKey(),amount:'25',deadline,memo:'OrbitEscrow milestone'});
console.log('escrow tx',esc.hash,'balance',esc.balanceId);
const claim=await claimEscrow({workerKeys:worker,balanceId:esc.balanceId});
console.log('claim tx ',claim.hash);
console.log('worker balances',await balances(worker.publicKey()));
const proof={network:'testnet',payer:payer.publicKey(),worker:worker.publicKey(),amountXLM:'25',deadline,
  escrowTx:esc.hash,balanceId:esc.balanceId,claimTx:claim.hash,
  explorer:`https://stellar.expert/explorer/testnet/tx/${esc.hash}`};
writeFileSync(new URL('../proof.json',import.meta.url),JSON.stringify(proof,null,2));
console.log(JSON.stringify(proof,null,2));
