<?php
/**
 * Location Telemetry Repository
 * AI-Based Women Safety & Security Alert System
 */

declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../utils/Validator.php';

class LocationRepository
{
    private PDO $pdo;

    public function __construct(?PDO $pdo = null)
    {
        $this->pdo = $pdo ?? Database::getConnection();
    }

    public function addLocationUpdate(string $sessionId, float $lat, float $lng, ?float $accuracy, ?float $speed, ?float $heading, ?float $altitude, string $recordedAt): int
    {
        if (!Validator::validateCoordinates($lat, $lng)) {
            throw new InvalidArgumentException("Coordinates out of range: ($lat, $lng)");
        }

        $now = gmdate('Y-m-d H:i:s');
        $stmt = $this->pdo->prepare("
            INSERT INTO location_updates (
                session_id, latitude, longitude, accuracy, speed, heading, altitude, recorded_at, created_at
            ) VALUES (
                :sid, :lat, :lng, :acc, :spd, :hdg, :alt, :rec, :now
            )
        ");
        $stmt->execute([
            ':sid' => $sessionId,
            ':lat' => $lat,
            ':lng' => $lng,
            ':acc' => $accuracy,
            ':spd' => $speed,
            ':hdg' => $heading,
            ':alt' => $altitude,
            ':rec' => $recordedAt,
            ':now' => $now
        ]);
        return (int)$this->pdo->lastInsertId();
    }

    public function getLatest(string $sessionId): ?array
    {
        $stmt = $this->pdo->prepare("
            SELECT * FROM location_updates
            WHERE session_id = :sid
            ORDER BY id DESC LIMIT 1
        ");
        $stmt->execute([':sid' => $sessionId]);
        $row = $stmt->fetch();
        return $row ?: null;
    }

    public function getHistory(string $sessionId, int $limit = 60): array
    {
        $stmt = $this->pdo->prepare("
            SELECT id, latitude, longitude, accuracy, speed, heading, altitude, recorded_at
            FROM location_updates
            WHERE session_id = :sid
            ORDER BY id DESC LIMIT :limit
        ");
        $stmt->bindValue(':sid', $sessionId, PDO::PARAM_STR);
        $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
        $stmt->execute();
        return array_reverse($stmt->fetchAll());
    }

    public function deleteExpiredLocationData(int $retentionDays = 30): int
    {
        $cutoff = gmdate('Y-m-d H:i:s', time() - ($retentionDays * 86400));
        $stmt = $this->pdo->prepare("
            DELETE FROM location_updates WHERE created_at < :cutoff
        ");
        $stmt->execute([':cutoff' => $cutoff]);
        return $stmt->rowCount();
    }
}
