import { fileURLToPath } from 'node:url';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet, { type HelmetOptions } from 'helmet';
import { pinoHttp } from 'pino-http';
import { config } from './config.js';
import { pool } from './db/pool.js';
import { ApiError } from './lib/http.js';
import { logger } from './lib/logger.js';
import { optionalAuth } from './middleware/auth.js';
import { errorHandler, notFound } from './middleware/error-handler.js';
import { generalLimiter } from './middleware/rate-limit.js';
import { requestId } from './middleware/request-id.js';
import { trustedOrigin } from './middleware/trusted-origin.js';
import { accountRouter } from './modules/account/account.routes.js';
import { activityRouter } from './modules/activity/activity.routes.js';
import { alertsRouter } from './modules/alerts/alerts.routes.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { escrowsRouter } from './modules/escrows/escrows.routes.js';
import { overviewRouter } from './modules/overview/overview.routes.js';

const DEFAULT_STATIC_DIR = fileURLToPath(new URL('../../dist', import.meta.url));

type ContentSecurityPolicyOptions = Exclude<
  NonNullable<HelmetOptions['contentSecurityPolicy']>,
  boolean
>;

function contentSecurityPolicy(): ContentSecurityPolicyOptions | false {
  if (!config.serveStatic) return false;

  return {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
      imgSrc: ["'self'", 'data:', 'blob:'],
      connectSrc: ["'self'"],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      frameAncestors: ["'none'"],
      formAction: ["'self'"],
    },
  };
}

export function createApp(): express.Express {
  const app = express();

  app.disable('x-powered-by');
  if (config.trustProxy) app.set('trust proxy', 1);

  app.use(requestId);
  app.use(
    pinoHttp({
      logger,
      genReqId: (req) => (req as unknown as express.Request).id,
      autoLogging: {
        ignore: (req) => req.url === '/api/health',
      },
    }),
  );

  app.use(
    helmet({
      contentSecurityPolicy: contentSecurityPolicy(),
      crossOriginEmbedderPolicy: false,
    }),
  );
  app.use(
    cors({
      credentials: true,
      exposedHeaders: ['set-auth-jwt', 'X-Request-Id'],
      origin(origin, callback) {
        if (!origin || config.corsOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new ApiError(403, 'FORBIDDEN', 'Request origin is not allowed'));
      },
    }),
  );

  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: false, limit: '100kb' }));
  app.use(cookieParser());
  app.use(trustedOrigin);
  app.use(generalLimiter);
  app.use(optionalAuth);

  app.get('/api/health', async (_req, res) => {
    try {
      await pool.query('SELECT 1');
      res.json({
        data: {
          status: 'ok',
          db: 'up',
          uptimeSeconds: Math.round(process.uptime() * 10) / 10,
          version: process.env.npm_package_version ?? '0.1.0',
        },
      });
    } catch {
      res.status(503).json({
        data: {
          status: 'error',
          db: 'down',
          uptimeSeconds: Math.round(process.uptime() * 10) / 10,
          version: process.env.npm_package_version ?? '0.1.0',
        },
      });
    }
  });

  app.use('/api/auth', authRouter);
  app.use('/api/overview', overviewRouter);
  app.use('/api/escrows', escrowsRouter);
  app.use('/api/activity', activityRouter);
  app.use('/api/account', accountRouter);
  app.use('/api/alerts', alertsRouter);

  if (config.serveStatic) {
    const staticDir = config.staticDir ?? DEFAULT_STATIC_DIR;
    app.use(express.static(staticDir, { index: false, maxAge: '1h' }));

    // SPA fallback. API paths keep their JSON 404 from notFound below.
    app.use((req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        next();
        return;
      }
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(staticDir, 'index.html'), (error) => {
        if (error) next(error);
      });
    });
  }

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
