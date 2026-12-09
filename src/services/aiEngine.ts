import {
  SupportedLanguage,
  Platform,
  ComplaintCategory,
  ComplaintRecord,
  ComplaintStep,
  DemoWorker
} from '../types';

export interface ExtractedEntities {
  platform?: Platform;
  amount?: string;
  orderId?: string;
  category?: ComplaintCategory;
  date?: string;
  reason?: string;
}

export const PLATFORMS_LIST: Platform[] = [
  'Swiggy',
  'Zomato',
  'Uber',
  'Ola',
  'Rapido',
  'Urban Company',
  'Blinkit',
  'Zepto',
  'Porter',
  'Other'
];

export const CATEGORIES_LIST: ComplaintCategory[] = [
  'Payment Deduction',
  'Cancellation Penalty',
  'Delayed Payout',
  'Order Dispute',
  'Customer Harassment',
  'App Bug / GPS Glitch',
  'Account Block / Suspension',
  'Other'
];

// Conversational prompt questions mapped by step and language
export const STEP_QUESTIONS: Record<ComplaintStep, Record<SupportedLanguage, string>> = {
  problem: {
    en: "Namaste! What happened at work? Please tell me the issue in your own words.",
    te: "నమస్కారం! పనిలో మీకు ఏం జరిగింది? మీ మాటల్లో వివరించండి.",
    hi: "नमस्ते! काम पर आपके साथ क्या समस्या हुई? कृपया अपनी भाषा में विस्तार से बताएं।",
    ta: "வணக்கம்! வேலையில் உங்களுக்கு என்ன நடந்தது? உங்கள் வார்த்தைகளில் சொல்லுங்கள்.",
    kn: "ನಮಸ್ಕಾರ! ಕೆಲಸದಲ್ಲಿ ನಿಮಗೆ ಏನು ತೊಂದರೆ ಆಯಿತು? ನಿಮ್ಮ ಮಾತಿನಲ್ಲೇ ವಿವರಿಸಿ.",
    bn: "নমস্কার! কাজের জায়গায় আপনার কী সমস্যা হয়েছে? নিজের ভাষায় বিস্তারিত বলুন।",
    mr: "नमस्कार! कामावर काय घडले? कृपया तुमच्या शब्दांत आम्हाला सांगा."
  },
  platform: {
    en: "Which company or gig platform was this with?",
    te: "ఇది ఏ కంపెనీ లేదా ప్లాట్‌ఫారమ్‌లో జరిగింది?",
    hi: "यह किस कंपनी या ऐप (प्लेटफॉर्म) के साथ हुआ?",
    ta: "இது எந்த நிறுவனத்தில் அல்லது செயலியில் நடந்தது?",
    kn: "ಇದು ಯಾವ ಕಂಪನಿ ಅಥವಾ ಆ್ಯಪ್‌ನಲ್ಲಿ ನಡೆದ ಘಟನೆ?",
    bn: "এটি কোন কোম্পানি বা প্ল্যাটফর্মের সাথে ঘটেছে?",
    mr: "ही समस्या कोणत्या कंपनीशी किंवा अ‍ॅपशी संबंधित आहे?"
  },
  date: {
    en: "When did this incident happen? (e.g., Today, Yesterday, or specific date)",
    te: "ఈ సంఘటన ఎప్పుడు జరిగింది? (ఉదాహరణకు: ఈరోజు, నిన్న, లేదా తేదీ చెప్పండి)",
    hi: "यह घटना कब हुई? (जैसे: आज, कल, या कोई विशेष तारीख)",
    ta: "இந்த சம்பவம் எப்போது நடந்தது? (உதாரணம்: இன்று, நேற்று, அல்லது குறிப்பிட்ட தேதி)",
    kn: "ಈ ಘಟನೆ ಯಾವಾಗ ನಡೆಯಿತು? (ಉದಾಹರಣೆಗೆ: ಇಂದು, ನಿನ್ನೆ, ಅಥವಾ ನಿರ್ದಿಷ್ಟ ದಿನಾಂಕ)",
    bn: "এই ঘটনাটি কবে ঘটেছে? (যেমন: আজ, গতকাল, বা নির্দিষ্ট কোনো তারিখ)",
    mr: "ही घटना कधी घडली? (उदा. आज, काल, किंवा ठराविक तारीख)"
  },
  orderId: {
    en: "Do you have the Order ID, Booking ID, or Trip Reference number?",
    te: "మీ దగ్గర ఆర్డర్ ఐడీ, బుకింగ్ ఐడీ లేదా ట్రిప్ నంబర్ ఉందా?",
    hi: "क्या आपके पास ऑर्डर आईडी, बुकिंग आईडी या ट्रिप नंबर है?",
    ta: "உங்களிடம் ஆர்டர் எண், புக்கிங் ஐடி அல்லது ட்ரிப் எண் உள்ளதா?",
    kn: "ನಿಮ್ಮ ಬಳಿ ಆರ್ಡರ್ ಐಡಿ, ಬುಕಿಂಗ್ ಐಡಿ ಅಥವಾ ಟ್ರಿಪ್ ನಂಬರ್ ಇದೆಯೇ?",
    bn: "আপনার কাছে কি অর্ডার আইডি, বুকিং আইডি বা ট্রিপ নম্বর আছে?",
    mr: "तुमच्याकडे ऑर्डर आयडी, बुकिंग आयडी किंवा ट्रिप क्रमांक आहे का?"
  },
  amount: {
    en: "What amount was deducted or is in dispute? (e.g., ₹350)",
    te: "ఎంత మొత్తం కట్ చేశారు లేదా వివాదంలో ఉంది? (ఉదాహరణకు: ₹350)",
    hi: "कितनी राशि काटी गई या विवाद में है? (जैसे: ₹350)",
    ta: "எவ்வளவு தொகை பிடித்தம் செய்யப்பட்டது அல்லது முடக்கப்பட்டது? (உதாரணம்: ₹350)",
    kn: "ಎಷ್ಟು ಮೊತ್ತವನ್ನು ಕಡಿತಗೊಳಿಸಲಾಗಿದೆ? (ಉದಾಹರಣೆಗೆ: ₹350)",
    bn: "কত টাকা কাটা হয়েছে বা আটকে রাখা হয়েছে? (যেমন: ₹350)",
    mr: "किती रक्कम कपात केली गेली किंवा थकीत आहे? (उदा: ₹350)"
  },
  reason: {
    en: "Why do you believe this deduction or penalty was unfair? What proof or facts support your side?",
    te: "ఈ తగ్గింపు లేదా జరిమానా అన్యాయమని మీరు ఎందుకు భావిస్తున్నారు? మీ వైపు ఉన్న సాక్ష్యం లేదా కారణం ఏమిటి?",
    hi: "आपको क्यों लगता है कि यह कटौती अनुचित है? आपके पक्ष में क्या तर्क या तथ्य हैं?",
    ta: "இந்த பிடித்தம் நியாயமற்றது என்று நீங்கள் ஏன் கருதுகிறீர்கள்? உங்கள் தரப்பு காரணம் என்ன?",
    kn: "ಈ ಕಡಿತವು ಅನ್ಯಾಯವೆಂದು ನೀವು ಏಕೆ ಭಾವಿಸುತ್ತೀರಿ? ನಿಮ್ಮ ಪರವಾಗಿರುವ ಕಾರಣವೇನು?",
    bn: "আপনার কেন মনে হয় এই টাকা কাটা অন্যায়? আপনার পক্ষে কী যুক্তি আছে?",
    mr: "ही कपात अन्यायकारक आहे असे तुम्हाला का वाटते? तुमच्या बाजूने काय पुरावा किंवा कारण आहे?"
  },
  evidence: {
    en: "Do you have any screenshots, photo of receipt, chat history, or proof to attach?",
    te: "మీ వద్ద స్క్రీన్‌షాట్, బిల్లు ఫోటో, సపోర్ట్ చాట్ లేదా ఏదైనా రుజువు ఉందా?",
    hi: "क्या आपके पास कोई स्क्रीनशॉट, चैट का सबूत या रसीद की फोटो है?",
    ta: "உங்களிடம் ஸ்கிரீன்ஷாட், ஆதரவு சாட் படம் அல்லது ரசீது ஆதாரம் உள்ளதா?",
    kn: "ನಿಮ್ಮ ಬಳಿ ಸ್ಕ್ರೀನ್‌ಶಾಟ್, ಚಾಟ್ ದಾಖಲೆ ಅಥವಾ ರಸೀದಿಯ ಪುರಾವೆ ಇದೆಯೇ?",
    bn: "আপনার কাছে কি কোনো স্ক্রিনশট, চ্যাট প্রুফ বা রসিদের ছবি আছে?",
    mr: "तुमच्याकडे कोणताही स्क्रीनशॉट, चॅटचा पुरावा किंवा पावतीचा फोटो आहे का?"
  },
  review: {
    en: "Reviewing your grievance summary. Ready to generate formal bilingual complaint.",
    te: "మీ ఫిర్యాదు వివరాలను సమీక్షిస్తున్నాము. అధికారిక పత్రం సిద్ధం చేయడానికి సిద్ధం.",
    hi: "हम आपकी शिकायत की समीक्षा कर रहे हैं। औपचारिक पत्र तैयार किया जा रहा है।",
    ta: "உங்கள் புகார் விவரங்கள் சரிபார்க்கப்படுகின்றன. அதிகாரப்பூர்வ மனு தயாராகிறது.",
    kn: "ನಿಮ್ಮ ದೂರಿನ ವಿವರಗಳನ್ನು ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ. ಅಧಿಕೃತ ಪತ್ರ ಸಿದ್ಧವಾಗಿದೆ.",
    bn: "আপনার অভিযোগের বিবরণ পর্যালোচনা করা হচ্ছে। আনুষ্ঠানিক পত্র প্রস্তুত।",
    mr: "तुमच्या तक्रारीचा आढावा घेत आहोत. अधिकृत तक्रार अर्ज तयार करण्यास सज्ज."
  },
  done: {
    en: "Your grievance document is generated and saved. You can copy, download, or edit it below.",
    te: "మీ అధికారిక ఫిర్యాదు పత్రం సిద్ధమైంది. కింద కాపీ చేయవచ్చు లేదా డౌన్‌లోడ్ చేసుకోవచ్చు.",
    hi: "आपकी औपचारिक शिकायत तैयार हो गई है। आप इसे नीचे कॉपी या डाउनलोड कर सकते हैं।",
    ta: "உங்கள் புகார் மனு தயாராகிவிட்டது. கீழே உள்ள விருப்பங்கள் மூலம் பதிவிறக்கம் செய்யலாம்.",
    kn: "ನಿಮ್ಮ ದೂರು ಪತ್ರ ಸಿದ್ಧವಾಗಿದೆ. ಕೆಳಗೆ ಕಾಪಿ ಅಥವಾ ಡೌನ್‌ಲೋಡ್ ಮಾಡಿಕೊಳ್ಳಬಹುದು.",
    bn: "আপনার অভিযোগ পত্র তৈরি হয়ে গেছে। নিচে কপি বা ডাউনলোড করতে পারেন।",
    mr: "तुमचा तक्रार अर्ज तयार झाला आहे. तुम्ही खाली कॉपी किंवा डाउनलोड करू शकता."
  }
};

