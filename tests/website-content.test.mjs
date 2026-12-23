import {test} from 'node:test';
import assert from 'node:assert/strict';
import {defaultSiteSettings} from '../lib/public-business.ts';
import {validateSiteSettings,publicSiteSettings} from '../lib/site-settings-public.ts';
import {parseWebsiteServices,parseWebsiteFaqs,defaultWebsiteServices,defaultWebsiteCategories,parseWebsiteCategories} from '../lib/website-content.ts';
test('old settings acquire non-destructive content defaults and managed entries retain visibility/order',()=>{
 const old=publicSiteSettings({name:'Existing Company',phone:'+919828325258'});assert.equal(old.name,'Existing Company');
 assert.equal(parseWebsiteServices(old.servicesJson).length,3);assert.ok(parseWebsiteFaqs(old.faqsJson).length);
 const entries=[{...defaultWebsiteServices[1],enabled:false},defaultWebsiteServices[0]];
 assert.deepEqual(parseWebsiteServices(JSON.stringify(entries)).map(item=>[item.id,item.enabled]),[['rent',false],['buy',true]]);
});
test('managed service links, content limits, IDs and value types are validated before saving',()=>{
 const service=defaultWebsiteServices[0];
 for(const rows of [[{...service,href:'javascript:alert(1)'}],[{...service,href:'https://example.com'}],[service,service],[{...service,enabled:'true'}],[{...service,title:''}],Array(9).fill(service)])assert.throws(()=>validateSiteSettings({...defaultSiteSettings,servicesJson:JSON.stringify(rows)}));
 assert.throws(()=>validateSiteSettings({...defaultSiteSettings,faqsJson:JSON.stringify([{id:'a',q:'',a:'Answer'}])}));
 assert.deepEqual(parseWebsiteServices('[]'),[]);
 assert.equal(parseWebsiteFaqs(JSON.stringify([{id:'plain',q:'Question?',a:'<script>plain text only</script>'}]))[0].a,'<script>plain text only</script>');
});

test('managed property categories preserve supported filters, ordering and visibility',()=>{
 const rows=[{...defaultWebsiteCategories[3],name:'Residential plots',enabled:true},{...defaultWebsiteCategories[0],enabled:false}];
 assert.deepEqual(parseWebsiteCategories(JSON.stringify(rows)),rows);
 assert.equal(JSON.parse(publicSiteSettings({}).categoriesJson).length,4);
 for(const entries of [[{...rows[0],type:'Shop'}],[rows[0],rows[0]],[{...rows[0],name:''}],[{...rows[0],enabled:'yes'}],[rows[0],{...rows[0],id:'other'}]])assert.throws(()=>validateSiteSettings({categoriesJson:JSON.stringify(entries)}));
 assert.deepEqual(parseWebsiteCategories('[]'),[]);
});
