import {test} from 'node:test';
import assert from 'node:assert/strict';
import {contentEligibility,matchingInventory,askingStatistics} from '../lib/seo-policy.ts';
import {defaultSeoConfiguration,validateSeoConfiguration} from '../lib/seo-registry.ts';
test('empty, unapproved and thin locality pages cannot be indexed',()=>{
 const valid={inventoryCount:2,description:'Useful specific local information. '.repeat(10),source:'Inventory',approved:true};
 assert.equal(contentEligibility(valid).indexable,true);
 for(const change of [{inventoryCount:0},{approved:false},{description:'Thin'},{source:''}])assert.equal(contentEligibility({...valid,...change}).indexable,false);
});
test('postal matching never infers a property PIN from its locality and small samples suppress prices',()=>{
 const p={id:'real',city:'Jaipur',locality:'Mansarovar',purpose:'Buy',type:'Apartment',price:4000000};
 assert.equal(matchingInventory([p],{pincode:'302020'}).length,0);
 assert.equal(matchingInventory([{...p,details:{values:{pincode:'302020'}}}],{pincode:'302020'}).length,1);
 assert.equal(askingStatistics([p])[0].min,null);
 assert.equal(askingStatistics([p,{...p,id:'2'},{...p,id:'3'}])[0].min,4000000);
});
test('SEO configuration rejects redirects that form loops, chains, external targets or replace core URLs',()=>{
 const config=defaultSeoConfiguration();assert.ok(validateSeoConfiguration(config).articles.length);
 for(const redirects of [[{from:'/old',to:'/old'}],[{from:'/old',to:'/other'},{from:'/other',to:'/our-story'}],[{from:'/our-story',to:'/connect-with-us'}],[{from:'/old',to:'https://example.com'}]])assert.throws(()=>validateSeoConfiguration({...config,redirects}));
 assert.equal(validateSeoConfiguration({...config,redirects:[{from:'/old-story',to:'/our-story'}]}).redirects.length,1);
});
