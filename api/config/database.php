<?php
/**
 * Database Connection Provider & Repository Abstraction Layer
 * AI-Based Women Safety & Security Alert System
 */

declare(strict_types=1);

require_once __DIR__ . '/environment.php';

class Database
{
    private static ?PDO $connection = null;

    public static function getConnection(): PDO
    {
        if (self::$connection === null) {
            $driver = Environment::get('DB_DRIVER', 'sqlite');

            if ($driver === 'sqlite') {
                $path = Environment::get('DB_SQLITE_PATH');
                $dir = dirname($path);
                if (!is_dir($dir)) {
                    mkdir($dir, 0755, true);
                }

                $dsn = 'sqlite:' . $path;
                $pdo = new PDO($dsn);
                $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
                $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
                // WAL mode for concurrency and foreign key enforcement
                $pdo->exec('PRAGMA journal_mode = WAL;');
                $pdo->exec('PRAGMA foreign_keys = ON;');
                self::$connection = $pdo;
            } else {
                $host = Environment::get('DB_HOST', '127.0.0.1');
                $port = (int)Environment::get('DB_PORT', 3306);
                $db = Environment::get('DB_DATABASE', 'safety_system');
                $user = Environment::get('DB_USERNAME', 'root');
                $pass = Environment::get('DB_PASSWORD', '');

                $dsn = sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4', $host, $port, $db);
                $pdo = new PDO($dsn, $user, $pass, [
                    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                    PDO::ATTR_EMULATE_PREPARES => false,
                ]);
                self::$connection = $pdo;
            }
        }

        return self::$connection;
    }
}
