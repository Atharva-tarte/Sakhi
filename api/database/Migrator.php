<?php
/**
 * Database Migration & Seeder
 * AI-Based Women Safety & Security Alert System
 */

declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';

class Migrator
{
    public static function run(): void
    {
        $pdo = Database::getConnection();
        $schemaSql = file_get_contents(__DIR__ . '/schema.sql');

        // Strip single-line comments
        $cleanSql = preg_replace('/--.*$/m', '', $schemaSql);

        // Split statements by semicolon
        $statements = array_filter(
            array_map('trim', explode(';', $cleanSql)),
            fn($s) => !empty($s)
        );

        foreach ($statements as $stmt) {
            try {
                $pdo->exec($stmt);
            } catch (PDOException $e) {
                if (!str_contains($e->getMessage(), 'already exists')) {
                    echo "[Migrator Error] " . $e->getMessage() . " in statement: " . substr($stmt, 0, 50) . "\n";
                }
            }
        }

        // Column migrations for legacy table schema upgrades
        try {
            $sessCols = array_column($pdo->query("PRAGMA table_info(emergency_sessions)")->fetchAll(PDO::FETCH_ASSOC), 'name');
            $expectedSessCols = [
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
            foreach ($expectedSessCols as $name => $def) {
                if (!in_array($name, $sessCols, true)) {
                    $pdo->exec("ALTER TABLE emergency_sessions ADD COLUMN $name $def");
                }
            }

            $locCols = array_column($pdo->query("PRAGMA table_info(location_updates)")->fetchAll(PDO::FETCH_ASSOC), 'name');
            $expectedLocCols = [
                'session_id' => "VARCHAR(64)",
                'user_id' => "VARCHAR(64)",
                'altitude' => "DECIMAL(8, 2)",
                'created_at' => "DATETIME"
            ];
            foreach ($expectedLocCols as $name => $def) {
                if (!in_array($name, $locCols, true)) {
                    $pdo->exec("ALTER TABLE location_updates ADD COLUMN $name $def");
                }
            }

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
                    $pdo->exec("ALTER TABLE location_share_tokens ADD COLUMN $name $def");
                }
            }
            $userCols = array_column($pdo->query("PRAGMA table_info(users)")->fetchAll(PDO::FETCH_ASSOC), 'name');
            if (!in_array('google_id', $userCols, true)) {
                $pdo->exec("ALTER TABLE users ADD COLUMN google_id VARCHAR(128) NULL");
            }
            if (!in_array('auth_provider', $userCols, true)) {
                $pdo->exec("ALTER TABLE users ADD COLUMN auth_provider VARCHAR(32) DEFAULT 'email'");
            }

            $alertCols = array_column($pdo->query("PRAGMA table_info(alert_deliveries)")->fetchAll(PDO::FETCH_ASSOC), 'name');
            if (!in_array('provider', $alertCols, true)) {
                $pdo->exec("ALTER TABLE alert_deliveries ADD COLUMN provider VARCHAR(64) NULL");
            }
            if (!in_array('error_code', $alertCols, true)) {
                $pdo->exec("ALTER TABLE alert_deliveries ADD COLUMN error_code VARCHAR(64) NULL");
            }

            $pdo->exec("CREATE TABLE IF NOT EXISTS device_tokens (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id VARCHAR(64) NOT NULL,
                token TEXT NOT NULL,
                platform VARCHAR(32) NOT NULL DEFAULT 'web',
                endpoint TEXT NULL,
                auth_key TEXT NULL,
                p256dh_key TEXT NULL,
                updated_at DATETIME NOT NULL,
                created_at DATETIME NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            )");
        } catch (Throwable $e) {
            // Ignore in environments where columns already exist
        }
    }
}
