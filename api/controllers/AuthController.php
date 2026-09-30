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

    public function me(array $user): void
    {
        $profile = $this->userRepo->findById($user['id']);
        Response::success(['user' => $profile]);
    }
}
