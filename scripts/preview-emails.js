/**
 * Writes every email to email-previews/ as a standalone HTML file you can open in a
 * browser (inline images are swapped for data URIs). Optionally sends them for real.
 *
 * Usage:
 *   npm run email:preview
 *   npm run email:preview -- --send you@example.com     (needs GMAIL_* or SMTP_* in .env)
 */
const fs = require('node:fs');
const path = require('node:path');
const config = require('../src/config/env');
const templates = require('../src/emails');

const outDir = path.join(__dirname, '..', 'email-previews');

const samples = {
  'welcome-customer': templates.welcome({
    name: 'Asha Verma',
    role: 'customer',
    email: 'asha@example.com',
  }),
  'welcome-provider': templates.welcome({
    name: 'Ravi Kumar',
    role: 'provider',
    email: 'ravi@example.com',
  }),
  'password-reset': templates.passwordResetOtp('482915', config.otp.ttlMinutes, 'asha@example.com'),
};

function inlineImages({ html, attachments }) {
  return attachments.reduce((out, file) => {
    const data = fs.readFileSync(file.path).toString('base64');
    return out.split(`cid:${file.cid}`).join(`data:image/png;base64,${data}`);
  }, html);
}

async function main() {
  fs.mkdirSync(outDir, { recursive: true });
  for (const [name, mail] of Object.entries(samples)) {
    const file = path.join(outDir, `${name}.html`);
    fs.writeFileSync(file, inlineImages(mail));
    console.log(`wrote ${path.relative(process.cwd(), file)}   (${mail.subject})`);
  }

  const sendIndex = process.argv.indexOf('--send');
  if (sendIndex === -1) return;
  const to = process.argv[sendIndex + 1];
  if (!to) throw new Error('Usage: npm run email:preview -- --send you@example.com');
  if (!config.mail.enabled)
    throw new Error('Set up the Gmail API (GMAIL_*) or SMTP_* values in .env first');

  const { sendMail } = require('../src/services/mail.service');
  for (const mail of Object.values(samples)) {
    await sendMail({ to, ...mail });
    console.log(`sent "${mail.subject}" to ${to}`);
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
