import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { ComplaintRecord } from '../types';

interface ResolutionOutcomeModalProps {
  complaint: ComplaintRecord;
  isOpen: boolean;
  onClose: () => void;
  onConfirmResolution: (id: string, confirmed: boolean, note?: string) => Promise<void>;
  onShowToast: (title: string, message?: string, type?: 'success' | 'error' | 'info') => void;
}

export const ResolutionOutcomeModal: React.FC<ResolutionOutcomeModalProps> = ({
  complaint,
  isOpen,
  onClose,
  onConfirmResolution,
  onShowToast,
}) => {
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const resolution = complaint.resolution;

  if (!isOpen) return null;

  const confirm = async (confirmed: boolean) => {
    setError('');
    setIsSaving(true);
    try {
      await onConfirmResolution(complaint.id, confirmed, note.trim() || undefined);
      onShowToast(
        confirmed ? 'Outcome confirmed' : 'Outcome not confirmed',
        confirmed
          ? 'Your case is marked resolved based on your confirmation.'
          : 'Your case remains open for owner follow-up.',
        confirmed ? 'success' : 'info',
      );
      onClose();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Your confirmation could not be saved.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/85 flex items-center justify-center p-3 sm:p-5">
      <section className="relative w-full max-w-lg border-4 border-black bg-white p-5 sm:p-7 shadow-[10px_10px_0_#000]" aria-labelledby="resolution-title">
        <div className="flex items-start justify-between gap-4 border-b-2 border-black pb-4">
          <div>
            <p className="font-mono text-xs font-bold text-red-700">{complaint.id} · {complaint.platform}</p>
            <h2 id="resolution-title" className="mt-1 text-xl font-black uppercase">Confirm recorded outcome</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close dialog" className="bg-white p-2"><X aria-hidden="true" /></button>
        </div>

        {resolution ? (
          <div className="my-4 space-y-3 text-sm">
            <p><b>Outcome recorded by GigSuno owner:</b> {resolution.type}</p>
            <p><b>Amount stated:</b> {resolution.recoveredAmountDisplay}</p>
            <p><b>Response date:</b> {resolution.resolutionDate}</p>
            <p className="whitespace-pre-wrap"><b>Summary:</b> {resolution.notes || 'No additional notes.'}</p>
          </div>
        ) : (
          <p className="my-4 text-sm">There is no owner-recorded outcome to confirm.</p>
        )}

        <label className="grid gap-1 text-xs font-bold">
          Note (optional)
          <textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength={2000} rows={3} placeholder="Add context for the owner…" />
        </label>

        {error && <p className="mt-3 flex items-center gap-2 text-sm font-bold text-red-700" role="alert"><AlertCircle aria-hidden="true" />{error}</p>}

        <div className="mt-5 flex flex-wrap justify-end gap-3 border-t-2 border-black pt-4">
          <button type="button" onClick={() => void confirm(false)} disabled={isSaving || !resolution} className="bg-white px-3 py-2 text-xs">
            I don’t confirm
          </button>
          <button type="button" onClick={() => void confirm(true)} disabled={isSaving || !resolution} className="inline-flex items-center gap-2 bg-black px-3 py-2 text-xs text-yellow-300">
            <CheckCircle2 aria-hidden="true" className="h-4 w-4" />
            {isSaving ? 'Saving…' : 'Confirm resolved'}
          </button>
        </div>
      </section>
    </div>
  );
};
