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

    public function recordDelivery(
        string $sessionId,
        string $contactId,
        string $channel,
        string $status,
        ?string $body = null,
        ?string $providerMsgId = null,
        ?string $provider = null,
        ?string $errorCode = null,
        ?string $failureReason = null
    ): int {
        $now = gmdate('Y-m-d H:i:s');
        $sentAt = ($status === 'sent' || $status === 'delivered') ? $now : null;
        $failedAt = ($status === 'failed' || $status === 'not_configured') ? $now : null;
        $deliveredAt = ($status === 'delivered') ? $now : null;

        $stmt = $this->pdo->prepare("
            INSERT INTO alert_deliveries (
                emergency_session_id, contact_id, channel, status, provider, provider_message_id, 
                message_body, error_code, failure_reason, sent_at, delivered_at, failed_at, created_at
            ) VALUES (
                :sid, :cid, :channel, :status, :provider, :pmid, 
                :body, :err_code, :fail_reason, :sent_at, :del_at, :failed_at, :now
            )
        ");
        $stmt->execute([
            ':sid' => $sessionId,
            ':cid' => $contactId,
            ':channel' => $channel,
            ':status' => $status,
            ':provider' => $provider,
            ':pmid' => $providerMsgId,
            ':body' => $body,
            ':err_code' => $errorCode,
            ':fail_reason' => $failureReason,
            ':sent_at' => $sentAt,
            ':del_at' => $deliveredAt,
            ':failed_at' => $failedAt,
            ':now' => $now
        ]);
        return (int)$this->pdo->lastInsertId();
    }

    public function getDeliveriesForSession(string $sessionId): array
    {
        $stmt = $this->pdo->prepare("
            SELECT a.*, ec.name as contact_name, ec.phone_number, ec.priority as contact_priority
            FROM alert_deliveries a
            LEFT JOIN emergency_contacts ec ON a.contact_id = ec.id
            WHERE a.emergency_session_id = :session_id
            ORDER BY ec.priority ASC, a.id ASC
        ");
        $stmt->execute([':session_id' => $sessionId]);
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }
}
