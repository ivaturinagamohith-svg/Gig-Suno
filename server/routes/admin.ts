import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { pool } from '../db.js';
import { requireOwner } from '../auth-middleware.js';
import { asyncHandler, HttpError, parseBody, routeParam } from '../security.js';
import { getGrievanceDetails, listAdminGrievances } from '../repository.js';
import {
  adminGrievanceUpdateSchema,
  externalResponseSchema,
  noteSchema,
  resolutionRecordSchema,
  submissionSchema,
} from '../validation.js';

const router = Router();
router.use(requireOwner);

function csvCell(value: unknown): string {
  let text = value === null || value === undefined ? '' : String(value);
  if (/^[\t\r ]*[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

async function writeAudit(
  client: { query: (sql: string, values?: unknown[]) => Promise<unknown> },
  adminId: string,
  action: string,
  grievanceId: string | null,
  details: Record<string, unknown> = {},
): Promise<void> {
  await client.query(
    `INSERT INTO admin_audit_log (id, admin_id, action, grievance_id, details)
     VALUES ($1, $2, $3, $4, $5)`,
    [randomUUID(), adminId, action, grievanceId, JSON.stringify(details)],
  );
}

router.get('/overview', asyncHandler(async (_req, res) => {
  const [workerCount, statusCount, platformCount] = await Promise.all([
    pool.query('SELECT count(*)::int AS count FROM workers'),
    pool.query('SELECT status, count(*)::int AS count FROM grievances GROUP BY status'),
    pool.query('SELECT platform, count(*)::int AS count FROM grievances GROUP BY platform ORDER BY platform'),
  ]);
  const statusTotals = Object.fromEntries(statusCount.rows.map((row) => [row.status, row.count]));
  const totalGrievances = Object.values(statusTotals).reduce((sum: number, count) => sum + Number(count), 0);
  res.json({
    totalWorkers: workerCount.rows[0].count,
    totalGrievances,
    byStatus: statusTotals,
    byPlatform: Object.fromEntries(platformCount.rows.map((row) => [row.platform, row.count])),
  });
}));

router.get('/workers', asyncHandler(async (req, res) => {
  const search = typeof req.query.search === 'string' ? req.query.search.slice(0, 120) : '';
  const result = await pool.query(
    `SELECT w.id, w.full_name, w.phone, w.email, w.preferred_languages,
            w.work_platforms, w.other_platform_name, w.work_type, w.created_at,
            count(g.id)::int AS grievance_count
     FROM workers w
     LEFT JOIN grievances g ON g.worker_id = w.id
     WHERE ($1 = '' OR w.full_name ILIKE $2 OR w.phone ILIKE $2 OR w.email ILIKE $2)
     GROUP BY w.id
     ORDER BY w.created_at DESC LIMIT 250`,
    [search, `%${search}%`],
  );
  res.json({
    workers: result.rows.map((row) => ({
      id: row.id,
      fullName: row.full_name,
      phone: row.phone,
      email: row.email,
      preferredLanguages: row.preferred_languages,
      workPlatforms: row.work_platforms,
      otherPlatformName: row.other_platform_name,
      workType: row.work_type,
      createdAt: new Date(row.created_at).toISOString(),
      grievanceCount: row.grievance_count,
    })),
  });
}));

router.get('/grievances', asyncHandler(async (req, res) => {
  const filters = {
    search: typeof req.query.search === 'string' ? req.query.search : undefined,
    platform: typeof req.query.platform === 'string' ? req.query.platform : undefined,
    category: typeof req.query.category === 'string' ? req.query.category : undefined,
    status: typeof req.query.status === 'string' ? req.query.status : undefined,
    from: typeof req.query.from === 'string' ? req.query.from : undefined,
    to: typeof req.query.to === 'string' ? req.query.to : undefined,
    sort: req.query.sort === 'oldest' || req.query.sort === 'amount_desc' ? req.query.sort : 'newest',
  } as const;
  const grievances = await listAdminGrievances(filters);
  res.json({ grievances });
}));

router.get('/grievances/:id', asyncHandler(async (req, res) => {
  const grievanceId = routeParam(req.params.id);
  const details = await getGrievanceDetails(grievanceId, { includeInternal: true });
  if (!details) throw new HttpError(404, 'Grievance not found.');
  res.json(details);
}));

router.patch('/grievances/:id', asyncHandler(async (req, res) => {
  const grievanceId = routeParam(req.params.id);
  const input = parseBody(adminGrievanceUpdateSchema, req.body);
  if (!Object.values(input).some((value) => value !== undefined)) {
    throw new HttpError(400, 'Provide at least one field to update.');
  }
  if (input.status && !['Received by GigSuno', 'Under Admin Review', 'Additional Information Required', 'Ready for External Submission'].includes(input.status)) {
    throw new HttpError(400, 'Use the external submission, response, and worker confirmation workflows for this status.');
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const current = await client.query('SELECT status, priority FROM grievances WHERE id = $1 FOR UPDATE', [grievanceId]);
    if (!current.rowCount) throw new HttpError(404, 'Grievance not found.');
    const transitions: Record<string, string[]> = {
      'Received by GigSuno': ['Under Admin Review'],
      'Under Admin Review': ['Ready for External Submission', 'Additional Information Required'],
      'Ready for External Submission': ['Under Admin Review'],
      'Additional Information Required': ['Under Admin Review'],
      'External Response Received': ['Under Admin Review'],
    };
    if (
      input.status &&
      input.status !== current.rows[0].status &&
      !transitions[current.rows[0].status]?.includes(input.status)
    ) {
      throw new HttpError(409, 'That status transition is not available for this grievance.', 'INVALID_STATUS_TRANSITION');
    }

    const values: unknown[] = [grievanceId];
    const assignments: string[] = [];
    for (const [field, column, value] of [
      ['status', 'status', input.status],
      ['priority', 'priority', input.priority],
      ['category', 'category', input.category],
      ['englishComplaint', 'english_complaint', input.englishComplaint],
      ['translatedComplaint', 'translated_complaint', input.translatedComplaint],
    ] as const) {
      if (value !== undefined) {
        values.push(value);
        assignments.push(`${column} = $${values.length}`);
      }
    }

    if (assignments.length) {
      assignments.push('updated_at = now()');
      await client.query(`UPDATE grievances SET ${assignments.join(', ')} WHERE id = $1`, values);
    }

    const newStatus = input.status || current.rows[0].status;
    if (input.status && input.status !== current.rows[0].status) {
      const eventDescription = newStatus === 'Additional Information Required'
        ? input.infoRequestNote
          ? `Additional information requested: ${input.infoRequestNote}`
          : 'Additional information requested during owner review.'
        : `Grievance status updated to ${newStatus}.`;
      await client.query(
        `INSERT INTO grievance_events (id, grievance_id, event_type, description, visibility, actor_type)
         VALUES ($1, $2, $3, $4, 'worker', 'owner')`,
        [randomUUID(), grievanceId, newStatus, eventDescription],
      );
    }
    await writeAudit(client, req.session.identity!.id, 'grievance.updated', grievanceId, input);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }

  const details = await getGrievanceDetails(grievanceId, { includeInternal: true });
  res.json(details);
}));

router.post('/grievances/:id/notes', asyncHandler(async (req, res) => {
  const grievanceId = routeParam(req.params.id);
  const input = parseBody(noteSchema, req.body);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const exists = await client.query('SELECT 1 FROM grievances WHERE id = $1 FOR UPDATE', [grievanceId]);
    if (!exists.rowCount) throw new HttpError(404, 'Grievance not found.');
    await client.query(
      'INSERT INTO admin_notes (id, grievance_id, admin_id, note) VALUES ($1, $2, $3, $4)',
      [randomUUID(), grievanceId, req.session.identity!.id, input.note],
    );
    await client.query(
      `INSERT INTO grievance_events (id, grievance_id, event_type, description, visibility, actor_type)
       VALUES ($1, $2, 'internal_note', 'An internal note was added.', 'internal', 'owner')`,
      [randomUUID(), grievanceId],
    );
    await writeAudit(client, req.session.identity!.id, 'grievance.note_added', grievanceId);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
  res.status(201).json({ ok: true });
}));

router.post('/grievances/:id/submissions', asyncHandler(async (req, res) => {
  const grievanceId = routeParam(req.params.id);
  const input = parseBody(submissionSchema, req.body);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await client.query(
      'SELECT platform, status FROM grievances WHERE id = $1 FOR UPDATE',
      [grievanceId],
    );
    if (!result.rowCount) throw new HttpError(404, 'Grievance not found.');
    if (!['Ready for External Submission', 'Under Admin Review'].includes(result.rows[0].status)) {
      throw new HttpError(409, 'Review and prepare the grievance before recording an external submission.');
    }
    await client.query(
      `INSERT INTO external_submissions (
        id, grievance_id, platform, ticket_id, submission_date, submission_method,
        submission_notes, confirmation_reference, confirmed_by_admin
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [
        randomUUID(),
        grievanceId,
        result.rows[0].platform,
        input.ticketId || null,
        input.submissionDate,
        input.submissionMethod,
        input.notes || null,
        input.confirmationReference || null,
        req.session.identity!.id,
      ],
    );
    await client.query(
      "UPDATE grievances SET status = 'Submitted to External Platform', updated_at = now() WHERE id = $1",
      [grievanceId],
    );
    await client.query(
      `INSERT INTO grievance_events (id, grievance_id, event_type, description, visibility, actor_type)
       VALUES ($1,$2,'Submitted to External Platform',$3,'worker','owner')`,
      [
        randomUUID(),
        grievanceId,
        `Owner confirmed a completed submission through ${input.submissionMethod}.${input.ticketId ? ` Ticket ID: ${input.ticketId}.` : ''}`,
      ],
    );
    await writeAudit(client, req.session.identity!.id, 'external_submission.recorded', grievanceId, {
      method: input.submissionMethod,
      ticketId: input.ticketId || null,
      submissionDate: input.submissionDate,
    });
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
  res.status(201).json(await getGrievanceDetails(grievanceId, { includeInternal: true }));
}));

router.post('/grievances/:id/responses', asyncHandler(async (req, res) => {
  const grievanceId = routeParam(req.params.id);
  const input = parseBody(externalResponseSchema, req.body);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const current = await client.query(
      `SELECT g.status
       FROM grievances g
       WHERE g.id = $1
         AND EXISTS (SELECT 1 FROM external_submissions s WHERE s.grievance_id = g.id)
       FOR UPDATE`,
      [grievanceId],
    );
    if (!current.rowCount) throw new HttpError(409, 'Record a confirmed external submission before adding a platform response.');
    await client.query(
      `INSERT INTO external_responses (id, grievance_id, admin_id, response_date, summary, status)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [randomUUID(), grievanceId, req.session.identity!.id, input.responseDate, input.summary, input.status],
    );
    await client.query(
      'UPDATE grievances SET status = $2, updated_at = now() WHERE id = $1',
      [grievanceId, input.status],
    );
    await client.query(
      `INSERT INTO grievance_events (id, grievance_id, event_type, description, visibility, actor_type)
       VALUES ($1,$2,$3,$4,'worker','owner')`,
      [randomUUID(), grievanceId, input.status, `Owner recorded an external response dated ${input.responseDate}: ${input.summary}`],
    );
    await writeAudit(client, req.session.identity!.id, 'external_response.recorded', grievanceId, input);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
  res.status(201).json(await getGrievanceDetails(grievanceId, { includeInternal: true }));
}));

router.post('/grievances/:id/resolution', asyncHandler(async (req, res) => {
  const grievanceId = routeParam(req.params.id);
  const input = parseBody(resolutionRecordSchema, req.body);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const grievance = await client.query(
      `SELECT g.status FROM grievances g
       WHERE g.id = $1
         AND EXISTS (SELECT 1 FROM external_responses r WHERE r.grievance_id = g.id)
       FOR UPDATE`,
      [grievanceId],
    );
    if (!grievance.rowCount) {
      throw new HttpError(409, 'A genuine external response must exist before recording a resolution.');
    }
    await client.query(
      `INSERT INTO resolutions (
        id, grievance_id, outcome, confirmed_amount, response_date, response_summary,
        notes, worker_confirmed, recorded_by_admin
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,false,$8)
      ON CONFLICT (grievance_id) DO UPDATE SET
        outcome = EXCLUDED.outcome,
        confirmed_amount = EXCLUDED.confirmed_amount,
        response_date = EXCLUDED.response_date,
        response_summary = EXCLUDED.response_summary,
        notes = EXCLUDED.notes,
        worker_confirmed = false,
        confirmed_at = NULL,
        recorded_by_admin = EXCLUDED.recorded_by_admin,
        created_at = now()`,
      [
        randomUUID(),
        grievanceId,
        input.outcome,
        input.confirmedAmount,
        input.responseDate,
        input.responseSummary,
        input.notes || null,
        req.session.identity!.id,
      ],
    );
    await client.query(
      "UPDATE grievances SET status = 'Under Admin Review', updated_at = now() WHERE id = $1",
      [grievanceId],
    );
    await client.query(
      `INSERT INTO grievance_events (id, grievance_id, event_type, description, visibility, actor_type)
       VALUES ($1,$2,'Under Admin Review',$3,'worker','owner')`,
      [randomUUID(), grievanceId, 'Owner recorded an external outcome. Waiting for the worker to confirm whether it resolved the grievance.'],
    );
    await writeAudit(client, req.session.identity!.id, 'resolution.recorded_pending_worker', grievanceId, input);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
  res.status(201).json(await getGrievanceDetails(grievanceId, { includeInternal: true }));
}));

router.get('/submissions', asyncHandler(async (_req, res) => {
  const result = await pool.query(
    `SELECT s.id, s.grievance_id, s.platform, s.ticket_id, s.submission_date,
            s.submission_method, s.confirmation_reference, s.created_at,
            w.full_name AS worker_name, g.status
     FROM external_submissions s
     JOIN grievances g ON g.id = s.grievance_id
     JOIN workers w ON w.id = g.worker_id
     ORDER BY s.created_at DESC LIMIT 500`,
  );
  res.json({
    submissions: result.rows.map((row) => ({
      id: row.id,
      grievanceId: row.grievance_id,
      platform: row.platform,
      ticketId: row.ticket_id,
      submissionDate: new Date(row.submission_date).toISOString().slice(0, 10),
      submissionMethod: row.submission_method,
      confirmationReference: row.confirmation_reference,
      createdAt: new Date(row.created_at).toISOString(),
      workerName: row.worker_name,
      status: row.status,
    })),
  });
}));

router.get('/analytics', asyncHandler(async (_req, res) => {
  const [monthly, categories, durations, totals] = await Promise.all([
    pool.query(
      `SELECT to_char(date_trunc('month', created_at), 'YYYY-MM') AS month, count(*)::int AS count
       FROM grievances GROUP BY date_trunc('month', created_at) ORDER BY date_trunc('month', created_at)`,
    ),
    pool.query('SELECT category, count(*)::int AS count FROM grievances GROUP BY category ORDER BY count DESC'),
    pool.query(
      `SELECT avg(extract(epoch FROM (e.created_at - g.created_at)) / 3600)::numeric(10,2) AS avg_hours
       FROM grievances g
       JOIN LATERAL (
         SELECT created_at FROM grievance_events
         WHERE grievance_id = g.id AND event_type = 'Under Admin Review'
         ORDER BY created_at LIMIT 1
       ) e ON true`,
    ),
    pool.query(
      `SELECT count(*)::int AS total,
              count(*) FILTER (WHERE status = 'Resolved')::int AS resolved,
              count(*) FILTER (WHERE status IN ('Draft','Received by GigSuno','Under Admin Review','Additional Information Required','Ready for External Submission','Submitted to External Platform','Awaiting External Response','Escalation Prepared'))::int AS pending
       FROM grievances`,
    ),
  ]);
  const total = totals.rows[0].total as number;
  const resolved = totals.rows[0].resolved as number;
  res.json({
    total,
    resolved,
    pending: totals.rows[0].pending,
    resolutionRate: total === 0 ? 0 : Number(((resolved / total) * 100).toFixed(2)),
    monthly: monthly.rows,
    categories: categories.rows,
    averageInternalReviewHours: durations.rows[0].avg_hours === null ? null : Number(durations.rows[0].avg_hours),
  });
}));

router.get('/export.csv', asyncHandler(async (_req, res) => {
  const result = await pool.query(
    `SELECT g.id, w.full_name, w.phone, g.platform, g.category, g.disputed_amount,
            g.incident_date, g.status, g.created_at
     FROM grievances g JOIN workers w ON w.id = g.worker_id
     ORDER BY g.created_at DESC`,
  );
  const header = ['Grievance ID', 'Worker Name', 'Phone', 'Platform', 'Category', 'Disputed Amount', 'Incident Date', 'Status', 'Created At'];
  const rows = result.rows.map((row) => [
    row.id,
    row.full_name,
    row.phone,
    row.platform,
    row.category,
    row.disputed_amount,
    row.incident_date ? new Date(row.incident_date).toISOString().slice(0, 10) : '',
    row.status,
    new Date(row.created_at).toISOString(),
  ]);
  const csv = [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="gigsuno-grievances.csv"');
  res.setHeader('Cache-Control', 'private, no-store');
  res.send(`\uFEFF${csv}`);
}));

export default router;
