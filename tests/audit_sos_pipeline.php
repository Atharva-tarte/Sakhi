<?php
require_once __DIR__ . '/../api/config/database.php';
$pdo = Database::getConnection();

echo "--- RECENT EMERGENCY SESSIONS ---\n";
$sessions = $pdo->query("SELECT * FROM emergency_sessions ORDER BY created_at DESC LIMIT 5")->fetchAll(PDO::FETCH_ASSOC);
print_r($sessions);

echo "\n--- RECENT ALERT DELIVERIES ---\n";
$deliveries = $pdo->query("SELECT * FROM alert_deliveries ORDER BY created_at DESC LIMIT 10")->fetchAll(PDO::FETCH_ASSOC);
print_r($deliveries);

echo "\n--- RECENT CALL ATTEMPTS ---\n";
$calls = $pdo->query("SELECT * FROM call_attempts ORDER BY created_at DESC LIMIT 5")->fetchAll(PDO::FETCH_ASSOC);
print_r($calls);
