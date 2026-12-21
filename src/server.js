import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../public/index.html',import.meta.url));
const file=n=>{try{return readFileSync(new URL('../'+n,import.meta.url))}catch{return Buffer.from('{}')}};
createServer((req,res)=>{
  if(req.url==='/proof.json'||req.url==='/proof-reclaim.json'){
    res.setHeader('content-type','application/json');return res.end(file(req.url.slice(1)))}
  res.setHeader('content-type','text/html');res.end(html);
}).listen(process.env.PORT||4173,()=>console.log('OrbitEscrow http://localhost:'+(process.env.PORT||4173)));
