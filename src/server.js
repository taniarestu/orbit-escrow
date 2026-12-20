import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../public/index.html',import.meta.url));
const proof=()=>{try{return readFileSync(new URL('../proof.json',import.meta.url))}catch{return Buffer.from('{}')}};
createServer((req,res)=>{
  if(req.url==='/proof.json'){res.setHeader('content-type','application/json');return res.end(proof())}
  res.setHeader('content-type','text/html');res.end(html);
}).listen(process.env.PORT||4173,()=>console.log('OrbitEscrow http://localhost:'+(process.env.PORT||4173)));
