import React, { useState } from 'react';
import {
  Search,
  Filter,
  FileText,
  Calendar,
  Building2,
  IndianRupee,
  Clock,
  CheckCircle2,
  AlertCircle,
  ChevronRight,
  Download,
  Copy,
  Plus,
  Paperclip,
  ShieldCheck,
  AlertTriangle,
  HelpCircle,
  Flame,
  XCircle,
  Info
} from 'lucide-react';
import { ComplaintRecord, ComplaintStatus, Platform, SupportedLanguage } from '../types';
import { UI_TRANSLATIONS } from '../data/languages';
import { PLATFORMS_LIST } from '../services/aiEngine';
import { copyTextToClipboard } from '../utils/clipboard';
import { ResolutionOutcomeModal } from '../components/ResolutionOutcomeModal';

interface TrackingPageProps {
  complaints: ComplaintRecord[];
  language: SupportedLanguage;
  onViewComplaint: (complaint: ComplaintRecord) => void;
  onConfirmResolution: (id: string, confirmed: boolean, note?: string) => Promise<void>;
  onSubmitComplaint: (complaint: ComplaintRecord) => Promise<ComplaintRecord>;
  onStartNewComplaint: () => void;
  onShowToast: (title: string, message?: string, type?: 'success' | 'error' | 'info') => void;
}

