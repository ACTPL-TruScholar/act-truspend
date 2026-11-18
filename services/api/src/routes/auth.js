import { Router } from 'express';
import { z } from 'zod';
import { AuthService } from '../auth/auth.js';
import { currentUser, parse } from './middleware.js';

export const publicUser = (u) => ({
  id: u.id,
  username: u.username,
  displayName: u.displayName,
  role: u.role,
  institutionId: u.institutionId ?? null,
  studentId: u.studentId ?? null,
  organisation: u.organisation ?? null,
});

const loginSchema = z.strictObject({
  username: z.string().trim().min(1).max(64),
  password: z.string().min(1).max(200),
  /** API clients (scripts, tests) can ask for the token in the body; the web app relies on the HttpOnly cookie. */
  issueBearerToken: z.boolean().optional(),
});

export function authRoutes(ctx) {
  const router = Router();
  const secure = ctx.config.env === 'production';

  router.post('/login', async (req, res) => {
    const body = parse(loginSchema, req.body);
    const session = await ctx.auth.login(body.username, body.password, req.ip ?? 'unknown');
    res.cookie(AuthService.cookieName, session.token, {
      httpOnly: true,
      sameSite: 'strict',
      secure,
      path: '/api',
      maxAge: AuthService.ttlSeconds * 1000,
    });
    res.json({ user: publicUser(session.user), expiresAt: session.expiresAt, ...(body.issueBearerToken ? { token: session.token } : {}) });
  });

  router.post('/logout', (_req, res) => {
    res.clearCookie(AuthService.cookieName, { httpOnly: true, sameSite: 'strict', secure, path: '/api' });
    res.status(204).end();
  });

  router.get('/me', (_req, res) => {
    res.json({ user: publicUser(currentUser(res)) });
  });

  return router;
}
