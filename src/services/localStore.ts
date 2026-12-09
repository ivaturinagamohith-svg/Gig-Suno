import {
  AdminDemoProfile,
  AttachmentCategory,
  AttachmentFile,
  AuthenticatedUser,
  ComplaintCategory,
  ComplaintRecord,
  ComplaintStatus,
  Platform,
  SupportedLanguage,
  WorkerProfile,
  WorkerWorkType,
} from '../types';
import {
  ADMIN_DEMO_IDENTITY,
  type AdminDemoState,
  createInitialAdminDemoState,
} from '../data/adminDemoData';
import {
  addDemoExternalResponse,
  addDemoNote,
  addDemoResolution,
  addDemoSubmission,
  buildDemoCsv,
  getDemoAnalytics,
  getDemoGrievanceDetails,
  getDemoOverview,
  listDemoGrievances,
  listDemoWorkers,
  updateDemoGrievance,
} from '../data/adminDemoEngine';

const STORAGE_KEY = 'gigsuno_standalone_state_v1';
const ADMIN_DEMO_STORAGE_KEY = 'gigsuno_admin_demo_state_v1';
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'application/pdf']);

interface StoredWorker extends WorkerProfile {
  password: string;
}

interface StoredGrievance {
  complaint: ComplaintRecord;
  workerId: string;
  priority: string;
  clientCaseReference?: string;
}

