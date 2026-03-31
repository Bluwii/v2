<?php
/* ════════════════════════════════════════
   api/reports/update.php
   PUT { ticket_id, status }
   Admin only. Updates status + advances timeline.
   ════════════════════════════════════════ */
require_once __DIR__ . '/../config/helpers.php';
require_once __DIR__ . '/../config/db.php';

if ($_SERVER['REQUEST_METHOD'] !== 'PUT') json_err('Method not allowed.', 405);

require_login('admin');

$b        = body();
$ticketId = trim($b['ticket_id'] ?? '');
$status   = trim($b['status']    ?? '');

if (!$ticketId || !$status)                            json_err('ticket_id and status are required.');
if (!in_array($status, ['pending', 'progress', 'resolved'], true)) json_err('Invalid status.');

$db = getDB();

$row = $db->prepare('SELECT id FROM reports WHERE ticket_id = ? LIMIT 1');
$row->execute([$ticketId]);
$report = $row->fetch();
if (!$report) json_err('Report not found.', 404);

$rid = $report['id'];
$now = date('M j, Y, g:i A');

/* Update status */
$db->prepare('UPDATE reports SET status = ?, updated_at = NOW() WHERE id = ?')->execute([$status, $rid]);

/* Advance timeline */
if ($status === 'progress') {
    $db->prepare("UPDATE report_timeline SET is_done=1, event_time=?, is_active=0 WHERE report_id=? AND label='Received by Barangay'")->execute([$now, $rid]);
    $db->prepare("UPDATE report_timeline SET is_active=1 WHERE report_id=? AND label='Assessment'")->execute([$rid]);
    $db->prepare("UPDATE report_timeline SET is_done=1, event_time=? WHERE report_id=? AND label='Assessment' AND is_active=1")->execute([$now, $rid]);
}

if ($status === 'resolved') {
    $db->prepare('UPDATE report_timeline SET is_done=1, is_active=0 WHERE report_id=?')->execute([$rid]);
    $db->prepare("UPDATE report_timeline SET event_time=? WHERE report_id=? AND label='Resolved'")->execute([$now, $rid]);
}

if ($status === 'pending') {
    /* Reset all except first step */
    $db->prepare("UPDATE report_timeline SET is_done=0, is_active=0, event_time=NULL WHERE report_id=? AND label != 'Report Submitted'")->execute([$rid]);
}

json_ok(['ticket_id' => $ticketId, 'status' => $status]);
