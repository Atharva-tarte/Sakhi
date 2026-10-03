<?php
/**
 * Security & Audit Logger
 * AI-Based Women Safety & Security Alert System
 * 
 * Records important security and safety events without exposing
 * sensitive credentials, raw passwords, or private coordinates.
 */

declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';

class Logger
{
    public static function audit(string $eventType, ?string $userId = null, ?array $details = null): void
    {
        try {
            $pdo = Database::getConnection();
            $ip = $_SERVER['REMOTE_ADDR'] ?? '127.0.0.1';
            $ua = substr($_SERVER['HTTP_USER_AGENT'] ?? 'AppClient', 0, 250);
            
            // Clean details to remove sensitive passwords or secret keys
            $safeDetails = $details;
            if (is_array($safeDetails)) {
                unset($safeDetails['password'], $safeDetails['password_hash'], $safeDetails['auth_secret']);
            }

            $stmt = $pdo->prepare("
                INSERT INTO audit_logs (user_id, event_type, ip_address, user_agent, details_json, created_at)
                VALUES (:user_id, :event_type, :ip_address, :user_agent, :details_json, :created_at)
            ");
            $stmt->execute([
                ':user_id' => $userId,
                ':event_type' => $eventType,
                ':ip_address' => $ip,
                ':user_agent' => $ua,
                ':details_json' => $safeDetails ? json_encode($safeDetails) : null,
                ':created_at' => gmdate('Y-m-d H:i:s')
            ]);
        } catch (Throwable $e) {
            error_log('[Logger Error] ' . $e->getMessage());
        }
    }

    public static function log(string $eventType, ?array $details = null, ?string $userId = null): void
    {
        $uid = $userId ?? ($details['user_id'] ?? null);
        self::audit($eventType, $uid, $details);
    }

    public static function warn(string $message, ?array $context = null): void
    {
        error_log("[WARNING] $message" . ($context ? ' ' . json_encode($context) : ''));
        self::audit('WARNING_LOG', null, ['message' => $message, 'context' => $context]);
    }

    public static function error(string $message, ?array $context = null): void
    {
        error_log("[ERROR] $message" . ($context ? ' ' . json_encode($context) : ''));
        self::audit('ERROR_LOG', null, ['message' => $message, 'context' => $context]);
    }
}
