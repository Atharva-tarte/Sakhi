<?php
/**
 * Emergency & Location Data Access Repository
 * AI-Based Women Safety & Security Alert System
 *
 * Implements a clean Repository pattern isolating business logic from SQL/PDO specifics.
 * Guarantees straightforward migration to MySQL/MariaDB or cloud databases.
 */

declare(strict_types=1);

require_once __DIR__ . '/db.php';

interface EmergencyRepositoryInterface
{
    public function createSession(string $sessionId, string $userId, string $type, string $authSecret, ?string $metaJson): bool;
    public function getSession(string $sessionId): ?array;
    public function updateSessionStatus(string $sessionId, string $status): bool;
    public function addLocationUpdate(string $sessionId, float $lat, float $lng, ?float $accuracy, ?float $speed, ?float $heading, ?float $altitude, string $recordedAt): int;
    public function getLatestLocation(string $sessionId): ?array;
    public function getLocationHistory(string $sessionId, int $limit = 50): array;
    public function createShareToken(string $token, string $sessionId, string $contactName, ?string $channel, string $expiresAt): bool;
    public function getTokenDetails(string $token): ?array;
    public function revokeToken(string $token): bool;
    public function revokeAllSessionTokens(string $sessionId): bool;
}

class EmergencySessionRepository implements EmergencyRepositoryInterface
{
    private PDO $pdo;

    public function __construct(?PDO $pdo = null)
    {
        $this->pdo = $pdo ?? SafetyDatabase::getConnection();
    }

    public function createSession(string $sessionId, string $userId, string $type, string $authSecret, ?string $metaJson): bool
    {
        $stmt = $this->pdo->prepare("
            INSERT INTO emergency_sessions (id, user_id, session_type, status, auth_secret, meta_json, started_at)
            VALUES (:id, :user_id, :type, 'ACTIVE', :auth_secret, :meta_json, :started_at)
        ");

        return $stmt->execute([
            ':id' => $sessionId,
            ':user_id' => $userId,
            ':type' => $type,
            ':auth_secret' => $authSecret,
            ':meta_json' => $metaJson,
            ':started_at' => gmdate('Y-m-d H:i:s')
        ]);
    }

    public function getSession(string $sessionId): ?array
    {
        $stmt = $this->pdo->prepare("
            SELECT id, user_id, session_type, status, auth_secret, meta_json, started_at, ended_at
            FROM emergency_sessions
            WHERE id = :id
            LIMIT 1
        ");
        $stmt->execute([':id' => $sessionId]);
        $result = $stmt->fetch();
        return $result ?: null;
    }

    public function updateSessionStatus(string $sessionId, string $status): bool
    {
        $endedAt = in_array($status, ['ENDED', 'CANCELLED'], true) ? gmdate('Y-m-d H:i:s') : null;
        $stmt = $this->pdo->prepare("
            UPDATE emergency_sessions
            SET status = :status, ended_at = :ended_at
            WHERE id = :id
        ");
        return $stmt->execute([
            ':status' => $status,
            ':ended_at' => $endedAt,
            ':id' => $sessionId
        ]);
    }

    public function addLocationUpdate(string $sessionId, float $lat, float $lng, ?float $accuracy, ?float $speed, ?float $heading, ?float $altitude, string $recordedAt): int
    {
        $stmt = $this->pdo->prepare("
            INSERT INTO location_updates (session_id, latitude, longitude, accuracy, speed, heading, altitude, recorded_at, created_at)
            VALUES (:session_id, :latitude, :longitude, :accuracy, :speed, :heading, :altitude, :recorded_at, :created_at)
        ");
        $stmt->execute([
            ':session_id' => $sessionId,
            ':latitude' => $lat,
            ':longitude' => $lng,
            ':accuracy' => $accuracy,
            ':speed' => $speed,
            ':heading' => $heading,
            ':altitude' => $altitude,
            ':recorded_at' => $recordedAt,
            ':created_at' => gmdate('Y-m-d H:i:s')
        ]);
        return (int)$this->pdo->lastInsertId();
    }

    public function getLatestLocation(string $sessionId): ?array
    {
        $stmt = $this->pdo->prepare("
            SELECT id, session_id, latitude, longitude, accuracy, speed, heading, altitude, recorded_at, created_at
            FROM location_updates
            WHERE session_id = :session_id
            ORDER BY id DESC
            LIMIT 1
        ");
        $stmt->execute([':session_id' => $sessionId]);
        $result = $stmt->fetch();
        return $result ?: null;
    }

    public function getLocationHistory(string $sessionId, int $limit = 50): array
    {
        $stmt = $this->pdo->prepare("
            SELECT id, latitude, longitude, accuracy, speed, heading, recorded_at
            FROM location_updates
            WHERE session_id = :session_id
            ORDER BY id DESC
            LIMIT :limit
        ");
        $stmt->bindValue(':session_id', $sessionId, PDO::PARAM_STR);
        $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
        $stmt->execute();
        return array_reverse($stmt->fetchAll());
    }

    public function createShareToken(string $token, string $sessionId, string $contactName, ?string $channel, string $expiresAt): bool
    {
        $stmt = $this->pdo->prepare("
            INSERT INTO location_share_tokens (token, session_id, contact_name, contact_channel, is_revoked, created_at, expires_at)
            VALUES (:token, :session_id, :contact_name, :channel, 0, :created_at, :expires_at)
        ");
        return $stmt->execute([
            ':token' => $token,
            ':session_id' => $sessionId,
            ':contact_name' => $contactName,
            ':channel' => $channel,
            ':created_at' => gmdate('Y-m-d H:i:s'),
            ':expires_at' => $expiresAt
        ]);
    }

    public function getTokenDetails(string $token): ?array
    {
        $stmt = $this->pdo->prepare("
            SELECT t.token, t.session_id, t.contact_name, t.contact_channel, t.is_revoked, t.expires_at,
                   s.session_type, s.status as session_status, s.started_at, s.ended_at
            FROM location_share_tokens t
            JOIN emergency_sessions s ON t.session_id = s.id
            WHERE t.token = :token
            LIMIT 1
        ");
        $stmt->execute([':token' => $token]);
        $res = $stmt->fetch();
        return $res ?: null;
    }

    public function revokeToken(string $token): bool
    {
        $stmt = $this->pdo->prepare("
            UPDATE location_share_tokens
            SET is_revoked = 1
            WHERE token = :token
        ");
        return $stmt->execute([':token' => $token]);
    }

    public function revokeAllSessionTokens(string $sessionId): bool
    {
        $stmt = $this->pdo->prepare("
            UPDATE location_share_tokens
            SET is_revoked = 1
            WHERE session_id = :session_id
        ");
        return $stmt->execute([':session_id' => $sessionId]);
    }
}
