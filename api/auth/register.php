<?php
/* ════════════════════════════════════════
   api/auth/register.php
   POST { first_name, last_name, email, phone, password }
   Returns { success, user }
   ════════════════════════════════════════ */
require_once __DIR__ . '/../config/helpers.php';
require_once __DIR__ . '/../config/db.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_err('Method not allowed.', 405);

$b         = body();
$firstName = trim($b['first_name'] ?? '');
$lastName  = trim($b['last_name']  ?? '');
$email     = trim($b['email']      ?? '');
$phone     = trim($b['phone']      ?? '');
$password  = $b['password']        ?? '';

if (!$firstName || !$lastName || !$email || !$phone || !$password) json_err('All fields are required.');
if (!filter_var($email, FILTER_VALIDATE_EMAIL))                     json_err('Invalid email address.');
if (strlen($password) < 6)                                          json_err('Password must be at least 6 characters.');

try {
    $db = getDB();
    /* Check duplicate */
    $chk = $db->prepare('SELECT id FROM users WHERE email = ? LIMIT 1');
    $chk->execute([$email]);
    if ($chk->fetch()) json_err('An account with that email already exists.');

    /* Insert */
    $hash = password_hash($password, PASSWORD_BCRYPT);
    $ins  = $db->prepare('INSERT INTO users (first_name, last_name, email, phone, password_hash, role, created_at) VALUES (?,?,?,?,?,"user",NOW())');
    $ins->execute([$firstName, $lastName, $email, $phone, $hash]);
    $newId = (int) $db->lastInsertId();
} catch (PDOException $e) {
    json_err('Could not create account.', 500);
}

session_regenerate_id(true);
$user = ['id' => $newId, 'name' => "$firstName $lastName", 'email' => $email, 'role' => 'user'];
$_SESSION['user'] = $user;

json_ok(['user' => $user]);