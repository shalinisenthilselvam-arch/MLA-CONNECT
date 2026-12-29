// ============================================================================
// MLA CONNECT — Content Module (Firebase Firestore)
// Manages bilingual Government Schemes, Announcements, Development Works,
// and Citizen Messages. Uses clearly labelled SAMPLE records when Firebase
// is not yet configured. Schemes NEVER invent eligibility, amounts, or dates.
// ============================================================================

import {
  doc,
  getDocs,
  setDoc,
  addDoc,
  deleteDoc,
  collection,
  serverTimestamp
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
import { db, isFirebaseConfigured } from './firebase-config.js';
import { getAuthState } from './auth.js';

const DEMO_KEYS = {
  schemes: 'mla_connect_demo_schemes',
  announcements: 'mla_connect_demo_announcements',
  works: 'mla_connect_demo_works',
  messages: 'mla_connect_demo_messages'
};

export const ANNOUNCEMENT_TYPES = [
  'Emergency Alerts',
  'MLA News',
  'Public Meetings',
  'Important News',
  'Constituency Updates'
];

export const WORK_CATEGORIES = [
  'Roads',
  'Drinking Water',
  'Street Lights',
  'Schools',
  'Hospitals'
];

// Politically neutral MLA office placeholder constants — replace before launch
export const MLA_OFFICE_INFO = {
  isPlaceholder: true,
  phone: '+910000000000',
  phoneDisplay: '+91-00000-00000',
  email: 'office@example.gov.in'
};

function toIso(val) {
  if (!val) return new Date().toISOString();
  if (typeof val === 'string') return val;
  if (typeof val.toDate === 'function') return val.toDate().toISOString();
  return new Date(val).toISOString();
}

// ---------- Neutral SAMPLE Seed Data ----------
const SEED_SCHEMES = [
  {
    id: 'tn-magalir-urimai',
    level: 'Tamil Nadu',
    name_en: 'Kalaignar Magalir Urimai Thittam',
    name_ta: 'கலைஞர் மகளிர் உரிமைத் திட்டம்',
    summary_en: 'To be verified on official Tamil Nadu portal.',
    summary_ta: 'அதிகாரப்பூர்வ தமிழ்நாடு இணையதளத்தில் சரிபார்க்கப்பட வேண்டும்.',
    eligibility_en: 'To be verified',
    eligibility_ta: 'சரிபார்க்கப்பட வேண்டும்',
    documents_en: 'To be verified',
    documents_ta: 'சரிபார்க்கப்பட வேண்டும்',
    steps_en: 'To be verified',
    steps_ta: 'சரிபார்க்கப்பட வேண்டும்',
    official_url: 'https://kmut.tn.gov.in/',
    verified_on: 'To be verified'
  },
  {
    id: 'tn-pudhumai-penn',
    level: 'Tamil Nadu',
    name_en: 'Pudhumai Penn Scheme',
    name_ta: 'புதுமைப் பெண் திட்டம்',
    summary_en: 'To be verified on official Tamil Nadu portal.',
    summary_ta: 'அதிகாரப்பூர்வ தமிழ்நாடு இணையதளத்தில் சரிபார்க்கப்பட வேண்டும்.',
    eligibility_en: 'To be verified',
    eligibility_ta: 'சரிபார்க்கப்பட வேண்டும்',
    documents_en: 'To be verified',
    documents_ta: 'சரிபார்க்கப்பட வேண்டும்',
    steps_en: 'To be verified',
    steps_ta: 'சரிபார்க்கப்பட வேண்டும்',
    official_url: 'https://www.pudhumaipenn.tn.gov.in/',
    verified_on: 'To be verified'
  },
  {
    id: 'tn-cmchis',
    level: 'Tamil Nadu',
    name_en: 'Chief Minister’s Comprehensive Health Insurance Scheme',
    name_ta: 'முதலமைச்சரின் விரிவான மருத்துவக் காப்பீட்டுத் திட்டம்',
    summary_en: 'To be verified on official portal.',
    summary_ta: 'அதிகாரப்பூர்வ இணையதளத்தில் சரிபார்க்கப்பட வேண்டும்.',
    eligibility_en: 'To be verified',
    eligibility_ta: 'சரிபார்க்கப்பட வேண்டும்',
    documents_en: 'To be verified',
    documents_ta: 'சரிபார்க்கப்பட வேண்டும்',
    steps_en: 'To be verified',
    steps_ta: 'சரிபார்க்கப்பட வேண்டும்',
    official_url: 'https://www.cmchistn.com/',
    verified_on: 'To be verified'
  },
  {
    id: 'central-pmay',
    level: 'Central',
    name_en: 'Pradhan Mantri Awas Yojana (PMAY)',
    name_ta: 'பிரதம மந்திரி ஆவாஸ் யோஜனா (PMAY)',
    summary_en: 'To be verified on official Government of India portal.',
    summary_ta: 'இந்திய அரசு அதிகாரப்பூர்வ இணையதளத்தில் சரிபார்க்கப்பட வேண்டும்.',
    eligibility_en: 'To be verified',
    eligibility_ta: 'சரிபார்க்கப்பட வேண்டும்',
    documents_en: 'To be verified',
    documents_ta: 'சரிபார்க்கப்பட வேண்டும்',
    steps_en: 'To be verified',
    steps_ta: 'சரிபார்க்கப்பட வேண்டும்',
    official_url: 'https://pmaymis.gov.in/',
    verified_on: 'To be verified'
  },
  {
    id: 'central-pm-kisan',
    level: 'Central',
    name_en: 'PM-KISAN Samman Nidhi',
    name_ta: 'பி.எம். கிசான் சம்மான் நிதி',
    summary_en: 'To be verified on official portal.',
    summary_ta: 'அதிகாரப்பூர்வ இணையதளத்தில் சரிபார்க்கப்பட வேண்டும்.',
    eligibility_en: 'To be verified',
    eligibility_ta: 'சரிபார்க்கப்பட வேண்டும்',
    documents_en: 'To be verified',
    documents_ta: 'சரிபார்க்கப்பட வேண்டும்',
    steps_en: 'To be verified',
    steps_ta: 'சரிபார்க்கப்பட வேண்டும்',
    official_url: 'https://pmkisan.gov.in/',
    verified_on: 'To be verified'
  },
  {
    id: 'central-ab-pmjay',
    level: 'Central',
    name_en: 'Ayushman Bharat (PM-JAY)',
    name_ta: 'ஆயுஷ்மான் பாரத் (PM-JAY)',
    summary_en: 'To be verified on official portal.',
    summary_ta: 'அதிகாரப்பூர்வ இணையதளத்தில் சரிபார்க்கப்பட வேண்டும்.',
    eligibility_en: 'To be verified',
    eligibility_ta: 'சரிபார்க்கப்பட வேண்டும்',
    documents_en: 'To be verified',
    documents_ta: 'சரிபார்க்கப்பட வேண்டும்',
    steps_en: 'To be verified',
    steps_ta: 'சரிபார்க்கப்பட வேண்டும்',
    official_url: 'https://pmjay.gov.in/',
    verified_on: 'To be verified'
  }
];

const SEED_ANNOUNCEMENTS = [
  {
    id: 'sample-emg-1',
    type: 'Emergency Alerts',
    title_en: 'Heavy Rain Advisory (SAMPLE)',
    title_ta: 'கனமழை எச்சரிக்கை (மாதிரி)',
    body_en: 'SAMPLE: Verified relief centre locations and helpline numbers will be posted here by the MLA office.',
    body_ta: 'மாதிரி: சரிபார்க்கப்பட்ட நிவாரண மைய விவரங்கள் மற்றும் உதவி எண்கள் இங்கே வெளியிடப்படும்.',
    is_sample: true,
    published_at: new Date().toISOString()
  },
  {
    id: 'sample-meet-1',
    type: 'Public Meetings',
    title_en: 'Public Grievance Camp Schedule (SAMPLE)',
    title_ta: 'பொது மக்கள் குறைதீர் முகாம் (மாதிரி)',
    body_en: 'SAMPLE: Monthly constituency grievance camp date, time, and venue will appear once confirmed.',
    body_ta: 'மாதிரி: மாதாந்திர குறைதீர் முகாம் தேதி மற்றும் இடம் உறுதி செய்யப்பட்டவுடன் இங்கே இடம்பெறும்.',
    is_sample: true,
    published_at: new Date(Date.now() - 86400000).toISOString()
  },
  {
    id: 'sample-news-1',
    type: 'Constituency Updates',
    title_en: 'Drinking Water Maintenance Notice (SAMPLE)',
    title_ta: 'குடிநீர் குழாய் பராமரிப்பு அறிவிப்பு (மாதிரி)',
    body_en: 'SAMPLE: Ward-wise maintenance timings supplied by the local body will be published here.',
    body_ta: 'மாதிரி: உள்ளாட்சி நிர்வாகம் வழங்கும் வார்டு வாரியான பராமரிப்பு நேரங்கள் இங்கே வெளியிடப்படும்.',
    is_sample: true,
    published_at: new Date(Date.now() - 2 * 86400000).toISOString()
  }
];

const SEED_WORKS = [
  {
    id: 'sample-work-road',
    category: 'Roads',
    title_en: 'Main Road Resurfacing (SAMPLE)',
    title_ta: 'முக்கிய சாலை மேம்பாடு (மாதிரி)',
    village_en: 'Sample Village · Ward 12',
    village_ta: 'மாதிரி கிராமம் · வார்டு 12',
    progress: 100,
    status: 'Completed',
    before_photo: null,
    after_photo: null,
    is_sample: true,
    updated_at: new Date(Date.now() - 3 * 86400000).toISOString()
  },
  {
    id: 'sample-work-water',
    category: 'Drinking Water',
    title_en: 'Overhead Drinking Water Tank (SAMPLE)',
    title_ta: 'மேல்நிலை குடிநீர் தொட்டி (மாதிரி)',
    village_en: 'Sample Village · Ward 4',
    village_ta: 'மாதிரி கிராமம் · வார்டு 4',
    progress: 65,
    status: 'In Progress',
    before_photo: null,
    after_photo: null,
    is_sample: true,
    updated_at: new Date(Date.now() - 2 * 86400000).toISOString()
  },
  {
    id: 'sample-work-school',
    category: 'Schools',
    title_en: 'Govt School Classroom Upgrade (SAMPLE)',
    title_ta: 'அரசுப் பள்ளி வகுப்பறை மேம்பாடு (மாதிரி)',
    village_en: 'Sample Village · Ward 9',
    village_ta: 'மாதிரி கிராமம் · வார்டு 9',
    progress: 25,
    status: 'Started',
    before_photo: null,
    after_photo: null,
    is_sample: true,
    updated_at: new Date(Date.now() - 5 * 86400000).toISOString()
  }
];

// ---------- Local Demo Store Helpers ----------
function readDemoList(key, seed) {
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Ignore storage errors
  }
  try {
    localStorage.setItem(key, JSON.stringify(seed));
  } catch {
    // Ignore storage errors
  }
  return [...seed];
}

