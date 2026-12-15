import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { areaFromPhoton, addressFromGoogle } from '../lib/address-detail.ts';
import { nearestNamedArea } from '../lib/local-area.ts';
const require = createRequire(import.meta.url);
const ts = require('typescript');
const source = readFileSync(new URL('../routes/location.ts', import.meta.url), 'utf8');
const data = JSON.parse(readFileSync(new URL('../lib/geo/jaipur-localities.json', import.meta.url), 'utf8'));

function handler(key, fetcher) {
  const module = { exports: {} };
  const imports = {
    '@shared/address-detail': { areaFromPhoton, addressFromGoogle },
    '@shared/local-area': { nearestNamedArea },
    '@shared/geo/jaipur-localities.json': data,
  };
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true, target: ts.ScriptTarget.ES2022 } }).outputText;
  new Function('require', 'module', 'exports', 'process', 'fetch', code)(name => imports[name.replace(/\.ts$/, '').replace(/^\.\.\/lib\//, '@shared/')], module, module.exports, { env: { GOOGLE_MAPS_GEOCODING_API_KEY: key } }, fetcher);
  return module.exports.POST;
}
const request = () => new Request('http://localhost/api/location', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ latitude: 26.85412, longitude: 75.72347 }) });

test('configured full-address geocoder is called even inside local gazetteer coverage', async () => {
  let calls = 0;
  const post = handler('synthetic-test-key', async url => {
    calls++;
    assert.equal(url.hostname, 'maps.googleapis.com');
    assert.equal(url.searchParams.get('latlng'), '26.85412,75.72347');
    return Response.json({ status: 'OK', results: [{ types: ['premise'], formatted_address: 'Test Complex, Test Colony, Jaipur', address_components: [
      { long_name: 'Test Complex', types: ['premise'] }, { long_name: 'Test Colony', types: ['neighborhood'] },
    ] }] });
  });
  const response = await post(request());
  const address = await response.json();
  assert.equal(calls, 1);
  assert.equal(address.provider, 'google');
  assert.equal(address.building, 'Test Complex');
  assert.equal(address.fullAddress, 'Test Complex, Test Colony, Jaipur');
});
test('without a key the local nearby label has no invented building address', async () => {
  const post = handler('', async () => { throw new Error('Unexpected external request'); });
  const address = await (await post(request())).json();
  assert.equal(address.displayLabel, 'Near Shringarpura');
  assert.equal(address.fullAddress, '');
  assert.equal(address.building, '');
});
test('provider failure still returns explicitly qualified nearby data', async () => {
  const post = handler('synthetic-test-key', async () => new Response(null, { status: 503 }));
  const address = await (await post(request())).json();
  assert.equal(address.match, 'nearest-place');
  assert.equal(address.fullAddressAvailable, false);
});
test('malformed coordinates are rejected before an external request', async () => {
  const post = handler('synthetic-test-key', async () => { throw new Error('Unexpected request'); });
  const response = await post(new Request('http://localhost/api/location', { method: 'POST', body: JSON.stringify({ latitude: 999, longitude: 0 }) }));
  assert.equal(response.status, 400);
});
