import React, { useState } from 'react';
import { Globe, Check, ChevronDown } from 'lucide-react';
import { SupportedLanguage } from '../types';
import { SUPPORTED_LANGUAGES } from '../data/languages';

interface LanguageSelectorProps {
  currentLanguage: SupportedLanguage;
  onSelectLanguage: (lang: SupportedLanguage) => void;
  compact?: boolean;
}

export const LanguageSelector: React.FC<LanguageSelectorProps> = ({
  currentLanguage,
  onSelectLanguage,
  compact = false
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const current = SUPPORTED_LANGUAGES.find((l) => l.code === currentLanguage) || SUPPORTED_LANGUAGES[0];

  return (
    <div className="language-selector relative inline-block text-left">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="language-selector-trigger"
      >
        <Globe className="w-4 h-4" />
        <span>{compact ? current.badge : current.nativeName}</span>
        {!compact && <span aria-hidden="true">→ EN</span>}
        <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
      </button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
          <div className="language-selector-menu absolute right-0 mt-2 w-56 z-50 p-1.5 overflow-hidden">
            <div className="px-3 py-2 text-xs font-semibold text-slate-400 uppercase tracking-wider border-b border-slate-800">
              Select Language / భాష ఎంచుకోండి
            </div>
            <div className="max-h-72 overflow-y-auto py-1">
              {SUPPORTED_LANGUAGES.map((lang) => {
                const isSelected = lang.code === currentLanguage;
                return (
                  <button
                    key={lang.code}
                    onClick={() => {
                      onSelectLanguage(lang.code);
                      setIsOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-left text-sm transition-colors ${
                      isSelected
                        ? 'bg-saffron-500/15 text-saffron-400 font-medium'
                        : 'text-slate-300 hover:bg-navy-800/80 hover:text-white'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="w-6 text-center font-bold text-xs px-1 py-0.5 rounded bg-slate-800 text-saffron-400">
                        {lang.badge}
                      </span>
                      <div>
                        <div className="font-medium text-slate-100">{lang.nativeName}</div>
                        <div className="text-xs text-slate-400">{lang.name}</div>
                      </div>
                    </div>
                    {isSelected && <Check className="w-4 h-4 text-saffron-400" />}
                  </button>
                );
              })}
            </div>
            <div className="px-3 py-2 text-[11px] text-slate-400 bg-navy-950/60 rounded-xl mt-1 border border-slate-800/80 leading-tight">
              🎙️ Speech code: <span className="text-saffron-400 font-mono">{current.speechCode}</span>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
