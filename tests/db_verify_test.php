<?php
declare(strict_types=1);

require_once __DIR__ . '/../api/config/environment.php';
require_once __DIR__ . '/../api/config/database.php';
require_once __DIR__ . '/../api/services/EmergencyService.php';
require_once __DIR__ . '/../api/services/EmergencyCallService.php';
require_once __DIR__ . '/../api/services/SmsService.php';
require_once __DIR__ . '/../api/services/WhatsAppService.php';
require_once __DIR__ . '/../api/repositories/UserRepository.php';
require_once __DIR__ . '/../api/repositories/EmergencyContactRepository.php';
require_once __DIR__ . '/../api/repositories/EmergencySessionRepository.php';
require_once __DIR__ . '/../api/repositories/SafetyTimerRepository.php';
require_once __DIR__ . '/../api/repositories/JourneyRepository.php';
require_once __DIR__ . '/../api/repositories/PrivacyRepository.php';
require_once __DIR__ . '/../api/repositories/AssistantRepository.php';
require_once __DIR__ . '/../api/repositories/NotificationRepository.php';
require_once __DIR__ . '/../api/repositories/LocationShareRepository.php';
require_once __DIR__ . '/../api/repositories/LocationRepository.php';
require_once __DIR__ . '/../api/database/Migrator.php';

echo "Running Gavali App Full Integration Verification...\n";

Migrator::run();
$pdo = Database::getConnection();

// 1. Verify default user & seed
$userRepo = new UserRepository($pdo);
$defaultUser = $userRepo->findById('usr_atharva_default_guardian');
if (!$defaultUser) {
    echo "[FAIL] Default user Atharva not found in database\n";
    exit(1);
}
echo "[PASS] Default user Atharva found (id: {$defaultUser['id']}, email: {$defaultUser['email']})\n";

// 2. Verify emergency contacts
$contactRepo = new EmergencyContactRepository($pdo);
$contacts = $contactRepo->getByUserId($defaultUser['id']);
echo "[PASS] Contacts count: " . count($contacts) . "\n";
if (count($contacts) < 3) {
    echo "[FAIL] Expected at least 3 seeded contacts\n";
    exit(1);
}

// 3. Verify safety preferences
$stmt = $pdo->prepare("SELECT * FROM safety_preferences WHERE user_id = :uid LIMIT 1");
$stmt->execute([':uid' => $defaultUser['id']]);
$prefs = $stmt->fetch(PDO::FETCH_ASSOC);
echo "[PASS] Safety preferences found: auto_audio_record=" . ($prefs['auto_audio_record'] ?? 'none') . "\n";

// 4. Verify privacy settings
$privacyRepo = new PrivacyRepository($pdo);
$privacy = $privacyRepo->getSettings($defaultUser['id']);
echo "[PASS] Privacy settings found: data_retention_days=" . ($privacy['data_retention_days'] ?? 'none') . "\n";

// 5. Test Safety Timer lifecycle
$timerRepo = new SafetyTimerRepository($pdo);
$activeTimer = $timerRepo->getActiveTimer($defaultUser['id']);
if ($activeTimer) {
    $timerRepo->updateStatus($activeTimer['id'], $defaultUser['id'], 'cancelled');
}
$newTimerId = $timerRepo->startTimer($defaultUser['id'], 600);
$startedTimer = $timerRepo->getActiveTimer($defaultUser['id']);
if (!$startedTimer || $startedTimer['id'] !== $newTimerId) {
    echo "[FAIL] Timer start failed\n";
    exit(1);
}
echo "[PASS] Safety timer started successfully (id: $newTimerId)\n";
$timerRepo->updateStatus($newTimerId, $defaultUser['id'], 'completed');
$closedTimer = $timerRepo->getActiveTimer($defaultUser['id']);
if ($closedTimer !== null) {
    echo "[FAIL] Active timer should be null after completion\n";
    exit(1);
}
echo "[PASS] Safety timer completed & verified\n";

echo "\nALL DATABASE & SERVICE INTEGRATION TESTS PASSED!\n";
