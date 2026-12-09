import React, { useEffect, useMemo, useState } from 'react';
import { Download, Search, ShieldCheck, Users, FileText, Clock, CheckCircle2, LogOut, RefreshCw, RotateCcw } from 'lucide-react';
import { AdminDemoProfile, ComplaintRecord, ComplaintStatus, OwnerProfile } from '../types';
import { apiRequest, isStandaloneMode } from '../services/apiClient';
import { buildStandaloneCsv } from '../services/localStore';

interface AdminPageProps {
  owner: OwnerProfile | AdminDemoProfile;
  onLogout: () => void;
}

interface OwnerOverview {
  totalWorkers: number;
  totalGrievances: number;
  byStatus: Record<string, number>;
}

interface WorkerRow {
  id: string;
  fullName: string;
  phone: string;
  email: string | null;
  workPlatforms: string[];
  workType: string;
  createdAt: string;
  grievanceCount: number;
}

interface CaseDetails {
  complaint: ComplaintRecord;
  priority: string;
  worker: { id: string; fullName: string; phone: string; email: string | null; workPlatforms: string[] };
  notes: Array<{ id: string; note: string; createdAt: string; adminEmail: string }>;
  submissions: Array<{ id: string; ticketId: string | null; submissionDate: string; submissionMethod: string; confirmationReference: string | null }>;
  externalResponses: Array<{ id: string; responseDate: string; summary: string; status: ComplaintStatus }>;
  resolution: null | { outcome: string; confirmedAmount: number; responseDate: string; responseSummary: string; workerConfirmed: boolean };
}

const today = () => new Date().toISOString().slice(0, 10);

function openAttachmentPreview(event: React.MouseEvent<HTMLAnchorElement>, dataUrl?: string): void {
  if (!dataUrl || !dataUrl.startsWith('data:')) return;
  event.preventDefault();
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return;
  const header = dataUrl.slice(5, commaIdx);
  const mime = header.split(';')[0] || 'application/octet-stream';
  const raw = dataUrl.slice(commaIdx + 1);
  const isBase64 = header.includes(';base64');
  const bytes = isBase64
    ? Uint8Array.from(atob(raw), (ch) => ch.charCodeAt(0))
    : new TextEncoder().encode(decodeURIComponent(raw));
  const blobUrl = URL.createObjectURL(new Blob([bytes], { type: mime }));
  window.open(blobUrl, '_blank', 'noopener,noreferrer');
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
}

