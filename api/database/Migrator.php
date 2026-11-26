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

        self::seedDefaultUserAndContacts($pdo);
    }

    private static function seedDefaultUserAndContacts(PDO $pdo): void
    {
        $defaultUserId = 'usr_atharva_default_guardian';

        // Check if user exists
        $stmt = $pdo->prepare("SELECT id FROM users WHERE id = :id LIMIT 1");
        $stmt->execute([':id' => $defaultUserId]);
        if (!$stmt->fetch()) {
            $now = gmdate('Y-m-d H:i:s');
            // Seed Default User (Atharva - matching approved profile screen)
            $userInsert = $pdo->prepare("
                INSERT INTO users (id, name, email, phone, password_hash, avatar, status, created_at, updated_at)
                VALUES (:id, :name, :email, :phone, :password_hash, :avatar, 'active', :created_at, :updated_at)
            ");
            $userInsert->execute([
                ':id' => $defaultUserId,
                ':name' => 'Atharva',
                ':email' => 'atharva@safety.app',
                ':phone' => '+91 98220 12345',
                ':password_hash' => password_hash('SafetyApp@2026', PASSWORD_DEFAULT),
                ':avatar' => 'assets/avatar.png',
                ':created_at' => $now,
                ':updated_at' => $now
            ]);

            // Seed Default Permanent Session Token for Local Testing
            $tokenInsert = $pdo->prepare("
                INSERT INTO user_tokens (token, user_id, device_info, expires_at, created_at)
                VALUES (:token, :user_id, 'App Client Device', :expires_at, :created_at)
            ");
            $tokenInsert->execute([
                ':token' => 'token_atharva_safety_session_2026',
                ':user_id' => $defaultUserId,
                ':expires_at' => gmdate('Y-m-d H:i:s', time() + (365 * 86400)),
                ':created_at' => $now
            ]);

            // Seed Default Privacy Settings
            $privacyInsert = $pdo->prepare("
                INSERT INTO privacy_settings (user_id, location_privacy, location_history, data_retention_days, analytics_enabled, updated_at)
                VALUES (:user_id, 1, 0, 30, 0, :updated_at)
            ");
            $privacyInsert->execute([':user_id' => $defaultUserId, ':updated_at' => $now]);

            // Seed Default Safety Preferences
            $prefInsert = $pdo->prepare("
                INSERT INTO safety_preferences (user_id, sos_countdown_seconds, auto_audio_record, voice_safety_enabled, voice_trigger_phrase, updated_at)
                VALUES (:user_id, 3, 1, 0, 'Help Me', :updated_at)
            ");
            $prefInsert->execute([':user_id' => $defaultUserId, ':updated_at' => $now]);

            // Seed Default Contacts Matching Approved Screenshots
            $contacts = [
                [
                    'id' => 'contact_mother',
                    'name' => 'Mother',
                    'phone_number' => '+91 98220 12345',
                    'relationship' => 'Primary contact',
                    'priority' => 1,
                    'call_enabled' => 1,
                    'sms_enabled' => 1,
                    'push_enabled' => 1,
                    'whatsapp_location_enabled' => 1,
                    'avatar_class' => 'avatar-purple',
                    'badge_class' => 'badge-purple'
                ],
                [
                    'id' => 'contact_father',
                    'name' => 'Father',
                    'phone_number' => '+91 98220 54321',
                    'relationship' => 'Family',
                    'priority' => 2,
                    'call_enabled' => 1,
                    'sms_enabled' => 0,
                    'push_enabled' => 1,
                    'whatsapp_location_enabled' => 1,
                    'avatar_class' => 'avatar-blue',
                    'badge_class' => 'badge-blue'
                ],
                [
                    'id' => 'contact_bestfriend',
                    'name' => 'Best friend',
                    'phone_number' => '+91 98220 99887',
                    'relationship' => 'Friend',
                    'priority' => 3,
                    'call_enabled' => 0,
                    'sms_enabled' => 1,
                    'push_enabled' => 0,
                    'whatsapp_location_enabled' => 1,
                    'avatar_class' => 'avatar-magenta',
                    'badge_class' => 'badge-magenta'
                ]
            ];

            $contactStmt = $pdo->prepare("
                INSERT INTO emergency_contacts (id, user_id, name, phone_number, relationship, priority, call_enabled, sms_enabled, push_enabled, whatsapp_location_enabled, is_active, avatar_class, badge_class, created_at, updated_at)
                VALUES (:id, :user_id, :name, :phone_number, :relationship, :priority, :call_enabled, :sms_enabled, :push_enabled, :whatsapp_location_enabled, 1, :avatar_class, :badge_class, :created_at, :updated_at)
            ");

            foreach ($contacts as $c) {
                $contactStmt->execute([
                    ':id' => $c['id'],
                    ':user_id' => $defaultUserId,
                    ':name' => $c['name'],
                    ':phone_number' => $c['phone_number'],
                    ':relationship' => $c['relationship'],
                    ':priority' => $c['priority'],
                    ':call_enabled' => $c['call_enabled'],
                    ':sms_enabled' => $c['sms_enabled'],
                    ':push_enabled' => $c['push_enabled'],
                    ':whatsapp_location_enabled' => $c['whatsapp_location_enabled'],
                    ':avatar_class' => $c['avatar_class'],
                    ':badge_class' => $c['badge_class'],
                    ':created_at' => $now,
                    ':updated_at' => $now
                ]);
            }
        }
    }
}
