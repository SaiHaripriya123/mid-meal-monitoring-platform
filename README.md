# Mid-Meal Monitoring Platform (National MDM Portal)

> **Academic Portfolio Prototype Notice:** This repository is an **academic portfolio prototype** built to demonstrate role-based web application workflows, local/cloud state synchronization patterns, and analytics dashboards. It is **not** production-ready and is not affiliated with any live government portal.

---

## Project Overview

The **Mid-Meal Monitoring Platform** is a full-stack web prototype designed for tracking daily school Mid-Day Meal (MDM) operations and district-level supervisory reviews. It supports two user roles:

1. **School Headmaster / Principal (`school`)** — Logs daily meals against a mandated weekly schedule, tracks commodity stock, records local expenses and cook-helper wage vouchers, uploads meal evidence photos, files grievance tickets, and generates printable/CSV reports.
2. **District Education Officer (`officer` / DEO)** — Monitors participating schools across the district, reviews and sanctions pending expense vouchers, resolves grievance tickets, and inspects district-wide metrics.

---

## Features

### School HM Portal
- **Context-Aware Dashboard**: Summary KPIs, low-stock indicators, and interactive nutritional & operational charts powered by **Chart.js**.
- **Daily Meal Logging & Menu Compliance**:
  - Displays the Monday–Saturday government-mandated weekly menu schedule (including rice, dal, egg/veg curries, ragi jaava, sweet pongal, and 25g peanut-jaggery chikki).
  - Auto-fills the mandated recipe based on the selected date and validates submissions against that day's required menu (blocking Sunday holiday entries or mismatched menus).
  - Automatically deducts 150g of rice per served student from the school's inventory.
- **Stock Inventory Ledger**: Tracks government-allotted and locally purchased commodities with low-stock threshold alerts.
- **Expenses & Helper Wages Ledger**: Logs local procurement bills and cook-cum-helper wage vouchers with status tracking (`Pending Supervisory Sanction` / `Sanctioned & Disbursed to Bank`).
- **Evidence Gallery**: Supports uploading meal verification photos (stored as data URLs in the prototype dataset).
- **Grievance Tickets**: Submits categorized tickets (including *Stock Delay*, *Hygienic Concern*, *Food Hygiene*, *Infrastructure Maintenance*, and *Helper/Salary Overdue*) and views officer responses.
- **Auditable Reports**: Printable report formatting and CSV export for school records.

### District DEO Portal
- **District Monitor**: Consolidated view of schools, attendance/stock statuses, and grievance counts.
- **Expense Sanctioning**: Approve pending school procurement expenses.
- **Grievance Resolution Desk**: Review and post resolution responses on school-submitted tickets.

---

## Technologies Used

- **Frontend**: HTML5, CSS3, Vanilla JavaScript (`html-project/app.js`), Tailwind CSS, Chart.js, Lucide Icons
- **Backend**: Node.js, Express, TypeScript (`server.ts`), Vite (dev middleware), esbuild (production server bundle)
- **Storage & Optional Cloud Sync**:
  - Local JSON persistence (`mdm-database.json`) + browser `localStorage` fallback
  - Optional Firebase Firestore SDK integration (`firebase` package) when configured with valid credentials and security rules

---

## Project Folder Structure

```text
.
├── html-project/
│   ├── index.html                   # Single-page portal markup (Login, HM & DEO views)
│   ├── app.js                       # Client state, charts, menu validation, API sync
│   ├── styles.css                   # Custom typography, animations, and print styles
│   └── README.md                    # Frontend directory notes
├── server.ts                        # Express server, auth/session routes, local & optional Firestore persistence
├── firebase-applet-config.example.json  # Example Firebase web configuration template (placeholders)
├── firebase-applet-config.json      # Placeholder Firebase config (replace locally only if enabling Firestore)
├── firebase-blueprint.json          # Reference schema blueprint for Firestore document structure
├── firestore.rules                  # Default-deny Firestore security rules
├── mdm-database.json                # Local starter operational dataset (sanitized; gitignored for runtime)
├── .env.example                     # Example environment variables
├── package.json                     # Project scripts and dependencies
├── tsconfig.json                    # TypeScript configuration
└── vite.config.ts                   # Vite build configuration
```

---

## Setup Instructions

### Prerequisites
- **Node.js** (v18+ recommended)
- **npm**

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables (Optional)
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```
- `APP_URL`: Optional origin allowlist URL for CORS (defaults to `http://localhost:3000`).
- `DEMO_PASSWORD`: Optional local password for pre-seeded demo usernames (`GOV15`, `DEO303`, etc.). Leave empty if you prefer registering new accounts via the **Create Account** tab.

### 3. Run Locally
```bash
npm run dev
```
Open `http://localhost:3000` in your browser.

### 4. Authentication Usage
- **Recommended**: Click **Create Account** in the login card to register a new School HM or District DEO account with your own password (hashed with `scrypt` on the server).
- **Pre-seeded Demo Accounts**: If you set `DEMO_PASSWORD` in `.env`, you can click **Fill Demo Username** on the login screen and enter your configured `DEMO_PASSWORD`.

### 5. Build for Local Production Test
```bash
npm run build
npm start
```

---

## Firebase Configuration (Optional)

By default, this repository runs with **local JSON persistence (`mdm-database.json`)** and has **no active Firebase connection**.

1. `firebase-applet-config.json` and `firebase-applet-config.example.json` contain placeholder values (`YOUR_FIREBASE_*`).
2. `firestore.rules` is configured with **safe default-deny rules** (`allow read, write: if false;`).
3. **Cloud Firestore sync will not work out of the box.** To enable Firebase in your own project:
   - Create your own Firebase project and Firestore database in the Firebase Console.
   - Copy `firebase-applet-config.example.json` to `firebase-applet-config.local.json` (which is listed in `.gitignore`) and fill in your Firebase project details.
   - Implement **Firebase Authentication** and replace the default-deny rules in `firestore.rules` with proper role-based access control rules before deploying rules to your Firebase project.

---

## Known Limitations

- **Academic Portfolio Prototype**: Intended for educational demonstration and UI/workflow evaluation; **not suitable for production deployment** without further hardening.
- **Firestore Disabled by Default**: `firestore.rules` uses `allow read, write: if false;` and no live Firebase project is connected. Real Firebase Authentication and granular Firestore rules must be implemented before enabling cloud sync.
- **Custom Session Auth**: The Express server uses custom `scrypt` password hashing and HMAC-signed session tokens (`mdm_session` cookie / `Bearer` token) against a single-file JSON store (`mdm-database.json`) rather than a production database (e.g., PostgreSQL) or Firebase Auth.
- **Single-Document Cloud Shape**: When Firestore is enabled, `server.ts` reads/writes a single document (`/mdm_cloud/database`), which is subject to Firestore's 1 MiB document size limit and is not scalable for multi-district production traffic.
- **Base64 Photo Storage**: Uploaded evidence photos and wage voucher images are stored as Base64 data URLs inside JSON/localStorage, which limits capacity compared to dedicated object storage (e.g., Cloud Storage / S3).
- **Offline Fallback Mode**: Opening `html-project/index.html` directly without the Express backend relies on browser `localStorage` and client-side salted SHA-256 hashes, which are scoped only to that browser.
