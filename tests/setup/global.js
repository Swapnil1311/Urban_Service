/**
 * Runs once before all test files. Downloads the MongoDB binary up front,
 * so parallel test files do not all try to download it at the same time.
 */
const { MongoBinary } = require('mongodb-memory-server');

module.exports = async () => {
  await MongoBinary.getPath();
};
