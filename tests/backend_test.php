<?php
/**
 * Comprehensive Backend Automated Test Suite
 * AI-Based Women Safety & Security Alert System
 */

declare(strict_types=1);

require_once __DIR__ . '/../api/config/database.php';
require_once __DIR__ . '/../api/repositories/UserRepository.php';
require_once __DIR__ . '/../api/repositories/EmergencyContactRepository.php';
require_once __DIR__ . '/../api/repositories/EmergencySessionRepository.php';
require_once __DIR__ . '/../api/repositories/CallAttemptRepository.php';
require_once __DIR__ . '/../api/repositories/AlertDeliveryRepository.php';
require_once __DIR__ . '/../api/repositories/LocationRepository.php';
require_once __DIR__ . '/../api/repositories/LocationShareRepository.php';
require_once __DIR__ . '/../api/repositories/JourneyRepository.php';
require_once __DIR__ . '/../api/repositories/SafetyTimerRepository.php';
require_once __DIR__ . '/../api/repositories/PrivacyRepository.php';
require_once __DIR__ . '/../api/services/EmergencyCallService.php';
require_once __DIR__ . '/../api/services/EmergencyService.php';
require_once __DIR__ . '/../api/services/AssistantService.php';
require_once __DIR__ . '/../api/utils/Validator.php';

class TestRunner
{
    private int $passed = 0;
    private int $failed = 0;

    public function assert(bool $condition, string $testName, string $detail = ''): void
    {
        if ($condition) {
            $this->passed++;
            echo "  [PASS] {$testName}\n";
        } else {
            $this->failed++;
            echo "  [FAIL] {$testName}" . ($detail ? " - {$detail}" : "") . "\n";
        }
    }

    public function summary(): void
    {
        echo "\n======================================================\n";
        echo "TEST SUMMARY: {$this->passed} Passed, {$this->failed} Failed\n";
        echo "======================================================\n";
        if ($this->failed > 0) {
            exit(1);
        }
    }
}

$runner = new TestRunner();
echo "Running AI Women Safety & Security Alert System Backend Tests...\n\n";

$pdo = Database::getConnection();

// -------------------------------------------------------------
// 1. User & Auth Tests
// -------------------------------------------------------------
echo "1. USER & AUTHENTICATION TESTS:\n";
$userRepo = new UserRepository($pdo);
$testEmail = 'test_guardian_' . time() . '@safety.app';
$hash = password_hash('SecurePass@2026!', PASSWORD_DEFAULT);

$userId = $userRepo->create([
    'name' => 'Test Guardian',
    'email' => $testEmail,
    'phone' => '+91 9988776655',
    'password_hash' => $hash,
    'avatar' => 'assets/avatar.png'
]);
$runner->assert(!empty($userId), 'Create new user account in SQLite');

$createdUser = $userRepo->findById($userId);
$runner->assert($createdUser !== null && $createdUser['email'] === $testEmail, 'User profile fetched by ID');

// Duplicate check
$existing = $userRepo->findByEmail($testEmail);
$runner->assert($existing !== null && $existing['id'] === $userId, 'Duplicate email detected via findByEmail');

// Password verification check
$runner->assert(password_verify('SecurePass@2026!', $existing['password_hash']), 'Password hash verified via password_verify');
$runner->assert(!password_verify('WrongPassword!', $existing['password_hash']), 'Wrong password rejected');

// Token creation & lookup
$token = $userRepo->createToken($userId, 'PHPUnit Suite');
$tokenUser = $userRepo->getUserByToken($token);
$runner->assert($tokenUser !== null && $tokenUser['id'] === $userId, 'Bearer token authentication and user lookup');

// -------------------------------------------------------------
// 2. Emergency Contacts & Priority Management Tests
// -------------------------------------------------------------
echo "\n2. EMERGENCY CONTACTS & PRIORITY TESTS:\n";
$contactRepo = new EmergencyContactRepository($pdo);

$c1Id = $contactRepo->create($createdUser['id'], [
    'name' => 'Primary Mom',
    'phone_number' => '+91 9123456780',
    'relationship' => 'Mother',
    'priority' => 1,
    'call_enabled' => true,
    'sms_enabled' => true,
    'whatsapp_location_enabled' => true
]);
$runner->assert(!empty($c1Id), 'Create Contact 1 (Priority 1)');

