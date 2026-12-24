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

import { escrowPhase, isValidBalanceId } from '../src/escrow.js';
test('escrowPhase flips at the deadline',()=>{
  assert.equal(escrowPhase(2000,1999),'worker-claimable');
  assert.equal(escrowPhase(2000,2000),'payer-reclaimable');
  assert.equal(escrowPhase(2000,2001),'payer-reclaimable');
  assert.throws(()=>escrowPhase(0,1));
});
test('isValidBalanceId accepts 72-hex only',()=>{
  assert.ok(isValidBalanceId('00000000c965930f7c93bd269d597285d949c444ca00648a5979da0af1d114a130e2fa52'));
  assert.equal(isValidBalanceId('xyz'),false);
  assert.equal(isValidBalanceId(''),false);
  assert.equal(isValidBalanceId(undefined),false);
});

import { pickBalanceId } from '../src/escrow.js';
test('pickBalanceId matches sponsor, amount and worker',()=>{
  const recs=[
    {id:'a'.repeat(72),sponsor:'OTHER',amount:'25.0000000',claimants:[{destination:worker}]},
    {id:'b'.repeat(72),sponsor:payer,amount:'25.0000000',claimants:[{destination:worker},{destination:payer}]},
    {id:'c'.repeat(72),sponsor:payer,amount:'10.0000000',claimants:[{destination:worker}]},
  ];
  assert.equal(pickBalanceId(recs,{sponsor:payer,amount:'25',worker}),'b'.repeat(72));
  assert.throws(()=>pickBalanceId(recs,{sponsor:payer,amount:'99',worker}));
});
test('validateEscrow rejects over-precise amounts, planMilestones rejects bad percents',()=>{
  const d=Date.now()/1000+3600;
  assert.throws(()=>validateEscrow({payer,worker,amount:'1.00000001',deadline:d}));
  assert.throws(()=>validateEscrow({payer,worker,amount:'1e3',deadline:d}));
  assert.throws(()=>planMilestones('100',[{label:'a',percent:-10},{label:'b',percent:110}]));
  assert.throws(()=>planMilestones('100',[{label:'a',percent:0},{label:'b',percent:100}]));
});

import { describeStatus } from '../src/escrow.js';
test('describeStatus summarises open, expired and settled escrows',()=>{
  const open=describeStatus({exists:true,amount:'25.0000000',deadline:2000000000},1999999000);
  assert.match(open.summary,/worker can claim 25 XLM/);
  assert.equal(open.secondsRemaining,1000);
  assert.equal(open.deadlineISO,new Date(2000000000*1000).toISOString());
  const expired=describeStatus({exists:true,amount:'10.0000000',deadline:2000000000},2000000001);
  assert.match(expired.summary,/payer can reclaim 10 XLM/);
  assert.equal(expired.secondsRemaining,0);
  assert.match(describeStatus({exists:false}).summary,/Settled/);
});
test('describeStatus tolerates a missing deadline',()=>{
  const s=describeStatus({exists:true,amount:'5.0000000',deadline:null},1000);
  assert.match(s.summary,/deadline unknown/);
  assert.equal(s.deadlineISO,null);
});
