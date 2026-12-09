import React, { useState, useEffect, useRef } from 'react';
import {
  Mic,
  MicOff,
  Send,
  Volume2,
  VolumeX,
  RotateCcw,
  Check,
  Edit2,
  Paperclip,
  Sparkles,
  AlertCircle,
  FileCheck2,
  Copy,
  Download,
  Save,
  ArrowRight,
  ShieldCheck,
  Building2,
  Calendar,
  IndianRupee,
  Layers,
  HelpCircle,
  ExternalLink
} from 'lucide-react';
import {
  SupportedLanguage,
  ChatMessage,
  ComplaintRecord,
  ComplaintStep,
  AttachmentFile,
  DemoWorker
} from '../types';
import { SUPPORTED_LANGUAGES, UI_TRANSLATIONS } from '../data/languages';
import { AIEngine, STEP_QUESTIONS } from '../services/aiEngine';
import { SpeechService, speechService } from '../services/speechService';
import { VoiceWave } from '../components/VoiceWave';
import { EvidenceUploader } from '../components/EvidenceUploader';
import { HowToSubmitModal } from '../components/HowToSubmitModal';
import { copyTextToClipboard } from '../utils/clipboard';

interface AssistantPageProps {
  language: SupportedLanguage;
  worker: DemoWorker;
  initialPrompt?: string;
  onSaveComplaint: (complaint: ComplaintRecord) => Promise<ComplaintRecord>;
  onSubmitComplaint: (complaint: ComplaintRecord) => Promise<ComplaintRecord>;
  onSelectLanguage: (lang: SupportedLanguage) => void;
  onShowToast: (title: string, message?: string, type?: 'success' | 'error' | 'info') => void;
  onViewSavedComplaint: (complaint: ComplaintRecord) => void;
}

const renderHighlightedFacts = (text: string) => {
  const parts = text.split(/(₹\s?\d[\d,]*(?:\.\d{1,2})?|[A-Z]{2,6}[-_][A-Z0-9_-]{3,}|\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b)/g);

  return parts.map((part, index) =>
    /^(?:₹\s?\d[\d,]*(?:\.\d{1,2})?|[A-Z]{2,6}[-_][A-Z0-9_-]{3,}|\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4})$/.test(part)
      ? <mark key={index}>{part}</mark>
      : part
  );
};

