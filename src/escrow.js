import * as StellarSdk from '@stellar/stellar-sdk';
export const HORIZON='https://horizon-testnet.stellar.org';
export const server=new StellarSdk.Horizon.Server(HORIZON);
export function validateEscrow({payer,worker,amount,deadline}){
  if(!StellarSdk.StrKey.isValidEd25519PublicKey(payer)) throw new Error('invalid payer');
  if(!StellarSdk.StrKey.isValidEd25519PublicKey(worker)) throw new Error('invalid worker');
  if(payer===worker) throw new Error('payer and worker must differ');
  if(!/^\d+(\.\d{1,7})?$/.test(String(amount)) || !(Number(amount)>0)) throw new Error('amount must be positive with at most 7 decimals');
  if(!Number.isFinite(Number(deadline)) || !(deadline>Date.now()/1000)) throw new Error('deadline must be in the future');
}
export function buildClaimants({payer,worker,deadline}){
  const t=String(Math.floor(deadline));
  return [
    new StellarSdk.Claimant(worker, StellarSdk.Claimant.predicateBeforeAbsoluteTime(t)),
    new StellarSdk.Claimant(payer, StellarSdk.Claimant.predicateNot(StellarSdk.Claimant.predicateBeforeAbsoluteTime(t)))
  ];
}
export async function friendbot(pub){
  const r=await fetch(`https://friendbot.stellar.org/?addr=${encodeURIComponent(pub)}`);
  if(!r.ok) throw new Error('friendbot '+r.status);
  return r.json();
}
export async function createEscrow({payerKeys,worker,amount,deadline,memo}){
  validateEscrow({payer:payerKeys.publicKey(),worker,amount,deadline});
  const acct=await server.loadAccount(payerKeys.publicKey());
  const tx=new StellarSdk.TransactionBuilder(acct,{fee:StellarSdk.BASE_FEE,networkPassphrase:StellarSdk.Networks.TESTNET})
    .addOperation(StellarSdk.Operation.createClaimableBalance({asset:StellarSdk.Asset.native(),amount:String(amount),claimants:buildClaimants({payer:payerKeys.publicKey(),worker,deadline})}))
    .addMemo(StellarSdk.Memo.text((memo||'OrbitEscrow').slice(0,28)))
    .setTimeout(180).build();
  tx.sign(payerKeys);
  const res=await server.submitTransaction(tx);
  const cbs=await server.claimableBalances().claimant(worker).limit(10).order('desc').call();
  const balanceId=pickBalanceId(cbs.records,{sponsor:payerKeys.publicKey(),amount,worker});
  return {hash:res.hash,balanceId,ledger:res.ledger};
}
// Pick the escrow just created out of the worker's claimable balances by
// sponsor + amount + claimant, not blindly the newest record.
export function pickBalanceId(records,{sponsor,amount,worker}){
  const want=Number(amount).toFixed(7);
  const hit=(records||[]).find(r=>r.sponsor===sponsor && Number(r.amount).toFixed(7)===want
    && (r.claimants||[]).some(c=>c.destination===worker));
  if(!hit) throw new Error('created escrow not found on Horizon yet');
  return hit.id;
}
export async function claimEscrow({workerKeys,balanceId}){
  if(!isValidBalanceId(balanceId)) throw new Error('invalid balance id');
  const acct=await server.loadAccount(workerKeys.publicKey());
  const tx=new StellarSdk.TransactionBuilder(acct,{fee:StellarSdk.BASE_FEE,networkPassphrase:StellarSdk.Networks.TESTNET})
    .addOperation(StellarSdk.Operation.claimClaimableBalance({balanceId}))
    .setTimeout(180).build();
  tx.sign(workerKeys);
  const res=await server.submitTransaction(tx);
  return {hash:res.hash,ledger:res.ledger};
}
export async function balances(pub){
  const a=await server.loadAccount(pub);
  return a.balances.map(b=>({asset:b.asset_type,amount:b.balance}));
}

// Split a total budget into milestone escrows. Percentages must sum to 100;
// rounding remainder goes to the last milestone so the parts sum exactly.
export function planMilestones(totalXLM, splits){
  const total=Number(totalXLM);
  if(!(total>0)) throw new Error('total must be positive');
  if(!Array.isArray(splits)||splits.length===0) throw new Error('splits required');
  if(splits.some(x=>!Number.isFinite(Number(x.percent))||Number(x.percent)<=0)) throw new Error('percents must be positive');
  const pct=splits.reduce((s,x)=>s+Number(x.percent),0);
  if(Math.abs(pct-100)>1e-9) throw new Error('percents must sum to 100');
  let allocated=0;
  return splits.map((s,i)=>{
    if(!s.label) throw new Error('milestone label required');
    const last=i===splits.length-1;
    const amount=last? +(total-allocated).toFixed(7) : +(total*Number(s.percent)/100).toFixed(7);
    allocated=+(allocated+amount).toFixed(7);
    if(!(amount>0)) throw new Error('milestone amount must be positive');
    return {label:String(s.label).slice(0,28), percent:Number(s.percent), amount:String(amount)};
  });
}

// Which side may take the funds right now, given the escrow deadline (unix s).
export function escrowPhase(deadline, now=Date.now()/1000){
  if(!(Number(deadline)>0)) throw new Error('deadline must be positive');
  return now < Number(deadline) ? 'worker-claimable' : 'payer-reclaimable';
}
export function isValidBalanceId(id){
  return typeof id==='string' && /^[0-9a-f]{72}$/i.test(id);
}
// Live status of an escrow on Horizon. A settled escrow no longer exists as a
// claimable balance, so a 404 means claimed or reclaimed already.
export async function getEscrowStatus(balanceId){
  if(!isValidBalanceId(balanceId)) throw new Error('invalid balance id');
  const r=await fetch(`${HORIZON}/claimable_balances/${balanceId}`);
  if(r.status===404) return {balanceId, exists:false, phase:'settled', ...describeStatus({exists:false})};
  if(!r.ok) throw new Error('horizon '+r.status);
  const b=await r.json();
  const claimants=(b.claimants||[]).map(c=>({destination:c.destination, predicate:c.predicate}));
  const abs=JSON.stringify(claimants).match(/"abs_before":"(\d+)"/);
  const deadline=abs?Number(abs[1]):null;
  const status={balanceId, exists:true, amount:b.amount, asset:b.asset, sponsor:b.sponsor,
    claimants, deadline, phase:deadline?escrowPhase(deadline):'unknown'};
  return {...status, ...describeStatus(status)};
}
// Human-readable one-liner plus deadline fields, so a judge or agent reading
// the status output does not have to decode predicates or unix timestamps.
export function describeStatus(status, now=Date.now()/1000){
  if(!status || status.exists===false)
    return {summary:'Settled: this escrow was already claimed or reclaimed.', deadlineISO:null, secondsRemaining:null};
  const deadline=Number(status.deadline)||null;
  const deadlineISO=deadline?new Date(deadline*1000).toISOString():null;
  const secondsRemaining=deadline?Math.max(0,Math.floor(deadline-now)):null;
  const amount=status.amount?`${Number(status.amount)} XLM`:'funds';
  const summary=!deadline ? `Open: ${amount} locked, deadline unknown.`
    : now<deadline ? `Open: worker can claim ${amount} before ${deadlineISO}.`
    : `Expired: payer can reclaim ${amount} (deadline was ${deadlineISO}).`;
  return {summary, deadlineISO, secondsRemaining};
}
