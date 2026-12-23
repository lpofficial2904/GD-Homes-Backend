import {test} from 'node:test';
import assert from 'node:assert/strict';
import {keywordLibrary,keywordTarget} from '../lib/seo-keyword-library.ts';
test('seed mapping separates rental, seller and category intent and holds evidence-dependent content',()=>{
 assert.equal(keywordLibrary.reduce((sum,group)=>sum+group.keywords.length,0),226);
 assert.equal(keywordTarget('Flat for rent in Jaipur','/jaipur/buy/flats'),'/jaipur/rent/flats');
 assert.equal(keywordTarget('Sell villa in Jaipur','/jaipur/buy/villas'),'/sell-property-in-jaipur');
 assert.equal(keywordTarget('Independent house near me','/jaipur/buy/villas'),'/jaipur/buy/houses');
 assert.equal(keywordTarget('JDA approved plots in Jaipur','/jaipur/buy/plots'),null);
 assert.equal(keywordTarget('Plots under 10 lakh in Jaipur','/jaipur/buy/plots'),null);
 assert.equal(keywordTarget('Plots under 20 lakh in Jaipur','/jaipur/buy/plots'),'/buy/jaipur/plots-under-20-lakh');
 assert.equal(keywordTarget('Jaipur mein property','/jaipur/properties'),null);
});
