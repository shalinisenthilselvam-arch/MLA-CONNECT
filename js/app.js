// ============================================================================
// MLA CONNECT — App Entry Point, Router & Screen Renderers (Phases 1–6)
// Vanilla ES modules, no build step. Works with Firebase Auth/Firestore/Rules
// and gracefully uses clearly-labelled Demo Mode until keys are configured.
// ============================================================================

import { getLang, setLang, toggleLang, t } from './i18n.js';
import { isFirebaseConfigured } from './firebase-config.js';
import {
  initAuth,
  getAuthState,
  onAuthChange,
  isSignedIn,
  isDemoMode,
  isAdminUser,
  normalizeMobile,
  isValidIndianMobile,
  isValidOtp,
  formatIndianMobile,
  sendOtp,
  verifyOtp,
  createProfile,
  updateProfile,
  signOut
} from './auth.js';
import {
  COMPLAINT_CATEGORIES,
  COMPLAINT_STATUSES,
  compressPhotoUnder500KB,
  submitComplaint,
  trackComplaintById,
  listMyComplaints
} from './complaints.js';
import {
  ANNOUNCEMENT_TYPES,
  WORK_CATEGORIES,
  MLA_OFFICE_INFO,
  listSchemes,
  listAnnouncements,
  listWorks,
  submitMessage
} from './content.js';
import { askAssistant } from './assistant.js';
import {
  canAccessAdmin,
  enableDemoAdmin,
  listAllComplaints,
  updateComplaintStatus,
  saveAnnouncement,
  deleteAnnouncement,
  saveWork,
  deleteWork,
  saveScheme,
  deleteScheme,
  listMessages
} from './admin.js';

// ---------- Safe HTML Escaping (mandatory for all user-entered text) ----------
export function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function safeExternalUrl(url) {
  const s = String(url || '').trim();
  return /^https?:\/\//i.test(s) ? s : '#';
}