export const AdminPage: React.FC<AdminPageProps> = ({ owner, onLogout }) => {
  const isDemo = owner.role === 'admin_demo';
  const apiBase = isDemo ? '/api/admin-demo' : '/api/admin';

  const [overview, setOverview] = useState<OwnerOverview | null>(null);
  const [grievances, setGrievances] = useState<ComplaintRecord[]>([]);
  const [workers, setWorkers] = useState<WorkerRow[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [details, setDetails] = useState<CaseDetails | null>(null);
  const [section, setSection] = useState<'cases' | 'workers' | 'analytics'>('cases');
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [priority, setPriority] = useState('Medium');
  const [status, setStatus] = useState<ComplaintStatus>('Under Admin Review');
  const [infoRequestNote, setInfoRequestNote] = useState('');
  const [submissionDate, setSubmissionDate] = useState(today());
  const [submissionMethod, setSubmissionMethod] = useState('partner app');
  const [ticketId, setTicketId] = useState('');
  const [confirmationReference, setConfirmationReference] = useState('');
  const [submissionNote, setSubmissionNote] = useState('');
  const [submissionConfirmed, setSubmissionConfirmed] = useState(false);
  const [responseDate, setResponseDate] = useState(today());
  const [responseSummary, setResponseSummary] = useState('');
  const [responseStatus, setResponseStatus] = useState<ComplaintStatus>('External Response Received');
  const [resolutionOutcome, setResolutionOutcome] = useState('Full refund');
  const [resolutionAmount, setResolutionAmount] = useState('0');
  const [resolutionSummary, setResolutionSummary] = useState('');
  const [resolutionNotes, setResolutionNotes] = useState('');

  const refresh = async (targetId = selectedId) => {
    setError('');
    setIsLoading(true);
    try {
      const [overviewResponse, casesResponse, workersResponse] = await Promise.all([
        apiRequest<OwnerOverview>(`${apiBase}/overview`),
        apiRequest<{ grievances: ComplaintRecord[] }>(`${apiBase}/grievances`),
        apiRequest<{ workers: WorkerRow[] }>(`${apiBase}/workers`),
      ]);
      setOverview(overviewResponse);
      setGrievances(casesResponse.grievances);
      setWorkers(workersResponse.workers);
      if (targetId) {
        const detailResponse = await apiRequest<CaseDetails>(`${apiBase}/grievances/${encodeURIComponent(targetId)}`);
        setDetails(detailResponse);
        setStatus(detailResponse.complaint.status);
        setPriority(detailResponse.priority);
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to load admin records.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void refresh();
  }, [apiBase]);

  useEffect(() => {
    if (!selectedId) {
      setDetails(null);
      return;
    }
    apiRequest<CaseDetails>(`${apiBase}/grievances/${encodeURIComponent(selectedId)}`)
      .then((response) => {
        setDetails(response);
        setStatus(response.complaint.status);
        setPriority(response.priority);
        setInfoRequestNote('');
      })
      .catch((requestError: unknown) => setError(requestError instanceof Error ? requestError.message : 'Unable to load case details.'));
  }, [selectedId, apiBase]);

  const filteredCases = useMemo(() => {
    const needle = search.toLowerCase();
    return grievances.filter((item) =>
      !needle ||
      item.id.toLowerCase().includes(needle) ||
      item.platform.toLowerCase().includes(needle) ||
      item.incidentDescription.toLowerCase().includes(needle) ||
      item.workerName.toLowerCase().includes(needle)
    );
  }, [grievances, search]);

  const selectedComplaint = details?.complaint;
  const allowedReviewStatuses = selectedComplaint?.status === 'Received by GigSuno'
    ? ['Received by GigSuno', 'Under Admin Review']
    : selectedComplaint?.status === 'Under Admin Review'
      ? ['Under Admin Review', 'Additional Information Required', 'Ready for External Submission']
      : selectedComplaint?.status === 'Ready for External Submission'
        ? ['Ready for External Submission', 'Under Admin Review']
        : selectedComplaint?.status === 'Additional Information Required' || selectedComplaint?.status === 'External Response Received'
          ? [selectedComplaint.status, 'Under Admin Review']
          : selectedComplaint ? [selectedComplaint.status] : [];

  const runAction = async (path: string, method: 'POST' | 'PATCH', body: Record<string, unknown>) => {
    if (!selectedId) return;
    setIsSaving(true);
    setError('');
    try {
      await apiRequest(path, { method, body });
      await refresh();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'The update could not be saved.');
    } finally {
      setIsSaving(false);
    }
  };

  const saveStatus = async () => {
    await runAction(
      `${apiBase}/grievances/${encodeURIComponent(selectedId)}`,
      'PATCH',
      {
        priority,
        ...(status !== selectedComplaint?.status ? { status } : {}),
        ...(status === 'Additional Information Required' && infoRequestNote.trim()
          ? { infoRequestNote: infoRequestNote.trim() }
          : {}),
      },
    );
    setInfoRequestNote('');
  };
  const saveNote = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!note.trim()) return;
    await runAction(`${apiBase}/grievances/${encodeURIComponent(selectedId)}/notes`, 'POST', { note });
    setNote('');
  };
  const saveSubmission = async (event: React.FormEvent) => {
    event.preventDefault();
    await runAction(`${apiBase}/grievances/${encodeURIComponent(selectedId)}/submissions`, 'POST', {
      confirmed: true,
      submissionDate,
      submissionMethod,
      ticketId: ticketId.trim() || undefined,
      confirmationReference: confirmationReference.trim() || undefined,
      notes: submissionNote.trim() || undefined,
    });
    setSubmissionConfirmed(false);
  };
  const saveResponse = (event: React.FormEvent) => {
    event.preventDefault();
    return runAction(`${apiBase}/grievances/${encodeURIComponent(selectedId)}/responses`, 'POST', {
      responseDate,
      summary: responseSummary,
      status: responseStatus,
    });
  };
  const saveResolution = (event: React.FormEvent) => {
    event.preventDefault();
    return runAction(`${apiBase}/grievances/${encodeURIComponent(selectedId)}/resolution`, 'POST', {
      outcome: resolutionOutcome,
      confirmedAmount: Number(resolutionAmount),
      responseDate,
      responseSummary: resolutionSummary,
      notes: resolutionNotes.trim() || undefined,
    });
  };

  const handleResetDemo = async () => {
    if (!isDemo) return;
    setIsSaving(true);
    setError('');
    try {
      await apiRequest('/api/admin-demo/reset', { method: 'POST', body: {} });
      setSelectedId('');
      setDetails(null);
      await refresh('');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to reset demo data.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="admin-shell">
      <header className="admin-topbar">
        <div className="admin-wordmark"><span>GIG</span><strong>SUNO</strong><small>{isDemo ? 'ADMIN DEMO' : 'OWNER PORTAL'}</small></div>
        <div className="admin-account">
          <ShieldCheck aria-hidden="true" />
          <span>{owner.role === 'admin_demo' ? owner.label : owner.email}</span>
          <button type="button" onClick={onLogout} aria-label="Sign out"><LogOut aria-hidden="true" /> Sign out</button>
        </div>
      </header>

      <main className="admin-content">
        <div className="admin-heading">
          <div><p>{isDemo ? 'INTERACTIVE DEMO · FICTIONAL DATA ONLY' : 'OWNER-ONLY OPERATIONS'}</p><h1>CASE CONTROL</h1></div>
          <div className="admin-heading-actions">
            {isDemo && (
              <button type="button" onClick={() => void handleResetDemo()} disabled={isLoading || isSaving}>
                <RotateCcw aria-hidden="true" /> Reset demo
              </button>
            )}
            <button type="button" onClick={() => void refresh()} disabled={isLoading}><RefreshCw aria-hidden="true" /> Refresh</button>
          </div>
        </div>

        {isDemo && (
          <div className="admin-demo-notice" role="status">
            You're exploring the GigSuno Admin Demo. All records and actions shown here are fictional and for demonstration purposes only.
          </div>
        )}

        {error && <div className="admin-error" role="alert">{error}</div>}

        <section className="admin-metrics" aria-label="Platform overview">
          <article><span><Users aria-hidden="true" /> WORKERS</span><strong>{overview?.totalWorkers ?? '—'}</strong></article>
          <article><span><FileText aria-hidden="true" /> GRIEVANCES</span><strong>{overview?.totalGrievances ?? '—'}</strong></article>
          <article><span><Clock aria-hidden="true" /> UNDER REVIEW</span><strong>{overview?.byStatus['Under Admin Review'] ?? 0}</strong></article>
          <article><span><CheckCircle2 aria-hidden="true" /> WORKER-CONFIRMED RESOLUTIONS</span><strong>{overview?.byStatus.Resolved ?? 0}</strong></article>
        </section>

        <nav className="admin-tabs" aria-label={isDemo ? 'Admin demo sections' : 'Owner portal sections'}>
          <button className={section === 'cases' ? 'active' : ''} onClick={() => setSection('cases')}>Grievances</button>
          <button className={section === 'workers' ? 'active' : ''} onClick={() => setSection('workers')}>Workers</button>
          <button className={section === 'analytics' ? 'active' : ''} onClick={() => setSection('analytics')}>Analytics</button>
          {isStandaloneMode() ? (
            <button
              type="button"
              onClick={() => {
                const csv = buildStandaloneCsv();
                const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
                const url = URL.createObjectURL(blob);
                const link = document.createElement('a');
                link.href = url;
                link.download = isDemo ? 'gigsuno-admin-demo-grievances.csv' : 'gigsuno-grievances.csv';
                link.click();
                URL.revokeObjectURL(url);
              }}
            >
              <Download aria-hidden="true" /> Export CSV
            </button>
          ) : (
            <a href={`${apiBase}/export.csv`} download><Download aria-hidden="true" /> Export CSV</a>
          )}
        </nav>

        {section === 'cases' && (
          <div className="admin-workspace">
            <section className="admin-case-list" aria-label="Grievance list">
              <label className="admin-search"><Search aria-hidden="true" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search ID, worker, platform…" /></label>
              {isLoading ? <p className="admin-empty">Loading grievance records…</p> : filteredCases.length === 0 ? <p className="admin-empty">No grievances found.</p> : (
                filteredCases.map((item) => (
                  <button type="button" key={item.id} className={`admin-case-row ${selectedId === item.id ? 'selected' : ''}`} onClick={() => setSelectedId(item.id)}>
                    <span><strong>{item.platform}</strong><small>{item.id} · {item.workerName}</small></span>
                    <span className="admin-case-amount">{item.disputedAmount || '—'}</span>
                    <em>{item.status}</em>
                  </button>
                ))
              )}
            </section>

            <section className="admin-case-detail" aria-live="polite">
              {!selectedComplaint ? (
                <div className="admin-empty admin-detail-empty"><FileText aria-hidden="true" /><p>Select a grievance to review its record.</p></div>
              ) : (
                <>
                  <div className="admin-detail-heading">
                    <div><span>{selectedComplaint.id}</span><h2>{selectedComplaint.platform} · {selectedComplaint.category}</h2><p>{details?.worker.fullName} · {details?.worker.phone}</p></div>
                    <strong>{selectedComplaint.disputedAmount || 'AMOUNT NOT PROVIDED'}</strong>
                  </div>
                  <div className="admin-case-summary">
                    <p><b>Incident date</b> {selectedComplaint.incidentDate || 'Not provided'}</p>
                    <p><b>Order / reference</b> {selectedComplaint.orderId || 'Not provided'}</p>
                    <p><b>Worker description</b></p><blockquote>{selectedComplaint.incidentDescription}</blockquote>
                    <p><b>Requested resolution</b></p><blockquote>{selectedComplaint.requestedResolution || 'Not provided'}</blockquote>
                    {selectedComplaint.tracking?.additionalInfoRequestedText && (
                      <>
                        <p><b>Info requested</b></p>
                        <blockquote>{selectedComplaint.tracking.additionalInfoRequestedText}</blockquote>
                      </>
                    )}
                    <p><b>English grievance letter</b></p><pre>{selectedComplaint.englishComplaint}</pre>
                    <p><b>Evidence</b> {selectedComplaint.attachments.length ? selectedComplaint.attachments.map((file) => <a key={file.id} href={file.dataUrl} target="_blank" rel="noreferrer" onClick={(event) => openAttachmentPreview(event, file.dataUrl)}>{file.name}</a>) : 'No evidence attached.'}</p>
                    {isDemo && selectedComplaint.attachments.some((file) => file.dataUrl && file.type.startsWith('image/')) && (
                      <div className="admin-evidence-previews">
                        {selectedComplaint.attachments
                          .filter((file) => file.dataUrl && file.type.startsWith('image/'))
                          .map((file) => (
                            <img key={file.id} src={file.dataUrl} alt={`${file.name} preview`} />
                          ))}
                      </div>
                    )}
                  </div>

                  <div className="admin-action-grid">
                    <form onSubmit={(event) => { event.preventDefault(); void saveStatus(); }}>
                      <h3>Review status</h3>
                      <label>Status<select value={status} disabled={allowedReviewStatuses.length < 2} onChange={(event) => setStatus(event.target.value as ComplaintStatus)}>{allowedReviewStatuses.map((item) => <option key={item}>{item}</option>)}</select></label>
                      {status === 'Additional Information Required' && status !== selectedComplaint?.status && (
                        <label>Information requested from worker<textarea value={infoRequestNote} onChange={(event) => setInfoRequestNote(event.target.value)} maxLength={2000} placeholder="Specify what proof or clarification is needed…" /></label>
                      )}
                      <label>Priority<select value={priority} onChange={(event) => setPriority(event.target.value)}>{['Low', 'Medium', 'High', 'Urgent'].map((item) => <option key={item}>{item}</option>)}</select></label>
                      <button disabled={isSaving}>Save review</button>
                    </form>

                    <form onSubmit={saveNote}>
                      <h3>Private owner note</h3>
                      <label>Internal note<textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength={10000} required /></label>
                      <button disabled={isSaving}>Add private note</button>
                    </form>

                    <form onSubmit={saveSubmission}>
                      <h3>Confirm external submission</h3>
                      <p>Only record this after you personally verify the worker submitted through a platform channel.</p>
                      <label>Date<input type="date" value={submissionDate} onChange={(event) => setSubmissionDate(event.target.value)} required /></label>
                      <label>Channel<select value={submissionMethod} onChange={(event) => setSubmissionMethod(event.target.value)}><option value="partner app">Partner app</option><option value="official email">Official email</option><option value="other official channel">Other official channel</option></select></label>
                      <label>Ticket ID (if provided)<input value={ticketId} onChange={(event) => setTicketId(event.target.value)} maxLength={160} /></label>
                      <label>Confirmation reference<input value={confirmationReference} onChange={(event) => setConfirmationReference(event.target.value)} maxLength={255} /></label>
                      <label>Verification note<textarea value={submissionNote} onChange={(event) => setSubmissionNote(event.target.value)} maxLength={10000} /></label>
                      <label className="admin-confirm"><input type="checkbox" checked={submissionConfirmed} onChange={(event) => setSubmissionConfirmed(event.target.checked)} required /> I verified that this submission actually occurred.</label>
                      <button disabled={isSaving || !submissionConfirmed}>Record verified submission</button>
                    </form>

                    <form onSubmit={saveResponse}>
                      <h3>Record platform response</h3>
                      <p>Enter only a response received from the platform; GigSuno does not receive live platform replies.</p>
                      <label>Response date<input type="date" value={responseDate} onChange={(event) => setResponseDate(event.target.value)} required /></label>
                      <label>Recorded status<select value={responseStatus} onChange={(event) => setResponseStatus(event.target.value as ComplaintStatus)}>{['External Response Received', 'Additional Information Required', 'Escalation Prepared', 'Rejected / Unresolved'].map((item) => <option key={item}>{item}</option>)}</select></label>
                      <label>Platform response summary<textarea value={responseSummary} onChange={(event) => setResponseSummary(event.target.value)} maxLength={10000} required /></label>
                      <button disabled={isSaving || details.submissions.length === 0}>Record external response</button>
                      {details.submissions.length === 0 && <small>First record a verified external submission.</small>}
                    </form>

                    <form onSubmit={saveResolution}>
                      <h3>Record an external outcome</h3>
                      <p>The worker must separately confirm the outcome before the case is marked resolved.</p>
                      {details.externalResponses.map((response) => <blockquote key={response.id}>{response.responseDate} · {response.status}: {response.summary}</blockquote>)}
                      <label>Outcome<select value={resolutionOutcome} onChange={(event) => setResolutionOutcome(event.target.value)}>{['Full refund', 'Partial refund', 'Payment correction', 'Other resolution'].map((item) => <option key={item}>{item}</option>)}</select></label>
                      <label>Confirmed amount (₹)<input type="number" min="0" step="0.01" value={resolutionAmount} onChange={(event) => setResolutionAmount(event.target.value)} required /></label>
                      <label>Response date<input type="date" value={responseDate} onChange={(event) => setResponseDate(event.target.value)} required /></label>
                      <label>External response summary<textarea value={resolutionSummary} onChange={(event) => setResolutionSummary(event.target.value)} maxLength={10000} required /></label>
                      <label>Internal note<textarea value={resolutionNotes} onChange={(event) => setResolutionNotes(event.target.value)} maxLength={10000} /></label>
                      <button disabled={isSaving || details.externalResponses.length === 0}>Record outcome for worker confirmation</button>
                      {details.externalResponses.length === 0 && <small>Record a genuine platform response before an outcome.</small>}
                    </form>
                  </div>

                  <section className="admin-history">
                    <h3>Timeline and internal notes</h3>
                    {[...selectedComplaint.timeline.map((item, index) => ({ id: `${item.timestamp}-${index}`, text: `${item.status}: ${item.note}`, date: item.timestamp })), ...(details?.notes || []).map((item) => ({ id: item.id, text: `PRIVATE NOTE · ${item.adminEmail}: ${item.note}`, date: item.createdAt }))].map((item) => (
                      <p key={item.id}><time>{new Date(item.date).toLocaleString()}</time><span>{item.text}</span></p>
                    ))}
                    {details?.resolution && <p><time>{details.resolution.responseDate}</time><span>Outcome: {details.resolution.outcome}, ₹{details.resolution.confirmedAmount}. Worker confirmed: {details.resolution.workerConfirmed ? 'Yes' : 'No'}.</span></p>}
                  </section>
                </>
              )}
            </section>
          </div>
        )}

        {section === 'workers' && (
          <section className="admin-table-wrap">
            <h2>{isDemo ? 'Sample worker accounts (fictional)' : 'Worker accounts'}</h2>
            <div className="admin-table-scroll"><table><thead><tr><th>Name</th><th>Mobile</th><th>Platforms</th><th>Work</th><th>Cases</th><th>Joined</th></tr></thead><tbody>
              {workers.map((worker) => <tr key={worker.id}><td>{worker.fullName}<small>{worker.email || 'No email'}</small></td><td>{worker.phone}</td><td>{worker.workPlatforms.join(', ')}</td><td>{worker.workType}</td><td>{worker.grievanceCount}</td><td>{new Date(worker.createdAt).toLocaleDateString()}</td></tr>)}
            </tbody></table></div>
          </section>
        )}

        {section === 'analytics' && <AdminAnalytics apiBase={apiBase} />}
      </main>
    </div>
  );
};

