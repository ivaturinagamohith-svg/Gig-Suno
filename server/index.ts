import 'dotenv/config';
import './session.js';
import express from 'express';
import session from 'express-session';
import connectPgSimple from 'connect-pg-simple';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import { resolve } from 'node:path';
import { pool, migrateDatabase } from './db.js';
import { config } from './config.js';
import authRouter from './routes/auth.js';
import adminRouter from './routes/admin.js';
import adminDemoRouter from './routes/adminDemo.js';
import { evidenceRouter, workerRouter } from './routes/worker.js';
import { asyncHandler, HttpError, notFound } from './security.js';

const app = express();
const PgSessionStore = connectPgSimple(session);
const allowedOrigins = new Set([config.APP_ORIGIN]);

app.disable('x-powered-by');
app.set('trust proxy', config.trustProxy ? 1 : false);
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      baseUri: ["'self'"],
      objectSrc: ["'none'"],
      frameAncestors: ["'none'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
      imgSrc: ["'self'", 'data:', 'blob:'],
      connectSrc: config.isProduction ? ["'self'"] : ["'self'", 'ws://localhost:3000'],
    },
  },
  crossOriginEmbedderPolicy: false,
}));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false, limit: '1mb' }));
app.use((req, _res, next) => {
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    const origin = req.get('origin');
    if (!origin || !allowedOrigins.has(origin)) {
      next(new HttpError(403, 'Request origin is not allowed.', 'INVALID_ORIGIN'));
      return;
    }
  }
  next();
});

app.use(session({
  name: 'gigsuno.sid',
  secret: config.SESSION_SECRET,
  store: new PgSessionStore({
    pool,
    tableName: 'sessions',
    createTableIfMissing: true,
    pruneSessionInterval: 60 * 15,
  }),
  resave: false,
  saveUninitialized: false,
  rolling: true,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.isProduction ? 'auto' : false,
    maxAge: 8 * 60 * 60 * 1000,
    path: '/',
  },
}));

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Try again later.' },
});

const demoAuthLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many demo session requests. Try again later.' },
});

app.get('/api/health', asyncHandler(async (_req, res) => {
  await pool.query('SELECT 1');
  res.json({ status: 'ok' });
}));
app.use('/api/auth/register', authLimiter);
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/admin/login', authLimiter);
app.use('/api/auth/admin-demo/login', demoAuthLimiter);
app.use('/api/auth', authRouter);
app.use('/api/workers', workerRouter);
app.use('/api/evidence', evidenceRouter);
app.use('/api/admin', adminRouter);
app.use('/api/admin-demo', adminDemoRouter);
app.use('/api', notFound);

if (config.isProduction) {
  const distPath = resolve(process.cwd(), 'dist');
  app.use(express.static(distPath, { index: false, maxAge: '1h' }));
  app.get(/^(?!\/api(?:\/|$)).*/, (_req, res, next) => {
    res.sendFile(resolve(distPath, 'index.html'), (error) => {
      if (error) next(error);
    });
  });
}

app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (error instanceof multer.MulterError) {
    const status = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    res.status(status).json({ error: status === 413 ? 'File exceeds the 10 MB limit.' : 'Invalid upload.' });
    return;
  }
  if (error instanceof HttpError) {
    res.status(error.status).json({ error: error.message, code: error.code });
    return;
  }
  if (typeof error === 'object' && error && 'type' in error) {
    if (error.type === 'entity.too.large') {
      res.status(413).json({ error: 'Request body exceeds the allowed size.' });
      return;
    }
    if (error.type === 'entity.parse.failed') {
      res.status(400).json({ error: 'Request body must contain valid JSON.' });
      return;
    }
  }
  console.error('Unhandled API error:', error);
  res.status(500).json({ error: 'An unexpected server error occurred.' });
});

async function start(): Promise<void> {
  await migrateDatabase();
  const server = app.listen(config.PORT, config.HOST, () => {
    console.log(`GigSuno API listening on ${config.HOST}:${config.PORT}`);
  });

  const shutdown = (signal: string) => {
    console.log(`Received ${signal}; closing server.`);
    server.close((error) => {
      if (error) {
        console.error('Failed to close HTTP server cleanly:', error);
        process.exitCode = 1;
      }
      void pool.end();
    });
  };
  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));
}

void start().catch((error: unknown) => {
  console.error('GigSuno server failed to start:', error);
  process.exitCode = 1;
});
