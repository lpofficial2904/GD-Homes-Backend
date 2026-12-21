import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sanitizeAttribution} from '../lib/lead-attribution.ts';
test('attribution rejects private paths, external URLs, queries, full referrers and contact-like campaign values',()=>{
 assert.equal(sanitizeAttribution(null),undefined);
 assert.deepEqual(sanitizeAttribution({landingPath:'/guides/jaipur',conversionPath:'/properties/real-id',referrerHost:'GOOGLE.COM',utmSource:'google',utmMedium:'organic'}),{landingPath:'/guides/jaipur',conversionPath:'/properties/real-id',referrerHost:'google.com',utmSource:'google',utmMedium:'organic'});
 for(const input of [{landingPath:'//evil.example'},{landingPath:'/admin/settings'},{landingPath:'/search?email=a@example.com'},{referrerHost:'https://example.com/private?token=secret'},{utmCampaign:'person@example.com'},{utmSource:'9999999999'},{phone:'9999999999'},{latitude:26.8}])assert.equal(sanitizeAttribution(input),undefined);
});
