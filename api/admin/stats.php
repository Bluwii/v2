<?php
/* ════════════════════════════════════════
   api/admin/stats.php
   GET — returns aggregate counts for admin dashboard
   Admin only.
   ════════════════════════════════════════ */
require_once __DIR__ . '/../config/helpers.php';
require_once __DIR__ . '/../config/db.php';

if ($_SERVER['REQUEST_METHOD'] !== 'GET') json_err('Method not allowed.', 405);

require_login('admin');

$db = getDB();

$counts = $db->query(
    "SELECT
        COUNT(*)                                      AS total,
        SUM(status = 'pending')                       AS pending,
        SUM(status = 'progress')                      AS progress,
        SUM(status = 'resolved')                      AS resolved
     FROM reports"
)->fetch();

$users = $db->query("SELECT COUNT(*) AS total FROM users WHERE role = 'user'")->fetch();

json_ok([
    'reports' => [
        'total'    => (int)$counts['total'],
        'pending'  => (int)$counts['pending'],
        'progress' => (int)$counts['progress'],
        'resolved' => (int)$counts['resolved'],
    ],
    'residents' => (int)$users['total'],
]);