<?php
/* ════════════════════════════════════════
   GET — returns the current session user
   ════════════════════════════════════════ */
require_once __DIR__ . '/../config/helpers.php';

if ($_SERVER['REQUEST_METHOD'] !== 'GET') json_err('Method not allowed.', 405);

if (!empty($_SESSION['user'])) {
    json_ok(['user' => $_SESSION['user']]);
} else {
    json_err('Not authenticated.', 401);
}
