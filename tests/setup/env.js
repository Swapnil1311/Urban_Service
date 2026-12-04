// Runs before every test file (see "jest.setupFiles" in package.json).
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-that-is-at-least-32-characters-long';
process.env.AUTH_RATE_LIMIT_MAX = '10000';
process.env.CORS_ORIGINS = 'http://localhost:3000';
// Make sure tests never touch real email or Cloudinary accounts.
process.env.SMTP_HOST = '';
process.env.GMAIL_REFRESH_TOKEN = '';
process.env.CLOUDINARY_CLOUD_NAME = '';
