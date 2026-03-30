<?php
/* ════════════════════════════════════════
   api/auth/login.php
   POST { email, password }
   Returns { success, user: { id, name, email, role } }
   ════════════════════════════════════════ */
require_once __DIR__ . '/../config/helpers.php';
require_once __DIR__ . '/../config/db.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_err('Method not allowed.', 405);

$b        = body();
$email    = trim($b['email']    ?? '');
$password = $b['password']      ?? '';

if (!$email || !$password)                       json_err('Email and password are required.');
if (!filter_var($email, FILTER_VALIDATE_EMAIL))  json_err('Invalid email address.');

try {
    $db   = getDB();
    $stmt = $db->prepare('SELECT id, first_name, last_name, email, password_hash, role FROM users WHERE email = ? LIMIT 1');
    $stmt->execute([$email]);
    $row  = $stmt->fetch();
} catch (PDOException $e) {
    json_err('Database error.', 500);
}

if (!$row || !password_verify($password, $row['password_hash'])) {
    json_err('Incorrect email or password.');
}

session_regenerate_id(true);
$user = [
    'id'    => (int) $row['id'],
    'name'  => $row['first_name'] . ' ' . $row['last_name'],
    'email' => $row['email'],
    'role'  => $row['role'],   // 'user' | 'admin'
];
$_SESSION['user'] = $user;

json_ok(['user' => $user]);