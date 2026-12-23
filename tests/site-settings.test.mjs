import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import { defaultSiteSettings } from '../lib/public-business.ts';
import { validateSiteSettings } from '../lib/site-settings-public.ts';
import { readSiteSettings, saveSiteSettings } from '../lib/site-settings.ts';
import { createAdminRouter } from '../src/admin-router.ts';
import { hashPassword } from '../src/admin-auth.ts';
import { propertyEnquiryDetails } from '../lib/property-enquiry-message.ts';
import { companyDealer } from '../lib/company-contact.ts';

test('public settings validate phone, separate WhatsApp, URLs, coordinates and reject private/unknown keys', () => {
  const settings = validateSiteSettings({ ...defaultSiteSettings, phone:'9876543210', whatsapp:'+919999999999' });
  assert.equal(settings.phone,'+919876543210'); assert.equal(settings.whatsapp,'+919999999999');
  for (const change of [{phone:'invalid'},{email:'wrong'},{mapsUrl:'javascript:alert(1)'},{logoUrl:'//attacker.test/logo.png'},{instagramUrl:'http://example.com'},{logoUrl:'https://name:password@example.com/a.png'},{officeLatitude:'91',officeLongitude:'75'},{officeLatitude:'26',officeLongitude:''},{SMTP_PASS:'secret'},JSON.parse('{"__proto__":"invalid"}')]) assert.throws(()=>validateSiteSettings({...defaultSiteSettings,...change}));
});

test('JSON settings persist across reads and failed saves preserve the last good values', async () => {
  const previous = process.cwd(), mode = process.env.DATA_STORAGE;
  const directory = await mkdtemp(path.join(os.tmpdir(),'gd-site-settings-'));
  process.chdir(directory); process.env.DATA_STORAGE='json';
  try {
    assert.equal((await readSiteSettings()).phone,defaultSiteSettings.phone);
    await saveSiteSettings({phone:'+919876543210',whatsapp:'+919999999999',name:'Test Company',categoriesJson:JSON.stringify([{id:'plots',type:'Plot',name:'Managed plots',detail:'Managed plot category',enabled:true}]),servicesJson:JSON.stringify([{id:'test-service',label:'For buyers',title:'Managed service',text:'A real managed service description for this isolated settings test.',href:'/jaipur/buy',link:'Explore properties',enabled:true}]),faqsJson:JSON.stringify([{id:'test-faq',q:'Managed question?',a:'Managed answer in the isolated test store.'}])});
    const saved = await readSiteSettings(); assert.equal(JSON.parse(saved.categoriesJson)[0].name,'Managed plots'); assert.equal(JSON.parse(saved.servicesJson)[0].title,'Managed service'); assert.equal(JSON.parse(saved.faqsJson)[0].q,'Managed question?'); assert.equal(saved.name,'Test Company'); assert.equal(saved.whatsapp,'+919999999999');
    await assert.rejects(saveSiteSettings({email:'not-an-email'}));
    assert.equal((await readSiteSettings()).phone,saved.phone);
  } finally {
    process.chdir(previous); if(mode===undefined)delete process.env.DATA_STORAGE;else process.env.DATA_STORAGE=mode;
    const resolved=path.resolve(directory); if(path.dirname(resolved)!==path.resolve(os.tmpdir())||!path.basename(resolved).startsWith('gd-site-settings-')) throw new Error('Unexpected test directory.'); await rm(resolved,{recursive:true,force:true});
  }
});

test('only authenticated trusted-origin admin requests may update public settings', async () => {
  let settings={...defaultSiteSettings}; let writes=0;
  const credential={username:'test',passwordHash:hashPassword('Test-settings-only-password-2026'),updatedAt:new Date().toISOString()};
  const app=express(); app.use('/api/admin',createAdminRouter((_req,res)=>res.json({urls:[]}),{
    readStore:async()=>({properties:[],enquiries:[]}),updateStore:async mutate=>mutate({properties:[],enquiries:[]}),readCredential:async()=>credential,saveCredential:async()=>{},sendEnquiryEmail:async()=>({status:'sent'})
  },{readSiteSettings:async()=>settings,saveSiteSettings:async value=>{writes++;settings=validateSiteSettings({...settings,...value});return settings;}}));
  const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
  let cookie='';const origin=`http://127.0.0.1:${server.address().port}`;
  const request=(route,method='GET',body,siteOrigin='http://localhost:3002')=>fetch(origin+'/api/admin'+route,{method,headers:{Origin:siteOrigin,'X-Admin-Request':'1','Content-Type':'application/json',Cookie:cookie},...(body?{body:JSON.stringify(body)}:{})});
  try {
    assert.equal((await request('/site-settings')).status,401);
    assert.equal((await request('/site-settings','PUT',{name:'Unauthorized'})).status,401);
    const login=await request('/login','POST',{username:'test',password:'Test-settings-only-password-2026'});cookie=login.headers.get('set-cookie').split(';')[0];
    assert.equal((await request('/site-settings','PUT',{name:'Invalid'},'https://untrusted.example')).status,403);
    assert.equal((await request('/site-settings','PUT',{whatsapp:'bad'})).status,400);assert.equal(writes,0);
    const saved=await request('/site-settings','PUT',{whatsapp:'+919876543210',logoUrl:'/api/property-media/abc.png'});assert.equal(saved.status,200);assert.equal((await saved.json()).whatsapp,'+919876543210');
    assert.equal((await (await request('/site-settings')).json()).logoUrl,'/api/property-media/abc.png');assert.equal(writes,1);
  } finally {await new Promise(resolve=>server.close(resolve));}
});

test('property public contacts and prepared WhatsApp messages use the saved company settings', () => {
  const settings={...defaultSiteSettings,name:'Updated Company',phone:'+919876543210',whatsapp:'+919999999999',email:'team@example.com'};
  const dealer=companyDealer({name:'Old owner',phone:'+911111111111'},settings);
  assert.equal(dealer.name,'Updated Company');assert.equal(dealer.phone,settings.phone);assert.equal(dealer.whatsapp,settings.whatsapp);
  const property={id:'test',title:'Test Property',locality:'Jaipur',city:'Jaipur',type:'Apartment',purpose:'Buy',price:4000000,area:900,beds:2,baths:2,dealer};
  const details=propertyEnquiryDetails(property,'https://example.com/properties/test',{name:'Test',phone:'9876543210',email:'test@example.com',message:'Details please'},settings.whatsapp);
  assert.ok(details.whatsappUrl.startsWith('https://wa.me/919999999999?'));
});
