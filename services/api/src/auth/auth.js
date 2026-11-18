import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { tooManyRequests, unauthorised } from '../lib/errors.js';
import { CASE_INSENSITIVE } from '../store/store.js';

const SESSION_TTL_SECONDS = 8 * 60 * 60;
const MAX_ATTEMPTS = 10;
const ATTEMPT_WINDOW_MS = 5 * 60 * 1000;

/**
 * Session authentication for the prototype's synthetic demo accounts, which share DEMO_PASSWORD.
 * Sessions are HS256-signed tokens delivered as an HttpOnly, SameSite=Strict cookie (or a Bearer
 * header for API clients). Production would delegate to the institution's identity provider.
 */
export class AuthService {
  store;
  secret;
  salt = randomBytes(16);
  passwordHash;
  attempts = new Map();

  constructor(store, sessionSecret, demoPassword) {
    this.store = store;
    this.secret = Buffer.from(sessionSecret);
    this.passwordHash = scryptSync(demoPassword, this.salt, 32);
  }

  async login(username, password, clientKey) {
    const key = `${clientKey}:${username.toLowerCase()}`;
    const now = Date.now();
    const entry = this.attempts.get(key);
    if (entry && entry.resetAt > now && entry.count >= MAX_ATTEMPTS) {
      throw tooManyRequests('Too many sign-in attempts. Please wait a few minutes and try again.');
    }

    const user = await this.store.findOne('users', { username }, { collation: CASE_INSENSITIVE });
    // Always hash, so response time does not reveal whether the username exists.
    const [storedSalt, storedHash] = user?.passwordHash?.split(':') ?? [];
    const candidate = scryptSync(password, storedSalt ? Buffer.from(storedSalt, 'hex') : this.salt, 32);
    const expected = storedHash ? Buffer.from(storedHash, 'hex') : this.passwordHash;
    if (!user || expected.length !== candidate.length || !timingSafeEqual(candidate, expected)) {
      const fresh = !entry || entry.resetAt <= now;
      this.attempts.set(key, { count: fresh ? 1 : entry.count + 1, resetAt: fresh ? now + ATTEMPT_WINDOW_MS : entry.resetAt });
      throw unauthorised('Invalid username or password');
    }
    this.attempts.delete(key);

    const iat = Math.floor(now / 1000);
    const claims = { sub: user.id, role: user.role, iat, exp: iat + SESSION_TTL_SECONDS };
    return { token: this.sign(claims), user, expiresAt: new Date(claims.exp * 1000).toISOString() };
  }

  hashPassword(password) {
    const salt = randomBytes(16);
    return `${salt.toString('hex')}:${scryptSync(password, salt, 32).toString('hex')}`;
  }

  /** Returns the user for a valid, unexpired token, or null. */
  async authenticate(token) {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [header, payload, signature] = parts;
    const expected = this.mac(`${header}.${payload}`);
    const given = Buffer.from(signature, 'base64url');
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
    let claims;
    try {
      claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    } catch {
      return null;
    }
    if (typeof claims.exp !== 'number' || claims.exp * 1000 <= Date.now()) return null;
    const user = await this.store.get('users', claims.sub);
    return user && user.role === claims.role ? user : null;
  }

  static cookieName = 'truspend_session';
  static ttlSeconds = SESSION_TTL_SECONDS;

  sign(claims) {
    const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
    const payload = Buffer.from(JSON.stringify(claims)).toString('base64url');
    return `${header}.${payload}.${this.mac(`${header}.${payload}`).toString('base64url')}`;
  }

  mac(input) {
    return createHmac('sha256', this.secret).update(input).digest();
  }
}
