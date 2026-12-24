-- =====================================================================
-- Ever After — Sample Seed Data (Safe to re-run with INSERT IGNORE)
-- Demo Login Accounts (Password for all: Password123!)
--   Admin:  admin@everafter.kh
--   Couple: couple@everafter.kh
--   Agency: agency@everafter.kh
--   Vendor: vendor@everafter.kh
-- =====================================================================

USE wedding_management_wms;

-- Bcrypt hash for 'Password123!' (cost 10)
-- Note: You can also register new accounts directly via /login
INSERT IGNORE INTO users (id, full_name, email, phone, password_hash, role, status) VALUES
(1, 'System Admin', 'admin@everafter.kh', '012 000 001', '$2a$10$5TeQxXmK1N2Kw43jflRPXO/bYIkOYBwFpg2b.d.am0DK0TMty62ue', 'admin', 'active'),
(2, 'Dara & Sokha', 'couple@everafter.kh', '012 111 222', '$2a$10$5TeQxXmK1N2Kw43jflRPXO/bYIkOYBwFpg2b.d.am0DK0TMty62ue', 'couple', 'active'),
(3, 'Mekong Wedding Agency', 'agency@everafter.kh', '012 333 444', '$2a$10$5TeQxXmK1N2Kw43jflRPXO/bYIkOYBwFpg2b.d.am0DK0TMty62ue', 'agency', 'active'),
(4, 'Lotus Floral & Decor', 'vendor@everafter.kh', '012 555 666', '$2a$10$5TeQxXmK1N2Kw43jflRPXO/bYIkOYBwFpg2b.d.am0DK0TMty62ue', 'vendor', 'active');

INSERT IGNORE INTO packages (id, slug, name, tagline, price, currency, audience, features_json, is_featured, sort_order) VALUES
(1, 'essential-couple', 'Essential', 'Everything a couple needs for an intimate digital wedding.', 49.00, 'USD', 'couple',
 '["Digital Invitation & Unique QR Codes","Online RSVP & Guest Check-in","Wedding Location & Map Link","Pre-Wedding Photo Gallery","Budget & Expense Tracker"]', 0, 1),
(2, 'signature-couple', 'Signature', 'Complete planning with Telegram alerts and gift QR tracking.', 129.00, 'USD', 'couple',
 '["Everything in Essential","Services, Decoration & Tables","Stock Preparation & Movement Ledger","KHQR Gift Tracking & Guest Auto-Suggest","Telegram Gift & 3-Day Reminders","Reports & CSV / Print Export"]', 1, 2),
(3, 'agency-pro', 'Agency Pro', 'Manage multiple weddings, vendors, and client dashboards.', 299.00, 'USD', 'agency',
 '["Multi-Wedding Client Workspace","Role-Based Couple & Vendor Access","Centralized Stock & Service Control","Custom CMS Showcase & Reports","Read-Only Mobile Dashboard API","Priority Support"]', 0, 3);

INSERT IGNORE INTO cms_pages (page_key, title, subtitle, body) VALUES
('hero', 'Every detail. One unforgettable day.', 'All-in-one Wedding Management System for Couples, Agencies & Vendors.',
 'From digital QR invitations and RSVP tracking to pre-wedding galleries, stock preparation, budget alerts, and instant Telegram gift notifications — run every celebration with calm precision.'),
('about', 'Built for Modern Cambodian Weddings', 'Thoughtfully designed around real wedding workflows.',
 'Ever After brings together Khmer hospitality and modern cloud tooling: QR invitations, KHQR gift recording with guest autocomplete, Telegram bot alerts, seating plans, and a read-only mobile dashboard.');

INSERT IGNORE INTO system_settings (setting_key, setting_value) VALUES
('site_name', 'Ever After WMS'),
('contact_email', 'hello@everafter.kh'),
('contact_phone', '+855 12 888 999'),
('telegram_enabled', 'false'),
('khqr_merchant_name', 'Ever After Demo Wedding'),
('khqr_account_id', 'everafter@aba');