function safeImageUrl(url) {
  const s = String(url || '').trim();
  if (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(s)) return escapeHtml(s);
  if (/^https:\/\//i.test(s)) return escapeHtml(s);
  return '';
}

function formatDate(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleDateString(getLang() === 'ta' ? 'ta-IN' : 'en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  } catch {
    return String(iso);
  }
}

// ---------- Single Outline Inline SVG Icon Set ----------
const ICONS = {
  civic: `<path d="M3 21h18M4 10h16M12 3l8 5H4l8-5zM6 10v8M10 10v8M14 10v8M18 10v8"/>`,
  back: `<path d="M19 12H5M12 19l-7-7 7-7"/>`,
  chevron: `<path d="M9 18l6-6-6-6"/>`,
  home: `<path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6.5h-5V21H4a1 1 0 0 1-1-1v-9.5z"/>`,
  complaints: `<path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2M9 5h6M9 12h6M9 16h4"/>`,
  help: `<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 0 1 4.9.7c0 1.7-2.4 2.3-2.4 3.8M12 17h.01"/>`,
  profile: `<circle cx="12" cy="8" r="4"/><path d="M4 20c0-3.5 3.6-6 8-6s8 2.5 8 6"/>`,
  register: `<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6zM14 2v6h6M12 18v-6M9 15h6"/>`,
  track: `<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.35-4.35M11 8v3l2 2"/>`,
  announcements: `<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 0 1-3.46 0"/>`,
  works: `<path d="M3 20h18M5 20v-6l4-3 4 3v6M13 14l4-3 2 1.5V20M9 6h6"/>`,
  contact: `<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.79 19.79 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>`,
  assistant: `<rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 4v4M9 14h.01M15 14h.01M9.5 17.5h5"/>`,
  alert: `<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0zM12 9v4M12 17h.01"/>`,
  shield: `<path d="M12 2l7 3v6c0 5-3.5 9.5-7 11-3.5-1.5-7-6-7-11V5l7-3z"/><path d="M9 12l2 2 4-4"/>`,
  globe: `<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>`,
  history: `<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>`,
  faq: `<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>`,
  lock: `<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>`,
  logout: `<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>`,
  edit: `<path d="M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>`,
  camera: `<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>`,
  copy: `<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>`,
  check: `<path d="M20 6L9 17l-5-5"/>`,
  send: `<path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z"/>`,
  mail: `<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M22 6l-10 7L2 6"/>`,
  download: `<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>`,
  trash: `<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>`,
  info: `<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/>`,
  arrowRight: `<path d="M5 12h14M12 5l7 7-7 7"/>`
};

export function icon(name, extraClass = '') {
  const path = ICONS[name] || ICONS.info;
  return `<svg class="icon ${extraClass}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
}

// ---------- Translation helpers for categories, statuses, filters ----------
function labelCategory(cat) {
  const map = {
    Road: 'catRoad',
    Water: 'catWater',
    'Street Light': 'catStreetLight',
    School: 'catSchool',
    Hospital: 'catHospital',
    Sanitation: 'catSanitation',
    Other: 'catOther'
  };
  return t(map[cat] || 'catOther');
}

function labelStatus(status) {
  if (status === 'Resolved' || status === 'Completed') return t('statusResolved');
  if (status === 'In Progress') return t('statusProgress');
  return t('statusPending');
}

function statusBadgeClass(status) {
  if (status === 'Resolved' || status === 'Completed') return 'badge--resolved';
  if (status === 'In Progress') return 'badge--progress';
  return 'badge--pending';
}

function labelAnnType(type) {
  const map = {
    All: 'filterAll',
    'Emergency Alerts': 'annEmergency',
    'MLA News': 'annMlaNews',
    'Public Meetings': 'annMeetings',
    'Important News': 'annImportant',
    'Constituency Updates': 'annUpdates'
  };
  return t(map[type] || 'annUpdates');
}

function labelWorkCat(cat) {
  const map = {
    All: 'filterAll',
    Roads: 'workRoads',
    'Drinking Water': 'workWater',
    'Street Lights': 'workLights',
    Schools: 'workSchools',
    Hospitals: 'workHospitals'
  };
  return t(map[cat] || 'workRoads');
}

// ---------- DOM References ----------
const headerEl = document.getElementById('app-header');
const mainEl = document.getElementById('app-main');
const bottomNavEl = document.getElementById('bottom-nav');
const offlineBannerEl = document.getElementById('offline-banner');
const toastEl = document.getElementById('toast');

let toastTimer = null;
let resendTimer = null;
let deferredInstallPrompt = null;

// ---------- Transient UI State ----------
const loginFlow = { step: 'phone', mobile: '', useDemo: false, busy: false, error: '', resendSeconds: 0 };
let isEditingProfile = false;

const complaintFormState = {
  category: 'Road',
  photo: null,
  busy: false,
  error: '',
  successRecord: null
};

const trackState = { query: '', result: undefined, history: [], loading: false };
const schemesState = { tab: 'Tamil Nadu', search: '', selectedId: null, items: [], loaded: false };
const annState = { filter: 'All', items: [], loaded: false };
const worksState = { filter: 'All', items: [], loaded: false };
const adminState = {
  tab: 'complaints',
  statusFilter: 'All',
  complaints: [],
  announcements: [],
  works: [],
  schemes: [],
  messages: [],
  loaded: false
};
const chatState = {
  messages: [],
  typing: false
};

// ---------- Shared UI Helpers ----------
export function showToast(message) {
  if (toastTimer) clearTimeout(toastTimer);
  toastEl.textContent = message;
  toastEl.hidden = false;
  toastTimer = setTimeout(() => {
    toastEl.hidden = true;
  }, 2600);
}

function renderLoadingState(label = t('loading')) {
  return `
    <div class="state-card" role="status" aria-live="polite">
      <div class="spinner" aria-hidden="true"></div>
      <p class="state-card__desc">${escapeHtml(label)}</p>
    </div>
  `;
}

function mapAuthError(err) {
  const code = err?.message || '';
  if (code === 'INVALID_MOBILE') return t('mobileError');
  if (code === 'INVALID_OTP') return t('otpError');
  if (code === 'WRONG_DEMO_OTP') return t('wrongDemoOtpError');
  if (code === 'INVALID_NAME') return t('nameError');
  if (code === 'INVALID_VILLAGE') return t('villageError');
  if (code === 'FIREBASE_NOT_CONFIGURED') return t('firebaseMissingError');
  if (code === 'OTP_EXPIRED') return t('authGenericError');
  if (code === 'INVALID_DESCRIPTION') return t('compDescError');
  if (code === 'INVALID_REMARK') return t('adminRemarkError');
  if (code === 'INVALID_MESSAGE') return t('msgError');
  if (code === 'NOT_SIGNED_IN') return t('msgSignInRequired');
  return err?.message || t('authGenericError');
}

function stopResendCountdown() {
  if (resendTimer) {
    clearInterval(resendTimer);
    resendTimer = null;
  }
}

function startResendCountdown(seconds = 30) {
  stopResendCountdown();
  loginFlow.resendSeconds = seconds;
  resendTimer = setInterval(() => {
    loginFlow.resendSeconds -= 1;
    const btn = document.getElementById('resend-otp-btn');
    if (btn) {
      if (loginFlow.resendSeconds > 0) {
        btn.disabled = true;
        btn.textContent = t('resendCountdown', { s: loginFlow.resendSeconds });
      } else {
        btn.disabled = false;
        btn.textContent = t('resendOtpBtn');
        stopResendCountdown();
      }
    } else {
      stopResendCountdown();
    }
  }, 1000);
}

// ---------- Routes ----------
const ROUTES = {
  '': { nav: 'home', render: renderHome, header: 'brand', showNav: true },
  '/': { nav: 'home', render: renderHome, header: 'brand', showNav: true },
  '/home': { nav: 'home', render: renderHome, header: 'brand', showNav: true },
  '/login': { nav: '', render: renderLogin, header: 'login', showNav: false },
  '/complaints': { nav: 'complaints', render: renderComplaintsHub, header: 'inner', titleKey: 'titleComplaints', backTo: '#/home', showNav: true },
  '/register-complaint': { nav: 'complaints', render: renderRegisterComplaint, header: 'inner', titleKey: 'titleRegister', backTo: '#/complaints', showNav: true },
  '/track-complaint': { nav: 'complaints', render: renderTrackComplaint, header: 'inner', titleKey: 'titleTrack', backTo: '#/complaints', showNav: true },
  '/schemes': { nav: 'home', render: renderSchemes, header: 'inner', titleKey: 'titleSchemes', backTo: '#/home', showNav: true },
  '/announcements': { nav: 'home', render: renderAnnouncements, header: 'inner', titleKey: 'titleAnnouncements', backTo: '#/home', showNav: true },
  '/works': { nav: 'home', render: renderWorks, header: 'inner', titleKey: 'titleWorks', backTo: '#/home', showNav: true },
  '/help': { nav: 'help', render: renderHelpHub, header: 'inner', titleKey: 'titleHelp', backTo: '#/home', showNav: true },
  '/faqs': { nav: 'help', render: renderFaqs, header: 'inner', titleKey: 'titleFaqs', backTo: '#/help', showNav: true },
  '/contact-mla': { nav: 'help', render: renderContactMla, header: 'inner', titleKey: 'titleContact', backTo: '#/help', showNav: true },
  '/assistant': { nav: 'help', render: renderAssistant, header: 'inner', titleKey: 'titleAssistant', backTo: '#/help', showNav: true },
  '/profile': { nav: 'profile', render: renderProfile, header: 'inner', titleKey: 'titleProfile', backTo: '#/home', showNav: true },
  '/admin': { nav: 'profile', render: renderAdmin, header: 'inner', titleKey: 'titleAdmin', backTo: '#/profile', showNav: true }
};

// ---------- Header & Bottom Nav ----------
function renderHeader(route) {
  if (route.header === 'login') {
    const lang = getLang();
    headerEl.className = 'app-header app-header--light';
    headerEl.innerHTML = `
      <span class="portal-chip">${icon('shield', 'icon--sm')} ${escapeHtml(t('citizenPortal'))}</span>
      <div class="lang-segmented" role="group" aria-label="Language">
        <button type="button" data-set-lang="en" aria-pressed="${lang === 'en'}">English</button>
        <button type="button" data-set-lang="ta" aria-pressed="${lang === 'ta'}">தமிழ்</button>
      </div>
    `;
    return;
  }

  headerEl.className = 'app-header';
  const langBtn = `
    <button type="button" class="lang-toggle" data-action="toggle-lang" aria-label="${escapeHtml(t('switchLangAria'))}">
      ${icon('globe', 'icon--sm')}
      <span>${escapeHtml(t('switchLangBtn'))}</span>
    </button>
  `;

  if (route.header === 'brand') {
    headerEl.innerHTML = `
      <div class="header-left">
        <div class="header-logo-box">${icon('civic')}</div>
        <div class="header-titles">
          <p class="header-brand">${escapeHtml(t('appName'))}</p>
          <p class="header-subtitle">${escapeHtml(t('constituencyLabel'))}</p>
        </div>
      </div>
      ${langBtn}
    `;
    return;
  }

  headerEl.innerHTML = `
    <div class="header-left">
      <button type="button" class="icon-btn" data-action="go-back" data-fallback="${escapeHtml(route.backTo || '#/home')}" aria-label="${escapeHtml(t('back'))}">
        ${icon('back')}
      </button>
      <h1 class="header-page-title">${escapeHtml(t(route.titleKey || 'appName'))}</h1>
    </div>
    ${langBtn}
  `;
}

function renderBottomNav(activeKey, visible) {
  if (!visible) {
    bottomNavEl.hidden = true;
    return;
  }
  bottomNavEl.hidden = false;
  const items = [
    { key: 'home', href: '#/home', iconName: 'home', labelKey: 'navHome' },
    { key: 'complaints', href: '#/complaints', iconName: 'complaints', labelKey: 'navComplaints' },
    { key: 'help', href: '#/help', iconName: 'help', labelKey: 'navHelp' },
    { key: 'profile', href: '#/profile', iconName: 'profile', labelKey: 'navProfile' }
  ];
  bottomNavEl.innerHTML = items
    .map((item) => {
      const currentAttr = item.key === activeKey ? 'aria-current="page"' : '';
      return `<a href="${item.href}" class="bottom-nav__item" ${currentAttr}>${icon(item.iconName)}<span>${escapeHtml(t(item.labelKey))}</span></a>`;
    })
    .join('');
}

// ---------- Phase 1 & 2 Screens: Login & Home ----------
function renderLogin() {
  const configured = isFirebaseConfigured();
  const errorBox = loginFlow.error
    ? `<div class="notice-box notice-box--error" style="margin-bottom:12px;" role="alert">${icon('alert', 'icon--sm')}<span>${escapeHtml(loginFlow.error)}</span></div>`
    : '';
  const demoNotice =
    !configured && loginFlow.useDemo
      ? `<div class="notice-box notice-box--warning" style="margin-bottom:12px;">${icon('info', 'icon--sm')}<span>${escapeHtml(t('demoModeNotice'))}</span></div>`
      : '';

  let body = '';
  if (loginFlow.step === 'otp') {
    const resendLabel = loginFlow.resendSeconds > 0 ? t('resendCountdown', { s: loginFlow.resendSeconds }) : t('resendOtpBtn');
    body = `
      <h2 id="login-heading" class="card__title">${escapeHtml(t('otpStepTitle'))}</h2>
      <p class="card__subtitle" style="margin-bottom:16px;">${escapeHtml(t('otpStepDesc', { phone: formatIndianMobile(loginFlow.mobile) }))}</p>
      ${demoNotice}${errorBox}
      <form id="otp-form" novalidate>
        <div class="field">
          <label class="field__label" for="login-otp">${escapeHtml(t('otpLabel'))}</label>
          <input id="login-otp" class="input-control otp-input" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="${escapeHtml(t('otpPlaceholder'))}" />
        </div>
        <button type="submit" class="btn btn--primary btn--block" ${loginFlow.busy ? 'disabled' : ''}>
          ${loginFlow.busy ? `<span class="spinner spinner--inline"></span>` : ''}
          <span>${escapeHtml(loginFlow.busy ? t('verifyingOtp') : t('verifyOtpBtn'))}</span>
        </button>
      </form>
      <div class="otp-actions">
        <button type="button" class="text-link-btn" data-action="change-phone">${escapeHtml(t('changeNumberBtn'))}</button>
        <button type="button" id="resend-otp-btn" class="text-link-btn" data-action="resend-otp" ${loginFlow.resendSeconds > 0 ? 'disabled' : ''}>${escapeHtml(resendLabel)}</button>
      </div>
    `;
  } else if (loginFlow.step === 'register') {
    body = `
      <h2 id="login-heading" class="card__title">${escapeHtml(t('registerTitle'))}</h2>
      <p class="card__subtitle" style="margin-bottom:16px;">${escapeHtml(t('completeProfileDesc'))}</p>
      ${demoNotice}${errorBox}
      <form id="register-form" novalidate>
        <div class="field">
          <label class="field__label" for="reg-name">${escapeHtml(t('fullNameLabel'))}</label>
          <input id="reg-name" class="input-control" type="text" autocomplete="name" maxlength="100" placeholder="${escapeHtml(t('fullNamePlaceholder'))}" />
        </div>
        <div class="field">
          <label class="field__label" for="reg-village">${escapeHtml(t('villageLabel'))}</label>
          <input id="reg-village" class="input-control" type="text" maxlength="120" placeholder="${escapeHtml(t('villagePlaceholder'))}" />
        </div>
        <button type="submit" class="btn btn--accent btn--block" ${loginFlow.busy ? 'disabled' : ''}>
          <span>${escapeHtml(loginFlow.busy ? t('savingProfile') : t('createAccountBtn'))}</span>
        </button>
      </form>
    `;
  } else {
    body = `
      <h2 id="login-heading" class="card__title">${escapeHtml(t('signInTitle'))}</h2>
      <p class="card__subtitle" style="margin-bottom:16px;">${escapeHtml(t('signInDesc'))}</p>
      ${errorBox}
      <form id="phone-form" novalidate>
        <div class="field">
          <label class="field__label" for="login-mobile">${escapeHtml(t('mobileLabel'))}</label>
          <div class="input-group">
            <span class="input-group__prefix">+91</span>
            <input id="login-mobile" name="mobile" type="tel" inputmode="numeric" maxlength="10" autocomplete="tel-national" value="${escapeHtml(loginFlow.mobile)}" placeholder="${escapeHtml(t('mobilePlaceholder'))}" />
          </div>
        </div>
        <button type="submit" class="btn btn--primary btn--block" ${loginFlow.busy ? 'disabled' : ''}>
          <span>${escapeHtml(loginFlow.busy ? t('sendingOtp') : t('sendOtp'))}</span>
          ${loginFlow.busy ? '' : icon('arrowRight', 'icon--sm')}
        </button>
      </form>
      ${!configured ? `
        <div class="notice-box notice-box--warning" style="margin-top:16px;">${icon('info', 'icon--sm')}<span>${escapeHtml(t('loginPhaseNote'))}</span></div>
        <button type="button" class="btn btn--accent btn--block" data-action="start-demo-otp" style="margin-top:12px;">${escapeHtml(t('tryDemoBtn'))}</button>
      ` : ''}
      <a href="#/home" class="btn btn--secondary btn--block" style="margin-top:12px;">${escapeHtml(t('previewHomeBtn'))}</a>
    `;
  }

  return `
    <div class="splash-wrap">
      <div class="splash-hero">
        <div class="splash-logo">${icon('civic', 'icon--lg')}</div>
        <h1 class="splash-title">${escapeHtml(t('appName'))}</h1>
        <p class="splash-tagline">${escapeHtml(t('tagline'))}</p>
      </div>
      <section class="card" aria-labelledby="login-heading">${body}</section>
      <p class="privacy-note">${escapeHtml(t('privacyNote'))}</p>
    </div>
  `;
}

function renderHome() {
  const { profile } = getAuthState();
  const demo = isDemoMode() || !isFirebaseConfigured();
  const greeting = profile ? t('welcomeCitizenNamed', { name: profile.name }) : t('welcomeGreeting');
  const location = profile ? profile.village : t('welcomeLocation');

  const badge = demo
    ? `<span class="badge badge--demo">${icon('info', 'icon--sm')} ${escapeHtml(t('demoBadge'))}</span>`
    : `<span class="badge badge--sample">${icon('shield', 'icon--sm')} ${escapeHtml(profile?.role === 'admin' ? t('profileRoleAdmin') : t('profileRoleCitizen'))}</span>`;

  const tiles = [
    { href: '#/register-complaint', iconName: 'register', tone: 'blue', labelKey: 'tileRegister' },
    { href: '#/track-complaint', iconName: 'track', tone: 'green', labelKey: 'tileTrack' },
    { href: '#/schemes', iconName: 'civic', tone: 'blue', labelKey: 'tileSchemes' },
    { href: '#/announcements', iconName: 'announcements', tone: 'amber', labelKey: 'tileAnnouncements' },
    { href: '#/works', iconName: 'works', tone: 'green', labelKey: 'tileWorks' },
    { href: '#/contact-mla', iconName: 'contact', tone: 'blue', labelKey: 'tileContact' },
    { href: '#/assistant', iconName: 'assistant', tone: 'green', labelKey: 'tileAssistant' },
    { href: '#/profile', iconName: 'profile', tone: 'slate', labelKey: 'tileProfile' }
  ];

  return `
    <section class="card" aria-label="Welcome">
      <div class="welcome-card">
        <div style="min-width:0; flex:1;">
          <h1 class="welcome-card__greeting">${escapeHtml(greeting)}</h1>
          <p class="welcome-card__meta">${escapeHtml(location)}</p>
        </div>
        ${badge}
      </div>
      ${!isSignedIn() ? `<a href="#/login" class="btn btn--primary btn--sm" style="margin-top:12px;">${escapeHtml(t('signInPromptBtn'))}</a>` : ''}
    </section>

    <a href="#/announcements" class="alert-banner" role="alert">
      <div class="alert-banner__icon">${icon('alert')}</div>
      <div class="alert-banner__body">
        <div class="alert-banner__head">
          <h2 class="alert-banner__title">${escapeHtml(t('alertTitle'))}</h2>
          <span class="alert-banner__tag">${escapeHtml(t('alertTag'))}</span>
        </div>
        <p class="alert-banner__text">${escapeHtml(t('alertSampleBody'))}</p>
      </div>
    </a>

    <h2 class="section-heading">${escapeHtml(t('servicesTitle'))}</h2>

    <div class="service-grid">
      ${tiles
        .map(
          (tile) => `
          <a href="${tile.href}" class="service-tile">
            <div class="service-tile__icon service-tile__icon--${tile.tone}">${icon(tile.iconName)}</div>
            <span class="service-tile__label">${escapeHtml(t(tile.labelKey))}</span>
          </a>`
        )
        .join('')}
    </div>
  `;
}

// ---------- Phase 3 Screens: Complaints Hub, Register, Track ----------
function renderComplaintsHub() {
  return `
    <p class="card__subtitle">${escapeHtml(t('complaintsHubIntro'))}</p>
    <div class="menu-list">
      <a href="#/register-complaint" class="menu-item">
        <div class="service-tile__icon service-tile__icon--blue">${icon('register')}</div>
        <div class="menu-item__body">
          <p class="menu-item__title">${escapeHtml(t('tileRegister'))}</p>
          <p class="menu-item__desc">${escapeHtml(t('registerDesc'))}</p>
        </div>
        <span class="menu-item__chevron">${icon('chevron', 'icon--sm')}</span>
      </a>
      <a href="#/track-complaint" class="menu-item">
        <div class="service-tile__icon service-tile__icon--green">${icon('track')}</div>
        <div class="menu-item__body">
          <p class="menu-item__title">${escapeHtml(t('tileTrack'))}</p>
          <p class="menu-item__desc">${escapeHtml(t('trackDesc'))}</p>
        </div>
        <span class="menu-item__chevron">${icon('chevron', 'icon--sm')}</span>
      </a>
      <a href="#/track-complaint" class="menu-item">
        <div class="service-tile__icon service-tile__icon--amber">${icon('history')}</div>
        <div class="menu-item__body">
          <p class="menu-item__title">${escapeHtml(t('historyTitle'))}</p>
          <p class="menu-item__desc">${escapeHtml(t('historyDesc'))}</p>
        </div>
        <span class="menu-item__chevron">${icon('chevron', 'icon--sm')}</span>
      </a>
    </div>
  `;
}

function renderRegisterComplaint() {
  if (complaintFormState.successRecord) {
    const rec = complaintFormState.successRecord;
    return `
      <section class="state-card">
        <div class="state-card__icon" style="background:var(--color-accent-light);color:var(--color-accent);">${icon('check')}</div>
        <h2 class="state-card__title">${escapeHtml(t('compSuccessTitle'))}</h2>
        <p class="state-card__desc">${escapeHtml(t('compSuccessDesc'))}</p>
        <div style="width:100%;text-align:left;">
          <p class="field__label" style="margin-bottom:6px;">${escapeHtml(t('compIdLabel'))}</p>
          <div class="complaint-id-box">
            <span class="complaint-id-box__code" id="new-complaint-id">${escapeHtml(rec.complaint_id)}</span>
            <button type="button" class="btn btn--primary btn--sm" data-action="copy-complaint-id" data-id="${escapeHtml(rec.complaint_id)}">
              ${icon('copy', 'icon--sm')}
              <span>${escapeHtml(t('copyIdBtn'))}</span>
            </button>
          </div>
        </div>
        <button type="button" class="btn btn--accent btn--block" data-action="track-id-now" data-id="${escapeHtml(rec.complaint_id)}">${escapeHtml(t('trackThisBtn'))}</button>
        <button type="button" class="btn btn--secondary btn--block" data-action="new-complaint-again">${escapeHtml(t('fileAnotherBtn'))}</button>
      </section>
    `;
  }

  const { profile } = getAuthState();
  const defaultMobile = profile?.mobile ? normalizeMobile(profile.mobile.slice(-10)) : '';
  const photo = complaintFormState.photo;

  return `
    ${!isFirebaseConfigured() ? `<div class="notice-box notice-box--warning">${icon('info', 'icon--sm')}<span>${escapeHtml(t('demoStorageBanner'))}</span></div>` : ''}
    ${complaintFormState.error ? `<div class="notice-box notice-box--error" role="alert">${icon('alert', 'icon--sm')}<span>${escapeHtml(complaintFormState.error)}</span></div>` : ''}

    <form id="complaint-form" class="card" novalidate>
      <div class="field">
        <label class="field__label" for="comp-name">${escapeHtml(t('compNameLabel'))}</label>
        <input id="comp-name" class="input-control" type="text" maxlength="100" value="${escapeHtml(profile?.name || '')}" placeholder="${escapeHtml(t('fullNamePlaceholder'))}" />
      </div>

      <div class="field">
        <label class="field__label" for="comp-mobile">${escapeHtml(t('compMobileLabel'))}</label>
        <div class="input-group">
          <span class="input-group__prefix">+91</span>
          <input id="comp-mobile" type="tel" inputmode="numeric" maxlength="10" value="${escapeHtml(defaultMobile)}" placeholder="${escapeHtml(t('mobilePlaceholder'))}" />
        </div>
      </div>

      <div class="field">
        <label class="field__label" for="comp-village">${escapeHtml(t('compVillageLabel'))}</label>
        <input id="comp-village" class="input-control" type="text" maxlength="120" value="${escapeHtml(profile?.village || '')}" placeholder="${escapeHtml(t('villagePlaceholder'))}" />
      </div>

      <div class="field">
        <span class="field__label">${escapeHtml(t('compCategoryLabel'))}</span>
        <div class="category-grid" role="group" aria-label="${escapeHtml(t('compCategoryLabel'))}">
          ${COMPLAINT_CATEGORIES.map((cat, idx) => {
            const wide = idx === COMPLAINT_CATEGORIES.length - 1 ? 'category-chip--wide' : '';
            const selected = complaintFormState.category === cat;
            return `<button type="button" class="category-chip ${wide}" data-select-category="${escapeHtml(cat)}" aria-pressed="${selected}">${escapeHtml(labelCategory(cat))}</button>`;
          }).join('')}
        </div>
      </div>

      <div class="field">
        <label class="field__label" for="comp-desc">${escapeHtml(t('compDescLabel'))}</label>
        <textarea id="comp-desc" class="textarea-control" maxlength="1000" placeholder="${escapeHtml(t('compDescPlaceholder'))}"></textarea>
      </div>

      <div class="field">
        <span class="field__label">${escapeHtml(t('compPhotoLabel'))}</span>
        ${
          photo
            ? `
              <img src="${safeImageUrl(photo.dataUrl)}" alt="${escapeHtml(t('viewPhotoLabel'))}" class="photo-preview" />
              <div class="photo-meta">
                <span>${escapeHtml(t('compPhotoCompressed', { kb: photo.kb }))}</span>
                <button type="button" class="text-link-btn" style="color:var(--color-emergency);" data-action="remove-photo">${escapeHtml(t('compPhotoRemove'))}</button>
              </div>
            `
            : `
              <label class="photo-upload-box" for="comp-photo">
                ${icon('camera')}
                <span>${escapeHtml(t('compPhotoChoose'))}</span>
                <input id="comp-photo" type="file" accept="image/*" hidden />
              </label>
              <p class="card__subtitle">${escapeHtml(t('compPhotoHint'))}</p>
            `
        }
      </div>

      <button type="submit" class="btn btn--primary btn--block" ${complaintFormState.busy ? 'disabled' : ''}>
        ${complaintFormState.busy ? `<span class="spinner spinner--inline"></span>` : icon('send', 'icon--sm')}
        <span>${escapeHtml(complaintFormState.busy ? t('compSubmitting') : t('compSubmitBtn'))}</span>
      </button>
    </form>
  `;
}

function renderTrackComplaint() {
  const rec = trackState.result;
  let resultHtml = '';

  if (trackState.loading) {
    resultHtml = renderLoadingState();
  } else if (rec === null) {
    resultHtml = `
      <div class="state-card">
        <div class="state-card__icon">${icon('track')}</div>
        <p class="state-card__desc">${escapeHtml(t('trackNotFound'))}</p>
      </div>
    `;
  } else if (rec) {
    const history = Array.isArray(rec.history) ? rec.history : [];
    const timelineHtml = history
      .map((item) => {
        const cls = item.status === 'Resolved' ? 'resolved' : item.status === 'In Progress' ? 'progress' : 'pending';
        return `
          <li class="timeline__item timeline__item--${cls}">
            <span class="timeline__dot" aria-hidden="true"></span>
            <div class="timeline__head">
              <span class="timeline__status">${escapeHtml(labelStatus(item.status))}</span>
              <span class="timeline__date">${escapeHtml(formatDate(item.created_at))}</span>
            </div>
            <p class="timeline__remark">${escapeHtml(item.remark)}</p>
          </li>
        `;
      })
      .join('');

    resultHtml = `
      <section class="card">
        <div class="card-head-row">
          <div>
            <p class="card__subtitle" style="color:var(--color-primary);font-weight:700;">${escapeHtml(rec.complaint_id)}</p>
            <h2 class="card__title" style="margin-top:2px;">${escapeHtml(labelCategory(rec.category))} — ${escapeHtml(rec.village)}</h2>
            <p class="card__subtitle">${escapeHtml(t('trackSubmittedOn', { date: formatDate(rec.created_at) }))}</p>
          </div>
          <span class="badge ${statusBadgeClass(rec.status)}">${escapeHtml(labelStatus(rec.status))}</span>
        </div>
        <p style="margin:12px 0 0;font-size:15px;">${escapeHtml(rec.description)}</p>
        ${rec.photo_data_url && safeImageUrl(rec.photo_data_url) ? `<img src="${safeImageUrl(rec.photo_data_url)}" alt="${escapeHtml(t('viewPhotoLabel'))}" class="photo-preview" style="margin-top:12px;" />` : ''}
        <h3 class="section-heading" style="margin-top:16px;font-size:16px;">${escapeHtml(t('trackTimelineTitle'))}</h3>
        <ul class="timeline">${timelineHtml}</ul>
      </section>
    `;
  }

  const historyListHtml =
    trackState.history.length === 0
      ? `
        <div class="state-card">
          <p class="state-card__desc">${escapeHtml(t('myHistoryEmpty'))}</p>
          <a href="#/register-complaint" class="btn btn--primary btn--sm">${escapeHtml(t('registerFirstBtn'))}</a>
        </div>
      `
      : trackState.history
          .map(
            (c) => `
            <button type="button" class="card history-card" data-action="track-id-now" data-id="${escapeHtml(c.complaint_id)}">
              <div class="card-head-row">
                <div style="min-width:0;">
                  <p class="card__subtitle" style="color:var(--color-primary);font-weight:700;">${escapeHtml(c.complaint_id)}</p>
                  <p style="margin:2px 0;font-weight:600;">${escapeHtml(labelCategory(c.category))} — ${escapeHtml(c.village)}</p>
                  <p class="card__subtitle">${escapeHtml(formatDate(c.created_at))}</p>
                </div>
                <span class="badge ${statusBadgeClass(c.status)}">${escapeHtml(labelStatus(c.status))}</span>
              </div>
            </button>
          `
          )
          .join('');

  return `
    <form id="track-form" class="card" novalidate>
      <label class="field__label" for="track-input" style="display:block;margin-bottom:8px;">${escapeHtml(t('trackInputLabel'))}</label>
      <div class="search-row">
        <input id="track-input" class="input-control" type="text" value="${escapeHtml(trackState.query)}" placeholder="${escapeHtml(t('trackPlaceholder'))}" />
        <button type="submit" class="btn btn--primary">${escapeHtml(t('trackBtn'))}</button>
      </div>
    </form>
    ${resultHtml}
    <h2 class="section-heading">${escapeHtml(t('historyTitle'))}</h2>
    ${historyListHtml}
  `;
}

// ---------- Phase 4 Screens: Schemes, Announcements, Works, Contact MLA ----------
function renderSchemes() {
  const lang = getLang();
  if (!schemesState.loaded) return renderLoadingState();

  if (schemesState.selectedId) {
    const s = schemesState.items.find((item) => item.id === schemesState.selectedId);
    if (s) {
      return `
        <div class="notice-box notice-box--warning">${icon('info', 'icon--sm')}<span>${escapeHtml(t('schemeDisclaimer'))}</span></div>
        <article class="card">
          <div class="card-head-row">
            <h2 class="card__title">${escapeHtml(lang === 'ta' ? s.name_ta : s.name_en)}</h2>
            <span class="badge badge--sample">${escapeHtml(s.level === 'Central' ? t('tabCentral') : t('tabTamilNadu'))}</span>
          </div>
          <p class="card__subtitle" style="margin-top:4px;">${escapeHtml(t('schemeVerifiedOn', { date: s.verified_on || t('schemeToVerify') }))}</p>
          <dl class="scheme-detail-list">
            <div><dt>${escapeHtml(t('schemeEligibility'))}</dt><dd>${escapeHtml(lang === 'ta' ? s.eligibility_ta : s.eligibility_en)}</dd></div>
            <div><dt>${escapeHtml(t('schemeDocuments'))}</dt><dd>${escapeHtml(lang === 'ta' ? s.documents_ta : s.documents_en)}</dd></div>
            <div><dt>${escapeHtml(t('schemeHowToApply'))}</dt><dd>${escapeHtml(lang === 'ta' ? s.steps_ta : s.steps_en)}</dd></div>
          </dl>
          <a href="${safeExternalUrl(s.official_url)}" target="_blank" rel="noopener noreferrer" class="btn btn--primary btn--block">
            ${escapeHtml(t('schemeOfficialSite'))} ${icon('arrowRight', 'icon--sm')}
          </a>
          <button type="button" class="btn btn--secondary btn--block" style="margin-top:8px;" data-action="close-scheme">${escapeHtml(t('back'))}</button>
        </article>
      `;
    }
  }

  const q = schemesState.search.trim().toLowerCase();
  const filtered = schemesState.items.filter((s) => {
    if (s.level !== schemesState.tab) return false;
    if (!q) return true;
    return `${s.name_en} ${s.name_ta} ${s.summary_en} ${s.summary_ta}`.toLowerCase().includes(q);
  });

  return `
    <div class="segmented-tabs" role="tablist">
      <button type="button" role="tab" aria-selected="${schemesState.tab === 'Tamil Nadu'}" data-scheme-tab="Tamil Nadu">${escapeHtml(t('tabTamilNadu'))}</button>
      <button type="button" role="tab" aria-selected="${schemesState.tab === 'Central'}" data-scheme-tab="Central">${escapeHtml(t('tabCentral'))}</button>
    </div>
    <input id="scheme-search" class="input-control" type="search" value="${escapeHtml(schemesState.search)}" placeholder="${escapeHtml(t('searchSchemesPlaceholder'))}" />
    <div class="notice-box">${icon('info', 'icon--sm')}<span>${escapeHtml(t('schemeDisclaimer'))}</span></div>
    ${
      filtered.length === 0
        ? `<div class="state-card"><p class="state-card__desc">${escapeHtml(t('schemesEmpty'))}</p></div>`
        : filtered
            .map(
              (s) => `
              <article class="card">
                <div class="card-head-row">
                  <h2 class="card__title" style="font-size:17px;">${escapeHtml(lang === 'ta' ? s.name_ta : s.name_en)}</h2>
                  <span class="badge badge--sample">${escapeHtml(t('schemeToVerify'))}</span>
                </div>
                <p class="card__subtitle" style="margin:6px 0 12px;">${escapeHtml(lang === 'ta' ? s.summary_ta : s.summary_en)}</p>
                <button type="button" class="btn btn--secondary btn--block" data-action="open-scheme" data-id="${escapeHtml(s.id)}">
                  ${escapeHtml(t('schemeViewDetails'))} ${icon('arrowRight', 'icon--sm')}
                </button>
              </article>`
            )
            .join('')
    }
  `;
}

function renderAnnouncements() {
  const lang = getLang();
  if (!annState.loaded) return renderLoadingState();
  const filters = ['All', ...ANNOUNCEMENT_TYPES];
  const filtered = annState.items.filter((a) => annState.filter === 'All' || a.type === annState.filter);

  return `
    <div class="chip-strip" role="group" aria-label="Announcement filters">
      ${filters.map((f) => `<button type="button" class="filter-chip" data-ann-filter="${escapeHtml(f)}" aria-pressed="${annState.filter === f}">${escapeHtml(labelAnnType(f))}</button>`).join('')}
    </div>
    ${
      filtered.length === 0
        ? `<div class="state-card"><p class="state-card__desc">${escapeHtml(t('announcementsEmpty'))}</p></div>`
        : filtered
            .map((a) => {
              const isEmg = a.type === 'Emergency Alerts';
              return `
                <article class="card ${isEmg ? 'announcement-emergency' : ''}">
                  <div class="card-head-row" style="margin-bottom:6px;">
                    <span class="badge ${isEmg ? 'badge--emergency' : 'badge--progress'}">${escapeHtml(labelAnnType(a.type))}</span>
                    <span class="card__subtitle">${escapeHtml(formatDate(a.published_at))}</span>
                  </div>
                  <h2 class="card__title" style="font-size:17px;">${escapeHtml(lang === 'ta' ? a.title_ta : a.title_en)}</h2>
                  <p style="margin:6px 0 0;font-size:15px;line-height:1.5;">${escapeHtml(lang === 'ta' ? a.body_ta : a.body_en)}</p>
                </article>`;
            })
            .join('')
    }
  `;
}

function renderWorks() {
  const lang = getLang();
  if (!worksState.loaded) return renderLoadingState();
  const filters = ['All', ...WORK_CATEGORIES];
  const filtered = worksState.items.filter((w) => worksState.filter === 'All' || w.category === worksState.filter);

  return `
    <div class="chip-strip" role="group" aria-label="Work categories">
      ${filters.map((f) => `<button type="button" class="filter-chip" data-work-filter="${escapeHtml(f)}" aria-pressed="${worksState.filter === f}">${escapeHtml(labelWorkCat(f))}</button>`).join('')}
    </div>
    ${
      filtered.length === 0
        ? `<div class="state-card"><p class="state-card__desc">${escapeHtml(t('worksEmpty'))}</p></div>`
        : filtered
            .map((w) => {
              const pct = Math.max(0, Math.min(100, Number(w.progress) || 0));
              const fillCls = pct >= 100 ? 'progress-bar__fill--done' : pct <= 25 ? 'progress-bar__fill--start' : '';
              return `
                <article class="card">
                  <div class="card-head-row">
                    <div>
                      <p class="card__subtitle" style="color:var(--color-primary);font-weight:600;">${escapeHtml(lang === 'ta' ? w.village_ta : w.village_en)}</p>
                      <h2 class="card__title" style="font-size:17px;">${escapeHtml(lang === 'ta' ? w.title_ta : w.title_en)}</h2>
                    </div>
                    <span class="badge ${statusBadgeClass(w.status)}">${escapeHtml(labelStatus(w.status))}</span>
                  </div>
                  <div class="progress-wrap">
                    <div class="progress-meta"><span>${escapeHtml(t('workProgress'))}</span><span>${pct}%</span></div>
                    <div class="progress-bar"><div class="progress-bar__fill ${fillCls}" style="width:${pct}%"></div></div>
                  </div>
                  <div class="before-after-grid">
                    <div class="ba-slot">${safeImageUrl(w.before_photo) ? `<img src="${safeImageUrl(w.before_photo)}" alt="${escapeHtml(t('workBefore'))}" />` : icon('camera', 'icon--sm')}<strong>${escapeHtml(t('workBefore'))}</strong><span>${safeImageUrl(w.before_photo) ? '' : escapeHtml(t('workPhotoPending'))}</span></div>
                    <div class="ba-slot">${safeImageUrl(w.after_photo) ? `<img src="${safeImageUrl(w.after_photo)}" alt="${escapeHtml(t('workAfter'))}" />` : icon('camera', 'icon--sm')}<strong>${escapeHtml(t('workAfter'))}</strong><span>${safeImageUrl(w.after_photo) ? '' : escapeHtml(t('workPhotoPending'))}</span></div>
                  </div>
                  <p class="card__subtitle">${escapeHtml(t('workUpdated', { date: formatDate(w.updated_at) }))}</p>
                </article>`;
            })
            .join('')
    }
  `;
}

function renderContactMla() {
  return `
    <section class="card">
      <div class="mla-profile-head">
        <div class="mla-avatar">${icon('profile', 'icon--lg')}</div>
        <div style="min-width:0;flex:1;">
          <span class="badge badge--demo" style="margin-bottom:6px;">${escapeHtml(t('mlaSampleBadge'))}</span>
          <h2 class="card__title" style="font-size:18px;">${escapeHtml(t('mlaNamePlaceholder'))}</h2>
          <p class="card__subtitle">${escapeHtml(t('mlaRoleLabel'))}</p>
        </div>
      </div>
      <p style="margin:0 0 14px;font-size:15px;color:var(--color-text-muted);">${escapeHtml(t('mlaAddressPlaceholder'))}</p>
      <div class="btn-row">
        <a href="tel:${escapeHtml(MLA_OFFICE_INFO.phone)}" class="btn btn--primary">${icon('contact', 'icon--sm')}<span>${escapeHtml(t('callOfficeBtn'))}</span></a>
        <a href="mailto:${escapeHtml(MLA_OFFICE_INFO.email)}" class="btn btn--secondary">${icon('mail', 'icon--sm')}<span>${escapeHtml(t('emailOfficeBtn'))}</span></a>
      </div>
    </section>

    <section class="card">
      <h2 class="card__title" style="margin-bottom:12px;">${escapeHtml(t('sendMessageTitle'))}</h2>
      <form id="contact-msg-form" novalidate>
        <div class="field">
          <label class="field__label" for="msg-subject">${escapeHtml(t('msgSubjectLabel'))}</label>
          <input id="msg-subject" class="input-control" type="text" maxlength="120" placeholder="${escapeHtml(t('msgSubjectPlaceholder'))}" />
        </div>
        <div class="field">
          <label class="field__label" for="msg-body">${escapeHtml(t('msgBodyLabel'))}</label>
          <textarea id="msg-body" class="textarea-control" maxlength="1000" placeholder="${escapeHtml(t('msgBodyPlaceholder'))}"></textarea>
        </div>
        <p id="msg-error" class="field__error" style="margin-bottom:10px;" hidden></p>
        <button type="submit" class="btn btn--accent btn--block">${icon('send', 'icon--sm')}<span>${escapeHtml(t('msgSendBtn'))}</span></button>
      </form>
    </section>
  `;
}

// ---------- Help Hub, FAQs & Phase 6 AI Assistant ----------
function renderHelpHub() {
  return `
    <p class="card__subtitle">${escapeHtml(t('helpHubIntro'))}</p>
    <div class="menu-list">
      <a href="#/assistant" class="menu-item">
        <div class="service-tile__icon service-tile__icon--green">${icon('assistant')}</div>
        <div class="menu-item__body"><p class="menu-item__title">${escapeHtml(t('tileAssistant'))}</p><p class="menu-item__desc">${escapeHtml(t('assistantDesc'))}</p></div>
        <span class="menu-item__chevron">${icon('chevron', 'icon--sm')}</span>
      </a>
      <a href="#/faqs" class="menu-item">
        <div class="service-tile__icon service-tile__icon--blue">${icon('faq')}</div>
        <div class="menu-item__body"><p class="menu-item__title">${escapeHtml(t('titleFaqs'))}</p><p class="menu-item__desc">${escapeHtml(t('faqsDesc'))}</p></div>
        <span class="menu-item__chevron">${icon('chevron', 'icon--sm')}</span>
      </a>
      <a href="#/contact-mla" class="menu-item">
        <div class="service-tile__icon service-tile__icon--amber">${icon('contact')}</div>
        <div class="menu-item__body"><p class="menu-item__title">${escapeHtml(t('tileContact'))}</p><p class="menu-item__desc">${escapeHtml(t('contactDesc'))}</p></div>
        <span class="menu-item__chevron">${icon('chevron', 'icon--sm')}</span>
      </a>
    </div>
  `;
}

function renderFaqs() {
  const faqs = [
    { q: t('faqQ1'), a: t('faqA1') },
    { q: t('faqQ2'), a: t('faqA2') },
    { q: t('faqQ3'), a: t('faqA3') }
  ];
  return `
    <div class="notice-box">${icon('info', 'icon--sm')}<span>${escapeHtml(t('faqDisclaimer'))}</span></div>
    ${faqs.map((item) => `<article class="card"><h2 class="card__title" style="font-size:17px;">${escapeHtml(item.q)}</h2><p class="card__subtitle" style="font-size:15px;">${escapeHtml(item.a)}</p></article>`).join('')}
  `;
}

function renderAssistant() {
  const chips = [t('aiChip1'), t('aiChip2'), t('aiChip3'), t('aiChip4'), t('aiChip5')];
  const bubbles = chatState.messages.length
    ? chatState.messages
        .map((m) => `<div class="chat-bubble chat-bubble--${m.role === 'user' ? 'user' : 'bot'}">${escapeHtml(m.text)}</div>`)
        .join('')
    : `<div class="chat-bubble chat-bubble--bot">${escapeHtml(t('aiWelcome'))}</div>`;

  return `
    <div class="notice-box">${icon('shield', 'icon--sm')}<span>${escapeHtml(t('aiVerifiedBanner'))}</span></div>
    <div class="chat-log" id="chat-log">
      ${bubbles}
      ${chatState.typing ? `<div class="chat-bubble chat-bubble--bot">${escapeHtml(t('aiTyping'))}</div>` : ''}
    </div>
    <div class="chip-strip">
      ${chips.map((c) => `<button type="button" class="filter-chip" data-ai-chip="${escapeHtml(c)}">${escapeHtml(c)}</button>`).join('')}
    </div>
    <form id="ai-form" class="chat-composer" novalidate>
      <input id="ai-input" class="input-control" type="text" placeholder="${escapeHtml(t('aiInputPlaceholder'))}" />
      <button type="submit" class="btn btn--primary chat-send-btn" aria-label="${escapeHtml(t('aiSendAria'))}">${icon('send', 'icon--sm')}</button>
    </form>
  `;
}

// ---------- Profile & PWA Install ----------
function renderProfile() {
  const { ready, user, profile } = getAuthState();
  if (!ready) return renderLoadingState();

  const installCard = `
    <section class="card install-card">
      <h2 class="card__title" style="font-size:17px;">${escapeHtml(t('installAppBtn'))}</h2>
      <p class="card__subtitle">${escapeHtml(deferredInstallPrompt ? t('installAppDesc') : t('installAppHint'))}</p>
      ${deferredInstallPrompt ? `<button type="button" class="btn btn--primary btn--block" data-action="install-pwa">${icon('download', 'icon--sm')}<span>${escapeHtml(t('installAppBtn'))}</span></button>` : ''}
    </section>
  `;

  const langToggleRow = `
    <button type="button" class="menu-item" data-action="toggle-lang">
      <div class="service-tile__icon service-tile__icon--blue">${icon('globe')}</div>
      <div class="menu-item__body"><p class="menu-item__title">${escapeHtml(t('profileLanguageTitle'))}</p><p class="menu-item__desc">${escapeHtml(t('profileLanguageDesc'))}</p></div>
      <span class="badge badge--progress">${escapeHtml(getLang() === 'en' ? 'English' : 'தமிழ்')}</span>
    </button>
  `;

  const adminLinkRow = `
    <a href="#/admin" class="menu-item">
      <div class="service-tile__icon service-tile__icon--slate">${icon('shield')}</div>
      <div class="menu-item__body"><p class="menu-item__title">${escapeHtml(t('profileAdminTitle'))}</p><p class="menu-item__desc">${escapeHtml(t('profileAdminDesc'))}</p></div>
      <span class="menu-item__chevron">${icon('chevron', 'icon--sm')}</span>
    </a>
  `;

  if (!user) {
    return `
      <section class="state-card">
        <div class="state-card__icon">${icon('profile')}</div>
        <h2 class="state-card__title">${escapeHtml(t('guestProfileTitle'))}</h2>
        <p class="state-card__desc">${escapeHtml(t('guestProfileDesc'))}</p>
        <a href="#/login" class="btn btn--primary btn--block">${escapeHtml(t('signInPromptBtn'))}</a>
      </section>
      <div class="menu-list">${langToggleRow}${adminLinkRow}</div>
      ${installCard}
      <div class="notice-box">${icon('lock', 'icon--sm')}<span>${escapeHtml(t('profilePrivacyBox'))}</span></div>
    `;
  }

  if (!profile) {
    return `
      <section class="card">
        <h2 class="card__title">${escapeHtml(t('registerTitle'))}</h2>
        <p class="card__subtitle" style="margin-bottom:16px;">${escapeHtml(t('completeProfileDesc'))}</p>
        <form id="profile-complete-form" novalidate>
          <div class="field"><label class="field__label" for="complete-name">${escapeHtml(t('fullNameLabel'))}</label><input id="complete-name" class="input-control" type="text" maxlength="100" /></div>
          <div class="field"><label class="field__label" for="complete-village">${escapeHtml(t('villageLabel'))}</label><input id="complete-village" class="input-control" type="text" maxlength="120" /></div>
          <p id="profile-form-error" class="field__error" style="margin-bottom:12px;" hidden></p>
          <button type="submit" class="btn btn--accent btn--block">${escapeHtml(t('createAccountBtn'))}</button>
        </form>
      </section>
      <button type="button" class="btn btn--danger-outline btn--block" data-action="logout">${icon('logout', 'icon--sm')}<span>${escapeHtml(t('logoutBtn'))}</span></button>
    `;
  }

  const editCard = isEditingProfile
    ? `
      <section class="card">
        <h2 class="card__title" style="margin-bottom:12px;">${escapeHtml(t('editProfileTitle'))}</h2>
        <form id="edit-profile-form" novalidate>
          <div class="field"><label class="field__label" for="edit-name">${escapeHtml(t('fullNameLabel'))}</label><input id="edit-name" class="input-control" type="text" value="${escapeHtml(profile.name)}" /></div>
          <div class="field"><label class="field__label" for="edit-village">${escapeHtml(t('villageLabel'))}</label><input id="edit-village" class="input-control" type="text" value="${escapeHtml(profile.village)}" /></div>
          <p id="edit-profile-error" class="field__error" style="margin-bottom:12px;" hidden></p>
          <div class="btn-row">
            <button type="button" class="btn btn--secondary" data-action="cancel-edit">${escapeHtml(t('cancelBtn'))}</button>
            <button type="submit" class="btn btn--primary">${escapeHtml(t('saveChangesBtn'))}</button>
          </div>
        </form>
      </section>
    `
    : '';

  return `
    ${isDemoMode() ? `<div class="notice-box notice-box--warning">${icon('info', 'icon--sm')}<span>${escapeHtml(t('demoModeNotice'))}</span></div>` : ''}
    <section class="card">
      <div class="profile-card">
        <div class="service-tile__icon service-tile__icon--blue" style="width:56px;height:56px;border-radius:9999px;">${icon('profile')}</div>
        <div class="profile-card__info">
          <h2 class="card__title" style="margin-bottom:2px;overflow-wrap:anywhere;">${escapeHtml(profile.name)}</h2>
          <p class="card__subtitle">${escapeHtml(formatIndianMobile(profile.mobile))}</p>
          <p class="card__subtitle" style="color:var(--color-primary);font-weight:500;">${escapeHtml(profile.village)}</p>
          <div class="profile-card__badges">
            <span class="badge badge--progress">${escapeHtml(isAdminUser() ? t('profileRoleAdmin') : t('profileRoleCitizen'))}</span>
            ${isDemoMode() ? `<span class="badge badge--demo">${escapeHtml(t('demoBadge'))}</span>` : ''}
          </div>
        </div>
        ${!isEditingProfile ? `<button type="button" class="icon-btn" style="color:var(--color-primary);" data-action="edit-profile" aria-label="${escapeHtml(t('editProfileBtn'))}">${icon('edit')}</button>` : ''}
      </div>
    </section>
    ${editCard}
    <div class="menu-list">
      <a href="#/complaints" class="menu-item">
        <div class="service-tile__icon service-tile__icon--green">${icon('complaints')}</div>
        <div class="menu-item__body"><p class="menu-item__title">${escapeHtml(t('historyTitle'))}</p><p class="menu-item__desc">${escapeHtml(t('historyDesc'))}</p></div>
        <span class="menu-item__chevron">${icon('chevron', 'icon--sm')}</span>
      </a>
      ${langToggleRow}
      ${isAdminUser() || !isFirebaseConfigured() ? adminLinkRow : ''}
    </div>
    ${installCard}
    <div class="notice-box">${icon('lock', 'icon--sm')}<span>${escapeHtml(t('profilePrivacyBox'))}</span></div>
    <button type="button" class="btn btn--danger-outline btn--block" data-action="logout">${icon('logout', 'icon--sm')}<span>${escapeHtml(t('logoutBtn'))}</span></button>
  `;
}

// ---------- Phase 5 Screen: Staff Admin Dashboard ----------
function renderAdmin() {
  if (!canAccessAdmin()) {
    return `
      <section class="state-card state-card--error">
        <div class="state-card__icon">${icon('lock')}</div>
        <h2 class="state-card__title">${escapeHtml(t('adminAccessDeniedTitle'))}</h2>
        <p class="state-card__desc">${escapeHtml(t('adminAccessDeniedDesc'))}</p>
        ${!isFirebaseConfigured() ? `<button type="button" class="btn btn--accent btn--block" data-action="unlock-demo-admin">${escapeHtml(t('adminDemoPreviewBtn'))}</button>` : ''}
        <a href="#/home" class="btn btn--secondary btn--block">${escapeHtml(t('goBackHome'))}</a>
      </section>
    `;
  }

  if (!adminState.loaded) return renderLoadingState();

  let tabContent = '';
  if (adminState.tab === 'complaints') {
    const filtered = adminState.complaints.filter((c) => adminState.statusFilter === 'All' || c.status === adminState.statusFilter);
    tabContent = `
      <div class="chip-strip">
        ${['All', ...COMPLAINT_STATUSES].map((st) => `<button type="button" class="filter-chip" data-admin-status-filter="${escapeHtml(st)}" aria-pressed="${adminState.statusFilter === st}">${escapeHtml(st === 'All' ? t('filterAll') : labelStatus(st))}</button>`).join('')}
      </div>
      ${
        filtered.length === 0
          ? `<div class="state-card"><p class="state-card__desc">${escapeHtml(t('adminNoComplaints'))}</p></div>`
          : filtered
              .map(
                (c) => `
                <form class="card admin-complaint-form" data-complaint-id="${escapeHtml(c.complaint_id)}">
                  <div class="card-head-row">
                    <div>
                      <p class="card__subtitle" style="color:var(--color-primary);font-weight:700;">${escapeHtml(c.complaint_id)}</p>
                      <h2 class="card__title" style="font-size:16px;">${escapeHtml(labelCategory(c.category))} — ${escapeHtml(c.village)}</h2>
                    </div>
                    <span class="badge ${statusBadgeClass(c.status)}">${escapeHtml(labelStatus(c.status))}</span>
                  </div>
                  <p class="admin-meta">${escapeHtml(c.name)} · ${escapeHtml(formatIndianMobile(c.mobile))}</p>
                  <p style="margin:0 0 12px;font-size:15px;">${escapeHtml(c.description)}</p>
                  <div class="field">
                    <label class="field__label">${escapeHtml(t('adminUpdateStatus'))}</label>
                    <select name="status" class="input-control">
                      ${COMPLAINT_STATUSES.map((st) => `<option value="${escapeHtml(st)}" ${c.status === st ? 'selected' : ''}>${escapeHtml(labelStatus(st))}</option>`).join('')}
                    </select>
                  </div>
                  <div class="field">
                    <label class="field__label">${escapeHtml(t('adminRemarkLabel'))}</label>
                    <input name="remark" class="input-control" type="text" placeholder="${escapeHtml(t('adminRemarkPlaceholder'))}" />
                  </div>
                  <button type="submit" class="btn btn--accent btn--block">${escapeHtml(t('adminSaveStatusBtn'))}</button>
                </form>`
              )
              .join('')
      }
    `;
  } else if (adminState.tab === 'updates') {
    const lang = getLang();
    tabContent = `
      <form id="admin-add-ann-form" class="card">
        <h2 class="card__title" style="margin-bottom:10px;">${escapeHtml(t('adminAddAnnouncement'))}</h2>
        <div class="field"><label class="field__label">${escapeHtml(t('adminTypeLabel'))}</label>
          <select name="type" class="input-control">${ANNOUNCEMENT_TYPES.map((ty) => `<option value="${escapeHtml(ty)}">${escapeHtml(labelAnnType(ty))}</option>`).join('')}</select>
        </div>
        <div class="field"><label class="field__label">${escapeHtml(t('adminTitleEn'))}</label><input name="title_en" class="input-control" required /></div>
        <div class="field"><label class="field__label">${escapeHtml(t('adminTitleTa'))}</label><input name="title_ta" class="input-control" /></div>
        <div class="field"><label class="field__label">${escapeHtml(t('adminBodyEn'))}</label><textarea name="body_en" class="textarea-control" required></textarea></div>
        <div class="field"><label class="field__label">${escapeHtml(t('adminBodyTa'))}</label><textarea name="body_ta" class="textarea-control"></textarea></div>
        <button type="submit" class="btn btn--primary btn--block">${escapeHtml(t('adminSaveItemBtn'))}</button>
      </form>

      <form id="admin-add-work-form" class="card">
        <h2 class="card__title" style="margin-bottom:10px;">${escapeHtml(t('adminAddWork'))}</h2>
        <div class="field"><label class="field__label">${escapeHtml(t('adminTypeLabel'))}</label>
          <select name="category" class="input-control">${WORK_CATEGORIES.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(labelWorkCat(c))}</option>`).join('')}</select>
        </div>
        <div class="field"><label class="field__label">${escapeHtml(t('adminTitleEn'))}</label><input name="title_en" class="input-control" required /></div>
        <div class="field"><label class="field__label">${escapeHtml(t('adminVillageEn'))}</label><input name="village_en" class="input-control" required /></div>
        <div class="field"><label class="field__label">${escapeHtml(t('adminProgressLabel'))}</label><input name="progress" type="number" min="0" max="100" value="50" class="input-control" required /></div>
        <button type="submit" class="btn btn--primary btn--block">${escapeHtml(t('adminSaveItemBtn'))}</button>
      </form>

      <form id="admin-add-scheme-form" class="card">
        <h2 class="card__title" style="margin-bottom:10px;">${escapeHtml(t('adminAddScheme'))}</h2>
        <div class="field"><label class="field__label">${escapeHtml(t('adminLevelLabel'))}</label>
          <select name="level" class="input-control"><option value="Tamil Nadu">${escapeHtml(t('tabTamilNadu'))}</option><option value="Central">${escapeHtml(t('tabCentral'))}</option></select>
        </div>
        <div class="field"><label class="field__label">${escapeHtml(t('adminTitleEn'))}</label><input name="name_en" class="input-control" required /></div>
        <div class="field"><label class="field__label">${escapeHtml(t('adminTitleTa'))}</label><input name="name_ta" class="input-control" /></div>
        <div class="field"><label class="field__label">${escapeHtml(t('adminOfficialUrlLabel'))}</label><input name="official_url" type="url" class="input-control" placeholder="https://" required /></div>
        <button type="submit" class="btn btn--primary btn--block">${escapeHtml(t('adminSaveItemBtn'))}</button>
      </form>

      <h3 class="section-heading">${escapeHtml(t('tileAnnouncements'))} (${adminState.announcements.length})</h3>
      ${adminState.announcements
        .map(
          (a) => `<div class="card card-head-row" style="align-items:center;"><div style="min-width:0;flex:1;"><strong>${escapeHtml(lang === 'ta' ? a.title_ta : a.title_en)}</strong><p class="card__subtitle">${escapeHtml(labelAnnType(a.type))}</p></div><button type="button" class="icon-btn" style="color:var(--color-emergency);" data-del-ann="${escapeHtml(a.id)}" aria-label="${escapeHtml(t('adminDeleteBtn'))}">${icon('trash', 'icon--sm')}</button></div>`
        )
        .join('')}

      <h3 class="section-heading">${escapeHtml(t('tileWorks'))} (${adminState.works.length})</h3>
      ${adminState.works
        .map(
          (w) => `<div class="card card-head-row" style="align-items:center;"><div style="min-width:0;flex:1;"><strong>${escapeHtml(lang === 'ta' ? w.title_ta : w.title_en)}</strong><p class="card__subtitle">${Number(w.progress) || 0}% · ${escapeHtml(labelStatus(w.status))}</p></div><button type="button" class="icon-btn" style="color:var(--color-emergency);" data-del-work="${escapeHtml(w.id)}" aria-label="${escapeHtml(t('adminDeleteBtn'))}">${icon('trash', 'icon--sm')}</button></div>`
        )
        .join('')}

      <h3 class="section-heading">${escapeHtml(t('tileSchemes'))} (${adminState.schemes.length})</h3>
      ${adminState.schemes
        .map(
          (s) => `<div class="card card-head-row" style="align-items:center;"><div style="min-width:0;flex:1;"><strong>${escapeHtml(lang === 'ta' ? s.name_ta : s.name_en)}</strong><p class="card__subtitle">${escapeHtml(s.level)}</p></div><button type="button" class="icon-btn" style="color:var(--color-emergency);" data-del-scheme="${escapeHtml(s.id)}" aria-label="${escapeHtml(t('adminDeleteBtn'))}">${icon('trash', 'icon--sm')}</button></div>`
        )
        .join('')}
    `;
  } else {
    tabContent =
      adminState.messages.length === 0
        ? `<div class="state-card"><p class="state-card__desc">${escapeHtml(t('adminNoMessages'))}</p></div>`
        : adminState.messages
            .map(
              (m) => `<article class="card admin-msg-card"><div class="card-head-row"><strong>${escapeHtml(m.subject)}</strong><span class="card__subtitle">${escapeHtml(formatDate(m.created_at))}</span></div><p class="card__subtitle" style="margin:2px 0 8px;">${escapeHtml(m.sender_name)}</p><p style="margin:0;font-size:15px;">${escapeHtml(m.body)}</p></article>`
            )
            .join('');
  }

  return `
    ${!isFirebaseConfigured() ? `<div class="notice-box notice-box--warning">${icon('info', 'icon--sm')}<span>${escapeHtml(t('adminDemoBanner'))}</span></div>` : ''}
    <div class="segmented-tabs segmented-tabs--3" role="tablist">
      <button type="button" role="tab" aria-selected="${adminState.tab === 'complaints'}" data-admin-tab="complaints">${escapeHtml(t('adminTabComplaints'))}</button>
      <button type="button" role="tab" aria-selected="${adminState.tab === 'updates'}" data-admin-tab="updates">${escapeHtml(t('adminTabUpdates'))}</button>
      <button type="button" role="tab" aria-selected="${adminState.tab === 'messages'}" data-admin-tab="messages">${escapeHtml(t('adminTabMessages'))}</button>
    </div>
    ${tabContent}
  `;
}

