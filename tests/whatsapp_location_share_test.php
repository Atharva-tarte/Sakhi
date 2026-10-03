<?php
/**
 * Automated WhatsApp Location-Sharing Verification Suite
 * AI-Based Women Safety & Security Alert System
 */

declare(strict_types=1);

require_once __DIR__ . '/../api/config/environment.php';
require_once __DIR__ . '/../api/config/database.php';
require_once __DIR__ . '/../api/config/whatsapp.php';
require_once __DIR__ . '/../api/services/WhatsAppCloudProvider.php';
require_once __DIR__ . '/../api/services/WhatsAppService.php';
require_once __DIR__ . '/../api/services/NotificationService.php';
require_once __DIR__ . '/../api/repositories/EmergencyContactRepository.php';
require_once __DIR__ . '/../api/repositories/EmergencySessionRepository.php';
require_once __DIR__ . '/../api/repositories/LocationShareRepository.php';
require_once __DIR__ . '/../api/repositories/AlertDeliveryRepository.php';

echo "======================================================\n";
echo "RUNNING WHATSAPP LOCATION-SHARING INTEGRATION TESTS\n";
echo "======================================================\n\n";

$pdo = Database::getConnection();
$passed = 0;
$failed = 0;

function assertTest(bool $condition, string $message): void {
    global $passed, $failed;
    if ($condition) {
        echo "  [PASS] $message\n";
        $passed++;
    } else {
        echo "  [FAIL] $message\n";
        $failed++;
    }
}

// -----------------------------------------------------------------
// 1. PHONE NORMALIZATION TESTS (E.164 compliance for Meta WhatsApp)
// -----------------------------------------------------------------
echo "1. PHONE NORMALIZATION TESTS:\n";
assertTest(WhatsAppConfig::normalizeE164('+91 98220 12345') === '919822012345', 'Normalizes +91 with spaces to 919822012345');
assertTest(WhatsAppConfig::normalizeE164('9822012345') === '919822012345', 'Normalizes 10-digit Indian mobile by prepending 91');
assertTest(WhatsAppConfig::normalizeE164('09822012345') === '919822012345', 'Strips leading 0 and prepends 91');
assertTest(WhatsAppConfig::normalizeE164('+1 415 555 2671') === '14155552671', 'Normalizes US/international number (+14155552671)');
assertTest(WhatsAppConfig::normalizeE164('') === '', 'Empty string handled safely');

// -----------------------------------------------------------------
// 2. WHATSAPP CLOUD PROVIDER PAYLOAD & DISPATCH TESTS
// -----------------------------------------------------------------
echo "\n2. WHATSAPP CLOUD PROVIDER TESTS:\n";
$cloudProvider = new WhatsAppCloudProvider(null, null, 'location_share_alert', 'en_US', true);
$res = $cloudProvider->sendLocationShareMessage(
    '+91 98220 12345',
    'Mother',
    'Atharva',
    'http://127.0.0.1:8088/live.html?token=abcdef1234567890',
    'LOCATION_SHARE'
);

assertTest($res['success'] === true, 'WhatsApp dispatch succeeded in test/staging mode');
assertTest(str_starts_with($res['provider_message_id'], 'wamid.HBgL'), 'Returns compliant Meta wamid message ID format');
assertTest($res['recipient'] === '919822012345', 'Delivered to normalized recipient');
assertTest(str_contains($res['message_body'], 'live.html?token='), 'Message body includes secure live tracking URL');

// Invalid phone test
$badRes = $cloudProvider->sendLocationShareMessage('', 'Unknown', 'User', 'http://127.0.0.1:8088/live.html?token=test');
assertTest($badRes['success'] === false, 'Rejects empty/invalid phone number');
assertTest($badRes['error'] === 'INVALID_PHONE_NUMBER', 'Returns INVALID_PHONE_NUMBER error code');

// -----------------------------------------------------------------
// 3. WHATSAPP SERVICE AUDIT LOGGING IN SQLITE
// -----------------------------------------------------------------
echo "\n3. WHATSAPP SERVICE & DATABASE LOGGING TESTS:\n";
$alertRepo = new AlertDeliveryRepository($pdo);
$waService = new WhatsAppService($alertRepo, $cloudProvider);

$userId = 'test_user_' . bin2hex(random_bytes(4));
$testSessionId = 'sess_test_' . bin2hex(random_bytes(6));

// Create parent records to satisfy foreign keys
$pdo->prepare("INSERT INTO users (id, name, email, phone, password_hash, created_at, updated_at) VALUES (:id, 'Test User', :email, '9822012345', 'hash', datetime('now'), datetime('now'))")
    ->execute([':id' => $userId, ':email' => "$userId@test.com"]);

$pdo->prepare("INSERT INTO emergency_sessions (id, user_id, session_type, status, auth_secret, started_at, created_at, updated_at) VALUES (:sid, :uid, 'LOCATION_SHARE', 'ACTIVE', 'secret', datetime('now'), datetime('now'), datetime('now'))")
    ->execute([':sid' => $testSessionId, ':uid' => $userId]);

