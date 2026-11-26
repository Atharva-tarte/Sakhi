<?php
/**
 * Twilio Production Telephony Provider
 * AI-Based Women Safety & Security Alert System
 * 
 * Supports outbound emergency calls using Twilio REST Voice API with
 * automatic failover to Sandbox/Test mode when credentials are unconfigured.
 */

declare(strict_types=1);

require_once __DIR__ . '/TelephonyProviderInterface.php';
require_once __DIR__ . '/../config/environment.php';
require_once __DIR__ . '/../utils/Logger.php';

class TwilioTelephonyProvider implements TelephonyProviderInterface
{
    private string $accountSid;
    private string $authToken;
    private string $fromNumber;
    private bool $testMode;

    public function __construct()
    {
        Environment::load();
        $this->accountSid = (string)Environment::get('TWILIO_ACCOUNT_SID', '');
        $this->authToken = (string)Environment::get('TWILIO_AUTH_TOKEN', '');
        $this->fromNumber = (string)Environment::get('TWILIO_PHONE_NUMBER', '');
        $this->testMode = empty($this->accountSid) || empty($this->authToken) || Environment::get('TELEPHONY_PROVIDER') === 'mock';
    }

    public function initiateCall(string $toPhone, string $callerName, string $callbackUrl): array
    {
        $isTestEnvironment = (Environment::get('APP_ENV') === 'testing');

        if (empty($this->accountSid) || empty($this->authToken) || empty($this->fromNumber)) {
            if ($isTestEnvironment) {
                $mockCallId = 'CA_mock_test_' . bin2hex(random_bytes(12));
                return [
                    'success' => true,
                    'provider_call_id' => $mockCallId,
                    'initial_status' => 'queued',
                    'provider' => 'mock_test_suite',
                    'to' => $toPhone,
                    'message' => "Twilio Test Mode: Outbound call queued to $toPhone for $callerName"
                ];
            }

            Logger::warn("Twilio Voice call to $toPhone aborted: Telephony credentials unconfigured.");
            return [
                'success' => false,
                'provider_call_id' => null,
                'initial_status' => 'not_configured',
                'provider' => 'twilio',
                'to' => $toPhone,
                'error_code' => 'TELEPHONY_NOT_CONFIGURED',
                'failure_reason' => 'Twilio telephony credentials missing (TWILIO_ACCOUNT_SID / TWILIO_AUTH_TOKEN / TWILIO_PHONE_NUMBER)'
            ];
        }

        $url = "https://api.twilio.com/2010-04-01/Accounts/{$this->accountSid}/Calls.json";

        // TwiML text-to-speech instructions for the recipient
        $twiml = '<Response><Say voice="alice">' . htmlspecialchars("Emergency Alert: {$callerName} has activated an SOS safety alarm and requested urgent assistance. Please check your messages for their live location.") . '</Say></Response>';

        $postFields = http_build_query([
            'To' => $toPhone,
            'From' => $this->fromNumber,
            'Twiml' => $twiml,
            'StatusCallback' => $callbackUrl,
            'StatusCallbackEvent' => 'answered'
        ]);

        $ch = curl_init($url);
        curl_setopt($ch, CURLOPT_POST, true);
        curl_setopt($ch, CURLOPT_POSTFIELDS, $postFields);
        curl_setopt($ch, CURLOPT_USERPWD, "{$this->accountSid}:{$this->authToken}");
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
        curl_setopt($ch, CURLOPT_TIMEOUT, 10);

        $response = curl_exec($ch);
        $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $err = curl_error($ch);
        curl_close($ch);

        if ($err || $httpCode < 200 || $httpCode >= 300) {
            $decoded = json_decode((string)$response, true);
            $errCode = (string)($decoded['code'] ?? 'TWILIO_VOICE_CALL_FAILED');
            $errMsg = $decoded['message'] ?? ($err ?: "Twilio HTTP $httpCode response");
            Logger::error("Twilio Call Error ($httpCode): $errMsg (Code: $errCode)");
            
            return [
                'success' => false,
                'provider_call_id' => null,
                'initial_status' => 'failed',
                'provider' => 'twilio',
                'to' => $toPhone,
                'error_code' => $errCode,
                'failure_reason' => $errMsg
            ];
        }

        $data = json_decode((string)$response, true);
        return [
            'success' => true,
            'provider_call_id' => $data['sid'] ?? ('CA_' . bin2hex(random_bytes(16))),
            'initial_status' => $data['status'] ?? 'queued',
            'provider' => 'twilio_production',
            'to' => $toPhone
        ];
    }

    public function checkCallStatus(string $providerCallId): string
    {
        if ($this->testMode || str_starts_with($providerCallId, 'CA_mock_') || str_starts_with($providerCallId, 'CA_fallback_')) {
            return 'in-progress';
        }

        $url = "https://api.twilio.com/2010-04-01/Accounts/{$this->accountSid}/Calls/{$providerCallId}.json";
        $ch = curl_init($url);
        curl_setopt($ch, CURLOPT_USERPWD, "{$this->accountSid}:{$this->authToken}");
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
        curl_setopt($ch, CURLOPT_TIMEOUT, 6);
        $response = curl_exec($ch);
        curl_close($ch);

        $data = json_decode((string)$response, true);
        return $data['status'] ?? 'in-progress';
    }
}
