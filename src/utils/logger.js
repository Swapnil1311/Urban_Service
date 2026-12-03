/**
 * Tiny logger wrapper. Keeps `console` calls in one place so it can be
 * swapped for a real logger (pino, winston) later, and stays quiet in tests.
 */
const silent = process.env.NODE_ENV === 'test';

const logger = {
  info: (...args) => !silent && console.log('[info]', ...args),
  warn: (...args) => !silent && console.warn('[warn]', ...args),
  error: (...args) => !silent && console.error('[error]', ...args),
};

module.exports = logger;
