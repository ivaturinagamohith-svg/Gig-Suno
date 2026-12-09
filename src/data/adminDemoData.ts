import type {
  AttachmentCategory,
  AttachmentFile,
  ComplaintRecord,
  ComplaintStatus,
  Platform,
  ResolutionType,
  SupportedLanguage,
  WorkerWorkType,
} from '../types/index.js';

export interface DemoWorkerRecord {
  id: string;
  fullName: string;
  phone: string;
  email: string | null;
  preferredLanguages: SupportedLanguage[];
  workPlatforms: Platform[];
  otherPlatformName: string | null;
  workType: WorkerWorkType;
  createdAt: string;
}

export interface DemoAdminNote {
  id: string;
  note: string;
  createdAt: string;
  adminEmail: string;
}

export interface DemoSubmissionRecord {
  id: string;
  ticketId: string | null;
  submissionDate: string;
  submissionMethod: string;
  notes: string | null;
  confirmationReference: string | null;
  createdAt: string;
}

export interface DemoExternalResponseRecord {
  id: string;
  responseDate: string;
  summary: string;
  status: ComplaintStatus;
  createdAt: string;
}

export interface DemoResolutionRecord {
  id: string;
  outcome: ResolutionType;
  confirmedAmount: number;
  responseDate: string;
  responseSummary: string;
  notes: string | null;
  workerConfirmed: boolean;
  createdAt: string;
}

export interface DemoGrievanceEntry {
  complaint: ComplaintRecord;
  workerId: string;
  priority: 'Low' | 'Medium' | 'High' | 'Urgent';
  notes: DemoAdminNote[];
  submissions: DemoSubmissionRecord[];
  externalResponses: DemoExternalResponseRecord[];
  resolution: DemoResolutionRecord | null;
}

export interface AdminDemoState {
  workers: DemoWorkerRecord[];
  grievances: DemoGrievanceEntry[];
}

export const ADMIN_DEMO_IDENTITY = {
  email: 'recruiter-demo@gigsuno.demo',
  label: 'Recruiter Demo Session',
} as const;

export interface DemoEvidenceSpec {
  id: string;
  name: string;
  category: AttachmentCategory;
  uploadedAt: string;
  title: string;
  subtitle: string;
  lines: string[];
  accentColor: string;
}

