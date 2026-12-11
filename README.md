# Project SEENta: Peer-to-Peer Lost and Found Management System
**Polytechnic University of the Philippines — Biñan Campus**  
*Official Peer-to-Peer Student Property Recovery & Clearinghouse*

- **Live Web App (Vercel):** [https://seenta.vercel.app](https://seenta.vercel.app)
- **Live Backend API (Render):** [https://project-seenta-api.onrender.com/api/status](https://project-seenta-api.onrender.com/api/status)

---

## 🌟 Overview
**Project SEENta** is a secure, decentralized lost and found web platform designed specifically for the students, faculty, and Campus Security / OSA administration of **PUP Biñan Campus** (covering both **Main Campus** and **CITE Campus**).

Unlike legacy physical bulletin boards or fragmented group chats, SEENta empowers students and faculty to recover belongings directly from their peers through a **three-tier recovery protocol**:
1. **Challenge-Response Ownership Verification** — Claimants submit private identifying details, serial numbers, and proof attachments under a Republic Act 10173 Academic Honesty declaration.
2. **Safe-Zone Coordination** — Direct in-app messaging between finder and approved claimant tagged with official Campus Safe-Exchange Zones.
3. **Dual Mutual Turnover Confirmation & Cryptographic Ledger** — Mutual in-person digital acknowledgment generating immutable SHA-256 transaction signatures.

### Key Capabilities
- **Two-Way Automated Matching Engine**: Cross-references newly posted found items and active/unresolved lost reports by category, item name, description, color, and campus location, dispatching in-app and email `MATCH` alerts.
- **Owner-Only Listing Controls**: Students and faculty can delete their own lost item reports and `AvailableForClaim` found item posts; administrators cannot alter or delete student listings.
- **Campus Security / OSA Admin Oversight (`/admin`)**: Dispute arbitration (`Disputed`, `UnderReview`, `Resolved`, `Dismissed`) with resolution notes and picture proofs, 1-click **Mark Reunited** for items turned in to Campus Security, immutable ledger auditing + CSV export, and read-only **Monthly Blast Logs** monitoring.
- **Automated End-of-Month Missing Items Digest**: Scheduled Manila-timezone job dispatching HTML email digests of active missing items to verified campus accounts, logged in `monthly_blast_logs`.
- **OTP-Verified Auth & Password Reset**: Institutional email domain validation (`@iskolarngbayan.pup.edu.ph` and `@pup.edu.ph`), 6-digit email OTP verification, and OTP-verified Forgot Password reset.
- **Accessibility & Mobile Support**: High-contrast mode, adjustable font sizing, dark/light themes, and `document.body`-portaled modals.

---

## 🏗️ Architecture: Decoupled Monorepo

```text
Project-SEENta/
├── .github/workflows/
│   ├── ci.yml                      # Backend syntax, oxlint, Vite build & staging auth smoke check
│   └── supabase-maintenance.yml    # 5-day keep-alive ping & scheduled pg_dump backup
│
├── frontend/                       # Client Application (Vite 8 + React 19 + Tailwind CSS 4)
│   ├── src/
│   │   ├── components/             # Modals (portaled), Navbar, Footer, Skeleton, ScrollReveal
│   │   ├── pages/                  # StudentDashboard, Inventory, CampusActivity, AdminDashboard, Auth, AboutUs, PrivacyTerms, NotFound
│   │   ├── services/               # authService, itemService, otpService
│   │   ├── context/                # AuthContext, ThemeContext, SystemDialogContext
│   │   ├── constants/              # itemPresets, themes
│   │   └── utils/                  # Image compressor, Role taggers
│   ├── package.json
│   ├── vite.config.js              # With /api proxy to local backend
│   └── .env.example
│
├── backend/                        # Core REST API (Express 5.2.1 + Node.js 20+)
│   ├── index.js                    # REST routes, RBAC middleware, rate limiters, mailers, monthly scheduler
│   ├── db.js                       # Supabase Cloud (PostgreSQL + Storage) adapter + local JSON fallback
│   ├── emailDigest.js              # Monthly HTML email digest builder
│   ├── schema.sql                  # 13-table PostgreSQL schema + indexes
│   ├── seed-demo.mjs               # Demo dataset seeder (--staging / Supabase)
│   ├── test-monthly-blast.mjs      # Manual monthly digest test trigger
│   ├── test-phase3-e2e.js          # End-to-end API integration test suite
│   ├── start-staging.mjs           # Isolated local staging server entrypoint
│   ├── staging.env                 # Local staging env template (uses backend/data/*.json)
│   ├── package.json
│   └── .env.example
│
├── docs/                           # Architecture diagrams, tech stack illustrations & specs
├── package.json                    # Root orchestrator scripts (concurrently dev, staging, lint, build)
└── README.md
```

---

## 🚀 Quick Start Guide

### Prerequisites
- **Node.js**: v20.0.0 or higher (CI uses Node 22)
- **npm**: v10.0.0 or higher

### 1. Installation
```bash
# Install root, backend, and frontend dependencies in one command
npm run install:all
```

### 2. Environment Variables Configuration
Copy the `.env.example` templates in both folders:

**Frontend (`frontend/.env`):**
```env
# Leave blank locally to use Vite's /api proxy, or set to your deployed backend URL in production
VITE_API_URL=
```

**Backend (`backend/.env`):**
```env
PORT=5000
FRONTEND_URL=https://seenta.vercel.app
JWT_SECRET=your_jwt_secret_key

# Supabase Cloud (PostgreSQL + Storage)
SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key
SUPABASE_SECRET_KEY=your_supabase_secret_key

# Email Transport (HTTPS mailers recommended for Render; SMTP as fallback)
GAS_MAILER_URL=https://script.google.com/macros/s/.../exec
BREVO_API_KEY=your_brevo_api_key
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your_email@gmail.com
SMTP_PASS=your_app_password
SMTP_FROM="Project SEENta System" <no-reply@pup.edu.ph>
```

### 3. Run Development Servers
```bash
# Start backend + frontend concurrently (uses backend/.env)
npm run dev

# Or run isolated local staging against backend/data/*.json
npm run dev:staging
```
- **Backend API**: [http://localhost:5000/api/status](http://localhost:5000/api/status)
- **Frontend App**: [http://localhost:5173](http://localhost:5173)

---

## 🧪 Testing, Linting & Build

```bash
# Frontend lint (oxlint)
npm run lint

# Frontend production build (outputs to frontend/dist/)
npm run build

# Backend E2E integration suite (with backend server running)
node backend/test-phase3-e2e.js

# Trigger test End-of-Month Missing Items Digest (add --dry-run to preview)
node backend/test-monthly-blast.mjs
```

---

## 🛡️ Security & Institutional Compliance
- **Data Privacy Act of 2012 (RA 10173)**: Strict domain authentication (`@iskolarngbayan.pup.edu.ph` and `@pup.edu.ph`).
- **Cryptographic Security**: Passwords hashed with `bcryptjs`; 7-day `jsonwebtoken` sessions; SHA-256 transaction ledger signatures; magic-byte validation (`JPG`, `PNG`, `WebP`) on image uploads.
- **RBAC & Abuse Protection**: `requireAuth` / `requireAdmin` route guards, `authRouteLimiter` / `actionRouteLimiter`, `PUT /api/users/:id` field allowlisting, duplicate-dispute prevention, and self-claim blocking.
- **Physical Safety Protocol**: In-person handovers are restricted to designated on-campus Safe-Exchange Zones (Main Campus & CITE Campus).

---

## 👥 Development Team — Group 12
- **Alatiit, Jian Karlo**
- **Aviles, Armi Jhon**
- **Igloso, Mark**
- **Orfella, Roderick**
- **Ubaldo, Neilven Ryan**

*Polytechnic University of the Philippines — Biñan Campus*
