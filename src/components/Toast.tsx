import React from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  message?: string;
}

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col space-y-2 max-w-sm w-full px-4 sm:px-0">
      {toasts.map((toast) => {
        let icon = <CheckCircle2 className="w-5 h-5 text-emerald-400 flex-shrink-0" />;
        let borderClass = 'border-emerald-500/30 bg-navy-900/95';

        if (toast.type === 'error') {
          icon = <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0" />;
          borderClass = 'border-red-500/30 bg-navy-900/95';
        } else if (toast.type === 'info') {
          icon = <Info className="w-5 h-5 text-saffron-400 flex-shrink-0" />;
          borderClass = 'border-saffron-500/30 bg-navy-900/95';
        }

        return (
          <div
            key={toast.id}
            className={`flex items-start p-3.5 rounded-xl border shadow-xl backdrop-blur-md transition-all duration-200 animate-slide-up ${borderClass}`}
          >
            <div className="mt-0.5 mr-3">{icon}</div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-slate-100">{toast.title}</p>
              {toast.message && (
                <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">{toast.message}</p>
              )}
            </div>
            <button
              onClick={() => onDismiss(toast.id)}
              className="ml-2 text-slate-400 hover:text-slate-200 p-1 rounded-lg transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