export const DEMO_EVIDENCE_SPECS: Record<string, DemoEvidenceSpec> = {
  'demo-ev-101': {
    id: 'demo-ev-101',
    name: 'sample-swiggy-payout-deduction.svg',
    category: 'Payment statements',
    uploadedAt: '2026-10-18T14:20:00.000Z',
    title: 'SAMPLE PAYOUT STATEMENT (FICTIONAL)',
    subtitle: 'Case GS-DEMO-2026-001 · Order DEMO-SW-884120',
    lines: [
      'Weekly Settlement Cycle: 12 Oct - 18 Oct 2026',
      'Base Delivery Earnings: Rs. 3,840',
      'Unexpected COD Adjustment: -Rs. 420',
      'Status: Disputed by demo worker (Arjun Rao)',
    ],
    accentColor: '#e4002b',
  },
  'demo-ev-102': {
    id: 'demo-ev-102',
    name: 'sample-rapido-incentive-tracker.svg',
    category: 'Incident Evidence',
    uploadedAt: '2026-10-25T18:10:00.000Z',
    title: 'SAMPLE INCENTIVE MILESTONE LOG (FICTIONAL)',
    subtitle: 'Case GS-DEMO-2026-002 · Ref DEMO-RP-551092',
    lines: [
      'Rain Peak Target: 18/18 Rides Completed',
      'Promised Surge Bonus: Rs. 850',
      'Credited in Wallet: Rs. 0 (Pending sync)',
      'Demo Worker: Priya Sharma (Bike Taxi)',
    ],
    accentColor: '#d97706',
  },
  'demo-ev-103': {
    id: 'demo-ev-103',
    name: 'sample-blinkit-penalty-notice.svg',
    category: 'Incident Evidence',
    uploadedAt: '2026-11-02T11:30:00.000Z',
    title: 'SAMPLE PENALTY NOTICE PREVIEW (FICTIONAL)',
    subtitle: 'Case GS-DEMO-2026-003 · Ref DEMO-BL-992314',
    lines: [
      'Reason Listed: Delayed dark-store dispatch',
      'Auto-Deduction Applied: Rs. 300',
      'Worker Note: Store queue delay > 22 mins',
      'Requested Proof: Store handover timestamp',
    ],
    accentColor: '#7c3aed',
  },
  'demo-ev-104': {
    id: 'demo-ev-104',
    name: 'sample-urban-company-ledger.svg',
    category: 'Payment statements',
    uploadedAt: '2026-11-10T16:05:00.000Z',
    title: 'SAMPLE SERVICE PAYOUT LEDGER (FICTIONAL)',
    subtitle: 'Case GS-DEMO-2026-004 · Ref DEMO-UC-304187',
    lines: [
      'Completed Jobs (04 Nov - 09 Nov): 6 bookings',
      'Expected Net Payout: Rs. 2,450',
      'Transfer Status: On Hold > 9 days',
      'Prepared for official partner grievance desk',
    ],
    accentColor: '#0284c7',
  },
  'demo-ev-105': {
    id: 'demo-ev-105',
    name: 'sample-porter-ticket-confirmation.svg',
    category: 'Support ticket confirmation',
    uploadedAt: '2026-11-20T10:15:00.000Z',
    title: 'SAMPLE EXTERNAL TICKET RECEIPT (FICTIONAL)',
    subtitle: 'Case GS-DEMO-2026-005 · Ticket DEMO-EXT-PT-9041',
    lines: [
      'Submitted Channel: Partner App Support',
      'External Ticket ID: DEMO-EXT-PT-9041',
      'Disputed Cancellation Fee: Rs. 680',
      'Awaiting official platform review response',
    ],
    accentColor: '#111111',
  },
  'demo-ev-106': {
    id: 'demo-ev-106',
    name: 'sample-zomato-refund-credit.svg',
    category: 'Refund confirmation',
    uploadedAt: '2026-09-21T15:40:00.000Z',
    title: 'SAMPLE PAYOUT ADJUSTMENT RECEIPT (FICTIONAL)',
    subtitle: 'Case GS-DEMO-2026-006 · Ticket DEMO-EXT-ZM-3108',
    lines: [
      'Adjustment Credited: Rs. 540 (Full Refund)',
      'Reference: DEMO-PAY-ADJ-7721',
      'Worker Confirmation: Confirmed by Arjun Rao',
      'Status: Closed / Resolved (Demo Record)',
    ],
    accentColor: '#007d3c',
  },
};

export function renderDemoEvidenceSvg(spec: DemoEvidenceSpec): string {
  const escapeXml = (value: string) =>
    value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const linesSvg = spec.lines
    .map(
      (line, idx) =>
        `<text x="28" y="${126 + idx * 28}" font-family="monospace" font-size="13" fill="#111111">${escapeXml(line)}</text>`,
    )
    .join('');

  return [
    '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="260" viewBox="0 0 600 260">',
    '<rect width="600" height="260" fill="#fffbe3" stroke="#111111" stroke-width="6"/>',
    `<rect x="0" y="0" width="600" height="54" fill="#111111"/>`,
    `<rect x="0" y="54" width="600" height="6" fill="${spec.accentColor}"/>`,
    `<text x="28" y="34" font-family="sans-serif" font-weight="800" font-size="15" fill="#ffe600">${escapeXml(spec.title)}</text>`,
    `<text x="28" y="88" font-family="monospace" font-weight="700" font-size="13" fill="${spec.accentColor}">${escapeXml(spec.subtitle)}</text>`,
    linesSvg,
    '<text x="28" y="240" font-family="monospace" font-size="11" fill="#555555">GIGSUNO ADMIN DEMO · FICTIONAL SAMPLE PREVIEW · NOT REAL WORKER DATA</text>',
    '</svg>',
  ].join('');
}

