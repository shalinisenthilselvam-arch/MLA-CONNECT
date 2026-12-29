// ============================================================================
// MLA CONNECT — Complaints Module (Firebase Firestore)
// - Unique non-overwriting IDs: MLA-2026-XXXXXX (via Firestore transaction)
// - Browser-side photo compression to strictly under 500 KB (512,000 bytes)
// - Photos saved in separate Firestore doc: complaintPhotos/{complaintId}
//   (no Blaze plan / Cloud Storage required!)
// - Falls back cleanly to Local Test Mode when Firebase config is unset.
// ============================================================================

import {
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  collection,
  query,
  where,
  orderBy,
  runTransaction,
  serverTimestamp
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
import { db, isFirebaseConfigured } from './firebase-config.js';
import { getAuthState, isValidIndianMobile, toE164IndianMobile } from './auth.js';

export const COMPLAINT_CATEGORIES = [
  'Road',
  'Water',
  'Street Light',
  'School',
  'Hospital',
  'Sanitation',
  'Other'
];

export const COMPLAINT_STATUSES = ['Pending', 'In Progress', 'Resolved'];

const MAX_PHOTO_BYTES = 500 * 1024;
const DEMO_COMPLAINTS_KEY = 'mla_connect_demo_complaints';
const DEMO_PHOTOS_KEY = 'mla_connect_demo_photos';
const ID_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

// ---------- Timestamp Normalizer ----------
function toIso(val) {
  if (!val) return new Date().toISOString();
  if (typeof val === 'string') return val;
  if (typeof val.toDate === 'function') return val.toDate().toISOString();
  return new Date(val).toISOString();
}

// ---------- Unique Complaint ID Generator ----------
export function generateComplaintId() {
  const arr = new Uint8Array(6);
  crypto.getRandomValues(arr);
  let suffix = '';
  for (let i = 0; i < 6; i += 1) {
    suffix += ID_CHARS[arr[i] % ID_CHARS.length];
  }
  return `MLA-2026-${suffix}`;
}

// ---------- Browser-Side Image Compression (< 500 KB) ----------
export async function compressPhotoUnder500KB(file) {
  if (!file || !file.type.startsWith('image/')) {
    throw new Error('INVALID_PHOTO');
  }

  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('PHOTO_READ_FAILED'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('PHOTO_LOAD_FAILED'));
    image.src = dataUrl;
  });

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');

  let maxDim = 1024;
  let quality = 0.82;
  let compressed = '';
  let sizeBytes = Infinity;

  for (let attempt = 0; attempt < 8; attempt += 1) {
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    compressed = canvas.toDataURL('image/jpeg', quality);
    const base64Part = compressed.split(',')[1] || '';
    sizeBytes = Math.ceil((base64Part.length * 3) / 4);

    if (sizeBytes <= MAX_PHOTO_BYTES) {
      return { dataUrl: compressed, sizeBytes, kb: Math.max(1, Math.round(sizeBytes / 1024)) };
    }

    if (quality > 0.45) {
      quality -= 0.12;
    } else {
      maxDim = Math.round(maxDim * 0.78);
    }
  }

  throw new Error('PHOTO_TOO_LARGE');
}

// ---------- Demo Local Storage Helpers ----------
function seedDemoComplaints() {
  const now = new Date();
  const daysAgo = (d) => new Date(now.getTime() - d * 86400000).toISOString();
  return [
    {
      complaint_id: 'MLA-2026-DEMO42',
      uid: 'sample-citizen',
      name: 'Sample Citizen',
      mobile: '+919876543210',
      village: 'Sample Village (Ward 12)',
      category: 'Road',
      description: 'SAMPLE: Potholes near main bus stop causing waterlogging after rain.',
      status: 'In Progress',
      has_photo: false,
      is_sample: true,
      created_at: daysAgo(3),
      updated_at: daysAgo(1),
      history: [
        { status: 'Pending', remark: 'SAMPLE: Complaint received by constituency office.', created_at: daysAgo(3) },
        { status: 'In Progress', remark: 'SAMPLE: Site inspection completed. Repair work scheduled.', created_at: daysAgo(1) }
      ]
    }
  ];
}

