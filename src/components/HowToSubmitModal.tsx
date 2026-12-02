import React, { useState } from 'react';
import { AlertCircle, Check, Copy, ExternalLink, X } from 'lucide-react';
import { ComplaintRecord } from '../types';
import { copyTextToClipboard } from '../utils/clipboard';

interface HowToSubmitModalProps {
  complaint: ComplaintRecord;
  isOpen: boolean;
  onClose: () => void;
  onShowToast: (title: string, message?: string, type?: 'success' | 'error' | 'info') => void;
}

export const HowToSubmitModal: React.FC<HowToSubmitModalProps> = ({
  complaint,
  isOpen,
  onClose,
  onShowToast,
}) => {
  const [copied, setCopied] = useState(false);
  if (!isOpen) return null;

  const copyLetter = async () => {
    await copyTextToClipboard(complaint.englishComplaint);
    setCopied(true);
    onShowToast('Letter copied', 'Paste it into a support channel you verified in the official platform app.', 'success');
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/85 flex items-center justify-center p-3 sm:p-5">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="submission-guide-title"
        className="relative w-full max-w-2xl border-4 border-black bg-white p-5 sm:p-7 shadow-[10px_10px_0_#000]"
      >
        <div className="flex items-start justify-between gap-4 border-b-2 border-black pb-4">
          <div>
            <p className="font-mono text-xs font-bold text-red-700">CASE {complaint.id}</p>
            <h2 id="submission-guide-title" className="mt-1 text-xl font-black uppercase">Prepare to contact {complaint.platform}</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close dialog" className="bg-white p-2"><X aria-hidden="true" /></button>
        </div>

        <div className="my-5 flex items-start gap-3 border-2 border-black bg-yellow-100 p-3 text-xs leading-relaxed">
          <AlertCircle aria-hidden="true" className="h-5 w-5 shrink-0 text-red-700" />
          <p>GigSuno does not send this complaint to {complaint.platform} or receive its responses. Contact the platform through a channel you verify in its official app or website. No contact details or response times are provided here.</p>
        </div>

        <ol className="grid gap-3 text-sm">
          <li><b>1. Review the letter.</b> Check the facts, amount, dates, and attachments before sharing.</li>
          <li><b>2. Open the platform’s official app.</b> Use its Help or Support section and choose the relevant order or issue.</li>
          <li><b>3. Keep your confirmation.</b> Save the ticket number or message from the platform for your own records.</li>
          <li><b>4. Ask GigSuno’s owner for case tracking.</b> External submission and outcome records are added only after owner verification.</li>
        </ol>

        <button type="button" onClick={() => void copyLetter()} className="mt-5 inline-flex items-center gap-2 bg-black px-4 py-3 text-xs text-yellow-300">
          {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
          {copied ? 'Copied' : 'Copy English grievance'}
        </button>
        <p className="mt-4 flex items-center gap-2 border-t-2 border-black pt-3 text-[11px] leading-relaxed">
          <ExternalLink aria-hidden="true" className="h-4 w-4 shrink-0" />
          This is guidance only. The worker must submit directly using a verified official platform channel.
        </p>
      </section>
    </div>
  );
};