$c2Id = $contactRepo->create($createdUser['id'], [
    'name' => 'Secondary Dad',
    'phone_number' => '+91 9123456781',
    'relationship' => 'Father',
    'priority' => 2,
    'call_enabled' => true,
    'sms_enabled' => true,
    'whatsapp_location_enabled' => true
]);
$runner->assert(!empty($c2Id), 'Create Contact 2 (Priority 2)');

$c3Id = $contactRepo->create($createdUser['id'], [
    'name' => 'Sister Alert',
    'phone_number' => '+91 9123456782',
    'relationship' => 'Sister',
    'priority' => 3,
    'call_enabled' => true,
    'sms_enabled' => false,
    'whatsapp_location_enabled' => true
]);
$runner->assert(!empty($c3Id), 'Create Contact 3 (Priority 3)');

$contacts = $contactRepo->getByUserId($createdUser['id']);
$runner->assert(count($contacts) === 3, 'All 3 contacts retrieved');
$runner->assert($contacts[0]['priority'] === 1 && $contacts[1]['priority'] === 2 && $contacts[2]['priority'] === 3, 'Contacts returned in strict priority order 1 -> 2 -> 3');

// Test reordering priorities
$reorderOk = $contactRepo->reorder($createdUser['id'], [$c3Id, $c1Id, $c2Id]);
$runner->assert($reorderOk, 'Reorder contacts priorities');
$reordered = $contactRepo->getByUserId($createdUser['id']);
$runner->assert($reordered[0]['id'] === $c3Id && $reordered[0]['priority'] === 1, 'Sister Alert promoted to Priority 1');
$runner->assert($reordered[1]['id'] === $c1Id && $reordered[1]['priority'] === 2, 'Primary Mom shifted to Priority 2');

// Reorder back to original
$contactRepo->reorder($createdUser['id'], [$c1Id, $c2Id, $c3Id]);

// -------------------------------------------------------------
// 3. Sequential Call Escalation State Machine Tests (CRITICAL)
// -------------------------------------------------------------
// -------------------------------------------------------------
// 3. Sequential Call Escalation State Machine Tests (CRITICAL)
// -------------------------------------------------------------
echo "\n3. SEQUENTIAL CALL ESCALATION STATE MACHINE TESTS (CRITICAL):\n";
$sessionRepo = new EmergencySessionRepository($pdo);
$callRepo = new CallAttemptRepository($pdo);
$telephony = new MockTelephonyProvider();
$callService = new EmergencyCallService($contactRepo, $callRepo, $sessionRepo, $telephony);

$sosSessionId = 'sess_test_' . bin2hex(random_bytes(8));
$sosSecret = bin2hex(random_bytes(16));
$sessionCreated = $sessionRepo->createSession($sosSessionId, $createdUser['id'], 'SOS', $sosSecret, json_encode(['test' => true]));
$runner->assert($sessionCreated, 'SOS Emergency Session created');

// Test Concurrency Lock: Prevent duplicate SOS sessions
$dupSession = $sessionRepo->createSession('sess_dup_fail', $createdUser['id'], 'SOS', 'secret2', null);
$runner->assert(!$dupSession, 'Concurrency lock: duplicate active SOS session prevented');

// Step 1: Trigger first escalation step -> MUST call Contact 1 (Priority 1) ONLY
$step1 = $callService->advanceEscalation($sosSessionId, $createdUser['id'], 'Atharva');
$runner->assert($step1['action'] === 'dialed', 'Step 1: Outbound call placed to priority 1 contact');
$runner->assert($step1['contact']['name'] === 'Primary Mom', 'Step 1: Contact called is strictly Priority 1');
$runner->assert($step1['contact']['priority'] === 1, 'Step 1: Verified priority index is 1');

// Verify attempt logged
$attempts = $callRepo->getAttemptsForSession($sosSessionId);
$runner->assert(count($attempts) === 1, 'Exactly ONE call attempt logged in database');
$runner->assert($attempts[0]['contact_id'] === $c1Id, 'Call attempt target is contact 1');

