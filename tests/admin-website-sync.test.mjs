import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createApp} from '../src/app.ts';
import {hashPassword} from '../src/admin-auth.ts';

test('authenticated settings and SEO saves reach an open public stream and public reads',async()=>{
 const previous=process.cwd(),mode=process.env.DATA_STORAGE;
 const directory=await mkdtemp(path.join(os.tmpdir(),'gd-live-save-'));
 const password='Isolated-test-password-2026';
 await writeFile(path.join(directory,'.env'),'ADMIN_USERNAME=sync-test\nADMIN_PASSWORD_HASH='+hashPassword(password)+'\n');
 process.chdir(directory);process.env.DATA_STORAGE='json';
 const server=createApp().listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
 const origin=`http://127.0.0.1:${server.address().port}`;const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),8000);let reader;
 try{
  const stream=await fetch(origin+'/api/catalogue-events',{signal:controller.signal});assert.equal(stream.status,200);reader=stream.body.getReader();const decoder=new TextDecoder();let events='';
  const waitFor=async revision=>{while(!events.includes(revision)){const chunk=await reader.read();assert.equal(chunk.done,false);events+=decoder.decode(chunk.value);}assert.ok(events.includes('event: settings'));};
  const initial=await(await fetch(origin+'/api/catalogue-revision')).json();await waitFor(initial.settingsRevision);
  const headers={Origin:'http://localhost:3002','X-Admin-Request':'1','Content-Type':'application/json'};
  const login=await fetch(origin+'/api/admin/login',{method:'POST',headers,body:JSON.stringify({username:'sync-test',password})});assert.equal(login.status,200);const cookie=login.headers.get('set-cookie').split(';')[0];
  const changes={heroTitle:'Updated from isolated admin',phone:'+919876543210'};
  const saved=await fetch(origin+'/api/admin/site-settings',{method:'PUT',headers:{...headers,Cookie:cookie},body:JSON.stringify(changes)});assert.equal(saved.status,200);assert.equal((await saved.json()).heroTitle,changes.heroTitle);
  const updated=await(await fetch(origin+'/api/catalogue-revision')).json();assert.notEqual(updated.settingsRevision,initial.settingsRevision);await waitFor(updated.settingsRevision);
  const publicResponse=await fetch(origin+'/api/site-settings');assert.equal(publicResponse.headers.get('cache-control'),'no-store');const publicSettings=await publicResponse.json();assert.equal(publicSettings.heroTitle,changes.heroTitle);assert.equal(publicSettings.phone,changes.phone);
  const seoResponse=await fetch(origin+'/api/admin/seo',{headers:{Cookie:cookie}});assert.equal(seoResponse.status,200);const seo=await seoResponse.json();
  seo.config.pages.push({path:'/our-story',title:'Updated isolated SEO title',description:'A verified isolated test update.',keyword:'isolated SEO test',noindex:false});
  const seoSaved=await fetch(origin+'/api/admin/seo',{method:'PUT',headers:{...headers,Cookie:cookie},body:JSON.stringify(seo.config)});assert.equal(seoSaved.status,200);
  const seoRevision=await(await fetch(origin+'/api/catalogue-revision')).json();assert.notEqual(seoRevision.settingsRevision,updated.settingsRevision);await waitFor(seoRevision.settingsRevision);
  const publicSeo=await(await fetch(origin+'/api/seo-config')).json();assert.equal(publicSeo.pages.find(page=>page.path==='/our-story').title,'Updated isolated SEO title');
  const rejected=await fetch(origin+'/api/admin/site-settings',{method:'PUT',headers:{...headers,Cookie:cookie},body:JSON.stringify({phone:'bad'})});assert.equal(rejected.status,400);assert.equal((await(await fetch(origin+'/api/catalogue-revision')).json()).settingsRevision,seoRevision.settingsRevision);
 }finally{
  clearTimeout(timeout);controller.abort();await reader?.cancel().catch(()=>{});server.closeAllConnections();await new Promise(resolve=>server.close(resolve));process.chdir(previous);if(mode===undefined)delete process.env.DATA_STORAGE;else process.env.DATA_STORAGE=mode;
  const resolved=path.resolve(directory);if(path.dirname(resolved)!==path.resolve(os.tmpdir())||!path.basename(resolved).startsWith('gd-live-save-'))throw Error('Unexpected test directory');await rm(resolved,{recursive:true,force:true});
 }
});
