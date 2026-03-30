<?php
/* ════════════════════════════════════════
   Default XAMPP:  root / (blank password)
   ════════════════════════════════════════ */

define('DB_HOST',    'localhost');
define('DB_NAME',    'barangayconnect');
define('DB_USER',    'root');
define('DB_PASS',    '');          
define('DB_CHARSET', 'utf8mb4');

function getDB(): PDO {
    static $pdo = null;
    if ($pdo) return $pdo;

    $dsn = 'mysql:host=' . DB_HOST
         . ';dbname=' . DB_NAME
         . ';charset=' . DB_CHARSET;

    try {
        $pdo = new PDO($dsn, DB_USER, DB_PASS, [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
        ]);
    } catch (PDOException $e) {
        ob_end_clean();
        http_response_code(500);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode([
            'success' => false,
            'message' => 'Database connection failed: ' . $e->getMessage()
                       . ' — Make sure MySQL is running and the database "barangayconnect" exists.'
                       . ' Import barangayconnect.sql in phpMyAdmin first.',
        ]);
        exit;
    }

    return $pdo;
}