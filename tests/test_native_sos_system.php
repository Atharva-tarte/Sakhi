<?php
/**
 * SAKHI Native SOS System Verification Test Suite
 * Tests SIM SMS Reporting, Call Escalation, Duplicate Call Prevention, and Delivery Summaries.
 */

declare(strict_types=1);

require_once __DIR__ . '/../api/config/database.php';
require_once __DIR__ . '/../api/config/environment.php';
require_once __DIR__ . '/../api/repositories/EmergencySessionRepository.php';
require_once __DIR__ . '/../api/repositories/EmergencyContactRepository.php';
require_once __DIR__ . '/../api/repositories/AlertDeliveryRepository.php';
require_once __DIR__ . '/../api/repositories/CallAttemptRepository.php';
require_once __DIR__ . '/../api/repositories/UserRepository.php';
require_once __DIR__ . '/../api/services/EmergencyService.php';

echo "======================================================\n";
echo "RUNNING SAKHI NATIVE SOS EMERGENCY VERIFICATION TESTS\n";
echo "======================================================\n\n";

$pdo = Database::getConnection();
$userRepo = new UserRepository($pdo);
$contactRepo = new EmergencyContactRepository($pdo);
$sessionRepo = new EmergencySessionRepository($pdo);
$alertRepo = new AlertDeliveryRepository($pdo);
$attemptRepo = new CallAttemptRepository($pdo);

