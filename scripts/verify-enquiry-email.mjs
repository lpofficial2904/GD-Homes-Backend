import dotenv from 'dotenv';
import nodemailer from 'nodemailer';

dotenv.config({ quiet: true });
const user = process.env.SMTP_USER?.trim();
const pass = process.env.SMTP_PASS?.replace(/\s/g, '');
if (!user || !pass || !process.env.ENQUIRY_EMAIL_TO?.trim()) {
  console.error('Missing SMTP_USER, SMTP_PASS or ENQUIRY_EMAIL_TO in backend/.env.');
  process.exitCode = 1;
} else {
  const port = Number(process.env.SMTP_PORT || 465);
  const transport = nodemailer.createTransport({ host: process.env.SMTP_HOST || 'smtp.gmail.com', port, secure: process.env.SMTP_SECURE ? process.env.SMTP_SECURE === 'true' : port === 465, auth: { user, pass }, connectionTimeout: 15000, greetingTimeout: 10000, socketTimeout: 20000, logger: false, debug: false });
  try {
    await transport.verify();
    console.log('SMTP connection and authentication verified. No email sent.');
  } catch (error) {
    const code = typeof error.code === 'string' && /^[A-Z_]{2,30}$/.test(error.code) ? error.code : 'MAIL_ERROR';
    console.error(`SMTP verification failed (${code}). Credentials have not been printed.`);
    process.exitCode = 1;
  } finally { transport.close(); }
}
