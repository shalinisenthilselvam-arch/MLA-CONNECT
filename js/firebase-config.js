// ============================================================================
// MLA CONNECT — Firebase Client Configuration (Modular SDK v10, no build step)
//
// IMPORTANT SECURITY RULES:
// 1. Copy only your Web App firebaseConfig from:
//    Firebase Console → Project Settings → Your apps → Web app (</>)
// 2. NEVER put secret AI API keys (Gemini/OpenAI) or service account JSON here.
// 3. Protect all data with Firestore Security Rules (firestore.rules).
// ============================================================================

import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import { getAuth } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import { getFirestore } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';

export const FIREBASE_CONFIG = {
  apiKey: 'YOUR_FIREBASE_API_KEY',
  authDomain: 'YOUR_PROJECT_ID.firebaseapp.com',
  projectId: 'YOUR_PROJECT_ID',
  storageBucket: 'YOUR_PROJECT_ID.appspot.com',
  messagingSenderId: 'YOUR_MESSAGING_SENDER_ID',
  appId: 'YOUR_APP_ID'
};

/**
 * Returns true only when real Firebase Web App config values are pasted above.
 */
export function isFirebaseConfigured() {
  const { apiKey, projectId, appId } = FIREBASE_CONFIG;
  return (
    typeof apiKey === 'string' &&
    typeof projectId === 'string' &&
    typeof appId === 'string' &&
    apiKey.length > 10 &&
    !apiKey.includes('YOUR_FIREBASE_API_KEY') &&
    !projectId.includes('YOUR_PROJECT_ID') &&
    !appId.includes('YOUR_APP_ID')
  );
}

const app = isFirebaseConfigured() ? initializeApp(FIREBASE_CONFIG) : null;

export const auth = app ? getAuth(app) : null;
export const db = app ? getFirestore(app) : null;
