const { v2: cloudinary } = require('cloudinary');
const config = require('../config/env');
const ApiError = require('../utils/ApiError');
const logger = require('../utils/logger');

if (config.cloudinary.enabled) {
  cloudinary.config({
    cloud_name: config.cloudinary.cloudName,
    api_key: config.cloudinary.apiKey,
    api_secret: config.cloudinary.apiSecret,
    secure: true,
  });
}

/**
 * Uploads an image held in memory (from multer) straight to Cloudinary.
 * Nothing is written to the server's disk (the old code left temp files behind).
 */
function uploadImage(buffer) {
  if (!config.cloudinary.enabled) {
    throw ApiError.serviceUnavailable('Image uploads are not configured on this server');
  }
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: config.cloudinary.folder, resource_type: 'image' },
      (error, result) => {
        if (error) return reject(error);
        return resolve({ url: result.secure_url, publicId: result.public_id });
      },
    );
    stream.end(buffer);
  });
}

/** Best effort: a failed cleanup is logged, never shown to the user. */
async function deleteImage(publicId) {
  if (!publicId || !config.cloudinary.enabled) return;
  try {
    await cloudinary.uploader.destroy(publicId);
  } catch (error) {
    logger.warn(`Could not delete image ${publicId}: ${error.message}`);
  }
}

module.exports = { uploadImage, deleteImage };
