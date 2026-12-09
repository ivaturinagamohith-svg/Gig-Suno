import { randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import { extname, resolve } from 'node:path';
import { Router } from 'express';
import multer from 'multer';
import { fileTypeFromBuffer } from 'file-type';
import { pool } from '../db.js';
import { requireWorker } from '../auth-middleware.js';
import { config } from '../config.js';
import { asyncHandler, HttpError, parseBody, routeParam } from '../security.js';
import { getGrievanceDetails, listWorkerGrievances } from '../repository.js';
import {
  grievanceCreateSchema,
  grievanceUpdateSchema,
  evidenceCategorySchema,
  workerProfileSchema,
  workerResolutionConfirmSchema,
} from '../validation.js';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxUploadBytes, files: 1 },
});
const acceptedMimeTypes = new Set(['image/jpeg', 'image/png', 'application/pdf']);
const acceptedExtensions = new Set(['.jpg', '.jpeg', '.png', '.pdf']);

router.use(requireWorker);

router.get('/me', asyncHandler(async (req, res) => {
  const result = await pool.query(
    `SELECT id, full_name, phone, email, preferred_languages, work_platforms,
            other_platform_name, work_type, created_at
     FROM workers WHERE id = $1`,
    [req.session.identity!.id],
  );
  if (!result.rowCount) throw new HttpError(404, 'Worker profile not found.');
  const row = result.rows[0];
  res.json({
    worker: {
      id: row.id,
      fullName: row.full_name,
      phone: row.phone,
      email: row.email,
      preferredLanguages: row.preferred_languages,
      workPlatforms: row.work_platforms,
      otherPlatformName: row.other_platform_name,
      workType: row.work_type,
      createdAt: new Date(row.created_at).toISOString(),
    },
  });
}));

router.patch('/me', asyncHandler(async (req, res) => {
  const input = parseBody(workerProfileSchema, req.body);
  try {
    const result = await pool.query(
      `UPDATE workers
       SET full_name = $2, email = $3, preferred_languages = $4, work_platforms = $5,
           other_platform_name = $6, work_type = $7, updated_at = now()
       WHERE id = $1
       RETURNING id, full_name, phone, email, preferred_languages, work_platforms,
                 other_platform_name, work_type, created_at`,
      [
        req.session.identity!.id,
        input.fullName,
        input.email?.trim().toLowerCase() || null,
        input.preferredLanguages,
        input.workPlatforms,
        input.workPlatforms.includes('Other') ? input.otherPlatformName?.trim() || null : null,
        input.workType,
      ],
    );
    if (!result.rowCount) throw new HttpError(404, 'Worker profile not found.');
    const row = result.rows[0];
    res.json({
      worker: {
        id: row.id,
        fullName: row.full_name,
        phone: row.phone,
        email: row.email,
        preferredLanguages: row.preferred_languages,
        workPlatforms: row.work_platforms,
        otherPlatformName: row.other_platform_name,
        workType: row.work_type,
        createdAt: new Date(row.created_at).toISOString(),
      },
    });
  } catch (error) {
    if (typeof error === 'object' && error && 'code' in error && error.code === '23505') {
      throw new HttpError(409, 'That email is already used by another worker.', 'EMAIL_EXISTS');
    }
    throw error;
  }
}));

router.get('/grievances', asyncHandler(async (req, res) => {
  const complaints = await listWorkerGrievances(req.session.identity!.id);
  res.json({ grievances: complaints });
}));

router.post('/grievances', asyncHandler(async (req, res) => {
  const input = parseBody(grievanceCreateSchema, req.body);
  const workerId = req.session.identity!.id;
  const sequence = await pool.query<{ next_id: string }>(
    "SELECT nextval('grievance_number_seq') AS next_id",
  );
  const id = `GS-${new Date().getFullYear()}-${sequence.rows[0].next_id.padStart(6, '0')}`;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      `INSERT INTO grievances (
        id, worker_id, platform, category, incident_date, reference_id, disputed_amount,
        description, worker_argument, requested_resolution, preferred_language,
        english_complaint, translated_complaint, status
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'Draft')`,
      [
        id,
        workerId,
        input.platform,
        input.category,
        input.incidentDate || null,
        input.referenceId || null,
        input.disputedAmount ?? null,
        input.description,
        input.workerArgument || null,
        input.requestedResolution || null,
        input.preferredLanguage,
        input.clientCaseReference
          ? (input.englishComplaint || '').split(input.clientCaseReference).join(id)
          : input.englishComplaint || '',
        input.clientCaseReference
          ? (input.translatedComplaint || '').split(input.clientCaseReference).join(id)
          : input.translatedComplaint || '',
      ],
    );
    await client.query(
      `INSERT INTO grievance_events (id, grievance_id, event_type, description, visibility, actor_type)
       VALUES ($1, $2, 'Draft', 'Draft prepared by worker in GigSuno.', 'worker', 'worker')`,
      [randomUUID(), id],
    );
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }

  const details = await getGrievanceDetails(id, { workerId });
  res.status(201).json({ grievance: details?.complaint });
}));

