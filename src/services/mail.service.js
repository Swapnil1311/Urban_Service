const nodemailer = require('nodemailer');
const config = require('../config/env');
const logger = require('../utils/logger');
const { sendWithGmail } = require('./gmail.service');

let transporter;

/**
 * SMTP when SMTP_HOST is set. Otherwise a "JSON transport" that sends nothing,
 * so local development works with no email account (the message is logged instead).
 * Not used when the Gmail API is configured.
 */
function getTransporter() {
  if (transporter) return transporter;
  transporter =
    config.mail.provider === 'smtp'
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
  const message = { from: config.mail.from, to, subject, text, html, attachments };

  if (config.mail.provider === 'gmail-api') {
    const info = await sendWithGmail(config.mail.gmail, message);
    logger.info(`[mail] sent "${subject}" to ${to} via Gmail API`);
    return info;
  }

  const info = await getTransporter().sendMail(message);
  if (config.mail.provider === 'console') {
    logger.info(`[mail:dev] to=${to} subject="${subject}"\n${text}`);
  } else {
    logger.info(`[mail] sent "${subject}" to ${to} via SMTP`);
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
