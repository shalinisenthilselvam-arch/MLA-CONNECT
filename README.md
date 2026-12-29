# MLA CONNECT — Your Constituency, Your Voice

Mobile-first, bilingual (**Tamil & English**) citizen portal built with **HTML, CSS, vanilla JavaScript (ES modules)**, **PWA**, and **Firebase** (Authentication + Cloud Firestore + Hosting). No build step required.

> **Demo Mode Ready:** Until you paste your Firebase Web App config into `js/firebase-config.js`, the app runs in a clearly labelled **Local Test Mode** (sample OTP `123456`, browser `localStorage`) so you can immediately test every flow including complaints, photo compression, tracking timelines, and the admin dashboard.

---

## Project Structure

```
mla-connect/
├── index.html              # App shell, fonts, PWA manifest link
├── manifest.json           # Installable PWA manifest
├── sw.js                   # Offline app-shell service worker
├── assets/
│   └── icon.svg            # App icon
├── css/
│   └── style.css           # Design system (360px+, 48px touch targets)
├── js/
│   ├── app.js              # Hash router & all screens (Phases 1–6)
│   ├── i18n.js             # Complete Tamil & English dictionary
│   ├── firebase-config.js  # Firebase Modular SDK config (no secrets)
│   ├── auth.js             # Phone OTP auth & users/{uid} profile CRUD
│   ├── complaints.js       # Unique ID tx, <500 KB photo compression, tracking
│   ├── content.js          # Schemes, announcements, works, messages
│   ├── assistant.js        # Local bilingual FAQ assistant (politically neutral)
│   └── admin.js            # Staff admin portal state & helpers
├── firestore.rules         # Strict Cloud Firestore security rules
└── README.md               # This guide
```

---

## 1. Run Locally (Zero Build Step)

Because ES modules require HTTP, serve the folder instead of double-clicking `index.html`:

- **VS Code:** Install **Live Server**, right-click `index.html` → **Open with Live Server**.
- **Or with Node/Python:** Run `npx serve` or `python -m http.server 8000` and open `http://localhost:8000`.

Open DevTools → Device Toolbar → **360 × 740** to test mobile layout.

---

## 2. Connect Firebase (Auth + Cloud Firestore)

1. Go to the [Firebase Console](https://console.firebase.google.com/) and create a project (e.g., `mla-connect`).
2. Add a **Web App (`</>`)**, copy the `firebaseConfig` object, and paste it into `js/firebase-config.js`.
3. Open **Build → Authentication → Sign-in method**:
   - Enable **Phone**.
   - Under **Phone numbers for testing**, add a test number such as `+91 9876543210` with OTP `123456` so you pay **₹0** for SMS during development.
4. Open **Build → Firestore Database → Create database**.
5. Open the **Rules** tab, paste the full contents of **`firestore.rules`**, and click **Publish**.

### Promote a Staff Member to Admin
After the staff member signs in once with their mobile OTP:
1. Open **Firestore Database → `users`**.
2. Find their document (`{uid}`) and change `role` from `"citizen"` to `"admin"`.

Citizens can **never** set or change their own `role` — enforced by `firestore.rules`.

> **Tip (No Blaze Plan Needed for Photos):** Complaint photos are compressed in the browser to under **500 KB** and stored in a separate Firestore document `complaintPhotos/{complaintId}`, avoiding the need for Cloud Storage billing during development.

---

## 3. Replace Placeholders Before Launch

- **Constituency name:** Update `constituencyLabel` in `js/i18n.js`.
- **MLA details:** Update `MLA_OFFICE_INFO` in `js/content.js` and the placeholder strings (`mlaNamePlaceholder`, `mlaAddressPlaceholder`, etc.) in `js/i18n.js`.
- **Schemes:** All schemes currently show `"To be verified"` with official `.gov.in` links. Verify eligibility, documents, and steps from official portals before editing.
- **Announcements & Works:** Replace `SAMPLE` records using the **Staff Admin Portal** (`Profile → Staff Admin Portal`).

---

## 4. Deploy to Firebase Hosting

```bash
npm install -g firebase-tools
firebase login
firebase init hosting   # choose public directory "." and single-page app: No
firebase deploy
```

HTTPS is enabled automatically by Firebase Hosting, unlocking the **PWA install prompt** and **service worker**.

---

## 5. Security Checklist

- ✅ No secret AI API keys or service account JSON in frontend code.
- ✅ All user-entered text is escaped with `escapeHtml()` before rendering.
- ✅ `firestore.rules` enforces:
  - Citizens read/create only their own profile, complaints, photos, and messages.
  - Citizens cannot set or change their own `role`.
  - Unique `complaintId` can **never** overwrite an existing complaint (enforced by both Firestore transaction and `!exists(...)` rule).
  - Only admins update complaint statuses, post remarks, or edit public content.
- ✅ AI Assistant stays strictly politically neutral and answers only from verified app data/FAQs.
