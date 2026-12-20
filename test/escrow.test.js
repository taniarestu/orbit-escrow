import test from 'node:test';
import assert from 'node:assert/strict';
import { buildClaimants, validateEscrow } from '../src/escrow.js';

import * as StellarSdk from '@stellar/stellar-sdk';
const payer=StellarSdk.Keypair.random().publicKey(), worker=StellarSdk.Keypair.random().publicKey();
test('worker claims before deadline, payer reclaims after',()=>{
  const c=buildClaimants({payer,worker,deadline:2000000000});
  assert.equal(c[0].destination,worker);
  assert.equal(c[1].destination,payer);
  assert.ok(JSON.stringify(c[0].predicate).includes('2000000000'));
});
test('rejects same party and bad amount',()=>{
  assert.throws(()=>validateEscrow({payer,worker:payer,amount:'10',deadline:Date.now()/1000+3600}));
  assert.throws(()=>validateEscrow({payer,worker,amount:'0',deadline:Date.now()/1000+3600}));
  assert.throws(()=>validateEscrow({payer,worker,amount:'10',deadline:1}));
});
