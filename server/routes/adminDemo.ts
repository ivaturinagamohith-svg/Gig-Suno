import { Router } from 'express';
import { requireAdminDemo } from '../auth-middleware.js';
import { asyncHandler, HttpError, parseBody, routeParam } from '../security.js';
import {
  adminGrievanceUpdateSchema,
  externalResponseSchema,
  noteSchema,
  resolutionRecordSchema,
  submissionSchema,
} from '../validation.js';
import {
  createInitialAdminDemoState,
  DEMO_EVIDENCE_SPECS,
  renderDemoEvidenceSvg,
  type AdminDemoState,
} from '../../src/data/adminDemoData.js';
import {
  addDemoExternalResponse,
  addDemoNote,
  addDemoResolution,
  addDemoSubmission,
  buildDemoCsv,
  DemoRuleError,
  getDemoAnalytics,
  getDemoGrievanceDetails,
  getDemoOverview,
  listDemoGrievances,
  listDemoWorkers,
  updateDemoGrievance,
} from '../../src/data/adminDemoEngine.js';

const router = Router();
router.use(requireAdminDemo);

const DEMO_SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const MAX_DEMO_SESSIONS = 500;
const demoSessions = new Map<string, { state: AdminDemoState; lastAccessed: number }>();

function pruneDemoSessions(now: number): void {
  for (const [key, entry] of demoSessions.entries()) {
    if (now - entry.lastAccessed > DEMO_SESSION_TTL_MS) {
      demoSessions.delete(key);
    }
  }
  while (demoSessions.size >= MAX_DEMO_SESSIONS) {
    const oldestKey = demoSessions.keys().next().value;
    if (!oldestKey) break;
    demoSessions.delete(oldestKey);
  }
}

function getDemoState(sessionId: string): AdminDemoState {
  const now = Date.now();
  const existing = demoSessions.get(sessionId);
  if (existing && now - existing.lastAccessed <= DEMO_SESSION_TTL_MS) {
    existing.lastAccessed = now;
    return existing.state;
  }
  pruneDemoSessions(now);
  const state = createInitialAdminDemoState('api');
  demoSessions.set(sessionId, { state, lastAccessed: now });
  return state;
}

function runDemoOperation<T>(operation: () => T): T {
  try {
    return operation();
  } catch (error) {
    if (error instanceof DemoRuleError) {
      throw new HttpError(error.status, error.message, error.code);
    }
    throw error;
  }
}

router.get('/overview', asyncHandler(async (req, res) => {
  const state = getDemoState(req.session.identity!.id);
  res.json(getDemoOverview(state));
}));

router.get('/workers', asyncHandler(async (req, res) => {
  const state = getDemoState(req.session.identity!.id);
  const search = typeof req.query.search === 'string' ? req.query.search.slice(0, 120) : '';
  res.json(listDemoWorkers(state, search));
}));

router.get('/grievances', asyncHandler(async (req, res) => {
  const state = getDemoState(req.session.identity!.id);
  const filters = {
    search: typeof req.query.search === 'string' ? req.query.search : undefined,
    platform: typeof req.query.platform === 'string' ? req.query.platform : undefined,
    category: typeof req.query.category === 'string' ? req.query.category : undefined,
    status: typeof req.query.status === 'string' ? req.query.status : undefined,
    sort: req.query.sort === 'oldest' || req.query.sort === 'amount_desc' ? req.query.sort : 'newest',
  } as const;
  res.json(listDemoGrievances(state, filters));
}));

router.get('/grievances/:id', asyncHandler(async (req, res) => {
  const state = getDemoState(req.session.identity!.id);
  const grievanceId = routeParam(req.params.id);
  res.json(runDemoOperation(() => getDemoGrievanceDetails(state, grievanceId)));
}));

router.patch('/grievances/:id', asyncHandler(async (req, res) => {
  const state = getDemoState(req.session.identity!.id);
  const grievanceId = routeParam(req.params.id);
  const input = parseBody(adminGrievanceUpdateSchema, req.body);
  res.json(runDemoOperation(() => updateDemoGrievance(state, grievanceId, input)));
}));

router.post('/grievances/:id/notes', asyncHandler(async (req, res) => {
  const state = getDemoState(req.session.identity!.id);
  const grievanceId = routeParam(req.params.id);
  const input = parseBody(noteSchema, req.body);
  res.status(201).json(runDemoOperation(() => addDemoNote(state, grievanceId, input.note)));
}));

router.post('/grievances/:id/submissions', asyncHandler(async (req, res) => {
  const state = getDemoState(req.session.identity!.id);
  const grievanceId = routeParam(req.params.id);
  const input = parseBody(submissionSchema, req.body);
  res.status(201).json(runDemoOperation(() => addDemoSubmission(state, grievanceId, input)));
}));

router.post('/grievances/:id/responses', asyncHandler(async (req, res) => {
  const state = getDemoState(req.session.identity!.id);
  const grievanceId = routeParam(req.params.id);
  const input = parseBody(externalResponseSchema, req.body);
  res.status(201).json(runDemoOperation(() => addDemoExternalResponse(state, grievanceId, input)));
}));

router.post('/grievances/:id/resolution', asyncHandler(async (req, res) => {
  const state = getDemoState(req.session.identity!.id);
  const grievanceId = routeParam(req.params.id);
  const input = parseBody(resolutionRecordSchema, req.body);
  res.status(201).json(runDemoOperation(() => addDemoResolution(state, grievanceId, input)));
}));

router.get('/analytics', asyncHandler(async (req, res) => {
  const state = getDemoState(req.session.identity!.id);
  res.json(getDemoAnalytics(state));
}));

router.get('/export.csv', asyncHandler(async (req, res) => {
  const state = getDemoState(req.session.identity!.id);
  const csv = buildDemoCsv(state);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="gigsuno-admin-demo-grievances.csv"');
  res.setHeader('Cache-Control', 'private, no-store');
  res.send(`\uFEFF${csv}`);
}));

router.get('/evidence/:id', asyncHandler(async (req, res) => {
  const evidenceId = routeParam(req.params.id);
  const spec = DEMO_EVIDENCE_SPECS[evidenceId];
  if (!spec) throw new HttpError(404, 'Sample evidence preview not found.');
  const svg = renderDemoEvidenceSvg(spec);
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
  res.type('image/svg+xml');
  res.setHeader(
    'Content-Disposition',
    `inline; filename*=UTF-8''${encodeURIComponent(spec.name)}`,
  );
  res.send(svg);
}));

router.post('/reset', asyncHandler(async (req, res) => {
  const sessionId = req.session.identity!.id;
  demoSessions.set(sessionId, {
    state: createInitialAdminDemoState('api'),
    lastAccessed: Date.now(),
  });
  res.json({ ok: true });
}));

export default router;