function writeDemoList(key, list) {
  try {
    localStorage.setItem(key, JSON.stringify(list));
  } catch {
    // Ignore storage errors
  }
}

function useDemoContent() {
  return !isFirebaseConfigured() || getAuthState().mode === 'demo';
}

// ---------- Sorting Helper: Emergency Alerts Always First ----------
export function sortAnnouncements(items) {
  return [...items].sort((a, b) => {
    const aEmg = a.type === 'Emergency Alerts' ? 0 : 1;
    const bEmg = b.type === 'Emergency Alerts' ? 0 : 1;
    if (aEmg !== bEmg) return aEmg - bEmg;
    return new Date(b.published_at || 0).getTime() - new Date(a.published_at || 0).getTime();
  });
}

// ---------- Schemes ----------
export async function listSchemes() {
  if (useDemoContent()) return readDemoList(DEMO_KEYS.schemes, SEED_SCHEMES);
  const snap = await getDocs(collection(db, 'schemes'));
  if (snap.empty) return readDemoList(DEMO_KEYS.schemes, SEED_SCHEMES);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function saveScheme(item) {
  const cleanUrl = String(item.official_url || '').trim();
  if (!/^https?:\/\//i.test(cleanUrl)) {
    throw new Error('INVALID_URL');
  }
  const clean = {
    id: item.id || `scheme-${Date.now()}`,
    level: item.level === 'Central' ? 'Central' : 'Tamil Nadu',
    name_en: String(item.name_en || '').trim(),
    name_ta: String(item.name_ta || item.name_en || '').trim(),
    summary_en: String(item.summary_en || 'To be verified').trim(),
    summary_ta: String(item.summary_ta || 'சரிபார்க்கப்பட வேண்டும்').trim(),
    eligibility_en: String(item.eligibility_en || 'To be verified').trim(),
    eligibility_ta: String(item.eligibility_ta || 'சரிபார்க்கப்பட வேண்டும்').trim(),
    documents_en: String(item.documents_en || 'To be verified').trim(),
    documents_ta: String(item.documents_ta || 'சரிபார்க்கப்பட வேண்டும்').trim(),
    steps_en: String(item.steps_en || 'To be verified').trim(),
    steps_ta: String(item.steps_ta || 'சரிபார்க்கப்பட வேண்டும்').trim(),
    official_url: cleanUrl,
    verified_on: String(item.verified_on || 'To be verified').trim()
  };

  if (useDemoContent()) {
    const list = readDemoList(DEMO_KEYS.schemes, SEED_SCHEMES);
    const idx = list.findIndex((s) => s.id === clean.id);
    if (idx >= 0) list[idx] = clean;
    else list.unshift(clean);
    writeDemoList(DEMO_KEYS.schemes, list);
    return clean;
  }

  await setDoc(doc(db, 'schemes', clean.id), clean);
  return clean;
}

export async function deleteScheme(id) {
  if (useDemoContent()) {
    writeDemoList(DEMO_KEYS.schemes, readDemoList(DEMO_KEYS.schemes, SEED_SCHEMES).filter((s) => s.id !== id));
    return;
  }
  await deleteDoc(doc(db, 'schemes', id));
}

// ---------- Announcements ----------
export async function listAnnouncements() {
  if (useDemoContent()) {
    return sortAnnouncements(readDemoList(DEMO_KEYS.announcements, SEED_ANNOUNCEMENTS));
  }
  const snap = await getDocs(collection(db, 'announcements'));
  if (snap.empty) return sortAnnouncements(readDemoList(DEMO_KEYS.announcements, SEED_ANNOUNCEMENTS));
  return sortAnnouncements(
    snap.docs.map((d) => {
      const data = d.data();
      return { id: d.id, ...data, published_at: toIso(data.publishedAt || data.published_at) };
    })
  );
}

export async function saveAnnouncement(item) {
  const clean = {
    id: item.id || `ann-${Date.now()}`,
    type: ANNOUNCEMENT_TYPES.includes(item.type) ? item.type : 'Constituency Updates',
    title_en: String(item.title_en || '').trim(),
    title_ta: String(item.title_ta || item.title_en || '').trim(),
    body_en: String(item.body_en || '').trim(),
    body_ta: String(item.body_ta || item.body_en || '').trim(),
    is_sample: Boolean(item.is_sample),
    published_at: item.published_at || new Date().toISOString()
  };

  if (useDemoContent()) {
    const list = readDemoList(DEMO_KEYS.announcements, SEED_ANNOUNCEMENTS);
    const idx = list.findIndex((a) => a.id === clean.id);
    if (idx >= 0) list[idx] = clean;
    else list.unshift(clean);
    writeDemoList(DEMO_KEYS.announcements, list);
    return clean;
  }

  await setDoc(doc(db, 'announcements', clean.id), { ...clean, publishedAt: serverTimestamp() });
  return clean;
}

export async function deleteAnnouncement(id) {
  if (useDemoContent()) {
    writeDemoList(DEMO_KEYS.announcements, readDemoList(DEMO_KEYS.announcements, SEED_ANNOUNCEMENTS).filter((a) => a.id !== id));
    return;
  }
  await deleteDoc(doc(db, 'announcements', id));
}

// ---------- Development Works ----------
export async function listWorks() {
  if (useDemoContent()) return readDemoList(DEMO_KEYS.works, SEED_WORKS);
  const snap = await getDocs(collection(db, 'works'));
  if (snap.empty) return readDemoList(DEMO_KEYS.works, SEED_WORKS);
  return snap.docs.map((d) => {
    const data = d.data();
    return { id: d.id, ...data, updated_at: toIso(data.updatedAt || data.updated_at) };
  });
}

export async function saveWork(item) {
  const progress = Math.max(0, Math.min(100, Number(item.progress) || 0));
  const clean = {
    id: item.id || `work-${Date.now()}`,
    category: WORK_CATEGORIES.includes(item.category) ? item.category : 'Roads',
    title_en: String(item.title_en || '').trim(),
    title_ta: String(item.title_ta || item.title_en || '').trim(),
    village_en: String(item.village_en || '').trim(),
    village_ta: String(item.village_ta || item.village_en || '').trim(),
    progress,
    status: progress >= 100 ? 'Completed' : progress > 25 ? 'In Progress' : 'Started',
    before_photo: item.before_photo || null,
    after_photo: item.after_photo || null,
    is_sample: Boolean(item.is_sample),
    updated_at: new Date().toISOString()
  };

  if (useDemoContent()) {
    const list = readDemoList(DEMO_KEYS.works, SEED_WORKS);
    const idx = list.findIndex((w) => w.id === clean.id);
    if (idx >= 0) list[idx] = clean;
    else list.unshift(clean);
    writeDemoList(DEMO_KEYS.works, list);
    return clean;
  }

  await setDoc(doc(db, 'works', clean.id), { ...clean, updatedAt: serverTimestamp() });
  return clean;
}

export async function deleteWork(id) {
  if (useDemoContent()) {
    writeDemoList(DEMO_KEYS.works, readDemoList(DEMO_KEYS.works, SEED_WORKS).filter((w) => w.id !== id));
    return;
  }
  await deleteDoc(doc(db, 'works', id));
}

// ---------- Direct Citizen Messages ----------
export async function submitMessage({ subject, body }) {
  const cleanSubject = String(subject || '').trim();
  const cleanBody = String(body || '').trim();
  if (!cleanSubject || cleanBody.length < 5) throw new Error('INVALID_MESSAGE');

  const { user, profile, mode } = getAuthState();
  const senderName = profile?.name || 'Citizen';

  if (useDemoContent() || mode === 'demo') {
    const list = readDemoList(DEMO_KEYS.messages, []);
    const msg = {
      id: `msg-${Date.now()}`,
      uid: user?.uid || 'guest-demo',
      sender_name: senderName,
      subject: cleanSubject,
      body: cleanBody,
      created_at: new Date().toISOString()
    };
    list.unshift(msg);
    writeDemoList(DEMO_KEYS.messages, list);
    return msg;
  }

  if (!user) throw new Error('NOT_SIGNED_IN');
  const ref = await addDoc(collection(db, 'messages'), {
    uid: user.uid,
    sender_name: senderName,
    subject: cleanSubject,
    body: cleanBody,
    createdAt: serverTimestamp()
  });
  return { id: ref.id, uid: user.uid, sender_name: senderName, subject: cleanSubject, body: cleanBody, created_at: new Date().toISOString() };
}

export async function listMessages() {
  if (useDemoContent()) return readDemoList(DEMO_KEYS.messages, []);
  const snap = await getDocs(collection(db, 'messages'));
  return snap.docs
    .map((d) => {
      const data = d.data();
      return { id: d.id, ...data, created_at: toIso(data.createdAt || data.created_at) };
    })
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
}
