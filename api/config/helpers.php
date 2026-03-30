<?php
/* ════════════════════════════════════════
   api/config/helpers.php
   Shared across every PHP endpoint.
   ════════════════════════════════════════ */

/* Buffer ALL output — prevents "headers already sent" errors
   if there's any whitespace before <?php or between files */
ob_start();

/* ── JSON content type ── */
header('Content-Type: application/json; charset=utf-8');

/* ── CORS ── */
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    ob_end_clean();
    http_response_code(204);
    exit;
}

/* ── Session ── */
if (session_status() === PHP_SESSION_NONE) {
    session_set_cookie_params(['samesite' => 'Lax', 'httponly' => true]);
    session_start();
}

/* ── Response helpers ── */
function json_ok(array $data = []): void {
    ob_end_clean();
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(array_merge(['success' => true], $data));
    exit;
}

function json_err(string $msg, int $code = 400): void {
    ob_end_clean();
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['success' => false, 'message' => $msg]);
    exit;
}

/* ── Read JSON request body ── */
function body(): array {
    $raw  = file_get_contents('php://input');
    $data = json_decode($raw, true);
    return is_array($data) ? $data : [];
}

/* ── Auth guard ── */
function require_login(?string $role = null): array {
    if (empty($_SESSION['user'])) {
        json_err('Not authenticated.', 401);
    }
    $u = $_SESSION['user'];
    if ($role && $u['role'] !== $role) {
        json_err('Forbidden.', 403);
    }
    return $u;
}