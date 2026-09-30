<?php
/**
 * Notification Repository
 * AI-Based Women Safety & Security Alert System
 */

declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';

class NotificationRepository
{
    private PDO $pdo;

    public function __construct(?PDO $pdo = null)
    {
        $this->pdo = $pdo ?? Database::getConnection();
    }

    public function getNotifications(string $userId, int $limit = 20): array
    {
        $stmt = $this->pdo->prepare("
            SELECT * FROM notifications WHERE user_id = :uid ORDER BY created_at DESC LIMIT :limit
        ");
        $stmt->bindValue(':uid', $userId, PDO::PARAM_STR);
        $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
        $stmt->execute();
        return $stmt->fetchAll();
    }

    public function createNotification(string $userId, string $type, string $title, string $message, ?array $data = null): string
    {
        $id = 'notif_' . bin2hex(random_bytes(16));
        $now = gmdate('Y-m-d H:i:s');
        $stmt = $this->pdo->prepare("
            INSERT INTO notifications (id, user_id, type, title, message, data_json, created_at)
            VALUES (:id, :uid, :type, :title, :msg, :data, :now)
        ");
        $stmt->execute([
            ':id' => $id,
            ':uid' => $userId,
            ':type' => $type,
            ':title' => $title,
            ':msg' => $message,
            ':data' => $data ? json_encode($data) : null,
            ':now' => $now
        ]);
        return $id;
    }

    public function markAsRead(string $id, string $userId): bool
    {
        $now = gmdate('Y-m-d H:i:s');
        $stmt = $this->pdo->prepare("
            UPDATE notifications SET read_at = :now WHERE id = :id AND user_id = :uid
        ");
        return $stmt->execute([':now' => $now, ':id' => $id, ':uid' => $userId]);
    }
}