export const AssistantPage: React.FC<AssistantPageProps> = ({
  language,
  worker,
  initialPrompt,
  onSaveComplaint,
  onSubmitComplaint,
  onSelectLanguage,
  onShowToast,
  onViewSavedComplaint
}) => {
  const ui = UI_TRANSLATIONS[language] || UI_TRANSLATIONS.en;
  const currentLang = SUPPORTED_LANGUAGES.find((l) => l.code === language) || SUPPORTED_LANGUAGES[0];

  // Speech and recording state
  const isSpeechSupported = SpeechService.isSupported();
  const [isListening, setIsListening] = useState(false);
  const [isSpeakingAssistant, setIsSpeakingAssistant] = useState(false);
  const [speechError, setSpeechError] = useState<string | null>(null);

  // Transcription preview state (Did I understand you correctly?)
  const [pendingTranscript, setPendingTranscript] = useState<string>('');
  const [isEditingTranscript, setIsEditingTranscript] = useState(false);
  const [editedTranscriptText, setEditedTranscriptText] = useState('');

  // Conversation & Follow-up state
  const [step, setStep] = useState<ComplaintStep>('problem');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');

  // Draft Complaint accumulator
  const [draft, setDraft] = useState<Partial<ComplaintRecord>>({
    workerName: worker.name,
    workerRole: worker.role,
    language: language,
    status: 'Draft',
    attachments: [],
    timeline: []
  });

  // Generated Final Complaint
  const [generatedComplaint, setGeneratedComplaint] = useState<ComplaintRecord | null>(null);
  const [hasCopied, setHasCopied] = useState(false);
  const [isHowToSubmitOpen, setIsHowToSubmitOpen] = useState(false);
  const [isSavingComplaint, setIsSavingComplaint] = useState(false);

  // Auto-scroll anchor
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, pendingTranscript, generatedComplaint]);

  // Initialize conversation with welcome prompt in selected language
  useEffect(() => {
    const welcomeText = STEP_QUESTIONS.problem[language] || STEP_QUESTIONS.problem.en;
    const initialAssistantMsg: ChatMessage = {
      id: `msg-init-${Date.now()}`,
      sender: 'assistant',
      text: welcomeText,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      quickReplies: [
        'Payment deducted by ₹350 on Swiggy',
        'Uber cancellation fee charged unfairly',
        'Zomato rain surge missing',
        'Urban Company penalty dispute'
      ]
    };
    setMessages([initialAssistantMsg]);

    // If an initial prompt was provided from dashboard scenario, simulate processing it
    if (initialPrompt) {
      setTimeout(() => {
        handleConfirmInput(initialPrompt);
      }, 500);
    }
  }, [language]);

  // Clean up speech on unmount
  useEffect(() => {
    return () => {
      speechService.stopListening();
      speechService.cancelSpeech();
    };
  }, []);

  // Toggle Microphone
  const handleToggleMic = () => {
    setSpeechError(null);

    if (isListening) {
      speechService.stopListening();
      setIsListening(false);
      return;
    }

    if (!isSpeechSupported) {
      setSpeechError(
        'Browser SpeechRecognition is not available on this device/browser. Please type your message below.'
      );
      return;
    }

    const started = speechService.startListening(language, {
      onStart: () => {
        setIsListening(true);
        setSpeechError(null);
      },
      onInterimResult: (transcript) => {
        setPendingTranscript(transcript);
      },
      onFinalResult: (transcript) => {
        setIsListening(false);
        setPendingTranscript(transcript);
        setEditedTranscriptText(transcript);
      },
      onError: (errorMessage) => {
        setIsListening(false);
        setSpeechError(errorMessage);
      },
      onEnd: () => {
        setIsListening(false);
      }
    });

    if (!started) {
      setIsListening(false);
    }
  };

  // Text-to-speech speaker button for assistant message
  const handleSpeakAssistant = (text: string) => {
    if (isSpeakingAssistant) {
      speechService.cancelSpeech();
      setIsSpeakingAssistant(false);
      return;
    }
    setIsSpeakingAssistant(true);
    speechService.speakText(text, language, () => {
      setIsSpeakingAssistant(false);
    });
  };

  // Handle worker input confirmation (from voice preview or direct text submission)
  const handleConfirmInput = (textToProcess: string) => {
    if (!textToProcess.trim()) return;

    // Reset transcription preview state
    setPendingTranscript('');
    setIsEditingTranscript(false);
    setEditedTranscriptText('');
    setInputText('');
    setSpeechError(null);

    // 1. Add worker message to chat
    const workerMsg: ChatMessage = {
      id: `msg-worker-${Date.now()}`,
      sender: 'worker',
      text: textToProcess,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages((prev) => [...prev, workerMsg]);

    // 2. Extract facts from text
    const extracted = AIEngine.extractEntities(textToProcess);
    const acknowledgedFacts: string[] = [];

    // Update draft with extracted entities or explicit answer based on step
    const updatedDraft: Partial<ComplaintRecord> = { ...draft };

    if (step === 'problem') {
      updatedDraft.incidentDescription = textToProcess;
    } else if (step === 'reason') {
      updatedDraft.workerArgument = textToProcess;
    } else if (step === 'orderId') {
      if (textToProcess.toLowerCase().includes('no') || textToProcess.includes('లేదు') || textToProcess.includes('नहीं')) {
        updatedDraft.orderId = 'Not Provided';
      } else {
        updatedDraft.orderId = extracted.orderId || textToProcess;
      }
    } else if (step === 'amount') {
      updatedDraft.disputedAmount = extracted.amount || (textToProcess.startsWith('₹') ? textToProcess : `₹${textToProcess}`);
    } else if (step === 'date') {
      updatedDraft.incidentDate = extracted.date || textToProcess;
    } else if (step === 'platform') {
      updatedDraft.platform = extracted.platform || (textToProcess as any);
    }

    // Merge any implicitly mentioned entities
    if (extracted.platform && !updatedDraft.platform) {
      updatedDraft.platform = extracted.platform;
      acknowledgedFacts.push(`Platform: ${extracted.platform}`);
    }
    if (extracted.amount && !updatedDraft.disputedAmount) {
      updatedDraft.disputedAmount = extracted.amount;
      acknowledgedFacts.push(`Amount: ${extracted.amount}`);
    }
    if (extracted.orderId && !updatedDraft.orderId) {
      updatedDraft.orderId = extracted.orderId;
      acknowledgedFacts.push(`Order ID: #${extracted.orderId}`);
    }
    if (extracted.date && !updatedDraft.incidentDate) {
      updatedDraft.incidentDate = extracted.date;
      acknowledgedFacts.push(`Date: ${extracted.date}`);
    }
    if (extracted.category && !updatedDraft.category) {
      updatedDraft.category = extracted.category;
    }

    setDraft(updatedDraft);

    // 3. Determine next step
    const nextStep = AIEngine.determineNextStep(step, updatedDraft);
    setStep(nextStep);

    // 4. If next step is done or review, trigger generation
    if (nextStep === 'done' || nextStep === 'review') {
      triggerGenerateComplaint(updatedDraft);
    } else {
      // Build Assistant Response
      const assistantResp = AIEngine.buildAssistantResponse(nextStep, language, acknowledgedFacts);
      const assistantMsg: ChatMessage = {
        id: `msg-asst-${Date.now()}`,
        sender: 'assistant',
        text: assistantResp.text,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        quickReplies: assistantResp.quickReplies
      };
      setMessages((prev) => [...prev, assistantMsg]);

      // Automatically speak prompt if user prefers voice
      speechService.speakText(assistantResp.text, language);
    }
  };

  // Trigger Formal Bilingual Complaint Generation
  const triggerGenerateComplaint = (complaintData: Partial<ComplaintRecord>) => {
    const dual = AIEngine.generateDualComplaint(complaintData, worker, language);
    const now = new Date();
    const timestamp = `${now.toISOString().split('T')[0]} ${now.toTimeString().slice(0, 5)}`;

    const fullComplaint: ComplaintRecord = {
      id: dual.caseId,
      workerName: worker.name,
      workerRole: worker.role,
      platform: complaintData.platform || 'Swiggy',
      incidentDate: complaintData.incidentDate || now.toISOString().split('T')[0],
      orderId: complaintData.orderId || 'Not Provided',
      category: complaintData.category || 'Payment Deduction',
      disputedAmount: complaintData.disputedAmount || '₹350',
      incidentDescription: complaintData.incidentDescription || 'Dispute regarding earnings and order delivery.',
      workerArgument: complaintData.workerArgument || 'I followed all delivery procedures and support chat guidance.',
      requestedResolution:
        '1. Immediate refund of the disputed deduction.\n2. Removal of negative penalty flag from partner rating.',
      language: language,
      englishComplaint: dual.english,
      nativeLanguageComplaint: dual.native,
      status: 'Draft',
      attachments: complaintData.attachments || [],
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      timeline: [
        {
          status: 'Draft',
          timestamp: timestamp,
          note: `Grievance drafted using voice assistant in ${currentLang.name}.`,
          byWorker: true
        }
      ]
    };

    setGeneratedComplaint(fullComplaint);
    setStep('done');

    const completionMsg: ChatMessage = {
      id: `msg-done-${Date.now()}`,
      sender: 'assistant',
      text: STEP_QUESTIONS.done[language] || STEP_QUESTIONS.done.en,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    setMessages((prev) => [...prev, completionMsg]);
    onShowToast('Formal Grievance Generated', `Case Reference: ${fullComplaint.id}`, 'success');
  };

  // Add attachment
  const handleAddAttachment = (attachment: AttachmentFile) => {
    const updated = [...(draft.attachments || []), attachment];
    setDraft({ ...draft, attachments: updated });
    if (generatedComplaint) {
      setGeneratedComplaint({ ...generatedComplaint, attachments: updated });
    }
    onShowToast('Attachment added', attachment.name, 'info');
  };

  // Remove attachment
  const handleRemoveAttachment = (id: string) => {
    const updated = (draft.attachments || []).filter((a) => a.id !== id);
    setDraft({ ...draft, attachments: updated });
    if (generatedComplaint) {
      setGeneratedComplaint({ ...generatedComplaint, attachments: updated });
    }
  };

  // Copy Complaint to Clipboard
  const handleCopyComplaint = async (text: string) => {
    await copyTextToClipboard(text);
    setHasCopied(true);
    onShowToast('Copied to clipboard', 'Complaint letter copied ready for email or chat.', 'success');
    setTimeout(() => setHasCopied(false), 2000);
  };

  const handleSaveDraft = async () => {
    if (!generatedComplaint) return;
    setIsSavingComplaint(true);
    try {
      const saved = await onSaveComplaint(generatedComplaint);
      setGeneratedComplaint(saved);
      onShowToast('Draft saved', `Case ${saved.id} is stored in your private account.`, 'success');
    } catch (error) {
      onShowToast('Unable to save draft', error instanceof Error ? error.message : 'Please try again.', 'error');
    } finally {
      setIsSavingComplaint(false);
    }
  };

  const handleSendForReview = async () => {
    if (!generatedComplaint) return;
    setIsSavingComplaint(true);
    try {
      const submitted = await onSubmitComplaint(generatedComplaint);
      setGeneratedComplaint(submitted);
    } catch (error) {
      onShowToast('Unable to send grievance', error instanceof Error ? error.message : 'Please try again.', 'error');
    } finally {
      setIsSavingComplaint(false);
    }
  };

  // Download Complaint file
  const handleDownloadComplaint = (complaint: ComplaintRecord) => {
    const content = `=====================================================
GIGSUNO FORMAL GRIEVANCE REPORT
Case ID: ${complaint.id}
Platform: ${complaint.platform}
Date: ${complaint.incidentDate}
Amount: ${complaint.disputedAmount}
Status: ${complaint.status}
=====================================================

--- OFFICIAL ENGLISH ESCALATION LETTER ---
${complaint.englishComplaint}

=====================================================
--- LOCAL LANGUAGE RECORD (${complaint.language.toUpperCase()}) ---
${complaint.nativeLanguageComplaint}

=====================================================
Generated by GigSuno — Every Worker Deserves to Be Heard.
`;
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `GigSuno_${complaint.platform}_${complaint.id}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onShowToast('Download started', `GigSuno_${complaint.id}.txt saved`, 'success');
  };

  // Reset conversation
  const handleResetConversation = () => {
    setStep('problem');
    setDraft({
      workerName: worker.name,
      workerRole: worker.role,
      language: language,
      status: 'Draft',
      attachments: [],
      timeline: []
    });
    setGeneratedComplaint(null);
    setPendingTranscript('');
    const welcomeText = STEP_QUESTIONS.problem[language] || STEP_QUESTIONS.problem.en;
    setMessages([
      {
        id: `msg-reset-${Date.now()}`,
        sender: 'assistant',
        text: welcomeText,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        quickReplies: [
          'Payment deducted by ₹350 on Swiggy',
          'Uber cancellation fee charged unfairly',
          'Zomato rain surge missing'
        ]
      }
    ]);
    speechService.cancelSpeech();
    setIsSpeakingAssistant(false);
  };

  return (
    <div className="assistant-page max-w-4xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-4">
      {/* Header bar: Step indicator & language pill */}
      <div className="assistant-stepbar flex items-center justify-between p-3 sm:p-4 rounded-2xl bg-navy-900/90 border border-slate-800 shadow-md">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-saffron-500/15 border border-saffron-500/30 flex items-center justify-center text-saffron-400">
            <Mic className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-xs sm:text-sm font-bold text-white leading-tight">
              01 / YOU SPEAK
              <span className="sr-only">Voice Grievance Assistant</span>
            </h2>
            <p className="text-[10px] text-slate-400">
              Language: <span className="text-saffron-400 font-semibold">{currentLang.nativeName}</span> ({currentLang.speechCode})
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Status badge */}
          <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-navy-950 text-[11px] font-medium text-slate-300 border border-slate-800">
            {isSpeechSupported ? (
              <>
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>Web Speech Active</span>
              </>
            ) : (
              <>
                <span className="w-2 h-2 rounded-full bg-amber-400" />
                <span>Text Mode</span>
              </>
            )}
          </span>

          <button
            onClick={handleResetConversation}
            className="p-2 rounded-xl text-slate-400 hover:text-saffron-400 hover:bg-navy-800 transition-colors"
            title="Start fresh conversation"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Conversation Window */}
      <div className="assistant-window p-4 sm:p-6 rounded-3xl bg-navy-900/80 border border-slate-800/80 shadow-2xl min-h-[460px] flex flex-col justify-between space-y-4">
        {/* Messages Stream */}
        <div className="assistant-messages space-y-4 overflow-y-auto max-h-[520px] pr-1">
          <div className="assistant-speak-heading">
            <span>01 / YOU SPEAK</span>
            <h1>
              <span>BOLO.</span>
              <span>WE <strong>WRITE IT.</strong></span>
            </h1>
          </div>
          <div className={`listening-wave-panel ${isListening ? 'is-listening' : ''}`}>
            <div className="wave-status">
              {isListening && <span className="wave-live-dot" />}
              <span>{isListening ? `Listening in ${currentLang.name}... Speak naturally` : 'Tap to speak in your language'}</span>
            </div>
            <VoiceWave isListening={isListening} />
            {isListening && pendingTranscript && (
              <p className="text-xs text-slate-200 italic font-mono bg-navy-950/60 p-2 rounded-xl border border-slate-800">
                "{pendingTranscript}"
              </p>
            )}
          </div>
          {messages.map((msg) => {
            const isAsst = msg.sender === 'assistant';
            return (
              <div
                key={msg.id}
                className={`flex gap-3 ${isAsst ? 'justify-start' : 'justify-end'}`}
              >
                {isAsst && (
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-saffron-500 to-amber-600 flex items-center justify-center text-navy-950 font-bold text-xs flex-shrink-0 mt-1 shadow-md">
                    GS
                  </div>
                )}

                <div className={`max-w-[85%] sm:max-w-[75%] space-y-2`}>
                  <div
                    className={`p-3.5 sm:p-4 rounded-2xl text-xs sm:text-sm leading-relaxed ${
                      isAsst
                        ? 'bg-navy-800/90 text-slate-100 border border-slate-700/80 rounded-tl-sm shadow-sm'
                        : 'bg-gradient-to-r from-saffron-500 to-amber-500 text-navy-950 font-medium rounded-tr-sm shadow-md'
                    }`}
                  >
                    <p className="whitespace-pre-wrap">
                      {!isAsst && '"'}{renderHighlightedFacts(msg.text)}{!isAsst && '"'}
                    </p>

                    <div
                      className={`flex items-center justify-between gap-2 mt-2 pt-1 border-t text-[10px] ${
                        isAsst
                          ? 'border-slate-700/60 text-slate-400'
                          : 'border-navy-950/20 text-navy-950/70 font-semibold'
                      }`}
                    >
                      <span>{msg.timestamp}</span>

                      {isAsst && (
                        <button
                          onClick={() => handleSpeakAssistant(msg.text)}
                          className="flex items-center gap-1 hover:text-saffron-400 transition-colors p-0.5 rounded"
                          title="Listen to speech"
                        >
                          {isSpeakingAssistant ? (
                            <VolumeX className="w-3.5 h-3.5 text-saffron-400 animate-pulse" />
                          ) : (
                            <Volume2 className="w-3.5 h-3.5" />
                          )}
                          <span>Listen</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Quick reply chips if present */}
                  {msg.quickReplies && msg.quickReplies.length > 0 && !generatedComplaint && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {msg.quickReplies.map((reply, i) => (
                        <button
                          key={i}
                          onClick={() => handleConfirmInput(reply)}
                          className="px-2.5 py-1 rounded-xl bg-navy-950/80 hover:bg-navy-800 text-slate-300 hover:text-saffron-400 border border-slate-800 hover:border-saffron-500/40 text-xs transition-all shadow-sm"
                        >
                          {reply}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {!isAsst && (
                  <div className="w-8 h-8 rounded-xl bg-slate-700 flex items-center justify-center text-saffron-400 font-bold text-xs flex-shrink-0 mt-1">
                    {worker.name[0]}
                  </div>
                )}
              </div>
            );
          })}

          {/* Transcription Verification Card: "Did I understand you correctly?" */}
          {pendingTranscript && !isListening && (
            <div className="p-4 rounded-2xl bg-navy-950 border border-saffron-500/50 shadow-xl space-y-3 animate-in fade-in zoom-in-95">
              <div className="flex items-center gap-2 text-xs font-bold text-saffron-400">
                <Sparkles className="w-4 h-4" />
                <span>Did I understand you correctly?</span>
              </div>

              {isEditingTranscript ? (
                <textarea
                  value={editedTranscriptText}
                  onChange={(e) => setEditedTranscriptText(e.target.value)}
                  className="w-full bg-navy-900 border border-slate-700 rounded-xl p-3 text-xs sm:text-sm text-slate-100 focus:outline-none focus:border-saffron-500"
                  rows={3}
                />
              ) : (
                <div className="p-3 rounded-xl bg-navy-900 text-slate-100 text-xs sm:text-sm border border-slate-800 leading-relaxed">
                  "{pendingTranscript}"
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  onClick={() =>
                    handleConfirmInput(isEditingTranscript ? editedTranscriptText : pendingTranscript)
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-saffron-500 text-navy-950 font-bold text-xs shadow-md hover:bg-saffron-400 transition-colors"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Yes, that's correct</span>
                </button>

                <button
                  onClick={() => {
                    setIsEditingTranscript(!isEditingTranscript);
                    setEditedTranscriptText(pendingTranscript);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-navy-800 hover:bg-navy-700 text-slate-300 text-xs font-medium border border-slate-700 transition-colors"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  <span>{isEditingTranscript ? 'Cancel edit' : 'Edit text'}</span>
                </button>

                <button
                  onClick={handleToggleMic}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-navy-800 hover:bg-navy-700 text-slate-300 text-xs font-medium border border-slate-700 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Speak again</span>
                </button>
              </div>
            </div>
          )}

          {/* Speech Error Banner if any */}
          {speechError && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold">{speechError}</p>
                <p className="text-[11px] text-slate-400">
                  Tip: You can seamlessly continue by typing your message in the text box below.
                </p>
              </div>
            </div>
          )}

          {/* Evidence attachments preview inline */}
          {draft.attachments && draft.attachments.length > 0 && (
            <div className="p-3 rounded-2xl bg-navy-950/60 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>📎 Attached Evidence ({draft.attachments.length})</span>
                <span className="text-[11px] text-emerald-400">Stored in browser</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {draft.attachments.map((att) => (
                  <div
                    key={att.id}
                    className="flex items-center gap-2 p-1.5 pr-2.5 rounded-lg bg-navy-900 border border-slate-700 text-xs"
                  >
                    {att.dataUrl ? (
                      <img src={att.dataUrl} alt="" className="w-6 h-6 rounded object-cover" />
                    ) : (
                      <FileCheck2 className="w-4 h-4 text-saffron-400" />
                    )}
                    <span className="text-slate-200 truncate max-w-[120px]">{att.name}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {generatedComplaint && (
            <HowToSubmitModal
              complaint={generatedComplaint}
              isOpen={isHowToSubmitOpen}
              onClose={() => setIsHowToSubmitOpen(false)}
              onShowToast={onShowToast}
            />
          )}

          <div ref={messagesEndRef} />
        </div>

        <aside className="assistant-write-panel">
          <div className="write-panel-label">02 / GIGSUNO WRITES</div>
          <article className={`complaint-sheet ${generatedComplaint ? 'is-ready' : ''}`}>
            <div className="complaint-stamp">
              {generatedComplaint ? 'DRAFT READY ✓' : 'IN PROGRESS'}
            </div>
            <div className="complaint-card-header">
              <div>
                <h3>{`${generatedComplaint?.category || draft.category || 'PAYOUT DISPUTE'} · ${generatedComplaint?.platform || draft.platform || 'PLATFORM'}`}</h3>
                {generatedComplaint && <p>CASE {generatedComplaint.id}</p>}
              </div>
            </div>
            <div className="complaint-tags">
              <span>AUTO-FILLED</span>
              <span>{language.toUpperCase()} + EN</span>
              <span>{draft.attachments?.length || 0} PROOFS</span>
            </div>
            <div className="complaint-fields">
              <div className={`complaint-field ${step === 'orderId' ? 'is-filling' : ''}`}>
                <span>ORDER ID</span>
                <strong className={generatedComplaint?.orderId || draft.orderId ? '' : 'is-empty'}>{generatedComplaint?.orderId || draft.orderId || 'Waiting for you to say it…'}</strong>
              </div>
              <div className={`complaint-field ${step === 'date' ? 'is-filling' : ''}`}>
                <span>DATE</span>
                <strong className={generatedComplaint?.incidentDate || draft.incidentDate ? '' : 'is-empty'}>{generatedComplaint?.incidentDate || draft.incidentDate || 'Waiting for you to say it…'}</strong>
              </div>
              <div className={`complaint-field ${step === 'amount' ? 'is-filling' : ''}`}>
                <span>DISPUTED</span>
                <strong className={`complaint-amount ${generatedComplaint?.disputedAmount || draft.disputedAmount ? '' : 'is-empty'}`}>{generatedComplaint?.disputedAmount || draft.disputedAmount || 'Waiting…'}</strong>
              </div>
              <div className={`complaint-field ${step === 'platform' ? 'is-filling' : ''}`}>
                <span>CATEGORY</span>
                <strong className={generatedComplaint?.category || draft.category ? '' : 'is-empty'}>{generatedComplaint?.category || draft.category || 'Waiting for you to say it…'}</strong>
              </div>
              <div className={`complaint-field complaint-field-wide ${step === 'problem' ? 'is-filling' : ''}`}>
                <span>SUMMARY</span>
                <strong className={generatedComplaint?.incidentDescription || draft.incidentDescription ? '' : 'is-empty'}>{generatedComplaint?.incidentDescription || draft.incidentDescription || 'Waiting for you to say it…'}</strong>
              </div>
              <div className={`complaint-field complaint-field-wide ${step === 'reason' ? 'is-filling' : ''}`}>
                <span>TIMELINE</span>
                {generatedComplaint?.timeline.length ? (
                  <ul>
                    {generatedComplaint.timeline.map((item, index) => (
                      <li key={`${item.timestamp}-${index}`}>{item.timestamp} · {item.note}</li>
                    ))}
                  </ul>
                ) : (
                  <strong className="is-empty">Waiting for your details…</strong>
                )}
              </div>
              <div className="complaint-field complaint-field-wide">
                <span>EVIDENCE</span>
                <strong>{draft.attachments?.length ? `${draft.attachments.length} file${draft.attachments.length === 1 ? '' : 's'} attached` : 'No proof attached yet'}</strong>
              </div>
            </div>
            {generatedComplaint && (
              <>
                <h4 className="sr-only">Formal Grievance Report Ready</h4>
                <div className="complaint-preview">{generatedComplaint.englishComplaint}</div>
                <div className="complaint-actions">
                  <button type="button" className="complaint-primary-action" onClick={() => handleDownloadComplaint(generatedComplaint)}>
                    <Download aria-hidden="true" /> Download
                  </button>
                  <button type="button" aria-label="Copy English" onClick={() => handleCopyComplaint(generatedComplaint.englishComplaint)}>
                    {hasCopied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />} {hasCopied ? 'Copied' : 'Copy for support'}
                  </button>
                  <button type="button" onClick={() => setIsHowToSubmitOpen(true)}>
                    <ExternalLink aria-hidden="true" /> How to submit
                  </button>
                  <button type="button" disabled={isSavingComplaint} onClick={() => void handleSaveDraft()}>
                    <Save aria-hidden="true" /> {isSavingComplaint ? 'Saving…' : 'Save draft'}
                  </button>
                  <button type="button" disabled={isSavingComplaint || generatedComplaint.status !== 'Draft'} onClick={() => void handleSendForReview()}>
                    <Send aria-hidden="true" /> {isSavingComplaint ? 'Sending…' : 'Send to GigSuno'}
                  </button>
                  <button type="button" onClick={() => onViewSavedComplaint(generatedComplaint)}>
                    <ArrowRight aria-hidden="true" /> Open Full Detail View
                  </button>
                </div>
              </>
            )}
            <div className="complaint-disclaimer">
              <strong>Private account storage</strong> · This draft is not sent to an external platform. GigSuno does not guarantee outcomes.
            </div>
          </article>
          <EvidenceUploader
            attachments={draft.attachments || []}
            onAddAttachment={handleAddAttachment}
            onRemoveAttachment={handleRemoveAttachment}
          />
        </aside>

        {/* Input & Voice Controls Section */}
        <div className="assistant-controls space-y-3 pt-2 border-t border-slate-800/80">
          {/* Central Large Microphone Control Bar */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-3 rounded-2xl bg-navy-950/90 border border-slate-800">
            <div className="flex items-center gap-3 w-full sm:w-auto">
              <button
                type="button"
                onClick={handleToggleMic}
                aria-label={isListening ? 'Stop listening' : 'Start listening'}
                aria-pressed={isListening}
                className={`assistant-mic-button relative flex items-center justify-center w-14 h-14 rounded-2xl transition-all shadow-lg ${
                  isListening
                    ? 'bg-red-500 text-white animate-pulse ring-4 ring-red-500/30'
                    : 'bg-gradient-to-br from-saffron-500 to-amber-600 text-navy-950 hover:scale-105 shadow-saffron-500/25'
                }`}
                title={isListening ? 'Stop recording' : 'Tap to speak'}
              >
                {isListening ? (
                  <MicOff className="w-6 h-6 stroke-[2.5]" />
                ) : (
                  <Mic className="w-6 h-6 stroke-[2.5]" />
                )}
              </button>

              <div>
                <p className="text-xs sm:text-sm font-bold text-white">
                  {isListening ? 'Listening... Tap to finish' : 'Tap mic to speak your problem'}
                </p>
                <p className="text-[11px] text-slate-400">
                  Speak in <span className="text-saffron-400 font-semibold">{currentLang.nativeName}</span> ({currentLang.name})
                </p>
              </div>
            </div>

          </div>
          <div className="language-shortcuts" aria-label="Choose voice language">
            {SUPPORTED_LANGUAGES.map((item) => (
              <button
                type="button"
                key={item.code}
                onClick={() => onSelectLanguage(item.code)}
                className={language === item.code ? 'active' : ''}
                aria-pressed={language === item.code}
                title={item.nativeName}
              >
                {item.badge}
              </button>
            ))}
          </div>

          {/* Text Input Fallback Bar (Always available & functional) */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (inputText.trim()) {
                handleConfirmInput(inputText);
              }
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={ui.typeYourMessage}
              className="flex-1 bg-navy-950/80 border border-slate-700/80 rounded-2xl px-4 py-3 text-xs sm:text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-saffron-500/80 shadow-inner"
            />
            <button
              type="submit"
              disabled={!inputText.trim()}
              className="p-3 rounded-2xl bg-saffron-500 text-navy-950 hover:bg-saffron-400 disabled:opacity-40 disabled:hover:bg-saffron-500 transition-colors shadow-md"
              title="Send message"
            >
              <Send className="w-5 h-5" />
            </button>
          </form>

          {/* Browser & Dialect Notice */}
          <div className="text-[11px] text-slate-500 text-center flex items-center justify-center gap-1.5">
            <HelpCircle className="w-3.5 h-3.5" />
            <span>
              Regional accent and mixed-language recognition depend on your browser Web Speech API. You can always edit or type directly.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
