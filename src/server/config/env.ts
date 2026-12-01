import crypto from 'crypto';
import dotenv from 'dotenv';

dotenv.config();

const ephemeralAccessSecret = crypto.randomBytes(32).toString('hex');
const ephemeralRefreshSecret = crypto.randomBytes(32).toString('hex');

export const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: Number(process.env.PORT) || 3000,
  APP_URL: process.env.APP_URL || 'http://localhost:3000',
  MONGODB_URI: process.env.MONGODB_URI?.trim() || '',
  GEMINI_API_KEY: process.env.GEMINI_API_KEY?.trim() || '',
  JWT_ACCESS_SECRET: process.env.JWT_ACCESS_SECRET?.trim() || ephemeralAccessSecret,
  JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET?.trim() || ephemeralRefreshSecret,
  SOC_LEAD_PASSCODE: process.env.SOC_LEAD_PASSCODE?.trim() || '',
  TARPIT_DELAY_MS: Number(process.env.TARPIT_DELAY_MS) || 900,
};