function renderNotFound() {
  return `
    <div class="state-card state-card--error">
      <div class="state-card__icon">${icon('alert')}</div>
      <h2 class="state-card__title">${escapeHtml(t('notFoundTitle'))}</h2>
      <p class="state-card__desc">${escapeHtml(t('notFoundDesc'))}</p>
      <a href="#/home" class="btn btn--primary btn--block">${escapeHtml(t('goBackHome'))}</a>
    </div>
  `;
}

// ---------- Data Loaders for Async Routes ----------
async function ensureRouteData(path) {
  if (path === '/track-complaint') {
    trackState.history = await listMyComplaints();
  } else if (path === '/schemes' && !schemesState.loaded) {
    schemesState.items = await listSchemes();
    schemesState.loaded = true;
  } else if (path === '/announcements' && !annState.loaded) {
    annState.items = await listAnnouncements();
    annState.loaded = true;
  } else if (path === '/works' && !worksState.loaded) {
    worksState.items = await listWorks();
    worksState.loaded = true;
  } else if (path === '/admin' && canAccessAdmin() && !adminState.loaded) {
    const [complaints, announcements, works, schemes, messages] = await Promise.all([
      listAllComplaints(),
      listAnnouncements(),
      listWorks(),
      listSchemes(),
      listMessages()
    ]);
    adminState.complaints = complaints;
    adminState.announcements = announcements;
    adminState.works = works;
    adminState.schemes = schemes;
    adminState.messages = messages;
    adminState.loaded = true;
  }
}

