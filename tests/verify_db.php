<?php
require_once __DIR__ . '/../api/config/database.php';
$pdo = Database::getConnection();
$tables = $pdo->query("SELECT name FROM sqlite_master WHERE type='table'")->fetchAll(PDO::FETCH_COLUMN);
echo "Tables:\n";
print_r($tables);
echo "Users count: " . $pdo->query("SELECT count(*) FROM users")->fetchColumn() . "\n";
echo "Contacts count: " . $pdo->query("SELECT count(*) FROM emergency_contacts")->fetchColumn() . "\n";