interface StandaloneState {
  sessionUserId: string | null;
  sessionRole: 'worker' | 'admin_demo' | null;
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

const STANDALONE_DEMO_PROFILE: AdminDemoProfile = {
  id: 'admin-demo-local',
  role: 'admin_demo',
  email: ADMIN_DEMO_IDENTITY.email,
  label: ADMIN_DEMO_IDENTITY.label,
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
    const parsed = JSON.parse(raw) as Partial<StandaloneState> & { sessionRole?: string | null };
    if (!Array.isArray(parsed.workers) || !Array.isArray(parsed.grievances)) {
      const initial = createInitialState();
      saveState(initial);
      return initial;
    }
    const sessionRole =
      parsed.sessionRole === 'worker' || parsed.sessionRole === 'admin_demo'
        ? parsed.sessionRole
        : null;
    return {
      sessionUserId: sessionRole ? (parsed.sessionUserId ?? null) : null,
      sessionRole,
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

function loadAdminDemoState(): AdminDemoState {
  try {
    const raw = window.localStorage.getItem(ADMIN_DEMO_STORAGE_KEY);
    if (!raw) {
      const initial = createInitialAdminDemoState('data');
      saveAdminDemoState(initial);
      return initial;
    }
    const parsed = JSON.parse(raw) as Partial<AdminDemoState>;
    if (!Array.isArray(parsed.workers) || !Array.isArray(parsed.grievances)) {
      const initial = createInitialAdminDemoState('data');
      saveAdminDemoState(initial);
      return initial;
    }
    return {
      workers: parsed.workers,
      grievances: parsed.grievances,
    };
  } catch {
    return createInitialAdminDemoState('data');
  }
}

function saveAdminDemoState(demoState: AdminDemoState): void {
  try {
    window.localStorage.setItem(ADMIN_DEMO_STORAGE_KEY, JSON.stringify(demoState));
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

function requireAdminDemo(state: StandaloneState): AdminDemoProfile {
  if (state.sessionRole !== 'admin_demo') {
    makeError(403, 'Admin Demo session is required.', 'FORBIDDEN');
  }
  return STANDALONE_DEMO_PROFILE;
}

function findWorkerGrievance(state: StandaloneState, workerId: string, grievanceId: string): StoredGrievance {
  const entry = state.grievances.find(
    (item) => item.workerId === workerId && item.complaint.id === grievanceId,
  );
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
  requireAdminDemo(state);
  const demoState = loadAdminDemoState();
  return buildDemoCsv(demoState);
}

export async function handleStandaloneRequest<T>(
  rawPath: string,
  method: string,
  rawBody?: unknown,
): Promise<T> {
  const [path] = rawPath.split('?');
  const normalizedMethod = method.toUpperCase();
  const state = loadState();
  const body = parseJsonBody(rawBody);

  // Auth routes
  if (path === '/api/auth/me' && normalizedMethod === 'GET') {
    if (state.sessionRole === 'admin_demo') {
      return { user: STANDALONE_DEMO_PROFILE satisfies AuthenticatedUser } as T;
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
    makeError(
      403,
      'Private owner sign-in requires the GigSuno backend server and is disabled in static preview mode. Use Admin Demo to explore the admin dashboard.',
      'OWNER_BACKEND_REQUIRED',
    );
  }

  if (path === '/api/auth/admin-demo/login' && normalizedMethod === 'POST') {
    state.sessionUserId = STANDALONE_DEMO_PROFILE.id;
    state.sessionRole = 'admin_demo';
    saveState(state);
    loadAdminDemoState();
    return { user: STANDALONE_DEMO_PROFILE } as T;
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
      englishComplaint: clientRef
        ? String(body.englishComplaint || '').split(clientRef).join(id)
        : String(body.englishComplaint || ''),
      nativeLanguageComplaint: clientRef
        ? String(body.translatedComplaint || '').split(clientRef).join(id)
        : String(body.translatedComplaint || ''),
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

  // Real owner routes are disabled in static mode
  if (path.startsWith('/api/admin/') || path === '/api/admin') {
    makeError(403, 'Owner portal requires the GigSuno backend server.', 'FORBIDDEN');
  }

  // Isolated Admin Demo routes
  if (path === '/api/admin-demo/overview' && normalizedMethod === 'GET') {
    requireAdminDemo(state);
    return getDemoOverview(loadAdminDemoState()) as T;
  }

  if (path === '/api/admin-demo/grievances' && normalizedMethod === 'GET') {
    requireAdminDemo(state);
    return listDemoGrievances(loadAdminDemoState()) as T;
  }

  if (path === '/api/admin-demo/workers' && normalizedMethod === 'GET') {
    requireAdminDemo(state);
    return listDemoWorkers(loadAdminDemoState()) as T;
  }

  if (path === '/api/admin-demo/analytics' && normalizedMethod === 'GET') {
    requireAdminDemo(state);
    return getDemoAnalytics(loadAdminDemoState()) as T;
  }

  if (path === '/api/admin-demo/reset' && normalizedMethod === 'POST') {
    requireAdminDemo(state);
    saveAdminDemoState(createInitialAdminDemoState('data'));
    return { ok: true } as T;
  }

  const demoDetailMatch = path.match(/^\/api\/admin-demo\/grievances\/([^/]+)$/);
  if (demoDetailMatch && normalizedMethod === 'GET') {
    requireAdminDemo(state);
    return getDemoGrievanceDetails(loadAdminDemoState(), decodeURIComponent(demoDetailMatch[1])) as T;
  }

  if (demoDetailMatch && normalizedMethod === 'PATCH') {
    requireAdminDemo(state);
    const demoState = loadAdminDemoState();
    const updated = updateDemoGrievance(demoState, decodeURIComponent(demoDetailMatch[1]), {
      status: typeof body.status === 'string' ? (body.status as ComplaintStatus) : undefined,
      priority: typeof body.priority === 'string' ? body.priority : undefined,
      infoRequestNote: typeof body.infoRequestNote === 'string' ? body.infoRequestNote : undefined,
    });
    saveAdminDemoState(demoState);
    return updated as T;
  }

  const demoNotesMatch = path.match(/^\/api\/admin-demo\/grievances\/([^/]+)\/notes$/);
  if (demoNotesMatch && normalizedMethod === 'POST') {
    requireAdminDemo(state);
    const demoState = loadAdminDemoState();
    const res = addDemoNote(
      demoState,
      decodeURIComponent(demoNotesMatch[1]),
      String(body.note || ''),
    );
    saveAdminDemoState(demoState);
    return res as T;
  }

  const demoSubMatch = path.match(/^\/api\/admin-demo\/grievances\/([^/]+)\/submissions$/);
  if (demoSubMatch && normalizedMethod === 'POST') {
    requireAdminDemo(state);
    const demoState = loadAdminDemoState();
    const res = addDemoSubmission(demoState, decodeURIComponent(demoSubMatch[1]), {
      confirmed: Boolean(body.confirmed),
      submissionDate: String(body.submissionDate || new Date().toISOString().slice(0, 10)),
      submissionMethod: String(body.submissionMethod || 'partner app'),
      ticketId: typeof body.ticketId === 'string' ? body.ticketId : undefined,
      confirmationReference: typeof body.confirmationReference === 'string' ? body.confirmationReference : undefined,
      notes: typeof body.notes === 'string' ? body.notes : undefined,
    });
    saveAdminDemoState(demoState);
    return res as T;
  }

  const demoRespMatch = path.match(/^\/api\/admin-demo\/grievances\/([^/]+)\/responses$/);
  if (demoRespMatch && normalizedMethod === 'POST') {
    requireAdminDemo(state);
    const demoState = loadAdminDemoState();
    const res = addDemoExternalResponse(demoState, decodeURIComponent(demoRespMatch[1]), {
      responseDate: String(body.responseDate || new Date().toISOString().slice(0, 10)),
      summary: String(body.summary || ''),
      status: (body.status as ComplaintStatus) || 'External Response Received',
    });
    saveAdminDemoState(demoState);
    return res as T;
  }

  const demoResMatch = path.match(/^\/api\/admin-demo\/grievances\/([^/]+)\/resolution$/);
  if (demoResMatch && normalizedMethod === 'POST') {
    requireAdminDemo(state);
    const demoState = loadAdminDemoState();
    const res = addDemoResolution(demoState, decodeURIComponent(demoResMatch[1]), {
      outcome: (body.outcome as 'Full refund' | 'Partial refund' | 'Payment correction' | 'Other resolution') || 'Full refund',
      confirmedAmount: Number(body.confirmedAmount) || 0,
      responseDate: String(body.responseDate || new Date().toISOString().slice(0, 10)),
      responseSummary: String(body.responseSummary || ''),
      notes: typeof body.notes === 'string' ? body.notes : undefined,
    });
    saveAdminDemoState(demoState);
    return res as T;
  }

  makeError(404, `Endpoint not supported in browser-storage mode: ${normalizedMethod} ${path}`);
}