function readDemoComplaints() {
  try {
    const raw = localStorage.getItem(DEMO_COMPLAINTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Ignore storage errors
  }
  const seeded = seedDemoComplaints();
  writeDemoComplaints(seeded);
  return seeded;
}

function writeDemoComplaints(list) {
  try {
    localStorage.setItem(DEMO_COMPLAINTS_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage errors
  }
}

function readDemoPhotos() {
  try {
    return JSON.parse(localStorage.getItem(DEMO_PHOTOS_KEY) || '{}');
  } catch {
    return {};
  }
}

function writeDemoPhoto(complaintId, dataUrl) {
  try {
    const map = readDemoPhotos();
    map[complaintId] = dataUrl;
    localStorage.setItem(DEMO_PHOTOS_KEY, JSON.stringify(map));
  } catch {
    // Ignore quota errors in demo mode
  }
}

function mapDocToComplaint(id, data) {
  return {
    complaint_id: id,
    uid: data.uid,
    name: data.name,
    mobile: data.mobile,
    village: data.village,
    category: data.category,
    description: data.description,
    status: data.status,
    has_photo: Boolean(data.hasPhoto),
    created_at: toIso(data.createdAt),
    updated_at: toIso(data.updatedAt)
  };
}

// ---------- Public API ----------
export async function submitComplaint({ name, mobile, village, category, description, photo }) {
  const cleanName = String(name || '').trim();
  const cleanVillage = String(village || '').trim();
  const cleanDesc = String(description || '').trim();

  if (cleanName.length < 2) throw new Error('INVALID_NAME');
  if (!isValidIndianMobile(mobile)) throw new Error('INVALID_MOBILE');
  if (cleanVillage.length < 2) throw new Error('INVALID_VILLAGE');
  if (!COMPLAINT_CATEGORIES.includes(category)) throw new Error('INVALID_CATEGORY');
  if (cleanDesc.length < 10) throw new Error('INVALID_DESCRIPTION');

  const phone = toE164IndianMobile(mobile);
  const { user, mode } = getAuthState();

  if (!isFirebaseConfigured() || mode === 'demo') {
    const list = readDemoComplaints();
    let complaintId = generateComplaintId();
    while (list.some((item) => item.complaint_id === complaintId)) {
      complaintId = generateComplaintId();
    }
    const now = new Date().toISOString();
    const record = {
      complaint_id: complaintId,
      uid: user?.uid || 'guest-demo',
      name: cleanName,
      mobile: phone,
      village: cleanVillage,
      category,
      description: cleanDesc,
      status: 'Pending',
      has_photo: Boolean(photo?.dataUrl),
      created_at: now,
      updated_at: now,
      history: [{ status: 'Pending', remark: 'Complaint registered and awaiting office review.', created_at: now }]
    };
    if (photo?.dataUrl) writeDemoPhoto(complaintId, photo.dataUrl);
    list.unshift(record);
    writeDemoComplaints(list);
    return record;
  }

  if (!user) throw new Error('NOT_SIGNED_IN');

  // Use a Firestore transaction so an existing complaintId is NEVER overwritten
  let complaintId = null;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const candidate = generateComplaintId();
    const compRef = doc(db, 'complaints', candidate);
    try {
      await runTransaction(db, async (tx) => {
        const snap = await tx.get(compRef);
        if (snap.exists()) throw new Error('COLLISION');
        tx.set(compRef, {
          uid: user.uid,
          name: cleanName,
          mobile: phone,
          village: cleanVillage,
          category,
          description: cleanDesc,
          status: 'Pending',
          hasPhoto: Boolean(photo?.dataUrl),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      });
      complaintId = candidate;
      break;
    } catch (err) {
      if (err.message !== 'COLLISION') throw err;
    }
  }

  if (!complaintId) throw new Error('ID_GENERATION_FAILED');

  // Add initial history subcollection entry
  await addDoc(collection(db, 'complaints', complaintId, 'history'), {
    status: 'Pending',
    remark: 'Complaint registered and awaiting office review.',
    date: serverTimestamp()
  });

  // Save compressed photo in separate complaintPhotos/{complaintId} doc
  if (photo?.dataUrl && photo?.sizeBytes) {
    await setDoc(doc(db, 'complaintPhotos', complaintId), {
      uid: user.uid,
      image: photo.dataUrl,
      sizeBytes: photo.sizeBytes,
      createdAt: serverTimestamp()
    });
  }

  const now = new Date().toISOString();
  return {
    complaint_id: complaintId,
    uid: user.uid,
    name: cleanName,
    mobile: phone,
    village: cleanVillage,
    category,
    description: cleanDesc,
    status: 'Pending',
    has_photo: Boolean(photo?.dataUrl),
    created_at: now,
    updated_at: now
  };
}

export async function trackComplaintById(rawId) {
  const id = String(rawId || '').trim().toUpperCase();
  if (!id) return null;

  const { mode } = getAuthState();
  if (!isFirebaseConfigured() || mode === 'demo') {
    const list = readDemoComplaints();
    const found = list.find((c) => c.complaint_id.toUpperCase() === id);
    if (!found) return null;
    const photos = readDemoPhotos();
    return { ...found, photo_data_url: photos[found.complaint_id] || null };
  }

  const snap = await getDoc(doc(db, 'complaints', id));
  if (!snap.exists()) return null;

  const mapped = mapDocToComplaint(snap.id, snap.data());

  const histQuery = query(collection(db, 'complaints', id, 'history'), orderBy('date', 'asc'));
  const histSnap = await getDocs(histQuery);
  const history = histSnap.docs.map((d) => {
    const h = d.data();
    return { status: h.status, remark: h.remark, created_at: toIso(h.date) };
  });

  let photoUrl = null;
  if (mapped.has_photo) {
    const photoSnap = await getDoc(doc(db, 'complaintPhotos', id));
    if (photoSnap.exists()) photoUrl = photoSnap.data().image || null;
  }

  return { ...mapped, history, photo_data_url: photoUrl };
}

export async function listMyComplaints() {
  const { user, mode } = getAuthState();
  if (!isFirebaseConfigured() || mode === 'demo') {
    const list = readDemoComplaints();
    if (!user) return list.filter((c) => c.is_sample);
    return list.filter((c) => c.uid === user.uid || c.is_sample);
  }

  if (!user) return [];
  const q = query(collection(db, 'complaints'), where('uid', '==', user.uid));
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => mapDocToComplaint(d.id, d.data()))
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
}

export async function listAllComplaints({ status = 'All', category = 'All' } = {}) {
  const { mode } = getAuthState();
  let rows = [];

  if (!isFirebaseConfigured() || mode === 'demo') {
    rows = readDemoComplaints();
  } else {
    const snap = await getDocs(collection(db, 'complaints'));
    rows = snap.docs
      .map((d) => mapDocToComplaint(d.id, d.data()))
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  }

  return rows.filter((c) => {
    const matchStatus = status === 'All' || c.status === status;
    const matchCat = category === 'All' || c.category === category;
    return matchStatus && matchCat;
  });
}

export async function updateComplaintStatus({ complaintId, status, remark }) {
  const cleanRemark = String(remark || '').trim();
  if (!COMPLAINT_STATUSES.includes(status)) throw new Error('INVALID_STATUS');
  if (cleanRemark.length < 3) throw new Error('INVALID_REMARK');

  const { mode } = getAuthState();
  if (!isFirebaseConfigured() || mode === 'demo') {
    const list = readDemoComplaints();
    const idx = list.findIndex((c) => c.complaint_id === complaintId);
    if (idx === -1) throw new Error('NOT_FOUND');

    const now = new Date().toISOString();
    list[idx].status = status;
    list[idx].updated_at = now;
    list[idx].history = Array.isArray(list[idx].history) ? list[idx].history : [];
    list[idx].history.push({ status, remark: cleanRemark, created_at: now });
    writeDemoComplaints(list);
    return list[idx];
  }

  await updateDoc(doc(db, 'complaints', complaintId), {
    status,
    updatedAt: serverTimestamp()
  });

  await addDoc(collection(db, 'complaints', complaintId, 'history'), {
    status,
    remark: cleanRemark,
    date: serverTimestamp()
  });

  return { complaint_id: complaintId, status };
}
