import assert from 'node:assert/strict';
import express from 'express';
import session from 'express-session';
import authRouter from '../server/routes/auth.js';
import adminRouter from '../server/routes/admin.js';
import adminDemoRouter from '../server/routes/adminDemo.js';
import { evidenceRouter, workerRouter } from '../server/routes/worker.js';
import { HttpError } from '../server/security.js';

function sessionCookie(res: Response): string {
  const cookie = res.headers.get('set-cookie') || '';
  const match = cookie.match(/gigsuno\.sid=[^;]+/);
  assert.ok(match, 'expected session cookie');
  return match[0];
}

async function main() {
  const app = express();
  app.use(express.json());
  app.use(session({
    name: 'gigsuno.sid',
    secret: 'test-session-secret-that-is-over-32-chars-long',
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, sameSite: 'lax', secure: false },
  }));
  app.use('/api/auth', authRouter);
  app.use('/api/workers', workerRouter);
  app.use('/api/evidence', evidenceRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api/admin-demo', adminDemoRouter);
  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    if (err instanceof HttpError) {
      res.status(err.status).json({ error: err.message, code: err.code });
      return;
    }
    res.status(500).json({ error: 'unexpected' });
  });

  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    // 1. Unauthenticated requests to admin-demo must fail with 401
    const unauth = await fetch(`${baseUrl}/api/admin-demo/overview`);
    assert.equal(unauth.status, 401);

    // 2. Start Admin Demo session
    const loginRes = await fetch(`${baseUrl}/api/auth/admin-demo/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    });
    assert.equal(loginRes.status, 200);
    const loginBody = await loginRes.json();
    assert.equal(loginBody.user.role, 'admin_demo');
    const demoCookie = sessionCookie(loginRes);

    // 3. /api/auth/me returns admin_demo
    const meRes = await fetch(`${baseUrl}/api/auth/me`, { headers: { Cookie: demoCookie } });
    assert.equal(meRes.status, 200);
    const meBody = await meRes.json();
    assert.equal(meBody.user.role, 'admin_demo');

    // 4. Isolation: admin_demo CANNOT access real /api/admin/*, /api/workers/*, or /api/evidence/*
    const realAdminOverview = await fetch(`${baseUrl}/api/admin/overview`, { headers: { Cookie: demoCookie } });
    assert.equal(realAdminOverview.status, 403);
    const realAdminCases = await fetch(`${baseUrl}/api/admin/grievances`, { headers: { Cookie: demoCookie } });
    assert.equal(realAdminCases.status, 403);
    const realWorkerCases = await fetch(`${baseUrl}/api/workers/grievances`, { headers: { Cookie: demoCookie } });
    assert.equal(realWorkerCases.status, 403);
    const realEvidence = await fetch(`${baseUrl}/api/evidence/00000000-0000-0000-0000-000000000001`, {
      headers: { Cookie: demoCookie },
    });
    assert.equal(realEvidence.status, 403);
    console.log('PASS: server-side isolation blocks admin_demo from /api/admin/*, /api/workers/*, and /api/evidence/*');

    // 5. Admin demo endpoints work with fictional data
    const overviewRes = await fetch(`${baseUrl}/api/admin-demo/overview`, { headers: { Cookie: demoCookie } });
    assert.equal(overviewRes.status, 200);
    const overview = await overviewRes.json();
    assert.equal(overview.totalWorkers, 5);
    assert.equal(overview.totalGrievances, 6);

    const evidenceRes = await fetch(`${baseUrl}/api/admin-demo/evidence/demo-ev-101`, {
      headers: { Cookie: demoCookie },
    });
    assert.equal(evidenceRes.status, 200);
    assert.match(evidenceRes.headers.get('content-type') || '', /image\/svg\+xml/);

    const csvRes = await fetch(`${baseUrl}/api/admin-demo/export.csv`, { headers: { Cookie: demoCookie } });
    assert.equal(csvRes.status, 200);
    const csvText = await csvRes.text();
    assert.match(csvText, /GS-DEMO-2026-001/);

    // 6. Session-scoped mutation isolation: a second demo session does not see first session's edits
    const patchRes = await fetch(`${baseUrl}/api/admin-demo/grievances/GS-DEMO-2026-001`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: demoCookie },
      body: JSON.stringify({ status: 'Under Admin Review', priority: 'Urgent' }),
    });
    assert.equal(patchRes.status, 200);

    const secondLogin = await fetch(`${baseUrl}/api/auth/admin-demo/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    });
    const secondCookie = sessionCookie(secondLogin);
    const secondDetail = await fetch(`${baseUrl}/api/admin-demo/grievances/GS-DEMO-2026-001`, {
      headers: { Cookie: secondCookie },
    });
    const secondDetailBody = await secondDetail.json();
    assert.equal(secondDetailBody.complaint.status, 'Received by GigSuno');
    console.log('PASS: demo session mutations are isolated per session');

    // 7. Logout clears demo session
    const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { Cookie: demoCookie },
    });
    assert.equal(logoutRes.status, 204);
    const postLogout = await fetch(`${baseUrl}/api/admin-demo/overview`, { headers: { Cookie: demoCookie } });
    assert.equal(postLogout.status, 401);
    console.log('PASS: logout invalidates admin_demo session');
  } finally {
    await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