export const TrackingPage: React.FC<TrackingPageProps> = ({
  complaints,
  language,
  onViewComplaint,
  onConfirmResolution,
  onSubmitComplaint,
  onStartNewComplaint,
  onShowToast
}) => {
  const ui = UI_TRANSLATIONS[language] || UI_TRANSLATIONS.en;

  const [searchQuery, setSearchQuery] = useState('');
  const [platformFilter, setPlatformFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Resolution modal state
  const [resolvingComplaint, setResolvingComplaint] = useState<ComplaintRecord | null>(null);

  const statusOptions: ComplaintStatus[] = [
    'Draft',
    'Received by GigSuno',
    'Under Admin Review',
    'Ready for External Submission',
    'Submitted to External Platform',
    'Awaiting External Response',
    'External Response Received',
    'Submitted',
    'Awaiting Response',
    'Additional Information Required',
    'Escalation Prepared',
    'Resolved',
    'Rejected / Unresolved'
  ];

  const filtered = complaints.filter((c) => {
    // Search match
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      !q ||
      c.id.toLowerCase().includes(q) ||
      c.orderId.toLowerCase().includes(q) ||
      c.platform.toLowerCase().includes(q) ||
      (c.tracking?.ticketId && c.tracking.ticketId.toLowerCase().includes(q)) ||
      c.incidentDescription.toLowerCase().includes(q);

    // Platform match
    const matchesPlatform = platformFilter === 'ALL' || c.platform === platformFilter;

    // Status match
    const matchesStatus = statusFilter === 'ALL' || c.status === statusFilter;

    return matchesSearch && matchesPlatform && matchesStatus;
  });

  const getStatusBadge = (status: ComplaintStatus) => {
    switch (status) {
      case 'Draft':
        return (
          <span className="case-status-pill case-status-draft inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-500/15 text-slate-300 border border-slate-500/30">
            <Clock className="w-3 h-3" />
            <span>Draft</span>
          </span>
        );
      case 'Received by GigSuno':
      case 'Under Admin Review':
      case 'Ready for External Submission':
      case 'Submitted':
      case 'Submitted to External Platform':
      case 'Awaiting External Response':
      case 'External Response Received':
        return (
          <span className="case-status-pill case-status-submitted inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-blue-500/15 text-blue-400 border border-blue-500/30">
            <FileText className="w-3 h-3" />
            <span>Submitted</span>
          </span>
        );
      case 'Awaiting Response':
        return (
          <span className="case-status-pill case-status-followup inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/30">
            <Clock className="w-3 h-3" />
            <span>Awaiting Response</span>
          </span>
        );
      case 'Additional Information Required':
        return (
          <span className="case-status-pill case-status-followup inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-purple-500/15 text-purple-400 border border-purple-500/30">
            <HelpCircle className="w-3 h-3" />
            <span>More Info Asked</span>
          </span>
        );
      case 'Escalation Prepared':
        return (
          <span className="case-status-pill case-status-followup inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-rose-500/15 text-rose-400 border border-rose-500/30">
            <Flame className="w-3 h-3" />
            <span>Escalation Prepared</span>
          </span>
        );
      case 'Resolved':
        return (
          <span className="case-status-pill case-status-resolved inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
            <CheckCircle2 className="w-3 h-3" />
            <span>Resolved</span>
          </span>
        );
      case 'Rejected / Unresolved':
        return (
          <span className="case-status-pill case-status-followup inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-red-500/15 text-red-400 border border-red-500/30">
            <XCircle className="w-3 h-3" />
            <span>Rejected / Unresolved</span>
          </span>
        );
    }
  };

  const handleCopy = async (text: string, e: React.MouseEvent) => {
    e.stopPropagation();
    await copyTextToClipboard(text);
    onShowToast('Copied to clipboard', 'Complaint letter copied to clipboard', 'success');
  };

  const sendForReview = async (item: ComplaintRecord, event: React.MouseEvent) => {
    event.stopPropagation();
    try {
      await onSubmitComplaint(item);
    } catch (requestError) {
      onShowToast('Unable to send grievance', requestError instanceof Error ? requestError.message : 'Please try again.', 'error');
    }
  };

  const isOverdue = (c: ComplaintRecord): boolean => {
    if (!c.tracking?.expectedFollowUpDate) return false;
    if (c.status === 'Resolved' || c.status === 'Draft') return false;
    return new Date(c.tracking.expectedFollowUpDate) < new Date();
  };

  return (
    <div className="tracking-page max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Top Header & New Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-white">
            MY GRIEVANCES
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Manage your support tickets, response timelines, and confirmed dispute resolutions.
          </p>
        </div>

        <button
          onClick={onStartNewComplaint}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-saffron-500 text-navy-950 font-bold text-xs sm:text-sm shadow-md hover:bg-saffron-400 transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>New Grievance</span>
        </button>
      </div>

      {/* Requirement 10: Permanent Mandatory Disclaimer Banner */}
      <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs flex items-start gap-3">
        <Info className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-bold text-amber-100">
            Permanent Disclaimer
          </p>
          <p className="leading-relaxed text-amber-200/90">
            GigSuno helps workers prepare, organise and track grievances. Complaints must be submitted through official platform channels. GigSuno does not guarantee refunds, investigate disputes or receive live platform responses.
          </p>
        </div>
      </div>

      {/* Search and Filters Bar */}
      <div className="p-4 rounded-2xl bg-navy-900/80 border border-slate-800 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between shadow-md">
        {/* Search Input */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by Case ID, Order ID, Ticket ID, or keyword..."
            className="w-full bg-navy-950/80 border border-slate-700/80 rounded-xl pl-10 pr-4 py-2 text-xs sm:text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-saffron-500/80"
          />
        </div>

        {/* Filter Dropdowns */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Platform Filter */}
          <select
            value={platformFilter}
            onChange={(e) => setPlatformFilter(e.target.value)}
            className="bg-navy-950/80 border border-slate-700/80 text-slate-200 text-xs rounded-xl px-3 py-2 focus:outline-none focus:border-saffron-500"
          >
            <option value="ALL">All Platforms</option>
            {PLATFORMS_LIST.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-navy-950/80 border border-slate-700/80 text-slate-200 text-xs rounded-xl px-3 py-2 focus:outline-none focus:border-saffron-500"
          >
            <option value="ALL">All Statuses ({statusOptions.length})</option>
            {statusOptions.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Complaints List Cards */}
      {filtered.length === 0 ? (
        <div className="p-12 text-center rounded-3xl bg-navy-900/40 border border-slate-800 space-y-3">
          <FileText className="w-10 h-10 text-slate-600 mx-auto" />
          <h3 className="text-base font-bold text-slate-300">No grievances match your filter</h3>
          <p className="text-xs text-slate-400">
            Try clearing search keywords or platform filters.
          </p>
          <button
            onClick={() => {
              setSearchQuery('');
              setPlatformFilter('ALL');
              setStatusFilter('ALL');
            }}
            className="px-4 py-2 rounded-xl bg-navy-800 text-slate-200 hover:text-white text-xs font-semibold border border-slate-700"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((item) => (
            <div
              key={item.id}
              onClick={() => onViewComplaint(item)}
              className="tracking-case-card p-5 rounded-2xl bg-navy-900/90 border border-slate-800 hover:border-slate-700 transition-all cursor-pointer shadow-md flex flex-col md:flex-row md:items-center justify-between gap-4 group"
            >
              {/* Left Details */}
              <div className="space-y-2 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-saffron-400 bg-saffron-500/10 px-2 py-0.5 rounded-lg border border-saffron-500/20">
                    {item.id}
                  </span>
                  <span className="font-bold text-white text-sm sm:text-base">
                    {item.platform}
                  </span>
                  {getStatusBadge(item.status)}

                  {item.resolution && (
                    <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/40">
                      Recovered: {item.resolution.recoveredAmountDisplay}
                    </span>
                  )}

                  {isOverdue(item) && (
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400 border border-amber-500/40 animate-pulse flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      <span>Follow-up Overdue</span>
                    </span>
                  )}

                  {item.isDemo && (
                    <span className="text-[10px] font-medium px-2 py-0.2 rounded-full bg-slate-800 text-slate-400">
                      Sample Data
                    </span>
                  )}
                </div>

                <p className="text-xs sm:text-sm text-slate-300 line-clamp-2 leading-relaxed">
                  {item.incidentDescription}
                </p>

                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400 pt-1">
                  <span>
                    Order ID: <span className="font-mono text-slate-200 font-semibold">{item.orderId}</span>
                  </span>
                  <span>•</span>
                  <span>
                    Dispute: <span className="text-emerald-400 font-bold">{item.disputedAmount}</span>
                  </span>
                  <span>•</span>
                  <span>Incident: {item.incidentDate}</span>

                  {item.tracking?.ticketId && (
                    <>
                      <span>•</span>
                      <span className="font-mono text-saffron-400 font-semibold">
                        Ticket: #{item.tracking.ticketId}
                      </span>
                    </>
                  )}

                  {item.tracking?.expectedFollowUpDate && (
                    <>
                      <span>•</span>
                      <span>Due: {item.tracking.expectedFollowUpDate}</span>
                    </>
                  )}

                  {item.attachments.length > 0 && (
                    <>
                      <span>•</span>
                      <span className="flex items-center gap-1 text-slate-300">
                        <Paperclip className="w-3.5 h-3.5 text-saffron-400" />
                        <span>{item.attachments.length} proof{item.attachments.length > 1 ? 's' : ''}</span>
                      </span>
                    </>
                  )}
                </div>
              </div>

              {/* Worker actions are limited to submission and outcome confirmation. */}
              <div
                className="flex items-center gap-3 self-end md:self-center"
                onClick={(e) => e.stopPropagation()}
              >
                {item.status === 'Draft' && (
                  <button
                    type="button"
                    onClick={(event) => void sendForReview(item, event)}
                    className="px-3 py-2 bg-black text-yellow-300 text-xs"
                  >
                    Send to GigSuno
                  </button>
                )}

                {item.resolution && !item.resolution.confirmedByWorker && (
                  <button
                    type="button"
                    onClick={() => setResolvingComplaint(item)}
                    className="px-3 py-2 bg-emerald-500 text-black text-xs"
                  >
                    Confirm outcome
                  </button>
                )}

                <button
                  onClick={(e) => handleCopy(item.englishComplaint, e)}
                  className="p-2 rounded-xl bg-navy-800 hover:bg-navy-700 text-slate-300 hover:text-white border border-slate-700 transition-colors"
                  title="Copy English Letter"
                >
                  <Copy className="w-4 h-4 text-saffron-400" />
                </button>

                <button
                  onClick={() => onViewComplaint(item)}
                  className="p-2 rounded-xl bg-navy-800 hover:bg-navy-700 text-slate-300 hover:text-saffron-400 border border-slate-700 transition-colors"
                  title="View Details"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Resolution Outcome Confirmation Modal if triggered */}
      {resolvingComplaint && (
        <ResolutionOutcomeModal
          complaint={resolvingComplaint}
          isOpen={!!resolvingComplaint}
          onClose={() => setResolvingComplaint(null)}
          onConfirmResolution={onConfirmResolution}
          onShowToast={onShowToast}
        />
      )}
    </div>
  );
};