// ---------- Router ----------
function getCurrentPath() {
  const hash = window.location.hash || '#/home';
  const cleaned = hash.startsWith('#') ? hash.slice(1) : hash;
  return cleaned.split('?')[0] || '/home';
}

async function renderCurrentRoute({ skipFetch = false } = {}) {
  const path = getCurrentPath();
  if (path !== '/profile') isEditingProfile = false;
  if (path !== '/login') stopResendCountdown();

  const route = ROUTES[path] || { nav: 'home', header: 'inner', titleKey: 'appName', backTo: '#/home', showNav: true, render: renderNotFound };

  renderHeader(route);
  renderBottomNav(route.nav, route.showNav);
  mainEl.className = route.showNav ? 'app-main' : 'app-main app-main--no-nav';
  mainEl.innerHTML = route.render();
  attachViewHandlers(path);

  if (!skipFetch) {
    try {
      await ensureRouteData(path);
      if (getCurrentPath() === path) {
        mainEl.innerHTML = route.render();
        attachViewHandlers(path);
      }
    } catch {
      // Keep rendered view gracefully
    }
  }
}

// ---------- Login Helper ----------
async function handleSendOtp(mobileRaw, useDemo) {
  const mobile10 = normalizeMobile(mobileRaw);
  loginFlow.mobile = mobile10;
  loginFlow.useDemo = useDemo;
  loginFlow.error = '';
  if (!isValidIndianMobile(mobile10)) {
    loginFlow.error = t('mobileError');
    renderCurrentRoute({ skipFetch: true });
    return;
  }
  loginFlow.busy = true;
  renderCurrentRoute({ skipFetch: true });
  try {
    await sendOtp(mobile10, { useDemo });
    loginFlow.step = 'otp';
    loginFlow.busy = false;
    startResendCountdown(30);
    renderCurrentRoute({ skipFetch: true });
    showToast(t('otpSentToast'));
  } catch (err) {
    loginFlow.busy = false;
    loginFlow.error = mapAuthError(err);
    renderCurrentRoute({ skipFetch: true });
  }
}

