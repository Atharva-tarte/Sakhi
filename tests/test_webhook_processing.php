<?php
require_once __DIR__ . '/../api/config/database.php';
require_once __DIR__ . '/../api/repositories/UserRepository.php';
require_once __DIR__ . '/../api/repositories/EmergencyContactRepository.php';
require_once __DIR__ . '/../api/repositories/EmergencySessionRepository.php';
require_once __DIR__ . '/../api/repositories/AlertDeliveryRepository.php';

$userRepo = new UserRepository();
$contactRepo = new EmergencyContactRepository();
$sessionRepo = new EmergencySessionRepository();
$alertRepo = new AlertDeliveryRepository();

// Setup valid parent relational records
$userId = $userRepo->create([
    'name' => 'Webhook Tester',
    'email' => 'webhook_' . bin2hex(random_bytes(6)) . '@gavali.app',
    'phone' => '+91 91111 22222',
    'password_hash' => password_hash('Pass@123', PASSWORD_DEFAULT)
]);
$contactId = $contactRepo->create($userId, [
    'name' => 'Primary Guardian',
    'phone_number' => '+91 98220 99999',
    'relationship' => 'Parent',
    'priority' => 1
]);
$sessionId = 'sos_' . bin2hex(random_bytes(8));
$authSecret = bin2hex(random_bytes(16));
$okSession = $sessionRepo->createSession($sessionId, $userId, 'SOS', $authSecret, json_encode(['lat' => 18.5, 'lng' => 73.8]));
assert($okSession === true);

$wamid = 'wamid.HBgL_test_webhook_' . bin2hex(random_bytes(8));

// 1. Insert alert delivery record
$delId = $alertRepo->recordDelivery(
    $sessionId,
    $contactId,
    'whatsapp',
    'sent',
    'Test location alert',
    $wamid,
    'whatsapp_cloud_api'
);
assert($delId > 0);

// 2. Simulate Meta Webhook processing delivered status
$updated = $alertRepo->updateDeliveryStatusByProviderId($wamid, 'delivered');
assert($updated === true);

// 3. Verify in session deliveries
$deliveries = $alertRepo->getDeliveriesForSession($sessionId);
assert(count($deliveries) === 1);
assert($deliveries[0]['status'] === 'delivered');
assert(!empty($deliveries[0]['delivered_at']));

// Cleanup
$userRepo->deleteAllUserData($userId);

echo "WhatsApp & telephony webhook status processing test passed cleanly!\n";
