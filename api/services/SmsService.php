<?php
/**
 * SMS Delivery Service
 * AI-Based Women Safety & Security Alert System
 */

declare(strict_types=1);

require_once __DIR__ . '/../repositories/AlertDeliveryRepository.php';

class SmsService
{
    private AlertDeliveryRepository $alertRepo;

    public function __construct(?AlertDeliveryRepository $alertRepo = null)
    {
        $this->alertRepo = $alertRepo ?? new AlertDeliveryRepository();
    }

    public function sendEmergencyAlert(string $sessionId, array $contact, string $userName, ?string $liveUrl): array
    {
        $phone = $contact['phone_number'];
        $contactId = $contact['id'];

        $body = "EMERGENCY ALERT: $userName needs immediate assistance. ";
        if ($liveUrl) {
            $body .= "Track live location securely: $liveUrl";
        }

        // Record delivery
        $providerMsgId = 'sms_mock_' . bin2hex(random_bytes(8));
        $this->alertRepo->recordDelivery($sessionId, $contactId, 'sms', 'delivered', $body, $providerMsgId);

        return [
            'success' => true,
            'channel' => 'sms',
            'contact_name' => $contact['name'],
            'phone' => $phone,
            'message' => $body,
            'status' => 'delivered'
        ];
    }
}
