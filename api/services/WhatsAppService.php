<?php
/**
 * WhatsApp Delivery Service
 * AI-Based Women Safety & Security Alert System
 * 
 * Central coordinator for WhatsApp delivery to emergency contacts.
 * Pluggable provider architecture supporting WhatsAppCloudProvider or Mock.
 * Records every message attempt in SQLite alert_deliveries.
 * Does NOT send messages for continuous GPS updates (URL vehicle only).
 */

declare(strict_types=1);

require_once __DIR__ . '/../repositories/AlertDeliveryRepository.php';
require_once __DIR__ . '/WhatsAppProviderInterface.php';
require_once __DIR__ . '/WhatsAppCloudProvider.php';
require_once __DIR__ . '/../config/whatsapp.php';

class WhatsAppService
{
    private AlertDeliveryRepository $alertRepo;
    private WhatsAppProviderInterface $provider;

    public function __construct(
        ?AlertDeliveryRepository $alertRepo = null,
        ?WhatsAppProviderInterface $provider = null
    ) {
        $this->alertRepo = $alertRepo ?? new AlertDeliveryRepository();
        $this->provider = $provider ?? new WhatsAppCloudProvider();
    }

    /**
     * Dispatches secure live location link via WhatsApp to an emergency contact.
     * 
     * @param string $sessionId Emergency or Location Share session ID
     * @param array $contact Contact data array [id, name, phone_number, ...]
     * @param string $userName User name initiating the share
     * @param string $liveUrl Cryptographically secure live tracking link
     * @param string $sessionType 'LOCATION_SHARE' or 'SOS'
     */
    public function sendLiveLocationLink(
        string $sessionId,
        array $contact,
        string $userName,
        string $liveUrl,
        string $sessionType = 'LOCATION_SHARE'
    ): array {
        $contactId = (string)($contact['id'] ?? 'contact_temp');
        $contactName = (string)($contact['name'] ?? 'Emergency Contact');
        $phone = (string)($contact['phone_number'] ?? '');

        // Delegate to configured WhatsApp Provider
        $result = $this->provider->sendLocationShareMessage(
            $phone,
            $contactName,
            $userName,
            $liveUrl,
            $sessionType
        );

        $status = $result['success'] ? ($result['status'] ?? 'sent') : ($result['status'] === 'NOT_CONFIGURED' ? 'not_configured' : 'failed');
        $providerMsgId = $result['provider_message_id'] ?? null;
        $body = $result['message_body'] ?? "Live location: $liveUrl";
        $providerName = 'whatsapp_cloud_api';
        $errorCode = $result['error'] ?? null;
        $failReason = $result['details'] ?? null;

        // Persist delivery audit log in database
        try {
            $this->alertRepo->recordDelivery(
                $sessionId,
                $contactId,
                'whatsapp',
                strtolower((string)$status),
                $body,
                $providerMsgId,
                $providerName,
                $errorCode,
                $failReason
            );
        } catch (Throwable $e) {
            // Non-blocking log warning if foreign key or table mismatch
            error_log('[WhatsAppService] Alert record delivery notice: ' . $e->getMessage());
        }

        return [
            'success' => $result['success'],
            'channel' => 'whatsapp',
            'contact_id' => $contactId,
            'contact_name' => $contactName,
            'phone' => $phone,
            'status' => $status,
            'provider' => $providerName,
            'provider_message_id' => $providerMsgId,
            'error' => $errorCode,
            'details' => $failReason,
            'live_url' => $liveUrl
        ];
    }
}
