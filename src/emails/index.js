/**
 * Email templates. Each returns { subject, text, html, attachments }:
 * - `text` is the plain version for clients that show no HTML (and for tests),
 * - `html` is the designed version (light and dark),
 * - `attachments` are the inline images the HTML refers to as cid:...
 */
const config = require('../config/env');
const {
  layout,
  button,
  eyebrow,
  heading,
  paragraph,
  divider,
  esc,
  images,
  C,
  FONT,
  MONO,
} = require('./layout');

const firstName = (name) =>
  String(name || '')
    .trim()
    .split(/\s+/)[0] || 'there';

const STEPS = {
  customer: [
    ['Pick a service', 'Every listing shows who does the work, where, and the full price.'],
    ['Pay to confirm', 'Choose the address for the job. Paying turns the request into a booking.'],
    [
      'Track it to done',
      'Follow the job until the provider marks it done. Cancel before then and a paid booking is refunded.',
    ],
  ],
  provider: [
    ['List your services', 'Add a photo, a fixed price and the area you cover.'],
    ['Get paid bookings', 'Jobs reach you once the customer has paid, with the address attached.'],
    ['Mark jobs done', 'See what each service has earned on your dashboard.'],
  ],
};

function stepsTable(steps) {
  const rows = steps
    .map(
      ([title, text], index) => `
    <tr>
      <td width="40" valign="top" style="padding:0 14px 16px 0;width:40px">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
          <td align="center" valign="middle" bgcolor="${C.marigold}"
              style="width:28px;height:28px;border-radius:999px;background:${C.marigold};font-family:${MONO};font-size:12px;font-weight:700;color:${C.navy}">0${index + 1}</td>
        </tr></table>
      </td>
      <td valign="top" style="padding:3px 0 16px">
        <p class="em-ink" style="margin:0 0 3px;font-family:${FONT};font-size:15px;font-weight:700;color:${C.ink}">${esc(title)}</p>
        <p class="em-muted" style="margin:0;font-family:${FONT};font-size:14px;line-height:1.55;color:${C.muted}">${esc(text)}</p>
      </td>
    </tr>`,
    )
    .join('');
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${rows}</table>`;
}

/** Sent after signup. Customers and providers get different next steps. */
function welcome(user) {
  // Older callers passed just the name.
  const { name, role = 'customer', email } = typeof user === 'string' ? { name: user } : user;
  const isProvider = role === 'provider';
  const appUrl = config.appUrl;
  const first = firstName(name);

  const cta = isProvider
    ? { label: 'List your first service', href: `${appUrl}/app/provider/services/new` }
    : { label: 'Find a service', href: `${appUrl}/services` };
  const intro = isProvider
    ? 'Your provider account is ready. Add your services, and paid bookings will arrive on your dashboard with the job address attached.'
    : 'Your account is ready. Find someone local for the job, see the full price before you book, and follow it until it is done.';
  const steps = STEPS[isProvider ? 'provider' : 'customer'];

  const subject = isProvider
    ? 'Welcome to Urban Services: your provider account is ready'
    : 'Welcome to Urban Services';

  const text = [
    `Hi ${first},`,
    '',
    intro,
    '',
    'How it works:',
    ...steps.map(([title, body], i) => `${i + 1}. ${title}: ${body}`),
    '',
    `${cta.label}: ${cta.href}`,
    '',
    'The Urban Services team',
  ].join('\n');

  const body = `
    ${eyebrow(isProvider ? 'Provider account' : 'Welcome aboard')}
    ${heading(`Hi ${esc(first)}, you're all set.`)}
    ${paragraph(esc(intro))}
    ${button(cta.label, cta.href)}
    <div style="height:28px;line-height:28px;font-size:0">&nbsp;</div>
    ${divider()}
    <div style="height:24px;line-height:24px;font-size:0">&nbsp;</div>
    ${eyebrow(isProvider ? 'How it works for providers' : 'How booking works')}
    <div style="height:6px;line-height:6px;font-size:0">&nbsp;</div>
    ${stepsTable(steps)}`;

  const footer = `You're getting this email because ${
    email ? `<span class="em-ink" style="color:${C.ink}">${esc(email)}</span>` : 'your address'
  } was used to create an Urban Services account. If that wasn't you, you can ignore this email.`;

  const html = layout({
    title: subject,
    preheader: isProvider
      ? 'Add your first service and start getting paid bookings.'
      : 'Your account is ready. Here is how booking works.',
    banner: { cid: images.welcomeBanner.cid, alt: 'A house drawn as a blueprint, its window lit' },
    body,
    footer,
  });

  return { subject, text, html, attachments: [images.logo, images.welcomeBanner] };
}

/** The 6-digit code for "Forgot password". */
function passwordResetOtp(code, minutes, email) {
  const subject = `${code} is your Urban Services reset code`;
  const resetUrl = `${config.appUrl}/reset-password${email ? `?email=${encodeURIComponent(email)}` : ''}`;

  const text = [
    `Your password reset code is ${code}.`,
    `It expires in ${minutes} minutes.`,
    '',
    `Enter it here: ${resetUrl}`,
    '',
    'If you did not ask for this, you can ignore this email. Your password stays the same.',
    'Urban Services will never ask you for this code by phone, chat or email.',
  ].join('\n');

  const codeBox = `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
      <tr>
        <td align="center" class="em-soft"
            style="background:${C.blueprintSoft};border:1px dashed ${C.blueprint};border-radius:12px;padding:22px 12px 18px">
          <p class="em-eyebrow" style="margin:0 0 8px;font-family:${MONO};font-size:11px;font-weight:600;letter-spacing:2px;text-transform:uppercase;color:${C.blueprint}">Your code</p>
          <p class="em-code em-codecell" style="margin:0;padding-left:12px;font-family:${MONO};font-size:36px;font-weight:700;letter-spacing:12px;line-height:1.1;color:${C.navy}">${esc(code)}</p>
          <p class="em-muted" style="margin:10px 0 0;font-family:${FONT};font-size:13px;color:${C.muted}">Expires in ${esc(minutes)} minutes</p>
        </td>
      </tr>
    </table>`;

  const body = `
    ${eyebrow('Password reset')}
    ${heading('Here is your reset code')}
    ${paragraph('Enter this code on the reset page to choose a new password.')}
    ${codeBox}
    <div style="height:24px;line-height:24px;font-size:0">&nbsp;</div>
    ${button('Enter the code', resetUrl)}
    <div style="height:28px;line-height:28px;font-size:0">&nbsp;</div>
    ${divider()}
    <div style="height:20px;line-height:20px;font-size:0">&nbsp;</div>
    <p class="em-ink" style="margin:0 0 4px;font-size:14px;font-weight:700;color:${C.ink}">Didn't ask for this?</p>
    <p class="em-muted" style="margin:0;font-size:14px;line-height:1.55;color:${C.muted}">You can ignore this email; your password stays the same. Urban Services will never ask you for this code by phone, chat or email.</p>`;

  const html = layout({
    title: subject,
    preheader: `Your code is ${code}. It expires in ${minutes} minutes.`,
    banner: { cid: images.resetBanner.cid, alt: 'A padlock drawn as a blueprint' },
    body,
    footer: `This code was requested for ${
      email ? `<span class="em-ink" style="color:${C.ink}">${esc(email)}</span>` : 'your account'
    } on Urban Services.`,
  });

  return { subject, text, html, attachments: [images.logo, images.resetBanner] };
}

module.exports = { welcome, passwordResetOtp };
