/**
 * Sends email through the Gmail API over HTTPS (port 443).
 *
 * Why: hosts such as Render's free plan block the SMTP ports (25, 465, 587), and email
 * services like Brevo will not send "from" a @gmail.com address. The Gmail API sends as
 * your own Gmail account over normal HTTPS, so neither problem applies.
 *
 * How it works:
 *   1. nodemailer builds the full email (HTML, plain text, inline images) as raw MIME.
 *   2. The stored refresh token is swapped for a short-lived access token (cached ~1 hour).
 *   3. The raw email is posted to gmail.users.messages.send.
 *
 * The refresh token comes from `npm run gmail:auth` (see docs/LOCAL_SETUP.md).
 */
const nodemailer = require('nodemailer');

const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const SEND_URL = 'https://gmail.googleapis.com/gmail/v1/users/me/messages/send';

// Builds the raw email without sending it.
const composer = nodemailer.createTransport({ streamTransport: true, buffer: true });

let cachedToken = null; // { value, expiresAt }

/** Turns Google's error body into a readable message with a hint. */
async function googleError(response, what) {
  let code = '';
  let detail = '';
  try {
    const body = await response.json();
    // Token errors: { error: 'invalid_grant', error_description }. API errors: { error: { message } }.
    code = typeof body.error === 'string' ? body.error : '';
    detail = body.error_description || body.error?.message || code;
  } catch {
    // body was not JSON
  }
  const hints = {
    invalid_grant:
      'The refresh token was revoked or expired. Run "npm run gmail:auth" again and update GMAIL_REFRESH_TOKEN.',
    invalid_client: 'GMAIL_CLIENT_ID or GMAIL_CLIENT_SECRET is wrong.',
  };
  const hint = hints[code] ? ` ${hints[code]}` : '';
  const error = new Error(`Gmail API ${what} failed (${response.status}): ${detail}${hint}`);
  error.status = response.status;
  return error;
}

async function getAccessToken({ clientId, clientSecret, refreshToken }) {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) return cachedToken.value;

  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }),
  });
  if (!response.ok) throw await googleError(response, 'sign-in');

  const { access_token: value, expires_in: expiresIn } = await response.json();
  cachedToken = { value, expiresAt: Date.now() + expiresIn * 1000 };
  return value;
}

/**
 * @param {object} credentials { clientId, clientSecret, refreshToken }
 * @param {object} message     nodemailer message: { from, to, subject, text, html, attachments }
 * @returns {Promise<{ messageId: string }>}
 */
async function sendWithGmail(credentials, message) {
  const { message: raw } = await composer.sendMail(message);
  const accessToken = await getAccessToken(credentials);

  const response = await fetch(SEND_URL, {
    method: 'POST',
    headers: { authorization: `Bearer ${accessToken}`, 'content-type': 'application/json' },
    body: JSON.stringify({ raw: raw.toString('base64url') }),
  });
  if (!response.ok) {
    if (response.status === 401) cachedToken = null;
    throw await googleError(response, 'send');
  }
  const { id } = await response.json();
  return { messageId: id };
}

/** For tests. */
function resetTokenCache() {
  cachedToken = null;
}

module.exports = { sendWithGmail, getAccessToken, resetTokenCache };
