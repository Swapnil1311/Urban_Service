/**
 * Checks the outside services in `.env` one by one, without starting the API:
 *   MongoDB     connects and pings
 *   Cloudinary  pings, uploads a 1x1 test image, then deletes it
 *   Email       Gmail API: signs in; SMTP: logs in to the server (--send also sends a test)
 *
 * Usage:
 *   npm run check:services
 *   npm run check:services -- --send you@example.com
 */
const mongoose = require('mongoose');
const nodemailer = require('nodemailer');
const { v2: cloudinary } = require('cloudinary');
const config = require('../src/config/env');
const { getAccessToken, sendWithGmail } = require('../src/services/gmail.service');

// A transparent 1x1 PNG, small enough to upload and delete in a second.
const TEST_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
);

const results = [];
const report = (name, status, detail) => {
  results.push(status);
  const mark = { OK: 'OK     ', SKIPPED: 'SKIPPED', FAILED: 'FAILED ' }[status];
  console.log(`[${mark}] ${name}: ${detail}`);
};

async function checkMongo() {
  try {
    await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 6000 });
    await mongoose.connection.db.admin().ping();
    report('MongoDB', 'OK', `connected to "${mongoose.connection.name}"`);
  } catch (error) {
    report(
      'MongoDB',
      'FAILED',
      `${error.message}\n          Is MongoDB running? Check MONGODB_URI. For Atlas, allow your IP in Network Access.`,
    );
  } finally {
    await mongoose.disconnect().catch(() => {});
  }
}

async function checkCloudinary() {
  const { cloudName, apiKey, apiSecret, folder, enabled } = config.cloudinary;
  if (!enabled) {
    report(
      'Cloudinary',
      'SKIPPED',
      'set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET',
    );
    return;
  }
  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true,
  });
  try {
    await cloudinary.api.ping();
    const upload = await new Promise((resolve, reject) => {
      cloudinary.uploader
        .upload_stream({ folder: `${folder}/_check`, resource_type: 'image' }, (error, result) =>
          error ? reject(error) : resolve(result),
        )
        .end(TEST_PNG);
    });
    await cloudinary.uploader.destroy(upload.public_id);
    report('Cloudinary', 'OK', `cloud "${cloudName}": upload and delete both work`);
  } catch (error) {
    const message = error.message || error.error?.message || String(error);
    if (/ENOTFOUND|ETIMEDOUT|ECONNREFUSED/.test(message)) {
      report(
        'Cloudinary',
        'FAILED',
        `${message}\n          Cannot reach Cloudinary. Check your internet connection.`,
      );
      return;
    }
    report(
      'Cloudinary',
      'FAILED',
      `${message}\n          Check the cloud name, and that the key and secret are a pair from Settings > API Keys.`,
    );
  }
}

const TEST_MESSAGE = {
  subject: 'Urban Services: test email',
  text: 'If you can read this, the email settings in your .env work.',
};

async function checkGmailApi(sendTo) {
  const { gmail, from } = config.mail;
  try {
    await getAccessToken(gmail);
    if (!sendTo) {
      report(
        'Email',
        'OK',
        'Gmail API sign-in works. Add "-- --send you@example.com" to send a test',
      );
      return;
    }
    await sendWithGmail(gmail, { from, to: sendTo, ...TEST_MESSAGE });
    report('Email', 'OK', `Gmail API: test email sent to ${sendTo} (check spam too)`);
  } catch (error) {
    const hint =
      error.status === 403
        ? 'Is the Gmail API enabled in Google Cloud (APIs & Services > Library)?'
        : 'Check GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET and GMAIL_REFRESH_TOKEN.';
    report('Email', 'FAILED', `${error.message}\n          ${hint}`);
  }
}

async function checkEmail(sendTo) {
  const { host, port, secure, user, pass, from, provider } = config.mail;
  if (provider === 'gmail-api') {
    await checkGmailApi(sendTo);
    return;
  }
  if (provider === 'console') {
    report(
      'Email',
      'SKIPPED',
      'no Gmail API or SMTP settings, so emails are printed to the console',
    );
    return;
  }
  const transporter = nodemailer.createTransport({
    host,
    port,
    secure,
    auth: user ? { user, pass } : undefined,
  });
  try {
    await transporter.verify();
    if (!sendTo) {
      report(
        'Email',
        'OK',
        `logged in to ${host}:${port} as ${user}. Add "-- --send you@example.com" to send a test`,
      );
      return;
    }
    await transporter.sendMail({
      from,
      to: sendTo,
      ...TEST_MESSAGE,
    });
    report('Email', 'OK', `test email sent to ${sendTo} (check spam too)`);
  } catch (error) {
    const hints = {
      EAUTH:
        'Gmail needs an App Password (not your normal password), with 2-Step Verification on. SMTP_USER is your full Gmail address.',
      ESOCKET:
        'Port or security mismatch: use port 465 with SMTP_SECURE=true, or 587 with SMTP_SECURE=false.',
      ETIMEDOUT:
        "The network blocked the connection. Try port 587 with SMTP_SECURE=false. On Render's free plan SMTP is always blocked: use the Gmail API.",
      ECONNECTION: 'Could not connect. Check SMTP_HOST and the port.',
      ENOTFOUND:
        'The host name was not found. Check SMTP_HOST (smtp.gmail.com) and your internet connection.',
    };
    report(
      'Email',
      'FAILED',
      `${error.message}\n          ${hints[/ETIMEDOUT/.test(error.message) ? 'ETIMEDOUT' : error.code] || 'Check the SMTP_* values.'}`,
    );
  } finally {
    transporter.close();
  }
}

async function main() {
  const sendIndex = process.argv.indexOf('--send');
  const sendTo = sendIndex > -1 ? process.argv[sendIndex + 1] : null;
  if (sendIndex > -1 && !sendTo) {
    console.error('Usage: npm run check:services -- --send you@example.com');
    process.exit(1);
  }

  console.log('Checking services from .env\n');
  await checkMongo();
  await checkCloudinary();
  await checkEmail(sendTo);

  const failed = results.includes('FAILED');
  console.log(failed ? '\nSomething needs fixing (see above).' : '\nAll configured services work.');
  process.exit(failed ? 1 : 0);
}

main();