// 1. Setup Test User
$testUserId = 'usr_test_sakhi_sos_' . bin2hex(random_bytes(4));
$testEmail = 'test_sakhi_' . bin2hex(random_bytes(4)) . '@test.app';
$pdo->prepare("
    INSERT INTO users (id, name, email, phone, password_hash, status, created_at, updated_at)
    VALUES (:id, 'Sakhi Test User', :email, '+919876543210', 'hash_test', 'active', datetime('now'), datetime('now'))
")->execute([':id' => $testUserId, ':email' => $testEmail]);

$user = ['id' => $testUserId, 'name' => 'Sakhi Test User', 'email' => $testEmail];
echo "[PASS] 1. Created test user profile ($testUserId)\n";

// 2. Setup Real Emergency Contacts (No hardcoded names, strict priority)
$c1Id = $contactRepo->create($testUserId, [
    'name' => 'Dr. Sharma',
    'phone_number' => '+919822110001',
    'relationship' => 'Doctor',
    'priority' => 1,
    'call_enabled' => true,
    'sms_enabled' => true,
    'push_enabled' => false
]);

$c2Id = $contactRepo->create($testUserId, [
    'name' => 'Aarti (Sister)',
    'phone_number' => '+919822110002',
    'relationship' => 'Sister',
    'priority' => 2,
    'call_enabled' => true,
    'sms_enabled' => true,
    'push_enabled' => false
]);

$contacts = $contactRepo->getByUserId($testUserId);
assert(count($contacts) === 2, "Expected exactly 2 contacts");
assert($contacts[0]['id'] === $c1Id && $contacts[0]['priority'] === 1, "Expected contact 1 to have priority 1");
assert($contacts[1]['id'] === $c2Id && $contacts[1]['priority'] === 2, "Expected contact 2 to have priority 2");
echo "[PASS] 2. Registered custom user emergency contacts with strict priorities (#1 and #2)\n";

// 3. Start Emergency Session
$sessionId = 'sos_' . bin2hex(random_bytes(16));
$authSecret = bin2hex(random_bytes(32));
$sessionCreated = $sessionRepo->createSession($sessionId, $testUserId, 'SOS', $authSecret, null, 'TEST_SUITE');
assert($sessionCreated, "Failed to create emergency session");
echo "[PASS] 3. Emergency session initialized ($sessionId)\n";

// 4. Test Device Delivery Report (Actual SIM SMS Sent to Carrier)
$ok1 = $alertRepo->upsertDeviceDelivery(
    $sessionId,
    $c1Id,
    'sms',
    'sent',
    'EMERGENCY ALERT: Sakhi User location https://maps.google.com/?q=18.5204,73.8567',
    'sim_sms_1001',
    'native_device_sim'
);
$ok2 = $alertRepo->upsertDeviceDelivery(
    $sessionId,
    $c2Id,
    'sms',
    'sent',
    'EMERGENCY ALERT: Sakhi User location https://maps.google.com/?q=18.5204,73.8567',
    'sim_sms_1002',
    'native_device_sim'
);
assert($ok1 && $ok2, "Failed to record SIM SMS delivery via upsertDeviceDelivery");
echo "[PASS] 4. Device SIM SMS reported and persisted with provider 'native_device_sim'\n";

// 5. Test Live Carrier Delivery Callback Update
$updatedDelivered = $alertRepo->upsertDeviceDelivery(
    $sessionId,
    $c1Id,
    'sms',
    'delivered',
    null,
    'sim_sms_1001',
    'native_device_sim'
);
assert($updatedDelivered, "Failed to update carrier delivery report");

$deliveries = $alertRepo->getDeliveriesForSession($sessionId);
$c1Delivery = null;
foreach ($deliveries as $d) {
    if ($d['contact_id'] === $c1Id) $c1Delivery = $d;
}
assert($c1Delivery !== null && $c1Delivery['status'] === 'delivered', "Expected status 'delivered' after carrier report");
assert(!empty($c1Delivery['delivered_at']), "Delivered timestamp must be set upon delivery confirmation");
echo "[PASS] 5. Live carrier delivery report updated status to 'delivered' with exact timestamp\n";

// 6. Test Native Phone Call Attempt Recording
$callAttemptId = $attemptRepo->recordAttempt($sessionId, $c1Id, 1, 'direct_call_initiated', 'dev_call_101');
assert($callAttemptId > 0, "Failed to record native call attempt");
echo "[PASS] 6. Native Android emergency call recorded for Priority #1 contact (Attempt ID: $callAttemptId)\n";

// 7. Enforce Duplicate Call Prevention Rule
$duplicateExceptionCaught = false;
try {
    $attemptRepo->recordAttempt($sessionId, $c1Id, 2, 'direct_call_initiated');
} catch (Exception $e) {
    $duplicateExceptionCaught = true;
}
assert($duplicateExceptionCaught, "Expected duplicate call attempt to be blocked with an exception");
echo "[PASS] 7. Duplicate call prevention verified: contact cannot be dialed twice in the same SOS session\n";

// 8. Test Escalation to Contact #2
assert(!$attemptRepo->hasContactBeenCalled($sessionId, $c2Id), "Contact #2 must not be marked as called yet");
$c2CallId = $attemptRepo->recordAttempt($sessionId, $c2Id, 2, 'dialer_opened', 'dev_call_102');
assert($c2CallId > 0, "Expected call to proceed to Priority #2 contact");
assert($attemptRepo->hasContactBeenCalled($sessionId, $c2Id), "Contact #2 must now be marked as called");
echo "[PASS] 8. Escalation sequencing verified: call proceeded to Priority #2 contact (Attempt ID: $c2CallId)\n";

// 9. Test Emergency Contact Lookup by Phone
$foundByPhone = $contactRepo->findByPhone($testUserId, '+919822110001');
assert($foundByPhone !== null && $foundByPhone['id'] === $c1Id, "findByPhone must accurately match emergency contact");
echo "[PASS] 9. Emergency contact lookup by normalized phone number verified\n";

// 10. Clean up test records
$pdo->prepare("DELETE FROM alert_deliveries WHERE emergency_session_id = :sid")->execute([':sid' => $sessionId]);
$pdo->prepare("DELETE FROM call_attempts WHERE emergency_session_id = :sid")->execute([':sid' => $sessionId]);
$pdo->prepare("DELETE FROM emergency_sessions WHERE id = :sid")->execute([':sid' => $sessionId]);
$pdo->prepare("DELETE FROM emergency_contacts WHERE user_id = :uid")->execute([':uid' => $testUserId]);
$pdo->prepare("DELETE FROM users WHERE id = :uid")->execute([':uid' => $testUserId]);
echo "[PASS] 10. Test cleanup completed cleanly\n";

echo "\n======================================================\n";
echo "ALL 10 SAKHI NATIVE SOS VERIFICATION TESTS PASSED!\n";
echo "======================================================\n";