const AdminAnalytics: React.FC<{ apiBase: string }> = ({ apiBase }) => {
  const [data, setData] = useState<{
    total: number;
    resolved: number;
    pending: number;
    resolutionRate: number;
    monthly: Array<{ month: string; count: number }>;
    categories: Array<{ category: string; count: number }>;
    averageInternalReviewHours: number | null;
  } | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest<typeof data>(`${apiBase}/analytics`)
      .then((response) => setData(response))
      .catch((requestError: unknown) => setError(requestError instanceof Error ? requestError.message : 'Unable to load analytics.'));
  }, [apiBase]);

  if (error) return <div className="admin-error" role="alert">{error}</div>;
  if (!data) return <p className="admin-empty">Loading analytics…</p>;
  const maxMonthly = Math.max(1, ...data.monthly.map((item) => item.count));
  return (
    <section className="admin-analytics">
      <div className="admin-analytics-summary">
        <article><span>Total cases</span><strong>{data.total}</strong></article>
        <article><span>Open cases</span><strong>{data.pending}</strong></article>
        <article><span>Worker-confirmed resolved</span><strong>{data.resolved}</strong></article>
        <article><span>Resolution rate</span><strong>{data.resolutionRate}%</strong></article>
        <article><span>Average time to initial review</span><strong>{data.averageInternalReviewHours === null ? '—' : `${data.averageInternalReviewHours} h`}</strong></article>
      </div>
      <div className="admin-chart-grid">
        <article><h2>Grievances by month</h2>{data.monthly.length ? data.monthly.map((item) => <p className="admin-bar-row" key={item.month}><span>{item.month}</span><i><b style={{ width: `${(item.count / maxMonthly) * 100}%` }} /></i><strong>{item.count}</strong></p>) : <p>No cases recorded yet.</p>}</article>
        <article><h2>Grievances by category</h2>{data.categories.length ? data.categories.map((item) => <p className="admin-bar-row" key={item.category}><span>{item.category}</span><i><b style={{ width: `${(item.count / Math.max(1, data.total)) * 100}%` }} /></i><strong>{item.count}</strong></p>) : <p>No cases recorded yet.</p>}</article>
      </div>
    </section>
  );
};
