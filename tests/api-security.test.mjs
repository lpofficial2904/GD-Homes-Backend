import {test} from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import {configureApiSecurity,memoryCounter,approvedBrowserOrigins} from '../src/api-security.ts';
async function fixture(run){const app=express();configureApiSecurity(app,memoryCounter());app.all('/api/enquiries',(_req,res)=>res.json({ok:true}));const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));try{await run(`http://127.0.0.1:${server.address().port}`);}finally{await new Promise(resolve=>server.close(resolve));}}
test('API rejects untrusted write origins, limits requests and ignores spoofed forwarding headers',async()=>fixture(async origin=>{
 const bad=await fetch(origin+'/api/enquiries',{method:'POST',headers:{Origin:'https://untrusted.example'}});assert.equal(bad.status,403);
 for(let i=0;i<12;i++)assert.equal((await fetch(origin+'/api/enquiries',{method:'POST',headers:{Origin:'https://gdhomes.in','X-Forwarded-For':`203.0.113.${i}`}})).status,200);
 const blocked=await fetch(origin+'/api/enquiries',{method:'POST'});assert.equal(blocked.status,429);assert.ok(blocked.headers.get('retry-after'));
 assert.equal(blocked.headers.get('x-content-type-options'),'nosniff');assert.equal(blocked.headers.get('x-powered-by'),null);assert.equal(blocked.headers.get('strict-transport-security'),null);
}));
test('CORS only returns the exact approved browser origin',async()=>fixture(async origin=>{
 const approved=await fetch(origin+'/api/enquiries',{headers:{Origin:'https://gdhomes.in'}});assert.equal(approved.headers.get('access-control-allow-origin'),'https://gdhomes.in');
 const bad=await fetch(origin+'/api/enquiries',{headers:{Origin:'https://untrusted.example'}});assert.equal(bad.headers.get('access-control-allow-origin'),null);
}));


test('normalizes configured URLs while keeping canonical GD Homes origins available',()=>{
 const allowed=approvedBrowserOrigins({PUBLIC_SITE_URL:' https://gdhomes.in/ ',ADMIN_ORIGIN:' https://admin.gdhomes.in/ , http://localhost:3002/ ',CORS_ORIGINS:' https://gdhomes.in/path , https://www.gdhomes.in/ ,invalid,javascript:alert(1),https://name:pass@bad.example'});
 for(const origin of ['https://gdhomes.in','https://www.gdhomes.in','https://admin.gdhomes.in','http://localhost:3002'])assert.equal(allowed.has(origin),true);
 for(const origin of ['null','https://gdhomes.in.attacker.example','https://untrusted.example','https://bad.example'])assert.equal(allowed.has(origin),false);
 assert.ok(approvedBrowserOrigins({PUBLIC_SITE_URL:'https://obsolete.example'}).has('https://gdhomes.in'));
});
test('canonical production origins pass preflight and write-origin checks',async()=>fixture(async origin=>{
 for(const browser of ['https://gdhomes.in','https://www.gdhomes.in']){
  const preflight=await fetch(origin+'/api/enquiries',{method:'OPTIONS',headers:{Origin:browser,'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'content-type'}});assert.equal(preflight.status,204);assert.equal(preflight.headers.get('access-control-allow-origin'),browser);
  const request=await fetch(origin+'/api/enquiries',{method:'POST',headers:{Origin:browser,'Content-Type':'application/json'},body:'{}'});assert.equal(request.status,200);
 }
 const denied=await fetch(origin+'/api/enquiries',{method:'POST',headers:{Origin:'https://gdhomes.in.attacker.example'}});assert.equal(denied.status,403);
}));
