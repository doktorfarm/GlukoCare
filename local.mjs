import {createServer} from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import worker from './worker/index.js';

const db=new DatabaseSync(':memory:');
const migrations=new URL('./drizzle/',import.meta.url);
for(const file of readdirSync(migrations).filter(f=>f.endsWith('.sql')).sort()){
 db.exec(readFileSync(new URL(file,migrations),'utf8'));
}
const env={DB:{prepare(sql){return {bind(...args){
 const prepared=db.prepare(sql);
 return {first:async()=>prepared.get(...args)??null,run:async()=>({meta:prepared.run(...args)})};
}};}}};
const port=Number(process.env.PORT||8787);
if(!Number.isInteger(port)||port<1024||port>65535)throw new Error('PORT musi być z zakresu 1024–65535.');
const host='127.0.0.1:'+port, origin='http://'+host;
const server=createServer(async (req,res)=>{
 if(req.headers.host!==host||!req.url?.startsWith('/')||req.url.startsWith('//')){
   res.writeHead(400).end('Otwórz '+origin);return;
 }
 try{
   const h=new Headers(req.headers);
   h.set('oai-authenticated-user-id','glukocare-local-synthetic');
   const opts={method:req.method,headers:h};
   if(req.method!=='GET'&&req.method!=='HEAD'){
     const chunks=[];let size=0;
     for await (const chunk of req){
       size+=chunk.length;
       if(size>8192){res.writeHead(413).end();return;}
       chunks.push(chunk);
     }
     opts.body=Buffer.concat(chunks);
   }
   const result=await worker.fetch(new Request(origin+req.url,opts),env);
   res.writeHead(result.status,Object.fromEntries(result.headers));
   res.end(Buffer.from(await result.arrayBuffer()));
 }catch{if(!res.headersSent)res.writeHead(400);res.end('Nieprawidłowe żądanie demo.');}
});
server.listen(port,'127.0.0.1',()=>console.log('GlukoCare demo: '+origin));
