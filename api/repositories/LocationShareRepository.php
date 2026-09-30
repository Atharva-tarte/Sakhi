<?php
/**
 * Location Share Token Repository
 * AI-Based Women Safety & Security Alert System
 * 
 * Manages cryptographic, revocable viewer tokens for emergency contacts.
 */

declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';

class LocationShareRepository
{
    private PDO $pdo;

    public function __construct(?PDO $pdo = null)
    {
        $this->pdo = $pdo ?? Database::getConnection();
    }

    public function createToken(string $token, string $sessionId, string $contactName, ?string $contactId = null, ?string $channel = 'IN_APP', int $expiryHours = 24): bool
    {
        $now = gmdate('Y-m-d H:i:s');
        $expiresAt = gmdate('Y-m-d H:i:s', time() + ($expiryHours * 3600));

        $stmt = $this->pdo->prepare("
            INSERT INTO location_share_tokens (
                token, session_id, contact_id, contact_name, contact_channel, is_revoked, created_at, expires_at
            ) VALUES (
                :token, :sid, :cid, :cname, :channel, 0, :now, :expires_at
            )
        ");
        return $stmt->execute([
            ':token' => $token,
            ':sid' => $sessionId,
            ':cid' => $contactId,
            ':cname' => $contactName,
            ':channel' => $channel,
            ':now' => $now,
            ':expires_at' => $expiresAt
        ]);
    }

    public function getTokenDetails(string $token): ?array
    {
        $stmt = $this->pdo->prepare("
            SELECT t.token, t.session_id, t.contact_id, t.contact_name, t.contact_channel, t.is_revoked, t.expires_at,
                   s.session_type, s.status as session_status, s.started_at, s.ended_at, s.user_id,
                   u.name as user_name
            FROM location_share_tokens t
            JOIN emergency_sessions s ON t.session_id = s.id
            LEFT JOIN users u ON s.user_id = u.id
            WHERE t.token = :token
            LIMIT 1
        ");
        $stmt->execute([':token' => $token]);
        $row = $stmt->fetch();
        return $row ?: null;
    }

    public function isValidToken(string $token): bool
    {
        $details = $this->getTokenDetails($token);
        if (!$details) return false;
        if (!empty($details['is_revoked'])) return false;
        if ($details['expires_at'] < gmdate('Y-m-d H:i:s')) return false;
        return true;
    }

    public function revokeToken(string $token): bool
    {
        $stmt = $this->pdo->prepare("
            UPDATE location_share_tokens SET is_revoked = 1 WHERE token = :token
        ");
        return $stmt->execute([':token' => $token]);
    }

    public function revokeAllSessionTokens(string $sessionId): bool
    {
        $stmt = $this->pdo->prepare("
            UPDATE location_share_tokens SET is_revoked = 1 WHERE session_id = :sid
        ");
        return $stmt->execute([':sid' => $sessionId]);
    }
}
