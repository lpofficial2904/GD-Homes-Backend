import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const ts = require('typescript');
function load(relative, imports = {}) {
  const code = ts.transpileModule(readFileSync(new URL(relative, import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const compiled = { exports: {} };
  new Function('require', 'module', 'exports', code)(key => { key = key.replace(/\.ts$/, '').replace(/^\.\.\/lib\//, '@shared/'); if (key in imports) return imports[key]; throw new Error(key); }, compiled, compiled.exports);
  return compiled.exports;
}
const geo = load('../lib/nearby.ts', { './property-localities': load('../lib/property-localities.ts') });
const { nearbyPropertySuggestions: suggest } = load('../lib/property-suggestions.ts', { './nearby': geo, './service-area': load('../lib/service-area.ts'), './property-category': load('../lib/property-category.ts') });
const current = { id: 'current', title: 'Current home', type: 'Apartment', purpose: 'Buy', city: 'Jaipur', locality: 'Mansarovar', latitude: 26.85, longitude: 75.76 };
const property = (id, latitude, extra = {}) => ({ ...current, id, latitude, ...extra });

test('nearby suggestions exclude the current property and sort actual map distance nearest first', () => {
  const candidates = [current, property('farther', 26.88), property('nearest', 26.851), property('middle', 26.86)];
  const result = suggest(current, candidates);
  assert.equal(result.mode, 'distance');
  assert.deepEqual(result.properties.map(item => item.id), ['nearest', 'middle', 'farther']);
  assert.ok(result.properties.every(item => item.distanceKm <= 10));
  assert.equal(candidates[1].distanceKm, undefined);
});
test('nearby categories stay separate, excluding rentals, plots, other cities and duplicates', () => {
  const result = suggest(current, [property('near', 26.851), property('near', 26.852), property('rent', 26.851, { purpose: 'Rent' }), property('outside-city', 26.851, { city: 'Delhi' }), property('plot', 26.851, { type: 'Plot' })]);
  assert.deepEqual(result.properties.map(item => item.id), ['near']);
});
test('a locality label cannot override a point outside the radius', () => {
  const result = suggest(current, [property('too-far', 27.5), property('invalid-point', NaN, { locality: 'Other locality' })]);
  assert.equal(result.properties.length, 0);
});
test('missing coordinates fall back to exact normalised locality without claiming distances', () => {
  const origin = { ...current, latitude: undefined, longitude: undefined };
  const result = suggest(origin, [property('same', 26.86, { locality: '  mansarovar  ' }), property('elsewhere', 26.851, { locality: 'Jagatpura' })]);
  assert.equal(result.mode, 'locality');
  assert.deepEqual(result.properties.map(item => item.id), ['same']);
  assert.equal(result.properties[0].distanceKm, undefined);
});
test('unmapped same-locality records are a fallback only when there are no mapped matches', () => {
  const unmapped = property('unmapped', undefined, { longitude: undefined });
  const fallback = suggest(current, [unmapped]);
  assert.equal(fallback.mode, 'locality');
  assert.deepEqual(fallback.properties.map(item => item.id), ['unmapped']);
  assert.equal(suggest(current, [unmapped, property('near', 26.851)]).mode, 'distance');
  assert.deepEqual(suggest(current, [unmapped, property('near', 26.851)]).properties.map(item => item.id), ['near']);
});
test('all matching properties are shown without a card limit; invalid radii and empty localities are excluded', () => {
  assert.equal(suggest(current, Array.from({ length: 8 }, (_, index) => property('home-' + index, 26.851 + index / 10000))).properties.length, 8);
  assert.equal(suggest(current, [property('near', 26.851)], 0).properties.length, 0);
  assert.equal(suggest(current, [property('near', 26.851)], NaN).properties.length, 0);
  assert.equal(suggest({ ...current, latitude: undefined, longitude: undefined }, Array.from({ length: 8 }, (_, index) => property('local-' + index, undefined, { purpose: 'Buy' }))).properties.length, 8);
  assert.equal(suggest({ ...current, locality: '', latitude: undefined, longitude: undefined }, [property('blank', undefined, { locality: '' })]).properties.length, 0);
});
test('zero coordinates are accepted as map points and co-located listings keep distance zero', () => {
  const point = { ...current, latitude: 0, longitude: 0 };
  const result = suggest(point, [{ ...point, id: 'same-point' }]);
  assert.equal(result.mode, 'distance');
  assert.equal(result.properties[0].distanceKm, 0);
});

test('plot suggestions only show plots with the same purpose',()=> {
const plot={...current,type:'Plot'};
const result=suggest(plot,[property('home',26.851),property('sale-plot',26.852,{type:'Plot'}),property('rent-plot',26.851,{type:'Plot',purpose:'Rent'})]);
assert.deepEqual(result.properties.map(p=>p.id),['sale-plot']);
});

test('rental homes suggest only nearby rental homes',()=>{
const rental={...current,purpose:'Rent'};
const result=suggest(rental,[property('sale',26.851),property('rent',26.852,{purpose:'Rent'}),property('rent-land',26.851,{purpose:'Rent',type:'Plot'})]);
assert.deepEqual(result.properties.map(p=>p.id),['rent']);
});

test('collection categories isolate sale homes, rental homes and plots',()=>{
const {collectionMatches}=load('../lib/property-category.ts');
const candidates=[current,property('rental',26.85,{purpose:'Rent'}),property('land',26.85,{type:'Plot'})];
assert.deepEqual(candidates.filter(p=>collectionMatches(p,{purpose:'Buy',excludePlots:true})).map(p=>p.id),['current']);
assert.deepEqual(candidates.filter(p=>collectionMatches(p,{purpose:'Rent',excludePlots:true})).map(p=>p.id),['rental']);
assert.deepEqual(candidates.filter(p=>collectionMatches(p,{propertyType:'Plot'})).map(p=>p.id),['land']);
});
