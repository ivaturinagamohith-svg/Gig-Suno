import type {
  ComplaintRecord,
  ComplaintStatus,
  ResolutionType,
} from '../types/index.js';
import {
  ADMIN_DEMO_IDENTITY,
  type AdminDemoState,
  type DemoGrievanceEntry,
} from './adminDemoData.js';

export class DemoRuleError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code = 'DEMO_RULE_ERROR',
  ) {
    super(message);
    this.name = 'DemoRuleError';
  }
}

export interface DemoGrievanceFilters {
  search?: string;
  platform?: string;
  category?: string;
  status?: string;
  sort?: 'newest' | 'oldest' | 'amount_desc';
}

const VALID_PRIORITIES = new Set(['Low', 'Medium', 'High', 'Urgent']);

const REVIEW_TRANSITIONS: Record<string, string[]> = {
  'Received by GigSuno': ['Under Admin Review'],
  'Under Admin Review': ['Ready for External Submission', 'Additional Information Required'],
  'Ready for External Submission': ['Under Admin Review'],
  'Additional Information Required': ['Under Admin Review'],
  'External Response Received': ['Under Admin Review'],
};

function findEntry(state: AdminDemoState, grievanceId: string): DemoGrievanceEntry {
  const entry = state.grievances.find((item) => item.complaint.id === grievanceId);
  if (!entry) throw new DemoRuleError(404, 'Grievance not found.', 'NOT_FOUND');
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

function parseDisputedAmount(display: string): number {
  const numeric = Number(display.replace(/[^\d.]/g, ''));
  return Number.isFinite(numeric) ? numeric : 0;
}

function makeDemoId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function csvCell(value: unknown): string {
  let text = value === null || value === undefined ? '' : String(value);
  if (/^[\t\r ]*[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export function getDemoOverview(state: AdminDemoState) {
  const byStatus: Record<string, number> = {};
  const byPlatform: Record<string, number> = {};
  for (const item of state.grievances) {
    byStatus[item.complaint.status] = (byStatus[item.complaint.status] || 0) + 1;
    byPlatform[item.complaint.platform] = (byPlatform[item.complaint.platform] || 0) + 1;
  }
  return {
    totalWorkers: state.workers.length,
    totalGrievances: state.grievances.length,
    byStatus,
    byPlatform,
  };
}

export function listDemoWorkers(state: AdminDemoState, search = '') {
  const needle = search.trim().toLowerCase();
  const filtered = state.workers.filter(
    (worker) =>
      !needle ||
      worker.fullName.toLowerCase().includes(needle) ||
      worker.phone.toLowerCase().includes(needle) ||
      (worker.email && worker.email.toLowerCase().includes(needle)),
  );
  return {
    workers: filtered.map((worker) => ({
      id: worker.id,
      fullName: worker.fullName,
      phone: worker.phone,
      email: worker.email,
      preferredLanguages: worker.preferredLanguages,
      workPlatforms: worker.workPlatforms,
      otherPlatformName: worker.otherPlatformName,
      workType: worker.workType,
      createdAt: worker.createdAt,
      grievanceCount: state.grievances.filter((g) => g.workerId === worker.id).length,
    })),
  };
}

export function listDemoGrievances(
  state: AdminDemoState,
  filters: DemoGrievanceFilters = {},
) {
  const needle = (filters.search || '').trim().toLowerCase();
  const items = state.grievances
    .map((entry) => entry.complaint)
    .filter((item) => {
      if (filters.platform && item.platform !== filters.platform) return false;
      if (filters.category && item.category !== filters.category) return false;
      if (filters.status && item.status !== filters.status) return false;
      if (!needle) return true;
      return (
        item.id.toLowerCase().includes(needle) ||
        item.platform.toLowerCase().includes(needle) ||
        item.orderId.toLowerCase().includes(needle) ||
        item.incidentDescription.toLowerCase().includes(needle) ||
        item.workerName.toLowerCase().includes(needle)
      );
    });

  if (filters.sort === 'oldest') {
    items.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  } else if (filters.sort === 'amount_desc') {
    items.sort(
      (a, b) =>
        parseDisputedAmount(b.disputedAmount) - parseDisputedAmount(a.disputedAmount) ||
        b.createdAt.localeCompare(a.createdAt),
    );
  } else {
    items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  return { grievances: items };
}

export function getDemoGrievanceDetails(state: AdminDemoState, grievanceId: string) {
  const entry = findEntry(state, grievanceId);
  const worker = state.workers.find((w) => w.id === entry.workerId);
  return {
    complaint: entry.complaint,
    priority: entry.priority,
    worker: {
      id: worker?.id || entry.workerId,
      fullName: worker?.fullName || entry.complaint.workerName,
      phone: worker?.phone || '9900001100',
      email: worker?.email || null,
      preferredLanguages: worker?.preferredLanguages || [entry.complaint.language],
      workPlatforms: worker?.workPlatforms || [entry.complaint.platform],
      otherPlatformName: worker?.otherPlatformName || null,
      workType: worker?.workType || entry.complaint.workerRole,
    },
    notes: entry.notes,
    submissions: entry.submissions,
    externalResponses: entry.externalResponses,
    resolution: entry.resolution,
  };
}

export function updateDemoGrievance(
  state: AdminDemoState,
  grievanceId: string,
  input: {
    status?: ComplaintStatus;
    priority?: string;
    category?: string;
    englishComplaint?: string;
    translatedComplaint?: string;
    infoRequestNote?: string;
  },
) {
  const entry = findEntry(state, grievanceId);
  if (
    input.status === undefined &&
    input.priority === undefined &&
    input.category === undefined &&
    input.englishComplaint === undefined &&
    input.translatedComplaint === undefined
  ) {
    throw new DemoRuleError(400, 'Provide at least one field to update.');
  }

  if (
    input.status &&
    ![
      'Received by GigSuno',
      'Under Admin Review',
      'Additional Information Required',
      'Ready for External Submission',
    ].includes(input.status)
  ) {
    throw new DemoRuleError(
      400,
      'Use the external submission, response, and outcome workflows for this status.',
    );
  }

  if (
    input.status &&
    input.status !== entry.complaint.status &&
    !REVIEW_TRANSITIONS[entry.complaint.status]?.includes(input.status)
  ) {
    throw new DemoRuleError(
      409,
      'That status transition is not available for this grievance.',
      'INVALID_STATUS_TRANSITION',
    );
  }

  if (input.priority !== undefined) {
    if (!VALID_PRIORITIES.has(input.priority)) {
      throw new DemoRuleError(400, 'Invalid priority value.');
    }
    entry.priority = input.priority as DemoGrievanceEntry['priority'];
    entry.complaint.updatedAt = new Date().toISOString();
  }

  if (input.category !== undefined) {
    entry.complaint.category = input.category as ComplaintRecord['category'];
  }
  if (input.englishComplaint !== undefined) {
    entry.complaint.englishComplaint = input.englishComplaint;
  }
  if (input.translatedComplaint !== undefined) {
    entry.complaint.nativeLanguageComplaint = input.translatedComplaint;
  }

  if (input.status && input.status !== entry.complaint.status) {
    const infoNote = input.infoRequestNote?.trim();
    if (input.status === 'Additional Information Required') {
      entry.complaint.tracking = {
        ...entry.complaint.tracking,
        additionalInfoRequestedText:
          infoNote || 'Additional supporting proof requested during admin review (simulated).',
      };
    }
    const timelineNote =
      input.status === 'Additional Information Required'
        ? infoNote
          ? `Additional information requested (simulated): ${infoNote}`
          : 'Additional information requested during admin review (simulated).'
        : `Demo admin updated status to ${input.status} (simulated).`;
    appendTimeline(entry.complaint, input.status, timelineNote, false);
  }

  return getDemoGrievanceDetails(state, grievanceId);
}

export function addDemoNote(
  state: AdminDemoState,
  grievanceId: string,
  noteText: string,
) {
  const entry = findEntry(state, grievanceId);
  const note = noteText.trim();
  if (!note) throw new DemoRuleError(400, 'Enter an internal note.');
  entry.notes.unshift({
    id: makeDemoId('demo-note'),
    note,
    createdAt: new Date().toISOString(),
    adminEmail: ADMIN_DEMO_IDENTITY.email,
  });
  return { ok: true };
}

export function addDemoSubmission(
  state: AdminDemoState,
  grievanceId: string,
  input: {
    confirmed?: boolean;
    submissionDate: string;
    submissionMethod: string;
    ticketId?: string;
    confirmationReference?: string;
    notes?: string;
  },
) {
  const entry = findEntry(state, grievanceId);
  if (!input.confirmed) {
    throw new DemoRuleError(400, 'Confirm that the submission occurred before recording.');
  }
  if (!['Ready for External Submission', 'Under Admin Review'].includes(entry.complaint.status)) {
    throw new DemoRuleError(
      409,
      'Review and prepare the grievance before recording an external submission.',
    );
  }
  const ticketId = input.ticketId?.trim() || null;
  const confirmationReference = input.confirmationReference?.trim() || null;
  const notes = input.notes?.trim() || null;
  if (!ticketId && !confirmationReference && !notes) {
    throw new DemoRuleError(
      400,
      'Enter a ticket ID, confirmation reference, or submission evidence note.',
    );
  }

  entry.submissions.unshift({
    id: makeDemoId('demo-sub'),
    ticketId,
    submissionDate: input.submissionDate,
    submissionMethod: input.submissionMethod,
    notes,
    confirmationReference,
    createdAt: new Date().toISOString(),
  });
  entry.complaint.tracking = {
    ...entry.complaint.tracking,
    submissionDate: input.submissionDate,
    ticketId: ticketId || entry.complaint.tracking?.ticketId,
    platformName: entry.complaint.platform,
  };
  appendTimeline(
    entry.complaint,
    'Submitted to External Platform',
    `Simulated external submission recorded via ${input.submissionMethod}.${ticketId ? ` Ticket ID: ${ticketId}.` : ''}`,
    false,
  );
  return getDemoGrievanceDetails(state, grievanceId);
}

export function addDemoExternalResponse(
  state: AdminDemoState,
  grievanceId: string,
  input: {
    responseDate: string;
    summary: string;
    status: ComplaintStatus;
  },
) {
  const entry = findEntry(state, grievanceId);
  if (!entry.submissions.length) {
    throw new DemoRuleError(
      409,
      'Record a confirmed external submission before adding a platform response.',
    );
  }
  const summary = input.summary.trim();
  if (!summary) throw new DemoRuleError(400, 'Enter a platform response summary.');

  entry.externalResponses.unshift({
    id: makeDemoId('demo-resp'),
    responseDate: input.responseDate,
    summary,
    status: input.status,
    createdAt: new Date().toISOString(),
  });
  entry.complaint.tracking = {
    ...entry.complaint.tracking,
    supportResponse: summary,
  };
  appendTimeline(
    entry.complaint,
    input.status,
    `Simulated external response dated ${input.responseDate}: ${summary}`,
    false,
  );
  return getDemoGrievanceDetails(state, grievanceId);
}

export function addDemoResolution(
  state: AdminDemoState,
  grievanceId: string,
  input: {
    outcome: ResolutionType;
    confirmedAmount: number;
    responseDate: string;
    responseSummary: string;
    notes?: string;
  },
) {
  const entry = findEntry(state, grievanceId);
  if (!entry.externalResponses.length) {
    throw new DemoRuleError(
      409,
      'A genuine external response must exist before recording a resolution.',
    );
  }
  const responseSummary = input.responseSummary.trim();
  if (!responseSummary) throw new DemoRuleError(400, 'Enter an external response summary.');
  const amount = Number(input.confirmedAmount);
  if (!Number.isFinite(amount) || amount < 0) {
    throw new DemoRuleError(400, 'Enter a valid non-negative amount.');
  }

  const notes = input.notes?.trim() || null;
  entry.resolution = {
    id: makeDemoId('demo-res'),
    outcome: input.outcome,
    confirmedAmount: amount,
    responseDate: input.responseDate,
    responseSummary,
    notes,
    workerConfirmed: false,
    createdAt: new Date().toISOString(),
  };
  entry.complaint.resolution = {
    type: input.outcome,
    recoveredAmount: amount,
    recoveredAmountDisplay: `₹${amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`,
    resolutionDate: input.responseDate,
    notes: notes || responseSummary,
    confirmedByWorker: false,
  };
  appendTimeline(
    entry.complaint,
    'Under Admin Review',
    `Simulated outcome recorded (${input.outcome}, ₹${amount}). Waiting for worker confirmation.`,
    false,
  );
  return getDemoGrievanceDetails(state, grievanceId);
}

export function getDemoAnalytics(state: AdminDemoState) {
  const total = state.grievances.length;
  const resolved = state.grievances.filter((g) => g.complaint.status === 'Resolved').length;
  const pendingStatuses = new Set<ComplaintStatus>([
    'Draft',
    'Received by GigSuno',
    'Under Admin Review',
    'Additional Information Required',
    'Ready for External Submission',
    'Submitted to External Platform',
    'Awaiting External Response',
    'Escalation Prepared',
  ]);
  const pending = state.grievances.filter((g) => pendingStatuses.has(g.complaint.status)).length;

  const monthMap = new Map<string, number>();
  const categoryMap = new Map<string, number>();
  let reviewHoursSum = 0;
  let reviewHoursCount = 0;

  for (const g of state.grievances) {
    const month = g.complaint.createdAt.slice(0, 7);
    monthMap.set(month, (monthMap.get(month) || 0) + 1);
    categoryMap.set(g.complaint.category, (categoryMap.get(g.complaint.category) || 0) + 1);

    const reviewEvent = g.complaint.timeline.find((e) => e.status === 'Under Admin Review');
    if (reviewEvent) {
      const hours =
        (Date.parse(reviewEvent.timestamp) - Date.parse(g.complaint.createdAt)) / 3_600_000;
      if (Number.isFinite(hours) && hours >= 0) {
        reviewHoursSum += hours;
        reviewHoursCount += 1;
      }
    }
  }

  const monthly = Array.from(monthMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, count]) => ({ month, count }));
  const categories = Array.from(categoryMap.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([category, count]) => ({ category, count }));

  return {
    total,
    resolved,
    pending,
    resolutionRate: total === 0 ? 0 : Number(((resolved / total) * 100).toFixed(2)),
    monthly,
    categories,
    averageInternalReviewHours:
      reviewHoursCount === 0 ? null : Number((reviewHoursSum / reviewHoursCount).toFixed(2)),
  };
}

export function buildDemoCsv(state: AdminDemoState): string {
  const header = [
    'Grievance ID (Demo)',
    'Worker Name (Demo)',
    'Platform',
    'Category',
    'Disputed Amount',
    'Incident Date',
    'Status',
    'Created At',
  ];
  const rows = state.grievances.map(({ complaint }) => [
    complaint.id,
    complaint.workerName,
    complaint.platform,
    complaint.category,
    complaint.disputedAmount,
    complaint.incidentDate,
    complaint.status,
    complaint.createdAt,
  ]);
  return [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n');
}
