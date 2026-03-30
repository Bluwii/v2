<?php

/**
 * BarangayConnect — test.php
 *
 * Open this in your browser:
 *   http://localhost/BarangayConnect/test.php
 *
 * It will tell you EXACTLY what is wrong.
 * DELETE this file after everything works.
 */
header('Content-Type: text/html; charset=utf-8');
?>
<!DOCTYPE html>
<html>

<head>
    <title>BarangayConnect — Diagnostics</title>
    <style>
        body {
            font-family: monospace;
            background: #070F1E;
            color: #DDE8F4;
            padding: 32px;
            line-height: 1.8
        }

        h1 {
            color: #00D2AA;
            margin-bottom: 24px
        }

        h2 {
            color: #4E9EFF;
            margin: 24px 0 8px;
            font-size: 1rem
        }

        .ok {
            color: #00D2AA
        }

        .fail {
            color: #FF5C3A
        }

        .warn {
            color: #FFB830
        }

        .box {
            background: #101E33;
            border: 1px solid rgba(0, 210, 170, .2);
            border-radius: 8px;
            padding: 16px;
            margin-bottom: 16px
        }

        code {
            background: #0C1726;
            padding: 2px 8px;
            border-radius: 4px;
            font-size: .9rem
        }
    </style>
</head>

