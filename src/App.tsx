import React, { useEffect, useRef, useState } from 'react';
import { Header } from './components/Header';
import { ToastContainer, ToastMessage } from './components/Toast';
import { ComplaintDetailsModal } from './components/ComplaintDetailsModal';
import { DashboardPage } from './pages/DashboardPage';
import { AssistantPage } from './pages/AssistantPage';
import { TrackingPage } from './pages/TrackingPage';
import { AuthPage } from './pages/AuthPage';
import { AdminPage } from './pages/AdminPage';
import { apiRequest, uploadEvidence } from './services/apiClient';
import {
  AuthenticatedUser,
  ComplaintRecord,
  DemoWorker,
  SupportedLanguage,
  WorkerProfile,
  AttachmentFile,
} from './types';

function toDemoWorker(profile: WorkerProfile): DemoWorker {
  return {
    name: profile.fullName,
    role: profile.workType,
    platform: profile.workPlatforms[0] || 'Other',
    preferredLanguage: profile.preferredLanguages[0] || 'en',
    workerId: profile.id,
    rating: '',
    city: '',
  };
}

function amountValue(value: string): number | null {
  const parsed = Number(value.replace(/[^\d.]/g, ''));
  return Number.isFinite(parsed) ? parsed : null;
}

function isIsoDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00.000Z`));
}

export function App() {
  const [user, setUser] = useState<AuthenticatedUser | null>(null);
  const [workerProfile, setWorkerProfile] = useState<WorkerProfile | null>(null);
  const [language, setLanguage] = useState<SupportedLanguage>('te');
  const [complaints, setComplaints] = useState<ComplaintRecord[]>([]);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'assistant' | 'tracking'>('dashboard');
  const [selectedComplaint, setSelectedComplaint] = useState<ComplaintRecord | null>(null);
  const [assistantPrompt, setAssistantPrompt] = useState<string>();
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [isBooting, setIsBooting] = useState(true);
  const [appError, setAppError] = useState('');
  const clientCaseIds = useRef(new Map<string, string>());
  const uploadedFiles = useRef(new Map<string, AttachmentFile>());

  const showToast = (title: string, message?: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((current) => [...current, { id, title, message, type }]);
    window.setTimeout(() => setToasts((current) => current.filter((toast) => toast.id !== id)), 4000);
  };

  const activateAccount = async (account: AuthenticatedUser) => {
    setAppError('');
    setUser(account);
    if (account.role === 'owner' || account.role === 'admin_demo') {
      setWorkerProfile(null);
      setComplaints([]);
      setIsBooting(false);
      return;
    }

    setWorkerProfile(account);
    setLanguage(account.preferredLanguages[0] || 'te');
    setIsBooting(true);
    try {
      const [profileResponse, grievancesResponse] = await Promise.all([
        apiRequest<{ worker: WorkerProfile }>('/api/workers/me'),
        apiRequest<{ grievances: ComplaintRecord[] }>('/api/workers/grievances'),
      ]);
      setWorkerProfile(profileResponse.worker);
      setLanguage(profileResponse.worker.preferredLanguages[0] || 'te');
      setComplaints(grievancesResponse.grievances);
    } catch (requestError) {
      setAppError(requestError instanceof Error ? requestError.message : 'Unable to load your account data.');
    } finally {
      setIsBooting(false);
    }
  };

  useEffect(() => {
    let active = true;
    apiRequest<{ user: AuthenticatedUser | null }>('/api/auth/me')
      .then(async ({ user: currentUser }) => {
        if (active && currentUser) await activateAccount(currentUser);
        else if (active) setIsBooting(false);
      })
      .catch((requestError: unknown) => {
        if (active) {
          setAppError(requestError instanceof Error ? requestError.message : 'Unable to connect to GigSuno.');
          setIsBooting(false);
        }
      });
    return () => { active = false; };
  }, []);

  const handleSelectLanguage = async (nextLanguage: SupportedLanguage) => {
    if (!workerProfile) return;
    const preferredLanguages = [
      nextLanguage,
      ...workerProfile.preferredLanguages.filter((item) => item !== nextLanguage),
    ].slice(0, 3);
    try {
      const response = await apiRequest<{ worker: WorkerProfile }>('/api/workers/me', {
        method: 'PATCH',
        body: {
          fullName: workerProfile.fullName,
          email: workerProfile.email || '',
          preferredLanguages,
          workPlatforms: workerProfile.workPlatforms,
          otherPlatformName: workerProfile.otherPlatformName || undefined,
          workType: workerProfile.workType,
        },
      });
      setWorkerProfile(response.worker);
      setLanguage(nextLanguage);
      showToast('Language updated', `Switched to ${nextLanguage.toUpperCase()}`, 'success');
    } catch (requestError) {
      showToast('Language not updated', requestError instanceof Error ? requestError.message : 'Please try again.', 'error');
    }
  };

  const updateComplaintState = (record: ComplaintRecord, previousId?: string) => {
    setComplaints((current) => [
      record,
      ...current.filter((item) => item.id !== record.id && item.id !== previousId),
    ]);
    setSelectedComplaint((current) =>
      current && (current.id === record.id || current.id === previousId) ? record : current,
    );
  };

  const handleSaveComplaint = async (complaint: ComplaintRecord): Promise<ComplaintRecord> => {
    if (!workerProfile) throw new Error('Sign in before saving a grievance.');
    const clientReference = complaint.id;
    const existingId = clientCaseIds.current.get(clientReference) ||
      (complaints.some((item) => item.id === clientReference) ? clientReference : undefined);
    const payload = {
      platform: complaint.platform,
      category: complaint.category,
      incidentDate: isIsoDate(complaint.incidentDate) ? complaint.incidentDate : null,
      referenceId: complaint.orderId && complaint.orderId !== 'Not Provided' ? complaint.orderId : null,
      disputedAmount: amountValue(complaint.disputedAmount),
      description: complaint.incidentDescription,
      workerArgument: complaint.workerArgument,
      requestedResolution: complaint.requestedResolution,
      preferredLanguage: complaint.language,
      englishComplaint: complaint.englishComplaint,
      translatedComplaint: complaint.nativeLanguageComplaint,
      ...(!existingId ? { clientCaseReference: clientReference } : {}),
    };

    const response = existingId
      ? await apiRequest<{ grievance: ComplaintRecord }>(`/api/workers/grievances/${encodeURIComponent(existingId)}`, {
          method: 'PATCH',
          body: payload,
        })
      : await apiRequest<{ grievance: ComplaintRecord }>('/api/workers/grievances', {
          method: 'POST',
          body: payload,
        });
    let saved = response.grievance;
    if (!saved) throw new Error('The server did not return the saved grievance.');
    if (!existingId && saved.id !== clientReference) clientCaseIds.current.set(clientReference, saved.id);
    updateComplaintState(saved, clientReference);

    const unsent = complaint.attachments.filter((file) =>
      file.file && !uploadedFiles.current.has(`${clientReference}:${file.id}`),
    );
    for (const file of unsent) {
      if (!file.file) continue;
      const uploaded = await uploadEvidence(saved.id, file.file, file.category);
      const attachment: AttachmentFile = {
        ...uploaded.attachment,
        category: file.category,
        dataUrl: file.dataUrl,
        downloadUrl: uploaded.attachment.dataUrl,
      };
      uploadedFiles.current.set(`${clientReference}:${file.id}`, attachment);
      saved = {
        ...saved,
        attachments: [...saved.attachments, attachment],
      };
      updateComplaintState(saved, clientReference);
    }
    return saved;
  };

  const handleSubmitComplaint = async (complaint: ComplaintRecord): Promise<ComplaintRecord> => {
    const saved = await handleSaveComplaint(complaint);
    const response = await apiRequest<{ grievance: ComplaintRecord }>(
      `/api/workers/grievances/${encodeURIComponent(saved.id)}/submit`,
      { method: 'POST', body: {} },
    );
    if (!response.grievance) throw new Error('The server did not return the submitted grievance.');
    updateComplaintState(response.grievance, complaint.id);
    showToast('Sent to GigSuno', 'Your grievance is now in the owner review queue. It has not been submitted to the external platform.', 'success');
    return response.grievance;
  };

  const handleConfirmResolution = async (id: string, confirmed: boolean, note?: string) => {
    const response = await apiRequest<{ grievance: ComplaintRecord }>(
      `/api/workers/grievances/${encodeURIComponent(id)}/confirm-resolution`,
      { method: 'POST', body: { confirmed, note } },
    );
    if (!response.grievance) throw new Error('The server did not return the updated grievance.');
    updateComplaintState(response.grievance);
  };

  const handleAddEvidence = async (complaintId: string, file: AttachmentFile) => {
    if (!file.file) {
      showToast('Upload unavailable', 'Choose the file again to attach it to this saved case.', 'error');
      return;
    }
    try {
      const response = await uploadEvidence(complaintId, file.file, file.category);
      const attachment: AttachmentFile = {
        ...response.attachment,
        category: file.category,
        dataUrl: file.dataUrl,
        downloadUrl: response.attachment.dataUrl,
      };
      setComplaints((current) => current.map((item) =>
        item.id === complaintId ? { ...item, attachments: [...item.attachments, attachment] } : item,
      ));
      setSelectedComplaint((current) => current?.id === complaintId
        ? { ...current, attachments: [...current.attachments, attachment] }
        : current,
      );
      showToast('Evidence uploaded', file.name, 'success');
    } catch (requestError) {
      showToast('Evidence upload failed', requestError instanceof Error ? requestError.message : 'Please try again.', 'error');
    }
  };

  const handleRemoveEvidence = async (complaintId: string, attachmentId: string) => {
    try {
      await apiRequest(`/api/workers/evidence/${encodeURIComponent(attachmentId)}`, { method: 'DELETE' });
      setComplaints((current) => current.map((item) => item.id === complaintId
        ? { ...item, attachments: item.attachments.filter((file) => file.id !== attachmentId) }
        : item,
      ));
      setSelectedComplaint((current) => current?.id === complaintId
        ? { ...current, attachments: current.attachments.filter((file) => file.id !== attachmentId) }
        : current,
      );
      showToast('Evidence removed', 'The file was removed from this grievance.', 'info');
    } catch (requestError) {
      showToast('Could not remove evidence', requestError instanceof Error ? requestError.message : 'Please try again.', 'error');
    }
  };

  const handleLogout = async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
      setUser(null);
      setWorkerProfile(null);
      setComplaints([]);
      setSelectedComplaint(null);
      setToasts([]);
      setActiveTab('dashboard');
      clientCaseIds.current.clear();
      uploadedFiles.current.clear();
    } catch (requestError) {
      showToast('Could not sign out', requestError instanceof Error ? requestError.message : 'Please try again.', 'error');
    }
  };

  const handleStartSpeaking = (prompt?: string) => {
    setAssistantPrompt(prompt);
    setActiveTab('assistant');
  };

  const worker = workerProfile ? toDemoWorker(workerProfile) : null;

  return (
    <div className="app-shell min-h-screen flex flex-col font-sans">
      {isBooting && !user ? (
        <main className="auth-loading" aria-live="polite">CONNECTING TO GIGSUNO…</main>
      ) : user?.role === 'owner' || user?.role === 'admin_demo' ? (
        <AdminPage owner={user} onLogout={() => { void handleLogout(); }} />
      ) : worker && workerProfile ? (
        <>
          <Header
            currentLanguage={language}
            onSelectLanguage={(nextLanguage) => { void handleSelectLanguage(nextLanguage); }}
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            worker={worker}
            onLogout={() => { void handleLogout(); }}
          />
          {appError && <div className="app-error-banner" role="alert">{appError}</div>}
          <main className="app-main flex-1">
            {activeTab === 'dashboard' && (
              <DashboardPage
                complaints={complaints}
                worker={worker}
                language={language}
                onStartNewComplaint={handleStartSpeaking}
                onViewComplaint={setSelectedComplaint}
                onSelectLanguage={(nextLanguage) => { void handleSelectLanguage(nextLanguage); }}
              />
            )}
            {activeTab === 'assistant' && (
              <AssistantPage
                language={language}
                worker={worker}
                initialPrompt={assistantPrompt}
                onSaveComplaint={handleSaveComplaint}
                onSubmitComplaint={handleSubmitComplaint}
                onSelectLanguage={(nextLanguage) => { void handleSelectLanguage(nextLanguage); }}
                onShowToast={showToast}
                onViewSavedComplaint={setSelectedComplaint}
              />
            )}
            {activeTab === 'tracking' && (
              <TrackingPage
                complaints={complaints}
                language={language}
                onViewComplaint={setSelectedComplaint}
                onConfirmResolution={handleConfirmResolution}
                onStartNewComplaint={() => handleStartSpeaking()}
                onSubmitComplaint={handleSubmitComplaint}
                onShowToast={showToast}
              />
            )}
          </main>
          <ComplaintDetailsModal
            complaint={selectedComplaint}
            onClose={() => setSelectedComplaint(null)}
            onConfirmResolution={handleConfirmResolution}
          onAddEvidence={(id, attachment) => { void handleAddEvidence(id, attachment); }}
          onRemoveEvidence={(id, attachmentId) => { void handleRemoveEvidence(id, attachmentId); }}
            onShowToast={showToast}
          />
        </>
      ) : (
        <>
          {appError && <div className="app-error-banner" role="alert">{appError}</div>}
          <AuthPage onAuthenticated={(account) => { void activateAccount(account); }} />
        </>
      )}

      <footer className="app-footer">
        <div className="marquee-bar" aria-label="Every worker deserves to be heard">
          <div className="marquee-track" aria-hidden="true">
            <span>★ ₹350 KATA? BOLO ★ PAYMENT KAM? BOLO ★ SURGE MISSING? BOLO ★ PENALTY GALAT? BOLO ★ EVERY WORKER DESERVES TO BE HEARD&nbsp;&nbsp;&nbsp;</span>
            <span>★ ₹350 KATA? BOLO ★ PAYMENT KAM? BOLO ★ SURGE MISSING? BOLO ★ PENALTY GALAT? BOLO ★ EVERY WORKER DESERVES TO BE HEARD&nbsp;&nbsp;&nbsp;</span>
          </div>
        </div>
        <div className="footer-disclaimer">
          <div className="footer-meta">
            <strong>GIGSUNO — EVERY WORKER DESERVES TO BE HEARD.</strong>
            <span>Worker grievance preparation and owner-reviewed case tracking</span>
          </div>
          <p>
            GigSuno is an early-stage independent product prototype demonstrating a proposed multilingual grievance-support workflow for gig workers. It is not an official grievance channel and is not currently integrated with external gig platforms. Demo records are fictional. Please do not submit real personal or sensitive information.
          </p>
          <p>
            GigSuno helps workers prepare, organise and track grievances. Complaints must be submitted through official platform channels. GigSuno does not guarantee refunds, investigate disputes or receive live platform responses.
          </p>
        </div>
      </footer>
      <ToastContainer toasts={toasts} onDismiss={(id) => setToasts((current) => current.filter((toast) => toast.id !== id))} />
    </div>
  );
}

export default App;
