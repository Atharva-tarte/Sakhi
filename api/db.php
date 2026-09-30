<?php
/**
 * Database Connection & Schema Manager
 * AI-Based Women Safety & Security Alert System
 *
 * Designed with a clean PDO abstraction layer supporting:
 * - SQLite (Current Development Target / XAMPP local)
 * - MySQL/MariaDB (Future Production Target via configuration)
 */

declare(strict_types=1);

class SafetyDatabase
{
    private static ?PDO $instance = null;

    /**
     * Database configuration constants.
     * Switch DB_DRIVER to 'mysql' and configure credentials for production.
     */
    public const DB_DRIVER = 'sqlite'; // 'sqlite' or 'mysql'

    // SQLite config
    public const SQLITE_PATH = __DIR__ . '/../data/safety_system.db';

    // MySQL config (for future production deployment)
    public const MYSQL_HOST = '127.0.0.1';
    public const MYSQL_PORT = 3306;
    public const MYSQL_DATABASE = 'safety_system';
    public const MYSQL_USER = 'root';
    public const MYSQL_PASS = '';

    /**
     * Returns a singleton PDO instance with strict error handling.
     */
    public static function getConnection(): PDO
    {
        if (self::$instance === null) {
            try {
                if (self::DB_DRIVER === 'sqlite') {
                    $dir = dirname(self::SQLITE_PATH);
                    if (!is_dir($dir)) {
                        mkdir($dir, 0755, true);
                    }
                    $dsn = 'sqlite:' . self::SQLITE_PATH;
                    $pdo = new PDO($dsn);
                    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
                    $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
                    // Enable WAL mode for concurrent read/write performance
                    $pdo->exec('PRAGMA journal_mode = WAL;');
                    $pdo->exec('PRAGMA foreign_keys = ON;');
                } else {
                    $dsn = sprintf(
                        'mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4',
                        self::MYSQL_HOST,
                        self::MYSQL_PORT,
                        self::MYSQL_DATABASE
                    );
                    $pdo = new PDO($dsn, self::MYSQL_USER, self::MYSQL_PASS, [
                        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                        PDO::ATTR_EMULATE_PREPARES => false,
                    ]);
                }

                self::$instance = $pdo;
                self::ensureSchema($pdo);
            } catch (PDOException $e) {
                http_response_code(500);
                echo json_encode([
                    'success' => false,
                    'error' => 'DATABASE_CONNECTION_ERROR',
                    'message' => 'Unable to connect to safety system database.'
                ]);
                exit;
            }
        }

        return self::$instance;
    }

    /**
     * Idempotently creates required tables adhering to ANSI SQL conventions.
     */
    private static function ensureSchema(PDO $pdo): void
    {
        $isSqlite = (self::DB_DRIVER === 'sqlite');

        // 1. Emergency & Location Sessions
        $sqlSessions = $isSqlite
            ? "CREATE TABLE IF NOT EXISTS emergency_sessions (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                session_type TEXT NOT NULL, -- 'SOS', 'LOCATION_SHARE', 'JOURNEY'
                status TEXT NOT NULL,       -- 'ACTIVE', 'ENDED', 'CANCELLED'
                auth_secret TEXT NOT NULL,  -- Secret key held by user device to authorize location updates
                meta_json TEXT,             -- Optional metadata (e.g. destination for journey)
                started_at TEXT NOT NULL,
                ended_at TEXT
            );"
            : "CREATE TABLE IF NOT EXISTS emergency_sessions (
                id VARCHAR(64) PRIMARY KEY,
                user_id VARCHAR(64) NOT NULL,
                session_type VARCHAR(32) NOT NULL,
                status VARCHAR(32) NOT NULL,
                auth_secret VARCHAR(128) NOT NULL,
                meta_json TEXT,
                started_at DATETIME NOT NULL,
                ended_at DATETIME NULL,
                INDEX idx_status (status),
                INDEX idx_user (user_id)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;";

        // 2. High-Frequency Real GPS Location Updates
        $sqlUpdates = $isSqlite
            ? "CREATE TABLE IF NOT EXISTS location_updates (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                session_id TEXT NOT NULL,
                latitude REAL NOT NULL,
                longitude REAL NOT NULL,
                accuracy REAL,
                speed REAL,
                heading REAL,
                altitude REAL,
                recorded_at TEXT NOT NULL,
                created_at TEXT NOT NULL,
                FOREIGN KEY (session_id) REFERENCES emergency_sessions(id) ON DELETE CASCADE
            );"
            : "CREATE TABLE IF NOT EXISTS location_updates (
                id BIGINT AUTO_INCREMENT PRIMARY KEY,
                session_id VARCHAR(64) NOT NULL,
                latitude DECIMAL(10, 7) NOT NULL,
                longitude DECIMAL(10, 7) NOT NULL,
                accuracy DECIMAL(6, 2) NULL,
                speed DECIMAL(6, 2) NULL,
                heading DECIMAL(6, 2) NULL,
                altitude DECIMAL(6, 2) NULL,
                recorded_at DATETIME NOT NULL,
                created_at DATETIME NOT NULL,
                INDEX idx_session_time (session_id, created_at),
                FOREIGN KEY (session_id) REFERENCES emergency_sessions(id) ON DELETE CASCADE
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;";

        // 3. Cryptographically Secure Emergency Share Tokens for Contacts
        $sqlTokens = $isSqlite
            ? "CREATE TABLE IF NOT EXISTS location_share_tokens (
                token TEXT PRIMARY KEY,
                session_id TEXT NOT NULL,
                contact_name TEXT NOT NULL,
                contact_channel TEXT,       -- 'WHATSAPP', 'SMS', 'IN_APP'
                is_revoked INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL,
                expires_at TEXT NOT NULL,
                FOREIGN KEY (session_id) REFERENCES emergency_sessions(id) ON DELETE CASCADE
            );"
            : "CREATE TABLE IF NOT EXISTS location_share_tokens (
                token VARCHAR(128) PRIMARY KEY,
                session_id VARCHAR(64) NOT NULL,
                contact_name VARCHAR(128) NOT NULL,
                contact_channel VARCHAR(32) NULL,
                is_revoked TINYINT(1) NOT NULL DEFAULT 0,
                created_at DATETIME NOT NULL,
                expires_at DATETIME NOT NULL,
                INDEX idx_token_lookup (token, is_revoked),
                FOREIGN KEY (session_id) REFERENCES emergency_sessions(id) ON DELETE CASCADE
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;";

        $pdo->exec($sqlSessions);
        $pdo->exec($sqlUpdates);
        $pdo->exec($sqlTokens);
    }
}
