// ============================================================================
// MLA CONNECT — AI Assistant Module (Phase 6)
// Local, zero-cost bilingual FAQ & keyword matcher.
// Strict safety rules:
// 1. Answers ONLY from verified app FAQs and live app data.
// 2. Never invents scheme eligibility, dates, or amounts.
// 3. Stays strictly politically neutral.
// 4. Optional backend Edge Function flag (never put AI API keys here!).
// ============================================================================

import { getLang, t } from './i18n.js';
import { listSchemes, listAnnouncements } from './content.js';

// Set true ONLY after deploying a server-side Firebase Cloud Function (`askAssistant`)
// that holds your Gemini API key securely as a server secret.
export const ENABLE_REMOTE_AI = false;

const FAQ_RULES = [
  {
    keywords: ['track', 'status', 'id', 'history', 'pending', 'resolved', 'progress', 'புகார்', 'நிலை', 'எண்', 'வரலாறு'],
    answer_en:
      'Open Track Complaint from Home (or Complaints → Track) and enter your unique ID (format MLA-2026-XXXXXX) to view the Pending, In Progress, or Resolved timeline with staff remarks.',
    answer_ta:
      'முகப்பில் உள்ள "புகார் நிலை" (அல்லது புகார்கள் → நிலை) என்பதைத் திறந்து, உங்கள் MLA-2026-XXXXXX எண்ணை உள்ளிட்டு நிலுவையில், நடைபெறுகிறது, தீர்க்கப்பட்டது என்ற விவரங்களைப் பார்க்கலாம்.'
  },
  {
    keywords: ['register', 'file', 'submit', 'new complaint', 'report', 'road', 'water', 'light', 'school', 'hospital', 'sanitation', 'பதிவு', 'சாலை', 'குடிநீர்', 'தெருவிளக்கு', 'பள்ளி', 'மருத்துவமனை', 'தூய்மை'],
    answer_en:
      'Open Register Complaint, enter your name, 10-digit Indian mobile number, village/ward, choose a category (Road, Water, Street Light, School, Hospital, Sanitation, Other), describe the issue, optionally attach a photo, and tap Submit. You will receive a unique MLA-2026-XXXXXX ID.',
    answer_ta:
      '"புகார் பதிவு" என்பதைத் திறந்து பெயர், 10 இலக்க கைபேசி எண், கிராமம்/வார்டு, வகை, விவரம் மற்றும் விருப்பமான புகைப்படத்தைச் சேர்த்து சமர்ப்பிக்கவும். உங்களுக்கு MLA-2026-XXXXXX என்ற தனிப்பட்ட எண் வழங்கப்படும்.'
  },
  {
    keywords: ['photo', 'image', 'size', 'limit', 'upload', 'compress', '500', 'kb', 'புகைப்படம்', 'அளவு', 'படம்'],
    answer_en:
      'Photos attached to complaints are optional and are automatically compressed inside your browser to under 500 KB before uploading.',
    answer_ta:
      'புகார்களுடன் புகைப்படம் இணைப்பது விருப்பத்திற்குரியது. பதிவேற்றுவதற்கு முன் உலாவியிலேயே படம் தானாக 500 KB-க்குள் சுருக்கப்படும்.'
  },
  {
    keywords: ['language', 'tamil', 'english', 'switch', 'toggle', 'மொழி', 'தமிழ்', 'ஆங்கிலம்'],
    answer_en:
      'Tap the Tamil / English button in the top-right corner of any screen (or inside My Profile). The entire app switches instantly and remembers your choice.',
    answer_ta:
      'எந்தத் திரையின் மேல் வலதுபுறத்தில் உள்ள தமிழ் / English பொத்தானை (அல்லது என் சுயவிவரத்தில்) தட்டவும். முழு செயலியும் உடனடியாக மாறி உங்கள் தேர்வைச் சேமிக்கும்.'
  },
  {
    keywords: ['contact', 'mla', 'office', 'call', 'email', 'message', 'address', 'தொடர்பு', 'அலுவலகம்', 'அழைக்க', 'மின்னஞ்சல்', 'செய்தி', 'முகவரி'],
    answer_en:
      'Open Help → Contact MLA to view the office address, tap to call or email, or send a direct message to the MLA office. (Note: placeholder contact details must be replaced with verified office data before public launch.)',
    answer_ta:
      'உதவி → MLA தொடர்பு பக்கத்தைத் திறந்து அலுவலக முகவரி, அழைப்பு, மின்னஞ்சல் அல்லது நேரடிச் செய்தி வசதியைப் பயன்படுத்தலாம். (வெளியிடுவதற்கு முன் சரிபார்க்கப்பட்ட அலுவலக விவரங்கள் நிரப்பப்படும்.)'
  },
  {
    keywords: ['work', 'development', 'progress bar', 'before', 'after', 'வளர்ச்சி', 'பணி', 'முன்னேற்றம்'],
    answer_en:
      'Open Development Works from Home to browse Roads, Drinking Water, Street Lights, Schools, and Hospitals projects with village name, progress bar, status, and last updated date.',
    answer_ta:
      'முகப்பில் உள்ள "வளர்ச்சிப் பணிகள்" என்பதைத் திறந்து சாலை, குடிநீர், தெருவிளக்கு, பள்ளி மற்றும் மருத்துவமனைப் பணிகளின் முன்னேற்றம் மற்றும் நிலையைப் பார்க்கலாம்.'
  }
];

