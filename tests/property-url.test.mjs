import {test} from 'node:test';
import assert from 'node:assert/strict';
import {propertyPath,resolvePropertyPath,assignPropertyRoutes,changePropertySlug} from '../lib/property-url.ts';
const make=(id='one')=>({id,reference:id,title:'Shree Ji Vihar II - 80-350 Gaj Plots',city:'Jaipur',locality:'Ajmer Road',type:'Plot'});
test('routes are readable, unique, stable after normal edits, and preserve explicit slug history',()=>{
 const a=make(),b=make('two');assignPropertyRoutes([a,b]);assert.equal(propertyPath(a),'/jaipur/ajmer-road/plots/shree-ji-vihar-ii');assert.equal(propertyPath(b),propertyPath(a)+'-2');
 const old=propertyPath(a);a.title='Updated title';a.locality='New area';assignPropertyRoutes([a,b]);assert.equal(propertyPath(a),old);
 changePropertySlug(a,'shree-ji-vihar-new',[a,b]);assert.equal(resolvePropertyPath([a,b],old.slice(1).split('/')),a);assert.equal(resolvePropertyPath([a,b],['one']),a);
 assert.throws(()=>changePropertySlug(a,'admin',[a,b]));assert.throws(()=>changePropertySlug(a,b.route.slug,[a,b]));
});
