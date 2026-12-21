import {test} from 'node:test';
import assert from 'node:assert/strict';
import {propertyPath,resolvePropertyPath} from '../lib/property-url.ts';
test('property routes include city, locality, readable name and a stable unique reference',()=>{
 const p={id:'uuid',reference:'GD-PROP-000110',city:'Jaipur',locality:'Ajmer Road',title:'Shree Ji Vihar II - 80-350 Gaj Plots'};
 assert.equal(propertyPath(p),'/properties/jaipur/ajmer-road/shree-ji-vihar-ii-80-350-gaj-plots--gd-prop-000110');
 assert.equal(resolvePropertyPath([p],['uuid']),p);
 assert.equal(resolvePropertyPath([p],['jaipur','old-area','old-name--gd-prop-000110']),p);
 assert.equal(resolvePropertyPath([p],['jaipur','ajmer-road','unknown']),undefined);
 assert.notEqual(propertyPath(p),propertyPath({...p,id:'another',reference:'GD-PROP-000111'}));
});
