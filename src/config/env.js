/**
 * Loads environment variables from `.env`, validates them once at startup,
 * and exports a typed, read-only config object.
 *
 * Why: the old code hardcoded the Mongo URL, Gmail password and Cloudinary
 * secret inside source files. Secrets now live only in `.env` (never committed),
 * and the app refuses to start if a required value is missing or invalid.
 */
require('dotenv').config({ quiet: true });
const { z } = require('zod');

const booleanString = z
  .enum(['true', 'false'])
  .default('false')
  .transform((value) => value === 'true');

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  MONGODB_URI: z.string().min(1).default('mongodb://127.0.0.1:27017/urban_services'),
  CORS_ORIGINS: z.string().default('http://localhost:3000'),
  APP_URL: z.string().url().optional(),

  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters long'),
  JWT_EXPIRES_IN: z.string().default('7d'),

  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
  CLOUDINARY_FOLDER: z.string().default('urban-services'),

  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_SECURE: booleanString,
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  MAIL_FROM: z.string().default('Urban Services <no-reply@urbanservices.local>'),
  // Gmail API (HTTPS). Used instead of SMTP when all three are set. See docs/LOCAL_SETUP.md.
  GMAIL_CLIENT_ID: z.string().optional(),
  GMAIL_CLIENT_SECRET: z.string().optional(),
  GMAIL_REFRESH_TOKEN: z.string().optional(),

  OTP_TTL_MINUTES: z.coerce.number().int().positive().default(10),
  OTP_MAX_ATTEMPTS: z.coerce.number().int().positive().default(5),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(20),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  const problems = parsed.error.issues
    .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
    .join('\n');
  throw new Error(`Invalid environment configuration:\n${problems}\nSee .env.example.`);
}

const env = parsed.data;

const corsOrigins = env.CORS_ORIGINS.split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

const config = Object.freeze({
  env: env.NODE_ENV,
  isProduction: env.NODE_ENV === 'production',
  isTest: env.NODE_ENV === 'test',
  port: env.PORT,
  mongoUri: env.MONGODB_URI,
  corsOrigins,
  // The web app's address, used for links in emails. Defaults to the first CORS origin.
  appUrl: (env.APP_URL || corsOrigins[0] || 'http://localhost:3000').replace(/\/+$/, ''),
  jwt: { secret: env.JWT_SECRET, expiresIn: env.JWT_EXPIRES_IN },
  cloudinary: {
    cloudName: env.CLOUDINARY_CLOUD_NAME,
    apiKey: env.CLOUDINARY_API_KEY,
    apiSecret: env.CLOUDINARY_API_SECRET,
    folder: env.CLOUDINARY_FOLDER,
    enabled: Boolean(
      env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET,
    ),
  },
  mail: {
    // gmail-api: send over HTTPS (works on hosts that block mail ports, like Render's free plan)
    // smtp:      any SMTP server (e.g. Gmail with an App Password)
    // console:   nothing set; emails are printed in the terminal
    provider:
      env.GMAIL_CLIENT_ID && env.GMAIL_CLIENT_SECRET && env.GMAIL_REFRESH_TOKEN
        ? 'gmail-api'
        : env.SMTP_HOST
          ? 'smtp'
          : 'console',
    gmail: {
      clientId: env.GMAIL_CLIENT_ID,
      clientSecret: env.GMAIL_CLIENT_SECRET,
      refreshToken: env.GMAIL_REFRESH_TOKEN,
    },
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE,
    user: env.SMTP_USER,
    pass: env.SMTP_PASS,
    from: env.MAIL_FROM,
    get enabled() {
      return this.provider !== 'console';
    },
  },
  otp: { ttlMinutes: env.OTP_TTL_MINUTES, maxAttempts: env.OTP_MAX_ATTEMPTS },
  authRateLimitMax: env.AUTH_RATE_LIMIT_MAX,
});

module.exports = config;
