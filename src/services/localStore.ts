import {
  AttachmentCategory,
  AttachmentFile,
  AuthenticatedUser,
  ComplaintCategory,
  ComplaintRecord,
  ComplaintStatus,
  OwnerProfile,
  Platform,
  ResolutionType,
  SupportedLanguage,
  WorkerProfile,
  WorkerWorkType,
} from '../types';

const STORAGE_KEY = 'gigsuno_standalone_state_v1';
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'application/pdf']);

interface StoredWorker extends WorkerProfile {
  password: string;
}

interface StoredNote {
  id: string;
  note: string;
  createdAt: string;
  adminEmail: string;
}

interface StoredSubmission {
  id: string;
  ticketId: string | null;
  submissionDate: string;
  submissionMethod: string;
  confirmationReference: string | null;
}

interface StoredExternalResponse {
  id: string;
  responseDate: string;
  summary: string;
  status: ComplaintStatus;
}

interface StoredResolution {
  outcome: string;
  confirmedAmount: number;
  responseDate: string;
  responseSummary: string;
  workerConfirmed: boolean;
}

interface StoredGrievance {
  complaint: ComplaintRecord;
  workerId: string;
  priority: string;
  notes: StoredNote[];
  submissions: StoredSubmission[];
  externalResponses: StoredExternalResponse[];
  resolution: StoredResolution | null;
  clientCaseReference?: string;
}

interface StandaloneState {
  sessionUserId: string | null;
  sessionRole: 'worker' | 'owner' | null;
  workers: StoredWorker[];
  grievances: StoredGrievance[];
  nextCaseSeq: number;
}

export const DEMO_WORKER_ACCOUNT = {
  fullName: 'Ravi Kumar',
  phone: '9876543210',
  email: 'ravi.demo@gigsuno.local',
  password: 'DemoWorker#2026',
};

export const DEMO_OWNER_ACCOUNT: OwnerProfile & { password: string } = {
  id: 'owner-demo-1',
  role: 'owner',
  email: 'owner@gigsuno.local',
  password: 'DemoOwner#2026',
};

function createInitialState(): StandaloneState {
  const now = new Date().toISOString();
  return {
    sessionUserId: null,
    sessionRole: null,
    workers: [
      {
        id: 'worker-demo-1',
        role: 'worker',
        fullName: DEMO_WORKER_ACCOUNT.fullName,
        phone: DEMO_WORKER_ACCOUNT.phone,
        email: DEMO_WORKER_ACCOUNT.email,
        password: DEMO_WORKER_ACCOUNT.password,
        preferredLanguages: ['te', 'en'],
        workPlatforms: ['Swiggy', 'Zomato'],
        otherPlatformName: null,
        workType: 'Food delivery',
        createdAt: now,
      },
    ],
    grievances: [],
    nextCaseSeq: 1,
  };
}

function loadState(): StandaloneState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = createInitialState();
      saveState(initial);
      return initial;
    }
    const parsed = JSON.parse(raw) as Partial<StandaloneState>;
    if (!Array.isArray(parsed.workers) || !Array.isArray(parsed.grievances)) {
      const initial = createInitialState();
      saveState(initial);
      return initial;
    }
    return {
      sessionUserId: parsed.sessionUserId ?? null,
      sessionRole: parsed.sessionRole ?? null,
      workers: parsed.workers,
      grievances: parsed.grievances,
      nextCaseSeq: typeof parsed.nextCaseSeq === 'number' && parsed.nextCaseSeq >= 1 ? parsed.nextCaseSeq : 1,
    };
  } catch {
    return createInitialState();
  }
}

function saveState(state: StandaloneState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in restricted browser contexts.
  }
}

function toWorkerProfile(worker: StoredWorker): WorkerProfile {
  const { password: _password, ...profile } = worker;
  return profile;
}

function normalizePhone(value: string): string {
  const digits = value.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 14 && digits.startsWith('0091')) return digits.slice(4);
  return digits;
}

