/**
 * Builds the Express application (middleware + routes) without starting it.
 * Keeping this separate from server.js lets tests import the app directly.
 */
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const config = require('./config/env');
const routes = require('./routes');
const { notFound, errorHandler } = require('./middlewares/errorHandler');

function createApp() {
  const app = express();

  // Needed for correct client IPs (rate limiting) behind a proxy or load balancer.
  if (config.isProduction) app.set('trust proxy', 1);

  app.use(helmet()); // secure HTTP headers
  app.use(
    cors({
      // Only the listed frontends may call the API from a browser.
      origin: config.corsOrigins,
    }),
  );
  app.use(express.json({ limit: '100kb' }));
  if (!config.isTest) app.use(morgan(config.isProduction ? 'combined' : 'dev'));

  app.use('/api', routes);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
