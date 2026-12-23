import {test} from 'node:test';
import assert from 'node:assert/strict';
import {propertySchema} from '../lib/property-schema.ts';
const home={id:'real',title:'Actual flat',locality:'Sodala',city:'Jaipur',type:'Apartment',purpose:'Rent',beds:3,baths:0,area:1350,price:20000,image:'/images/home.jpg',description:'Owner supplied description',featured:false};
test('schema uses actual rental amounts, omits unknown bathrooms and does not invent pins or reviews',()=>{
 const data=propertySchema(home,'https://gdhomes.in');
 assert.equal(data.offers.price,20000);assert.match(data.offers.businessFunction,/LeaseOut$/);
 assert.equal(data.about.numberOfBedrooms,3);assert.ok(!('numberOfBathroomsTotal' in data.about));
 assert.ok(!('geo' in data.about));assert.ok(!('aggregateRating' in data));
 assert.deepEqual(data.image,['https://gdhomes.in/images/home.jpg']);
 assert.match(data.url,/^https:\/\/gdhomes.in\/jaipur\/sodala\/flats\//);
});
test('plot ranges and rate-only plots preserve their advertised measurement basis',()=>{
 const plot={...home,type:'Plot',purpose:'Buy',beds:0,area:900,price:1000000,pricing:{basis:'per-gaj',ratePerGaj:10000},plotOffer:{minGaj:100,maxGaj:150}};
 const range=propertySchema(plot,'https://gdhomes.in');
 assert.equal(range.offers['@type'],'AggregateOffer');assert.equal(range.offers.lowPrice,1000000);assert.equal(range.offers.highPrice,1500000);
 assert.ok(!('numberOfBedrooms' in range.about));
 const rate=propertySchema({...plot,area:0,plotOffer:undefined},'https://gdhomes.in');
 assert.equal(rate.offers.priceSpecification.price,10000);assert.equal(rate.offers.priceSpecification.referenceQuantity.unitText,'square yard');
 assert.throws(()=>propertySchema(home,'http://example.com'));
});
