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

import { planMilestones } from '../src/escrow.js';
test('planMilestones splits exactly and rejects bad percents',()=>{
  const m=planMilestones('100',[{label:'design',percent:30},{label:'build',percent:50},{label:'ship',percent:20}]);
  assert.deepEqual(m.map(x=>x.amount),['30','50','20']);
  const odd=planMilestones('10',[{label:'a',percent:33.33},{label:'b',percent:33.33},{label:'c',percent:33.34}]);
  assert.equal(odd.reduce((s,x)=>s+Number(x.amount),0),10);
  assert.throws(()=>planMilestones('100',[{label:'a',percent:40}]));
  assert.throws(()=>planMilestones('0',[{label:'a',percent:100}]));
});
test('validateEscrow rejects malformed keys',()=>{
  assert.throws(()=>validateEscrow({payer:'nope',worker,amount:'1',deadline:Date.now()/1000+60}));
  assert.throws(()=>validateEscrow({payer,worker:'GSHORT',amount:'1',deadline:Date.now()/1000+60}));
});
