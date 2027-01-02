-- =====================================================================
-- Ever After — Wedding Management System (WMS)
-- Normalized MySQL 8.0 / MariaDB 10.4+ Schema (NestJS + Next.js)
-- Covers Scope 1-15: Auth/RBAC, Weddings, Guests/QR/RSVP, Services,
-- Decoration, Tables, Stock Ledger, Gallery, Budget/Expenses, Gifts,
-- Payments, Telegram Bot Notifications, Reminders, CMS/Sales & Reports.
-- =====================================================================

CREATE DATABASE IF NOT EXISTS wedding_management_wms
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE wedding_management_wms;

-- 1. Users & Authentication (Scope #12, #13)
CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(150) NOT NULL,
  email VARCHAR(190) NOT NULL UNIQUE,
  phone VARCHAR(40) NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('admin', 'couple', 'agency', 'vendor', 'guest') NOT NULL DEFAULT 'couple',
  status ENUM('active', 'suspended') NOT NULL DEFAULT 'active',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 2. Weddings Profile & Location (Scope #4, #7)
CREATE TABLE IF NOT EXISTS weddings (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  owner_id INT UNSIGNED NOT NULL,
  title VARCHAR(200) NOT NULL,
  bride_name VARCHAR(120) NULL,
  groom_name VARCHAR(120) NULL,
  event_date DATE NOT NULL,
  event_time VARCHAR(30) NULL,
  venue_name VARCHAR(200) NULL,
  location VARCHAR(255) NULL,
  map_url VARCHAR(500) NULL,
  budget DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  currency ENUM('USD', 'KHR') NOT NULL DEFAULT 'USD',
  telegram_chat_id VARCHAR(100) NULL,
  cover_image_url VARCHAR(500) NULL,
  notes TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_weddings_owner FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 3. Wedding Members for Multi-Role Collaboration (Couple / Agency / Vendor) (Scope #12)
CREATE TABLE IF NOT EXISTS wedding_members (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  wedding_id INT UNSIGNED NOT NULL,
  user_id INT UNSIGNED NOT NULL,
  member_role ENUM('couple', 'agency', 'vendor', 'viewer') NOT NULL DEFAULT 'viewer',
  permissions_note VARCHAR(255) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_wedding_user (wedding_id, user_id),
  CONSTRAINT fk_wm_wedding FOREIGN KEY (wedding_id) REFERENCES weddings(id) ON DELETE CASCADE,
  CONSTRAINT fk_wm_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 4. Seating Tables (Scope #2 / Timeline Month 3)
CREATE TABLE IF NOT EXISTS wedding_tables (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  wedding_id INT UNSIGNED NOT NULL,
  name VARCHAR(120) NOT NULL,
  zone VARCHAR(100) NULL,
  meal_type VARCHAR(100) NULL,
  capacity INT UNSIGNED NOT NULL DEFAULT 10,
  status ENUM('available', 'reserved', 'full') NOT NULL DEFAULT 'available',
  notes VARCHAR(255) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_tables_wedding FOREIGN KEY (wedding_id) REFERENCES weddings(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 5. Guests, QR Invitations, RSVP & Attendance (Scope #1)
CREATE TABLE IF NOT EXISTS guests (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  wedding_id INT UNSIGNED NOT NULL,
  table_id INT UNSIGNED NULL,
  full_name VARCHAR(150) NOT NULL,
  phone VARCHAR(40) NULL,
  email VARCHAR(190) NULL,
  side ENUM('bride', 'groom', 'mutual') NOT NULL DEFAULT 'mutual',
  party_size INT UNSIGNED NOT NULL DEFAULT 1,
  invite_token CHAR(36) NOT NULL UNIQUE,
  rsvp_status ENUM('pending', 'yes', 'no') NOT NULL DEFAULT 'pending',
  rsvp_at TIMESTAMP NULL,
  checked_in TINYINT(1) NOT NULL DEFAULT 0,
  checked_in_at TIMESTAMP NULL,
  notes VARCHAR(255) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_guests_wedding_name (wedding_id, full_name),
  CONSTRAINT fk_guests_wedding FOREIGN KEY (wedding_id) REFERENCES weddings(id) ON DELETE CASCADE,
  CONSTRAINT fk_guests_table FOREIGN KEY (table_id) REFERENCES wedding_tables(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 6. Services & Decoration Management (Scope #2)
CREATE TABLE IF NOT EXISTS wedding_services (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  wedding_id INT UNSIGNED NOT NULL,
  vendor_user_id INT UNSIGNED NULL,
  category ENUM('venue', 'catering', 'decoration', 'photography', 'makeup', 'music', 'mc', 'attire', 'transport', 'other') NOT NULL DEFAULT 'other',
  name VARCHAR(160) NOT NULL,
  vendor_name VARCHAR(150) NULL,
  vendor_phone VARCHAR(40) NULL,
  quantity INT UNSIGNED NOT NULL DEFAULT 1,
  unit_cost DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  total_cost DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  status ENUM('planned', 'booked', 'deposit_paid', 'completed', 'cancelled') NOT NULL DEFAULT 'planned',
  notes TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_services_wedding FOREIGN KEY (wedding_id) REFERENCES weddings(id) ON DELETE CASCADE,
  CONSTRAINT fk_services_vendor FOREIGN KEY (vendor_user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 7. Stock Preparation & Inventory Items (Scope #5)
CREATE TABLE IF NOT EXISTS stock_items (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  wedding_id INT UNSIGNED NOT NULL,
  name VARCHAR(150) NOT NULL,
  category VARCHAR(100) NULL,
  unit VARCHAR(40) NOT NULL DEFAULT 'pcs',
  required_qty INT NOT NULL DEFAULT 0,
  available_qty INT NOT NULL DEFAULT 0,
  unit_price DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  status ENUM('pending', 'partial', 'ready', 'shortage') NOT NULL DEFAULT 'pending',
  notes VARCHAR(255) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_stock_wedding FOREIGN KEY (wedding_id) REFERENCES weddings(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 8. Stock Movement Ledger (Audit Trail) (Scope #5)
CREATE TABLE IF NOT EXISTS stock_movements (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  stock_item_id INT UNSIGNED NOT NULL,
  wedding_id INT UNSIGNED NOT NULL,
  movement_type ENUM('in', 'out', 'damaged', 'returned') NOT NULL,
  quantity INT NOT NULL,
  note VARCHAR(255) NULL,
  created_by INT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_sm_item FOREIGN KEY (stock_item_id) REFERENCES stock_items(id) ON DELETE CASCADE,
  CONSTRAINT fk_sm_wedding FOREIGN KEY (wedding_id) REFERENCES weddings(id) ON DELETE CASCADE,
  CONSTRAINT fk_sm_user FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 9. Pre-Wedding Photos & Media Gallery (Scope #3)
CREATE TABLE IF NOT EXISTS gallery_items (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  wedding_id INT UNSIGNED NOT NULL,
  title VARCHAR(160) NOT NULL,
  album VARCHAR(80) NOT NULL DEFAULT 'pre-wedding',
  image_url VARCHAR(500) NOT NULL,
  source_type ENUM('upload', 'url') NOT NULL DEFAULT 'url',
  is_cover TINYINT(1) NOT NULL DEFAULT 0,
  uploaded_by INT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_gallery_wedding FOREIGN KEY (wedding_id) REFERENCES weddings(id) ON DELETE CASCADE,
  CONSTRAINT fk_gallery_user FOREIGN KEY (uploaded_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 10. Budget & Expenses (Scope #7)
CREATE TABLE IF NOT EXISTS expenses (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  wedding_id INT UNSIGNED NOT NULL,
  service_id INT UNSIGNED NULL,
  category VARCHAR(100) NOT NULL DEFAULT 'General',
  title VARCHAR(180) NOT NULL,
  amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  paid_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  due_date DATE NULL,
  status ENUM('planned', 'partial', 'paid', 'overdue') NOT NULL DEFAULT 'planned',
  notes VARCHAR(255) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_expenses_wedding FOREIGN KEY (wedding_id) REFERENCES weddings(id) ON DELETE CASCADE,
  CONSTRAINT fk_expenses_service FOREIGN KEY (service_id) REFERENCES wedding_services(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 11. Gifts & Contributions (Scope #8)
CREATE TABLE IF NOT EXISTS gifts (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  wedding_id INT UNSIGNED NOT NULL,
  guest_id INT UNSIGNED NULL,
  giver_name VARCHAR(150) NOT NULL,
  amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  currency ENUM('USD', 'KHR') NOT NULL DEFAULT 'USD',
  method ENUM('cash', 'khqr', 'bank_transfer', 'card', 'other') NOT NULL DEFAULT 'khqr',
  status ENUM('pending', 'confirmed', 'refunded') NOT NULL DEFAULT 'confirmed',
  payment_ref VARCHAR(120) NULL UNIQUE,
  note VARCHAR(255) NULL,
  telegram_notified TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_gifts_wedding FOREIGN KEY (wedding_id) REFERENCES weddings(id) ON DELETE CASCADE,
  CONSTRAINT fk_gifts_guest FOREIGN KEY (guest_id) REFERENCES guests(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 12. Payments & Gateway Transactions (Idempotent Webhook Support) (Scope #8)
CREATE TABLE IF NOT EXISTS payments (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  wedding_id INT UNSIGNED NOT NULL,
  gift_id INT UNSIGNED NULL,
  external_ref VARCHAR(120) NOT NULL UNIQUE,
  provider ENUM('khqr_mock', 'aba_payway', 'wing', 'stripe', 'manual') NOT NULL DEFAULT 'khqr_mock',
  amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  currency ENUM('USD', 'KHR') NOT NULL DEFAULT 'USD',
  status ENUM('pending', 'paid', 'failed', 'cancelled') NOT NULL DEFAULT 'pending',
  payload_json JSON NULL,
  paid_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_payments_wedding FOREIGN KEY (wedding_id) REFERENCES weddings(id) ON DELETE CASCADE,
  CONSTRAINT fk_payments_gift FOREIGN KEY (gift_id) REFERENCES gifts(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 13. Schedules & Automatic Reminders (Scope #6)
CREATE TABLE IF NOT EXISTS reminders (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  wedding_id INT UNSIGNED NOT NULL,
  title VARCHAR(180) NOT NULL,
  event_date DATE NOT NULL,
  event_time VARCHAR(20) NULL,
  channel ENUM('in_app', 'telegram', 'both') NOT NULL DEFAULT 'both',
  remind_days_before INT UNSIGNED NOT NULL DEFAULT 3,
  status ENUM('pending', 'sent', 'completed', 'cancelled') NOT NULL DEFAULT 'pending',
  last_notified_at TIMESTAMP NULL,
  notes VARCHAR(255) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_reminders_wedding FOREIGN KEY (wedding_id) REFERENCES weddings(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 14. Telegram Notification Audit Logs (Scope #8, #6)
CREATE TABLE IF NOT EXISTS telegram_logs (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  wedding_id INT UNSIGNED NULL,
  chat_id VARCHAR(100) NULL,
  event_type ENUM('gift', 'payment', 'reminder', 'rsvp', 'test') NOT NULL,
  message TEXT NOT NULL,
  delivery_status ENUM('sent', 'skipped', 'failed') NOT NULL DEFAULT 'skipped',
  error_message VARCHAR(255) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_tg_wedding FOREIGN KEY (wedding_id) REFERENCES weddings(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 15. Sales Website Packages (CMS) (Scope #10, #11)
CREATE TABLE IF NOT EXISTS packages (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(100) NOT NULL UNIQUE,
  name VARCHAR(150) NOT NULL,
  tagline VARCHAR(255) NULL,
  price DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  currency ENUM('USD', 'KHR') NOT NULL DEFAULT 'USD',
  audience ENUM('couple', 'agency', 'vendor') NOT NULL DEFAULT 'couple',
  features_json JSON NOT NULL,
  is_featured TINYINT(1) NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 16. CMS Content Blocks (Scope #11)
CREATE TABLE IF NOT EXISTS cms_pages (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  page_key VARCHAR(80) NOT NULL UNIQUE,
  title VARCHAR(200) NOT NULL,
  subtitle VARCHAR(255) NULL,
  body TEXT NULL,
  updated_by INT UNSIGNED NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_cms_user FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 17. Sales Website Orders / Inquiries (Scope #10, #11)
CREATE TABLE IF NOT EXISTS sales_orders (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  package_id INT UNSIGNED NULL,
  customer_name VARCHAR(150) NOT NULL,
  email VARCHAR(190) NOT NULL,
  phone VARCHAR(40) NULL,
  customer_type ENUM('couple', 'agency', 'vendor') NOT NULL DEFAULT 'couple',
  event_date DATE NULL,
  notes TEXT NULL,
  amount DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  status ENUM('new', 'contacted', 'paid', 'closed', 'cancelled') NOT NULL DEFAULT 'new',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_orders_package FOREIGN KEY (package_id) REFERENCES packages(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 18. System Settings (Telegram / Payment / Brand) (Scope #11)
CREATE TABLE IF NOT EXISTS system_settings (
  setting_key VARCHAR(100) PRIMARY KEY,
  setting_value TEXT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 19. Role Permissions: only changes from the defaults in backend/src/common/permissions.ts
CREATE TABLE IF NOT EXISTS role_permissions (
  role ENUM('couple', 'agency', 'vendor', 'guest') NOT NULL,
  module VARCHAR(40) NOT NULL,
  level ENUM('none', 'view', 'manage') NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (role, module)
) ENGINE=InnoDB;

-- 20. Password Resets: one per user. No token_hash means an admin still has to send a link.
CREATE TABLE IF NOT EXISTS password_resets (
  user_id INT UNSIGNED PRIMARY KEY,
  token_hash CHAR(64) NULL UNIQUE,
  expires_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_password_resets_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;
