<?php
require_once __DIR__ . '/../api/config/database.php';

$pdo = Database::getConnection();
$cols = array_column($pdo->query("PRAGMA table_info(emergency_sessions)")->fetchAll(PDO::FETCH_ASSOC), 'name');

$expectedCols = [
    'trigger_type' => "VARCHAR(50) DEFAULT 'HOLD_BUTTON'",
    'ended_reason' => "VARCHAR(64)",
    'last_latitude' => "DECIMAL(10, 8)",
    'last_longitude' => "DECIMAL(11, 8)",
    'last_accuracy' => "DECIMAL(8, 2)",
    'last_speed' => "DECIMAL(8, 2)",
    'last_heading' => "DECIMAL(8, 2)",
    'last_location_at' => "DATETIME",
    'created_at' => "DATETIME",
    'updated_at' => "DATETIME"
];

foreach ($expectedCols as $name => $def) {
    if (!in_array($name, $cols, true)) {
        try {
            $pdo->exec("ALTER TABLE emergency_sessions ADD COLUMN $name $def");
            echo "Added column: $name\n";
        } catch (Throwable $e) {
            echo "Error adding $name: " . $e->getMessage() . "\n";
        }
    }
}

// Also check location_updates
$locCols = array_column($pdo->query("PRAGMA table_info(location_updates)")->fetchAll(PDO::FETCH_ASSOC), 'name');
$expectedLocCols = [
    'session_id' => "VARCHAR(64)",
    'user_id' => "VARCHAR(64)",
    'altitude' => "DECIMAL(8, 2)",
    'created_at' => "DATETIME"
];
foreach ($expectedLocCols as $name => $def) {
    if (!in_array($name, $locCols, true)) {
        try {
            $pdo->exec("ALTER TABLE location_updates ADD COLUMN $name $def");
            echo "Added location_updates column: $name\n";
        } catch (Throwable $e) {
            echo "Error adding $name to location_updates: " . $e->getMessage() . "\n";
        }
    }
}

// Also check location_share_tokens
$tokCols = array_column($pdo->query("PRAGMA table_info(location_share_tokens)")->fetchAll(PDO::FETCH_ASSOC), 'name');
$expectedTokCols = [
    'contact_id' => "VARCHAR(64)",
    'contact_name' => "VARCHAR(128)",
    'contact_channel' => "VARCHAR(32)",
    'is_revoked' => "BOOLEAN DEFAULT 0",
    'created_at' => "DATETIME",
    'expires_at' => "DATETIME"
];
foreach ($expectedTokCols as $name => $def) {
    if (!in_array($name, $tokCols, true)) {
        try {
            $pdo->exec("ALTER TABLE location_share_tokens ADD COLUMN $name $def");
            echo "Added location_share_tokens column: $name\n";
        } catch (Throwable $e) {
            echo "Error adding $name to location_share_tokens: " . $e->getMessage() . "\n";
        }
    }
}

echo "All schema checks and column additions completed.\n";