<body>
    <h1>BarangayConnect — Diagnostic Report</h1>

    <?php

    /* ── 1. PHP Version ── */
    echo '<div class="box">';
    echo '<h2>1. PHP Version</h2>';
    $ver = phpversion();
    $ok  = version_compare($ver, '7.4', '>=');
    echo '<span class="' . ($ok ? 'ok' : 'fail') . '">PHP ' . $ver . ($ok ? ' ✓ OK' : ' ✗ Need 7.4+') . '</span>';
    echo '</div>';

    /* ── 2. PDO MySQL extension ── */
    echo '<div class="box">';
    echo '<h2>2. PDO MySQL Extension</h2>';
    if (extension_loaded('pdo_mysql')) {
        echo '<span class="ok">pdo_mysql ✓ Loaded</span>';
    } else {
        echo '<span class="fail">pdo_mysql ✗ NOT loaded — open php.ini and uncomment: extension=pdo_mysql</span>';
    }
    echo '</div>';

    /* ── 3. MySQL Connection ── */
    echo '<div class="box">';
    echo '<h2>3. MySQL Connection (root / blank password)</h2>';
    try {
        $pdo = new PDO('mysql:host=localhost;charset=utf8mb4', 'root', '', [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        ]);
        echo '<span class="ok">✓ Connected to MySQL successfully</span>';

        /* ── 4. Database exists ── */
        echo '<h2>4. Database "barangayconnect"</h2>';
        $dbs = $pdo->query("SHOW DATABASES LIKE 'barangayconnect'")->fetchAll();
        if ($dbs) {
            echo '<span class="ok">✓ Database exists</span>';

            /* ── 5. Tables ── */
            echo '<h2>5. Tables</h2>';
            $pdo->exec('USE barangayconnect');
            $tables = $pdo->query("SHOW TABLES")->fetchAll(PDO::FETCH_COLUMN);
            if (in_array('users', $tables) && in_array('reports', $tables) && in_array('report_timeline', $tables)) {
                echo '<span class="ok">✓ users, reports, report_timeline — all present</span>';

                /* ── 6. Admin account ── */
                echo '<h2>6. Admin Account</h2>';
                $admin = $pdo->query("SELECT id, email, role, password_hash FROM users WHERE role='admin' LIMIT 1")->fetch();
                if ($admin) {
                    echo '<span class="ok">✓ Admin found: ' . htmlspecialchars($admin['email']) . '</span><br>';
                    // Test password 'admin123'
                    if (password_verify('admin123', $admin['password_hash'])) {
                        echo '<span class="ok">✓ Password "admin123" works</span>';
                    } else {
                        echo '<span class="warn">⚠ Password "admin123" does NOT match the stored hash.<br>';
                        echo 'Run this SQL to reset it:<br>';
                        echo '<code>UPDATE users SET password_hash="' . password_hash('admin123', PASSWORD_BCRYPT) . '" WHERE role="admin";</code></span>';
                    }
                } else {
                    echo '<span class="fail">✗ No admin account found — run barangayconnect.sql to seed data</span>';
                }

                /* ── 7. Resident account ── */
                echo '<h2>7. Test Resident Account</h2>';
                $user = $pdo->query("SELECT id, email, password_hash FROM users WHERE role='user' LIMIT 1")->fetch();
                if ($user) {
                    echo '<span class="ok">✓ Resident found: ' . htmlspecialchars($user['email']) . '</span><br>';
                    if (password_verify('admin123', $user['password_hash'])) {
                        echo '<span class="ok">✓ Password "admin123" works</span>';
                    } else {
                        echo '<span class="warn">⚠ Password "admin123" does NOT match.<br>';
                        echo 'Run this SQL to reset it:<br>';
                        echo '<code>UPDATE users SET password_hash="' . password_hash('admin123', PASSWORD_BCRYPT) . '" WHERE role="user";</code></span>';
                    }
                } else {
                    echo '<span class="warn">⚠ No resident account — you can register one via the app</span>';
                }
            } else {
                echo '<span class="fail">✗ Tables missing. Tables found: ' . implode(', ', $tables ?: ['none']) . '<br>';
                echo 'Import <code>barangayconnect.sql</code> in phpMyAdmin.</span>';
            }
        } else {
            echo '<span class="fail">✗ Database "barangayconnect" does NOT exist.<br>';
            echo 'Fix: Open <a href="http://localhost/phpmyadmin" style="color:#4E9EFF">phpMyAdmin</a> → Import → choose <code>barangayconnect.sql</code></span>';
        }
    } catch (PDOException $e) {
        echo '<span class="fail">✗ Cannot connect to MySQL: ' . htmlspecialchars($e->getMessage()) . '<br><br>';
        echo 'Common fixes:<br>';
        echo '• Make sure MySQL is running in XAMPP Control Panel<br>';
        echo '• Default XAMPP credentials are: user=<code>root</code>, password=<code>(blank)</code></span>';
    }
    echo '</div>';

    /* ── 8. API File Check ── */
    echo '<div class="box">';
    echo '<h2>8. Required PHP Files</h2>';
    $files = [
        'api/config/helpers.php',
        'api/config/db.php',
        'api/auth/login.php',
        'api/auth/register.php',
        'api/auth/logout.php',
        'api/report/get.php',
        'api/report/create.php',
        'api/report/update.php',
        'api/admin/stats.php',
    ];
    foreach ($files as $f) {
        $path = __DIR__ . '/' . $f;
        if (file_exists($path)) {
            echo '<span class="ok">✓ ' . $f . '</span><br>';
        } else {
            echo '<span class="fail">✗ MISSING: ' . $f . '</span><br>';
        }
    }
    echo '</div>';

    /* ── 9. Quick login test ── */
    echo '<div class="box">';
    echo '<h2>9. Live API Test — register endpoint</h2>';
    $url = 'http://localhost' . dirname($_SERVER['SCRIPT_NAME']) . '/api/auth/register.php';
    echo 'Will call: <code>' . htmlspecialchars($url) . '</code><br><br>';
    $ch = curl_init($url);
    if ($ch) {
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_POST           => true,
            CURLOPT_POSTFIELDS     => json_encode(['first_name' => 'Test', 'last_name' => 'User', 'email' => 'test_diag_' . time() . '@test.com', 'phone' => '09000000000', 'password' => 'test1234']),
            CURLOPT_HTTPHEADER     => ['Content-Type: application/json'],
            CURLOPT_TIMEOUT        => 5,
        ]);
        $resp  = curl_exec($ch);
        $errno = curl_errno($ch);
        curl_close($ch);

        if ($errno) {
            echo '<span class="warn">⚠ cURL not available — cannot self-test. That is OK.</span>';
        } else {
            $decoded = json_decode($resp, true);
            if ($decoded && isset($decoded['success'])) {
                if ($decoded['success']) {
                    echo '<span class="ok">✓ Register endpoint works! Response: ' . htmlspecialchars(json_encode($decoded)) . '</span>';
                } else {
                    echo '<span class="warn">⚠ Endpoint reachable, returned error: ' . htmlspecialchars($decoded['message'] ?? '?') . '</span>';
                }
            } else {
                echo '<span class="fail">✗ Endpoint returned non-JSON. Raw response:<br><pre style="color:#ff8a70;font-size:.8rem">' . htmlspecialchars(substr($resp, 0, 600)) . '</pre></span>';
            }
        }
    } else {
        echo '<span class="warn">⚠ cURL not available for self-test.</span>';
    }
    echo '</div>';

    ?>

    <div class="box">
        <h2>Next Steps</h2>
        <p>If all checks above are ✓ green, the app should work.</p>
        <p>If any are ✗ red, fix those first, then refresh this page.</p>
        <br>
        <p class="warn">⚠ Delete <code>test.php</code> after everything works — it exposes DB info.</p>
    </div>

</body>
</html>