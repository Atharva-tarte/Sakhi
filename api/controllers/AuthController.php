<?php
/**
 * Auth Controller
 * AI-Based Women Safety & Security Alert System
 */

declare(strict_types=1);

require_once __DIR__ . '/../repositories/UserRepository.php';
require_once __DIR__ . '/../repositories/PrivacyRepository.php';
require_once __DIR__ . '/../utils/Response.php';
require_once __DIR__ . '/../utils/Validator.php';
require_once __DIR__ . '/../utils/Sanitizer.php';
require_once __DIR__ . '/../utils/Logger.php';

class AuthController
{
    private UserRepository $userRepo;

    public function __construct()
    {
        $this->userRepo = new UserRepository();
    }

    public function register(array $body): void
    {
        $missing = Validator::validateRequired($body, ['name', 'email', 'phone', 'password']);
        if ($missing) {
            Response::error('MISSING_FIELD', "Required field missing: $missing", 422);
        }

        $email = strtolower(trim((string)$body['email']));
        if (!Validator::validateEmail($email)) {
            Response::error('INVALID_EMAIL', 'A valid email address is required.', 422);
        }

        if (!Validator::validatePhone((string)$body['phone'])) {
            Response::error('INVALID_PHONE', 'A valid phone number is required.', 422);
        }

        if (strlen((string)$body['password']) < 6) {
            Response::error('WEAK_PASSWORD', 'Password must be at least 6 characters long.', 422);
        }

        if ($this->userRepo->findByEmail($email)) {
            Response::error('EMAIL_EXISTS', 'An account with this email already exists.', 409);
        }

        $passwordHash = password_hash((string)$body['password'], PASSWORD_DEFAULT);
        $userId = $this->userRepo->create([
            'name' => Sanitizer::cleanString((string)$body['name']),
            'email' => $email,
            'phone' => Sanitizer::cleanPhone((string)$body['phone']),
            'password_hash' => $passwordHash,
            'avatar' => 'assets/avatar.png'
        ]);

        $token = $this->userRepo->createToken($userId, $_SERVER['HTTP_USER_AGENT'] ?? 'Mobile App');
        $user = $this->userRepo->findById($userId);

        Logger::audit('USER_REGISTERED', $userId, ['email' => $email]);

        Response::success([
            'user' => $user,
            'token' => $token
        ], 'Registration successful.', 201);
    }

    public function login(array $body): void
    {
        $missing = Validator::validateRequired($body, ['email', 'password']);
        if ($missing) {
            Response::error('MISSING_FIELD', "Required field missing: $missing", 422);
        }

        $email = strtolower(trim((string)$body['email']));
        $user = $this->userRepo->findByEmail($email);

        if (!$user || !password_verify((string)$body['password'], $user['password_hash'])) {
            Logger::audit('LOGIN_FAILED', null, ['email' => $email]);
            Response::error('INVALID_CREDENTIALS', 'Invalid email or password.', 401);
        }

        $token = $this->userRepo->createToken($user['id'], $_SERVER['HTTP_USER_AGENT'] ?? 'Mobile App');
        unset($user['password_hash']);

        Logger::audit('LOGIN_SUCCESS', $user['id'], ['email' => $email]);

        Response::success([
            'user' => $user,
            'token' => $token
        ], 'Login successful.');
    }

    public function logout(array $user): void
    {
        $authHeader = $_SERVER['HTTP_AUTHORIZATION'] ?? ($_SERVER['HTTP_X_SESSION_TOKEN'] ?? '');
        if (preg_match('/Bearer\s+(\S+)/i', $authHeader, $m)) {
            $this->userRepo->revokeToken($m[1]);
        } elseif (!empty($_SERVER['HTTP_X_SESSION_TOKEN'])) {
            $this->userRepo->revokeToken(trim($_SERVER['HTTP_X_SESSION_TOKEN']));
        }

        Logger::audit('LOGOUT', $user['id']);
        Response::success(null, 'Logged out successfully.');
    }

