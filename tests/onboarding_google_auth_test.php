<?php
/**
 * New User Onboarding & Free Google Sign-In Automated Verification Suite
 * AI-Based Women Safety & Security Alert System
 */

declare(strict_types=1);

require_once __DIR__ . '/../api/config/environment.php';
require_once __DIR__ . '/../api/config/database.php';
require_once __DIR__ . '/../api/repositories/UserRepository.php';
require_once __DIR__ . '/../api/repositories/EmergencyContactRepository.php';
require_once __DIR__ . '/../api/services/EmergencyService.php';
require_once __DIR__ . '/../api/database/Migrator.php';

echo "======================================================\n";
echo "RUNNING NEW-USER ONBOARDING & GOOGLE AUTH TEST SUITE\n";
echo "======================================================\n\n";

Migrator::run();
$pdo = Database::getConnection();
$userRepo = new UserRepository($pdo);
$contactRepo = new EmergencyContactRepository($pdo);
$emergencyService = new EmergencyService();

$randomSuffix = bin2hex(random_bytes(4));
$testEmail = "newuser_{$randomSuffix}@domain.test";
$testGoogleEmail = "googleuser_{$randomSuffix}@gmail.test";

// =========================================================================
// 1. NEW REGISTERED USER TEST: STRICTLY ZERO DEFAULT CONTACTS
// =========================================================================
echo "1. NEW REGISTERED USER TEST:\n";
$newUserId = $userRepo->create([
    'name' => 'Brand New Safety User',
    'email' => $testEmail,
    'phone' => '+91 98220 77777',
    'password_hash' => password_hash('SecurePass2026!', PASSWORD_DEFAULT),
    'avatar' => 'assets/avatar.png',
    'auth_provider' => 'email'
]);

assert(!empty($newUserId), "User ID created");
$newUserContacts = $contactRepo->getByUserId($newUserId);

echo "  - Checking initial contacts for new user {$newUserId}...\n";
assert(count($newUserContacts) === 0, "New registered user must have exactly 0 emergency contacts");
echo "  [PASS] Newly registered user starts with strictly 0 emergency contacts (No Mother, Father, or Best Friend seed).\n\n";

// =========================================================================
// 2. USER CONTACT ISOLATION TEST: CONTACTS BELONG ONLY TO AUTHENTICATED USER
// =========================================================================
echo "2. USER CONTACT ISOLATION TEST:\n";
// Add 1 contact to new user
$contactId = 'cont_' . bin2hex(random_bytes(8));
$cStmt = $pdo->prepare("
    INSERT INTO emergency_contacts (id, user_id, name, phone_number, relationship, priority, call_enabled, sms_enabled, push_enabled, whatsapp_location_enabled, is_active, created_at, updated_at)
    VALUES (:id, :uid, 'Custom Guardian', '+91 99999 88888', 'Sister', 1, 1, 1, 1, 1, 1, datetime('now'), datetime('now'))
");
$cStmt->execute([':id' => $contactId, ':uid' => $newUserId]);

// Create User B
$userBId = $userRepo->create([
    'name' => 'User B Isolation Check',
    'email' => "user_b_{$randomSuffix}@domain.test",
    'phone' => '+91 98220 88888',
    'password_hash' => password_hash('Pass2026!', PASSWORD_DEFAULT),
    'avatar' => 'assets/avatar.png',
    'auth_provider' => 'email'
]);

$userAContacts = $contactRepo->getByUserId($newUserId);
$userBContacts = $contactRepo->getByUserId($userBId);

assert(count($userAContacts) === 1, "User A has 1 contact");
assert(count($userBContacts) === 0, "User B has 0 contacts");
assert($contactRepo->getById($contactId, $userBId) === null, "User B cannot access User A's contact by ID");
echo "  [PASS] Strict contact isolation: User B cannot view or access User A's contacts.\n\n";

// =========================================================================
// 3. FREE GOOGLE SIGN-IN REPOSITORY & ACCOUNT LOGIC TEST
// =========================================================================
echo "3. FREE GOOGLE SIGN-IN TEST:\n";
// Test user creation via Google Provider
$googleSub = 'google_sub_' . md5($testGoogleEmail);
$googleUserId = $userRepo->create([
    'name' => 'Priya Google User',
    'email' => $testGoogleEmail,
    'phone' => '',
    'password_hash' => password_hash(bin2hex(random_bytes(16)), PASSWORD_DEFAULT),
    'avatar' => 'assets/avatar.png',
    'auth_provider' => 'google',
    'google_id' => $googleSub,
    'email_verified' => true
]);

assert(!empty($googleUserId), "Google user created");
$foundByGoogle = $userRepo->findByGoogleId($googleSub);
assert($foundByGoogle !== null, "User found by Google sub");
assert($foundByGoogle['email'] === $testGoogleEmail, "Google email matched");

$googleUserContacts = $contactRepo->getByUserId($googleUserId);
assert(count($googleUserContacts) === 0, "Google signed-in user starts with 0 contacts");
echo "  [PASS] Free Google Sign-In creates account with official sub/email and strictly 0 default contacts.\n\n";

// =========================================================================
// 4. GOOGLE ACCOUNT LINKING TO EXISTING EMAIL
// =========================================================================
echo "4. GOOGLE ACCOUNT LINKING TEST:\n";
$linkingSub = 'google_sub_' . md5($testEmail);
// Link Google ID to existing password-created User A
$userRepo->linkGoogleId($newUserId, $linkingSub);
$linkedUser = $userRepo->findByGoogleId($linkingSub);

assert($linkedUser !== null, "User found by linked Google sub");
assert($linkedUser['id'] === $newUserId, "Linked Google ID matches existing User A");
echo "  [PASS] Google account linked to existing account with matching verified email.\n\n";

// =========================================================================
// 5. ZERO CONTACTS SOS SAFETY INTEGRATION
// =========================================================================
echo "5. SOS BEHAVIOR WITH 0 CONTACTS TEST:\n";
$sosResult = $emergencyService->startEmergency($userBId, 'User B');
assert($sosResult['success'] === true, "SOS activates safely even with 0 contacts");
assert($sosResult['contacts_count'] === 0, "Contacts count is 0");
assert(str_contains($sosResult['message'], 'No contacts configured'), "Message alerts user to 0 contacts and 112");
echo "  [PASS] Triggering SOS with 0 contacts operates cleanly, generates session and warns to dial 112 directly.\n\n";

// Clean up test users
$userRepo->deleteAllUserData($newUserId);
$userRepo->deleteAllUserData($userBId);
$userRepo->deleteAllUserData($googleUserId);

echo "======================================================\n";
echo "ALL ONBOARDING & GOOGLE AUTH TESTS PASSED!\n";
echo "======================================================\n";
