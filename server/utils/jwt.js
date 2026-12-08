const crypto = require('crypto');
const jwt = require('jsonwebtoken');

const COOKIE_NAME = 'token';
const TOKEN_TTL = '7d';
const COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

let fallbackSecret = null;

function getJwtSecret() {
  const configured = process.env.JWT_SECRET;
  if (typeof configured === 'string' && configured.trim().length > 0) {
    return configured.trim();
  }

  if (!fallbackSecret) {
    fallbackSecret = crypto.randomBytes(32).toString('hex');
    if (process.env.NODE_ENV !== 'test') {
      console.warn(
        'JWT_SECRET is not set; using an ephemeral in-memory secret. Set JWT_SECRET in server/.env for persistent sessions.'
      );
    }
  }

  return fallbackSecret;
}

function signAuthToken(userId) {
  return jwt.sign({ userId: Number(userId) }, getJwtSecret(), {
    expiresIn: TOKEN_TTL,
  });
}

function verifyAuthToken(token) {
  return jwt.verify(token, getJwtSecret());
}

function isSecureRequest(req) {
  return Boolean(
    req?.secure ||
      req?.headers?.['x-forwarded-proto'] === 'https' ||
      process.env.NODE_ENV === 'production'
  );
}

function getCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: COOKIE_MAX_AGE_MS,
    path: '/',
  };
}

function getClearCookieOptions(req) {
  const { maxAge, ...clearOptions } = getCookieOptions(req);
  void maxAge;
  return clearOptions;
}

module.exports = {
  COOKIE_NAME,
  signAuthToken,
  verifyAuthToken,
  getCookieOptions,
  getClearCookieOptions,
};