export class AIEngine {
  /**
   * Deterministically extracts key entities from natural speech or text.
   */
  public static extractEntities(input: string): ExtractedEntities {
    const text = input.trim();
    const lower = text.toLowerCase();
    const result: ExtractedEntities = {};

    // 1. Detect Platform
    for (const plat of PLATFORMS_LIST) {
      const pLower = plat.toLowerCase();
      if (lower.includes(pLower)) {
        result.platform = plat;
        break;
      }
    }
    if (!result.platform) {
      if (lower.includes('స్విగ్గీ') || lower.includes('स्वीगी') || lower.includes('ஸ்விக்கி')) {
        result.platform = 'Swiggy';
      } else if (lower.includes('జొమాటో') || lower.includes('जोमैटो') || lower.includes('ஸொமாட்டோ')) {
        result.platform = 'Zomato';
      } else if (lower.includes('ఉబెర్') || lower.includes('उबर') || lower.includes('ஊபர்')) {
        result.platform = 'Uber';
      } else if (lower.includes('ఓలా') || lower.includes('ओला') || lower.includes('ஓலா')) {
        result.platform = 'Ola';
      } else if (lower.includes('రాపిడో') || lower.includes('रैपिडो')) {
        result.platform = 'Rapido';
      } else if (lower.includes('అర్బన్ కంపెనీ') || lower.includes('अर्बन कंपनी')) {
        result.platform = 'Urban Company';
      }
    }

    // 2. Detect Amount (e.g. ₹350, Rs 350, 350 rupees, 350/-)
    const amountRegex = /(?:₹|rs\.?|inr|రూ\.?|रुपये|ರೂ|ரூ)?\s*([0-9]{2,6})(?:\s*(?:rupees|rs|రూపాయలు|रुपये|ரூபாய்|\/-))?/i;
    const amountMatch = text.match(amountRegex);
    if (amountMatch && amountMatch[1]) {
      const num = parseInt(amountMatch[1], 10);
      if (num >= 20 && num <= 50000) {
        result.amount = `₹${num}`;
      }
    }

    // 5. Detect Date (evaluate before Order ID so YYYY-MM-DD dates are not misread as order IDs)
    if (lower.includes('today') || lower.includes('ఈరోజు') || lower.includes('आज') || lower.includes('இன்று')) {
      const d = new Date();
      result.date = d.toISOString().split('T')[0];
    } else if (lower.includes('yesterday') || lower.includes('నిన్న') || lower.includes('कल') || lower.includes('நேற்று')) {
      const d = new Date();
      d.setDate(d.getDate() - 1);
      result.date = d.toISOString().split('T')[0];
    } else {
      // Check for YYYY-MM-DD or DD/MM/YYYY
      const dateRegex = /\b(\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4})\b/;
      const dm = text.match(dateRegex);
      if (dm) {
        result.date = dm[1];
      }
    }

