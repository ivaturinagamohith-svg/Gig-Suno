import React, { useState } from 'react';
import { AlertCircle, Check, Copy, Download, FileText, X } from 'lucide-react';
import {
  AttachmentFile,
  ComplaintRecord,
  ResolutionDetails,
} from '../types';
import { copyTextToClipboard } from '../utils/clipboard';
import { HowToSubmitModal } from './HowToSubmitModal';
import { ResolutionOutcomeModal } from './ResolutionOutcomeModal';
import { FollowUpAssistantModal } from './FollowUpAssistantModal';
import { EvidenceUploader } from './EvidenceUploader';

interface ComplaintDetailsModalProps {
  complaint: ComplaintRecord | null;
  onClose: () => void;
  onConfirmResolution: (id: string, confirmed: boolean, note?: string) => Promise<void>;
  onAddEvidence: (complaintId: string, attachment: AttachmentFile) => void;
  onRemoveEvidence: (complaintId: string, attachmentId: string) => void;
  onShowToast: (title: string, message?: string, type?: 'success' | 'error' | 'info') => void;
}

export const ComplaintDetailsModal: React.FC<ComplaintDetailsModalProps> = ({
  complaint,
  onClose,
  onConfirmResolution,
  onAddEvidence,
  onRemoveEvidence,
  onShowToast,
}) => {
  const [activeView, setActiveView] = useState<'english' | 'native' | 'details' | 'tracking'>('english');
  const [copied, setCopied] = useState(false);
  const [isHowToSubmitOpen, setIsHowToSubmitOpen] = useState(false);
  const [isResolutionOpen, setIsResolutionOpen] = useState(false);
  const [isFollowUpOpen, setIsFollowUpOpen] = useState(false);

  if (!complaint) return null;

  const copyLetter = async () => {
    await copyTextToClipboard(complaint.englishComplaint);
    setCopied(true);
    onShowToast('Copied to clipboard', 'The grievance letter is ready for you to review.', 'success');
    window.setTimeout(() => setCopied(false), 2000);
  };

  const downloadReport = () => {
    const report = `GIGSUNO GRIEVANCE RECORD
Case: ${complaint.id}
Platform: ${complaint.platform}
Status: ${complaint.status}
Order / reference: ${complaint.orderId || 'Not provided'}
Incident date: ${complaint.incidentDate || 'Not provided'}
Disputed amount: ${complaint.disputedAmount || 'Not provided'}

ENGLISH GRIEVANCE
${complaint.englishComplaint}

LOCAL LANGUAGE RECORD (${complaint.language.toUpperCase()})
${complaint.nativeLanguageComplaint}

DISCLAIMER
GigSuno helps workers prepare, organise and track grievances. Complaints must be submitted through official platform channels. GigSuno does not guarantee refunds, investigate disputes or receive live platform responses.`;
    const url = URL.createObjectURL(new Blob([report], { type: 'text/plain;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `GigSuno_${complaint.id}.txt`;
    anchor.click();
    URL.revokeObjectURL(url);
    onShowToast('Record downloaded', `Saved ${complaint.id}.txt`, 'success');
  };

  const addEvidence = (attachment: AttachmentFile) => onAddEvidence(complaint.id, attachment);

  return (
    <>
      <div className="fixed inset-0 z-50 overflow-y-auto bg-black/85 flex items-center justify-center p-3 sm:p-5">
        <section role="dialog" aria-modal="true" aria-labelledby="case-details-title" className="relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden border-4 border-black bg-white shadow-[10px_10px_0_#000]">
          <header className="flex items-start justify-between gap-4 border-b-4 border-black bg-yellow-300 p-4 sm:p-6">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="bg-black px-2 py-1 font-mono text-xs font-bold text-yellow-300">{complaint.id}</span>
                <span className="font-bold">{complaint.status}</span>
                {complaint.resolution?.confirmedByWorker && <span className="bg-emerald-700 px-2 py-1 text-xs font-bold text-white">WORKER CONFIRMED</span>}
              </div>
              <h2 id="case-details-title" className="mt-2 text-xl font-black uppercase">{complaint.platform} · {complaint.category}</h2>
              <p className="mt-1 text-xs">{complaint.incidentDate || 'Incident date not provided'} · {complaint.disputedAmount || 'Amount not provided'}</p>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => void copyLetter()} aria-label={copied ? 'Copied' : 'Copy grievance letter'} className="bg-white p-2"><Copy aria-hidden="true" /></button>
              <button type="button" onClick={downloadReport} aria-label="Download grievance" className="bg-white p-2"><Download aria-hidden="true" /></button>
              <button type="button" onClick={onClose} aria-label="Close dialog" className="bg-white p-2"><X aria-hidden="true" /></button>
            </div>
          </header>

          <nav className="flex flex-wrap gap-1 border-b-2 border-black bg-white p-3" aria-label="Grievance details">
            {([
              ['english', 'English letter'],
              ['native', 'Local language'],
              ['details', 'Incident details'],
              ['tracking', 'Timeline'],
            ] as const).map(([view, label]) => (
              <button key={view} type="button" onClick={() => setActiveView(view)} className={`px-3 py-2 text-xs ${activeView === view ? 'bg-black text-yellow-300' : 'bg-white'}`}>
                {label}
              </button>
            ))}
            <button type="button" onClick={() => setIsHowToSubmitOpen(true)} className="ml-auto bg-white px-3 py-2 text-xs">How to submit</button>
            <button type="button" onClick={() => setIsFollowUpOpen(true)} className="bg-white px-3 py-2 text-xs">Draft follow-up</button>
          </nav>

          <div className="overflow-y-auto p-4 sm:p-6">
            {activeView === 'english' && (
              <pre className="whitespace-pre-wrap border-[3px] border-black bg-yellow-50 p-4 text-xs leading-relaxed">{complaint.englishComplaint || 'No English letter is available yet.'}</pre>
            )}
            {activeView === 'native' && (
              <pre className="whitespace-pre-wrap border-[3px] border-black bg-yellow-50 p-4 text-sm leading-relaxed">{complaint.nativeLanguageComplaint || 'No local-language record is available yet.'}</pre>
            )}
            {activeView === 'details' && (
              <div className="grid gap-3 text-sm sm:grid-cols-2">
                <p><b>Worker:</b> {complaint.workerName}</p>
                <p><b>Work type:</b> {complaint.workerRole}</p>
                <p><b>Platform:</b> {complaint.platform}</p>
                <p><b>Order / reference:</b> {complaint.orderId || 'Not provided'}</p>
                <p><b>Category:</b> {complaint.category}</p>
                <p><b>Incident date:</b> {complaint.incidentDate || 'Not provided'}</p>
                <p><b>Disputed amount:</b> {complaint.disputedAmount || 'Not provided'}</p>
                <p><b>Requested resolution:</b> {complaint.requestedResolution || 'Not provided'}</p>
                <p className="sm:col-span-2"><b>Worker description:</b><br />{complaint.incidentDescription}</p>
                <p className="sm:col-span-2"><b>Worker's explanation:</b><br />{complaint.workerArgument || 'Not provided'}</p>
              </div>
            )}
            {activeView === 'tracking' && (
              <div className="space-y-4">
                <div className="space-y-3">
                  {complaint.timeline.map((item, index) => (
                    <article key={`${item.timestamp}-${index}`} className="grid gap-2 border-l-4 border-red-600 bg-yellow-50 p-3 sm:grid-cols-[150px_1fr]">
                      <time className="font-mono text-[10px]">{item.timestamp}</time>
                      <div><strong className="text-xs uppercase">{item.status}</strong><p className="mt-1 text-xs">{item.note}</p></div>
                    </article>
                  ))}
                  {!complaint.timeline.length && <p className="text-sm">No status updates have been recorded.</p>}
                </div>
                {complaint.resolution && (
                  <div className="border-[3px] border-black bg-emerald-100 p-3 text-sm">
                    <strong>Owner-recorded outcome: {complaint.resolution.type} · {complaint.resolution.recoveredAmountDisplay}</strong>
                    <p className="mt-1">{complaint.resolution.confirmedByWorker ? 'You confirmed this outcome.' : 'Waiting for your confirmation.'}</p>
                    {!complaint.resolution.confirmedByWorker && (
                      <button type="button" onClick={() => setIsResolutionOpen(true)} className="mt-3 bg-black px-3 py-2 text-xs text-yellow-300">Review and confirm</button>
                    )}
                  </div>
                )}
              </div>
            )}

            <div className="mt-5 border-t-[3px] border-black pt-4">
              <div className="mb-3 flex items-start gap-2 text-xs">
                <AlertCircle aria-hidden="true" className="h-4 w-4 shrink-0 text-red-700" />
                <p>Evidence is private to this case. Only upload files you intend to share with GigSuno.</p>
              </div>
              <EvidenceUploader
                attachments={complaint.attachments}
                onAddAttachment={addEvidence}
                onRemoveAttachment={(id) => onRemoveEvidence(complaint.id, id)}
              />
            </div>
          </div>

          <footer className="flex flex-wrap justify-between gap-2 border-t-[3px] border-black bg-yellow-300 p-3">
            <p className="flex items-center gap-2 text-[10px]"><FileText aria-hidden="true" className="h-4 w-4" />Owner-confirmed external events are shown in the timeline.</p>
            <button type="button" onClick={onClose} className="bg-black px-4 py-2 text-xs text-yellow-300">{copied ? <Check aria-label="Copied" className="inline h-4 w-4" /> : 'Close'}</button>
          </footer>
        </section>
      </div>

      <HowToSubmitModal complaint={complaint} isOpen={isHowToSubmitOpen} onClose={() => setIsHowToSubmitOpen(false)} onShowToast={onShowToast} />
      {complaint.resolution && !complaint.resolution.confirmedByWorker && (
        <ResolutionOutcomeModal
          complaint={complaint}
          isOpen={isResolutionOpen}
          onClose={() => setIsResolutionOpen(false)}
          onConfirmResolution={onConfirmResolution}
          onShowToast={onShowToast}
        />
      )}
      <FollowUpAssistantModal
        complaint={complaint}
        isOpen={isFollowUpOpen}
        onClose={() => setIsFollowUpOpen(false)}
        onShowToast={onShowToast}
        initialMode={complaint.status === 'Rejected / Unresolved' ? 'reconsideration' : 'additional_info'}
      />
    </>
  );
};
