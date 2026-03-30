-- ════════════════════════════════════════════
-- barangayconnect.sql
-- Run once to create the database and tables.
--
-- How to import:
--   phpMyAdmin → Select barangayconnect DB → SQL tab → paste → Go
--   OR: mysql -u root -p < barangayconnect.sql
-- ════════════════════════════════════════════

CREATE DATABASE IF NOT EXISTS barangayconnect
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE barangayconnect;

-- ── USERS ──────────────────────────────────
-- role = 'user'  → goes to index.html after login
-- role = 'admin' → goes to admin.html after login
CREATE TABLE IF NOT EXISTS users (
    id            INT UNSIGNED     AUTO_INCREMENT PRIMARY KEY,
    first_name    VARCHAR(80)      NOT NULL,
    last_name     VARCHAR(80)      NOT NULL,
    email         VARCHAR(180)     NOT NULL UNIQUE,
    phone         VARCHAR(30)      NOT NULL DEFAULT '',
    password_hash VARCHAR(255)     NOT NULL,
    role          ENUM('user','admin') NOT NULL DEFAULT 'user',
    created_at    DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    DATETIME         ON UPDATE CURRENT_TIMESTAMP
);

-- ── REPORTS ─────────────────────────────────
CREATE TABLE IF NOT EXISTS reports (
    id                 INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ticket_id          VARCHAR(20)  NOT NULL UNIQUE,
    user_id            INT UNSIGNED NOT NULL,
    category           VARCHAR(120) NOT NULL,
    title              VARCHAR(255) NOT NULL,
    description        TEXT         NOT NULL,
    location           VARCHAR(255) NOT NULL,
    incident_datetime  DATETIME     NULL,
    status             ENUM('pending','progress','resolved') NOT NULL DEFAULT 'pending',
    created_at         DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at         DATETIME     ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_user   (user_id),
    INDEX idx_status (status),
    INDEX idx_date   (created_at)
);

-- ── REPORT TIMELINE ─────────────────────────
CREATE TABLE IF NOT EXISTS report_timeline (
    id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    report_id   INT UNSIGNED NOT NULL,
    step_order  TINYINT UNSIGNED NOT NULL,
    label       VARCHAR(120) NOT NULL,
    event_time  VARCHAR(60)  NULL,
    is_done     TINYINT(1)   NOT NULL DEFAULT 0,
    is_active   TINYINT(1)   NOT NULL DEFAULT 0,
    FOREIGN KEY (report_id) REFERENCES reports(id) ON DELETE CASCADE,
    UNIQUE KEY uq_step (report_id, step_order)
);


-- ════════════════════════════════════════════
-- SEED ACCOUNTS
-- Both use the password:  admin123
-- Hash generated with:  password_hash('admin123', PASSWORD_BCRYPT)
-- ════════════════════════════════════════════

INSERT IGNORE INTO users (first_name, last_name, email, phone, password_hash, role) VALUES
('Barangay', 'Admin',    'admin@barangay.gov.ph', '09001234567',
 '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'admin'),

('Juan', 'dela Cruz',    'juan@example.com',       '09171234567',
 '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'user');

-- ════════════════════════════════════════════
-- DEFAULT ADMIN PASSWORD IS: admin123
-- Change it after first login using phpMyAdmin:
--
-- UPDATE users
-- SET password_hash = '$2y$10$...'   ← generate at bcrypt-generator.com
-- WHERE email = 'admin@barangay.gov.ph';
-- ════════════════════════════════════════════