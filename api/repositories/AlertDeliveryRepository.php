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

    public function upsertDeviceDelivery(
        string $sessionId,
        string $contactId,
        string $channel,
        string $status,
        ?string $body = null,
        ?string $providerMsgId = null,
        string $provider = 'native_device_sim',
        ?string $errorCode = null,
        ?string $failureReason = null
    ): bool {
        $now = gmdate('Y-m-d H:i:s');
        $sentAt = ($status === 'sent' || $status === 'delivered') ? $now : null;
        $failedAt = in_array($status, ['failed', 'sim_unavailable', 'permission_denied', 'undelivered'], true) ? $now : null;
        $deliveredAt = ($status === 'delivered') ? $now : null;

        $stmt = $this->pdo->prepare("
            SELECT id FROM alert_deliveries 
            WHERE emergency_session_id = :sid AND contact_id = :cid AND channel = :channel
            LIMIT 1
        ");
        $stmt->execute([':sid' => $sessionId, ':cid' => $contactId, ':channel' => $channel]);
        $existingId = $stmt->fetchColumn();

        if ($existingId) {
            $update = $this->pdo->prepare("
                UPDATE alert_deliveries
                SET status = :status,
                    provider = :provider,
                    provider_message_id = COALESCE(:pmid, provider_message_id),
                    message_body = COALESCE(:body, message_body),
                    error_code = :err_code,
                    failure_reason = :fail_reason,
                    sent_at = COALESCE(:sent_at, sent_at),
                    delivered_at = COALESCE(:del_at, delivered_at),
                    failed_at = COALESCE(:failed_at, failed_at)
                WHERE id = :id
            ");
            return $update->execute([
                ':status' => $status,
                ':provider' => $provider,
                ':pmid' => $providerMsgId,
                ':body' => $body,
                ':err_code' => $errorCode,
                ':fail_reason' => $failureReason,
                ':sent_at' => $sentAt,
                ':del_at' => $deliveredAt,
                ':failed_at' => $failedAt,
                ':id' => $existingId
            ]);
        } else {
            $insert = $this->pdo->prepare("
                INSERT INTO alert_deliveries (
                    emergency_session_id, contact_id, channel, status, provider, provider_message_id, 
                    message_body, error_code, failure_reason, sent_at, delivered_at, failed_at, created_at
                ) VALUES (
                    :sid, :cid, :channel, :status, :provider, :pmid, 
                    :body, :err_code, :fail_reason, :sent_at, :del_at, :failed_at, :now
                )
            ");
            return $insert->execute([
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
        }
    }

    public function updateDeliveryStatusByProviderId(
        string $providerMessageId,
        string $status,
        ?string $errorCode = null,
        ?string $failureReason = null
    ): bool {
        $now = gmdate('Y-m-d H:i:s');
        $deliveredAt = ($status === 'delivered') ? $now : null;
        $failedAt = ($status === 'failed' || $status === 'undelivered') ? $now : null;

        $stmt = $this->pdo->prepare("
            UPDATE alert_deliveries
            SET status = :status,
                error_code = COALESCE(:err_code, error_code),
                failure_reason = COALESCE(:fail_reason, failure_reason),
                delivered_at = COALESCE(:del_at, delivered_at),
                failed_at = COALESCE(:failed_at, failed_at)
            WHERE provider_message_id = :pmid
        ");
        return $stmt->execute([
            ':status' => $status,
            ':err_code' => $errorCode,
            ':fail_reason' => $failureReason,
            ':del_at' => $deliveredAt,
            ':failed_at' => $failedAt,
            ':pmid' => $providerMessageId
        ]);
    }
}
