require('dotenv/config');

const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { unlink } = require('node:fs/promises');
const { Pool } = require('pg');

const API_URL = process.env.GIGSUNO_API_URL || 'http://localhost:3000';
const API_ORIGIN = new URL(API_URL).origin;
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const TEST_OWNER_EMAIL = process.env.TEST_OWNER_EMAIL;
const TEST_OWNER_PASSWORD = process.env.TEST_OWNER_PASSWORD;

function requireTestConfig() {
  if (!TEST_DATABASE_URL || !process.env.DATABASE_URL) {
    throw new Error('Set DATABASE_URL and TEST_DATABASE_URL in the environment before running API integration tests.');
  }
  const testDatabaseName = new URL(TEST_DATABASE_URL).pathname.slice(1);
  const appDatabaseName = new URL(process.env.DATABASE_URL).pathname.slice(1);
  if (!/(^|[_-])test($|[_-])/i.test(testDatabaseName)) {
    throw new Error('TEST_DATABASE_URL must point to a database whose name includes "test".');
  }
  if (appDatabaseName !== testDatabaseName) {
    throw new Error('DATABASE_URL and TEST_DATABASE_URL must point to the same test database.');
  }
  if (!TEST_OWNER_EMAIL || !TEST_OWNER_PASSWORD) {
    throw new Error('Set TEST_OWNER_EMAIL and TEST_OWNER_PASSWORD to an owner provisioned in the test database.');
  }
}

function sessionCookie(response) {
  const cookie = response.headers.get('set-cookie') || '';
  const match = cookie.match(/gigsuno\.sid=[^;]+/);
  assert.ok(match, 'authentication response should set the server-side session cookie');
  return match[0];
}

async function request(path, { cookie, origin = API_ORIGIN, ...options } = {}) {
  const headers = new Headers(options.headers || {});
  if (origin) headers.set('Origin', origin);
  if (cookie) headers.set('Cookie', cookie);

  let body = options.body;
  if (body && !(body instanceof FormData) && typeof body !== 'string') {
    headers.set('Content-Type', 'application/json');
    body = JSON.stringify(body);
  }

  const response = await fetch(new URL(path, API_URL), { ...options, headers, body });
  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json() : null;
  return { response, data };
}

function newWorker(suffix) {
  const phone = `${6 + Math.floor(Math.random() * 4)}${randomBytes(4).toString('hex').replace(/\D/g, '').padEnd(9, '0').slice(0, 9)}`;
  return {
    fullName: `GigSuno API Test ${suffix}`,
    phone,
    email: `api-test-${suffix}-${randomBytes(5).toString('hex')}@example.test`,
    password: `Test-${randomBytes(12).toString('hex')}!`,
    preferredLanguages: ['en'],
    workPlatforms: ['Swiggy'],
    workType: 'Food delivery',
  };
}