router.get('/grievances/:id', asyncHandler(async (req, res) => {
  const grievanceId = routeParam(req.params.id);
  const details = await getGrievanceDetails(grievanceId, { workerId: req.session.identity!.id });
  if (!details) throw new HttpError(404, 'Grievance not found.');
  res.json({ grievance: details.complaint });
}));

router.patch('/grievances/:id', asyncHandler(async (req, res) => {
  const grievanceId = routeParam(req.params.id);
  const input = parseBody(grievanceUpdateSchema, req.body);
  const current = await pool.query(
    'SELECT status FROM grievances WHERE id = $1 AND worker_id = $2',
    [grievanceId, req.session.identity!.id],
  );
  if (!current.rowCount) throw new HttpError(404, 'Grievance not found.');
  if (current.rows[0].status !== 'Draft') {
    throw new HttpError(409, 'Only a draft can be edited by its worker.', 'DRAFT_LOCKED');
  }

  const fields: Array<[string, unknown]> = [
    ['platform', input.platform],
    ['category', input.category],
    ['incident_date', input.incidentDate],
    ['reference_id', input.referenceId],
    ['disputed_amount', input.disputedAmount],
    ['description', input.description],
    ['worker_argument', input.workerArgument],
    ['requested_resolution', input.requestedResolution],
    ['preferred_language', input.preferredLanguage],
    ['english_complaint', input.englishComplaint],
    ['translated_complaint', input.translatedComplaint],
  ];
  const updates = fields.filter(([, value]) => value !== undefined);
  if (!updates.length) throw new HttpError(400, 'No grievance fields were provided.');

  const values: unknown[] = [grievanceId, req.session.identity!.id];
  const assignments = updates.map(([column, value]) => {
    values.push(value);
    return `${column} = $${values.length}`;
  });
  await pool.query(
    `UPDATE grievances SET ${assignments.join(', ')}, updated_at = now()
     WHERE id = $1 AND worker_id = $2`,
    values,
  );
  const details = await getGrievanceDetails(grievanceId, { workerId: req.session.identity!.id });
  res.json({ grievance: details?.complaint });
}));

router.post('/grievances/:id/submit', asyncHandler(async (req, res) => {
  const grievanceId = routeParam(req.params.id);
  const workerId = req.session.identity!.id;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const grievance = await client.query(
      'SELECT status FROM grievances WHERE id = $1 AND worker_id = $2 FOR UPDATE',
      [grievanceId, workerId],
    );
    if (!grievance.rowCount) throw new HttpError(404, 'Grievance not found.');
    if (grievance.rows[0].status !== 'Draft') {
      throw new HttpError(409, 'Only a draft can be submitted to GigSuno.', 'INVALID_STATUS');
    }
    await client.query(
      "UPDATE grievances SET status = 'Received by GigSuno', updated_at = now() WHERE id = $1",
      [grievanceId],
    );
    await client.query(
      `INSERT INTO grievance_events (id, grievance_id, event_type, description, visibility, actor_type)
       VALUES ($1, $2, 'Received by GigSuno', 'Worker submitted this grievance to GigSuno for owner review. This does not submit it to the external platform.', 'worker', 'worker')`,
      [randomUUID(), grievanceId],
    );
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
  const details = await getGrievanceDetails(grievanceId, { workerId });
  res.json({ grievance: details?.complaint });
}));

router.post('/grievances/:id/confirm-resolution', asyncHandler(async (req, res) => {
  const grievanceId = routeParam(req.params.id);
  const input = parseBody(workerResolutionConfirmSchema, req.body);
  const workerId = req.session.identity!.id;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await client.query(
      `SELECT r.id, g.status
       FROM resolutions r JOIN grievances g ON g.id = r.grievance_id
       WHERE r.grievance_id = $1 AND g.worker_id = $2
       FOR UPDATE OF r, g`,
      [grievanceId, workerId],
    );
    if (!result.rowCount) throw new HttpError(404, 'No resolution record is available for this grievance.');
    const status = input.confirmed ? 'Resolved' : 'Under Admin Review';
    await client.query(
      `UPDATE resolutions SET worker_confirmed = $2, confirmed_at = CASE WHEN $2 THEN now() ELSE NULL END
       WHERE id = $1`,
      [result.rows[0].id, input.confirmed],
    );
    await client.query(
      'UPDATE grievances SET status = $2, updated_at = now() WHERE id = $1',
      [grievanceId, status],
    );
    await client.query(
      `INSERT INTO grievance_events (id, grievance_id, event_type, description, visibility, actor_type)
       VALUES ($1, $2, $3, $4, 'worker', 'worker')`,
      [
        randomUUID(),
        grievanceId,
        status,
        input.confirmed
          ? 'Worker confirmed the recorded resolution.'
          : `Worker did not confirm the recorded resolution.${input.note ? ` Note: ${input.note}` : ''}`,
      ],
    );
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
  const details = await getGrievanceDetails(grievanceId, { workerId });
  res.json({ grievance: details?.complaint });
}));