    // 3. Detect Order ID (e.g. DEMO-ORDER-1042, #1042, ORD-1234, UB-8921)
    const textWithoutDate = result.date ? text.replace(result.date, ' ') : text;
    const orderIdRegex = /(?:order|trip|booking|ఆర్డర్|ऑर्डर|ட்ரிப்)?\s*#?([A-Za-z]{2,6}-[A-Za-z0-9-]+|\b[0-9]{5,10}\b)/i;
    const orderMatch = textWithoutDate.match(orderIdRegex);
    if (orderMatch && orderMatch[1]) {
      result.orderId = orderMatch[1].trim();
    }

    // 4. Detect Category
    if (lower.includes('deduct') || lower.includes('కట్') || lower.includes('काट') || lower.includes('reduced') || lower.includes('తగ్గిం')) {
      result.category = 'Payment Deduction';
    } else if (lower.includes('cancel') || lower.includes('క్యాన్సిల్') || lower.includes('रद्द')) {
      result.category = 'Cancellation Penalty';
    } else if (lower.includes('delay') || lower.includes('late') || lower.includes('రాలేదు') || lower.includes('बाकी')) {
      result.category = 'Delayed Payout';
    } else if (lower.includes('dispute') || lower.includes('customer') || lower.includes('కస్టమర్') || lower.includes('ग्राहक')) {
      result.category = 'Order Dispute';
    } else if (lower.includes('block') || lower.includes('suspend') || lower.includes('బ్లాక్')) {
      result.category = 'Account Block / Suspension';
    } else {
      result.category = 'Payment Deduction';
    }

