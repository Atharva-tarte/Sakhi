<?php
/**
 * Authentication Middleware
 * AI-Based Women Safety & Security Alert System
 */

declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../utils/Response.php';

class AuthMiddleware
{
    public static function authenticate(): array
    {
        $token = self::extractToken();

        if (!$token) {
            Response::error('UNAUTHORIZED', 'Authentication token required.', 401);
        }

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("
            SELECT u.id, u.name, u.email, u.phone, u.avatar, u.status, t.expires_at
            FROM user_tokens t
            JOIN users u ON t.user_id = u.id
            WHERE t.token = :token
            LIMIT 1
        ");
        $stmt->execute([':token' => $token]);
        $user = $stmt->fetch();

        if (!$user) {
            Response::error('INVALID_TOKEN', 'Session token is invalid or expired.', 401);
        }

        if ($user['status'] !== 'active') {
            Response::error('ACCOUNT_DISABLED', 'User account is inactive.', 403);
        }

        $now = gmdate('Y-m-d H:i:s');
        if ($user['expires_at'] < $now) {
            Response::error('TOKEN_EXPIRED', 'Session token has expired. Please login again.', 401);
        }

        return $user;
    }

    public static function optionalAuth(): ?array
    {
        $token = self::extractToken();
        if (!$token) return null;

        try {
            $pdo = Database::getConnection();
            $stmt = $pdo->prepare("
                SELECT u.id, u.name, u.email, u.phone, u.avatar, u.status
                FROM user_tokens t
                JOIN users u ON t.user_id = u.id
                WHERE t.token = :token AND t.expires_at > :now
                LIMIT 1
            ");
            $stmt->execute([':token' => $token, ':now' => gmdate('Y-m-d H:i:s')]);
            $user = $stmt->fetch();
            return $user ?: null;
        } catch (Throwable) {
            return null;
        }
    }

    private static function extractToken(): ?string
    {
        // 1. Authorization header: Bearer <token>
        $authHeader = $_SERVER['HTTP_AUTHORIZATION'] ?? ($_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? null);
        if ($authHeader && preg_match('/Bearer\s+(\S+)/i', $authHeader, $matches)) {
            return trim($matches[1]);
        }

        // 2. X-Session-Token header
        if (!empty($_SERVER['HTTP_X_SESSION_TOKEN'])) {
            return trim($_SERVER['HTTP_X_SESSION_TOKEN']);
        }

        // 3. Query string fallback for testing
        if (!empty($_GET['auth_token'])) {
            return trim((string)$_GET['auth_token']);
        }

        return null;
    }
}
