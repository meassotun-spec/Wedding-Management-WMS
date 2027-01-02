# Ever After — Wedding Management System (Next.js + NestJS + MySQL)

Complete full-stack Wedding Management System covering Scope 1–15, migrated from the original Express/Vite starter to **Next.js 15 (App Router, TypeScript, Tailwind CSS v4)**, **NestJS 11 (TypeScript, Swagger, JWT/RBAC, Cron, Multer)**, and a normalized **MySQL 8 / MariaDB 10.4+** schema.

## Architecture

```text
WeddingManagement/
├── database/
│   ├── schema.sql      # Normalized MySQL schema (20 tables)
│   └── seed.sql        # Demo accounts, packages, CMS blocks & settings
├── backend/            # NestJS 11 REST API (port 4000) + Swagger (/api/docs)
└── frontend/           # Next.js 15 App Router web app (port 3000)
```

## Setup & Run (Windows + XAMPP)

1. **MySQL Database**
   - Start **MySQL** (and Apache for phpMyAdmin) in XAMPP.
   - Open `http://localhost/phpmyadmin` and import:
     1. `database/schema.sql`
     2. `database/seed.sql`

2. **Backend (NestJS API)**
   ```powershell
   cd WeddingManagement\backend
   Copy-Item .env.example .env
   # Edit DB_*, JWT_SECRET, and optional TELEGRAM_BOT_TOKEN and SMTP_* in .env
   npm install
   npm run start:dev
   ```
   - API base URL: `http://localhost:4000/api`
   - Swagger OpenAPI docs: `http://localhost:4000/api/docs`

3. **Frontend (Next.js App)**
   ```powershell
   cd WeddingManagement\frontend
   Copy-Item .env.example .env.local
   npm install
   npm run dev
   ```
   - Sales Website: `http://localhost:3000`
   - Login / Register: `http://localhost:3000/login`
   - Workspace Dashboard: `http://localhost:3000/dashboard`
   - Public Guest Invitation: `http://localhost:3000/invite/<guest-token>`

## Demo Accounts (after importing `seed.sql`)

All demo accounts use password: **`Password123!`**
Demo credentials are for local testing only.
The admin password must be changed before deployment.

| Role | Email |
|---|---|
| Admin | `admin@everafter.kh` |
| Couple | `couple@everafter.kh` |
| Agency | `agency@everafter.kh` |
| Vendor | `vendor@everafter.kh` |

## Implemented Scope (1–15)

1. **Guest Invitation (QR, RSVP, Check-In)** — Unique UUID tokens, QR generation, `/invite/[token]` public RSVP page, manual & token check-in.
2. **Service Management (+ Decoration)** — Normalized `wedding_services` with vendor contact, category (`decoration`, `venue`, `catering`, `photography`, etc.), qty, cost & status.
3. **Pre-Wedding Photos** — Real image file uploads via Multer (`uploads/`, served at `/uploads/`) plus URL entry and cover flag.
4. **Wedding Location** — Venue name, address, and Google Maps link displayed on dashboard & invitation.
5. **Stock Preparation & Ledger** — `stock_items` + transactional `stock_movements` ledger (`in`, `out`, `damaged`, `returned`) with automatic shortage status.
6. **Reminder** — Schedule CRUD + `@nestjs/schedule` daily cron checking upcoming reminders (default 3 days before) + Telegram dispatch & manual trigger.
7. **Budget & Expense Management** — Planned budget vs actual expenses vs paid deposits, category breakdown & over-budget warning.
8. **Telegram (Gift & Payment Notification)** — Guest auto-suggest (`/gifts/suggest-guests`), demo KHQR payment QR generator, idempotent webhook (`/api/payments/webhook`), and Telegram Bot delivery logs.
9. **Node.js & MySQL Backend API** — NestJS (Node.js) + TypeScript + `mysql2/promise` + DTO validation + Swagger OpenAPI.
10. **Sales Website** — Public Next.js landing page loading packages & CMS content from `/api/public/*` with booking inquiry form.
11. **Admin & CMS** — Admin tabs for packages, sales orders, and editable landing page hero copy.
12. **Target Customers (Couple, Agency, Vendor)** — `wedding_members` table for multi-role assignment per wedding.
13. **User Management** — Admin user listing, role assignment, active/suspended toggle, bcrypt hashing (`bcryptjs`), and a role × module permission grid (no access / view / edit) enforced by the API. Profile page (name, email, password, delete account), and password reset by email (`SMTP_*`) or by a link an admin sends.
14. **Reports & Dashboard** — SQL aggregations, breakdowns by category/method, printable report, and CSV guest export.
15. **Mobile App (View Only)** — Strictly read-only `GET /api/mobile/**` API + in-app mobile preview page (`/dashboard/mobile-preview`).

**Global search** — `GET /api/search?q=` and the box in the dashboard header (⌘K / Ctrl K) search every wedding the user can open, limited to the modules their role may view.

> **Note:** Payment QR generation uses a demo payload (`khqr_mock`) for academic/prototype testing and is not connected to a live bank merchant account. Telegram notifications safely log as `skipped` when `TELEGRAM_BOT_TOKEN` or `chat_id` is not configured.
