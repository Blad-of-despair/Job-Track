const bcrypt = require('bcrypt');
const pool = require('../config/pg');
const {
  COOKIE_NAME,
  signAuthToken,
  verifyAuthToken,
  getCookieOptions,
  getClearCookieOptions,
} = require('../utils/jwt');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BCRYPT_ROUNDS = 12;

const signup = async (req, res, next) => {
  try {
    const { name, email, password } = req.body || {};
    const issues = [];

    const trimmedName = typeof name === 'string' ? name.trim() : '';
    if (!trimmedName) {
      issues.push({ field: 'name', message: 'Name is required' });
    } else if (trimmedName.length > 100) {
      issues.push({ field: 'name', message: 'Name must be 100 characters or fewer' });
    }

    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (!normalizedEmail) {
      issues.push({ field: 'email', message: 'Email is required' });
    } else if (normalizedEmail.length > 255 || !EMAIL_REGEX.test(normalizedEmail)) {
      issues.push({ field: 'email', message: 'Please enter a valid email address' });
    }

    if (typeof password !== 'string' || password.length < 8) {
      issues.push({ field: 'password', message: 'Password must be at least 8 characters' });
    } else if (password.length > 128) {
      issues.push({ field: 'password', message: 'Password must be 128 characters or fewer' });
    }

    if (issues.length > 0) {
      return res.status(400).json({
        error: 'validation_failed',
        message: issues[0].message,
        issues,
      });
    }

    const existing = await pool.query(
      'SELECT id FROM users WHERE email = $1',
      [normalizedEmail]
    );

    if (existing.rows.length > 0) {
      return res.status(409).json({
        error: 'email_exists',
        message: 'An account with this email already exists',
      });
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

    const inserted = await pool.query(
      'INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING id, name, email',
      [trimmedName, normalizedEmail, passwordHash]
    );

    const user = inserted.rows[0];
    const token = signAuthToken(user.id);
    res.cookie(COOKIE_NAME, token, getCookieOptions(req));

    return res.status(201).json({
      id: user.id,
      name: user.name,
      email: user.email,
    });
  } catch (error) {
    if (error && error.code === '23505') {
      return res.status(409).json({
        error: 'email_exists',
        message: 'An account with this email already exists',
      });
    }
    return next(error);
  }
};

const signin = async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    const issues = [];

    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (!normalizedEmail || !EMAIL_REGEX.test(normalizedEmail)) {
      issues.push({ field: 'email', message: 'Please enter a valid email address' });
    }

    if (typeof password !== 'string' || password.length === 0) {
      issues.push({ field: 'password', message: 'Password is required' });
    }

    if (issues.length > 0) {
      return res.status(400).json({
        error: 'validation_failed',
        message: issues[0].message,
        issues,
      });
    }

    const result = await pool.query(
      'SELECT id, name, email, password_hash FROM users WHERE email = $1',
      [normalizedEmail]
    );

    const user = result.rows[0];
    if (!user) {
      return res.status(401).json({
        error: 'invalid_credentials',
        message: 'Invalid email or password',
      });
    }

    const passwordMatches = await bcrypt.compare(password, user.password_hash);
    if (!passwordMatches) {
      return res.status(401).json({
        error: 'invalid_credentials',
        message: 'Invalid email or password',
      });
    }

    const token = signAuthToken(user.id);
    res.cookie(COOKIE_NAME, token, getCookieOptions(req));

    return res.status(200).json({
      id: user.id,
      name: user.name,
      email: user.email,
    });
  } catch (error) {
    return next(error);
  }
};

const signout = (req, res) => {
  res.clearCookie(COOKIE_NAME, getClearCookieOptions(req));
  return res.status(200).json({ message: 'Signed out successfully' });
};

const me = async (req, res, next) => {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token || typeof token !== 'string') {
    return res.status(401).json({
      error: 'unauthorized',
      message: 'Authentication required',
    });
  }

  let userId;
  try {
    const decoded = verifyAuthToken(token);
    userId = Number(decoded?.userId);
    if (!Number.isInteger(userId) || userId <= 0) {
      return res.status(401).json({
        error: 'unauthorized',
        message: 'Invalid authentication token',
      });
    }
  } catch {
    return res.status(401).json({
      error: 'unauthorized',
      message: 'Invalid or expired authentication token',
    });
  }

  try {
    const result = await pool.query(
      'SELECT id, name, email FROM users WHERE id = $1',
      [userId]
    );

    const user = result.rows[0];
    if (!user) {
      res.clearCookie(COOKIE_NAME, getClearCookieOptions(req));
      return res.status(401).json({
        error: 'unauthorized',
        message: 'User account not found',
      });
    }

    return res.status(200).json({
      id: user.id,
      name: user.name,
      email: user.email,
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  signup,
  signin,
  signout,
  me,
};