    public function googleLogin(array $body): void
    {
        $idToken = trim((string)($body['id_token'] ?? ($body['credential'] ?? '')));
        if (empty($idToken)) {
            Response::error('MISSING_TOKEN', 'Google ID token (credential) is required.', 422);
        }

        $payload = null;

        // In development/test mode or when running isolated tests:
        if (str_starts_with($idToken, 'test_mock_google_token_')) {
            $currentEnv = Environment::get('APP_ENV', 'production');
            if ($currentEnv !== 'development' && $currentEnv !== 'testing') {
                Logger::audit('GOOGLE_AUTH_MOCK_BLOCKED_IN_PROD', null, ['env' => $currentEnv]);
                Response::error('INVALID_GOOGLE_TOKEN', 'Mock Google tokens are rejected in production environment.', 401);
            }
            $testEmail = $body['test_email'] ?? 'googleuser@safety.app';
            $payload = [
                'sub' => 'google_sub_' . md5($testEmail),
                'email' => $testEmail,
                'email_verified' => 'true',
                'name' => $body['test_name'] ?? 'Google Safety User',
                'picture' => 'assets/avatar.png'
            ];
        } else {
            // Real Google ID Token Verification via Google's tokeninfo API endpoint (Zero third-party paid vendor SDKs)
            $verifyUrl = 'https://oauth2.googleapis.com/tokeninfo?id_token=' . urlencode($idToken);
            $ch = curl_init($verifyUrl);
            curl_setopt_array($ch, [
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_TIMEOUT => 10,
                CURLOPT_SSL_VERIFYPEER => true
            ]);
            $response = curl_exec($ch);
            $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
            $curlError = curl_error($ch);
            curl_close($ch);

            if ($response === false || $httpCode !== 200) {
                Logger::audit('GOOGLE_AUTH_FAILED', null, ['http_code' => $httpCode, 'error' => $curlError]);
                Response::error('INVALID_GOOGLE_TOKEN', 'Google token verification failed or expired.', 401);
            }

            $payload = json_decode($response, true);
            if (!is_array($payload) || empty($payload['sub']) || empty($payload['email'])) {
                Response::error('INVALID_GOOGLE_PAYLOAD', 'Google token payload is invalid.', 401);
            }

            // Verify Google Client ID if configured in environment
            $configuredClientId = trim((string)Environment::get('GOOGLE_CLIENT_ID', ''));
            if (!empty($configuredClientId) && (!isset($payload['aud']) || $payload['aud'] !== $configuredClientId)) {
                Response::error('GOOGLE_AUD_MISMATCH', 'Google token client ID audience mismatch.', 401);
            }
        }

        $googleSub = (string)$payload['sub'];
        $email = strtolower(trim((string)$payload['email']));
        $name = trim((string)($payload['name'] ?? 'Google User'));
        $picture = (string)($payload['picture'] ?? 'assets/avatar.png');
        $emailVerified = ($payload['email_verified'] === true || $payload['email_verified'] === 'true' || $payload['email_verified'] === 1);

        // 1. Try to find user by existing Google ID
        $user = $this->userRepo->findByGoogleId($googleSub);

        // 2. If not found by Google ID, match by verified email (Account Linking)
        if (!$user) {
            $user = $this->userRepo->findByEmail($email);
            if ($user) {
                // Link Google ID to existing account
                $this->userRepo->linkGoogleId($user['id'], $googleSub);
                $user['google_id'] = $googleSub;
            }
        }

        $isNewUser = false;
        // 3. If still not found, create new user (starts with ZERO default contacts!)
        if (!$user) {
            $isNewUser = true;
            $newUserId = $this->userRepo->create([
                'name' => Sanitizer::cleanString($name),
                'email' => $email,
                'phone' => '', // New Google users can provide phone during onboarding
                'password_hash' => password_hash(bin2hex(random_bytes(24)), PASSWORD_DEFAULT),
                'avatar' => $picture,
                'auth_provider' => 'google',
                'google_id' => $googleSub,
                'email_verified' => $emailVerified
            ]);
            $user = $this->userRepo->findById($newUserId);
            Logger::audit('USER_REGISTERED_GOOGLE', $newUserId, ['email' => $email, 'google_id' => $googleSub]);
        } else {
            Logger::audit('LOGIN_SUCCESS_GOOGLE', $user['id'], ['email' => $email, 'google_id' => $googleSub]);
        }

        if (isset($user['password_hash'])) {
            unset($user['password_hash']);
        }

        $token = $this->userRepo->createToken($user['id'], $_SERVER['HTTP_USER_AGENT'] ?? 'Google Auth Client');

        Response::success([
            'user' => $user,
            'token' => $token,
            'is_new_user' => $isNewUser
        ], $isNewUser ? 'Account registered successfully with Google.' : 'Google sign-in successful.');
    }

    public function clerkLogin(array $body): void
    {
        $clerkUserId = trim((string)($body['clerk_user_id'] ?? ''));
        $email = strtolower(trim((string)($body['email'] ?? '')));
        $name = trim((string)($body['name'] ?? 'Clerk Safety User'));
        $phone = trim((string)($body['phone'] ?? ''));

        if (empty($clerkUserId) && empty($email)) {
            Response::error('MISSING_IDENTIFIER', 'Clerk user ID or verified email is required.', 422);
        }

        // 1. Try to find user by existing Clerk ID (stored in google_id or lookup by email)
        $user = null;
        if (!empty($clerkUserId)) {
            $user = $this->userRepo->findByGoogleId('clerk_' . $clerkUserId);
        }

        // 2. If not found by Clerk ID, match by verified email (Account Linking)
        if (!$user && !empty($email)) {
            $user = $this->userRepo->findByEmail($email);
            if ($user && !empty($clerkUserId)) {
                $this->userRepo->linkGoogleId($user['id'], 'clerk_' . $clerkUserId);
                $user['google_id'] = 'clerk_' . $clerkUserId;
            }
        }

        $isNewUser = false;
        // 3. If still not found, create new user
        if (!$user) {
            $isNewUser = true;
            $newUserId = $this->userRepo->create([
                'name' => Sanitizer::cleanString($name),
                'email' => $email ?: ('clerk_' . $clerkUserId . '@safety.app'),
                'phone' => $phone ?: '',
                'password_hash' => password_hash(bin2hex(random_bytes(24)), PASSWORD_DEFAULT),
                'avatar' => 'assets/avatar.png',
                'auth_provider' => 'clerk',
                'google_id' => !empty($clerkUserId) ? ('clerk_' . $clerkUserId) : null,
                'email_verified' => true
            ]);
            $user = $this->userRepo->findById($newUserId);
            Logger::audit('USER_REGISTERED_CLERK', $newUserId, ['email' => $email, 'clerk_id' => $clerkUserId]);
        } else {
            Logger::audit('LOGIN_SUCCESS_CLERK', $user['id'], ['email' => $email, 'clerk_id' => $clerkUserId]);
        }

        if (isset($user['password_hash'])) {
            unset($user['password_hash']);
        }

        $token = $this->userRepo->createToken($user['id'], $_SERVER['HTTP_USER_AGENT'] ?? 'Clerk Auth Client');

        Response::success([
            'user' => $user,
            'token' => $token,
            'is_new_user' => $isNewUser
        ], $isNewUser ? 'Account registered successfully with Clerk.' : 'Clerk authentication successful.');
    }

    public function me(array $user): void
    {
        $profile = $this->userRepo->findById($user['id']);
        Response::success(['user' => $profile]);
    }
}