async function main() {
  requireTestConfig();

  const pool = new Pool({ connectionString: TEST_DATABASE_URL });
  const workerIds = [];
  const ownerIds = [];
  let firstWorkerCookie;
  let secondWorkerCookie;
  let grievanceId;
  let evidenceId;

  try {
    const health = await request('/api/health');
    assert.equal(health.response.status, 200, 'API health endpoint should be available');

    const anonymousWorkerCases = await request('/api/workers/grievances');
    assert.equal(anonymousWorkerCases.response.status, 401);
    const anonymousAdmin = await request('/api/admin/overview');
    assert.equal(anonymousAdmin.response.status, 401);
    const missingOrigin = await request('/api/auth/register', {
      method: 'POST',
      origin: null,
      body: {},
    });
    assert.equal(missingOrigin.response.status, 403);
    console.log('PASS: private endpoints require a session and mutating requests require an allowed origin');

    const invalidRegistration = await request('/api/auth/register', {
      method: 'POST',
      body: { ...newWorker('invalid'), phone: '+91 1234567890' },
    });
    assert.equal(invalidRegistration.response.status, 400);
    assert.match(invalidRegistration.data.error, /^phone:/);

    const firstWorker = newWorker('one');
    const firstPhone = firstWorker.phone;
    firstWorker.phone = `+91 ${firstPhone}`;
    const firstRegistration = await request('/api/auth/register', {
      method: 'POST',
      body: firstWorker,
    });
    assert.equal(firstRegistration.response.status, 201, JSON.stringify(firstRegistration.data));
    assert.equal(firstRegistration.data.user.phone, firstPhone);
    firstWorkerCookie = sessionCookie(firstRegistration.response);
    workerIds.push(firstRegistration.data.user.id);

    const formattedPhoneLogin = await request('/api/auth/login', {
      method: 'POST',
      body: { identifier: `+91 ${firstPhone}`, password: firstWorker.password },
    });
    assert.equal(formattedPhoneLogin.response.status, 200);
    assert.equal(formattedPhoneLogin.data.user.id, firstRegistration.data.user.id);
    sessionCookie(formattedPhoneLogin.response);

    const secondRegistration = await request('/api/auth/register', {
      method: 'POST',
      body: newWorker('two'),
    });
    assert.equal(secondRegistration.response.status, 201, JSON.stringify(secondRegistration.data));
    secondWorkerCookie = sessionCookie(secondRegistration.response);
    workerIds.push(secondRegistration.data.user.id);
    console.log('PASS: +91 mobile values normalize on registration and sign-in; invalid fields are identified');
    console.log('PASS: worker registration creates separate authenticated sessions');

    const workerOneAdminRequest = await request('/api/admin/overview', { cookie: firstWorkerCookie });
    assert.equal(workerOneAdminRequest.response.status, 403);

    const createCase = await request('/api/workers/grievances', {
      method: 'POST',
      cookie: firstWorkerCookie,
      body: {
        platform: 'Swiggy',
        category: 'Payment issue',
        incidentDate: '2025-01-02',
        referenceId: 'API-TEST-ORDER',
        disputedAmount: 350,
        description: 'Integration test grievance; no external submission is made.',
        workerArgument: 'Created only for isolated API testing.',
        requestedResolution: 'Review the test grievance.',
        preferredLanguage: 'en',
        clientCaseReference: 'GS-2099-12',
        englishComplaint: 'Test case GS-2099-12',
      },
    });
    assert.equal(createCase.response.status, 201, JSON.stringify(createCase.data));
    grievanceId = createCase.data.grievance.id;
    assert.notEqual(grievanceId, 'GS-2099-12', 'the server should assign the persisted case ID');
    assert.match(createCase.data.grievance.englishComplaint, new RegExp(grievanceId));

    const anotherWorkersCase = await request(`/api/workers/grievances/${encodeURIComponent(grievanceId)}`, {
      cookie: secondWorkerCookie,
    });
    assert.equal(anotherWorkersCase.response.status, 404);
    const workerOneCases = await request('/api/workers/grievances', { cookie: firstWorkerCookie });
    assert.equal(workerOneCases.response.status, 200);
    assert.ok(workerOneCases.data.grievances.some((grievance) => grievance.id === grievanceId));
    console.log('PASS: grievance records are isolated to the owning worker');

    const form = new FormData();
    form.set('category', 'Incident Evidence');
    form.set(
      'file',
      new Blob([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/r3sAAAAASUVORK5CYII=', 'base64')], {
        type: 'image/png',
      }),
      'test-evidence.png',
    );
    const upload = await request(`/api/workers/grievances/${encodeURIComponent(grievanceId)}/evidence`, {
      method: 'POST',
      cookie: firstWorkerCookie,
      body: form,
    });
    assert.equal(upload.response.status, 201, JSON.stringify(upload.data));
    evidenceId = upload.data.attachment.id;

    const anonymousEvidence = await request(`/api/evidence/${encodeURIComponent(evidenceId)}`);
    assert.equal(anonymousEvidence.response.status, 401);
    const otherWorkerEvidence = await request(`/api/evidence/${encodeURIComponent(evidenceId)}`, {
      cookie: secondWorkerCookie,
    });
    assert.equal(otherWorkerEvidence.response.status, 404);
    const ownerLogin = await request('/api/auth/admin/login', {
      method: 'POST',
      body: { email: TEST_OWNER_EMAIL, password: TEST_OWNER_PASSWORD },
    });
    assert.equal(ownerLogin.response.status, 200, JSON.stringify(ownerLogin.data));
    const ownerCookie = sessionCookie(ownerLogin.response);
    ownerIds.push(ownerLogin.data.user.id);
    const ownerEvidence = await request(`/api/evidence/${encodeURIComponent(evidenceId)}`, {
      cookie: ownerCookie,
    });
    assert.equal(ownerEvidence.response.status, 200);
    assert.match(ownerEvidence.response.headers.get('content-type') || '', /image\/png/);
    const ownerCases = await request('/api/admin/grievances', { cookie: ownerCookie });
    assert.equal(ownerCases.response.status, 200);
    assert.ok(ownerCases.data.grievances.some((grievance) => grievance.id === grievanceId));
    console.log('PASS: evidence is private to its worker and the authenticated owner');
  } finally {
    try {
      if (workerIds.length || ownerIds.length) {
        const sessionIds = [...workerIds, ...ownerIds];
        await pool.query(
          `DELETE FROM sessions
           WHERE sess -> 'identity' ->> 'id' = ANY($1::text[])`,
          [sessionIds],
        );
      }
      if (workerIds.length) {
        const evidence = await pool.query(
          `SELECT e.storage_path
           FROM evidence e
           JOIN grievances g ON g.id = e.grievance_id
           WHERE g.worker_id = ANY($1::uuid[])`,
          [workerIds],
        );
        await Promise.all(evidence.rows.map(({ storage_path }) => unlink(storage_path).catch((error) => {
          if (error.code !== 'ENOENT') throw error;
        })));
        await pool.query('DELETE FROM workers WHERE id = ANY($1::uuid[])', [workerIds]);
      }
    } finally {
      await pool.end();
    }
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
