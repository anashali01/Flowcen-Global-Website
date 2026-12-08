// Loads settings from .env (if present) and environment variables.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.join(__dirname, '..');
const envFile = path.join(ROOT, '.env');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}
const env = process.env;
const isProd = env.NODE_ENV === 'production';

// A secret is needed to sign form tokens. In production it must be set in .env.
let secret = env.APP_SECRET;
if (!secret || secret.length < 32) {
  if (isProd) { console.error('APP_SECRET (min 32 chars) must be set in .env for production.'); process.exit(1); }
  const devFile = path.join(ROOT, 'data', '.dev-secret');
  fs.mkdirSync(path.dirname(devFile), { recursive: true });
  if (!fs.existsSync(devFile)) fs.writeFileSync(devFile, crypto.randomBytes(48).toString('hex'));
  secret = fs.readFileSync(devFile, 'utf8').trim();
}

let adminPath = (env.ADMIN_PATH || '/admin').trim();
if (!adminPath.startsWith('/')) adminPath = '/' + adminPath;
adminPath = adminPath.replace(/\/+$/, '');

module.exports = {
  ROOT,
  PUBLIC: path.join(ROOT, 'public'),
  DATA: path.join(ROOT, 'data'),
  UPLOADS: path.join(ROOT, 'public', 'uploads'),
  isProd,
  port: Number(env.PORT) || 5520,
  siteUrl: (env.SITE_URL || 'http://localhost:5520').replace(/\/+$/, ''),
  secret,
  adminPath,
  cookieSecure: env.COOKIE_SECURE ? env.COOKIE_SECURE === 'true' : isProd,
  trustProxy: env.TRUST_PROXY || (isProd ? '1' : ''),
  smtp: {
    host: env.SMTP_HOST || '',
    port: Number(env.SMTP_PORT) || 587,
    secure: env.SMTP_SECURE === 'true',
    user: env.SMTP_USER || '',
    pass: env.SMTP_PASS || '',
    from: env.MAIL_FROM || env.SMTP_USER || '',
  },
  notifyEmail: env.NOTIFY_EMAIL || '',
  turnstile: { siteKey: env.TURNSTILE_SITE_KEY || '', secret: env.TURNSTILE_SECRET || '' },
};
