// ============================================================================
// MLA CONNECT — Admin State & Helper Module (Firebase)
// Handles Demo Staff Preview toggle (only when Firebase is not configured)
// and re-exports complaint/content CRUD helpers used by the Admin dashboard.
// Real security is ALWAYS enforced by Firestore Security Rules (firestore.rules).
// ============================================================================

import { isFirebaseConfigured } from './firebase-config.js';
import { isAdminUser } from './auth.js';

let demoAdminUnlocked = false;

export function canAccessAdmin() {
  if (isFirebaseConfigured()) {
    return isAdminUser();
  }
  return demoAdminUnlocked;
}

export function enableDemoAdmin() {
  if (!isFirebaseConfigured()) {
    demoAdminUnlocked = true;
  }
}

export function resetDemoAdmin() {
  demoAdminUnlocked = false;
}

export { listAllComplaints, updateComplaintStatus, COMPLAINT_STATUSES, COMPLAINT_CATEGORIES } from './complaints.js';
export {
  listSchemes,
  saveScheme,
  deleteScheme,
  listAnnouncements,
  saveAnnouncement,
  deleteAnnouncement,
  listWorks,
  saveWork,
  deleteWork,
  listMessages,
  ANNOUNCEMENT_TYPES,
  WORK_CATEGORIES
} from './content.js';