/**
 * Generates a strictly grounded, politically neutral bilingual answer.
 */
export async function askAssistant(questionRaw) {
  const query = String(questionRaw || '').trim().toLowerCase();
  const lang = getLang();

  if (!query) return t('aiFallback');

  // Dynamic check: Government Schemes (never invent eligibility, amounts, or dates)
  if (
    query.includes('scheme') ||
    query.includes('pmay') ||
    query.includes('kisan') ||
    query.includes('magalir') ||
    query.includes('pudhumai') ||
    query.includes('திட்டம்') ||
    query.includes('திட்டங்கள்') ||
    query.includes('தகுதி')
  ) {
    try {
      const schemes = await listSchemes();
      const names = schemes.map((s) => (lang === 'ta' ? s.name_ta : s.name_en)).slice(0, 6);
      if (lang === 'ta') {
        return `செயலியில் தற்போது உள்ள திட்டங்கள் (${schemes.length}): ${names.join(', ')}. தகுதி, தொகை மற்றும் விண்ணப்பத் தேதிகள் "அரசு திட்டங்கள்" பக்கத்தில் உள்ள அதிகாரப்பூர்வ இணையதள இணைப்பில் மட்டுமே சரிபார்க்கப்பட வேண்டும்.`;
      }
      return `Schemes currently listed in the app (${schemes.length}): ${names.join(', ')}. I cannot guess eligibility rules, amounts, or dates — please verify them on the official website link inside the Government Schemes screen.`;
    } catch {
      return t('aiFallback');
    }
  }

  // Dynamic check: Emergency Alerts
  if (
    query.includes('emergency') ||
    query.includes('alert') ||
    query.includes('rain') ||
    query.includes('flood') ||
    query.includes('announcement') ||
    query.includes('அவசர') ||
    query.includes('அறிவிப்பு') ||
    query.includes('மழை')
  ) {
    try {
      const items = await listAnnouncements();
      const emg = items.filter((a) => a.type === 'Emergency Alerts');
      if (emg.length > 0) {
        const latest = emg[0];
        const title = lang === 'ta' ? latest.title_ta : latest.title_en;
        const body = lang === 'ta' ? latest.body_ta : latest.body_en;
        return lang === 'ta'
          ? `அவசர அறிவிப்பு: ${title}. ${body} மேலும் விவரங்களுக்கு "அறிவிப்புகள்" பக்கத்தைப் பார்க்கவும்.`
          : `Latest emergency alert: ${title}. ${body} Open Announcements for full details.`;
      }
    } catch {
      // Fall through to safe fallback
    }
  }

  // Local FAQ keyword match
  for (const rule of FAQ_RULES) {
    if (rule.keywords.some((kw) => query.includes(kw.toLowerCase()))) {
      return lang === 'ta' ? rule.answer_ta : rule.answer_en;
    }
  }

  // Unknown question: honestly say so and point to official resources
  return t('aiFallback');
}
