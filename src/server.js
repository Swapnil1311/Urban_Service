/**
 * Entry point: connect to MongoDB, then start listening.
 * Also shuts down cleanly on Ctrl+C or when a host stops the process.
 */
const config = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
const { createApp } = require('./app');
const logger = require('./utils/logger');

async function start() {
  await connectDB(config.mongoUri);
  const server = createApp().listen(config.port, () => {
    logger.info(
      `Urban Services API running on http://localhost:${config.port}/api (${config.env})`,
    );
  });

  const shutdown = (signal) => {
    logger.info(`${signal} received, shutting down`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((error) => {
  logger.error('Failed to start the server:', error.message);
  process.exit(1);
});