router.post('/grievances/:id/evidence', upload.single('file'), asyncHandler(async (req, res) => {
  const grievanceId = routeParam(req.params.id);
  const file = req.file;
  if (!file) throw new HttpError(400, 'Choose a file to upload.');
  const { category } = parseBody(evidenceCategorySchema, req.body);
  const grievanceResult = await pool.query(
    'SELECT id FROM grievances WHERE id = $1 AND worker_id = $2',
    [grievanceId, req.session.identity!.id],
  );
  if (!grievanceResult.rowCount) throw new HttpError(404, 'Grievance not found.');

  const detected = await fileTypeFromBuffer(file.buffer);
  const extension = extname(file.originalname).toLowerCase();
  if (
    !detected ||
    !acceptedMimeTypes.has(detected.mime) ||
    !acceptedExtensions.has(extension) ||
    detected.mime !== file.mimetype
  ) {
    throw new HttpError(415, 'Only valid JPG, PNG, and PDF files are accepted.', 'UNSUPPORTED_FILE');
  }

  const id = randomUUID();
  const storageDir = resolve(config.EVIDENCE_DIR, grievanceId);
  const storagePath = resolve(storageDir, `${id}${detected.ext === 'jpeg' ? '.jpg' : `.${detected.ext}`}`);
  await mkdir(storageDir, { recursive: true, mode: 0o700 });
  await writeFile(storagePath, file.buffer, { flag: 'wx', mode: 0o600 });
  try {
    await pool.query(
      `WITH inserted AS (
         INSERT INTO evidence (id, grievance_id, file_name, file_type, category, file_size, storage_path)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING grievance_id
       )
       UPDATE grievances g SET updated_at = now()
       FROM inserted i WHERE g.id = i.grievance_id`,
      [id, grievanceId, file.originalname.slice(0, 255), detected.mime, category, file.size, storagePath],
    );
  } catch (error) {
    await unlink(storagePath).catch((cleanupError: unknown) => {
      console.error('Unable to remove evidence file after a database error:', cleanupError);
    });
    throw error;
  }
  res.status(201).json({
    attachment: {
      id,
      name: file.originalname,
      size: file.size,
      type: detected.mime,
      uploadedAt: new Date().toISOString(),
      dataUrl: `/api/evidence/${id}`,
    },
  });
}));

router.delete('/evidence/:id', asyncHandler(async (req, res) => {
  const evidenceId = routeParam(req.params.id);
  const client = await pool.connect();
  let storagePath: string | null = null;
  try {
    await client.query('BEGIN');
    const result = await client.query(
      `SELECT e.storage_path
       FROM evidence e JOIN grievances g ON g.id = e.grievance_id
       WHERE e.id = $1 AND g.worker_id = $2
       FOR UPDATE OF e`,
      [evidenceId, req.session.identity!.id],
    );
    if (!result.rowCount) throw new HttpError(404, 'Evidence file not found.');
    storagePath = result.rows[0].storage_path;
    await client.query('DELETE FROM evidence WHERE id = $1', [evidenceId]);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
  if (storagePath) await unlink(storagePath).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== 'ENOENT') throw error;
  });
  res.status(204).end();
}));

export const workerRouter = router;

export const evidenceRouter = Router().get('/:id', asyncHandler(async (req, res) => {
  const evidenceId = routeParam(req.params.id);
  const identity = req.session.identity;
  if (!identity) throw new HttpError(401, 'Please sign in to access evidence.');
  if (identity.role !== 'worker' && identity.role !== 'owner') {
    throw new HttpError(403, 'You do not have permission to access this resource.', 'FORBIDDEN');
  }
  const result = await pool.query(
    `SELECT e.file_name, e.file_type, e.storage_path, g.worker_id
     FROM evidence e JOIN grievances g ON g.id = e.grievance_id
     WHERE e.id = $1`,
    [evidenceId],
  );
  const evidence = result.rows[0];
  if (!evidence || (identity.role === 'worker' && evidence.worker_id !== identity.id)) {
    throw new HttpError(404, 'Evidence file not found.');
  }
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
  res.type(evidence.file_type);
  const disposition = evidence.file_type.startsWith('image/') ? 'inline' : 'attachment';
  res.setHeader(
    'Content-Disposition',
    `${disposition}; filename*=UTF-8''${encodeURIComponent(evidence.file_name)}`,
  );
  const stream = createReadStream(evidence.storage_path);
  stream.on('error', (error) => {
    if (!res.headersSent) res.status(404).json({ error: 'Evidence file not found.' });
    else res.destroy(error);
  });
  stream.pipe(res);
}));
