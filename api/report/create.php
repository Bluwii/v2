<?php
/* ════════════════════════════════════════
   api/report/create.php
   POST multipart/form-data OR application/json
   Fields: category, title, description, location, incident_datetime, image (file)
   Returns { success, report }
   ════════════════════════════════════════ */
require_once __DIR__ . '/../config/helpers.php';
require_once __DIR__ . '/../config/db.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_err('Method not allowed.', 405);

$me = require_login();

/* ── Detect content type ── */
$isMultipart = isset($_SERVER['CONTENT_TYPE'])
    && strpos($_SERVER['CONTENT_TYPE'], 'multipart') !== false;

if ($isMultipart) {
    $cat      = trim($_POST['category']          ?? '');
    $title    = trim($_POST['title']             ?? '');
    $desc     = trim($_POST['description']       ?? '');
    $location = trim($_POST['location']          ?? '');
    $dt       = trim($_POST['incident_datetime'] ?? '');
} else {
    $b        = body();
    $cat      = trim($b['category']          ?? '');
    $title    = trim($b['title']             ?? '');
    $desc     = trim($b['description']       ?? '');
    $location = trim($b['location']          ?? '');
    $dt       = trim($b['incident_datetime'] ?? '');
}

if (!$cat || !$title || !$desc || !$location) json_err('Category, title, description and location are required.');
if (strlen($desc) < 20)                        json_err('Description is too short (min 20 characters).');

/* ── Handle image upload ── */
$imagePath = null;
if (!empty($_FILES['image']) && $_FILES['image']['error'] === UPLOAD_ERR_OK) {
    $file         = $_FILES['image'];
    $allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
    $maxSize      = 5 * 1024 * 1024; // 5 MB

    if (!in_array(strtolower($file['type']), $allowedTypes)) {
        json_err('Only JPG, PNG, GIF, and WebP images are allowed.');
    }
    if ($file['size'] > $maxSize) {
        json_err('Image must be under 5MB.');
    }

    /* Create uploads directory if needed */
    $uploadDir = __DIR__ . '/../../uploads/reports/';
    if (!is_dir($uploadDir)) {
        mkdir($uploadDir, 0755, true);
    }

    $ext      = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION));
    $filename = 'report_' . uniqid('', true) . '.' . $ext;
    $dest     = $uploadDir . $filename;

    if (!move_uploaded_file($file['tmp_name'], $dest)) {
        json_err('Failed to save uploaded image.', 500);
    }

    $imagePath = 'uploads/reports/' . $filename;
}

/* ── Auto-generate ticket ID: BRG-YYYY-NNNN ── */
$db   = getDB();
$base = 'BRG-' . date('Y') . '-';
$last = $db->prepare("SELECT ticket_id FROM reports WHERE ticket_id LIKE ? ORDER BY id DESC LIMIT 1");
$last->execute([$base . '%']);
$prev = $last->fetchColumn();
$num  = $prev ? (int) substr($prev, strlen($base)) + 1 : 1;
$tid  = $base . str_pad($num, 4, '0', STR_PAD_LEFT);

/* ── Insert report ── */
try {
    $ins = $db->prepare(
        'INSERT INTO reports
         (ticket_id, user_id, category, title, description, location, incident_datetime, image_path, status, created_at)
         VALUES (?,?,?,?,?,?,?,?,"pending",NOW())'
    );
    $ins->execute([$tid, $me['id'], $cat, $title, $desc, $location, $dt ?: null, $imagePath]);
    $rid = (int) $db->lastInsertId();
} catch (PDOException $e) {
    json_err('Could not save report.', 500);
}

/* ── Insert 4 default timeline steps ── */
$now   = date('M j, Y, g:i A');
$steps = [
    [1, 'Report Submitted',     $now, 1, 0],
    [2, 'Received by Barangay', null, 0, 0],
    [3, 'Assessment',           null, 0, 0],
    [4, 'Resolved',             null, 0, 0],
];
$ts = $db->prepare(
    'INSERT INTO report_timeline (report_id, step_order, label, event_time, is_done, is_active)
     VALUES (?,?,?,?,?,?)'
);
foreach ($steps as $s) {
    $ts->execute(array_merge([$rid], $s));
}

json_ok([
    'report' => [
        'id'     => $tid,
        'cat'    => $cat,
        'title'  => $title,
        'status' => 'pending',
        'date'   => date('M j, Y'),
        'image'  => $imagePath,
    ]
]);