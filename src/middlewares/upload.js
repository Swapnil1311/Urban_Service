const multer = require('multer');
const ApiError = require('../utils/ApiError');

const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/**
 * Accepts one optional image in the multipart field "image".
 * Memory storage: the file goes from RAM to Cloudinary and never touches disk.
 */
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_BYTES, files: 1 },
  fileFilter(_req, file, cb) {
    if (ALLOWED_TYPES.includes(file.mimetype)) return cb(null, true);
    return cb(ApiError.badRequest('Image must be a JPEG, PNG or WebP file'));
  },
});

const uploadServiceImage = upload.single('image');

module.exports = { uploadServiceImage, MAX_IMAGE_BYTES };
