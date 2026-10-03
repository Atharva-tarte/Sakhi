<?php
/**
 * Assistant Conversation Repository
 * AI-Based Women Safety & Security Alert System
 */

declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';

class AssistantRepository
{
    private PDO $pdo;

    public function __construct(?PDO $pdo = null)
    {
        $this->pdo = $pdo ?? Database::getConnection();
    }

    public function recordMessage(string $userId, string $role, string $message, ?string $scenario = null, ?array $recommendations = null): int
    {
        $now = gmdate('Y-m-d H:i:s');
        $stmt = $this->pdo->prepare("
            INSERT INTO assistant_messages (user_id, role, message, scenario_type, recommendations_json, created_at)
            VALUES (:uid, :role, :msg, :scenario, :recs, :now)
        ");
        $stmt->execute([
            ':uid' => $userId,
            ':role' => $role,
            ':msg' => $message,
            ':scenario' => $scenario,
            ':recs' => $recommendations ? json_encode($recommendations) : null,
            ':now' => $now
        ]);
        return (int)$this->pdo->lastInsertId();
    }

    public function getHistory(string $userId, int $limit = 30): array
    {
        $stmt = $this->pdo->prepare("
            SELECT id, role, message, scenario_type, recommendations_json, created_at
            FROM assistant_messages
            WHERE user_id = :uid
            ORDER BY id ASC
            LIMIT :limit
        ");
        $stmt->bindValue(':uid', $userId, PDO::PARAM_STR);
        $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
        $stmt->execute();
        $rows = $stmt->fetchAll();

        return array_map(function($r) {
            $r['recommendations'] = !empty($r['recommendations_json']) ? json_decode($r['recommendations_json'], true) : [];
            unset($r['recommendations_json']);
            return $r;
        }, $rows);
    }

    public function clearHistory(string $userId): bool
    {
        $stmt = $this->pdo->prepare("DELETE FROM assistant_messages WHERE user_id = :uid");
        return $stmt->execute([':uid' => $userId]);
    }
}