async function runTrackSearch(id) {
  trackState.query = id;
  trackState.loading = true;
  renderCurrentRoute({ skipFetch: true });
  try {
    trackState.result = await trackComplaintById(id);
  } catch {
    trackState.result = null;
  }
  trackState.loading = false;
  renderCurrentRoute({ skipFetch: true });
}

async function sendAssistantQuery(question) {
  const q = String(question || '').trim();
  if (!q) return;
  chatState.messages.push({ role: 'user', text: q });
  chatState.typing = true;
  renderCurrentRoute({ skipFetch: true });
  const reply = await askAssistant(q);
  chatState.typing = false;
  chatState.messages.push({ role: 'bot', text: reply });
  renderCurrentRoute({ skipFetch: true });
}

// ---------- View Form Handlers ----------
function attachViewHandlers(path) {
  if (path === '/login') {
    document.getElementById('phone-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      handleSendOtp(document.getElementById('login-mobile')?.value || '', !isFirebaseConfigured() && loginFlow.useDemo);
    });
    document.getElementById('otp-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const otp = document.getElementById('login-otp')?.value || '';
      if (!isValidOtp(otp)) {
        loginFlow.error = t('otpError');
        renderCurrentRoute({ skipFetch: true });
        return;
      }
      loginFlow.error = '';
      loginFlow.busy = true;
      renderCurrentRoute({ skipFetch: true });
      try {
        const result = await verifyOtp(loginFlow.mobile, otp, { useDemo: loginFlow.useDemo });
        stopResendCountdown();
        loginFlow.busy = false;
        if (result.isNewUser) {
          loginFlow.step = 'register';
          renderCurrentRoute({ skipFetch: true });
        } else {
          loginFlow.step = 'phone';
          window.location.hash = '#/home';
          showToast(t('welcomeCitizenNamed', { name: result.profile.name }));
        }
      } catch (err) {
        loginFlow.busy = false;
        loginFlow.error = mapAuthError(err);
        renderCurrentRoute({ skipFetch: true });
      }
    });
    document.getElementById('register-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = document.getElementById('reg-name')?.value || '';
      const village = document.getElementById('reg-village')?.value || '';
      loginFlow.busy = true;
      renderCurrentRoute({ skipFetch: true });
      try {
        await createProfile({ name, village, mobileRaw: loginFlow.mobile });
        loginFlow.busy = false;
        loginFlow.step = 'phone';
        window.location.hash = '#/home';
        showToast(t('accountCreatedToast'));
      } catch (err) {
        loginFlow.busy = false;
        loginFlow.error = mapAuthError(err);
        renderCurrentRoute({ skipFetch: true });
      }
    });
  }

  if (path === '/register-complaint') {
    document.getElementById('comp-photo')?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        complaintFormState.photo = await compressPhotoUnder500KB(file);
        complaintFormState.error = '';
      } catch {
        complaintFormState.photo = null;
        complaintFormState.error = t('compPhotoError');
      }
      renderCurrentRoute({ skipFetch: true });
    });

    document.getElementById('complaint-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      complaintFormState.error = '';
      complaintFormState.busy = true;
      try {
        const rec = await submitComplaint({
          name: document.getElementById('comp-name')?.value,
          mobile: document.getElementById('comp-mobile')?.value,
          village: document.getElementById('comp-village')?.value,
          category: complaintFormState.category,
          description: document.getElementById('comp-desc')?.value,
          photo: complaintFormState.photo
        });
        complaintFormState.busy = false;
        complaintFormState.photo = null;
        complaintFormState.successRecord = rec;
        adminState.loaded = false;
        renderCurrentRoute({ skipFetch: true });
      } catch (err) {
        complaintFormState.busy = false;
        complaintFormState.error = mapAuthError(err);
        renderCurrentRoute({ skipFetch: true });
      }
    });
  }

  if (path === '/track-complaint') {
    document.getElementById('track-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      runTrackSearch(document.getElementById('track-input')?.value || '');
    });
  }

  if (path === '/schemes') {
    document.getElementById('scheme-search')?.addEventListener('input', (e) => {
      schemesState.search = e.target.value;
      const caret = e.target.selectionStart;
      renderCurrentRoute({ skipFetch: true });
      const el = document.getElementById('scheme-search');
      if (el) {
        el.focus();
        el.setSelectionRange(caret, caret);
      }
    });
  }

  if (path === '/contact-mla') {
    document.getElementById('contact-msg-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const errEl = document.getElementById('msg-error');
      const subject = document.getElementById('msg-subject')?.value || '';
      const body = document.getElementById('msg-body')?.value || '';
      try {
        await submitMessage({ subject, body });
        adminState.loaded = false;
        showToast(t('msgSentToast'));
        e.target.reset();
        if (errEl) errEl.hidden = true;
      } catch (err) {
        if (errEl) {
          errEl.textContent = mapAuthError(err);
          errEl.hidden = false;
        }
      }
    });
  }

  if (path === '/assistant') {
    document.getElementById('ai-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const input = document.getElementById('ai-input');
      const text = input?.value || '';
      if (input) input.value = '';
      sendAssistantQuery(text);
    });
  }

  if (path === '/profile') {
    document.getElementById('profile-complete-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const errEl = document.getElementById('profile-form-error');
      try {
        await createProfile({
          name: document.getElementById('complete-name')?.value,
          village: document.getElementById('complete-village')?.value
        });
        showToast(t('accountCreatedToast'));
        renderCurrentRoute({ skipFetch: true });
      } catch (err) {
        if (errEl) {
          errEl.textContent = mapAuthError(err);
          errEl.hidden = false;
        }
      }
    });
    document.getElementById('edit-profile-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const errEl = document.getElementById('edit-profile-error');
      try {
        await updateProfile({
          name: document.getElementById('edit-name')?.value,
          village: document.getElementById('edit-village')?.value
        });
        isEditingProfile = false;
        showToast(t('profileUpdatedToast'));
        renderCurrentRoute({ skipFetch: true });
      } catch (err) {
        if (errEl) {
          errEl.textContent = mapAuthError(err);
          errEl.hidden = false;
        }
      }
    });
  }

  if (path === '/admin') {
    document.querySelectorAll('.admin-complaint-form').forEach((form) => {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(form);
        try {
          await updateComplaintStatus({
            complaintId: form.dataset.complaintId,
            status: fd.get('status'),
            remark: fd.get('remark')
          });
          adminState.loaded = false;
          showToast(t('adminStatusSavedToast'));
          renderCurrentRoute();
        } catch (err) {
          showToast(mapAuthError(err));
        }
      });
    });

    document.getElementById('admin-add-ann-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      await saveAnnouncement({
        type: fd.get('type'),
        title_en: fd.get('title_en'),
        title_ta: fd.get('title_ta'),
        body_en: fd.get('body_en'),
        body_ta: fd.get('body_ta')
      });
      annState.loaded = false;
      adminState.loaded = false;
      showToast(t('adminSavedToast'));
      renderCurrentRoute();
    });

    document.getElementById('admin-add-work-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      await saveWork({
        category: fd.get('category'),
        title_en: fd.get('title_en'),
        village_en: fd.get('village_en'),
        progress: Number(fd.get('progress'))
      });
      worksState.loaded = false;
      adminState.loaded = false;
      showToast(t('adminSavedToast'));
      renderCurrentRoute();
    });

    document.getElementById('admin-add-scheme-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      await saveScheme({
        level: fd.get('level'),
        name_en: fd.get('name_en'),
        name_ta: fd.get('name_ta'),
        official_url: fd.get('official_url')
      });
      schemesState.loaded = false;
      adminState.loaded = false;
      showToast(t('adminSavedToast'));
      renderCurrentRoute();
    });
  }
}

