import { pool } from './db.js';
import type { ComplaintRecord, ComplaintStatus, SupportedLanguage } from '../src/types/index.js';

const formatDate = (value: Date | string | null): string | undefined => {
  if (!value) return undefined;
  return value instanceof Date ? value.toISOString().slice(0, 10) : String(value).slice(0, 10);
};

const formatMoney = (value: string | number | null): string => {
  if (value === null) return '';
  const amount = Number(value);
  return `₹${amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
};

const complaintStatuses = new Set([
  'Draft',
  'Received by GigSuno',
  'Under Admin Review',
  'Additional Information Required',
  'Ready for External Submission',
  'Submitted to External Platform',
  'Awaiting External Response',
  'External Response Received',
  'Escalation Prepared',
  'Resolved',
  'Rejected / Unresolved',
]);

export interface GrievanceDetails {
  complaint: ComplaintRecord;
  priority: string;
  worker: {
    id: string;
    fullName: string;
    phone: string;
    email: string | null;
    preferredLanguages: string[];
    workPlatforms: string[];
    otherPlatformName: string | null;
    workType: string;
  };
  notes: Array<{ id: string; note: string; createdAt: string; adminEmail: string }>;
  submissions: Array<{
    id: string;
    ticketId: string | null;
    submissionDate: string;
    submissionMethod: string;
    notes: string | null;
    confirmationReference: string | null;
    createdAt: string;
  }>;
  externalResponses: Array<{
    id: string;
    responseDate: string;
    summary: string;
    status: ComplaintStatus;
    createdAt: string;
  }>;
  resolution: null | {
    id: string;
    outcome: string;
    confirmedAmount: number;
    responseDate: string;
    responseSummary: string;
    notes: string | null;
    workerConfirmed: boolean;
    createdAt: string;
  };
}

export async function getGrievanceDetails(
  id: string,
  options: { workerId?: string; includeInternal?: boolean } = {},
): Promise<GrievanceDetails | null> {
  const result = await pool.query(
    `SELECT g.*, w.id AS owner_id, w.full_name, w.phone, w.email, w.preferred_languages,
            w.work_platforms, w.other_platform_name, w.work_type
     FROM grievances g
     JOIN workers w ON w.id = g.worker_id
     WHERE g.id = $1 AND ($2::uuid IS NULL OR g.worker_id = $2)`,
    [id, options.workerId || null],
  );
  const row = result.rows[0];
  if (!row) return null;

  const [evidenceResult, eventsResult, submissionsResult, notesResult, resolutionResult, externalResponsesResult] = await Promise.all([
    pool.query(
      'SELECT id, file_name, file_type, category, file_size, uploaded_at FROM evidence WHERE grievance_id = $1 ORDER BY uploaded_at',
      [id],
    ),
    pool.query(
      `SELECT event_type, description, actor_type, created_at
       FROM grievance_events
       WHERE grievance_id = $1 AND ($2::boolean OR visibility = 'worker')
       ORDER BY created_at`,
      [id, options.includeInternal === true],
    ),
    pool.query(
      `SELECT id, ticket_id, submission_date, submission_method, submission_notes,
              confirmation_reference, created_at
       FROM external_submissions WHERE grievance_id = $1 ORDER BY created_at DESC`,
      [id],
    ),
    options.includeInternal
      ? pool.query(
          `SELECT n.id, n.note, n.created_at, a.email
           FROM admin_notes n JOIN admins a ON a.id = n.admin_id
           WHERE n.grievance_id = $1 ORDER BY n.created_at DESC`,
          [id],
        )
      : Promise.resolve({ rows: [] }),
    pool.query(
      `SELECT id, outcome, confirmed_amount, response_date, response_summary, notes,
              worker_confirmed, created_at
       FROM resolutions WHERE grievance_id = $1`,
      [id],
    ),
    pool.query(
      `SELECT id, response_date, summary, status, created_at
       FROM external_responses WHERE grievance_id = $1 ORDER BY created_at DESC`,
      [id],
    ),
  ]);

  const latestSubmission = submissionsResult.rows[0];
  const rawResolution = resolutionResult.rows[0];
  const attachments = evidenceResult.rows.map((item) => ({
    id: item.id,
    name: item.file_name,
    size: item.file_size,
    type: item.file_type,
    category: item.category,
    uploadedAt: new Date(item.uploaded_at).toISOString(),
    dataUrl: `/api/evidence/${item.id}`,
  }));
  const timeline = eventsResult.rows.map((event) => ({
    status: (complaintStatuses.has(event.event_type) ? event.event_type : row.status) as ComplaintStatus,
    timestamp: new Date(event.created_at).toISOString(),
    note: event.description,
    byWorker: event.actor_type === 'worker',
  }));

  const complaint: ComplaintRecord = {
    id: row.id,
    workerName: row.full_name,
    workerRole: row.work_type,
    platform: row.platform,
    incidentDate: formatDate(row.incident_date) || '',
    orderId: row.reference_id || '',
    category: row.category,
    disputedAmount: formatMoney(row.disputed_amount),
    incidentDescription: row.description,
    workerArgument: row.worker_argument || '',
    requestedResolution: row.requested_resolution || '',
    language: row.preferred_language as SupportedLanguage,
    englishComplaint: row.english_complaint,
    nativeLanguageComplaint: row.translated_complaint,
    status: row.status as ComplaintStatus,
    attachments,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
    timeline,
    tracking: latestSubmission ? {
      ticketId: latestSubmission.ticket_id || undefined,
      submissionDate: formatDate(latestSubmission.submission_date),
      platformName: row.platform,
      supportResponse: undefined,
    } : undefined,
    resolution: rawResolution ? {
      type: rawResolution.outcome,
      recoveredAmount: Number(rawResolution.confirmed_amount),
      recoveredAmountDisplay: formatMoney(rawResolution.confirmed_amount),
      resolutionDate: formatDate(rawResolution.response_date) || '',
      notes: rawResolution.notes || rawResolution.response_summary,
      confirmedByWorker: rawResolution.worker_confirmed,
    } : undefined,
    isDemo: row.is_sample,
  };

  return {
    complaint,
    priority: row.priority,
    worker: {
      id: row.owner_id,
      fullName: row.full_name,
      phone: row.phone,
      email: row.email,
      preferredLanguages: row.preferred_languages,
      workPlatforms: row.work_platforms,
      otherPlatformName: row.other_platform_name,
      workType: row.work_type,
    },
    notes: notesResult.rows.map((note) => ({
      id: note.id,
      note: note.note,
      createdAt: new Date(note.created_at).toISOString(),
      adminEmail: note.email,
    })),
    submissions: submissionsResult.rows.map((submission) => ({
      id: submission.id,
      ticketId: submission.ticket_id,
      submissionDate: formatDate(submission.submission_date) || '',
      submissionMethod: submission.submission_method,
      notes: submission.submission_notes,
      confirmationReference: submission.confirmation_reference,
      createdAt: new Date(submission.created_at).toISOString(),
    })),
    externalResponses: externalResponsesResult.rows.map((response) => ({
      id: response.id,
      responseDate: formatDate(response.response_date) || '',
      summary: response.summary,
      status: response.status as ComplaintStatus,
      createdAt: new Date(response.created_at).toISOString(),
    })),
    resolution: rawResolution ? {
      id: rawResolution.id,
      outcome: rawResolution.outcome,
      confirmedAmount: Number(rawResolution.confirmed_amount),
      responseDate: formatDate(rawResolution.response_date) || '',
      responseSummary: rawResolution.response_summary,
      notes: rawResolution.notes,
      workerConfirmed: rawResolution.worker_confirmed,
      createdAt: new Date(rawResolution.created_at).toISOString(),
    } : null,
  };
}

export async function listWorkerGrievances(workerId: string): Promise<ComplaintRecord[]> {
  const result = await pool.query(
    'SELECT id FROM grievances WHERE worker_id = $1 ORDER BY created_at DESC LIMIT 200',
    [workerId],
  );
  const records = await Promise.all(
    result.rows.map((row) => getGrievanceDetails(row.id, { workerId })),
  );
  return records.flatMap((item) => item ? [item.complaint] : []);
}

export interface AdminGrievanceFilters {
  search?: string;
  platform?: string;
  category?: string;
  status?: string;
  from?: string;
  to?: string;
  sort?: 'newest' | 'oldest' | 'amount_desc';
}

export async function listAdminGrievances(filters: AdminGrievanceFilters): Promise<ComplaintRecord[]> {
  const values: unknown[] = [];
  const where: string[] = [];
  const add = (value: unknown) => {
    values.push(value);
    return `$${values.length}`;
  };

  if (filters.platform) where.push(`g.platform = ${add(filters.platform)}`);
  if (filters.category) where.push(`g.category = ${add(filters.category)}`);
  if (filters.status) where.push(`g.status = ${add(filters.status)}`);
  if (filters.from) where.push(`g.created_at >= ${add(filters.from)}::date`);
  if (filters.to) where.push(`g.created_at < (${add(filters.to)}::date + interval '1 day')`);
  if (filters.search) {
    const term = add(`%${filters.search.slice(0, 120)}%`);
    where.push(`(g.id ILIKE ${term} OR g.platform ILIKE ${term} OR g.reference_id ILIKE ${term} OR g.description ILIKE ${term} OR w.full_name ILIKE ${term} OR w.phone ILIKE ${term})`);
  }

  const orderBy = filters.sort === 'oldest'
    ? 'g.created_at ASC'
    : filters.sort === 'amount_desc'
      ? 'g.disputed_amount DESC NULLS LAST, g.created_at DESC'
      : 'g.created_at DESC';
  const result = await pool.query(
    `SELECT g.id
     FROM grievances g JOIN workers w ON w.id = g.worker_id
     ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
     ORDER BY ${orderBy} LIMIT 250`,
    values,
  );
  const records = await Promise.all(
    result.rows.map((row) => getGrievanceDetails(row.id, { includeInternal: true })),
  );
  return records.flatMap((item) => item ? [item.complaint] : []);
}
