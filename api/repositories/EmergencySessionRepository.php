<?php
/**
 * Emergency Session Repository
 * AI-Based Women Safety & Security Alert System
 */

declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';

class EmergencySessionRepository
{
    private PDO $pdo;

    public function __construct(?PDO $pdo = null)
    {
        $this->pdo = $pdo ?? Database::getConnection();
    }

    public function getActiveSessionForUser(string $userId, string $type = 'SOS'): ?array
    {
        $stmt = $this->pdo->prepare("
            SELECT * FROM emergency_sessions
            WHERE user_id = :user_id AND session_type = :type AND status = 'ACTIVE'
            ORDER BY started_at DESC LIMIT 1
        ");
        $stmt->execute([':user_id' => $userId, ':type' => $type]);
        $res = $stmt->fetch();
        return $res ?: null;
    }

    public function getById(string $sessionId): ?array
    {
        $stmt = $this->pdo->prepare("
            SELECT * FROM emergency_sessions WHERE id = :id LIMIT 1
        ");
        $stmt->execute([':id' => $sessionId]);
        $res = $stmt->fetch();
        return $res ?: null;
    }

    /**
     * Creates session with concurrency protection (idempotency check).
     */
    public function createSession(string $sessionId, string $userId, string $type, string $authSecret, ?string $metaJson, string $triggerType = 'HOLD_BUTTON'): bool
    {
        // Concurrency lock: Check if already an active session of this type for user
        $active = $this->getActiveSessionForUser($userId, $type);
        if ($active) {
            return false; // Already active, prevent duplicate session creation
        }

        $now = gmdate('Y-m-d H:i:s');
        $stmt = $this->pdo->prepare("
            INSERT INTO emergency_sessions (
                id, user_id, session_type, status, trigger_type, auth_secret, meta_json, started_at, created_at, updated_at
            ) VALUES (
                :id, :user_id, :type, 'ACTIVE', :trigger_type, :auth_secret, :meta_json, :started_at, :created_at, :updated_at
            )
        ");
        return $stmt->execute([
            ':id' => $sessionId,
            ':user_id' => $userId,
            ':type' => $type,
            ':trigger_type' => $triggerType,
            ':auth_secret' => $authSecret,
            ':meta_json' => $metaJson,
            ':started_at' => $now,
            ':created_at' => $now,
            ':updated_at' => $now
        ]);
    }

    public function endSession(string $sessionId, string $reason = 'USER_RESOLVED'): bool
    {
        $now = gmdate('Y-m-d H:i:s');
        $stmt = $this->pdo->prepare("
            UPDATE emergency_sessions
            SET status = 'RESOLVED', ended_at = :ended_at, ended_reason = :reason, updated_at = :updated_at
            WHERE id = :id AND status = 'ACTIVE'
        ");
        return $stmt->execute([
            ':ended_at' => $now,
            ':reason' => $reason,
            ':updated_at' => $now,
            ':id' => $sessionId
        ]);
    }

    public function updateLastLocation(string $sessionId, float $lat, float $lng, ?float $accuracy, ?float $speed, ?float $heading): bool
    {
        $now = gmdate('Y-m-d H:i:s');
        $stmt = $this->pdo->prepare("
            UPDATE emergency_sessions
            SET last_latitude = :lat,
                last_longitude = :lng,
                last_accuracy = :acc,
                last_speed = :spd,
                last_heading = :hdg,
                last_location_at = :loc_at,
                updated_at = :updated_at
            WHERE id = :id
        ");
        return $stmt->execute([
            ':lat' => $lat,
            ':lng' => $lng,
            ':acc' => $accuracy,
            ':spd' => $speed,
            ':hdg' => $heading,
            ':loc_at' => $now,
            ':updated_at' => $now,
            ':id' => $sessionId
        ]);
    }

    public function getEmergencyHistory(string $userId, int $limit = 20): array
    {
        $stmt = $this->pdo->prepare("
            SELECT s.*, 
                   (SELECT COUNT(*) FROM call_attempts WHERE emergency_session_id = s.id) as calls_count,
                   (SELECT COUNT(*) FROM alert_deliveries WHERE emergency_session_id = s.id) as alerts_count
            FROM emergency_sessions s
            WHERE s.user_id = :user_id AND s.session_type = 'SOS'
            ORDER BY s.started_at DESC
            LIMIT :limit
        ");
        $stmt->bindValue(':user_id', $userId, PDO::PARAM_STR);
        $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
        $stmt->execute();
        return $stmt->fetchAll();
    }
}
