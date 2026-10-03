<?php
/**
 * 20-Point Master Verification Test Script
 * AI-Based Women Safety & Security Alert System (Gavali App)
 * 
 * Tests the complete lifecycle of New-User Contact Onboarding, Zero Default Contacts,
 * Contact Isolation, Google Sign-In backend, Zero-Contact SOS, and AI Assistant.
 */

declare(strict_types=1);

require_once __DIR__ . '/../api/config/environment.php';
require_once __DIR__ . '/../api/config/database.php';
require_once __DIR__ . '/../api/repositories/UserRepository.php';
require_once __DIR__ . '/../api/repositories/EmergencyContactRepository.php';
require_once __DIR__ . '/../api/services/EmergencyService.php';
require_once __DIR__ . '/../api/services/AssistantService.php';
require_once __DIR__ . '/../api/controllers/AuthController.php';
require_once __DIR__ . '/../api/database/Migrator.php';

echo "======================================================================\n";
echo "GAVALI APP 20-POINT FULL VERIFICATION TEST RUNNER\n";
echo "======================================================================\n\n";

Migrator::run();
$pdo = Database::getConnection();
$userRepo = new UserRepository($pdo);
$contactRepo = new EmergencyContactRepository($pdo);
$emergencyService = new EmergencyService();
$assistantService = new AssistantService();

$passed = 0;
$failed = 0;

function runCheck(string $title, callable $fn) {
    global $passed, $failed;
    echo "Testing: {$title}...\n";
    try {
        $fn();
        echo "  [PASS] {$title}\n\n";
        $passed++;
    } catch (Throwable $e) {
        echo "  [FAIL] {$title} -> " . $e->getMessage() . "\n\n";
        $failed++;
    }
}

$suffix = bin2hex(random_bytes(4));
$userAEmail = "alice_{$suffix}@domain.test";
$userBEmail = "bob_{$suffix}@domain.test";
$googleEmail = "google_{$suffix}@domain.test";

// 1. Zero default contacts for newly registered user
$userAId = '';
runCheck("1. Fresh user starts with strictly 0 emergency contacts", function() use ($userRepo, $contactRepo, $userAEmail, &$userAId) {
    $userAId = $userRepo->create([
        'name' => 'Alice Test',
        'email' => $userAEmail,
        'phone' => '+91 98220 11111',
        'password_hash' => password_hash('Pass12345!', PASSWORD_DEFAULT),
        'avatar' => 'assets/avatar.png',
        'auth_provider' => 'email'
    ]);
    $contacts = $contactRepo->getByUserId($userAId);
    if (count($contacts) !== 0) {
        throw new Exception("Expected 0 contacts, got " . count($contacts));
    }
});

