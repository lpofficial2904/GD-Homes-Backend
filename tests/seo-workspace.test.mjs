import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import {createAdminRouter} from '../src/admin-router.ts';
import {hashPassword} from '../src/admin-auth.ts';
import {readSeoConfiguration,seoChangeHistory} from '../lib/seo-store.ts';
test('authenticated SEO save persists, records history and signals website refresh; invalid edits preserve data',async()=>{
 const previousCwd=process.cwd(),previousMode=process.env.DATA_STORAGE;
 const directory=await mkdtemp(path.join(os.tmpdir(),'gd-seo-workspace-'));
 process.chdir(directory);process.env.DATA_STORAGE='json';
 let server;
 try{
  const password='Automated-test-only-password',credential={username:'editor',passwordHash:hashPassword(password),updatedAt:new Date().toISOString()};
  let refreshed=0;
  const app=express();app.use('/api/admin',createAdminRouter((_req,res)=>res.json({}),{readStore:async()=>({properties:[],enquiries:[]}),updateStore:async()=>{},readCredential:async()=>credential,saveCredential:async()=>{},sendEnquiryEmail:async()=>({status:'not_configured'})},undefined,()=>{refreshed++;}));
  server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
  const origin=`http://127.0.0.1:${server.address().port}`,headers={Origin:'http://localhost:3002','X-Admin-Request':'1','Content-Type':'application/json'};
  const login=await fetch(origin+'/api/admin/login',{method:'POST',headers,body:JSON.stringify({username:'editor',password})});assert.equal(login.status,200);
  headers.Cookie=login.headers.get('set-cookie').split(';')[0];
  const config=await readSeoConfiguration();config.pages=[{path:'/buy-property-in-jaipur',title:'Jaipur homes and plots for sale',description:'Compare supplied home and plot details in Jaipur before requesting a site visit.',noindex:false,keyword:'buy property in Jaipur',secondaryKeywords:['homes for sale in Jaipur'],semanticKeywords:['asking price comparison']}];
  const save=body=>fetch(origin+'/api/admin/seo',{method:'PUT',headers,body:JSON.stringify(body)});
  const response=await save(config);assert.equal(response.status,200);
  const saved=await response.json();assert.equal(saved.config.pages[0].title,config.pages[0].title);
  assert.equal((await readSeoConfiguration()).pages[0].keyword,'buy property in Jaipur');
  assert.deepEqual((await readSeoConfiguration()).pages[0].secondaryKeywords,['homes for sale in Jaipur']);
  assert.deepEqual((await readSeoConfiguration()).pages[0].semanticKeywords,['asking price comparison']);
  assert.equal((await seoChangeHistory())[0].actor,'editor');assert.equal(refreshed,1);
  assert.equal((await save({...config,redirects:[{from:'/unsafe',to:'https://elsewhere.example'}]})).status,400);
  assert.equal((await seoChangeHistory()).length,1);assert.equal(refreshed,1);
 }finally{
  if(server)await new Promise(resolve=>server.close(resolve));
  process.chdir(previousCwd);if(previousMode===undefined)delete process.env.DATA_STORAGE;else process.env.DATA_STORAGE=previousMode;
  const target=path.resolve(directory);if(path.dirname(target)!==path.resolve(os.tmpdir())||!path.basename(target).startsWith('gd-seo-workspace-'))throw Error('Unexpected test directory');
  await rm(target,{recursive:true,force:true});
 }
});
