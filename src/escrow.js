import * as StellarSdk from '@stellar/stellar-sdk';
export const HORIZON='https://horizon-testnet.stellar.org';
export const server=new StellarSdk.Horizon.Server(HORIZON);
export function validateEscrow({payer,worker,amount,deadline}){
  if(!StellarSdk.StrKey.isValidEd25519PublicKey(payer)) throw new Error('invalid payer');
  if(!StellarSdk.StrKey.isValidEd25519PublicKey(worker)) throw new Error('invalid worker');
  if(payer===worker) throw new Error('payer and worker must differ');
  if(!(Number(amount)>0)) throw new Error('amount must be positive');
  if(!(deadline>Date.now()/1000)) throw new Error('deadline must be in the future');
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
  const balanceId=cbs.records[0]?.id;
  return {hash:res.hash,balanceId,ledger:res.ledger};
}
export async function claimEscrow({workerKeys,balanceId}){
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
