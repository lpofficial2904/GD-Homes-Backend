import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseEnquiryRequest} from '../lib/enquiry-request.ts';
test('callback/site-visit requests validate dates without treating them as confirmed bookings',()=>{
 const now=new Date('2026-12-21T10:00:00Z');
 assert.deepEqual(parseEnquiryRequest({},now),{kind:'details'});
 assert.deepEqual(parseEnquiryRequest({requestKind:'callback'},now),{kind:'callback'});
 assert.deepEqual(parseEnquiryRequest({requestKind:'site_visit',preferredDate:'2026-12-24'},now),{kind:'site_visit',preferredDate:'2026-12-24'});
 for(const input of [{requestKind:'bad'},{requestKind:'site_visit',preferredDate:'2026-02-30'},{requestKind:'site_visit',preferredDate:'2026-12-20'},{requestKind:'site_visit',preferredDate:'2029-01-01'},{requestKind:'callback',preferredDate:'2026-12-24'}])assert.throws(()=>parseEnquiryRequest(input,now));
});
