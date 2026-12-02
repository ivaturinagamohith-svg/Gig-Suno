import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { pool, migrateDatabase } from '../db.js';
import { HttpError } from '../security.js';

async function createOwner(): Promise<void> {
  const email = process.env.OWNER_EMAIL?.trim().toLowerCase();
  const password = process.env.OWNER_PASSWORD;
  if (!email || !password) {
    throw new Error('OWNER_EMAIL and OWNER_PASSWORD must be set in the private environment before initialization.');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('OWNER_EMAIL must be a valid email address.');
  }
  if (password.length < 14 || Buffer.byteLength(password, 'utf8') > 72) {
    throw new Error('OWNER_PASSWORD must be at least 14 characters and no more than 72 UTF-8 bytes.');
  }

  await migrateDatabase();
  const existing = await pool.query('SELECT count(*)::int AS count FROM admins WHERE role = $1', ['owner']);
  if (existing.rows[0].count > 0) {
    throw new HttpError(409, 'An owner administrator already exists. Public owner registration is disabled.');
  }

  const passwordHash = await bcrypt.hash(password, 12);
  await pool.query(
    'INSERT INTO admins (id, email, password_hash, role) VALUES ($1, $2, $3, $4)',
    [randomUUID(), email, passwordHash, 'owner'],
  );
  console.log(`Owner administrator initialized for ${email}. Password was not printed.`);
}

void createOwner()
  .catch((error: unknown) => {
    console.error('Owner initialization failed:', error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
