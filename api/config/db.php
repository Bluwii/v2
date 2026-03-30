<?php
/* ════════════════════════════════════════
   api/config/db.php
   ────────────────────────────────────────
   ONLY EDIT the four constants below.
   DB_USER is "root" by default on XAMPP.
   DB_PASS is "" (empty) by default on XAMPP.
   ════════════════════════════════════════ */

define('DB_HOST',    'localhost');
define('DB_NAME',    'barangayconnect');
define('DB_USER',    'root');
define('DB_PASS',    '');
define('DB_CHARSET', 'utf8mb4');

function getDB(): PDO {
    static $pdo = null;
    if ($pdo) return $pdo;

    $dsn = "mysql:host=" . DB_HOST . ";dbname=" . DB_NAME . ";charset=" . DB_CHARSET;
    $pdo = new PDO($dsn, DB_USER, DB_PASS, [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES   => false,
    ]);
    return $pdo;
}