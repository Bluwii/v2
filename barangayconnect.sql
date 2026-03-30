-- ════════════════════════════════════════════
--  barangayconnect.sql
--
--  HOW TO IMPORT:
--  1. Open http://localhost/phpmyadmin
--  2. Click "New" in the left sidebar → name it "barangayconnect" → Create
--  3. Click the "barangayconnect" database
--  4. Click the "Import" tab
--  5. Choose this file → click Go
--
--  DEFAULT LOGIN CREDENTIALS AFTER IMPORT:
--    Admin:    admin@barangay.gov.ph  /  admin123
--    Resident: juan@example.com       /  admin123
-- ════════════════════════════════════════════

CREATE DATABASE IF NOT EXISTS barangayconnect
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE barangayconnect;

-- ── USERS ──────────────────────────────────
DROP TABLE IF EXISTS report_timeline;
DROP TABLE IF EXISTS reports;
DROP TABLE IF EXISTS users;

CREATE TABLE users (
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
CREATE TABLE reports (
    id                 INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ticket_id          VARCHAR(20)  NOT NULL UNIQUE,
    user_id            INT UNSIGNED NOT NULL,
    category           VARCHAR(300) NOT NULL,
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
CREATE TABLE report_timeline (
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
--  SEED ACCOUNTS  (password for both = admin123)
--
--  The hash below is bcrypt of "admin123"
--  Generated with: password_hash('admin123', PASSWORD_BCRYPT)
-- ════════════════════════════════════════════

INSERT INTO users (first_name, last_name, email, phone, password_hash, role) VALUES
(
    'Barangay', 'Admin',
    'admin@barangay.gov.ph',
    '09001234567',
    '$2y$10$TKh8H1.PfsDHhy57e6ka6OGLPeYjc0xg/bFXBcGhZjWQLmrAEeqiC',
    'admin'
),
(
    'Juan', 'dela Cruz',
    'juan@example.com',
    '09171234567',
    '$2y$10$TKh8H1.PfsDHhy57e6ka6OGLPeYjc0xg/bFXBcGhZjWQLmrAEeqiC',
    'user'
);

-- ════════════════════════════════════════════
--  SAMPLE REPORTS (linked to Juan)
-- ════════════════════════════════════════════

SET @uid = (SELECT id FROM users WHERE email = 'juan@example.com' LIMIT 1);

INSERT INTO reports (ticket_id, user_id, category, title, description, location, incident_datetime, status) VALUES
(
    'BRG-2026-0042', @uid,
    'Illegal Dumping',
    'Illegal dumping beside sitio road',
    'Large pile of construction waste dumped near Sitio Mabini. Has been there for over a week causing bad odor and blocking pedestrian access.',
    'Sitio Mabini, near the barangay water pump',
    '2026-03-22 09:14:00',
    'resolved'
),
(
    'BRG-2026-0051', @uid,
    'Noise Disturbance',
    'Late night karaoke disturbance',
    'Every Friday and Saturday night, a nearby house plays karaoke until 2-3AM. It has been happening for three weeks and is affecting sleep and work.',
    'Block 5, Lot 12, Barangay Mangga',
    '2026-03-24 20:00:00',
    'progress'
),
(
    'BRG-2026-0055', @uid,
    'Pothole / Road Damage',
    'Large pothole on main road',
    'There is a deep pothole approximately 1 meter wide on the main road near the public school. Two motorcycles have already been damaged.',
    'P. Burgos St., in front of Elem. School',
    '2026-03-26 14:15:00',
    'pending'
);

-- Timeline for resolved report
SET @r1 = (SELECT id FROM reports WHERE ticket_id = 'BRG-2026-0042');
INSERT INTO report_timeline (report_id, step_order, label, event_time, is_done, is_active) VALUES
(@r1, 1, 'Report Submitted',     'Mar 22, 2026, 09:14 AM', 1, 0),
(@r1, 2, 'Received by Barangay', 'Mar 22, 2026, 10:30 AM', 1, 0),
(@r1, 3, 'Assessment',           'Mar 23, 2026, 08:00 AM', 1, 0),
(@r1, 4, 'Resolved',             'Mar 25, 2026, 03:45 PM', 1, 0);

-- Timeline for in-progress report
SET @r2 = (SELECT id FROM reports WHERE ticket_id = 'BRG-2026-0051');
INSERT INTO report_timeline (report_id, step_order, label, event_time, is_done, is_active) VALUES
(@r2, 1, 'Report Submitted',     'Mar 24, 2026, 08:00 PM', 1, 0),
(@r2, 2, 'Received by Barangay', 'Mar 24, 2026, 08:30 PM', 1, 0),
(@r2, 3, 'Assessment',           NULL,                      0, 1),
(@r2, 4, 'Resolved',             NULL,                      0, 0);

-- Timeline for pending report
SET @r3 = (SELECT id FROM reports WHERE ticket_id = 'BRG-2026-0055');
INSERT INTO report_timeline (report_id, step_order, label, event_time, is_done, is_active) VALUES
(@r3, 1, 'Report Submitted',     'Mar 26, 2026, 02:15 PM', 1, 0),
(@r3, 2, 'Received by Barangay', NULL,                      0, 0),
(@r3, 3, 'Assessment',           NULL,                      0, 0),
(@r3, 4, 'Resolved',             NULL,                      0, 0);

-- ════════════════════════════════════════════
--  DONE. Default password for all accounts: admin123
-- ════════════════════════════════════════════