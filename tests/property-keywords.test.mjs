import {test} from 'node:test';
import assert from 'node:assert/strict';
import {propertyKeywordDefaults} from '../lib/property-keywords.ts';
test('property defaults use actual transaction, type, location and bedroom count',()=>{
 const p={title:'Actual home',city:'Jaipur',locality:'Sodala, Jaipur',type:'Apartment',purpose:'Rent',beds:3};
 const keywords=propertyKeywordDefaults(p);
 assert.equal(keywords.primaryKeyword,'Actual home');
 assert.ok(keywords.secondaryKeywords.includes('flat for rent in Sodala, Jaipur'));
 assert.ok(keywords.secondaryKeywords.includes('3 BHK flat for rent in Sodala'));
 assert.ok(!JSON.stringify(keywords).includes('for sale'));
 const plot=propertyKeywordDefaults({...p,type:'Plot',purpose:'Buy',beds:0,locality:'Diggi Road'});
 assert.ok(plot.secondaryKeywords.includes('residential plot for sale in Diggi Road, Jaipur'));
 assert.ok(!JSON.stringify(plot).includes('BHK'));
 assert.ok(!JSON.stringify(plot).includes('approved'));
});