// ---------- Offline Status ----------
function updateOfflineBanner() {
  offlineBannerEl.textContent = t('offlineMsg');
  offlineBannerEl.hidden = navigator.onLine;
}

// ---------- Global Delegated Clicks ----------
document.addEventListener('click', async (event) => {
  const langTarget = event.target.closest('[data-set-lang]');
  if (langTarget) {
    setLang(langTarget.dataset.setLang);
    updateOfflineBanner();
    renderCurrentRoute({ skipFetch: true });
    showToast(t('langSwitchedToast'));
    return;
  }

  const catBtn = event.target.closest('[data-select-category]');
  if (catBtn) {
    complaintFormState.category = catBtn.dataset.selectCategory;
    renderCurrentRoute({ skipFetch: true });
    return;
  }

  const schemeTab = event.target.closest('[data-scheme-tab]');
  if (schemeTab) {
    schemesState.tab = schemeTab.dataset.schemeTab;
    schemesState.selectedId = null;
    renderCurrentRoute({ skipFetch: true });
    return;
  }

  const annFilter = event.target.closest('[data-ann-filter]');
  if (annFilter) {
    annState.filter = annFilter.dataset.annFilter;
    renderCurrentRoute({ skipFetch: true });
    return;
  }

  const workFilter = event.target.closest('[data-work-filter]');
  if (workFilter) {
    worksState.filter = workFilter.dataset.workFilter;
    renderCurrentRoute({ skipFetch: true });
    return;
  }

  const adminTab = event.target.closest('[data-admin-tab]');
  if (adminTab) {
    adminState.tab = adminTab.dataset.adminTab;
    renderCurrentRoute({ skipFetch: true });
    return;
  }

  const adminStFilter = event.target.closest('[data-admin-status-filter]');
  if (adminStFilter) {
    adminState.statusFilter = adminStFilter.dataset.adminStatusFilter;
    renderCurrentRoute({ skipFetch: true });
    return;
  }

  const aiChip = event.target.closest('[data-ai-chip]');
  if (aiChip) {
    sendAssistantQuery(aiChip.dataset.aiChip);
    return;
  }

  const delAnn = event.target.closest('[data-del-ann]');
  if (delAnn) {
    await deleteAnnouncement(delAnn.dataset.delAnn);
    annState.loaded = false;
    adminState.loaded = false;
    showToast(t('adminDeletedToast'));
    renderCurrentRoute();
    return;
  }

  const delWork = event.target.closest('[data-del-work]');
  if (delWork) {
    await deleteWork(delWork.dataset.delWork);
    worksState.loaded = false;
    adminState.loaded = false;
    showToast(t('adminDeletedToast'));
    renderCurrentRoute();
    return;
  }

  const delScheme = event.target.closest('[data-del-scheme]');
  if (delScheme) {
    await deleteScheme(delScheme.dataset.delScheme);
    schemesState.loaded = false;
    adminState.loaded = false;
    showToast(t('adminDeletedToast'));
    renderCurrentRoute();
    return;
  }

  const actionEl = event.target.closest('[data-action]');
  if (!actionEl) return;

  const action = actionEl.dataset.action;
  if (action === 'toggle-lang') {
    toggleLang();
    updateOfflineBanner();
    renderCurrentRoute({ skipFetch: true });
    showToast(t('langSwitchedToast'));
  } else if (action === 'go-back') {
    window.location.hash = actionEl.dataset.fallback || '#/home';
  } else if (action === 'start-demo-otp') {
    handleSendOtp(document.getElementById('login-mobile')?.value || '9876543210', true);
  } else if (action === 'change-phone') {
    stopResendCountdown();
    loginFlow.step = 'phone';
    loginFlow.error = '';
    renderCurrentRoute({ skipFetch: true });
  } else if (action === 'resend-otp' && loginFlow.resendSeconds <= 0) {
    handleSendOtp(loginFlow.mobile, loginFlow.useDemo);
  } else if (action === 'edit-profile') {
    isEditingProfile = true;
    renderCurrentRoute({ skipFetch: true });
  } else if (action === 'cancel-edit') {
    isEditingProfile = false;
    renderCurrentRoute({ skipFetch: true });
  } else if (action === 'remove-photo') {
    complaintFormState.photo = null;
    renderCurrentRoute({ skipFetch: true });
  } else if (action === 'copy-complaint-id') {
    try {
      await navigator.clipboard.writeText(actionEl.dataset.id);
      showToast(t('idCopiedToast'));
    } catch {
      showToast(actionEl.dataset.id);
    }
  } else if (action === 'track-id-now') {
    const id = actionEl.dataset.id;
    complaintFormState.successRecord = null;
    window.location.hash = '#/track-complaint';
    runTrackSearch(id);
  } else if (action === 'new-complaint-again') {
    complaintFormState.successRecord = null;
    complaintFormState.error = '';
    renderCurrentRoute({ skipFetch: true });
  } else if (action === 'open-scheme') {
    schemesState.selectedId = actionEl.dataset.id;
    renderCurrentRoute({ skipFetch: true });
  } else if (action === 'close-scheme') {
    schemesState.selectedId = null;
    renderCurrentRoute({ skipFetch: true });
  } else if (action === 'unlock-demo-admin') {
    enableDemoAdmin();
    adminState.loaded = false;
    renderCurrentRoute();
  } else if (action === 'install-pwa' && deferredInstallPrompt) {
    deferredInstallPrompt.prompt();
    deferredInstallPrompt = null;
    renderCurrentRoute({ skipFetch: true });
  } else if (action === 'logout') {
    if (!window.confirm(t('logoutConfirm'))) return;
    await signOut();
    loginFlow.step = 'phone';
    loginFlow.mobile = '';
    showToast(t('loggedOutToast'));
    window.location.hash = '#/login';
  }
});

window.addEventListener('hashchange', () => renderCurrentRoute());
window.addEventListener('online', updateOfflineBanner);
window.addEventListener('offline', updateOfflineBanner);
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
});

// ---------- Register Service Worker (PWA) ----------
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => undefined);
  });
}

// ---------- Startup ----------
setLang(getLang());
updateOfflineBanner();
if (!window.location.hash) {
  window.location.replace('#/home');
}
renderCurrentRoute();

onAuthChange(() => {
  const path = getCurrentPath();
  if (path === '/home' || path === '/' || path === '/profile') {
    renderCurrentRoute({ skipFetch: true });
  }
});

initAuth();
