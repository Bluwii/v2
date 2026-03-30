<?php
/* ════════════════════════════════════════
   api/auth/logout.php
   POST (no body) — destroys PHP session
   ════════════════════════════════════════ */
require_once __DIR__ . '/../config/helpers.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_err('Method not allowed.', 405);

$_SESSION = [];
if (ini_get('session.use_cookies')) {
    $p = session_get_cookie_params();
    setcookie(session_name(), '', time() - 42000, $p['path'], $p['domain'], $p['secure'], $p['httponly']);
}
session_destroy();

json_ok(['message' => 'Logged out.']);