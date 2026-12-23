import {test} from 'node:test';
import assert from 'node:assert/strict';
import {discoveryPage} from '../lib/discovery-routes.ts';
import {defaultSeoConfiguration} from '../lib/seo-registry.ts';
import {filtersFromQuery,queryWithFilters} from '../lib/filter-url.ts';
test('city/locality facets validate supported routes and require approval to index combinations',()=>{
 const config=defaultSeoConfiguration(),properties=[{id:'real',city:'Jaipur',locality:'Ajmer Road',type:'Plot',purpose:'Buy'}];
 assert.equal(discoveryPage(['jaipur','buy','plots'],properties,config).inventory.length,1);
 assert.equal(discoveryPage(['jaipur','buy','plots'],properties,config).indexable,true);
 assert.equal(discoveryPage(['jaipur','ajmer-road','buy','plots'],properties,config).indexable,false);
 for(const route of [['delhi','buy'],['jaipur','unknown','buy','plots'],['jaipur','buy','bad'],['jaipur','buy','plots','extra']])assert.equal(discoveryPage(route,properties,config),null);
 assert.equal(discoveryPage(['jaipur','rent','flats'],properties,config).indexable,false);
});
test('filters round-trip without losing campaign context and reject malformed amounts/options',()=>{
 const filters=filtersFromQuery('?bhk=3&minPrice=3000000&maxPrice=7000000&sort=low');
 assert.equal(filters.bedrooms,'3');assert.equal(filters.minimum,'3000000');
 assert.equal(filtersFromQuery('?bhk=999&minPrice=-2&sort=evil').bedrooms,'Any');
 const params=queryWithFilters('?utm_source=google&page=2',filters);assert.equal(params.get('utm_source'),'google');assert.equal(params.has('page'),false);assert.deepEqual(filtersFromQuery(params.toString()),filters);
});
