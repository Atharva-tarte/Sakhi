<?php
/**
 * Safety Timer Repository
 * AI-Based Women Safety & Security Alert System
 */

declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';

class SafetyTimerRepository
{
    private PDO $pdo;

    public function __construct(?PDO $pdo = null)
    {
        $this->pdo = $pdo ?? Database::getConnection();
    }

    public function getActiveTimer(string $userId): ?array
    {
        $stmt = $this->pdo->prepare("
            SELECT * FROM safety_timers WHERE user_id = :uid AND status = 'active' ORDER BY started_at DESC LIMIT 1
        ");
        $stmt->execute([':uid' => $userId]);
        $row = $stmt->fetch();
        return $row ?: null;
    }

    public function startTimer(string $userId, int $durationSeconds): string
    {
        $id = 'timer_' . bin2hex(random_bytes(16));
        $now = time();
        $startedAt = gmdate('Y-m-d H:i:s', $now);
        $expiresAt = gmdate('Y-m-d H:i:s', $now + $durationSeconds);

        $stmt = $this->pdo->prepare("
            INSERT INTO safety_timers (id, user_id, duration_seconds, started_at, expires_at, status, created_at)
            VALUES (:id, :uid, :duration, :started_at, :expires_at, 'active', :created_at)
        ");
        $stmt->execute([
            ':id' => $id,
            ':uid' => $userId,
            ':duration' => $durationSeconds,
            ':started_at' => $startedAt,
            ':expires_at' => $expiresAt,
            ':created_at' => $startedAt
        ]);
        return $id;
    }

    public function updateStatus(string $timerId, string $userId, string $status, ?string $emergencySessionId = null): bool
    {
        $now = gmdate('Y-m-d H:i:s');
        $stmt = $this->pdo->prepare("
            UPDATE safety_timers
            SET status = :status, completed_at = :completed_at, emergency_session_id = :esid
            WHERE id = :id AND user_id = :uid
        ");
        return $stmt->execute([
            ':status' => $status,
            ':completed_at' => $now,
            ':esid' => $emergencySessionId,
            ':id' => $timerId,
            ':uid' => $userId
        ]);
    }
}
