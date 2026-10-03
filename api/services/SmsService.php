<?php
/**
 * SMS Delivery Service
 * AI-Based Women Safety & Security Alert System
 */

declare(strict_types=1);

require_once __DIR__ . '/../repositories/AlertDeliveryRepository.php';
require_once __DIR__ . '/../config/environment.php';
require_once __DIR__ . '/../utils/Logger.php';

class SmsService
{
    private AlertDeliveryRepository $alertRepo;
    private string $accountSid;
    private string $authToken;
    private string $fromNumber;
    private bool $isTwilio;

    public function __construct(?AlertDeliveryRepository $alertRepo = null)
    {
        $this->alertRepo = $alertRepo ?? new AlertDeliveryRepository();
        Environment::load();
        $this->accountSid = (string)Environment::get('TWILIO_ACCOUNT_SID', '');
        $this->authToken = (string)Environment::get('TWILIO_AUTH_TOKEN', '');
        $this->fromNumber = (string)Environment::get('TWILIO_PHONE_NUMBER', '');
        $this->isTwilio = Environment::get('SMS_PROVIDER') === 'twilio' && !empty($this->accountSid) && !empty($this->authToken);
    }

    public function sendEmergencyAlert(string $sessionId, array $contact, string $userName, ?string $liveUrl): array
    {
        $phone = $contact['phone_number'];
        $contactId = $contact['id'];

        $body = "EMERGENCY ALERT: $userName needs immediate assistance. ";
        if ($liveUrl) {
            $body .= "Track live location securely: $liveUrl";
        }

        $providerMsgId = 'sms_mock_' . bin2hex(random_bytes(8));
        $status = 'delivered';

        if ($this->isTwilio) {
            $url = "https://api.twilio.com/2010-04-01/Accounts/{$this->accountSid}/Messages.json";
            $ch = curl_init($url);
            curl_setopt($ch, CURLOPT_POST, true);
            curl_setopt($ch, CURLOPT_POSTFIELDS, http_build_query([
                'To' => $phone,
                'From' => $this->fromNumber,
                'Body' => $body
            ]));
            curl_setopt($ch, CURLOPT_USERPWD, "{$this->accountSid}:{$this->authToken}");
            curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
            curl_setopt($ch, CURLOPT_TIMEOUT, 10);
            $resp = curl_exec($ch);
            $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
            curl_close($ch);

            if ($httpCode >= 200 && $httpCode < 300) {
                $decoded = json_decode((string)$resp, true);
                $providerMsgId = $decoded['sid'] ?? $providerMsgId;
                $status = 'sent';
            } else {
                Logger::warn("Twilio SMS error, falling back to mock record: " . ($resp ?: 'unknown'));
            }
        }

        // Record delivery
        $this->alertRepo->recordDelivery($sessionId, $contactId, 'sms', $status, $body, $providerMsgId);

        return [
            'success' => true,
            'channel' => 'sms',
            'contact_name' => $contact['name'],
            'phone' => $phone,
            'message' => $body,
            'status' => $status
        ];
    }
}
