const { COOKIE_NAME, verifyAuthToken } = require('../utils/jwt');

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function isTrustedOrigin(req) {
  if (!MUTATING_METHODS.has(req.method)) return true;

  const origin = req.headers.origin;
  if (!origin) return true;

  if (req.headers['x-requested-with']) return true;

  const expectedHost = req.headers['x-forwarded-host'] || req.headers.host;
  if (!expectedHost) return false;

  try {
    const originHost = new URL(origin).host;
    return originHost === expectedHost;
  } catch {
    return false;
  }
}

function authMiddleware(req, res, next) {
  const token = req.cookies?.[COOKIE_NAME];

  if (!token || typeof token !== 'string') {
    return res.status(401).json({
      error: 'unauthorized',
      message: 'Authentication required',
    });
  }

  if (!isTrustedOrigin(req)) {
    return res.status(403).json({
      error: 'forbidden_origin',
      message: 'Cross-origin state-changing request rejected',
    });
  }

  try {
    const decoded = verifyAuthToken(token);
    const userId = Number(decoded?.userId);

    if (!Number.isInteger(userId) || userId <= 0) {
      return res.status(401).json({
        error: 'unauthorized',
        message: 'Invalid authentication token',
      });
    }

    req.userId = userId;
    return next();
  } catch {
    return res.status(401).json({
      error: 'unauthorized',
      message: 'Invalid or expired authentication token',
    });
  }
}

module.exports = authMiddleware;
