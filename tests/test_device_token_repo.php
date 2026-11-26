<?php
require_once __DIR__ . '/../api/config/database.php';
require_once __DIR__ . '/../api/repositories/UserRepository.php';
require_once __DIR__ . '/../api/repositories/DeviceTokenRepository.php';

$userRepo = new UserRepository();
$deviceRepo = new DeviceTokenRepository();

// Create valid test user
$testEmail = 'devicetest_' . bin2hex(random_bytes(6)) . '@gavali.app';
$userId = $userRepo->create([
    'name' => 'Device Test User',
    'email' => $testEmail,
    'phone' => '+91 98765 00000',
    'password_hash' => password_hash('Pass@123', PASSWORD_DEFAULT)
]);

// 1. Register Token
$res = $deviceRepo->registerToken($userId, 'fcm_test_tok_12345678', 'android');
assert($res['status'] === 'registered');

// 2. Fetch Token
$tokens = $deviceRepo->getTokensByUserId($userId);
assert(count($tokens) === 1);
assert($tokens[0]['token'] === 'fcm_test_tok_12345678');
assert($tokens[0]['platform'] === 'android');

// 3. Re-register (Update)
$resUpdate = $deviceRepo->registerToken($userId, 'fcm_test_tok_12345678', 'android');
assert($resUpdate['status'] === 'updated');

// 4. Unregister
$deviceRepo->unregisterToken('fcm_test_tok_12345678');
$tokensAfter = $deviceRepo->getTokensByUserId($userId);
assert(count($tokensAfter) === 0);

// Cleanup
$userRepo->deleteAllUserData($userId);

echo "DeviceTokenRepository integration test passed cleanly!\n";