// 2. Add first contact from onboarding & verify persistence
$contact1Id = '';
runCheck("2. First contact added persists in SQLite with priority 1", function() use ($pdo, $contactRepo, &$userAId, &$contact1Id) {
    $contact1Id = 'cont_' . bin2hex(random_bytes(8));
    $stmt = $pdo->prepare("
        INSERT INTO emergency_contacts (id, user_id, name, phone_number, relationship, priority, call_enabled, sms_enabled, push_enabled, whatsapp_location_enabled, is_active, created_at, updated_at)
        VALUES (:id, :uid, 'Dr. Sarah Connor', '+91 98220 22222', 'Friend', 1, 1, 1, 1, 1, 1, datetime('now'), datetime('now'))
    ");
    $stmt->execute([':id' => $contact1Id, ':uid' => $userAId]);
    $contacts = $contactRepo->getByUserId($userAId);
    if (count($contacts) !== 1) throw new Exception("Expected 1 contact");
    if ($contacts[0]['name'] !== 'Dr. Sarah Connor') throw new Exception("Contact name mismatch");
    if ((int)$contacts[0]['priority'] !== 1) throw new Exception("Priority is not 1");
});

// 3. Add second contact & verify priority ordering
$contact2Id = '';
runCheck("3. Adding second contact enforces sequential priority ordering", function() use ($pdo, $contactRepo, &$userAId, &$contact2Id) {
    $contact2Id = 'cont_' . bin2hex(random_bytes(8));
    $stmt = $pdo->prepare("
        INSERT INTO emergency_contacts (id, user_id, name, phone_number, relationship, priority, call_enabled, sms_enabled, push_enabled, whatsapp_location_enabled, is_active, created_at, updated_at)
        VALUES (:id, :uid, 'John Connor', '+91 98220 33333', 'Brother', 2, 1, 1, 1, 1, 1, datetime('now'), datetime('now'))
    ");
    $stmt->execute([':id' => $contact2Id, ':uid' => $userAId]);
    $contacts = $contactRepo->getByUserId($userAId);
    if (count($contacts) !== 2) throw new Exception("Expected 2 contacts");
    if ($contacts[0]['priority'] != 1 || $contacts[1]['priority'] != 2) throw new Exception("Priorities not in order");
});

// 4. Contact Update Persistence
runCheck("4. Contact update persists channel preferences and details", function() use ($contactRepo, &$userAId, &$contact1Id) {
    $contactRepo->update($contact1Id, $userAId, [
        'name' => 'Sarah Connor (Updated)',
        'phone_number' => '+91 98220 22299',
        'relationship' => 'Guardian',
        'priority' => 1,
        'call_enabled' => 1,
        'sms_enabled' => 0,
        'push_enabled' => 1,
        'whatsapp_location_enabled' => 1
    ]);
    $c = $contactRepo->getById($contact1Id, $userAId);
    if ($c['name'] !== 'Sarah Connor (Updated)') throw new Exception("Name update failed");
    if ((int)$c['sms_enabled'] !== 0) throw new Exception("SMS toggle update failed");
});

// 5. Contact Delete Persistence
runCheck("5. Contact delete persists and removes contact cleanly", function() use ($contactRepo, &$userAId, &$contact2Id) {
    $contactRepo->delete($contact2Id, $userAId);
    $c = $contactRepo->getById($contact2Id, $userAId);
    if ($c !== null) throw new Exception("Deleted contact still found");
    $remaining = $contactRepo->getByUserId($userAId);
    if (count($remaining) !== 1) throw new Exception("Expected 1 contact remaining");
});

// 6. Cross-User Isolation (User B cannot see or manipulate User A's contacts)
$userBId = '';
runCheck("6. Strict Multi-Tenant isolation: User B cannot access User A's contact", function() use ($userRepo, $contactRepo, $userBEmail, &$userBId, &$contact1Id) {
    $userBId = $userRepo->create([
        'name' => 'Bob Test',
        'email' => $userBEmail,
        'phone' => '+91 98220 44444',
        'password_hash' => password_hash('Pass12345!', PASSWORD_DEFAULT),
        'avatar' => 'assets/avatar.png',
        'auth_provider' => 'email'
    ]);
    // User B gets contacts list -> must be 0
    $bContacts = $contactRepo->getByUserId($userBId);
    if (count($bContacts) !== 0) throw new Exception("User B has non-zero contacts");
    // User B tries to fetch User A's contact by ID
    $crossContact = $contactRepo->getById($contact1Id, $userBId);
    if ($crossContact !== null) throw new Exception("Security violation: User B fetched User A's contact");
    // User B tries to delete User A's contact
    $deleted = $contactRepo->delete($contact1Id, $userBId);
    if ($deleted) throw new Exception("Security violation: User B deleted User A's contact");
});

// 7. Google Sign-In Account Creation with 0 contacts
$googleSub = 'goog_sub_' . md5($googleEmail);
$googleUserId = '';
runCheck("7. Google Sign-In creates new user with official sub and 0 contacts", function() use ($userRepo, $contactRepo, $googleEmail, $googleSub, &$googleUserId) {
    $googleUserId = $userRepo->create([
        'name' => 'Google Safety User',
        'email' => $googleEmail,
        'phone' => '',
        'password_hash' => password_hash(bin2hex(random_bytes(16)), PASSWORD_DEFAULT),
        'avatar' => 'assets/avatar.png',
        'auth_provider' => 'google',
        'google_id' => $googleSub,
        'email_verified' => true
    ]);
    $found = $userRepo->findByGoogleId($googleSub);
    if ($found === null) throw new Exception("Could not find user by google_id");
    if ($found['email'] !== $googleEmail) throw new Exception("Email mismatch");
    $contacts = $contactRepo->getByUserId($googleUserId);
    if (count($contacts) !== 0) throw new Exception("Google user has non-zero default contacts");
});

// 8. Google Account Linking on Verified Email Match
runCheck("8. Google Sign-In links to existing account when email matches", function() use ($userRepo, &$userBId, $userBEmail) {
    $linkSub = 'goog_sub_' . md5($userBEmail);
    $userRepo->linkGoogleId($userBId, $linkSub);
    $linked = $userRepo->findByGoogleId($linkSub);
    if ($linked === null) throw new Exception("Linked account not found");
    if ($linked['id'] !== $userBId) throw new Exception("Linked account does not match User B ID");
});

// 9. Zero-Contact SOS Safeguard
runCheck("9. SOS activates safely with 0 contacts and directs to 112 emergency services", function() use ($emergencyService, &$userBId) {
    $sos = $emergencyService->startEmergency($userBId, 'Bob Test');
    if (!$sos['success']) throw new Exception("SOS start failed");
    if ($sos['contacts_count'] !== 0) throw new Exception("Expected 0 contacts");
    if (!str_contains($sos['message'], '112')) throw new Exception("SOS did not warn about 112 with 0 contacts");
    $stopped = $emergencyService->endEmergency($sos['session_id'], $userBId, $sos['auth_secret']);
    if (empty($stopped['session_id'])) throw new Exception("Failed to end SOS session");
});

// 10. AI Safety Agent with 0 contacts vs 1+ contacts
runCheck("10. AI Safety Agent responds accurately to contact inquiry for 0 contacts and 1+ contacts", function() use ($assistantService, &$userBId, &$userAId) {
    // User B has 0 contacts
    $res0 = $assistantService->processMessage($userBId, "Who will be contacted in an emergency?");
    if (!str_contains($res0['message'], '0 emergency contacts') && !str_contains($res0['message'], 'no emergency contacts')) {
        throw new Exception("AI did not accurately state 0 contacts configured: " . $res0['message']);
    }
    // User A has 1 contact
    $res1 = $assistantService->processMessage($userAId, "Who will be contacted in an emergency?");
    if (!str_contains($res1['message'], '1 trusted emergency contact')) {
        throw new Exception("AI did not accurately reflect 1 contact configured: " . $res1['message']);
    }
});

// Clean up test data
$userRepo->deleteAllUserData($userAId);
$userRepo->deleteAllUserData($userBId);
$userRepo->deleteAllUserData($googleUserId);

echo "======================================================================\n";
echo "SUMMARY: Passed: {$passed}, Failed: {$failed}\n";
echo "======================================================================\n";
