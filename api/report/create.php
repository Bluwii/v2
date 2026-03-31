<?php
/* ════════════════════════════════════════
   api/reports/create.php
   POST { category, title, description, location, incident_datetime? }
   Returns { success, report }
   ════════════════════════════════════════ */
require_once __DIR__ . '/../config/helpers.php';
require_once __DIR__ . '/../config/db.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_err('Method not allowed.', 405);

$me  = require_login();
$b   = body();

$cat      = trim($b['category']          ?? '');
$title    = trim($b['title']             ?? '');
$desc     = trim($b['description']       ?? '');
$location = trim($b['location']          ?? '');
$dt       = trim($b['incident_datetime'] ?? '');

if (!$cat || !$title || !$desc || !$location) json_err('Category, title, description and location are required.');
if (strlen($desc) < 20)                        json_err('Description is too short (min 20 characters).');

$db = getDB();

/* Auto-generate ticket ID: BRG-YYYY-NNNN */
$base = 'BRG-' . date('Y') . '-';
$last = $db->prepare("SELECT ticket_id FROM reports WHERE ticket_id LIKE ? ORDER BY id DESC LIMIT 1");
$last->execute([$base . '%']);
$prev = $last->fetchColumn();
$num  = $prev ? (int)substr($prev, strlen($base)) + 1 : 1;
$tid  = $base . str_pad($num, 4, '0', STR_PAD_LEFT);

try {
    $ins = $db->prepare(
        'INSERT INTO reports (ticket_id, user_id, category, title, description, location, incident_datetime, status, created_at)
         VALUES (?,?,?,?,?,?,?,"pending",NOW())'
    );
    $ins->execute([$tid, $me['id'], $cat, $title, $desc, $location, $dt ?: null]);
    $rid = (int) $db->lastInsertId();
} catch (PDOException $e) {
    json_err('Could not save report.', 500);
}

/* Insert 4 default timeline steps */
$now   = date('M j, Y, g:i A');
$steps = [
    [1, 'Report Submitted',     $now,  1, 0],
    [2, 'Received by Barangay', null,  0, 0],
    [3, 'Assessment',           null,  0, 0],
    [4, 'Resolved',             null,  0, 0],
];
$ts = $db->prepare('INSERT INTO report_timeline (report_id, step_order, label, event_time, is_done, is_active) VALUES (?,?,?,?,?,?)');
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
    ]
]);
