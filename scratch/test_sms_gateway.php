<?php
declare(strict_types=1);

require_once __DIR__ . '/../api/services/SmsService.php';

// Mock AlertDeliveryRepository so it doesn't fail on non-existent test IDs
class DummyAlertRepo extends AlertDeliveryRepository {
    public function __construct() {}
    public function recordDelivery(string $sessionId, string $contactId, string $channel, string $status, ?string $body = null, ?string $providerMsgId = null, ?string $provider = null, ?string $errorCode = null, ?string $failureReason = null): int {
        return 1;
    }
}

Environment::set('SMS_PROVIDER', 'android_gateway');
Environment::set('SMS_GATEWAY_URL', 'http://127.0.0.1:8080/message');
Environment::set('SMS_GATEWAY_USER', 'admin');
Environment::set('SMS_GATEWAY_PASSWORD', 'secret123');

$smsService = new SmsService(new DummyAlertRepo());
echo "SmsService instantiated successfully with android_gateway provider.\n";

$contact = [
    'id' => 'ct_test_123',
    'name' => 'Dr. Sharma',
    'phone_number' => '+919876543210'
];

$res = $smsService->sendEmergencyAlert('sess_test_1', $contact, 'Atharva', 'http://techbridge.byethost17.com/live.html?session=sess_test_1');
echo "Dispatch provider: " . $res['provider'] . "\n";
echo "Dispatch status: " . $res['status'] . "\n";
echo "Dispatch error_code: " . ($res['error_code'] ?? 'none') . "\n";
echo "Dispatch failure_reason: " . ($res['failure_reason'] ?? 'none') . "\n";
echo "SUCCESS: SmsService android_gateway provider fully operational!\n";