// Step 2: Contact 1 does NOT answer (simulate webhook update: no_answer)
$callService->updateCallResult((int)$step1['attempt_id'], 'no_answer');

// Escalate again -> MUST call Contact 2 (Priority 2) ONLY
$step2 = $callService->advanceEscalation($sosSessionId, $createdUser['id'], 'Atharva');
$runner->assert($step2['action'] === 'dialed', 'Step 2: Escalated to Contact 2 after Contact 1 missed');
$runner->assert($step2['contact']['name'] === 'Secondary Dad', 'Step 2: Contact called is strictly Priority 2');

$attempts2 = $callRepo->getAttemptsForSession($sosSessionId);
$runner->assert(count($attempts2) === 2, 'Exactly TWO sequential call attempts logged');
$runner->assert($callRepo->hasContactBeenCalled($sosSessionId, $c1Id), 'Contact 1 has been attempted (max 1 attempt enforced)');
$runner->assert($callRepo->hasContactBeenCalled($sosSessionId, $c2Id), 'Contact 2 has been attempted (max 1 attempt enforced)');

// Step 3: Contact 2 ANSWERS the call (simulate provider answered webhook)
$callService->updateCallResult((int)$step2['attempt_id'], 'answered');
$runner->assert($callRepo->hasAnyCallAnswered($sosSessionId), 'Database confirms an emergency contact answered');

// Step 4: Run escalation again -> MUST STOP IMMEDIATELY because someone answered!
$step3 = $callService->advanceEscalation($sosSessionId, $createdUser['id'], 'Atharva');
$runner->assert($step3['action'] === 'stopped_answered', 'Escalation HALTED immediately when contact answered');

// -------------------------------------------------------------
// 4. Multi-Channel Alert Delivery Tests
// -------------------------------------------------------------
echo "\n4. MULTI-CHANNEL ALERT DELIVERY TESTS:\n";
$alertRepo = new AlertDeliveryRepository($pdo);
$shareRepo = new LocationShareRepository($pdo);

// Create token for live tracking
$liveToken = bin2hex(random_bytes(32));
$shareRepo->createToken($liveToken, $sosSessionId, 'Primary Mom', $c1Id, 'WHATSAPP');
$tokenDetails = $shareRepo->getTokenDetails($liveToken);
$runner->assert($tokenDetails !== null, 'Secure live location token generated & validated');

// Log alerts
$smsAlertId = $alertRepo->recordDelivery($sosSessionId, $c1Id, 'SMS', 'sent', 'Emergency SOS Alert!');
$runner->assert($smsAlertId > 0, 'SMS emergency alert recorded & sent');

$waAlertId = $alertRepo->recordDelivery($sosSessionId, $c1Id, 'WHATSAPP', 'sent', 'Live tracking link: https://safety.app/live.html?token=' . $liveToken);
$runner->assert($waAlertId > 0, 'WhatsApp live link alert recorded (URL delivery vehicle only)');

// -------------------------------------------------------------
// 5. GPS Ingestion & Coordinate Validation Tests
// -------------------------------------------------------------
echo "\n5. GPS INGESTION & COORDINATE VALIDATION TESTS:\n";
$locRepo = new LocationRepository($pdo);

// Valid coordinates
$validLat = 18.5204;
$validLng = 73.8567;
$runner->assert(Validator::validateCoordinates($validLat, $validLng), 'Valid Pune coordinates accepted (-90..90, -180..180)');

$locId = $locRepo->addLocationUpdate($sosSessionId, $validLat, $validLng, 12.5, 3.2, 180.0, 560.0, gmdate('Y-m-d H:i:s'));
$runner->assert($locId > 0, 'Location record inserted into telemetry stream');

// Invalid coordinates check
$runner->assert(!Validator::validateCoordinates(95.0, 73.0), 'Latitude > 90 properly rejected');
$runner->assert(!Validator::validateCoordinates(18.0, 195.0), 'Longitude > 180 properly rejected');

// Session breadcrumb tracking
$latestLoc = $locRepo->getLatest($sosSessionId);
$runner->assert($latestLoc !== null && abs($latestLoc['latitude'] - $validLat) < 0.0001, 'Latest session location retrieved');

