/**
 * Shared shell for every email: logo row, a card with an optional blueprint banner,
 * and a footer.
 *
 * Email clients are not browsers, so this is built the old-fashioned way on purpose:
 * - tables for layout and inline styles (Gmail drops most <style> rules),
 * - PNG images sent as inline attachments (Gmail does not show SVG),
 * - light colours inline, dark colours in a prefers-color-scheme block for the clients
 *   that support it (Apple Mail, iOS Mail, Outlook for Mac/iOS), plus Outlook.com's
 *   [data-ogsc]/[data-ogsb] hooks,
 * - images that sit on navy, so they look right whether or not a client inverts colours.
 */
const path = require('node:path');

const FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const MONO = "'SF Mono', SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace";

const C = {
  page: '#f1f4f6',
  card: '#ffffff',
  ink: '#10233a',
  muted: '#55657a',
  line: '#d6dee6',
  blueprint: '#2a5c9a',
  blueprintSoft: '#e2ebf5',
  marigold: '#f4b41a',
  navy: '#10233a',
};

const asset = (name) => path.join(__dirname, 'assets', name);

/** Inline images. Referenced in the HTML as src="cid:<cid>". */
const images = {
  logo: { filename: 'logo.png', path: asset('logo.png'), cid: 'logo@urbanservices' },
  welcomeBanner: {
    filename: 'welcome.png',
    path: asset('welcome-banner.png'),
    cid: 'welcome-banner@urbanservices',
  },
  resetBanner: {
    filename: 'reset.png',
    path: asset('reset-banner.png'),
    cid: 'reset-banner@urbanservices',
  },
};

/** Escape anything that came from a user (names, emails) before it goes into HTML. */
function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** A "bulletproof" button: a table cell, so it keeps its shape in Outlook too. */
function button(label, href) {
  return `
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0">
  <tr>
    <td align="center" bgcolor="${C.marigold}" style="border-radius:999px;background:${C.marigold}">
      <a href="${esc(href)}" target="_blank"
         style="display:inline-block;padding:13px 26px;border-radius:999px;font-family:${FONT};font-size:15px;font-weight:700;line-height:1;color:${C.navy};text-decoration:none">
        ${esc(label)}&nbsp;&rarr;
      </a>
    </td>
  </tr>
</table>`;
}

const DARK_CSS = `
  :root { color-scheme: light dark; supported-color-schemes: light dark; }
  @media (prefers-color-scheme: dark) {
    .em-page { background:#0b1522 !important; }
    .em-card { background:#122033 !important; border-color:#22344a !important; }
    .em-ink { color:#e6edf4 !important; }
    .em-muted { color:#9fb0c3 !important; }
    .em-eyebrow { color:#7fb0ec !important; }
    .em-line { border-color:#22344a !important; }
    .em-soft { background:#15304f !important; border-color:#7fb0ec !important; }
    .em-code { color:#ffffff !important; }
    .em-link { color:#7fb0ec !important; }
  }
  [data-ogsb] .em-page { background:#0b1522 !important; }
  [data-ogsb] .em-card { background:#122033 !important; }
  [data-ogsb] .em-soft { background:#15304f !important; }
  [data-ogsc] .em-ink, [data-ogsc] .em-code { color:#e6edf4 !important; }
  [data-ogsc] .em-muted { color:#9fb0c3 !important; }
  [data-ogsc] .em-eyebrow, [data-ogsc] .em-link { color:#7fb0ec !important; }
  @media (max-width: 600px) {
    .em-container { width:100% !important; }
    .em-pad { padding-left:22px !important; padding-right:22px !important; }
    .em-h1 { font-size:24px !important; }
    .em-codecell { font-size:28px !important; letter-spacing:8px !important; }
  }
`;

/**
 * @param {object} o
 * @param {string} o.title        <title>, shown by some clients
 * @param {string} o.preheader    the grey preview line in the inbox list
 * @param {object} [o.banner]     { cid, alt, height } blueprint image across the card top
 * @param {string} o.body         HTML inside the card
 * @param {string} o.footer       HTML under the card
 */
function layout({ title, preheader, banner, body, footer }) {
  const year = new Date().getFullYear();
  return `<!doctype html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>${esc(title)}</title>
<style>${DARK_CSS}</style>
</head>
<body class="em-page" style="margin:0;padding:0;background:${C.page};-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${esc(preheader)}&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="em-page" style="background:${C.page}">
  <tr>
    <td align="center" style="padding:32px 12px 40px">
      <table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0" class="em-container" style="width:560px;max-width:560px">

        <!-- logo row -->
        <tr>
          <td style="padding:0 4px 18px">
            <table role="presentation" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td style="padding-right:10px;vertical-align:middle">
                  <img src="cid:${images.logo.cid}" width="36" height="36" alt="" style="display:block;border:0;border-radius:8px">
                </td>
                <td class="em-ink" style="vertical-align:middle;font-family:${FONT};font-size:19px;font-weight:800;letter-spacing:-0.4px;color:${C.ink}">
                  urban<span class="em-muted" style="font-weight:500;color:${C.muted}">services</span>
                </td>
              </tr>
            </table>
          </td>
        </tr>

        <!-- card -->
        <tr>
          <td class="em-card" style="background:${C.card};border:1px solid ${C.line};border-radius:14px;overflow:hidden">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
              ${
                banner
                  ? `<tr><td style="padding:0;line-height:0;font-size:0;background:${C.navy};border-radius:13px 13px 0 0">
                       <img src="cid:${banner.cid}" width="560" alt="${esc(banner.alt)}"
                            style="display:block;width:100%;max-width:560px;height:auto;border:0;border-radius:13px 13px 0 0;background:${C.navy}">
                     </td></tr>`
                  : ''
              }
              <tr>
                <td class="em-pad" style="padding:32px 36px 34px;font-family:${FONT};color:${C.ink}">
                  ${body}
                </td>
              </tr>
            </table>
          </td>
        </tr>

        <!-- footer -->
        <tr>
          <td class="em-muted em-pad" style="padding:22px 8px 0;font-family:${FONT};font-size:12px;line-height:1.6;color:${C.muted}">
            ${footer}
            <p style="margin:12px 0 0">&copy; ${year} Urban Services &middot; Local home services, booked properly.</p>
          </td>
        </tr>

      </table>
    </td>
  </tr>
</table>
</body>
</html>`;
}

/** Small uppercase label above a heading, like the notes on a drawing. */
const eyebrow = (text) =>
  `<p class="em-eyebrow" style="margin:0 0 10px;font-family:${MONO};font-size:11px;font-weight:600;letter-spacing:2px;text-transform:uppercase;color:${C.blueprint}">${esc(text)}</p>`;

const heading = (html) =>
  `<h1 class="em-ink em-h1" style="margin:0 0 12px;font-family:${FONT};font-size:27px;line-height:1.25;font-weight:800;letter-spacing:-0.5px;color:${C.ink}">${html}</h1>`;

const paragraph = (html, extra = '') =>
  `<p class="em-muted" style="margin:0 0 22px;font-size:15px;line-height:1.6;color:${C.muted};${extra}">${html}</p>`;

const divider = () =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td class="em-line" style="border-top:1px dashed ${C.line};font-size:0;line-height:0;height:1px">&nbsp;</td></tr></table>`;

module.exports = {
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
};
