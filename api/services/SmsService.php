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
    private string $smsProvider;
    private bool $isTwilio;
    private bool $isTestEnvironment;

    public function __construct(?AlertDeliveryRepository $alertRepo = null)
    {
        $this->alertRepo = $alertRepo ?? new AlertDeliveryRepository();
        Environment::load();
        $this->smsProvider = (string)Environment::get('SMS_PROVIDER', 'mock');
        $this->accountSid = (string)Environment::get('TWILIO_ACCOUNT_SID', '');
        $this->authToken = (string)Environment::get('TWILIO_AUTH_TOKEN', '');
        $this->fromNumber = (string)Environment::get('TWILIO_PHONE_NUMBER', '');
        
        $this->isTestEnvironment = (Environment::get('APP_ENV') === 'testing');
        $this->isTwilio = ($this->smsProvider === 'twilio') && !empty($this->accountSid) && !empty($this->authToken) && !empty($this->fromNumber);
    }

    public function sendEmergencyAlert(string $sessionId, array $contact, string $userName, ?string $liveUrl): array
    {
        $phone = $contact['phone_number'];
        $contactId = $contact['id'];

        $body = "EMERGENCY ALERT: $userName needs immediate assistance. ";
        if ($liveUrl) {
            $body .= "Track live location securely: $liveUrl";
        }

        $provider = $this->smsProvider;
        $providerMsgId = null;
        $status = 'failed';
        $errorCode = null;
        $failureReason = null;
        $success = false;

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
            $curlErr = curl_error($ch);
            curl_close($ch);

            if ($httpCode >= 200 && $httpCode < 300) {
                $decoded = json_decode((string)$resp, true);
                $providerMsgId = $decoded['sid'] ?? ('sms_tw_' . bin2hex(random_bytes(6)));
                $status = 'sent';
                $success = true;
                $provider = 'twilio';
            } else {
                $decoded = json_decode((string)$resp, true);
                $errorCode = (string)($decoded['code'] ?? 'TWILIO_DISPATCH_FAILED');
                $failureReason = $decoded['message'] ?? ($curlErr ?: "Twilio HTTP $httpCode response");
                $status = 'failed';
                $provider = 'twilio';
                Logger::error("Twilio SMS dispatch failed for $phone: $failureReason (Code: $errorCode)");
            }
        } elseif ($this->isTestEnvironment) {
            // Explicit automated testing suite mock only
            $providerMsgId = 'sms_test_' . bin2hex(random_bytes(8));
            $status = 'sent';
            $success = true;
            $provider = 'mock_test_suite';
        } else {
            // No credentials configured / SMS provider is not active
            $status = 'not_configured';
            $errorCode = 'SMS_PROVIDER_NOT_CONFIGURED';
            $failureReason = 'SMS gateway credentials not configured (TWILIO_ACCOUNT_SID / TWILIO_AUTH_TOKEN / TWILIO_PHONE_NUMBER missing)';
            $provider = ($this->smsProvider === 'mock') ? 'unconfigured_mock' : $this->smsProvider;
            Logger::warn("SMS alert to $phone aborted: $failureReason");
        }

        // Truthfully record delivery in database
        $this->alertRepo->recordDelivery(
            $sessionId,
            $contactId,
            'sms',
            $status,
            $body,
            $providerMsgId,
            $provider,
            $errorCode,
            $failureReason
        );

        return [
            'success' => $success,
            'channel' => 'sms',
            'contact_name' => $contact['name'],
            'phone' => $phone,
            'message' => $body,
            'status' => $status,
            'provider' => $provider,
            'provider_message_id' => $providerMsgId,
            'error_code' => $errorCode,
            'failure_reason' => $failureReason
        ];
    }
}
