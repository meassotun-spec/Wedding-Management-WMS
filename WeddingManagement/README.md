# Ever After — Wedding Management System (starter MVP)

## Run on Windows
1. Install Node.js 22+ and XAMPP (MySQL/MariaDB). Start MySQL and Apache for phpMyAdmin.
2. Open http://localhost/phpmyadmin and import database/schema.sql.
3. In VS Code open this folder. Terminal 1: `cd backend`, `copy .env.example .env` (CMD) or `Copy-Item .env.example .env` (PowerShell). Edit DB settings and replace JWT_SECRET with a long random secret. Run `npm install` then `npm start`.
4. Terminal 2: `cd frontend`, `npm install`, `npm run dev`. Open http://localhost:5173. Create an account, sign in, create a wedding.

## Implemented source
Account registration/login, owner-scoped weddings, CRUD for guests/services/tables/stock/expenses/gifts/gallery metadata/schedule, guest invitation QR and RSVP, basic budget dashboard and printable record-count report. Gallery stores URLs only. Attendance is manual. Meal and status fields are free text. QR uses localhost by default; configure FRONTEND_URL for deployment and use a reachable host for phones.

## Not yet implemented
Production role permissions for agency/vendor/admin, CMS and sales checkout, real payment QR/gateway, Telegram notification, automatic three-day reminders, camera QR scanner, image uploads, native read-only mobile app, stock movement ledger, guest autocomplete, detailed reports. No real bank integration. Assets folders are placeholders; add your own licensed photos/music. Design is an original sage/cream concept, not verified against Facebook video. This is a starter, not production-ready. Dependencies and database integration have not been run in this environment.
