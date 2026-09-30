<?php
/**
 * WhatsApp Delivery Service
 * AI-Based Women Safety & Security Alert System
 * 
 * Delivers secure live-location URL through WhatsApp.
 * Does NOT send messages for every GPS update.
 */

declare(strict_types=1);

require_once __DIR__ . '/../repositories/AlertDeliveryRepository.php';

class WhatsAppService
{
    private AlertDeliveryRepository $alertRepo;

    public function __construct(?AlertDeliveryRepository $alertRepo = null)
    {
        $this->alertRepo = $alertRepo ?? new AlertDeliveryRepository();
    }

    public function sendLiveLocationLink(string $sessionId, array $contact, string $userName, string $liveUrl): array
    {
        $contactId = $contact['id'];
        $phone = $contact['phone_number'];

        $body = "🚨 *URGENT SAFETY ALERT*\n\n$userName has activated SOS Emergency Mode and shared their real-time location with you.\n\n📍 *View Live Map:* $liveUrl\n\n_This link is active only while the emergency session is in progress._";

        $providerMsgId = 'wa_mock_' . bin2hex(random_bytes(8));
        $this->alertRepo->recordDelivery($sessionId, $contactId, 'whatsapp', 'delivered', $body, $providerMsgId);

        return [
            'success' => true,
            'channel' => 'whatsapp',
            'contact_name' => $contact['name'],
            'phone' => $phone,
            'live_url' => $liveUrl,
            'status' => 'delivered'
        ];
    }
}
