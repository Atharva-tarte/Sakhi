<?php
/**
 * Journey Repository
 * AI-Based Women Safety & Security Alert System
 */

declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';

class JourneyRepository
{
    private PDO $pdo;

    public function __construct(?PDO $pdo = null)
    {
        $this->pdo = $pdo ?? Database::getConnection();
    }

    public function getActiveJourney(string $userId): ?array
    {
        $stmt = $this->pdo->prepare("
            SELECT * FROM journeys WHERE user_id = :uid AND status IN ('planned', 'active', 'on_track') ORDER BY started_at DESC LIMIT 1
        ");
        $stmt->execute([':uid' => $userId]);
        $row = $stmt->fetch();
        return $row ?: null;
    }

    public function getById(string $id, string $userId): ?array
    {
        $stmt = $this->pdo->prepare("
            SELECT * FROM journeys WHERE id = :id AND user_id = :uid LIMIT 1
        ");
        $stmt->execute([':id' => $id, ':uid' => $userId]);
        $row = $stmt->fetch();
        return $row ?: null;
    }

    public function createJourney(array $data): string
    {
        $id = 'jrn_' . bin2hex(random_bytes(16));
        $now = gmdate('Y-m-d H:i:s');

        $stmt = $this->pdo->prepare("
            INSERT INTO journeys (
                id, user_id, destination_name, destination_address, destination_latitude, destination_longitude,
                origin_latitude, origin_longitude, trusted_contact_id, status, eta_minutes, estimated_duration_minutes,
                started_at, created_at
            ) VALUES (
                :id, :user_id, :dest_name, :dest_address, :dest_lat, :dest_lng,
                :origin_lat, :origin_lng, :contact_id, 'active', :eta, :est_duration,
                :now, :now
            )
        ");
        $stmt->execute([
            ':id' => $id,
            ':user_id' => $data['user_id'],
            ':dest_name' => $data['destination_name'],
            ':dest_address' => $data['destination_address'] ?? null,
            ':dest_lat' => $data['destination_latitude'] ?? null,
            ':dest_lng' => $data['destination_longitude'] ?? null,
            ':origin_lat' => $data['origin_latitude'] ?? null,
            ':origin_lng' => $data['origin_longitude'] ?? null,
            ':contact_id' => $data['trusted_contact_id'] ?? null,
            ':eta' => $data['eta_minutes'] ?? 18,
            ':est_duration' => $data['estimated_duration_minutes'] ?? 32,
            ':now' => $now
        ]);
        return $id;
    }

    public function endJourney(string $id, string $userId, string $status = 'completed'): bool
    {
        $now = gmdate('Y-m-d H:i:s');
        $stmt = $this->pdo->prepare("
            UPDATE journeys SET status = :status, ended_at = :ended_at WHERE id = :id AND user_id = :uid
        ");
        return $stmt->execute([
            ':status' => $status,
            ':ended_at' => $now,
            ':id' => $id,
            ':uid' => $userId
        ]);
    }
}
