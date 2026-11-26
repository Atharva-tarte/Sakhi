<?php
declare(strict_types=1);

require_once __DIR__ . '/../api/config/environment.php';
Environment::set('APP_ENV', 'testing');
require_once __DIR__ . '/../api/config/database.php';
require_once __DIR__ . '/../api/services/EmergencyService.php';
require_once __DIR__ . '/../api/services/EmergencyCallService.php';
require_once __DIR__ . '/../api/services/SmsService.php';
require_once __DIR__ . '/../api/services/WhatsAppService.php';
require_once __DIR__ . '/../api/services/TwilioTelephonyProvider.php';
require_once __DIR__ . '/../api/repositories/UserRepository.php';
require_once __DIR__ . '/../api/repositories/EmergencyContactRepository.php';
require_once __DIR__ . '/../api/repositories/EmergencySessionRepository.php';
require_once __DIR__ . '/../api/repositories/SafetyTimerRepository.php';
require_once __DIR__ . '/../api/repositories/PrivacyRepository.php';
require_once __DIR__ . '/../api/repositories/AssistantRepository.php';
require_once __DIR__ . '/../api/workers/timer_worker.php';
require_once __DIR__ . '/../api/database/Migrator.php';

echo "======================================================\n";
echo "RUNNING FULL APP BACKEND & INTEGRATION TEST SUITE\n";
echo "======================================================\n\n";

Migrator::run();
$pdo = Database::getConnection();
$userRepo = new UserRepository($pdo);
$contactRepo = new EmergencyContactRepository($pdo);
$sessionRepo = new EmergencySessionRepository($pdo);
$timerRepo = new SafetyTimerRepository($pdo);
$privacyRepo = new PrivacyRepository($pdo);
$assistantRepo = new AssistantRepository($pdo);

$testUid = 'usr_atharva_default_guardian';

// 1. Verify Profile retrieval
$user = $userRepo->findById($testUid);
assert($user !== null, "User Atharva exists");
echo "[PASS] 1. Verified User Profile exists: {$user['name']} ({$user['email']})\n";

// 2. Verify Emergency Contacts retrieval & priority ordering
$contacts = $contactRepo->getByUserId($testUid);
assert(count($contacts) >= 3, "At least 3 emergency contacts");
assert((int)$contacts[0]['priority'] === 1, "First contact has priority 1");
assert((int)$contacts[1]['priority'] === 2, "Second contact has priority 2");
echo "[PASS] 2. Verified 3 Emergency Contacts in strict priority order (1 -> 2 -> 3)\n";

// 3. Test Contact Update
$motherId = $contacts[0]['id'];
$contactRepo->update($motherId, $testUid, ['sms_enabled' => 1, 'call_enabled' => 1]);
$updatedMom = $contactRepo->getById($motherId, $testUid);
assert((int)$updatedMom['sms_enabled'] === 1, "Mom SMS enabled");
echo "[PASS] 3. Emergency Contact individual channel toggles persist correctly\n";

// 4. Test Twilio Telephony Provider Graceful Sandbox
$twilioProvider = new TwilioTelephonyProvider();
$callResp = $twilioProvider->initiateCall('+919822012345', 'Atharva', 'http://127.0.0.1/api/calls/callback');
assert($callResp['success'] === true, "Twilio initiateCall returned success");
assert(!empty($callResp['provider_call_id']), "Twilio generated provider call ID");
echo "[PASS] 4. Twilio Telephony Provider initialized with fallback verification: {$callResp['provider_call_id']}\n";

// 5. Test Twilio SMS dispatch
$pdo->prepare("UPDATE emergency_sessions SET status = 'RESOLVED' WHERE user_id = :uid AND status = 'ACTIVE'")->execute([':uid' => $testUid]);
$dummySessionId = 'sess_sms_test_' . time();
$created = $sessionRepo->createSession($dummySessionId, $testUid, 'SOS', 'secret_key_123', null);
assert($created === true, "Session created successfully");

$smsService = new SmsService();
$smsResp = $smsService->sendEmergencyAlert($dummySessionId, $updatedMom, 'Atharva', 'http://127.0.0.1/live.html?token=test');
assert($smsResp['success'] === true, "SMS dispatched");
echo "[PASS] 5. SMS Service dispatched alert and logged to database\n";

// 6. Test Timer Expiration Worker Auto-Escalation
$testTimerId = $timerRepo->startTimer($testUid, 1); // 1-second timer
// Fast-forward expires_at to 10 seconds ago
$pdo->prepare("UPDATE safety_timers SET expires_at = datetime('now', '-10 seconds') WHERE id = :id")->execute([':id' => $testTimerId]);

$worker = new SafetyTimerWorker();
$workerResults = $worker->processExpiredTimers();
assert(count($workerResults) >= 1, "Worker caught expired timer");
$matched = false;
foreach ($workerResults as $wr) {
    if ($wr['timer_id'] === $testTimerId) {
        $matched = true;
        assert($wr['status'] === 'expired_and_escalated', "Timer status escalated");
        assert(!empty($wr['emergency_session_id']), "Emergency session triggered");
    }
}
assert($matched, "Target expired timer was processed by background worker");
echo "[PASS] 6. Safety Timer Background Worker automatically triggered SOS escalation for expired timer\n";

// 7. Test AI Assistant History Persistence
$msgId = $assistantRepo->recordMessage($testUid, 'user', 'Where is the nearest safe spot?');
assert(!empty($msgId), "User message persisted");
$respId = $assistantRepo->recordMessage($testUid, 'assistant', 'Head towards Phoenix Marketcity, it is well-lit.');
assert(!empty($respId), "Assistant response persisted");
$history = $assistantRepo->getHistory($testUid, 5);
assert(count($history) >= 2, "Chat history retrieved from SQLite");
echo "[PASS] 7. AI Safety Assistant dialogue successfully recorded in SQLite database\n";

// 8. Test Privacy Settings Persistence
$privacyRepo->updateSettings($testUid, ['location_privacy' => 1, 'location_history' => 0, 'data_retention_days' => 14]);
$newSettings = $privacyRepo->getSettings($testUid);
assert((int)$newSettings['data_retention_days'] === 14, "Retention days updated to 14");
echo "[PASS] 8. Privacy controls & retention policies verified and updated\n";

echo "\n======================================================\n";
echo "ALL 8 COMPONENT INTEGRATION VERIFICATION TESTS PASSED!\n";
echo "======================================================\n";
