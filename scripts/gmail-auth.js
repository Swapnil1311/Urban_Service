/**
 * One-time setup for sending email through the Gmail API.
 * Signs you in to Google in your browser, asks for permission to SEND email only,
 * and prints the GMAIL_REFRESH_TOKEN to put in .env and on Render.
 *
 * Needs GMAIL_CLIENT_ID and GMAIL_CLIENT_SECRET in .env first (a "Desktop app" OAuth
 * client from Google Cloud; see docs/LOCAL_SETUP.md, section 6).
 *
 * Usage: npm run gmail:auth
 */
require('dotenv').config({ quiet: true });
const http = require('node:http');
const crypto = require('node:crypto');

const SCOPE = 'https://www.googleapis.com/auth/gmail.send';
const PORT = 53682;
const REDIRECT_URI = `http://127.0.0.1:${PORT}`;

const clientId = process.env.GMAIL_CLIENT_ID;
const clientSecret = process.env.GMAIL_CLIENT_SECRET;
if (!clientId || !clientSecret) {
  console.error('Put GMAIL_CLIENT_ID and GMAIL_CLIENT_SECRET in .env first.');
  process.exit(1);
}

// PKCE + state: the code can only be used by this script, for this sign-in.
const state = crypto.randomBytes(16).toString('hex');
const verifier = crypto.randomBytes(32).toString('base64url');
const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');

const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
  client_id: clientId,
  redirect_uri: REDIRECT_URI,
  response_type: 'code',
  scope: SCOPE,
  access_type: 'offline', // gives a refresh token
  prompt: 'consent', // always return a new refresh token
  state,
  code_challenge: challenge,
  code_challenge_method: 'S256',
})}`;

const page = (title, text) =>
  `<!doctype html><meta charset="utf-8"><title>${title}</title>
   <body style="font-family:system-ui;max-width:520px;margin:80px auto;padding:0 16px">
   <h2>${title}</h2><p>${text}</p></body>`;

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, REDIRECT_URI);
  if (url.pathname !== '/') {
    res.writeHead(404).end();
    return;
  }
  const finish = (ok, title, text) => {
    res.writeHead(ok ? 200 : 400, { 'content-type': 'text/html' }).end(page(title, text));
    server.close();
  };

  if (url.searchParams.get('error')) {
    finish(false, 'Not allowed', `Google said: ${url.searchParams.get('error')}. Run it again.`);
    console.error(`\nGoogle returned: ${url.searchParams.get('error')}`);
    process.exitCode = 1;
    return;
  }
  if (url.searchParams.get('state') !== state) {
    finish(false, 'Something went wrong', 'The sign-in did not match. Run the command again.');
    process.exitCode = 1;
    return;
  }

  try {
    const response = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code: url.searchParams.get('code'),
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: REDIRECT_URI,
        grant_type: 'authorization_code',
        code_verifier: verifier,
      }),
    });
    const body = await response.json();
    if (!response.ok || !body.refresh_token) {
      throw new Error(body.error_description || body.error || 'no refresh token returned');
    }
    finish(true, 'Done', 'You can close this tab and go back to the terminal.');
    console.log('\nSuccess. Add this line to .env (and to Render > Environment):\n');
    console.log(`GMAIL_REFRESH_TOKEN=${body.refresh_token}\n`);
    console.log('Keep it secret: it lets this app send email as you. Then test with:');
    console.log('  npm run check:services -- --send your-personal@gmail.com\n');
  } catch (error) {
    finish(false, 'Something went wrong', 'See the terminal for details.');
    console.error(`\nCould not get the token: ${error.message}`);
    process.exitCode = 1;
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log('Open this link in your browser and sign in with the Gmail account that will');
  console.log('send the emails (the same address as in MAIL_FROM):\n');
  console.log(`${authUrl}\n`);
  console.log('Google will warn that the app is not verified. That is expected for your own app:');
  console.log('click "Advanced" > "Go to ... (unsafe)", then allow "Send email on your behalf".\n');
  console.log('Waiting for Google...');
});
