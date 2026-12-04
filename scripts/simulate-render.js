/**
 * Makes your computer behave like Render's free plan for email: every connection to
 * the SMTP ports (25, 465, 587) fails, exactly as it does there. HTTPS (443), MongoDB
 * and everything else still work.
 *
 * Loaded with `node -r`, so nothing changes in the app itself:
 *   npm run dev:render                                         the API, Render-style
 *   npm run check:render -- --send you@example.com             the service check, Render-style
 *   npm run email:preview:render -- --send you@example.com     the three designed emails
 *
 * With only SMTP_* set, sending fails here just like on Render.
 * With the Gmail API set (GMAIL_*), it works here, so it will work on Render too.
 */
const net = require('node:net');

const BLOCKED_PORTS = new Set([25, 465, 587]);

function portOf(args) {
  const [first] = args;
  if (Array.isArray(first)) return portOf(first); // internal call shape
  if (first && typeof first === 'object') return Number(first.port);
  return Number(first);
}

const originalConnect = net.Socket.prototype.connect;
net.Socket.prototype.connect = function connect(...args) {
  const port = portOf(args);
  if (BLOCKED_PORTS.has(port)) {
    // Render drops these connections, so the sender eventually times out.
    // Here it fails after 2 seconds instead of waiting the full timeout.
    setTimeout(() => {
      const error = new Error(`connect ETIMEDOUT (port ${port} is blocked, like on Render)`);
      error.code = 'ETIMEDOUT';
      this.destroy(error);
    }, 2000);
    return this;
  }
  return originalConnect.apply(this, args);
};

console.log("[render-sim] SMTP ports 25, 465 and 587 are blocked, like on Render's free plan.");
