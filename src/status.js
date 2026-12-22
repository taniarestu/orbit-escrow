import { getEscrowStatus } from './escrow.js';
const id=process.argv[2];
if(!id){console.error('usage: npm run status -- <balanceId>');process.exit(1)}
console.log(JSON.stringify(await getEscrowStatus(id),null,2));
