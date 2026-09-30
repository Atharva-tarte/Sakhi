<?php
/**
 * Emergency Call Escalation Attempt Repository
 * AI-Based Women Safety & Security Alert System
 * 
 * Enforces the strict rule:
 * - Exactly one call attempt per contact per SOS session.
 * - Sequential execution according to priority.
 */

declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';

class CallAttemptRepository
{
    private PDO $pdo;

    public function __construct(?PDO $pdo = null)
    {
        $this->pdo = $pdo ?? Database::getConnection();
    }

    public function getAttemptsForSession(string $sessionId): array
    {
        $stmt = $this->pdo->prepare("
            SELECT c.*, ec.name as contact_name, ec.phone_number, ec.priority
            FROM call_attempts c
            JOIN emergency_contacts ec ON c.contact_id = ec.id
            WHERE c.emergency_session_id = :session_id
            ORDER BY c.attempt_number ASC
        ");
        $stmt->execute([':session_id' => $sessionId]);
        return $stmt->fetchAll();
    }

    public function hasContactBeenCalled(string $sessionId, string $contactId): bool
    {
        $stmt = $this->pdo->prepare("
            SELECT COUNT(*) FROM call_attempts
            WHERE emergency_session_id = :session_id AND contact_id = :contact_id
        ");
        $stmt->execute([':session_id' => $sessionId, ':contact_id' => $contactId]);
        return ((int)$stmt->fetchColumn()) > 0;
    }

    public function hasAnyCallAnswered(string $sessionId): bool
    {
        $stmt = $this->pdo->prepare("
            SELECT COUNT(*) FROM call_attempts
            WHERE emergency_session_id = :session_id AND status = 'answered'
        ");
        $stmt->execute([':session_id' => $sessionId]);
        return ((int)$stmt->fetchColumn()) > 0;
    }

    public function getActiveCallAttempt(string $sessionId): ?array
    {
        $stmt = $this->pdo->prepare("
            SELECT * FROM call_attempts
            WHERE emergency_session_id = :session_id AND status IN ('queued', 'dialing', 'ringing')
            LIMIT 1
        ");
        $stmt->execute([':session_id' => $sessionId]);
        $row = $stmt->fetch();
        return $row ?: null;
    }

    public function recordAttempt(string $sessionId, string $contactId, int $attemptNum, string $status = 'dialing', ?string $providerCallId = null): int
    {
        // Enforce the one-call-per-contact rule
        if ($this->hasContactBeenCalled($sessionId, $contactId)) {
            throw new Exception("Contact $contactId has already been called in this session.");
        }

        $now = gmdate('Y-m-d H:i:s');
        $stmt = $this->pdo->prepare("
            INSERT INTO call_attempts (
                emergency_session_id, contact_id, attempt_number, status, started_at, provider_call_id, created_at
            ) VALUES (
                :sid, :cid, :num, :status, :started_at, :pcid, :now
            )
        ");
        $stmt->execute([
            ':sid' => $sessionId,
            ':cid' => $contactId,
            ':num' => $attemptNum,
            ':status' => $status,
            ':started_at' => $now,
            ':pcid' => $providerCallId,
            ':now' => $now
        ]);
        return (int)$this->pdo->lastInsertId();
    }

    public function updateAttemptStatus(int $attemptId, string $status, ?string $failureReason = null): bool
    {
        $now = gmdate('Y-m-d H:i:s');
        $answeredAt = ($status === 'answered') ? $now : null;
        $endedAt = in_array($status, ['answered', 'rejected', 'no_answer', 'unreachable', 'failed', 'completed'], true) ? $now : null;

        $stmt = $this->pdo->prepare("
            UPDATE call_attempts
            SET status = :status,
                answered_at = COALESCE(answered_at, :answered_at),
                ended_at = :ended_at,
                failure_reason = :reason
            WHERE id = :id
        ");
        return $stmt->execute([
            ':status' => $status,
            ':answered_at' => $answeredAt,
            ':ended_at' => $endedAt,
            ':reason' => $failureReason,
            ':id' => $attemptId
        ]);
    }
}
