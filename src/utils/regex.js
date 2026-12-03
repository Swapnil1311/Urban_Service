/**
 * Escapes user text before it is used inside a MongoDB $regex.
 * Without this, a search like "a.*(b+)+$" could be interpreted as a pattern
 * (wrong results, or a slow "ReDoS" query).
 */
function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

module.exports = { escapeRegex };
