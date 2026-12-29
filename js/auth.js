// ============================================================================
// MLA CONNECT — Authentication & Citizen Profile Module (Firebase)
// Uses Firebase Phone Auth (OTP) + Firestore `users/{uid}` collection.
// When Firebase config is not yet set, an explicit Local Test Mode
// (clearly marked DEMO, sample OTP: 123456) lets you test the full flow.
// ============================================================================

import {
  RecaptchaVerifier,
  signInWithPhoneNumber,
  onAuthStateChanged,
  signOut as firebaseSignOut
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  serverTimestamp
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
import { auth, db, isFirebaseConfigured } from './firebase-config.js';

const DEMO_STORAGE_KEY = 'mla_connect_demo_profile';
const DEMO_OTP = '123456';

let authState = {
  ready: false,
  mode: isFirebaseConfigured() ? 'firebase' : 'none', // 'firebase' | 'demo' | 'none'
  user: null,
  profile: null
};

let recaptchaVerifier = null;
let confirmationResult = null;
const listeners = new Set();

function notifyListeners() {
  for (const fn of listeners) {
    fn(getAuthState());
  }
}

export function onAuthChange(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getAuthState() {
  return { ...authState };
}

export function isSignedIn() {
  return Boolean(authState.user);
}

export function isDemoMode() {
  return authState.mode === 'demo';
}

export function isAdminUser() {
  return authState.profile?.role === 'admin';
}

// ---------- Validation Helpers ----------
export function normalizeMobile(raw) {
  return String(raw || '').replace(/\D/g, '').slice(0, 10);
}

export function isValidIndianMobile(raw) {
  return /^[6-9]\d{9}$/.test(normalizeMobile(raw));
}

export function isValidOtp(raw) {
  return /^\d{6}$/.test(String(raw || '').trim());
}

export function toE164IndianMobile(raw) {
  return `+91${normalizeMobile(raw)}`;
}

export function formatIndianMobile(e164OrDigits) {
  const digits = String(e164OrDigits || '').replace(/\D/g, '');
  const local = digits.length > 10 ? digits.slice(-10) : digits;
  if (local.length !== 10) return e164OrDigits || '';
  return `+91 ${local.slice(0, 5)} ${local.slice(5)}`;
}

// ---------- Demo Local Storage Helpers ----------
function readDemoProfile() {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.mobile) return parsed;
  } catch {
    // Ignore storage errors
  }
  return null;
}

function writeDemoProfile(profile) {
  try {
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage errors
  }
}