    return result;
  }

  /**
   * Determine the next logical step in the complaint conversation based on what is already known.
   */
  public static determineNextStep(
    currentStep: ComplaintStep,
    draft: Partial<ComplaintRecord>
  ): ComplaintStep {
    if (currentStep === 'problem') {
      if (!draft.platform) return 'platform';
      if (!draft.disputedAmount) return 'amount';
      if (!draft.incidentDate) return 'date';
      if (!draft.orderId) return 'orderId';
      if (!draft.workerArgument) return 'reason';
      return 'evidence';
    }
    if (currentStep === 'platform') {
      if (!draft.disputedAmount) return 'amount';
      if (!draft.incidentDate) return 'date';
      if (!draft.orderId) return 'orderId';
      return 'reason';
    }
    if (currentStep === 'amount') {
      if (!draft.incidentDate) return 'date';
      if (!draft.orderId) return 'orderId';
      return 'reason';
    }
    if (currentStep === 'date') {
      if (!draft.orderId) return 'orderId';
      return 'reason';
    }
    if (currentStep === 'orderId') {
      return 'reason';
    }
    if (currentStep === 'reason') {
      return 'evidence';
    }
    if (currentStep === 'evidence') {
      return 'review';
    }
    if (currentStep === 'review') {
      return 'done';
    }
    return 'done';
  }

  /**
   * Builds the assistant's reply acknowledging newly provided facts, and asking the next question.
   */
  public static buildAssistantResponse(
    step: ComplaintStep,
    lang: SupportedLanguage,
    acknowledgedFacts: string[] = []
  ): { text: string; quickReplies?: string[] } {
    const question = STEP_QUESTIONS[step][lang] || STEP_QUESTIONS[step].en;
    let prefix = '';

    if (acknowledgedFacts.length > 0) {
      if (lang === 'te') {
        prefix = `సరే, నేను నమోదు చేసుకున్నాను: ${acknowledgedFacts.join(', ')}.\n\n`;
      } else if (lang === 'hi') {
        prefix = `ठीक है, मैंने दर्ज कर लिया है: ${acknowledgedFacts.join(', ')}.\n\n`;
      } else if (lang === 'ta') {
        prefix = `சரி, நான் குறித்துக்கொண்டேன்: ${acknowledgedFacts.join(', ')}.\n\n`;
      } else if (lang === 'kn') {
        prefix = `ಸರಿ, ನಾನು ದಾಖಲಿಸಿದ್ದೇನೆ: ${acknowledgedFacts.join(', ')}.\n\n`;
      } else if (lang === 'bn') {
        prefix = `ঠিক আছে, আমি নথিভুক্ত করেছি: ${acknowledgedFacts.join(', ')}.\n\n`;
      } else if (lang === 'mr') {
        prefix = `ठीक आहे, मी नोंद घेतली आहे: ${acknowledgedFacts.join(', ')}.\n\n`;
      } else {
        prefix = `Got it, I recorded: ${acknowledgedFacts.join(', ')}.\n\n`;
      }
    }

    const fullText = prefix + question;

    // Quick replies for specific steps
    let quickReplies: string[] | undefined;
    if (step === 'platform') {
      quickReplies = ['Swiggy', 'Zomato', 'Uber', 'Ola', 'Rapido', 'Urban Company', 'Other'];
    } else if (step === 'date') {
      if (lang === 'te') {
        quickReplies = ['ఈరోజు (Today)', 'నిన్న (Yesterday)', '2 రోజుల క్రితం (2 days ago)'];
      } else if (lang === 'hi') {
        quickReplies = ['आज (Today)', 'कल (Yesterday)', '2 दिन पहले (2 days ago)'];
      } else {
        quickReplies = ['Today', 'Yesterday', '2 days ago'];
      }
    } else if (step === 'orderId') {
      if (lang === 'te') {
        quickReplies = ['ఆర్డర్ ఐడీ లేదు (No Order ID)', 'DEMO-ORDER-1042', 'రసీదులో ఉంది'];
      } else if (lang === 'hi') {
        quickReplies = ['ऑर्डर आईडी नहीं है (No Order ID)', 'DEMO-ORDER-1042'];
      } else {
        quickReplies = ['No Order ID available', 'DEMO-ORDER-1042'];
      }
    } else if (step === 'evidence') {
      if (lang === 'te') {
        quickReplies = ['సాక్ష్యం జతచేస్తాను (Upload Evidence)', 'సాక్ష్యం ఏమీ లేదు, కొనసాగించండి (No Attachments)'];
      } else {
        quickReplies = ['Upload Screenshot', 'No Attachments, proceed'];
      }
    }

    return { text: fullText, quickReplies };
  }

  /**
   * Generates formal English escalation letter and Worker's native language grievance statement.
   */
  public static generateDualComplaint(
    draft: Partial<ComplaintRecord>,
    worker: DemoWorker,
    lang: SupportedLanguage
  ): { english: string; native: string; caseId: string } {
    const caseNum = Math.floor(100 + Math.random() * 900);
    const caseId = draft.id || `GS-2026-${caseNum}`;
    const today = new Date().toISOString().split('T')[0];
    const platform = draft.platform || 'Gig Platform';
    const amount = draft.disputedAmount || 'Unspecified Amount';
    const orderId = draft.orderId || 'Not Provided';
    const date = draft.incidentDate || today;
    const category = draft.category || 'Payment Deduction';
    const description = draft.incidentDescription || 'Dispute regarding earnings and order handling.';
    const argument =
      draft.workerArgument ||
      'I completed my obligations in accordance with platform policies. The deduction was made unilaterally without adequate investigation.';

    // 1. Formal English Complaint Letter
    const english = `To: Grievance Redressal Officer / Nodal Partner Support
Company: ${platform}
Date of Notice: ${today}
Case Reference Number: ${caseId}

SUBJECT: Formal Grievance & Dispute Escalation regarding ${category} [Amount: ${amount}]

Dear Grievance Officer,

I am submitting this formal grievance regarding an unfair monetary and service penalty imposed on my partner account:

1. WORKER & CASE PARTICULARS:
- Worker Name: ${worker.name}
- Partner ID: ${worker.workerId || 'Registered on mobile file'}
- Associated Platform: ${platform}
- Incident Date: ${date}
- Order / Trip Reference: ${orderId}
- Disputed Deduction / Penalty: ${amount}
- Grievance Classification: ${category}

2. CHRONOLOGY OF THE INCIDENT:
${description}

3. GROUNDS FOR DISPUTE & WORKER STATEMENT:
${argument}
The penalty was debited without providing me an opportunity to explain the facts or submit evidence, which violates fair platform worker practices and fundamental natural justice.

4. RELIEF & REMEDY SOUGHT:
a) Immediate refund/reimbursement of the disputed sum of ${amount} into my linked bank account / partner payout wallet.
b) Immediate removal of any adverse delivery flag, cancellation demerit, or rating penalty from my partner account profile.
c) Written resolution confirmation referencing Case ID ${caseId}.

Supporting documents and screenshots have been preserved and attached for reference.

Respectfully submitted,
${worker.name}
${worker.role}, ${platform}
Prepared via GigSuno Worker Grievance Support`;

    // 2. Native Language Grievance Statement
    let native = '';

    if (lang === 'te') {
      native = `విషయం: ${platform} లో ${amount} అన్యాయంగా కట్ చేసినందుకు అధికారిక ఫిర్యాదు
కేస్ రిఫరెన్స్ ఐడీ: ${caseId}
తేదీ: ${today}

గౌరవనీయులైన గ్రీవెన్స్ ఆఫీసర్ గారికి,

నా పేరు ${worker.name} (${worker.role}, వర్కర్ ఐడీ: ${worker.workerId}).

నేను ${platform} లో నిజాయితీగా సేవలు అందిస్తున్నాను. తేదీ ${date} న ఆర్డర్/ట్రిప్ #${orderId} విషయంలో నాకు జరిగిన అన్యాయాన్ని తమ దృష్టికి తెస్తున్నాను.

సమస్య వివరాలు:
${description}

నా వాదన & కారణం:
${argument}
కంపెనీ నా మాట వినకుండా, ఎటువంటి విచారణ లేకుండా నా కష్టార్జితం నుండి ${amount} కట్ చేయడం చాలా అన్యాయం.

నా విన్నపం:
1. అన్యాయంగా కట్ చేసిన ${amount} మొత్తాన్ని వెంటనే నా బ్యాంకు ఖాతాలో జమ చేయాలి.
2. నా రేటింగ్ మరియు అకౌంట్ పై ఉన్న పెనాల్టీ మార్కును తొలగించాలి.

భవదీయుడు,
${worker.name} (${platform} పార్టనర్)`;
    } else if (lang === 'hi') {
      native = `विषय: ${platform} द्वारा ${amount} की अनुचित कटौती के संबंध में औपचारिक शिकायत
केस संदर्भ संख्या: ${caseId}
दिनांक: ${today}

सेवा में,
शिकायत निवारण अधिकारी (Grievance Officer), ${platform}

महोदय/महोदया,
मेरा नाम ${worker.name} है (पार्टनर आईडी: ${worker.workerId})।

मैं ${platform} पर काम करता हूँ। दिनांक ${date} को ऑर्डर/ट्रिप #${orderId} के संबंध में मेरे साथ अनुचित व्यवहार हुआ:

घटना का विवरण:
${description}

मेरा पक्ष एवं तर्क:
${argument}
बिना किसी स्पष्टीकरण के मेरी मेहनत की कमाई में से ${amount} काटना पूर्णतः गलत है।

मेरी मांग:
1. काटी गई राशि ${amount} तुरंत मेरे बैंक खाते में वापस भेजी जाए।
2. मेरी रेटिंग और परफॉर्मेंस स्कोर से यह पेनल्टी हटाई जाए।

भवदीय,
${worker.name} (${platform} पार्टनर)`;
    } else if (lang === 'ta') {
      native = `பொருள்: ${platform} நிறுவனத்தால் பிடித்தம் செய்யப்பட்ட ${amount} தொகையை திரும்பப் பெற முறையான புகார்
வழக்கு குறிப்பு எண்: ${caseId}
தேதி: ${today}

மதிப்பிற்குரிய குறைதீர்க்கும் அதிகாரி அவர்களுக்கு,

என் பெயர் ${worker.name} (தொழிலாளர் அடையாள எண்: ${worker.workerId}). நான் ${platform} தளத்தில் சேவை செய்கிறேன்.

சம்பவ விவரம் (தேதி: ${date}, ஆர்டர் எண்: #${orderId}):
${description}

என் நியாயமான வாதம்:
${argument}

எனது கோரிக்கை:
1. நியாயமற்ற முறையில் பிடித்தம் செய்யப்பட்ட ${amount} தொகையை உடனடியாக வழங்க வேண்டும்.
2. எனது கணக்கின் மதிப்பீட்டில் (Rating) விதிக்கப்பட்ட அபராதத்தை நீக்க வேண்டும்.

இப்படிக்கு,
${worker.name} (${platform} தொழிலாளர்)`;
    } else if (lang === 'kn') {
      native = `ವಿಷಯ: ${platform} ನಲ್ಲಿ ಅನ್ಯಾಯವಾಗಿ ಕಡಿತಗೊಳಿಸಲಾದ ${amount} ಮರುಪಾವತಿಗೆ ಅಧಿಕೃತ ದೂರು
ಕೇಸ್ ಸಂಖ್ಯೆ: ${caseId}
ದಿನಾಂಕ: ${today}

ಗೌರವಾನ್ವಿತ ಗ್ರೀವೆನ್ಸ್ ಅಧಿಕಾರಿಯವರಿಗೆ,

ನನ್ನ ಹೆಸರು ${worker.name} (ವರ್ಕರ್ ಐಡಿ: ${worker.workerId}). ನಾನು ${platform} ನಲ್ಲಿ ಪ್ರಾಮಾಣಿಕವಾಗಿ ಸೇವೆ ಸಲ್ಲಿಸುತ್ತಿದ್ದೇನೆ.

ದಿನಾಂಕ ${date} ರಂದು ಆರ್ಡರ್ #${orderId} ಗೆ ಸಂಬಂಧಿಸಿದಂತೆ ನನಗೆ ಆದ ತೊಂದರೆ:
${description}

ನನ್ನ ವಾದ:
${argument}

ನನ್ನ ವಿನಂತಿ:
1. ಅನ್ಯಾಯವಾಗಿ ಕಡಿತಗೊಳಿಸಲಾದ ${amount} ಹಣವನ್ನು ತಕ್ಷಣ ಮರುಪಾವತಿಸಬೇಕು.
2. ನನ್ನ ರೇಟಿಂಗ್ ಮೇಲಿನ ಪೆನಾಲ್ಟಿಯನ್ನು ರದ್ದುಗೊಳಿಸಬೇಕು.

ಧನ್ಯವಾದಗಳು,
${worker.name} (${platform} ಪಾಲುದಾರ)`;
    } else if (lang === 'bn') {
      native = `বিষয়: ${platform} দ্বারা অন্যায়ভাবে কেটে নেওয়া ${amount} টাকা ফেরতের আনুষ্ঠানিক অভিযোগ
কেস রেফারেন্স আইডি: ${caseId}
তারিখ: ${today}

শ্রদ্ধেয় অভিযোগ নিষ্পত্তি কর্মকর্তা মহাশয়,

আমার নাম ${worker.name} (আইডি: ${worker.workerId})। আমি ${platform}-এ কাজ করি।

ঘটনার বিবরণ (তারিখ: ${date}, অর্ডার: #${orderId}):
${description}

আমার বক্তব্য:
${argument}

আমার আবেদন:
১. অন্যায়ভাবে কাটা ${amount} অবিলম্বে আমার অ্যাকাউন্টে ফেরত দেওয়া হোক।
২. আমার রেটিংয়ে থাকা পেনাল্টি মুছে দেওয়া হোক।

ধন্যবাদান্তে,
${worker.name} (${platform} পার্টনার)`;
    } else if (lang === 'mr') {
      native = `विषय: ${platform} कडून अन्यायाने कपात केलेली ${amount} रक्कम परत मिळण्याबाबत औपचारिक तक्रार
केस संदर्भ क्रमांक: ${caseId}
दिनांक: ${today}

प्रति,
तक्रार निवारण अधिकारी, ${platform}

मी ${worker.name} (पार्टनर आयडी: ${worker.workerId}), ${platform} वर काम करतो.

दिनांक ${date} रोजी ऑर्डर क्र. #${orderId} बाबत घडलेला प्रकार:
${description}

माझी बाजू व कारण:
${argument}

माझी मागणी:
१. कपात करण्यात आलेली ${amount} रक्कम त्वरित खात्यात जमा करावी.
२. प्रोफाइलवरील पेनल्टी आणि नकारात्मक शेरा हटवावा.

आपला नम्र,
${worker.name} (${platform} पार्टनर)`;
    } else {
      native = english;
    }

    return { english, native, caseId };
  }
}
