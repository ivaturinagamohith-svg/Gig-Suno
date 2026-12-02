import React, { useRef, useState } from 'react';
import { Paperclip, X, Image as ImageIcon, FileText, ShieldCheck, Tag } from 'lucide-react';
import { AttachmentFile, AttachmentCategory } from '../types';

interface EvidenceUploaderProps {
  attachments: AttachmentFile[];
  onAddAttachment: (attachment: AttachmentFile) => void;
  onRemoveAttachment: (id: string) => void;
  disabled?: boolean;
}

export const EvidenceUploader: React.FC<EvidenceUploaderProps> = ({
  attachments,
  onAddAttachment,
  onRemoveAttachment,
  disabled = false
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedCategory, setSelectedCategory] = useState<AttachmentCategory>('Incident Evidence');
  const [uploadError, setUploadError] = useState('');

  const categories: AttachmentCategory[] = [
    'Incident Evidence',
    'Support ticket confirmation',
    'Platform replies',
    'Payment statements',
    'Refund confirmation'
  ];

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploadError('');

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const extension = file.name.split('.').pop()?.toLowerCase();
      if (!['image/jpeg', 'image/png', 'application/pdf'].includes(file.type) ||
          !['jpg', 'jpeg', 'png', 'pdf'].includes(extension || '')) {
        setUploadError('Only JPG, PNG, and PDF evidence files are accepted.');
        continue;
      }
      if (file.size === 0 || file.size > 10 * 1024 * 1024) {
        setUploadError('Each file must be smaller than 10 MB.');
        continue;
      }
      const isImage = file.type.startsWith('image/');

      if (isImage) {
        const reader = new FileReader();
        reader.onload = (event) => {
          const newAtt: AttachmentFile = {
            id: `att-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
            name: file.name,
            size: file.size,
            type: file.type,
            category: selectedCategory,
            dataUrl: event.target?.result as string,
            file,
            uploadedAt: new Date().toISOString()
          };
          onAddAttachment(newAtt);
        };
        reader.onerror = () => setUploadError(`Could not read ${file.name}.`);
        reader.readAsDataURL(file);
      } else {
        const newAtt: AttachmentFile = {
          id: `att-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
          name: file.name,
          size: file.size,
          type: file.type || 'application/octet-stream',
          category: selectedCategory,
          file,
          uploadedAt: new Date().toISOString()
        };
        onAddAttachment(newAtt);
      }
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const getCategoryColor = (cat?: AttachmentCategory) => {
    switch (cat) {
      case 'Support ticket confirmation':
        return 'bg-blue-500/15 text-blue-400 border-blue-500/30';
      case 'Platform replies':
        return 'bg-purple-500/15 text-purple-400 border-purple-500/30';
      case 'Payment statements':
        return 'bg-amber-500/15 text-amber-400 border-amber-500/30';
      case 'Refund confirmation':
        return 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30';
      default:
        return 'bg-slate-500/15 text-slate-300 border-slate-500/30';
    }
  };

  return (
    <div className="space-y-3">
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/jpeg,image/png,application/pdf,.jpg,.jpeg,.png,.pdf"
        className="hidden"
        onChange={handleFileChange}
        disabled={disabled}
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {/* Proof Type Selector */}
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value as AttachmentCategory)}
            className="bg-navy-950 border border-slate-700 text-slate-300 text-xs rounded-xl px-2.5 py-1.5 focus:outline-none focus:border-saffron-500"
          >
            {categories.map((c) => (
              <option key={c} value={c}>
                Category: {c}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={disabled}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-navy-800/90 hover:bg-navy-700/80 border border-slate-700 text-xs font-semibold text-slate-200 transition-colors shadow-sm disabled:opacity-50"
          >
            <Paperclip className="w-3.5 h-3.5 text-saffron-400" />
            <span>Upload ({attachments.length})</span>
          </button>
        </div>

        {uploadError && <p className="text-xs font-bold text-red-500" role="alert">{uploadError}</p>}

        <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
          <span>Private local storage</span>
        </div>
      </div>

      {/* Attachments preview grid */}
      {attachments.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2">
          {attachments.map((att) => (
            <div
              key={att.id}
              className="flex items-center justify-between p-2 rounded-xl bg-navy-900/90 border border-slate-800 text-xs"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {att.dataUrl && att.type.startsWith('image/') ? (
                  <img
                    src={att.dataUrl}
                    alt={att.name}
                    className="w-10 h-10 rounded-lg object-cover border border-slate-700 flex-shrink-0"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-lg bg-navy-800 border border-slate-700 flex items-center justify-center flex-shrink-0 text-saffron-400">
                    <FileText className="w-5 h-5" />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="font-medium text-slate-200 truncate">{att.name}</p>
                  <div className="flex items-center gap-1.5 pt-0.5">
                    <span className="text-[10px] text-slate-400">{formatFileSize(att.size)}</span>
                    {att.category && (
                      <span className={`text-[9px] px-1.5 py-0.2 rounded border ${getCategoryColor(att.category)} truncate max-w-[110px]`}>
                        {att.category}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onRemoveAttachment(att.id)}
                className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-navy-800 rounded-lg transition-colors ml-2"
                title="Remove attachment"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