function buildDemoAttachment(
  evidenceId: string,
  urlMode: 'api' | 'data',
): AttachmentFile {
  const spec = DEMO_EVIDENCE_SPECS[evidenceId];
  const svg = renderDemoEvidenceSvg(spec);
  const dataUrl = urlMode === 'api'
    ? `/api/admin-demo/evidence/${encodeURIComponent(evidenceId)}`
    : `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  return {
    id: spec.id,
    name: spec.name,
    size: svg.length,
    type: 'image/svg+xml',
    category: spec.category,
    dataUrl,
    downloadUrl: dataUrl,
    uploadedAt: spec.uploadedAt,
  };
}

export function createInitialAdminDemoState(urlMode: 'api' | 'data' = 'data'): AdminDemoState {
  const workers: DemoWorkerRecord[] = [
    {
      id: 'demo-worker-1',
      fullName: 'Arjun Rao (Demo)',
      phone: '9900001101',
      email: 'arjun.rao@demo.gigsuno.test',
      preferredLanguages: ['te', 'en'],
      workPlatforms: ['Swiggy', 'Zomato'],
      otherPlatformName: null,
      workType: 'Food delivery',
      createdAt: '2026-09-02T09:15:00.000Z',
    },
    {
      id: 'demo-worker-2',
      fullName: 'Priya Sharma (Demo)',
      phone: '9900001102',
      email: 'priya.sharma@demo.gigsuno.test',
      preferredLanguages: ['hi', 'en'],
      workPlatforms: ['Rapido', 'Uber'],
      otherPlatformName: null,
      workType: 'Bike taxi',
      createdAt: '2026-09-18T11:40:00.000Z',
    },
    {
      id: 'demo-worker-3',
      fullName: 'Karthik Sundaram (Demo)',
      phone: '9900001103',
      email: 'karthik.s@demo.gigsuno.test',
      preferredLanguages: ['ta', 'en'],
      workPlatforms: ['Blinkit', 'Zepto'],
      otherPlatformName: null,
      workType: 'Grocery delivery',
      createdAt: '2026-10-05T07:50:00.000Z',
    },
    {
      id: 'demo-worker-4',
      fullName: 'Sneha Kulkarni (Demo)',
      phone: '9900001104',
      email: 'sneha.k@demo.gigsuno.test',
      preferredLanguages: ['mr', 'en'],
      workPlatforms: ['Urban Company'],
      otherPlatformName: null,
      workType: 'Home services',
      createdAt: '2026-10-21T13:25:00.000Z',
    },
    {
      id: 'demo-worker-5',
      fullName: 'Farhan Sheikh (Demo)',
      phone: '9900001105',
      email: 'farhan.s@demo.gigsuno.test',
      preferredLanguages: ['kn', 'hi'],
      workPlatforms: ['Porter', 'Ola'],
      otherPlatformName: null,
      workType: 'Courier delivery',
      createdAt: '2026-11-01T10:05:00.000Z',
    },
  ];

  const grievances: DemoGrievanceEntry[] = [
    {
      workerId: 'demo-worker-1',
      priority: 'High',
      complaint: {
        id: 'GS-DEMO-2026-001',
        workerName: 'Arjun Rao (Demo)',
        workerRole: 'Food delivery',
        platform: 'Swiggy',
        incidentDate: '2026-10-18',
        orderId: 'DEMO-SW-884120',
        category: 'Unexpected payment deduction',
        disputedAmount: '₹420',
        incidentDescription:
          'Completed cash-on-delivery order DEMO-SW-884120 and deposited collected cash at the hub. Weekly payout statement still shows a ₹420 COD deduction.',
        workerArgument:
          'I have the hub deposit slip timestamp and weekly statement screenshot confirming no pending COD balance.',
        requestedResolution: 'Reverse the ₹420 deduction and credit the payout difference.',
        language: 'te',
        englishComplaint:
          'Subject: Grievance Regarding Unexplained ₹420 COD Deduction (Order DEMO-SW-884120)\n\nTo Swiggy Partner Support,\n\nI completed order DEMO-SW-884120 on 2026-10-18 and settled all cash collected on the same shift. However, ₹420 was deducted from my weekly payout statement without prior notice.\n\nPlease review the attached payout summary and credit ₹420 at the earliest.\n\nRegards,\nArjun Rao (Demo Record)',
        nativeLanguageComplaint:
          'విషయం: ఆర్డర్ DEMO-SW-884120 పై ₹420 అన్యాయమైన తగ్గింపు గురించి ఫిర్యాదు.\n\nనేను సేకరించిన నగదును సమయానికి జమ చేసినప్పటికీ నా వారపు చెల్లింపు నుండి ₹420 తగ్గించబడింది. దయచేసి పరిశీలించి ₹420 తిరిగి జమ చేయండి.',
        status: 'Received by GigSuno',
        attachments: [buildDemoAttachment('demo-ev-101', urlMode)],
        createdAt: '2026-10-18T14:25:00.000Z',
        updatedAt: '2026-10-18T14:30:00.000Z',
        timeline: [
          {
            status: 'Draft',
            timestamp: '2026-10-18T14:20:00.000Z',
            note: 'Draft prepared by worker in GigSuno.',
            byWorker: true,
          },
          {
            status: 'Received by GigSuno',
            timestamp: '2026-10-18T14:30:00.000Z',
            note: 'Worker submitted this grievance to GigSuno for owner review. This does not submit it to the external platform.',
            byWorker: true,
          },
        ],
        isDemo: true,
      },
      notes: [],
      submissions: [],
      externalResponses: [],
      resolution: null,
    },
    {
      workerId: 'demo-worker-2',
      priority: 'Urgent',
      complaint: {
        id: 'GS-DEMO-2026-002',
        workerName: 'Priya Sharma (Demo)',
        workerRole: 'Bike taxi',
        platform: 'Rapido',
        incidentDate: '2026-10-25',
        orderId: 'DEMO-RP-551092',
        category: 'Incentive or bonus not received',
        disputedAmount: '₹850',
        incidentDescription:
          'Completed all 18 rides during the Sunday rain-peak incentive window, but the promised ₹850 bonus did not credit after the shift closed.',
        workerArgument:
          'App tracker showed 18/18 rides completed before 11:30 PM cutoff with zero cancellations.',
        requestedResolution: 'Verify completed ride log and release the ₹850 incentive bonus.',
        language: 'hi',
        englishComplaint:
          'Subject: Missing ₹850 Rain-Peak Incentive Bonus (Ref DEMO-RP-551092)\n\nTo Rapido Captain Support,\n\nI completed 18 qualifying rides on 2026-10-25 within the rain-peak incentive window. The ₹850 bonus has not been credited to my payout wallet.\n\nAttached is the milestone tracker screenshot. Kindly reconcile and release ₹850.\n\nRegards,\nPriya Sharma (Demo Record)',
        nativeLanguageComplaint:
          'विषय: ₹850 रेन-पीक इंसेंटिव बोनस न मिलने की शिकायत (Ref DEMO-RP-551092)।\n\nमैंने 25 अक्टूबर को सभी 18 राइड समय पर पूरी कीं, फिर भी ₹850 का बोनस खाते में नहीं आया। कृपया जांच कर भुगतान जारी करें।',
        status: 'Under Admin Review',
        attachments: [buildDemoAttachment('demo-ev-102', urlMode)],
        createdAt: '2026-10-25T18:15:00.000Z',
        updatedAt: '2026-10-26T09:10:00.000Z',
        timeline: [
          {
            status: 'Draft',
            timestamp: '2026-10-25T18:10:00.000Z',
            note: 'Draft prepared by worker in GigSuno.',
            byWorker: true,
          },
          {
            status: 'Received by GigSuno',
            timestamp: '2026-10-25T18:15:00.000Z',
            note: 'Worker submitted this grievance to GigSuno for owner review.',
            byWorker: true,
          },
          {
            status: 'Under Admin Review',
            timestamp: '2026-10-26T09:10:00.000Z',
            note: 'Grievance status updated to Under Admin Review.',
            byWorker: false,
          },
        ],
        isDemo: true,
      },
      notes: [
        {
          id: 'demo-note-102',
          note: 'Checked milestone tracker image: 18/18 rides completed with 0 cancellations. Ready to verify shift eligibility and prepare external draft.',
          createdAt: '2026-10-26T09:12:00.000Z',
          adminEmail: ADMIN_DEMO_IDENTITY.email,
        },
      ],
      submissions: [],
      externalResponses: [],
      resolution: null,
    },
    {
      workerId: 'demo-worker-3',
      priority: 'Medium',
      complaint: {
        id: 'GS-DEMO-2026-003',
        workerName: 'Karthik Sundaram (Demo)',
        workerRole: 'Grocery delivery',
        platform: 'Blinkit',
        incidentDate: '2026-11-02',
        orderId: 'DEMO-BL-992314',
        category: 'Wrong penalty',
        disputedAmount: '₹300',
        incidentDescription:
          'Charged a ₹300 late-dispatch penalty on order DEMO-BL-992314 despite waiting at the dark store packing counter for 22 minutes.',
        workerArgument:
          'Arrived inside geofence 4 minutes before scheduled pickup; delay was due to store packing backlog.',
        requestedResolution: 'Waive the ₹300 wrong penalty and restore rider reliability score.',
        language: 'ta',
        englishComplaint:
          'Subject: Dispute Against Wrong ₹300 Dispatch Penalty (Order DEMO-BL-992314)\n\nTo Blinkit Partner Support,\n\nI reached the dark store before the pickup slot on 2026-11-02, but order packing took 22 minutes. A ₹300 penalty was unfairly deducted.\n\nPlease waive the penalty after checking dark-store handover timestamps.\n\nRegards,\nKarthik Sundaram (Demo Record)',
        nativeLanguageComplaint:
          'பொருள்: தவறான ₹300 அபராதம் தொடர்பான புகார் (Order DEMO-BL-992314).\n\nநான் சரியான நேரத்தில் கடைக்கு வந்திருந்தும் பேக்கிங் தாமதத்தால் ₹300 அபராதம் விதிக்கப்பட்டுள்ளது. தயவுசெய்து இதை நீக்கவும்.',
        status: 'Additional Information Required',
        attachments: [buildDemoAttachment('demo-ev-103', urlMode)],
        createdAt: '2026-11-02T11:35:00.000Z',
        updatedAt: '2026-11-03T10:00:00.000Z',
        timeline: [
          {
            status: 'Draft',
            timestamp: '2026-11-02T11:30:00.000Z',
            note: 'Draft prepared by worker in GigSuno.',
            byWorker: true,
          },
          {
            status: 'Received by GigSuno',
            timestamp: '2026-11-02T11:35:00.000Z',
            note: 'Worker submitted this grievance to GigSuno for owner review.',
            byWorker: true,
          },
          {
            status: 'Under Admin Review',
            timestamp: '2026-11-02T16:40:00.000Z',
            note: 'Grievance status updated to Under Admin Review.',
            byWorker: false,
          },
          {
            status: 'Additional Information Required',
            timestamp: '2026-11-03T10:00:00.000Z',
            note: 'Admin requested store arrival/handover timestamp screenshot from the partner app before preparing external escalation.',
            byWorker: false,
          },
        ],
        tracking: {
          additionalInfoRequestedText:
            'Please upload a screenshot showing your store check-in and parcel handover timestamps for order DEMO-BL-992314.',
        },
        isDemo: true,
      },
      notes: [
        {
          id: 'demo-note-103',
          note: 'Penalty notice does not show arrival timestamp. Asked worker for dark-store check-in screenshot.',
          createdAt: '2026-11-03T10:02:00.000Z',
          adminEmail: ADMIN_DEMO_IDENTITY.email,
        },
      ],
      submissions: [],
      externalResponses: [],
      resolution: null,
    },
    {
      workerId: 'demo-worker-4',
      priority: 'High',
      complaint: {
        id: 'GS-DEMO-2026-004',
        workerName: 'Sneha Kulkarni (Demo)',
        workerRole: 'Home services',
        platform: 'Urban Company',
        incidentDate: '2026-11-10',
        orderId: 'DEMO-UC-304187',
        category: 'Delayed payout',
        disputedAmount: '₹2,450',
        incidentDescription:
          'Completed 6 home service bookings between Nov 4 and Nov 9 totaling ₹2,450. Payout has remained on hold for 9 days without explanation.',
        workerArgument:
          'All bookings have customer completion OTPs verified and zero complaints.',
        requestedResolution: 'Release the pending ₹2,450 payout immediately.',
        language: 'mr',
        englishComplaint:
          'Subject: Delayed Payout Hold of ₹2,450 (Bookings Ref DEMO-UC-304187)\n\nTo Urban Company Partner Support,\n\nMy completed service earnings of ₹2,450 from 2026-11-04 to 2026-11-09 are still marked on hold. All bookings were verified via customer OTP.\n\nKindly clear the hold and release the payout.\n\nRegards,\nSneha Kulkarni (Demo Record)',
        nativeLanguageComplaint:
          'विषय: ₹2,450 प्रलंबित पेआउट बाबत तक्रार (Ref DEMO-UC-304187).\n\nमाझ्या पूर्ण झालेल्या 6 सेवांचे ₹2,450 अद्याप होल्डवर आहेत. कृपया ते त्वरित जारी करा.',
        status: 'Ready for External Submission',
        attachments: [buildDemoAttachment('demo-ev-104', urlMode)],
        createdAt: '2026-11-10T16:10:00.000Z',
        updatedAt: '2026-11-11T11:20:00.000Z',
        timeline: [
          {
            status: 'Draft',
            timestamp: '2026-11-10T16:05:00.000Z',
            note: 'Draft prepared by worker in GigSuno.',
            byWorker: true,
          },
          {
            status: 'Received by GigSuno',
            timestamp: '2026-11-10T16:10:00.000Z',
            note: 'Worker submitted this grievance to GigSuno for owner review.',
            byWorker: true,
          },
          {
            status: 'Under Admin Review',
            timestamp: '2026-11-11T09:15:00.000Z',
            note: 'Grievance status updated to Under Admin Review.',
            byWorker: false,
          },
          {
            status: 'Ready for External Submission',
            timestamp: '2026-11-11T11:20:00.000Z',
            note: 'Grievance status updated to Ready for External Submission.',
            byWorker: false,
          },
        ],
        isDemo: true,
      },
      notes: [
        {
          id: 'demo-note-104',
          note: 'Ledger reviewed and English grievance letter verified. Ready for worker/owner submission via official Partner Support email.',
          createdAt: '2026-11-11T11:22:00.000Z',
          adminEmail: ADMIN_DEMO_IDENTITY.email,
        },
      ],
      submissions: [],
      externalResponses: [],
      resolution: null,
    },
    {
      workerId: 'demo-worker-5',
      priority: 'Medium',
      complaint: {
        id: 'GS-DEMO-2026-005',
        workerName: 'Farhan Sheikh (Demo)',
        workerRole: 'Courier delivery',
        platform: 'Porter',
        incidentDate: '2026-11-19',
        orderId: 'DEMO-PT-719044',
        category: 'Order cancellation dispute',
        disputedAmount: '₹680',
        incidentDescription:
          'Customer cancelled trip DEMO-PT-719044 after I reached the pickup warehouse and waited 25 minutes. No cancellation compensation was paid.',
        workerArgument:
          'GPS log confirms arrival at pickup location and 25 minutes wait time prior to customer cancellation.',
        requestedResolution: 'Credit standard waiting and cancellation compensation of ₹680.',
        language: 'kn',
        englishComplaint:
          'Subject: Unpaid Cancellation Compensation of ₹680 (Trip DEMO-PT-719044)\n\nTo Porter Partner Support,\n\nI reached the pickup warehouse for trip DEMO-PT-719044 on 2026-11-19 and waited 25 minutes before the customer cancelled. No compensation has been credited.\n\nPlease review trip logs and process ₹680 compensation.\n\nRegards,\nFarhan Sheikh (Demo Record)',
        nativeLanguageComplaint:
          'ವಿಷಯ: ರದ್ದತಿ ಪರಿಹಾರ ₹680 ಪಾವತಿಸದ ಕುರಿತು ದೂರು (Trip DEMO-PT-719044).\n\nಪಿಕಪ್ ಸ್ಥಳದಲ್ಲಿ 25 ನಿಮಿಷ ಕಾದ ನಂತರ ಗ್ರಾಹಕರು ಟ್ರಿಪ್ ರದ್ದುಗೊಳಿಸಿದ್ದಾರೆ. ದಯವಿಟ್ಟು ₹680 ಪರಿಹಾರ ಪಾವತಿಸಿ.',
        status: 'Submitted to External Platform',
        attachments: [buildDemoAttachment('demo-ev-105', urlMode)],
        createdAt: '2026-11-19T12:00:00.000Z',
        updatedAt: '2026-11-20T10:20:00.000Z',
        timeline: [
          {
            status: 'Draft',
            timestamp: '2026-11-19T11:55:00.000Z',
            note: 'Draft prepared by worker in GigSuno.',
            byWorker: true,
          },
          {
            status: 'Received by GigSuno',
            timestamp: '2026-11-19T12:00:00.000Z',
            note: 'Worker submitted this grievance to GigSuno for owner review.',
            byWorker: true,
          },
          {
            status: 'Under Admin Review',
            timestamp: '2026-11-19T16:15:00.000Z',
            note: 'Grievance status updated to Under Admin Review.',
            byWorker: false,
          },
          {
            status: 'Ready for External Submission',
            timestamp: '2026-11-20T09:30:00.000Z',
            note: 'Grievance status updated to Ready for External Submission.',
            byWorker: false,
          },
          {
            status: 'Submitted to External Platform',
            timestamp: '2026-11-20T10:20:00.000Z',
            note: 'Owner confirmed a completed submission through partner app. Ticket ID: DEMO-EXT-PT-9041.',
            byWorker: false,
          },
        ],
        tracking: {
          ticketId: 'DEMO-EXT-PT-9041',
          submissionDate: '2026-11-20',
          platformName: 'Porter',
        },
        isDemo: true,
      },
      notes: [
        {
          id: 'demo-note-105',
          note: 'Verified partner app ticket receipt DEMO-EXT-PT-9041 submitted on 2026-11-20.',
          createdAt: '2026-11-20T10:22:00.000Z',
          adminEmail: ADMIN_DEMO_IDENTITY.email,
        },
      ],
      submissions: [
        {
          id: 'demo-sub-105',
          ticketId: 'DEMO-EXT-PT-9041',
          submissionDate: '2026-11-20',
          submissionMethod: 'partner app',
          notes: 'Submitted via Porter Partner Help Center with GPS wait proof.',
          confirmationReference: 'DEMO-CONF-9041',
          createdAt: '2026-11-20T10:20:00.000Z',
        },
      ],
      externalResponses: [],
      resolution: null,
    },
    {
      workerId: 'demo-worker-1',
      priority: 'Low',
      complaint: {
        id: 'GS-DEMO-2026-006',
        workerName: 'Arjun Rao (Demo)',
        workerRole: 'Food delivery',
        platform: 'Zomato',
        incidentDate: '2026-09-14',
        orderId: 'DEMO-ZM-661205',
        category: 'Missing payment',
        disputedAmount: '₹540',
        incidentDescription:
          'Long-distance surge payout of ₹540 for 3 rain-zone deliveries on Sept 14 was omitted from the weekly settlement.',
        workerArgument:
          'Order logs clearly show rain-surge multiplier active during all 3 deliveries.',
        requestedResolution: 'Credit the missing ₹540 surge differential.',
        language: 'te',
        englishComplaint:
          'Subject: Missing ₹540 Surge Differential (Ref DEMO-ZM-661205)\n\nTo Zomato Partner Support,\n\nThree rain-zone deliveries completed on 2026-09-14 are missing the ₹540 surge differential in my payout summary.\n\nPlease review and release the missing amount.\n\nRegards,\nArjun Rao (Demo Record)',
        nativeLanguageComplaint:
          'విషయం: ₹540 సర్జ్ చెల్లింపు లోపం గురించి ఫిర్యాదు (Ref DEMO-ZM-661205). దయచేసి పరిశీలించి ₹540 జమ చేయండి.',
        status: 'Resolved',
        attachments: [buildDemoAttachment('demo-ev-106', urlMode)],
        createdAt: '2026-09-14T19:00:00.000Z',
        updatedAt: '2026-09-22T12:15:00.000Z',
        timeline: [
          {
            status: 'Draft',
            timestamp: '2026-09-14T18:50:00.000Z',
            note: 'Draft prepared by worker in GigSuno.',
            byWorker: true,
          },
          {
            status: 'Received by GigSuno',
            timestamp: '2026-09-14T19:00:00.000Z',
            note: 'Worker submitted this grievance to GigSuno for owner review.',
            byWorker: true,
          },
          {
            status: 'Under Admin Review',
            timestamp: '2026-09-15T10:30:00.000Z',
            note: 'Grievance status updated to Under Admin Review.',
            byWorker: false,
          },
          {
            status: 'Ready for External Submission',
            timestamp: '2026-09-15T15:00:00.000Z',
            note: 'Grievance status updated to Ready for External Submission.',
            byWorker: false,
          },
          {
            status: 'Submitted to External Platform',
            timestamp: '2026-09-16T11:00:00.000Z',
            note: 'Owner confirmed a completed submission through official email. Ticket ID: DEMO-EXT-ZM-3108.',
            byWorker: false,
          },
          {
            status: 'External Response Received',
            timestamp: '2026-09-21T15:40:00.000Z',
            note: 'Owner recorded an external response dated 2026-09-21: Partner support approved ₹540 surge payout adjustment.',
            byWorker: false,
          },
          {
            status: 'Resolved',
            timestamp: '2026-09-22T12:15:00.000Z',
            note: 'Worker confirmed the recorded resolution.',
            byWorker: true,
          },
        ],
        tracking: {
          ticketId: 'DEMO-EXT-ZM-3108',
          submissionDate: '2026-09-16',
          platformName: 'Zomato',
          supportResponse: 'Partner support approved ₹540 surge payout adjustment (Ref DEMO-PAY-ADJ-7721).',
        },
        resolution: {
          type: 'Full refund',
          recoveredAmount: 540,
          recoveredAmountDisplay: '₹540',
          resolutionDate: '2026-09-21',
          notes: 'Full ₹540 surge payout adjustment confirmed in wallet.',
          confirmedByWorker: true,
        },
        isDemo: true,
      },
      notes: [
        {
          id: 'demo-note-106',
          note: 'Adjustment verified against payout statement DEMO-PAY-ADJ-7721; worker confirmed receipt.',
          createdAt: '2026-09-22T12:20:00.000Z',
          adminEmail: ADMIN_DEMO_IDENTITY.email,
        },
      ],
      submissions: [
        {
          id: 'demo-sub-106',
          ticketId: 'DEMO-EXT-ZM-3108',
          submissionDate: '2026-09-16',
          submissionMethod: 'official email',
          notes: 'Submitted via official partner escalation email.',
          confirmationReference: 'DEMO-CONF-3108',
          createdAt: '2026-09-16T11:00:00.000Z',
        },
      ],
      externalResponses: [
        {
          id: 'demo-resp-106',
          responseDate: '2026-09-21',
          summary: 'Partner support approved ₹540 surge payout adjustment (Ref DEMO-PAY-ADJ-7721).',
          status: 'External Response Received',
          createdAt: '2026-09-21T15:40:00.000Z',
        },
      ],
      resolution: {
        id: 'demo-res-106',
        outcome: 'Full refund',
        confirmedAmount: 540,
        responseDate: '2026-09-21',
        responseSummary: 'Partner support approved ₹540 surge payout adjustment (Ref DEMO-PAY-ADJ-7721).',
        notes: 'Full ₹540 surge payout adjustment confirmed in wallet.',
        workerConfirmed: true,
        createdAt: '2026-09-21T15:45:00.000Z',
      },
    },
  ];

  return { workers, grievances };
}
