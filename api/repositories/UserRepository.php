<?php
/**
 * User Repository
 * AI-Based Women Safety & Security Alert System
 */

declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';

class UserRepository
{
    private PDO $pdo;

    public function __construct(?PDO $pdo = null)
    {
        $this->pdo = $pdo ?? Database::getConnection();
    }

    public function findById(string $id): ?array
    {
        $stmt = $this->pdo->prepare("
            SELECT id, name, email, phone, avatar, status, auth_provider, google_id, email_verified_at, phone_verified_at, created_at, updated_at, last_login_at
            FROM users WHERE id = :id LIMIT 1
        ");
        $stmt->execute([':id' => $id]);
        $res = $stmt->fetch();
        return $res ?: null;
    }

    public function findByEmail(string $email): ?array
    {
        $stmt = $this->pdo->prepare("
            SELECT id, name, email, phone, password_hash, avatar, status, auth_provider, google_id
            FROM users WHERE email = :email LIMIT 1
        ");
        $stmt->execute([':email' => strtolower(trim($email))]);
        $res = $stmt->fetch();
        return $res ?: null;
    }

    public function findByGoogleId(string $googleId): ?array
    {
        $stmt = $this->pdo->prepare("
            SELECT id, name, email, phone, password_hash, avatar, status, auth_provider, google_id
            FROM users WHERE google_id = :google_id LIMIT 1
        ");
        $stmt->execute([':google_id' => trim($googleId)]);
        $res = $stmt->fetch();
        return $res ?: null;
    }

    public function linkGoogleId(string $userId, string $googleId): bool
    {
        $stmt = $this->pdo->prepare("
            UPDATE users SET google_id = :google_id, updated_at = :now WHERE id = :id
        ");
        return $stmt->execute([
            ':google_id' => trim($googleId),
            ':now' => gmdate('Y-m-d H:i:s'),
            ':id' => $userId
        ]);
    }

    public function create(array $data): string
    {
        $id = 'usr_' . bin2hex(random_bytes(16));
        $now = gmdate('Y-m-d H:i:s');

        $stmt = $this->pdo->prepare("
            INSERT INTO users (id, name, email, phone, password_hash, avatar, status, auth_provider, google_id, email_verified_at, created_at, updated_at)
            VALUES (:id, :name, :email, :phone, :password_hash, :avatar, 'active', :auth_provider, :google_id, :email_verified_at, :created_at, :updated_at)
        ");
        $stmt->execute([
            ':id' => $id,
            ':name' => $data['name'],
            ':email' => strtolower(trim($data['email'])),
            ':phone' => $data['phone'] ?? '',
            ':password_hash' => $data['password_hash'] ?? password_hash(bin2hex(random_bytes(16)), PASSWORD_DEFAULT),
            ':avatar' => $data['avatar'] ?? 'assets/avatar.png',
            ':auth_provider' => $data['auth_provider'] ?? 'email',
            ':google_id' => $data['google_id'] ?? null,
            ':email_verified_at' => !empty($data['email_verified']) ? $now : null,
            ':created_at' => $now,
            ':updated_at' => $now
        ]);

        return $id;
    }

    public function updateProfile(string $userId, array $data): bool
    {
        $fields = [];
        $params = [':id' => $userId, ':updated_at' => gmdate('Y-m-d H:i:s')];

        if (isset($data['name'])) {
            $fields[] = "name = :name";
            $params[':name'] = $data['name'];
        }
        if (isset($data['phone'])) {
            $fields[] = "phone = :phone";
            $params[':phone'] = $data['phone'];
        }
        if (isset($data['avatar'])) {
            $fields[] = "avatar = :avatar";
            $params[':avatar'] = $data['avatar'];
        }

        if (empty($fields)) return true;

        $sql = "UPDATE users SET " . implode(', ', $fields) . ", updated_at = :updated_at WHERE id = :id";
        $stmt = $this->pdo->prepare($sql);
        return $stmt->execute($params);
    }

    public function updatePassword(string $userId, string $passwordHash): bool
    {
        $stmt = $this->pdo->prepare("
            UPDATE users SET password_hash = :hash, updated_at = :now WHERE id = :id
        ");
        return $stmt->execute([
            ':hash' => $passwordHash,
            ':now' => gmdate('Y-m-d H:i:s'),
            ':id' => $userId
        ]);
    }

    public function createToken(string $userId, ?string $deviceInfo = null, int $lifetimeHours = 720): string
    {
        $token = 'tok_' . bin2hex(random_bytes(32));
        $now = gmdate('Y-m-d H:i:s');
        $expiresAt = gmdate('Y-m-d H:i:s', time() + ($lifetimeHours * 3600));

        $stmt = $this->pdo->prepare("
            INSERT INTO user_tokens (token, user_id, device_info, expires_at, created_at)
            VALUES (:token, :user_id, :device_info, :expires_at, :created_at)
        ");
        $stmt->execute([
            ':token' => $token,
            ':user_id' => $userId,
            ':device_info' => $deviceInfo,
            ':expires_at' => $expiresAt,
            ':created_at' => $now
        ]);

        return $token;
    }

    public function getUserByToken(string $token): ?array
    {
        $now = gmdate('Y-m-d H:i:s');
        $stmt = $this->pdo->prepare("
            SELECT u.id, u.name, u.email, u.phone, u.avatar, u.status, t.expires_at
            FROM user_tokens t
            JOIN users u ON t.user_id = u.id
            WHERE t.token = :token AND t.expires_at > :now
            LIMIT 1
        ");
        $stmt->execute([':token' => $token, ':now' => $now]);
        $res = $stmt->fetch();
        return $res ?: null;
    }

    public function revokeToken(string $token): bool
    {
        $stmt = $this->pdo->prepare("DELETE FROM user_tokens WHERE token = :token");
        return $stmt->execute([':token' => $token]);
    }

    public function deleteAllUserData(string $userId): bool
    {
        $this->pdo->beginTransaction();
        try {
            // Delete all user related rows with cascade
            $tables = [
                'user_tokens',
                'emergency_contacts',
                'emergency_sessions',
                'journeys',
                'safety_timers',
                'privacy_settings',
                'safety_preferences',
                'notifications',
                'assistant_messages',
                'audit_logs'
            ];
            foreach ($tables as $table) {
                $stmt = $this->pdo->prepare("DELETE FROM $table WHERE user_id = :uid");
                $stmt->execute([':uid' => $userId]);
            }
            $stmtUser = $this->pdo->prepare("DELETE FROM users WHERE id = :uid");
            $stmtUser->execute([':uid' => $userId]);

            $this->pdo->commit();
            return true;
        } catch (Throwable $e) {
            $this->pdo->rollBack();
            throw $e;
        }
    }
}
