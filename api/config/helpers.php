<?php
/* ════════════════════════════════════════
   api/config/helpers.php
   Shared across every PHP endpoint.
   ════════════════════════════════════════ */

/* ── JSON content type ── */
header('Content-Type: application/json; charset=utf-8');

/* ── CORS: allow the frontend origin ── */
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

/* ── Session ── */
if (session_status() === PHP_SESSION_NONE) {
    session_set_cookie_params(['samesite' => 'Lax', 'httponly' => true]);
    session_start();
}

/* ── Helpers ── */
function json_ok(array $data = []): void {
    echo json_encode(array_merge(['success' => true], $data));
    exit;
}

function json_err(string $msg, int $code = 400): void {
    http_response_code($code);
    echo json_encode(['success' => false, 'message' => $msg]);
    exit;
}

function body(): array {
    $raw  = file_get_contents('php://input');
    $data = json_decode($raw, true);
    return is_array($data) ? $data : [];
}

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