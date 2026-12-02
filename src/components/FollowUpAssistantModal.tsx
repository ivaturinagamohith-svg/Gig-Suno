import React, { useState } from 'react';
import { Check, Copy, Download, X } from 'lucide-react';
import { ComplaintRecord } from '../types';
import { FollowUpAssistant } from '../services/followUpAssistant';
import { copyTextToClipboard } from '../utils/clipboard';

type FollowUpMode = 'additional_info' | 'reconsideration' | 'chaser';

interface FollowUpAssistantModalProps {
  complaint: ComplaintRecord;
  isOpen: boolean;
  onClose: () => void;
  onShowToast: (title: string, message?: string, type?: 'success' | 'error' | 'info') => void;
  initialMode?: FollowUpMode;
}

export const FollowUpAssistantModal: React.FC<FollowUpAssistantModalProps> = ({
  complaint,
  isOpen,
  onClose,
  onShowToast,
  initialMode = 'additional_info',
}) => {
  const [mode, setMode] = useState<FollowUpMode>(initialMode);
  const [requestedInfo, setRequestedInfo] = useState('');
  const [providedDetails, setProvidedDetails] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [reviewGrounds, setReviewGrounds] = useState('');
  const [daysOverdue, setDaysOverdue] = useState('');
  const [generatedText, setGeneratedText] = useState('');
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const canGenerate = mode === 'additional_info'
    ? Boolean(requestedInfo.trim() && providedDetails.trim())
    : mode === 'reconsideration'
      ? Boolean(rejectionReason.trim() && reviewGrounds.trim())
      : daysOverdue !== '' && Number(daysOverdue) >= 0;

  const generate = () => {
    if (!canGenerate) return;
    const text = mode === 'additional_info'
      ? FollowUpAssistant.generateAdditionalInfoResponse(complaint, requestedInfo, providedDetails)
      : mode === 'reconsideration'
        ? FollowUpAssistant.generateReconsiderationRequest(complaint, rejectionReason, reviewGrounds)
        : FollowUpAssistant.generateFollowUpChaser(complaint, Number(daysOverdue));
    setGeneratedText(text);
  };

  const copy = async () => {
    await copyTextToClipboard(generatedText);
    setCopied(true);
    onShowToast('Copied to clipboard', 'Review the draft before sending it through a verified platform channel.', 'success');
    window.setTimeout(() => setCopied(false), 2000);
  };

  const download = () => {
    const url = URL.createObjectURL(new Blob([generatedText], { type: 'text/plain;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `GigSuno_FOLLOW_UP_${complaint.id}.txt`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/85 flex items-center justify-center p-3 sm:p-5">
      <section role="dialog" aria-modal="true" aria-labelledby="followup-title" className="w-full max-w-3xl border-4 border-black bg-white p-5 shadow-[10px_10px_0_#000]">
        <div className="flex items-start justify-between gap-4 border-b-2 border-black pb-4">
          <div>
            <p className="font-mono text-xs font-bold text-red-700">{complaint.id} · {complaint.platform}</p>
            <h2 id="followup-title" className="mt-1 text-xl font-black uppercase">Draft a follow-up</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close dialog" className="bg-white p-2"><X aria-hidden="true" /></button>
        </div>

        <div className="my-4 flex flex-wrap gap-2">
          {([
            ['additional_info', 'Additional information'],
            ['reconsideration', 'Request a review'],
            ['chaser', 'Ask for an update'],
          ] as const).map(([value, title]) => (
            <button type="button" key={value} onClick={() => { setMode(value); setGeneratedText(''); }} className={`px-3 py-2 text-xs ${mode === value ? 'bg-black text-yellow-300' : 'bg-white'}`}>
              {title}
            </button>
          ))}
        </div>

        <div className="grid gap-3">
          {mode === 'additional_info' && (
            <>
              <label className="grid gap-1 text-xs font-bold">What did platform support ask for?<textarea required value={requestedInfo} onChange={(event) => setRequestedInfo(event.target.value)} maxLength={5000} rows={2} /></label>
              <label className="grid gap-1 text-xs font-bold">Your factual response<textarea required value={providedDetails} onChange={(event) => setProvidedDetails(event.target.value)} maxLength={10000} rows={3} /></label>
            </>
          )}
          {mode === 'reconsideration' && (
            <>
              <label className="grid gap-1 text-xs font-bold">Reason actually provided by the platform<textarea required value={rejectionReason} onChange={(event) => setRejectionReason(event.target.value)} maxLength={5000} rows={2} /></label>
              <label className="grid gap-1 text-xs font-bold">Your factual grounds for review<textarea required value={reviewGrounds} onChange={(event) => setReviewGrounds(event.target.value)} maxLength={10000} rows={3} /></label>
            </>
          )}
          {mode === 'chaser' && (
            <>
              <label className="grid max-w-xs gap-1 text-xs font-bold">Days since the update was expected (if known)<input type="number" min="0" max="3650" value={daysOverdue} onChange={(event) => setDaysOverdue(event.target.value)} /></label>
              <p className="text-xs leading-relaxed">No platform response-time guarantee is assumed. The draft asks for a status update and uses the submission details recorded for this case.</p>
            </>
          )}
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={generate} disabled={!canGenerate} className="bg-black px-4 py-2 text-xs text-yellow-300">Generate draft</button>
          {generatedText && (
            <>
              <button type="button" onClick={() => void copy()} className="inline-flex items-center gap-1 bg-white px-3 py-2 text-xs">{copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}Copy</button>
              <button type="button" onClick={download} className="inline-flex items-center gap-1 bg-white px-3 py-2 text-xs"><Download aria-hidden="true" />Download</button>
            </>
          )}
        </div>
        {generatedText && <pre className="mt-4 max-h-72 overflow-auto border-2 border-black bg-yellow-50 p-3 text-xs leading-relaxed whitespace-pre-wrap">{generatedText}</pre>}
        <p className="mt-4 border-t-2 border-black pt-3 text-[11px] leading-relaxed">This draft is not sent automatically. Review every detail and submit it yourself through a channel verified in the official platform app.</p>
      </section>
    </div>
  );
};
