<?php
/**
 * Privacy & Safety Preferences Repository
 * AI-Based Women Safety & Security Alert System
 */

declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';

class PrivacyRepository
{
    private PDO $pdo;

    public function __construct(?PDO $pdo = null)
    {
        $this->pdo = $pdo ?? Database::getConnection();
    }

    public function getSettings(string $userId): array
    {
        $stmt = $this->pdo->prepare("
            SELECT * FROM privacy_settings WHERE user_id = :uid LIMIT 1
        ");
        $stmt->execute([':uid' => $userId]);
        $row = $stmt->fetch();
        if (!$row) {
            $now = gmdate('Y-m-d H:i:s');
            $this->pdo->prepare("
                INSERT INTO privacy_settings (user_id, location_privacy, location_history, data_retention_days, analytics_enabled, updated_at)
                VALUES (:uid, 1, 0, 30, 0, :now)
            ")->execute([':uid' => $userId, ':now' => $now]);
            return [
                'user_id' => $userId,
                'location_privacy' => true,
                'location_history' => false,
                'data_retention_days' => 30,
                'analytics_enabled' => false
            ];
        }

        return [
            'user_id' => $row['user_id'],
            'location_privacy' => (bool)$row['location_privacy'],
            'location_history' => (bool)$row['location_history'],
            'data_retention_days' => (int)$row['data_retention_days'],
            'analytics_enabled' => (bool)$row['analytics_enabled']
        ];
    }

    public function updateSettings(string $userId, array $data): bool
    {
        $fields = [];
        $params = [':uid' => $userId, ':now' => gmdate('Y-m-d H:i:s')];

        if (isset($data['location_privacy'])) {
            $fields[] = "location_privacy = :lp";
            $params[':lp'] = (int)$data['location_privacy'];
        }
        if (isset($data['location_history'])) {
            $fields[] = "location_history = :lh";
            $params[':lh'] = (int)$data['location_history'];
        }
        if (isset($data['data_retention_days'])) {
            $fields[] = "data_retention_days = :drd";
            $params[':drd'] = (int)$data['data_retention_days'];
        }
        if (isset($data['analytics_enabled'])) {
            $fields[] = "analytics_enabled = :ae";
            $params[':ae'] = (int)$data['analytics_enabled'];
        }

        if (empty($fields)) return true;

        $sql = "UPDATE privacy_settings SET " . implode(', ', $fields) . ", updated_at = :now WHERE user_id = :uid";
        $stmt = $this->pdo->prepare($sql);
        return $stmt->execute($params);
    }
}