function formatAmount(amount: unknown): string {
  const num = typeof amount === 'number' ? amount : Number(amount);
  return Number.isFinite(num) && num > 0 ? `₹${num}` : '₹0';
}

function makeError(status: number, message: string, code = 'STANDALONE_ERROR'): never {
  const err = new Error(message) as Error & { status?: number; code?: string };
  err.status = status;
  err.code = code;
  throw err;
}

function requireWorker(state: StandaloneState): StoredWorker {
  if (state.sessionRole !== 'worker' || !state.sessionUserId) {
    makeError(401, 'Please sign in as a worker to continue.', 'UNAUTHORIZED');
  }
  const worker = state.workers.find((item) => item.id === state.sessionUserId);
  if (!worker) makeError(401, 'Worker session not found.', 'UNAUTHORIZED');
  return worker;
}

function requireOwner(state: StandaloneState): OwnerProfile {
  if (state.sessionRole !== 'owner' || state.sessionUserId !== DEMO_OWNER_ACCOUNT.id) {
    makeError(403, 'Owner access is required.', 'FORBIDDEN');
  }
  return {
    id: DEMO_OWNER_ACCOUNT.id,
    role: 'owner',
    email: DEMO_OWNER_ACCOUNT.email,
  };
}

function findWorkerGrievance(state: StandaloneState, workerId: string, grievanceId: string): StoredGrievance {
  const entry = state.grievances.find(
    (item) => item.workerId === workerId && item.complaint.id === grievanceId,
  );
  if (!entry) makeError(404, 'Grievance not found.', 'NOT_FOUND');
  return entry;
}

function findAdminGrievance(state: StandaloneState, grievanceId: string): StoredGrievance {
  const entry = state.grievances.find((item) => item.complaint.id === grievanceId);
  if (!entry) makeError(404, 'Grievance not found.', 'NOT_FOUND');
  return entry;
}

function appendTimeline(
  complaint: ComplaintRecord,
  status: ComplaintStatus,
  note: string,
  byWorker: boolean,
): void {
  const now = new Date().toISOString();
  complaint.status = status;
  complaint.updatedAt = now;
  complaint.timeline = [
    ...complaint.timeline,
    { status, timestamp: now, note, byWorker },
  ];
}

function parseJsonBody(body: unknown): Record<string, unknown> {
  if (!body) return {};
  if (typeof body === 'string') {
    try {
      return JSON.parse(body) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  if (typeof body === 'object') return body as Record<string, unknown>;
  return {};
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('Could not read the uploaded file.'));
    reader.readAsDataURL(file);
  });
}

export async function handleStandaloneUpload(
  grievanceId: string,
  file: File,
  category?: string,
): Promise<{ attachment: AttachmentFile & { dataUrl: string } }> {
  const state = loadState();
  const worker = requireWorker(state);
  const entry = findWorkerGrievance(state, worker.id, grievanceId);

  if (file.size > MAX_UPLOAD_BYTES) {
    makeError(413, 'File exceeds the 10 MB limit.', 'FILE_TOO_LARGE');
  }
  if (file.type && !ALLOWED_MIME_TYPES.has(file.type)) {
    makeError(400, 'Only JPG, PNG, and PDF files are allowed.', 'INVALID_FILE_TYPE');
  }

  const dataUrl = await readFileAsDataUrl(file);
  const attachment: AttachmentFile & { dataUrl: string } = {
    id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: file.name,
    size: file.size,
    type: file.type || 'application/octet-stream',
    category: (category as AttachmentCategory | undefined) || 'Incident Evidence',
    dataUrl,
    downloadUrl: dataUrl,
    uploadedAt: new Date().toISOString(),
  };

  entry.complaint.attachments = [...entry.complaint.attachments, attachment];
  entry.complaint.updatedAt = new Date().toISOString();
  saveState(state);

  return { attachment };
}

