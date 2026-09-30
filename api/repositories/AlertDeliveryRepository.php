<?php
/**
 * Alert Delivery Repository
 * AI-Based Women Safety & Security Alert System
 * 
 * Tracks multi-channel alerts (SMS, WhatsApp, Push) delivered to emergency contacts.
 */

declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';

class AlertDeliveryRepository
{
    private PDO $pdo;

    public function __construct(?PDO $pdo = null)
    {
        $this->pdo = $pdo ?? Database::getConnection();
    }

    public function recordDelivery(string $sessionId, string $contactId, string $channel, string $status, ?string $body = null, ?string $providerMsgId = null): int
    {
        $now = gmdate('Y-m-d H:i:s');
        $sentAt = ($status === 'sent' || $status === 'delivered') ? $now : null;

        $stmt = $this->pdo->prepare("
            INSERT INTO alert_deliveries (
                emergency_session_id, contact_id, channel, status, provider_message_id, message_body, sent_at, created_at
            ) VALUES (
                :sid, :cid, :channel, :status, :pmid, :body, :sent_at, :now
            )
        ");
        $stmt->execute([
            ':sid' => $sessionId,
            ':cid' => $contactId,
            ':channel' => $channel,
            ':status' => $status,
            ':pmid' => $providerMsgId,
            ':body' => $body,
            ':sent_at' => $sentAt,
            ':now' => $now
        ]);
        return (int)$this->pdo->lastInsertId();
    }

    public function getDeliveriesForSession(string $sessionId): array
    {
        $stmt = $this->pdo->prepare("
            SELECT a.*, ec.name as contact_name, ec.phone_number
            FROM alert_deliveries a
            JOIN emergency_contacts ec ON a.contact_id = ec.id
            WHERE a.emergency_session_id = :session_id
            ORDER BY a.id ASC
        ");
        $stmt->execute([':session_id' => $sessionId]);
        return $stmt->fetchAll();
    }
}
