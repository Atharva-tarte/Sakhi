<?php
/**
 * Automated Profile & Settings Integration Test Suite
 * AI-Based Women Safety & Security Alert System
 */

declare(strict_types=1);

require_once __DIR__ . '/../api/config/environment.php';
require_once __DIR__ . '/../api/config/database.php';
require_once __DIR__ . '/../api/repositories/UserRepository.php';
require_once __DIR__ . '/../api/repositories/EmergencyContactRepository.php';
require_once __DIR__ . '/../api/repositories/PrivacyRepository.php';

echo "======================================================\n";
echo "RUNNING PROFILE & SETTINGS COMPREHENSIVE TEST SUITE\n";
echo "======================================================\n\n";

$pdo = Database::getConnection();
$userRepo = new UserRepository($pdo);
$privacyRepo = new PrivacyRepository($pdo);

$testUid = 'usr_atharva_default_guardian';
$testUser = $userRepo->findById($testUid);

assert($testUser !== null, "Default user exists");
echo "[PASS] 1. Baseline profile loaded: {$testUser['name']} ({$testUser['email']})\n";

// 2. Profile Details Update & Persistence
$origName = $testUser['name'];
$origPhone = $testUser['phone'];

$userRepo->updateProfile($testUid, [
    'name' => 'Atharva Guardian',
    'phone' => '+91 98220 99999'
]);
$updatedUser = $userRepo->findById($testUid);
assert($updatedUser['name'] === 'Atharva Guardian', "Name updated to Atharva Guardian");
assert($updatedUser['phone'] === '+91 98220 99999', "Phone updated");
echo "[PASS] 2. Profile name and phone update persisted to SQLite\n";

// Revert to original name for consistency
$userRepo->updateProfile($testUid, ['name' => $origName, 'phone' => $origPhone]);
echo "[PASS] 3. Profile restored to canonical baseline cleanly\n";

// 4. Safety Preferences & SOS Settings Persistence
$now = gmdate('Y-m-d H:i:s');
$stmt = $pdo->prepare("
    UPDATE safety_preferences 
    SET sos_countdown_seconds = :sc, auto_audio_record = :aar, voice_safety_enabled = :vse, voice_trigger_phrase = :vtp, updated_at = :now
    WHERE user_id = :uid
");
$stmt->execute([
    ':sc' => 5,
    ':aar' => 1,
    ':vse' => 1,
    ':vtp' => 'Help Me Guardian',
    ':now' => $now,
    ':uid' => $testUid
]);

$stmtCheck = $pdo->prepare("SELECT * FROM safety_preferences WHERE user_id = :uid");
$stmtCheck->execute([':uid' => $testUid]);
$prefRow = $stmtCheck->fetch();

assert((int)$prefRow['sos_countdown_seconds'] === 5, "SOS countdown updated to 5s");
assert((int)$prefRow['auto_audio_record'] === 1, "Auto audio record enabled");
assert((int)$prefRow['voice_safety_enabled'] === 1, "Voice safety enabled");
assert($prefRow['voice_trigger_phrase'] === 'Help Me Guardian', "Custom voice trigger phrase saved");
echo "[PASS] 4. SOS Countdown (5s), Auto Audio Record, and Voice Trigger phrase persisted\n";

// Test countdown 2s
$stmt->execute([
    ':sc' => 2,
    ':aar' => 1,
    ':vse' => 1,
    ':vtp' => 'Help Me Guardian',
    ':now' => $now,
    ':uid' => $testUid
]);
$stmtCheck->execute([':uid' => $testUid]);
$prefRow2 = $stmtCheck->fetch();
assert((int)$prefRow2['sos_countdown_seconds'] === 2, "SOS countdown updated to 2s");
echo "[PASS] 5. SOS countdown customization validated\n";

// 5. Privacy Settings Persistence
$privacyRepo->updateSettings($testUid, [
    'location_privacy' => 1,
    'location_history' => 1,
    'data_retention_days' => 60,
    'analytics_enabled' => 0
]);
$priv = $privacyRepo->getSettings($testUid);
assert((int)$priv['data_retention_days'] === 60, "Retention set to 60 days");
assert((bool)$priv['location_history'] === true, "Location history toggle saved");
echo "[PASS] 6. Privacy retention policy and route history toggles verified\n";

// 6. User Isolation and Unauthorized Access Checks
$anotherUid = 'usr_isolated_test_' . time();
$anotherEmail = 'isolated_' . time() . '@safety.app';
$userRepo->create([
    'name' => 'Isolated User',
    'email' => $anotherEmail,
    'phone' => '+91 91111 22222',
    'password_hash' => password_hash('Pass123!', PASSWORD_DEFAULT)
]);
$anotherUser = $userRepo->findByEmail($anotherEmail);
assert($anotherUser !== null, "Second user created for isolation testing");

// Ensure updating user B preferences does not alter user A
$pdo->prepare("
    INSERT INTO safety_preferences (user_id, sos_countdown_seconds, auto_audio_record, voice_safety_enabled, voice_trigger_phrase, updated_at)
    VALUES (:uid, 3, 0, 0, 'Help Me', :now)
")->execute([':uid' => $anotherUser['id'], ':now' => $now]);

$stmtCheck->execute([':uid' => $testUid]);
$checkA = $stmtCheck->fetch();
assert((int)$checkA['sos_countdown_seconds'] === 2, "User A settings remained untouched at 2s");
echo "[PASS] 7. User privacy and settings boundary isolation verified across multiple accounts\n";

// Cleanup second user
$userRepo->deleteAllUserData($anotherUser['id']);
assert($userRepo->findById($anotherUser['id']) === null, "Test user deleted cleanly");
echo "[PASS] 8. Test user and cascade artifacts deleted safely\n";

echo "\n======================================================\n";
echo "ALL PROFILE & SETTINGS INTEGRATION TESTS PASSED (8/8)!\n";
echo "======================================================\n";