export function buildStandaloneCsv(): string {
  const state = loadState();
  requireOwner(state);
  const headers = ['Case ID', 'Worker', 'Platform', 'Category', 'Status', 'Disputed Amount', 'Updated At'];
  const escape = (val: string) => `"${val.replace(/"/g, '""')}"`;
  const rows = state.grievances.map(({ complaint }) => [
    complaint.id,
    complaint.workerName,
    complaint.platform,
    complaint.category,
    complaint.status,
    complaint.disputedAmount,
    complaint.updatedAt,
  ].map(escape).join(','));
  return [headers.map(escape).join(','), ...rows].join('\n');
}

export async function handleStandaloneRequest<T>(
  path: string,
  method: string,
  rawBody?: unknown,
): Promise<T> {
  const normalizedMethod = method.toUpperCase();
  const state = loadState();
  const body = parseJsonBody(rawBody);

  // Auth routes
  if (path === '/api/auth/me' && normalizedMethod === 'GET') {
    if (state.sessionRole === 'owner' && state.sessionUserId === DEMO_OWNER_ACCOUNT.id) {
      return { user: { id: DEMO_OWNER_ACCOUNT.id, role: 'owner', email: DEMO_OWNER_ACCOUNT.email } satisfies AuthenticatedUser } as T;
    }
    if (state.sessionRole === 'worker' && state.sessionUserId) {
      const worker = state.workers.find((item) => item.id === state.sessionUserId);
      if (worker) return { user: toWorkerProfile(worker) satisfies AuthenticatedUser } as T;
    }
    return { user: null } as T;
  }

  if (path === '/api/auth/register' && normalizedMethod === 'POST') {
    const fullName = String(body.fullName || '').trim();
    const phone = normalizePhone(String(body.phone || ''));
    const email = String(body.email || '').trim();
    const password = String(body.password || '');
    const preferredLanguages: SupportedLanguage[] = Array.isArray(body.preferredLanguages)
      ? (body.preferredLanguages as SupportedLanguage[])
      : ['te'];
    const workPlatforms: Platform[] = Array.isArray(body.workPlatforms)
      ? (body.workPlatforms as Platform[])
      : ['Swiggy'];
    const otherPlatformName = body.otherPlatformName ? String(body.otherPlatformName).trim() : null;
    const workType = (body.workType as WorkerWorkType) || 'Food delivery';

    if (fullName.length < 2) makeError(400, 'Enter your full name.');
    if (!/^[6-9]\d{9}$/.test(phone)) makeError(400, 'Enter a valid 10-digit Indian mobile number.');
    if (password.length < 12) makeError(400, 'Password must be at least 12 characters.');
    if (state.workers.some((w) => w.phone === phone || (email && w.email?.toLowerCase() === email.toLowerCase()))) {
      makeError(409, 'An account with this mobile number or email already exists.');
    }

    const newWorker: StoredWorker = {
      id: `worker-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      role: 'worker',
      fullName,
      phone,
      email: email || null,
      password,
      preferredLanguages: preferredLanguages.slice(0, 3),
      workPlatforms,
      otherPlatformName,
      workType,
      createdAt: new Date().toISOString(),
    };
    state.workers.push(newWorker);
    state.sessionUserId = newWorker.id;
    state.sessionRole = 'worker';
    saveState(state);
    return { user: toWorkerProfile(newWorker) } as T;
  }

  if (path === '/api/auth/login' && normalizedMethod === 'POST') {
    const rawIdentifier = String(body.identifier || '').trim();
    const password = String(body.password || '');
    const identifier = rawIdentifier.includes('@') ? rawIdentifier.toLowerCase() : normalizePhone(rawIdentifier);

    const worker = state.workers.find((item) =>
      (item.email && item.email.toLowerCase() === identifier) || item.phone === identifier,
    );
    if (!worker || worker.password !== password) {
      makeError(401, 'Invalid mobile number/email or password.');
    }
    state.sessionUserId = worker.id;
    state.sessionRole = 'worker';
    saveState(state);
    return { user: toWorkerProfile(worker) } as T;
  }

  if (path === '/api/auth/admin/login' && normalizedMethod === 'POST') {
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    if (email !== DEMO_OWNER_ACCOUNT.email || password !== DEMO_OWNER_ACCOUNT.password) {
      makeError(401, 'Invalid owner credentials.');
    }
    state.sessionUserId = DEMO_OWNER_ACCOUNT.id;
    state.sessionRole = 'owner';
    saveState(state);
    return { user: { id: DEMO_OWNER_ACCOUNT.id, role: 'owner', email: DEMO_OWNER_ACCOUNT.email } } as T;
  }

  if (path === '/api/auth/logout' && normalizedMethod === 'POST') {
    state.sessionUserId = null;
    state.sessionRole = null;
    saveState(state);
    return undefined as T;
  }

  // Worker routes
  if (path === '/api/workers/me' && normalizedMethod === 'GET') {
    const worker = requireWorker(state);
    return { worker: toWorkerProfile(worker) } as T;
  }

  if (path === '/api/workers/me' && normalizedMethod === 'PATCH') {
    const worker = requireWorker(state);
    worker.fullName = String(body.fullName || worker.fullName).trim();
    worker.email = body.email ? String(body.email).trim() : null;
    if (Array.isArray(body.preferredLanguages) && body.preferredLanguages.length) {
      worker.preferredLanguages = (body.preferredLanguages as SupportedLanguage[]).slice(0, 3);
    }
    if (Array.isArray(body.workPlatforms) && body.workPlatforms.length) {
      worker.workPlatforms = body.workPlatforms as Platform[];
    }
    if (typeof body.otherPlatformName === 'string') {
      worker.otherPlatformName = body.otherPlatformName.trim() || null;
    }
    if (body.workType) worker.workType = body.workType as WorkerWorkType;
    saveState(state);
    return { worker: toWorkerProfile(worker) } as T;
  }

  if (path === '/api/workers/grievances' && normalizedMethod === 'GET') {
    const worker = requireWorker(state);
    const grievances = state.grievances
      .filter((item) => item.workerId === worker.id)
      .map((item) => item.complaint);
    return { grievances } as T;
  }

  if (path === '/api/workers/grievances' && normalizedMethod === 'POST') {
    const worker = requireWorker(state);
    const clientRef = typeof body.clientCaseReference === 'string' ? body.clientCaseReference : undefined;
    if (clientRef) {
      const existing = state.grievances.find(
        (item) => item.workerId === worker.id && item.clientCaseReference === clientRef,
      );
      if (existing) return { grievance: existing.complaint } as T;
    }

    const now = new Date().toISOString();
    const id = `GS-${new Date().getFullYear()}-${String(state.nextCaseSeq++).padStart(3, '0')}`;
    const complaint: ComplaintRecord = {
      id,
      workerName: worker.fullName,
      workerRole: worker.workType,
      platform: (body.platform as Platform) || worker.workPlatforms[0] || 'Other',
      incidentDate: body.incidentDate ? String(body.incidentDate) : now.slice(0, 10),
      orderId: body.referenceId ? String(body.referenceId) : 'Not Provided',
      category: (body.category as ComplaintCategory) || 'Other',
      disputedAmount: formatAmount(body.disputedAmount),
      incidentDescription: String(body.description || ''),
      workerArgument: String(body.workerArgument || ''),
      requestedResolution: String(body.requestedResolution || ''),
      language: (body.preferredLanguage as SupportedLanguage) || worker.preferredLanguages[0] || 'te',
      englishComplaint: String(body.englishComplaint || ''),
      nativeLanguageComplaint: String(body.translatedComplaint || ''),
      status: 'Draft',
      attachments: [],
      createdAt: now,
      updatedAt: now,
      timeline: [
        {
          status: 'Draft',
          timestamp: now,
          note: 'Grievance draft created in GigSuno.',
          byWorker: true,
        },
      ],
    };

    state.grievances.unshift({
      complaint,
      workerId: worker.id,
      priority: 'Medium',
      notes: [],
      submissions: [],
      externalResponses: [],
      resolution: null,
      clientCaseReference: clientRef,
    });
    saveState(state);
    return { grievance: complaint } as T;
  }

  const workerCaseMatch = path.match(/^\/api\/workers\/grievances\/([^/]+)$/);
  if (workerCaseMatch && normalizedMethod === 'PATCH') {
    const worker = requireWorker(state);
    const entry = findWorkerGrievance(state, worker.id, decodeURIComponent(workerCaseMatch[1]));
    const c = entry.complaint;
    if (body.platform) c.platform = body.platform as Platform;
    if (body.category) c.category = body.category as ComplaintCategory;
    if (body.incidentDate) c.incidentDate = String(body.incidentDate);
    if (body.referenceId !== undefined) c.orderId = body.referenceId ? String(body.referenceId) : 'Not Provided';
    if (body.disputedAmount !== undefined) c.disputedAmount = formatAmount(body.disputedAmount);
    if (body.description !== undefined) c.incidentDescription = String(body.description);
    if (body.workerArgument !== undefined) c.workerArgument = String(body.workerArgument);
    if (body.requestedResolution !== undefined) c.requestedResolution = String(body.requestedResolution);
    if (body.preferredLanguage) c.language = body.preferredLanguage as SupportedLanguage;
    if (body.englishComplaint !== undefined) c.englishComplaint = String(body.englishComplaint);
    if (body.translatedComplaint !== undefined) c.nativeLanguageComplaint = String(body.translatedComplaint);
    c.updatedAt = new Date().toISOString();
    saveState(state);
    return { grievance: c } as T;
  }

  const workerSubmitMatch = path.match(/^\/api\/workers\/grievances\/([^/]+)\/submit$/);
  if (workerSubmitMatch && normalizedMethod === 'POST') {
    const worker = requireWorker(state);
    const entry = findWorkerGrievance(state, worker.id, decodeURIComponent(workerSubmitMatch[1]));
    appendTimeline(
      entry.complaint,
      'Received by GigSuno',
      'Submitted by worker to GigSuno owner review queue.',
      true,
    );
    saveState(state);
    return { grievance: entry.complaint } as T;
  }

  const workerConfirmMatch = path.match(/^\/api\/workers\/grievances\/([^/]+)\/confirm-resolution$/);
  if (workerConfirmMatch && normalizedMethod === 'POST') {
    const worker = requireWorker(state);
    const entry = findWorkerGrievance(state, worker.id, decodeURIComponent(workerConfirmMatch[1]));
    const confirmed = Boolean(body.confirmed);
    const note = typeof body.note === 'string' && body.note.trim() ? body.note.trim() : undefined;
    if (entry.complaint.resolution) {
      entry.complaint.resolution.confirmedByWorker = confirmed;
      if (note) entry.complaint.resolution.notes = note;
    }
    if (entry.resolution) {
      entry.resolution.workerConfirmed = confirmed;
    }
    appendTimeline(
      entry.complaint,
      confirmed ? 'Resolved' : 'Under Admin Review',
      confirmed
        ? 'Worker confirmed the recorded resolution outcome.'
        : `Worker requested further review${note ? `: ${note}` : '.'}`,
      true,
    );
    saveState(state);
    return { grievance: entry.complaint } as T;
  }

  const workerEvidenceMatch = path.match(/^\/api\/workers\/evidence\/([^/]+)$/);
  if (workerEvidenceMatch && normalizedMethod === 'DELETE') {
    const worker = requireWorker(state);
    const attachmentId = decodeURIComponent(workerEvidenceMatch[1]);
    for (const item of state.grievances) {
      if (item.workerId !== worker.id) continue;
      const before = item.complaint.attachments.length;
      item.complaint.attachments = item.complaint.attachments.filter((att) => att.id !== attachmentId);
      if (item.complaint.attachments.length !== before) {
        item.complaint.updatedAt = new Date().toISOString();
        saveState(state);
        return undefined as T;
      }
    }
    makeError(404, 'Evidence attachment not found.');
  }

  // Admin routes
  if (path === '/api/admin/overview' && normalizedMethod === 'GET') {
    requireOwner(state);
    const byStatus: Record<string, number> = {};
    for (const item of state.grievances) {
      byStatus[item.complaint.status] = (byStatus[item.complaint.status] || 0) + 1;
    }
    return {
      totalWorkers: state.workers.length,
      totalGrievances: state.grievances.length,
      byStatus,
    } as T;
  }

  if (path === '/api/admin/grievances' && normalizedMethod === 'GET') {
    requireOwner(state);
    return { grievances: state.grievances.map((item) => item.complaint) } as T;
  }

  if (path === '/api/admin/workers' && normalizedMethod === 'GET') {
    requireOwner(state);
    return {
      workers: state.workers.map((worker) => ({
        id: worker.id,
        fullName: worker.fullName,
        phone: worker.phone,
        email: worker.email,
        workPlatforms: worker.workPlatforms,
        workType: worker.workType,
        createdAt: worker.createdAt,
        grievanceCount: state.grievances.filter((g) => g.workerId === worker.id).length,
      })),
    } as T;
  }

  if (path === '/api/admin/analytics' && normalizedMethod === 'GET') {
    requireOwner(state);
    const total = state.grievances.length;
    const resolved = state.grievances.filter((g) => g.complaint.status === 'Resolved').length;
    const pending = total - resolved;
    const monthMap = new Map<string, number>();
    const categoryMap = new Map<string, number>();
    for (const g of state.grievances) {
      const month = g.complaint.createdAt.slice(0, 7);
      monthMap.set(month, (monthMap.get(month) || 0) + 1);
      categoryMap.set(g.complaint.category, (categoryMap.get(g.complaint.category) || 0) + 1);
    }
    return {
      total,
      resolved,
      pending,
      resolutionRate: total > 0 ? Math.round((resolved / total) * 100) : 0,
      monthly: Array.from(monthMap.entries()).map(([month, count]) => ({ month, count })),
      categories: Array.from(categoryMap.entries()).map(([category, count]) => ({ category, count })),
      averageInternalReviewHours: null,
    } as T;
  }

  const adminDetailMatch = path.match(/^\/api\/admin\/grievances\/([^/]+)$/);
  if (adminDetailMatch && normalizedMethod === 'GET') {
    requireOwner(state);
    const entry = findAdminGrievance(state, decodeURIComponent(adminDetailMatch[1]));
    const worker = state.workers.find((w) => w.id === entry.workerId);
    return {
      complaint: entry.complaint,
      priority: entry.priority,
      worker: {
        id: worker?.id || entry.workerId,
        fullName: worker?.fullName || entry.complaint.workerName,
        phone: worker?.phone || '',
        email: worker?.email || null,
        workPlatforms: worker?.workPlatforms || [entry.complaint.platform],
      },
      notes: entry.notes,
      submissions: entry.submissions,
      externalResponses: entry.externalResponses,
      resolution: entry.resolution,
    } as T;
  }

  if (adminDetailMatch && normalizedMethod === 'PATCH') {
    requireOwner(state);
    const entry = findAdminGrievance(state, decodeURIComponent(adminDetailMatch[1]));
    if (typeof body.priority === 'string') entry.priority = body.priority;
    if (typeof body.status === 'string' && body.status !== entry.complaint.status) {
      appendTimeline(
        entry.complaint,
        body.status as ComplaintStatus,
        `Owner updated case status to ${body.status}.`,
        false,
      );
    }
    saveState(state);
    return { grievance: entry.complaint } as T;
  }

  const adminNotesMatch = path.match(/^\/api\/admin\/grievances\/([^/]+)\/notes$/);
  if (adminNotesMatch && normalizedMethod === 'POST') {
    const owner = requireOwner(state);
    const entry = findAdminGrievance(state, decodeURIComponent(adminNotesMatch[1]));
    const note = String(body.note || '').trim();
    if (!note) makeError(400, 'Enter an internal note.');
    entry.notes.unshift({
      id: `note-${Date.now()}`,
      note,
      createdAt: new Date().toISOString(),
      adminEmail: owner.email,
    });
    saveState(state);
    return { ok: true } as T;
  }

  const adminSubMatch = path.match(/^\/api\/admin\/grievances\/([^/]+)\/submissions$/);
  if (adminSubMatch && normalizedMethod === 'POST') {
    requireOwner(state);
    const entry = findAdminGrievance(state, decodeURIComponent(adminSubMatch[1]));
    const submissionDate = String(body.submissionDate || new Date().toISOString().slice(0, 10));
    const submissionMethod = String(body.submissionMethod || 'partner app');
    const ticketId = body.ticketId ? String(body.ticketId) : null;
    const confirmationReference = body.confirmationReference ? String(body.confirmationReference) : null;
    entry.submissions.unshift({
      id: `sub-${Date.now()}`,
      ticketId,
      submissionDate,
      submissionMethod,
      confirmationReference,
    });
    entry.complaint.tracking = {
      ...entry.complaint.tracking,
      submissionDate,
      ticketId: ticketId || entry.complaint.tracking?.ticketId,
      platformName: entry.complaint.platform,
    };
    appendTimeline(
      entry.complaint,
      'Submitted to External Platform',
      `External submission recorded via ${submissionMethod}${ticketId ? ` (Ref: ${ticketId})` : ''}.`,
      false,
    );
    saveState(state);
    return { ok: true } as T;
  }

  const adminRespMatch = path.match(/^\/api\/admin\/grievances\/([^/]+)\/responses$/);
  if (adminRespMatch && normalizedMethod === 'POST') {
    requireOwner(state);
    const entry = findAdminGrievance(state, decodeURIComponent(adminRespMatch[1]));
    const responseDate = String(body.responseDate || new Date().toISOString().slice(0, 10));
    const summary = String(body.summary || '').trim();
    const status = (body.status as ComplaintStatus) || 'External Response Received';
    entry.externalResponses.unshift({
      id: `resp-${Date.now()}`,
      responseDate,
      summary,
      status,
    });
    entry.complaint.tracking = {
      ...entry.complaint.tracking,
      supportResponse: summary,
    };
    appendTimeline(entry.complaint, status, summary || `Status updated to ${status}.`, false);
    saveState(state);
    return { ok: true } as T;
  }

  const adminResMatch = path.match(/^\/api\/admin\/grievances\/([^/]+)\/resolution$/);
  if (adminResMatch && normalizedMethod === 'POST') {
    requireOwner(state);
    const entry = findAdminGrievance(state, decodeURIComponent(adminResMatch[1]));
    const outcome = (body.outcome as ResolutionType) || 'Full refund';
    const confirmedAmount = Number(body.confirmedAmount) || 0;
    const responseDate = String(body.responseDate || new Date().toISOString().slice(0, 10));
    const responseSummary = String(body.responseSummary || '');
    const notes = typeof body.notes === 'string' ? body.notes : undefined;

    entry.resolution = {
      outcome,
      confirmedAmount,
      responseDate,
      responseSummary,
      workerConfirmed: false,
    };
    entry.complaint.resolution = {
      type: outcome,
      recoveredAmount: confirmedAmount,
      recoveredAmountDisplay: `₹${confirmedAmount}`,
      resolutionDate: responseDate,
      notes,
      confirmedByWorker: false,
    };
    appendTimeline(
      entry.complaint,
      'External Response Received',
      `Recorded outcome (${outcome}, ₹${confirmedAmount}). Awaiting worker confirmation.`,
      false,
    );
    saveState(state);
    return { ok: true } as T;
  }

  makeError(404, `Endpoint not supported in browser-storage mode: ${normalizedMethod} ${path}`);
}
