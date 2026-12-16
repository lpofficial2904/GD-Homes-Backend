import {test} from 'node:test';
import assert from 'node:assert/strict';
import nodemailer from 'nodemailer';
import {sendEnquiryEmail} from '../lib/enquiry-email.ts';

test('EDNS retries through OS DNS while preserving TLS hostname and recipient', async () => {
  const previous={...process.env},create=nodemailer.createTransport,options=[],messages=[];let closed=0;
  Object.assign(process.env,{SMTP_HOST:'localhost',SMTP_USER:'sender@example.com',SMTP_PASS:'test-only-password',ENQUIRY_EMAIL_TO:'office@example.com'});
  nodemailer.createTransport=value=>{options.push(value);const attempt=options.length;return {close(){closed++},async sendMail(message){messages.push(message);if(attempt===1)throw Object.assign(new Error('Resolver unavailable'),{code:'EDNS'});return {accepted:['office@example.com'],rejected:[],messageId:'test-id'};}};};
  try {
    const result=await sendEnquiryEmail({id:'test',propertyId:null,name:'Customer',email:'customer@example.com',phone:'9999999999',message:'Please contact me.',createdAt:new Date().toISOString()});
    assert.equal(result.status,'sent');assert.equal(options.length,2);assert.equal(options[1].host,'127.0.0.1');assert.deepEqual(options[1].tls,{servername:'localhost',rejectUnauthorized:true});assert.equal(messages[1].to,'office@example.com');assert.equal(closed,2);
  }finally{nodemailer.createTransport=create;process.env=previous;}
});

test('ambiguous connection failures are not retried to avoid duplicate delivery',async()=>{
  const previous={...process.env},create=nodemailer.createTransport;let attempts=0;
  Object.assign(process.env,{SMTP_USER:'sender@example.com',SMTP_PASS:'test-only-password',ENQUIRY_EMAIL_TO:'office@example.com'});
  nodemailer.createTransport=()=>({close(){},async sendMail(){attempts++;throw Object.assign(new Error('Disconnected'),{code:'ECONNECTION'});}});
  try{const result=await sendEnquiryEmail({id:'test',propertyId:null,name:'Customer',email:'customer@example.com',phone:'9999999999',message:'',createdAt:new Date().toISOString()});assert.equal(result.status,'failed');assert.equal(attempts,1);}finally{nodemailer.createTransport=create;process.env=previous;}
});