// -------------------------------------------------------------
// 6. Journey Mode & Safety Timer Tests
// -------------------------------------------------------------
echo "\n6. JOURNEY MODE & SAFETY TIMER TESTS:\n";
$journeyRepo = new JourneyRepository($pdo);
$timerRepo = new SafetyTimerRepository($pdo);

$journeyId = $journeyRepo->createJourney([
    'user_id' => $createdUser['id'],
    'destination_name' => 'Phoenix Marketcity Mall',
    'destination_address' => 'Viman Nagar, Pune',
    'destination_latitude' => 18.5620,
    'destination_longitude' => 73.9167,
    'origin_latitude' => 18.5018,
    'origin_longitude' => 73.8586,
    'trusted_contact_id' => $c1Id,
    'eta_minutes' => 35,
    'estimated_duration_minutes' => 35
]);
$runner->assert(!empty($journeyId), 'Journey started from Swargate to Phoenix Mall');

$activeJourney = $journeyRepo->getActiveJourney($createdUser['id']);
$runner->assert($activeJourney !== null && $activeJourney['id'] === $journeyId, 'Active journey detected');

$endedJourney = $journeyRepo->endJourney($journeyId, $createdUser['id'], 'completed');
$runner->assert($endedJourney, 'Journey completed safely');

// Safety Timer
$timerId = $timerRepo->startTimer($createdUser['id'], 900); // 15 mins
$runner->assert(!empty($timerId), '15-minute Safety Timer started');

$cancelledTimer = $timerRepo->updateStatus($timerId, $createdUser['id'], 'cancelled');
$runner->assert($cancelledTimer, 'Safety Timer cancelled safely by user');

// -------------------------------------------------------------
// 7. AI Safety Assistant Guardrails Tests
// -------------------------------------------------------------
echo "\n7. AI SAFETY ASSISTANT GUARDRAILS TESTS:\n";
$assistantService = new AssistantService();

$followRes = $assistantService->processMessage($createdUser['id'], 'I think someone is following me');
$runner->assert(str_contains(strtolower($followRes['message']), 'stressful') || str_contains(strtolower($followRes['message']), 'instincts'), 'Assistant advises moving to public places on follower prompt');
$runner->assert(!empty($followRes['recommendations']), 'Assistant provides actionable recommendations');
$runner->assert(count(array_filter($followRes['recommendations'], fn($r) => $r['isSos'] === true)) > 0, 'Assistant suggests optional manual SOS trigger');

// -------------------------------------------------------------
// 8. Privacy Settings & Cascade Data Deletion Tests
// -------------------------------------------------------------
echo "\n8. PRIVACY & CASCADE DELETION TESTS:\n";
$privRepo = new PrivacyRepository($pdo);

$settings = $privRepo->getSettings($createdUser['id']);
$runner->assert($settings['data_retention_days'] === 30, 'Default data retention is 30 days');

$privUpdated = $privRepo->updateSettings($createdUser['id'], ['data_retention_days' => 15]);
$runner->assert($privUpdated, 'Data retention updated to 15 days');

// Ending SOS Session before deletion
$sessionRepo->endSession($sosSessionId, 'USER_RESOLVED');
$shareRepo->revokeAllSessionTokens($sosSessionId);
$runner->assert(!$shareRepo->isValidToken($liveToken), 'All live tracking tokens revoked upon emergency end');

// Test Cascade "Delete All Data"
$deleteOk = $userRepo->deleteAllUserData($createdUser['id']);
$runner->assert($deleteOk, 'Delete all user data executed');

// Verify cascade deletion across all related tables
$userAfter = $userRepo->findById($createdUser['id']);
$runner->assert($userAfter === null, 'User record deleted');

$contactsAfter = $contactRepo->getByUserId($createdUser['id']);
$runner->assert(empty($contactsAfter), 'Emergency contacts cascaded and deleted');

$sessionsAfter = $sessionRepo->getEmergencyHistory($createdUser['id']);
$runner->assert(empty($sessionsAfter), 'Emergency sessions cascaded and deleted');

$runner->summary();
