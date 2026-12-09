export type SupportedLanguage = 'te' | 'hi' | 'ta' | 'kn' | 'bn' | 'mr' | 'en';

export interface LanguageInfo {
  code: SupportedLanguage;
  name: string;
  nativeName: string;
  speechCode: string;
  badge: string;
  welcomeSnippet: string;
  fontFamily?: string;
}

export type Platform =
  | 'Swiggy'
  | 'Zomato'
  | 'Uber'
  | 'Ola'
  | 'Rapido'
  | 'Urban Company'
  | 'Blinkit'
  | 'Zepto'
  | 'Porter'
  | 'Other';

export type ComplaintCategory =
  | 'Unexpected payment deduction'
  | 'Missing payment'
  | 'Delayed payout'
  | 'Order cancellation dispute'
  | 'Incentive or bonus not received'
  | 'Account suspension'
  | 'Wrong penalty'
  | 'Customer-related dispute'
  | 'Insurance or benefits issue'
  | 'Work allocation issue'
  | 'Safety concern'
  | 'Payment Deduction'
  | 'Cancellation Penalty'
  | 'Delayed Payout'
  | 'Order Dispute'
  | 'Customer Harassment'
  | 'App Bug / GPS Glitch'
  | 'Account Block / Suspension'
  | 'Other';

export type ComplaintStatus =
  | 'Draft'
  | 'Received by GigSuno'
  | 'Under Admin Review'
  | 'Ready for External Submission'
  | 'Submitted to External Platform'
  | 'Awaiting External Response'
  | 'External Response Received'
  | 'Submitted'
  | 'Awaiting Response'
  | 'Additional Information Required'
  | 'Escalation Prepared'
  | 'Resolved'
  | 'Rejected / Unresolved';

export type AttachmentCategory =
  | 'Incident Evidence'
  | 'Support ticket confirmation'
  | 'Platform replies'
  | 'Payment statements'
  | 'Refund confirmation'
  | 'Other';

export interface AttachmentFile {
  id: string;
  name: string;
  size: number;
  type: string;
  category?: AttachmentCategory;
  dataUrl?: string; // base64 preview for images
  file?: File;
  downloadUrl?: string;
  uploadedAt: string;
}

export interface ComplaintTimelineEntry {
  status: ComplaintStatus;
  timestamp: string;
  note: string;
  byWorker: boolean;
}

export type ResolutionType =
  | 'Full refund'
  | 'Partial refund'
  | 'Payment correction'
  | 'Other resolution';

export interface ResolutionDetails {
  type: ResolutionType;
  recoveredAmount: number; // raw numeric for arithmetic summary
  recoveredAmountDisplay: string; // e.g. "₹350"
  resolutionDate: string;
  notes?: string;
  confirmedByWorker: boolean;
}

export interface SubmissionTracking {
  ticketId?: string;
  submissionDate?: string;
  platformName?: string;
  supportResponse?: string;
  expectedFollowUpDate?: string;
  lastFollowUpSentDate?: string;
  additionalInfoRequestedText?: string;
  additionalInfoResponseText?: string;
  rejectionReasonText?: string;
  reconsiderationRequestText?: string;
}

export interface ComplaintRecord {
  id: string; // e.g., GS-2026-001
  workerName: string;
  workerRole: string;
  platform: Platform;
  incidentDate: string;
  orderId: string;
  category: ComplaintCategory;
  disputedAmount: string; // e.g. "₹350"
  incidentDescription: string;
  workerArgument: string;
  requestedResolution: string;
  language: SupportedLanguage;
  englishComplaint: string;
  nativeLanguageComplaint: string;
  status: ComplaintStatus;
  attachments: AttachmentFile[];
  createdAt: string;
  updatedAt: string;
  timeline: ComplaintTimelineEntry[];
  tracking?: SubmissionTracking;
  resolution?: ResolutionDetails;
  isDemo?: boolean;
}

export interface ChatMessage {
  id: string;
  sender: 'assistant' | 'worker' | 'system';
  text: string;
  timestamp: string;
  audioSpoken?: boolean;
  quickReplies?: string[];
  fieldUpdated?: keyof ComplaintRecord;
}

export type ComplaintStep =
  | 'problem'      // What happened?
  | 'platform'     // Which platform?
  | 'date'         // When did it happen?
  | 'orderId'      // Order ID / Trip ID?
  | 'amount'       // Disputed amount?
  | 'reason'       // Why was deduction incorrect?
  | 'evidence'     // Any evidence/screenshots?
  | 'review'       // Summary & generate
  | 'done';        // Complete

export interface DemoWorker {
  name: string;
  role: string;
  platform: Platform;
  preferredLanguage: SupportedLanguage;
  workerId: string;
  rating: string;
  city: string;
}

export type WorkerWorkType =
  | 'Food delivery'
  | 'Bike taxi'
  | 'Cab driving'
  | 'Home services'
  | 'Grocery delivery'
  | 'Courier delivery'
  | 'Other';

export interface WorkerProfile {
  id: string;
  role: 'worker';
  fullName: string;
  phone: string;
  email: string | null;
  preferredLanguages: SupportedLanguage[];
  workPlatforms: Platform[];
  otherPlatformName: string | null;
  workType: WorkerWorkType;
  createdAt: string;
}

export interface OwnerProfile {
  id: string;
  role: 'owner';
  email: string;
}

export interface AdminDemoProfile {
  id: string;
  role: 'admin_demo';
  email: string;
  label: string;
}

export type AuthenticatedUser = WorkerProfile | OwnerProfile | AdminDemoProfile;

