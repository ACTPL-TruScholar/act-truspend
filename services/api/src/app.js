import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import helmet from 'helmet';
import { resetDemo } from './context.js';
import { AppError, forbidden } from './lib/errors.js';
import { logger } from './lib/logger.js';
import { auditRoutes } from './routes/audit.js';
import { authRoutes } from './routes/auth.js';
import { institutionRoutes } from './routes/institution.js';
import { authenticate, errorHandler, requireJsonForMutations, requireRole } from './routes/middleware.js';
import { publicRoutes } from './routes/public.js';
import { studentRoutes } from './routes/student.js';

export function createApp(ctx) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 'loopback');
  app.use(helmet());
  // No client sends compressed request bodies; refusing them removes the
  // decompression path (and its DoS surface) entirely.
  app.use(express.json({ limit: '64kb', inflate: false }));

  // Access log without bodies or query strings (they can carry identifiers).
  app.use((req, res, next) => {
    const started = process.hrtime.bigint();
    const urlPath = req.originalUrl.split('?')[0];
    res.on('finish', () => {
      if (urlPath === '/api/health') return;
      logger.info('request', {
        method: req.method,
        path: urlPath,
        status: res.statusCode,
        ms: Number((process.hrtime.bigint() - started) / 1_000_000n),
        user: res.locals.user?.id,
      });
    });
    next();
  });

  app.use('/api', requireJsonForMutations, authenticate(ctx.auth));
  app.use('/api', publicRoutes(ctx));
  app.use('/api/auth', authRoutes(ctx));
  app.use('/api/student', requireRole('student'), studentRoutes(ctx));
  app.use('/api/institution', requireRole('institution_admin'), institutionRoutes(ctx));
  app.use('/api/audit', requireRole('auditor', 'institution_admin'), auditRoutes(ctx));
  app.post('/api/dev/reset', requireRole('institution_admin'), async (_req, res) => {
    if (!ctx.config.allowDemoReset) throw forbidden('Demo reset is disabled');
    await resetDemo(ctx);
    logger.warn('Demo data reset', { user: res.locals.user.id });
    res.json({ reset: true });
  });
  app.use('/api', () => {
    throw new AppError(404, 'NOT_FOUND', 'No such API endpoint');
  });

  // Optional single-process deployment: serve the built web app.
  if (ctx.config.webDistDir && fs.existsSync(ctx.config.webDistDir)) {
    const dist = ctx.config.webDistDir;
    app.use(express.static(dist, { index: false, maxAge: '1h' }));
    app.get('/{*splat}', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
  }

  app.use(errorHandler);
  return app;
}
