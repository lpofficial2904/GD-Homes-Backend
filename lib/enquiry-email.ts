import {requestLabels} from './enquiry-request.ts';
import { enquiryCategory } from './enquiry-category.ts';
import { readSiteSettings } from './site-settings.ts';
import { defaultSiteSettings } from './public-business.ts';
import nodemailer from 'nodemailer';
import type { Enquiry, EnquiryEmailDelivery } from './store.ts';

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]!);

export function enquiryEmailContent(enquiry: Enquiry, business = defaultSiteSettings) {
  const property = enquiry.propertySnapshot;
  const propertyEnquiry = enquiryCategory(enquiry) === 'property';
  const cleanedPhone = enquiry.phone.replace(/[\s()-]/g, '');
  const callPhone = /^\d{10}$/.test(cleanedPhone) ? `+91${cleanedPhone}` : /^\+?[1-9]\d{6,14}$/.test(cleanedPhone) ? cleanedPhone : '';
  const callButton = callPhone ? `<table role="presentation" style="margin:20px 0 24px;border-collapse:collapse"><tr><td style="background:#173c30;border-radius:8px;text-align:center"><a href="tel:${callPhone}" style="display:inline-block;padding:15px 26px;color:#ffffff;text-decoration:none;font-size:15px;font-weight:700;line-height:1.4">Call customer</a></td></tr></table><p style="margin:0 0 20px;font-size:12px;line-height:1.7;color:#7b8871">Call ${escapeHtml(enquiry.name)} on ${escapeHtml(enquiry.phone)}.</p>` : '';
  const rows = [
    ['Request type',requestLabels[enquiry.request?.kind||'details']],['Preferred visit date',enquiry.request?.preferredDate||'Not specified'],
    ['Enquiry reference', enquiry.reference || enquiry.id],
    ['Enquiry category', propertyEnquiry ? 'Property enquiry' : 'Contact enquiry'],
    ['Received', new Date(enquiry.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) + ' IST'],
    ['Customer name', enquiry.name], ['Customer phone', enquiry.phone], ['Customer email', enquiry.email],
    ...(property ? [
      ['Property', property.title], ['Property reference', property.reference || property.id], ['Listing contact', property.dealerName || 'GD Homes'],
      ['Property type', property.type], ['Listing purpose', property.purpose], ['Property location', property.location],
      ['Asking price', property.price], ['Area', property.area], ['Property link', property.url],
    ] : propertyEnquiry ? [['Property reference', enquiry.propertyId || 'Not recorded'], ['Property details', 'Not available in this older enquiry']] : [['Enquiry type', 'Contact / general enquiry'], ['Looking to', enquiry.purpose || 'Not specified'], ['Preferred Jaipur locality', enquiry.location || 'Not specified']]),
    ['Customer message', enquiry.message || 'The customer has requested a callback.'],
  ];
  const heading = propertyEnquiry ? `Property enquiry: ${property?.title || enquiry.propertyId || 'Listing details unavailable'}` : `Contact enquiry${enquiry.purpose ? ': ' + enquiry.purpose.toLowerCase() + ' property' : ''}`;
  return {
    subject: `${business.name.replace(/[\r\n]/g, ' ')} | ${enquiry.reference ? enquiry.reference + ' | ' : ''}${heading.replace(/[\r\n]/g, ' ').slice(0, 160)}`,
    text: ['GD HOMES — NEW ENQUIRY', '', ...(callPhone ? [`Call customer: tel:${callPhone}`, ''] : []), ...rows.map(([label, value]) => `${label}: ${value}`), '', 'Please contact the customer to discuss the current price, availability, complete details and site-visit options. You can reply to this email to contact the customer.'].join('\n'),
    html: `<div style="background:#f5f3eb;padding:28px 12px;font-family:Arial,sans-serif;color:#173c30"><div style="max-width:660px;margin:auto;background:#fff;border:1px solid #e1dfd1;border-radius:12px;overflow:hidden"><div style="background:#173c30;color:#fff;padding:28px"><p style="color:#dec59a;font-size:11px;letter-spacing:3px;margin:0">GD HOMES · JAIPUR</p><h1 style="font-family:Georgia,serif;font-weight:400;font-size:27px;line-height:1.25;margin:16px 0 0">${escapeHtml(heading)}</h1></div><div style="padding:24px"><p style="font-size:14px;line-height:1.7">A customer has requested more information. Contact them with the latest price, availability and property details.</p>${callButton}<table role="presentation" style="width:100%;border-collapse:collapse;font-size:13px">${rows.map(([label, value]) => `<tr><td style="width:35%;vertical-align:top;padding:12px 10px 12px 0;border-bottom:1px solid #eceee4;color:#7b8871">${escapeHtml(label)}</td><td style="vertical-align:top;padding:12px 0;border-bottom:1px solid #eceee4;line-height:1.7;word-break:break-word">${label === 'Customer phone' && callPhone ? `<a href="tel:${callPhone}" style="color:#173c30;text-decoration:underline">${escapeHtml(value)}</a>` : escapeHtml(value).replace(/\n/g, '<br/>')}</td></tr>`).join('')}</table><p style="font-size:12px;line-height:1.7;color:#7b8871;margin-top:20px">Reply to this email to reach the customer. Property details are attached to this enquiry independently of the customer's message.</p></div></div></div>`,
  };
}

export async function sendEnquiryEmail(enquiry: Enquiry): Promise<EnquiryEmailDelivery> {
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.replace(/\s/g, '');
  const recipient = process.env.ENQUIRY_EMAIL_TO?.trim();
  const attemptedAt = new Date().toISOString();
  if (!user || !pass || !recipient) return { status: 'not_configured', attemptedAt };
  try {
    const business = await readSiteSettings();
    const port = Number(process.env.SMTP_PORT || 465);
    const host = process.env.SMTP_HOST || 'smtp.gmail.com';
    const options = {
      host, port,
      secure: process.env.SMTP_SECURE ? process.env.SMTP_SECURE === 'true' : port === 465,
      auth: { user, pass }, connectionTimeout: 15000, greetingTimeout: 10000, socketTimeout: 20000,
      logger: false, debug: false, disableFileAccess: true, disableUrlAccess: true,
    };
    const message = {
      from: { name: `${business.name} Enquiries`, address: user }, to: recipient,
      replyTo: { name: enquiry.name, address: enquiry.email }, ...enquiryEmailContent(enquiry, business),
    };
    let transport = nodemailer.createTransport(options);
    let info;
    try {
      try { info = await transport.sendMail(message); }
      catch (error) {
        // EDNS occurs before connecting or submitting a message, so retrying cannot
        // duplicate a delivered email. Use the OS resolver if c-ares fails.
        if ((error as { code?: string }).code !== 'EDNS') throw error;
        transport.close?.();
        const { lookup } = await import('node:dns/promises');
        const { address } = await lookup(host, { family: 4 });
        transport = nodemailer.createTransport({ ...options, host: address, tls: { servername: host, rejectUnauthorized: true } });
        info = await transport.sendMail(message);
      }
    } finally { transport.close?.(); }
    if (!info.accepted?.length || info.rejected?.length) return { status: 'failed', recipient, attemptedAt, errorCode: 'RECIPIENT_REJECTED' };
    return { status: 'sent', recipient, attemptedAt, messageId: info.messageId };
  } catch (error) {
    const code = (error as { code?: string })?.code;
    return { status: 'failed', recipient, attemptedAt, errorCode: typeof code === 'string' && /^[A-Z_]{2,30}$/.test(code) ? code : 'MAIL_ERROR' };
  }
}
