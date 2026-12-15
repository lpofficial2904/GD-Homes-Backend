import { test } from 'node:test';
import assert from 'node:assert/strict';
import { areaFromPhoton, areaFromGoogle, addressFromGoogle } from '../lib/address-detail.ts';

test('full address preserves building, locality, city and postal code from the same result', () => {
  const address = addressFromGoogle({ results: [{ types: ['premise'], formatted_address: 'Test Complex, Test Colony, Jaipur, Rajasthan 302020, India', address_components: [
    { long_name: 'Test Complex', types: ['premise'] },
    { long_name: 'Test Colony', types: ['neighborhood'] },
    { long_name: 'Jaipur', types: ['locality'] },
    { long_name: 'Rajasthan', types: ['administrative_area_level_1'] },
    { long_name: '302020', types: ['postal_code'] },
    { long_name: 'India', types: ['country'] },
  ] }] });
  assert.equal(address.building, 'Test Complex');
  assert.equal(address.locality, 'Test Colony');
  assert.equal(address.postcode, '302020');
  assert.equal(address.city, 'Jaipur');
  assert.equal(address.fullAddress, 'Test Complex, Test Colony, Jaipur, Rajasthan 302020, India');
});
test('full address selects a specific address over broad city results', () => {
  const address = addressFromGoogle({ results: [
    { types: ['locality'], formatted_address: 'Jaipur', address_components: [{ long_name: 'Wrong Colony', types: ['neighborhood'] }] },
    { types: ['street_address'], formatted_address: '25 Test Road, Jaipur', address_components: [{ long_name: '25', types: ['street_number'] }, { long_name: 'Test Road', types: ['route'] }] },
  ] });
  assert.equal(address.street, '25 Test Road');
  assert.equal(address.locality, '');
  assert.equal(address.building, '');
});
test('city-only data is never described as a full building address', () => {
  assert.equal(addressFromGoogle({ results: [{ types: ['locality'], formatted_address: 'Jaipur', address_components: [] }] }), null);
});
test('Google neighbourhood is preferred over city, street and broad sublocality', () => {
  assert.equal(areaFromGoogle({ results: [{ address_components: [
    { long_name: 'Jaipur', types: ['locality'] },
    { long_name: 'Main Road', types: ['route'] },
    { long_name: 'Sanganer', types: ['sublocality_level_1'] },
    { long_name: 'Test Colony', types: ['neighborhood'] },
  ] }] }), 'Test Colony');
});
test('Google city-only responses are not treated as exact localities', () => {
  assert.equal(areaFromGoogle({ results: [{ address_components: [{ long_name: 'Jaipur', types: ['locality'] }] }] }), '');
});
test('uses the address district instead of a business name', () => {
  assert.equal(areaFromPhoton({ features: [{ properties: { name: 'Test shop', osm_key: 'shop', district: 'Test Colony' } }] }), 'Test Colony');
});
test('accepts named residential place features', () => {
  assert.equal(areaFromPhoton({ features: [{ properties: { name: 'Test Colony', osm_key: 'place', osm_value: 'suburb' } }] }), 'Test Colony');
});
test('roads and numeric wards never masquerade as neighbourhoods', () => {
  assert.equal(areaFromPhoton({ features: [{ properties: { name: 'Main Road', osm_key: 'highway', district: '33' } }] }), '');
  assert.equal(areaFromPhoton({ features: [{ properties: { name: 'Ward 33', osm_key: 'place', osm_value: 'suburb' } }] }), '');
});
test('missing data safely returns no area', () => {
  assert.equal(areaFromPhoton(null), '');
  assert.equal(areaFromPhoton({ features: [] }), '');
});
