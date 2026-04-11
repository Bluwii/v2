<?php
/* ════════════════════════════════════════
   api/reports/get.php
   GET            → all reports for current user
   GET ?id=BRG-…  → single report with timeline
   Admin sees ALL reports.
   Now includes image_path in response.
   ════════════════════════════════════════ */
require_once __DIR__ . '/../config/helpers.php';
require_once __DIR__ . '/../config/db.php';

if ($_SERVER['REQUEST_METHOD'] !== 'GET') json_err('Method not allowed.', 405);

$me = require_login();
$db = getDB();

/* ── Single report ── */
if (!empty($_GET['id'])) {
    $stmt = $db->prepare(
        'SELECT r.*, u.first_name, u.last_name
         FROM reports r JOIN users u ON r.user_id = u.id
         WHERE r.ticket_id = ? LIMIT 1'
    );
    $stmt->execute([$_GET['id']]);
    $row = $stmt->fetch();
    if (!$row) json_err('Report not found.', 404);
    if ($me['role'] !== 'admin' && $row['user_id'] != $me['id']) json_err('Forbidden.', 403);
    $row['timeline'] = fetchTimeline($db, $row['id']);
    json_ok(['report' => fmt($row)]);
}

/* ── All reports ── */
if ($me['role'] === 'admin') {
    $stmt = $db->prepare(
        'SELECT r.*, u.first_name, u.last_name
         FROM reports r JOIN users u ON r.user_id = u.id
         ORDER BY r.created_at DESC'
    );
    $stmt->execute();
} else {
    $stmt = $db->prepare(
        'SELECT r.*, u.first_name, u.last_name
         FROM reports r JOIN users u ON r.user_id = u.id
         WHERE r.user_id = ?
         ORDER BY r.created_at DESC'
    );
    $stmt->execute([$me['id']]);
}

$reports = array_map(function ($row) use ($db) {
    $row['timeline'] = fetchTimeline($db, $row['id']);
    return fmt($row);
}, $stmt->fetchAll());

json_ok(['reports' => $reports]);

/* ── Helpers ── */
function fetchTimeline(PDO $db, int $rid): array
{
    $s = $db->prepare(
        'SELECT label, event_time, is_done, is_active
         FROM report_timeline WHERE report_id = ? ORDER BY step_order ASC'
    );
    $s->execute([$rid]);
    return array_map(fn($t) => [
        'label'  => $t['label'],
        'time'   => $t['event_time'] ?? 'Awaiting...',
        'done'   => (bool) $t['is_done'],
        'active' => (bool) $t['is_active'],
    ], $s->fetchAll());
}

function fmt(array $r): array
{
    return [
        'id'       => $r['ticket_id'],
        'cat'      => $r['category'],
        'catColor' => '#2554A0',
        'title'    => $r['title'],
        'desc'     => $r['description'],
        'location' => $r['location'],
        'reporter' => trim(($r['first_name'] ?? '') . ' ' . ($r['last_name'] ?? '')),
        'date'     => date('M j, Y', strtotime($r['created_at'])),
        'status'   => $r['status'],
        'timeline' => $r['timeline'] ?? [],
        'image'    => !empty($r['image_path']) ? $r['image_path'] : null,
    ];
}