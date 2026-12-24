import {test} from 'node:test';
import assert from 'node:assert/strict';
import {websiteSecurityHeaders} from '../lib/security-headers.ts';
test('script monitoring is report-only; framing and objects are enforced; HSTS is opt-in',()=>{
 const original=process.env.ENABLE_HTTPS_HSTS;delete process.env.ENABLE_HTTPS_HSTS;
 try{const headers=Object.fromEntries(websiteSecurityHeaders().map(({key,value})=>[key,value]));assert.ok(headers['Content-Security-Policy-Report-Only'].includes("script-src 'self'"));assert.ok(!headers['Content-Security-Policy-Report-Only'].includes('unsafe-eval'));assert.ok(headers['Content-Security-Policy'].includes("object-src 'none'"));assert.equal(headers['Strict-Transport-Security'],undefined);
 process.env.ENABLE_HTTPS_HSTS='true';assert.ok(websiteSecurityHeaders(true).some(({key})=>key==='Strict-Transport-Security'));assert.ok(websiteSecurityHeaders(true).some(({value})=>value.includes("frame-ancestors 'none'")));
 }finally{if(original===undefined)delete process.env.ENABLE_HTTPS_HSTS;else process.env.ENABLE_HTTPS_HSTS=original;}
});

test('PPR bootstrap scripts and the geolocation redirect are compatible without relaxing enforced protections',()=>{
 const headers=Object.fromEntries(websiteSecurityHeaders().map(({key,value})=>[key,value]));
 const directives=new Map(headers['Content-Security-Policy-Report-Only'].split('; ').map(value=>{const [name,...sources]=value.split(' ');return [name,sources];}));
 assert.ok(directives.get('script-src').includes("'unsafe-inline'"));
 assert.ok(!directives.get('script-src').includes('*'));
 assert.ok(!directives.get('script-src').includes('https://api-bdc.io'));
 assert.ok(directives.get('connect-src').includes('https://api.bigdatacloud.net'));
 assert.ok(directives.get('connect-src').includes('https://api-bdc.io'));
 assert.equal(headers['Content-Security-Policy'],"object-src 'none'; base-uri 'self'; frame-ancestors 'self'");
 assert.equal(websiteSecurityHeaders(true).find(header=>header.key==='Content-Security-Policy').value,"object-src 'none'; base-uri 'self'; frame-ancestors 'none'");
});

test('development debugging permits eval only in the report policy; production stays strict',()=>{
 const previous=process.env.NODE_ENV;
 try{process.env.NODE_ENV='development';const dev=websiteSecurityHeaders(true);assert.ok(dev.find(h=>h.key==='Content-Security-Policy-Report-Only').value.includes("'unsafe-eval'"));assert.ok(!dev.find(h=>h.key==='Content-Security-Policy').value.includes('unsafe-eval'));process.env.NODE_ENV='production';assert.ok(websiteSecurityHeaders(true).every(h=>!h.value.includes('unsafe-eval')));}
 finally{if(previous===undefined)delete process.env.NODE_ENV;else process.env.NODE_ENV=previous;}
});
