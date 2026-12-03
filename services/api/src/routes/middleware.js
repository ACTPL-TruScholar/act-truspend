import { z } from 'zod';
import { AuthService } from '../auth/auth.js';
import { AppError, badRequest, forbidden, unauthorised } from '../lib/errors.js';
import { logger } from '../lib/logger.js';
import { LedgerError } from '../ledger/types.js';

export function parseCookies(header) {
  const out = {};
  for (const part of (header ?? '').split(';')) {
    const index = part.indexOf('=');
    if (index > 0) out[part.slice(0, index).trim()] = decodeURIComponent(part.slice(index + 1).trim());
  }
  return out;
}

/** Resolves the session from the HttpOnly cookie or a Bearer token. */
export function authenticate(auth) {
  return async (req, res, next) => {
    const bearer = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
    const token = bearer ?? parseCookies(req.headers.cookie)[AuthService.cookieName];
    const user = token ? await auth.authenticate(token) : null;
    if (user) res.locals.user = user;
    next();
  };
}

export function requireRole(...roles) {
  return (_req, res, next) => {
    const user = res.locals.user;
    if (!user) return next(unauthorised());
    if (!roles.includes(user.role)) return next(forbidden());
    next();
  };
}

export const currentUser = (res) => {
  const user = res.locals.user;
  if (!user) throw unauthorised();
  return user;
};

/**
 * Cross-site form posts cannot send application/json without a CORS preflight, so requiring it on
 * state-changing requests (together with SameSite=Strict cookies) blocks CSRF.
 */
export const requireJsonForMutations = (req, _res, next) => {
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !req.is('application/json')) {
    return next(new AppError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Requests must be sent as application/json'));
  }
  next();
};

export function parse(schema, value) {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw badRequest(
      'Request validation failed',
      result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    );
  }
  return result.data;
}

/** Plain text without control characters. */
export const text = (min, max) =>
  z
    .string()
    .trim()
    .min(min)
    .max(max)
    .regex(/^[^\p{Cc}]*$/u, 'Must not contain control characters');

export const idParam = z.string().regex(/^[A-Za-z0-9_-]{3,64}$/);

const LEDGER_STATUS = {
  NOT_FOUND: 404,
  ACCESS_DENIED: 403,
  INVALID_ARGUMENT: 400,
  UNAVAILABLE: 503,
};

export const errorHandler = (err, req, res, _next) => {
  if (err instanceof AppError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message, details: err.details } });
    return;
  }
  if (err instanceof LedgerError) {
    res.status(LEDGER_STATUS[err.code] ?? 409).json({ error: { code: `LEDGER_${err.code}`, message: `DRUNIX: ${err.detail}` } });
    return;
  }
  const type = err.type;
  if (type === 'entity.parse.failed') {
    res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Request body is not valid JSON' } });
    return;
  }
  if (type === 'entity.too.large') {
    res.status(413).json({ error: { code: 'PAYLOAD_TOO_LARGE', message: 'Request body is too large' } });
    return;
  }
  if (type === 'encoding.unsupported' || type === 'charset.unsupported') {
    res.status(415).json({ error: { code: 'UNSUPPORTED_MEDIA_TYPE', message: 'Send the request body as uncompressed UTF-8 JSON' } });
    return;
  }
  logger.error('Unhandled error', { method: req.method, path: req.path, error: err.message, stack: err.stack });
  res.status(500).json({ error: { code: 'INTERNAL', message: 'Something went wrong. Please try again.' } });
};
