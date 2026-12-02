import React from 'react';
import {
  Mic,
  FileText,
  Clock,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Sparkles,
  Building2,
  Calendar,
  IndianRupee,
  ShieldCheck,
  ChevronRight,
  Plus,
  HelpCircle,
  AlertTriangle,
  Flame,
  Info
} from 'lucide-react';
import { ComplaintRecord, DemoWorker, SupportedLanguage, ComplaintStatus } from '../types';
import { UI_TRANSLATIONS, SUPPORTED_LANGUAGES } from '../data/languages';
import { COMMON_ISSUE_PROMPTS } from '../data/commonIssues';

interface DashboardPageProps {
  complaints: ComplaintRecord[];
  worker: DemoWorker;
  language: SupportedLanguage;
  onStartNewComplaint: (initialPrompt?: string) => void;
  onViewComplaint: (complaint: ComplaintRecord) => void;
  onSelectLanguage: (lang: SupportedLanguage) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  complaints,
  worker,
  language,
  onStartNewComplaint,
  onViewComplaint,
  onSelectLanguage
}) => {
  const ui = UI_TRANSLATIONS[language] || UI_TRANSLATIONS.en;
  const currentLangInfo = SUPPORTED_LANGUAGES.find((l) => l.code === language);

  // Requirement 8 Metrics
  const total = complaints.length;
  const awaiting = complaints.filter(
    (c) =>
      c.status === 'Awaiting Response' ||
      c.status === 'Submitted' ||
      c.status === 'Submitted to External Platform' ||
      c.status === 'Awaiting External Response'
  ).length;
  const additionalInfo = complaints.filter(
    (c) => c.status === 'Additional Information Required'
  ).length;
  const escalationPrepared = complaints.filter(
    (c) => c.status === 'Escalation Prepared'
  ).length;
  const resolved = complaints.filter((c) => c.status === 'Resolved').length;

  // Total amount recovered based strictly on worker-confirmed amounts
  const totalRecovered = complaints
    .filter((c) => c.status === 'Resolved' && c.resolution?.confirmedByWorker)
    .reduce((sum, c) => sum + (c.resolution?.recoveredAmount || 0), 0);

  // Check for any cases with overdue follow-up dates
  const now = new Date();
  const overdueCases = complaints.filter(
    (c) =>
      c.tracking?.expectedFollowUpDate &&
      (c.status === 'Submitted' ||
        c.status === 'Awaiting Response' ||
        c.status === 'Submitted to External Platform' ||
        c.status === 'Awaiting External Response') &&
      new Date(c.tracking.expectedFollowUpDate) < now
  );

  const getStatusColor = (status: ComplaintStatus) => {
    switch (status) {
      case 'Draft':
        return 'case-status-draft bg-slate-500/15 text-slate-300 border-slate-500/30';
      case 'Received by GigSuno':
      case 'Under Admin Review':
      case 'Ready for External Submission':
      case 'Submitted':
      case 'Submitted to External Platform':
      case 'Awaiting External Response':
      case 'External Response Received':
        return 'case-status-submitted bg-blue-500/15 text-blue-400 border-blue-500/30';
      case 'Awaiting Response':
      case 'Additional Information Required':
      case 'Escalation Prepared':
      case 'Rejected / Unresolved':
        return 'case-status-followup bg-purple-500/15 text-purple-400 border-purple-500/30';
      case 'Resolved':
        return 'case-status-resolved bg-emerald-500/15 text-emerald-400 border-emerald-500/30';
    }
  };

  return (
    <div className="dashboard-page max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-7">
      {/* Hero / Welcome Banner */}
      <div className="dashboard-hero relative overflow-hidden rounded-3xl bg-gradient-to-br from-navy-900 via-navy-850 to-navy-950 border border-slate-800 p-6 sm:p-8 shadow-2xl">
        <div className="absolute top-0 right-0 -mt-10 -mr-10 w-80 h-80 bg-saffron-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-1/3 -mb-10 w-60 h-60 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-saffron-500/15 border border-saffron-500/30 text-saffron-400 text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Voice-first worker grievance support</span>
            </div>

            <h1 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight leading-tight">
              YOUR CASES
            </h1>
            <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
              {ui.heroSubtitle}
            </p>

            <div className="flex flex-wrap items-center gap-2 pt-2">
              <span className="text-xs text-slate-400">Speak in:</span>
              {SUPPORTED_LANGUAGES.map((l) => (
                <button
                  key={l.code}
                  onClick={() => onSelectLanguage(l.code)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
                    l.code === language
                      ? 'bg-saffron-500 text-navy-950 font-bold shadow-sm'
                      : 'bg-navy-800/80 text-slate-300 hover:bg-slate-700/80 border border-slate-700/50'
                  }`}
                >
                  {l.nativeName}
                </button>
              ))}
            </div>
          </div>

          {/* Large Hero CTA Button */}
          <div className="flex flex-col sm:flex-row md:flex-col gap-3">
            <button
              onClick={() => onStartNewComplaint()}
              className="inline-flex items-center justify-center gap-3 px-6 py-4 rounded-2xl bg-gradient-to-r from-saffron-500 to-amber-500 text-navy-950 font-bold text-base shadow-xl shadow-saffron-500/25 hover:from-saffron-400 hover:to-amber-400 transform hover:-translate-y-0.5 transition-all"
            >
              <div className="w-8 h-8 rounded-full bg-navy-950/20 flex items-center justify-center">
                <Mic className="w-5 h-5 text-navy-950" />
              </div>
              <span>{ui.startSpeaking}</span>
            </button>

            <div className="flex items-center justify-center gap-2 text-[11px] text-slate-400">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>Private worker account</span>
            </div>
          </div>
        </div>
      </div>

      {/* Overdue Follow-up Reminder Banner */}
      {overdueCases.length > 0 && (
        <div className="p-4 rounded-2xl bg-amber-500/15 border border-amber-500/35 text-amber-200 text-xs flex items-center justify-between gap-3 shadow-lg">
          <div className="flex items-center gap-2.5">
            <Clock className="w-5 h-5 text-amber-400 flex-shrink-0 animate-pulse" />
            <div>
              <p className="font-bold text-white">
                Follow-Up Response Overdue ({overdueCases.length} Case{overdueCases.length > 1 ? 's' : ''})
              </p>
              <p className="text-amber-300/90 text-[11px]">
                {overdueCases[0].platform} dispute #{overdueCases[0].id} was due for response on {overdueCases[0].tracking?.expectedFollowUpDate}. Generate an urgent reminder chaser.
              </p>
            </div>
          </div>
          <button
            onClick={() => onViewComplaint(overdueCases[0])}
            className="px-3.5 py-1.5 rounded-xl bg-amber-400 text-navy-950 font-bold text-xs hover:bg-amber-300 transition-colors whitespace-nowrap shadow-sm"
          >
            Review Case
          </button>
        </div>
      )}

      {/* Requirement 8: 6 Structured Dashboard Metric Cards */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-400">
            Grievance Resolution & Recovery Metrics
          </h2>
          <span className="text-[11px] text-slate-500">Live Worker Summary</span>
        </div>

        <div className="dashboard-stat-grid grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          {/* 1. Total Complaints */}
          <div className="dashboard-stat-card p-4 rounded-2xl bg-navy-900/80 border border-slate-800 shadow-md">
            <div className="flex items-center justify-between text-slate-400 mb-1.5">
              <span className="text-[11px] font-medium">Total Complaints</span>
              <FileText className="w-4 h-4 text-slate-400" />
            </div>
            <div className="text-2xl font-extrabold text-white">{total}</div>
            <div className="text-[10px] text-slate-400 mt-0.5">Filed by worker</div>
          </div>

          {/* 2. Awaiting Response */}
          <div className="dashboard-stat-card p-4 rounded-2xl bg-navy-900/80 border border-slate-800 shadow-md">
            <div className="flex items-center justify-between text-amber-400 mb-1.5">
              <span className="text-[11px] font-medium">Awaiting Response</span>
              <Clock className="w-4 h-4 text-amber-400" />
            </div>
            <div className="text-2xl font-extrabold text-amber-400">{awaiting}</div>
            <div className="text-[10px] text-slate-400 mt-0.5">With platform support</div>
          </div>

          {/* 3. Additional Info Requested */}
          <div className="dashboard-stat-card p-4 rounded-2xl bg-navy-900/80 border border-slate-800 shadow-md">
            <div className="flex items-center justify-between text-purple-400 mb-1.5">
              <span className="text-[11px] font-medium">More Info Asked</span>
              <HelpCircle className="w-4 h-4 text-purple-400" />
            </div>
            <div className="text-2xl font-extrabold text-purple-400">{additionalInfo}</div>
            <div className="text-[10px] text-slate-400 mt-0.5">Requires proof</div>
          </div>

          {/* 4. Escalation Prepared */}
          <div className="dashboard-stat-card p-4 rounded-2xl bg-navy-900/80 border border-slate-800 shadow-md">
            <div className="flex items-center justify-between text-rose-400 mb-1.5">
              <span className="text-[11px] font-medium">Escalation Prepared</span>
              <Flame className="w-4 h-4 text-rose-400" />
            </div>
            <div className="text-2xl font-extrabold text-rose-400">{escalationPrepared}</div>
            <div className="text-[10px] text-slate-400 mt-0.5">Appellate appeals</div>
          </div>

          {/* 5. Resolved Complaints */}
          <div className="dashboard-stat-card p-4 rounded-2xl bg-navy-900/80 border border-slate-800 shadow-md">
            <div className="flex items-center justify-between text-emerald-400 mb-1.5">
              <span className="text-[11px] font-medium">Resolved Cases</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-2xl font-extrabold text-emerald-400">{resolved}</div>
            <div className="text-[10px] text-slate-400 mt-0.5">Settled or closed</div>
          </div>

          {/* 6. Total Amount Recovered (Worker-Confirmed Only) */}
          <div className="dashboard-stat-card p-4 rounded-2xl bg-gradient-to-br from-emerald-950/60 to-navy-900 border border-emerald-500/40 shadow-md">
            <div className="flex items-center justify-between text-emerald-400 mb-1.5">
              <span className="text-[11px] font-bold">Amount Recovered</span>
              <IndianRupee className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-2xl font-extrabold text-emerald-400">
              ₹{totalRecovered}
            </div>
            <div className="text-[10px] text-emerald-300/80 mt-0.5">
              Confirmed payouts
            </div>
          </div>
        </div>
      </div>

      {/* Quick Sample Complaints for Instant Testing */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-saffron-400" />
              <span>Common grievance examples</span>
            </h2>
            <p className="text-xs text-slate-400">
              Choose a prompt to start a voice-first draft. These examples do not represent platform outcomes.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {COMMON_ISSUE_PROMPTS.map((sample, idx) => (
            <div
              key={idx}
              onClick={() => onStartNewComplaint(language === 'te' ? sample.telugu : sample.text)}
              className="scenario-card p-4 rounded-2xl bg-navy-900/70 border border-slate-800 hover:border-saffron-500/50 hover:bg-navy-850/90 transition-all cursor-pointer group flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-saffron-400 bg-saffron-500/10 px-2 py-0.5 rounded-lg border border-saffron-500/20">
                    {sample.platform} • {sample.amount}
                  </span>
                  <span className="text-[11px] text-slate-400 group-hover:text-saffron-400 flex items-center gap-1 font-medium transition-colors">
                    Try this <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
                <h3 className="text-sm font-semibold text-slate-100 mb-1">{sample.title}</h3>
                <p className="text-xs text-slate-300 leading-relaxed italic">
                  "{language === 'te' ? sample.telugu : sample.text}"
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Recent Grievances List */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-white">Recent Grievances</h2>
            <p className="text-xs text-slate-400">Stored in your private GigSuno account</p>
          </div>
          <button
            onClick={() => onStartNewComplaint()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-saffron-500/15 hover:bg-saffron-500/25 border border-saffron-500/30 text-saffron-400 text-xs font-semibold transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Grievance</span>
          </button>
        </div>

        {complaints.length === 0 ? (
          <div className="p-8 text-center rounded-2xl bg-navy-900/50 border border-slate-800">
            <p className="text-sm text-slate-400">No grievances filed yet.</p>
            <button
              onClick={() => onStartNewComplaint()}
              className="mt-3 px-4 py-2 rounded-xl bg-saffron-500 text-navy-950 font-bold text-xs"
            >
              Start Your First Grievance
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {complaints.map((c) => (
              <div
                key={c.id}
                onClick={() => onViewComplaint(c)}
                className="dashboard-case-card p-4 sm:p-5 rounded-2xl bg-navy-900/90 border border-slate-800 hover:border-slate-700 transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-4 group"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-saffron-400 bg-saffron-500/10 px-2 py-0.5 rounded border border-saffron-500/20">
                      {c.id}
                    </span>
                    <span className="font-semibold text-slate-200 text-sm">{c.platform}</span>
                    <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${getStatusColor(c.status)}`}>
                      {c.status}
                    </span>
                    {c.resolution && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/40">
                        ✓ Recovered {c.resolution.recoveredAmountDisplay}
                      </span>
                    )}
                    {c.isDemo && (
                      <span className="text-[10px] font-medium px-1.5 py-0.2 rounded bg-slate-800 text-slate-400">
                        Demo
                      </span>
                    )}
                  </div>
                  <p className="text-xs sm:text-sm text-slate-300 line-clamp-2 leading-relaxed">
                    {c.incidentDescription}
                  </p>
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400 pt-1">
                    <span>Order: <span className="font-mono text-slate-300">{c.orderId}</span></span>
                    <span>•</span>
                    <span className="text-emerald-400 font-semibold">{c.disputedAmount}</span>
                    <span>•</span>
                    <span>{c.incidentDate}</span>
                    {c.tracking?.ticketId && (
                      <>
                        <span>•</span>
                        <span className="text-saffron-400 font-mono">Ticket: #{c.tracking.ticketId}</span>
                      </>
                    )}
                    {c.attachments.length > 0 && (
                      <>
                        <span>•</span>
                        <span>📎 {c.attachments.length} attachment{c.attachments.length > 1 ? 's' : ''}</span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-center">
                  <span className="text-xs font-medium text-slate-400 group-hover:text-saffron-400 transition-colors">
                    Manage Case
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-saffron-400 group-hover:translate-x-0.5 transition-all" />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Requirement 10: Permanent Mandatory Disclaimer */}
      <div className="p-4 rounded-2xl bg-navy-950/90 border border-slate-800/80 text-xs text-slate-400 flex items-start gap-3">
        <Info className="w-5 h-5 text-saffron-400 flex-shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-semibold text-slate-200">
            GigSuno Governance & Channel Notice
          </p>
          <p className="leading-relaxed">
            GigSuno helps workers prepare, organise and track grievances. Complaints must be submitted through official platform channels. GigSuno does not guarantee refunds, investigate disputes or receive live platform responses.
          </p>
        </div>
      </div>
    </div>
  );
};
