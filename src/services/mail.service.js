const nodemailer = require('nodemailer');
const config = require('../config/env');
const logger = require('../utils/logger');

let transporter;

/**
 * Real SMTP when SMTP_HOST is set. Otherwise a "JSON transport" that sends
 * nothing and logs the message, so local development works with no email account.
 */
function getTransporter() {
  if (transporter) return transporter;
  transporter = config.mail.enabled
    ? nodemailer.createTransport({
        host: config.mail.host,
        port: config.mail.port,
        secure: config.mail.secure,
        auth: config.mail.user ? { user: config.mail.user, pass: config.mail.pass } : undefined,
      })
    : nodemailer.createTransport({ jsonTransport: true });
  return transporter;
}

async function sendMail({ to, subject, text, html, attachments }) {
  const info = await getTransporter().sendMail({
    from: config.mail.from,
    to,
    subject,
    text,
    html,
    attachments,
  });
  if (!config.mail.enabled) {
    logger.info(`[mail:dev] to=${to} subject="${subject}"\n${text}`);
  }
  return info;
}

/**
 * Sends without making the caller wait or fail. A welcome email that
 * cannot be delivered must not break signup. (In the old code it did:
 * the user was saved, then the mail error returned a 500 to the browser.)
 */
function sendMailInBackground(message) {
  sendMail(message).catch((error) => {
    logger.error(`Failed to send "${message.subject}" to ${message.to}: ${error.message}`);
  });
}

// Designed HTML + plain-text emails live in src/emails.
const templates = require('../emails');

module.exports = { sendMail, sendMailInBackground, templates };
