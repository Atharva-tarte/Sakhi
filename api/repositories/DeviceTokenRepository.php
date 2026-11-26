<?php
/**
 * Device Token Repository
 * AI-Based Women Safety & Security Alert System
 */

declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';

class DeviceTokenRepository
{
    private PDO $pdo;

    public function __construct(?PDO $pdo = null)
    {
        $this->pdo = $pdo ?? Database::getConnection();
    }

    public function registerToken(
        string $userId,
        string $token,
        string $platform = 'android',
        ?string $endpoint = null,
        ?string $authKey = null,
        ?string $p256dhKey = null
    ): array {
        $now = gmdate('Y-m-d H:i:s');

        // Check if token already registered
        $stmt = $this->pdo->prepare("SELECT id, user_id FROM device_tokens WHERE token = :token LIMIT 1");
        $stmt->execute([':token' => $token]);
        $existing = $stmt->fetch();

        if ($existing) {
            // Update owner and timestamps if re-registered or refreshed
            $update = $this->pdo->prepare("
                UPDATE device_tokens
                SET user_id = :user_id, platform = :platform, endpoint = :endpoint,
                    auth_key = :auth_key, p256dh_key = :p256dh, updated_at = :updated_at
                WHERE id = :id
            ");
            $update->execute([
                ':user_id' => $userId,
                ':platform' => $platform,
                ':endpoint' => $endpoint,
                ':auth_key' => $authKey,
                ':p256dh' => $p256dhKey,
                ':updated_at' => $now,
                ':id' => $existing['id']
            ]);

            return [
                'id' => (int)$existing['id'],
                'token' => $token,
                'status' => 'updated'
            ];
        }

        $insert = $this->pdo->prepare("
            INSERT INTO device_tokens (user_id, token, platform, endpoint, auth_key, p256dh_key, updated_at, created_at)
            VALUES (:user_id, :token, :platform, :endpoint, :auth_key, :p256dh, :updated_at, :created_at)
        ");
        $insert->execute([
            ':user_id' => $userId,
            ':token' => $token,
            ':platform' => $platform,
            ':endpoint' => $endpoint,
            ':auth_key' => $authKey,
            ':p256dh' => $p256dhKey,
            ':updated_at' => $now,
            ':created_at' => $now
        ]);

        return [
            'id' => (int)$this->pdo->lastInsertId(),
            'token' => $token,
            'status' => 'registered'
        ];
    }

    public function unregisterToken(string $token): bool
    {
        $stmt = $this->pdo->prepare("DELETE FROM device_tokens WHERE token = :token");
        return $stmt->execute([':token' => $token]);
    }

    public function getTokensByUserId(string $userId): array
    {
        $stmt = $this->pdo->prepare("
            SELECT id, user_id, token, platform, endpoint, auth_key, p256dh_key, updated_at, created_at
            FROM device_tokens
            WHERE user_id = :user_id
            ORDER BY updated_at DESC
        ");
        $stmt->execute([':user_id' => $userId]);
        return $stmt->fetchAll();
    }
}
