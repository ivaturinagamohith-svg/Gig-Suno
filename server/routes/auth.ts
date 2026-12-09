import { randomBytes, randomUUID } from 'node:crypto';
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { pool } from '../db.js';
import { asyncHandler, HttpError, parseBody } from '../security.js';
import { ownerLoginSchema, workerLoginSchema, workerRegistrationSchema } from '../validation.js';
import type { AccountRole } from '../session.js';
import { ADMIN_DEMO_IDENTITY } from '../../src/data/adminDemoData.js';

const router = Router();
const dummyPasswordHash = bcrypt.hashSync(randomBytes(32).toString('hex'), 12);

function regenerateSession(req: Express.Request, id: string, role: AccountRole): Promise<void> {
  return new Promise((resolve, reject) => {
    req.session.regenerate((error) => {
      if (error) {
        reject(error);
        return;
      }
      req.session.identity = { id, role };
      req.session.save((saveError) => {
        if (saveError) reject(saveError);
        else resolve();
      });
    });
  });
}

router.get('/me', asyncHandler(async (req, res) => {
  const identity = req.session.identity;
  if (!identity) {
    res.json({ user: null });
    return;
  }

  if (identity.role === 'admin_demo') {
    res.json({
      user: {
        id: identity.id,
        role: 'admin_demo',
        email: ADMIN_DEMO_IDENTITY.email,
        label: ADMIN_DEMO_IDENTITY.label,
      },
    });
    return;
  }

  if (identity.role === 'owner') {
    const result = await pool.query(
      'SELECT id, email, role FROM admins WHERE id = $1',
      [identity.id],
    );
    if (!result.rowCount) {
      req.session.destroy(() => undefined);
      res.json({ user: null });
      return;
    }
    res.json({ user: { ...result.rows[0], role: 'owner' } });
    return;
  }

  const result = await pool.query(
    `SELECT id, full_name, phone, email, preferred_languages, work_platforms,
            other_platform_name, work_type, created_at
     FROM workers WHERE id = $1`,
    [identity.id],
  );
  if (!result.rowCount) {
    req.session.destroy(() => undefined);
    res.json({ user: null });
    return;
  }
  const worker = result.rows[0];
  res.json({
    user: {
      id: worker.id,
      role: 'worker',
      fullName: worker.full_name,
      phone: worker.phone,
      email: worker.email,
      preferredLanguages: worker.preferred_languages,
      workPlatforms: worker.work_platforms,
      otherPlatformName: worker.other_platform_name,
      workType: worker.work_type,
      createdAt: worker.created_at,
    },
  });
}));

router.post('/register', asyncHandler(async (req, res) => {
  const input = parseBody(workerRegistrationSchema, req.body);
  const id = randomUUID();
  const passwordHash = await bcrypt.hash(input.password, 12);
  const email = input.email?.trim().toLowerCase() || null;
  let createdAt: Date;

  try {
    const created = await pool.query<{ created_at: Date }>(
      `INSERT INTO workers
       (id, full_name, phone, email, password_hash, preferred_languages, work_platforms, other_platform_name, work_type)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING created_at`,
      [
        id,
        input.fullName,
        input.phone,
        email,
        passwordHash,
        input.preferredLanguages,
        input.workPlatforms,
        input.workPlatforms.includes('Other') ? input.otherPlatformName?.trim() || null : null,
        input.workType,
      ],
    );
    createdAt = created.rows[0].created_at;
  } catch (error) {
    if (typeof error === 'object' && error && 'code' in error && error.code === '23505') {
      throw new HttpError(409, 'An account already uses that mobile number or email.', 'ACCOUNT_EXISTS');
    }
    throw error;
  }

  await regenerateSession(req, id, 'worker');
  res.status(201).json({
    user: {
      id,
      role: 'worker',
      fullName: input.fullName,
      phone: input.phone,
      email,
      preferredLanguages: input.preferredLanguages,
      workPlatforms: input.workPlatforms,
      otherPlatformName: input.otherPlatformName || null,
      workType: input.workType,
      createdAt: new Date(createdAt).toISOString(),
    },
  });
}));

router.post('/login', asyncHandler(async (req, res) => {
  const input = parseBody(workerLoginSchema, req.body);
  const identifier = input.identifier.trim();
  const result = await pool.query(
    `SELECT id, full_name, phone, email, password_hash, preferred_languages,
            work_platforms, other_platform_name, work_type
     FROM workers
     WHERE phone = $1 OR lower(email) = lower($1)
     LIMIT 1`,
    [identifier],
  );
  const worker = result.rows[0];
  const passwordMatches = await bcrypt.compare(input.password, worker?.password_hash || dummyPasswordHash);
  if (!worker || !passwordMatches) {
    throw new HttpError(401, 'Mobile number/email or password is incorrect.', 'INVALID_CREDENTIALS');
  }

  await regenerateSession(req, worker.id, 'worker');
  res.json({
    user: {
      id: worker.id,
      role: 'worker',
      fullName: worker.full_name,
      phone: worker.phone,
      email: worker.email,
      preferredLanguages: worker.preferred_languages,
      workPlatforms: worker.work_platforms,
      otherPlatformName: worker.other_platform_name,
      workType: worker.work_type,
    },
  });
}));

router.post('/admin/login', asyncHandler(async (req, res) => {
  const input = parseBody(ownerLoginSchema, req.body);
  const result = await pool.query(
    'SELECT id, email, password_hash FROM admins WHERE lower(email) = lower($1) AND role = $2',
    [input.email.trim(), 'owner'],
  );
  const owner = result.rows[0];
  const passwordMatches = await bcrypt.compare(input.password, owner?.password_hash || dummyPasswordHash);
  if (!owner || !passwordMatches) {
    throw new HttpError(401, 'Email or password is incorrect.', 'INVALID_CREDENTIALS');
  }

  await pool.query('UPDATE admins SET last_login_at = now() WHERE id = $1', [owner.id]);
  await regenerateSession(req, owner.id, 'owner');
  res.json({ user: { id: owner.id, role: 'owner', email: owner.email } });
}));

router.post('/admin-demo/login', asyncHandler(async (req, res) => {
  const demoId = `demo-${randomUUID()}`;
  await regenerateSession(req, demoId, 'admin_demo');
  res.json({
    user: {
      id: demoId,
      role: 'admin_demo',
      email: ADMIN_DEMO_IDENTITY.email,
      label: ADMIN_DEMO_IDENTITY.label,
    },
  });
}));

router.post('/logout', asyncHandler(async (req, res) => {
  if (!req.session.identity) {
    res.status(204).end();
    return;
  }
  await new Promise<void>((resolve, reject) => {
    req.session.destroy((error) => error ? reject(error) : resolve());
  });
  res.clearCookie('gigsuno.sid', { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production' });
  res.status(204).end();
}));

export default router;