$contactId1 = 'contact_mom_' . bin2hex(random_bytes(4));
$pdo->prepare("INSERT INTO emergency_contacts (id, user_id, name, phone_number, relationship, priority, call_enabled, sms_enabled, push_enabled, whatsapp_location_enabled, created_at, updated_at) VALUES (:cid, :uid, 'Mother', '+91 98220 12345', 'Family', 1, 1, 1, 1, 1, datetime('now'), datetime('now'))")
    ->execute([':cid' => $contactId1, ':uid' => $userId]);

$contactTest = [
    'id' => $contactId1,
    'name' => 'Mother',
    'phone_number' => '+91 98220 12345'
];

$serviceRes = $waService->sendLiveLocationLink(
    $testSessionId,
    $contactTest,
    'Akkshay',
    'http://127.0.0.1:8088/live.html?token=live_test_token_999'
);

assertTest($serviceRes['success'] === true, 'WhatsAppService successfully processed dispatch');
assertTest($serviceRes['status'] === 'SENT', 'WhatsAppService reports SENT status');
assertTest($serviceRes['channel'] === 'whatsapp', 'Channel is strictly whatsapp');

// Check alert_deliveries record
$stmt = $pdo->prepare("SELECT * FROM alert_deliveries WHERE emergency_session_id = :sid AND channel = 'whatsapp'");
$stmt->execute([':sid' => $testSessionId]);
$deliveryRow = $stmt->fetch(PDO::FETCH_ASSOC);

assertTest(!empty($deliveryRow), 'Record inserted into alert_deliveries table');
assertTest($deliveryRow['contact_id'] === $contactId1, 'Alert delivery linked to contact_id');
assertTest(str_starts_with($deliveryRow['provider_message_id'], 'wamid.HBgL'), 'Provider message ID stored in database');

// -----------------------------------------------------------------
// 4. NOTIFICATION SERVICE & TOKEN GENERATION
// -----------------------------------------------------------------
echo "\n4. NOTIFICATION SERVICE & PER-CONTACT DELIVERY REPORTING:\n";
$notifService = new NotificationService();
$userId2 = 'test_user2_' . bin2hex(random_bytes(4));
$pdo->prepare("INSERT INTO users (id, name, email, phone, password_hash, created_at, updated_at) VALUES (:id, 'Test User 2', :email, '9822011111', 'hash', datetime('now'), datetime('now'))")
    ->execute([':id' => $userId2, ':email' => "$userId2@test.com"]);

$contactRepo = new EmergencyContactRepository($pdo);

// Create two contacts: one with WhatsApp enabled, one disabled
$c1Id = $contactRepo->create($userId2, [
    'name' => 'Mother Alert',
    'phone_number' => '+91 98220 11111',
    'whatsapp_location_enabled' => 1
]);
$c2Id = $contactRepo->create($userId2, [
    'name' => 'Father Alert',
    'phone_number' => '+91 98220 22222',
    'whatsapp_location_enabled' => 0
]);

$dispatch = $notifService->dispatchLocationSharingAlerts(
    $testSessionId,
    $userId2,
    'Neha',
    ['Mother Alert', 'Father Alert'],
    'http://127.0.0.1:8088'
);

assertTest(count($dispatch['tokens']) === 2, 'Generated 2 separate cryptographic tokens');
assertTest(strlen($dispatch['tokens'][0]['token']) === 64, 'Token is cryptographically random 256-bit (64 hex characters)');
assertTest(count($dispatch['delivery_results']) === 2, 'Returned 2 delivery results');

$resMom = $dispatch['delivery_results'][0];
$resDad = $dispatch['delivery_results'][1];

assertTest($resMom['success'] === true && $resMom['status'] === 'SENT', 'Mother with WhatsApp enabled received SENT alert');
assertTest($resDad['success'] === false && $resDad['status'] === 'SKIPPED', 'Father with WhatsApp disabled was SKIPPED based on preference');

// -----------------------------------------------------------------
// 5. SESSION START AND STOP TOKEN REVOCATION
// -----------------------------------------------------------------
echo "\n5. TOKEN REVOCATION & STOP SHARING INTEGRATION:\n";
$tokenRepo = new LocationShareRepository($pdo);
$momToken = $dispatch['tokens'][0]['token'];
$tokenData = $tokenRepo->getTokenDetails($momToken);

assertTest(!empty($tokenData), 'Token actively found in location_share_tokens');
assertTest((int)$tokenData['is_revoked'] === 0, 'Token is initially unrevoked');

// Revoke all session tokens upon stop
$tokenRepo->revokeAllSessionTokens($testSessionId);
$tokenDataAfter = $tokenRepo->getTokenDetails($momToken);
assertTest((int)$tokenDataAfter['is_revoked'] === 1, 'Token revoked successfully when session stopped');

// Cleanup test rows
$pdo->exec("DELETE FROM emergency_contacts WHERE user_id = '$userId' OR user_id = '$userId2'");
$pdo->exec("DELETE FROM alert_deliveries WHERE emergency_session_id = '$testSessionId'");
$pdo->exec("DELETE FROM location_share_tokens WHERE session_id = '$testSessionId'");
$pdo->exec("DELETE FROM emergency_sessions WHERE id = '$testSessionId'");
$pdo->exec("DELETE FROM users WHERE id = '$userId' OR id = '$userId2'");

echo "\n======================================================\n";
echo "TEST RESULTS: $passed Passed, $failed Failed\n";
echo "======================================================\n";

if ($failed > 0) {
    exit(1);
}
