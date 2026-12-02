import React from 'react';
import { Mic, LogOut, LayoutDashboard, History } from 'lucide-react';
import { SupportedLanguage, DemoWorker } from '../types';
import { LanguageSelector } from './LanguageSelector';

interface HeaderProps {
  currentLanguage: SupportedLanguage;
  onSelectLanguage: (lang: SupportedLanguage) => void;
  activeTab: 'dashboard' | 'assistant' | 'tracking';
  setActiveTab: (tab: 'dashboard' | 'assistant' | 'tracking') => void;
  worker: DemoWorker;
  onLogout: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentLanguage,
  onSelectLanguage,
  activeTab,
  setActiveTab,
  worker,
  onLogout
}) => {
  return (
    <header className="site-header sticky top-0 z-40">
      <div className="site-header-inner">
          {/* Logo & Tagline */}
          <button
            type="button"
            className="brand-lockup"
            onClick={() => setActiveTab('dashboard')}
          >
            <span className="brand-gig">GIG</span>
            <span className="brand-suno">SUNO</span>
            <span className="sr-only">GigSuno</span>
            <div className="brand-tagline">
              <span>Every Worker Deserves to Be Heard</span>
            </div>
          </button>

          {/* Navigation Bar */}
          <nav className="nav-tabs desktop-tabs" aria-label="Main navigation">
            <button
              type="button"
              onClick={() => setActiveTab('dashboard')}
              className={activeTab === 'dashboard' ? 'active' : ''}
            >
              <LayoutDashboard className="w-4 h-4" />
              <span>Dashboard</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('assistant')}
              aria-label="Voice Grievance"
              className={activeTab === 'assistant' ? 'active' : ''}
            >
              <Mic className="w-4 h-4" />
              <span>{activeTab === 'assistant' ? '● Bolo Live' : 'Voice Grievance'}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('tracking')}
              className={activeTab === 'tracking' ? 'active' : ''}
            >
              <History className="w-4 h-4" />
              <span>My Grievances</span>
            </button>
          </nav>

          {/* Right Tools: Language, Worker Badge, Sign Out */}
          <div className="header-tools">
            <LanguageSelector
              currentLanguage={currentLanguage}
              onSelectLanguage={onSelectLanguage}
            />

            {/* Worker Badge */}
            <div className="worker-chip">
              <div className="worker-avatar">
                {worker.name[0]}
              </div>
              <div className="worker-copy">
                <div className="worker-name">
                  <span>{worker.name}</span>
                </div>
                <div className="worker-platform">{worker.platform} Partner</div>
              </div>
            </div>

            {/* Reset Demo Button */}
            <button
              type="button"
              onClick={onLogout}
              title="Sign out of your account"
              aria-label="Sign out"
              className="reset-demo-button"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        {/* Mobile Subnav */}
        <nav className="nav-tabs mobile-tabs" aria-label="Main navigation">
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className={activeTab === 'dashboard' ? 'active' : ''}
          >
            <LayoutDashboard className="w-3.5 h-3.5" />
            <span>Home</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('assistant')}
            aria-label="Voice Grievance"
            className={activeTab === 'assistant' ? 'active' : ''}
          >
            <Mic className="w-3.5 h-3.5" />
            <span>{activeTab === 'assistant' ? '● Bolo Live' : 'Voice Grievance'}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('tracking')}
            className={activeTab === 'tracking' ? 'active' : ''}
          >
            <History className="w-3.5 h-3.5" />
            <span>Grievances</span>
          </button>
        </nav>
      </div>
    </header>
  );
};