function clearDemoProfile() {
  try {
    localStorage.removeItem(DEMO_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

// ---------- Firestore Profile Fetch ----------
async function fetchFirestoreProfile(uid) {
  const snap = await getDoc(doc(db, 'users', uid));
  if (!snap.exists()) return null;
  return { id: snap.id, ...snap.data() };
}

function ensureRecaptcha() {
  if (!recaptchaVerifier && auth) {
    let container = document.getElementById('recaptcha-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'recaptcha-container';
      document.body.appendChild(container);
    }
    recaptchaVerifier = new RecaptchaVerifier(auth, container, { size: 'invisible' });
  }
  return recaptchaVerifier;
}

// ---------- Initialization ----------
export async function initAuth() {
  if (!isFirebaseConfigured()) {
    const demo = readDemoProfile();
    authState = {
      ready: true,
      mode: demo ? 'demo' : 'none',
      user: demo ? { id: demo.id, uid: demo.id, phoneNumber: demo.mobile } : null,
      profile: demo || null
    };
    notifyListeners();
    return getAuthState();
  }

  return new Promise((resolve) => {
    let resolved = false;
    onAuthStateChanged(auth, async (fbUser) => {
      let profile = null;
      if (fbUser) {
        try {
          profile = await fetchFirestoreProfile(fbUser.uid);
        } catch {
          profile = null;
        }
      }
      authState = {
        ready: true,
        mode: 'firebase',
        user: fbUser ? { id: fbUser.uid, uid: fbUser.uid, phoneNumber: fbUser.phoneNumber } : null,
        profile
      };
      notifyListeners();
      if (!resolved) {
        resolved = true;
        resolve(getAuthState());
      }
    });
  });
}

// ---------- OTP Sign-In & Verification ----------
export async function sendOtp(mobileRaw, { useDemo = false } = {}) {
  const mobile10 = normalizeMobile(mobileRaw);
  if (!isValidIndianMobile(mobile10)) {
    throw new Error('INVALID_MOBILE');
  }

  const phone = toE164IndianMobile(mobile10);

  if (!isFirebaseConfigured()) {
    if (!useDemo) {
      throw new Error('FIREBASE_NOT_CONFIGURED');
    }
    return { mode: 'demo', phone, testOtpHint: DEMO_OTP };
  }

  const verifier = ensureRecaptcha();
  confirmationResult = await signInWithPhoneNumber(auth, phone, verifier);
  return { mode: 'firebase', phone };
}

export async function verifyOtp(mobileRaw, otpRaw, { useDemo = false } = {}) {
  const mobile10 = normalizeMobile(mobileRaw);
  const token = String(otpRaw || '').trim();

  if (!isValidIndianMobile(mobile10)) throw new Error('INVALID_MOBILE');
  if (!isValidOtp(token)) throw new Error('INVALID_OTP');

  const phone = toE164IndianMobile(mobile10);

  if (!isFirebaseConfigured()) {
    if (!useDemo) throw new Error('FIREBASE_NOT_CONFIGURED');
    if (token !== DEMO_OTP) throw new Error('WRONG_DEMO_OTP');

    const existing = readDemoProfile();
    const hasMatchingProfile = existing && existing.mobile === phone;
    const demoId = hasMatchingProfile ? existing.id : `demo-${mobile10}`;
    const demoUser = { id: demoId, uid: demoId, phoneNumber: phone };

    authState = {
      ready: true,
      mode: 'demo',
      user: demoUser,
      profile: hasMatchingProfile ? existing : null
    };
    notifyListeners();
    return { isNewUser: !hasMatchingProfile, user: demoUser, profile: authState.profile };
  }

  if (!confirmationResult) throw new Error('OTP_EXPIRED');
  const credential = await confirmationResult.confirm(token);
  const fbUser = credential.user;
  const profile = await fetchFirestoreProfile(fbUser.uid);

  authState = {
    ready: true,
    mode: 'firebase',
    user: { id: fbUser.uid, uid: fbUser.uid, phoneNumber: fbUser.phoneNumber },
    profile
  };
  notifyListeners();
  return { isNewUser: !profile, user: authState.user, profile };
}

// ---------- Profile Create & Update ----------
export async function createProfile({ name, village, mobileRaw }) {
  const cleanName = String(name || '').trim();
  const cleanVillage = String(village || '').trim();
  const phone = authState.user?.phoneNumber || toE164IndianMobile(mobileRaw);

  if (cleanName.length < 2) throw new Error('INVALID_NAME');
  if (cleanVillage.length < 2) throw new Error('INVALID_VILLAGE');
  if (!authState.user) throw new Error('NOT_SIGNED_IN');

  if (authState.mode === 'demo' || !isFirebaseConfigured()) {
    const profile = {
      id: authState.user.uid,
      name: cleanName,
      mobile: phone,
      village: cleanVillage,
      role: 'citizen',
      createdAt: new Date().toISOString()
    };
    writeDemoProfile(profile);
    authState = { ...authState, mode: 'demo', profile };
    notifyListeners();
    return profile;
  }

  const ref = doc(db, 'users', authState.user.uid);
  await setDoc(ref, {
    name: cleanName,
    mobile: phone,
    village: cleanVillage,
    role: 'citizen', // Enforced by firestore.rules as well
    createdAt: serverTimestamp()
  });

  const saved = { id: authState.user.uid, name: cleanName, mobile: phone, village: cleanVillage, role: 'citizen' };
  authState = { ...authState, profile: saved };
  notifyListeners();
  return saved;
}

export async function updateProfile({ name, village }) {
  const cleanName = String(name || '').trim();
  const cleanVillage = String(village || '').trim();

  if (cleanName.length < 2) throw new Error('INVALID_NAME');
  if (cleanVillage.length < 2) throw new Error('INVALID_VILLAGE');
  if (!authState.user || !authState.profile) throw new Error('NOT_SIGNED_IN');

  if (authState.mode === 'demo' || !isFirebaseConfigured()) {
    const updated = {
      ...authState.profile,
      name: cleanName,
      village: cleanVillage,
      updatedAt: new Date().toISOString()
    };
    writeDemoProfile(updated);
    authState = { ...authState, profile: updated };
    notifyListeners();
    return updated;
  }

  // Note: role is intentionally omitted so citizens can never alter it
  await updateDoc(doc(db, 'users', authState.user.uid), {
    name: cleanName,
    village: cleanVillage
  });

  const updated = { ...authState.profile, name: cleanName, village: cleanVillage };
  authState = { ...authState, profile: updated };
  notifyListeners();
  return updated;
}

// ---------- Sign Out ----------
export async function signOut() {
  if (authState.mode === 'firebase' && auth) {
    await firebaseSignOut(auth);
  }
  confirmationResult = null;
  clearDemoProfile();
  authState = {
    ready: true,
    mode: isFirebaseConfigured() ? 'firebase' : 'none',
    user: null,
    profile: null
  };
  notifyListeners();
}
