<?php
/**
 * SMS Delivery Service
 * AI-Based Women Safety & Security Alert System
 * Supports Twilio, Android SMS Gateway (capcom6/android-sms-gateway), and Automated Test Mock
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
    private bool $isAndroidGateway;
    private string $gatewayUrl;
    private string $gatewayUser;
    private string $gatewayPassword;
    private string $gatewayToken;
    private int $gatewaySim;
    private bool $isTestEnvironment;

    public function __construct(?AlertDeliveryRepository $alertRepo = null)
    {
        $this->alertRepo = $alertRepo ?? new AlertDeliveryRepository();
        Environment::load();
        $this->smsProvider = (string)Environment::get('SMS_PROVIDER', 'mock');
        
        // Twilio credentials
        $this->accountSid = (string)Environment::get('TWILIO_ACCOUNT_SID', '');
        $this->authToken = (string)Environment::get('TWILIO_AUTH_TOKEN', '');
        $this->fromNumber = (string)Environment::get('TWILIO_PHONE_NUMBER', '');
        $this->isTwilio = ($this->smsProvider === 'twilio') && !empty($this->accountSid) && !empty($this->authToken) && !empty($this->fromNumber);

        // Android SMS Gateway credentials (capcom6/android-sms-gateway)
        $this->gatewayUrl = (string)Environment::get('SMS_GATEWAY_URL', 'http://127.0.0.1:8080/message');
        $this->gatewayUser = (string)Environment::get('SMS_GATEWAY_USER', '');
        $this->gatewayPassword = (string)Environment::get('SMS_GATEWAY_PASSWORD', '');
        $this->gatewayToken = (string)Environment::get('SMS_GATEWAY_TOKEN', '');
        $this->gatewaySim = (int)Environment::get('SMS_GATEWAY_SIM', 1);
        $this->isAndroidGateway = ($this->smsProvider === 'android_gateway') && !empty($this->gatewayUrl);

        $this->isTestEnvironment = (Environment::get('APP_ENV') === 'testing');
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

        if ($this->isAndroidGateway) {
            // Dispatch via Android SMS Gateway REST API
            $result = $this->sendViaAndroidGateway($phone, $body);
            $provider = 'android_sms_gateway';
            $success = $result['success'];
            $status = $result['status'];
            $providerMsgId = $result['message_id'];
            $errorCode = $result['error_code'];
            $failureReason = $result['failure_reason'];

        } elseif ($this->isTwilio) {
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
            $failureReason = 'SMS gateway credentials not configured (TWILIO / SMS_GATEWAY_URL missing)';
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

    /**
     * Dispatch SMS via Android SMS Gateway (Local Ktor Server or Cloud Relay)
     */
    private function sendViaAndroidGateway(string $phone, string $body): array
    {
        $payload = [
            'message' => $body,
            'phoneNumbers' => [$phone],
            'withDeliveryReport' => true,
            'simNumber' => $this->gatewaySim > 0 ? $this->gatewaySim : null
        ];

        $headers = [
            'Content-Type: application/json',
            'Accept: application/json'
        ];

        if (!empty($this->gatewayToken)) {
            $headers[] = 'Authorization: Bearer ' . $this->gatewayToken;
        }

        $ch = curl_init($this->gatewayUrl);
        curl_setopt($ch, CURLOPT_POST, true);
        curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($payload));
        curl_setopt($ch, CURLOPT_HTTPHEADER, $headers);
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
        curl_setopt($ch, CURLOPT_TIMEOUT, 12);

        // Basic Auth support if credentials provided and no token used
        if (empty($this->gatewayToken) && !empty($this->gatewayUser)) {
            curl_setopt($ch, CURLOPT_USERPWD, "{$this->gatewayUser}:{$this->gatewayPassword}");
        }

        $resp = curl_exec($ch);
        $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $curlErr = curl_error($ch);
        curl_close($ch);

        if ($httpCode >= 200 && $httpCode < 300) {
            $decoded = json_decode((string)$resp, true);
            $msgId = $decoded['id'] ?? null;
            if (!$msgId && isset($decoded['recipients'][0]['id'])) {
                $msgId = $decoded['recipients'][0]['id'];
            }
            if (!$msgId) {
                $msgId = 'asg_' . bin2hex(random_bytes(6));
            }

            Logger::info("Android SMS Gateway dispatched alert to $phone (ID: $msgId)");

            return [
                'success' => true,
                'status' => 'sent',
                'message_id' => $msgId,
                'error_code' => null,
                'failure_reason' => null
            ];
        }

        $decoded = json_decode((string)$resp, true);
        $reason = $decoded['message'] ?? ($curlErr ?: "Android SMS Gateway responded HTTP $httpCode");
        $errCode = "GATEWAY_HTTP_$httpCode";
        Logger::error("Android SMS Gateway error for $phone: $reason (HTTP $httpCode)");

        return [
            'success' => false,
            'status' => 'failed',
            'message_id' => null,
            'error_code' => $errCode,
            'failure_reason' => $reason
        ];
    }
}
