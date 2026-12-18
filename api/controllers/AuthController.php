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
        $sessionToken = trim((string)($body['session_token'] ?? ''));
        if (empty($sessionToken)) {
            $authHeader = $_SERVER['HTTP_AUTHORIZATION'] ?? ($_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '');
            if ($authHeader && preg_match('/Bearer\s+(\S+)/i', $authHeader, $m)) {
                $sessionToken = trim($m[1]);
            }
        }

        if (empty($sessionToken)) {
            Response::error('MISSING_CLERK_TOKEN', 'A verified Clerk session token is required.', 401);
        }

        $claims = self::verifyClerkJwt($sessionToken);
        if (!$claims || empty($claims['sub'])) {
            Logger::audit('CLERK_AUTH_INVALID_JWT', null, []);
            Response::error('INVALID_CLERK_TOKEN', 'Clerk session token verification failed or expired.', 401);
        }

        $clerkUserId = trim((string)$claims['sub']);
        $verifiedEmail = '';
        $isEmailVerified = false;
        $clerkProfileName = trim((string)($claims['name'] ?? ''));
        $clerkAvatar = trim((string)($claims['picture'] ?? 'assets/avatar.png'));

        if (!empty($claims['email']) && ($claims['email_verified'] === true || $claims['email_verified'] === 'true' || $claims['email_verified'] === 1)) {
            $verifiedEmail = strtolower(trim((string)$claims['email']));
            $isEmailVerified = true;
        }

        // If secret key is configured and email not in verified JWT claims, fetch verified primary email from Clerk Backend API
        $clerkSecretKey = trim((string)Environment::get('CLERK_SECRET_KEY', ''));
        if (!$isEmailVerified && !empty($clerkSecretKey)) {
            $clerkUserObj = self::fetchClerkUserById($clerkUserId, $clerkSecretKey);
            if (is_array($clerkUserObj)) {
                $primaryId = $clerkUserObj['primary_email_address_id'] ?? null;
                foreach ($clerkUserObj['email_addresses'] ?? [] as $addr) {
                    $status = $addr['verification']['status'] ?? '';
                    if (($addr['id'] ?? null) === $primaryId && $status === 'verified' && !empty($addr['email_address'])) {
                        $verifiedEmail = strtolower(trim((string)$addr['email_address']));
                        $isEmailVerified = true;
                        break;
                    }
                }
                $fullNameFromClerk = trim((string)(($clerkUserObj['first_name'] ?? '') . ' ' . ($clerkUserObj['last_name'] ?? '')));
                if (!empty($fullNameFromClerk)) {
                    $clerkProfileName = $fullNameFromClerk;
                }
                if (!empty($clerkUserObj['image_url'])) {
                    $clerkAvatar = (string)$clerkUserObj['image_url'];
                }
            }
        }

        // 1. Find strictly by cryptographically verified Clerk user ID (`sub`)
        $user = $this->userRepo->findByGoogleId('clerk_' . $clerkUserId);

        // 2. Link by email ONLY when email was cryptographically verified by Clerk
        if (!$user && $isEmailVerified && !empty($verifiedEmail)) {
            $user = $this->userRepo->findByEmail($verifiedEmail);
            if ($user) {
                $this->userRepo->linkGoogleId($user['id'], 'clerk_' . $clerkUserId);
                $user['google_id'] = 'clerk_' . $clerkUserId;
            }
        }

        $isNewUser = false;
        // 3. Create new account strictly bound to verified Clerk `sub` and verified email
        if (!$user) {
            $isNewUser = true;
            $safeName = !empty($clerkProfileName)
                ? $clerkProfileName
                : trim((string)($body['name'] ?? 'Clerk Safety User'));
            $newUserId = $this->userRepo->create([
                'name' => Sanitizer::cleanString($safeName),
                'email' => $isEmailVerified && !empty($verifiedEmail) ? $verifiedEmail : ('clerk_' . preg_replace('/[^a-zA-Z0-9_-]/', '', $clerkUserId) . '@clerk.local'),
                'phone' => Sanitizer::cleanString((string)($body['phone'] ?? '')),
                'password_hash' => password_hash(bin2hex(random_bytes(24)), PASSWORD_DEFAULT),
                'avatar' => $clerkAvatar ?: 'assets/avatar.png',
                'auth_provider' => 'clerk',
                'google_id' => 'clerk_' . $clerkUserId,
                'email_verified' => $isEmailVerified
            ]);
            $user = $this->userRepo->findById($newUserId);
            Logger::audit('USER_REGISTERED_CLERK', $newUserId, ['clerk_id' => $clerkUserId, 'email_verified' => $isEmailVerified]);
        } else {
            Logger::audit('LOGIN_SUCCESS_CLERK', $user['id'], ['clerk_id' => $clerkUserId]);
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

    public static function verifyClerkJwt(string $jwt, ?array $overrideJwks = null): ?array
    {
        $parts = explode('.', $jwt);
        if (count($parts) !== 3) {
            return null;
        }

        [$headerB64, $payloadB64, $sigB64] = $parts;
        $headerJson = self::base64UrlDecode($headerB64);
        $payloadJson = self::base64UrlDecode($payloadB64);
        $signature = self::base64UrlDecode($sigB64);

        if ($headerJson === false || $payloadJson === false || $signature === false) {
            return null;
        }

        $header = json_decode($headerJson, true);
        $claims = json_decode($payloadJson, true);
        if (!is_array($header) || !is_array($claims)) {
            return null;
        }

        if (($header['alg'] ?? '') !== 'RS256' || empty($header['kid']) || empty($claims['sub'])) {
            return null;
        }

        $now = time();
        if (!isset($claims['exp']) || (int)$claims['exp'] < ($now - 30)) {
            return null;
        }
        if (isset($claims['nbf']) && (int)$claims['nbf'] > ($now + 30)) {
            return null;
        }

        $expectedIssuer = rtrim((string)Environment::get('CLERK_ISSUER', 'https://correct-primate-6771.clerk.accounts.dev'), '/');
        $actualIssuer = rtrim((string)($claims['iss'] ?? ''), '/');
        if (!empty($expectedIssuer) && !hash_equals($expectedIssuer, $actualIssuer)) {
            return null;
        }

        $jwks = $overrideJwks ?? self::fetchClerkJwks((string)$header['kid']);
        if (!is_array($jwks) || empty($jwks['keys'])) {
            return null;
        }

        $matchedJwk = null;
        foreach ($jwks['keys'] as $jwk) {
            if (($jwk['kid'] ?? '') === $header['kid'] && ($jwk['kty'] ?? '') === 'RSA') {
                $matchedJwk = $jwk;
                break;
            }
        }
        if (!$matchedJwk || empty($matchedJwk['n']) || empty($matchedJwk['e'])) {
            return null;
        }

        $pem = self::jwkRsaToPem((string)$matchedJwk['n'], (string)$matchedJwk['e']);
        if (!$pem) {
            return null;
        }

        $verified = openssl_verify($headerB64 . '.' . $payloadB64, $signature, $pem, OPENSSL_ALGO_SHA256);
        return ($verified === 1) ? $claims : null;
    }

    private static function fetchClerkJwks(string $kid): ?array
    {
        $cacheFile = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'sakhi_clerk_jwks.json';
        if (file_exists($cacheFile) && (time() - filemtime($cacheFile) < 3600)) {
            $cached = json_decode((string)file_get_contents($cacheFile), true);
            if (is_array($cached) && !empty($cached['keys'])) {
                foreach ($cached['keys'] as $k) {
                    if (($k['kid'] ?? '') === $kid) {
                        return $cached;
                    }
                }
            }
        }

        $jwksUrl = trim((string)Environment::get('CLERK_JWKS_URL', ''));
        if (empty($jwksUrl)) {
            $issuer = rtrim((string)Environment::get('CLERK_ISSUER', 'https://correct-primate-6771.clerk.accounts.dev'), '/');
            $jwksUrl = $issuer . '/.well-known/jwks.json';
        }

        $ch = curl_init($jwksUrl);
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 8,
            CURLOPT_SSL_VERIFYPEER => true
        ]);
        $resp = curl_exec($ch);
        $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        if ($resp === false || $httpCode !== 200) {
            return null;
        }

        $decoded = json_decode($resp, true);
        if (is_array($decoded) && !empty($decoded['keys'])) {
            @file_put_contents($cacheFile, $resp);
            return $decoded;
        }
        return null;
    }

    private static function fetchClerkUserById(string $clerkUserId, string $secretKey): ?array
    {
        $url = 'https://api.clerk.com/v1/users/' . rawurlencode($clerkUserId);
        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 8,
            CURLOPT_SSL_VERIFYPEER => true,
            CURLOPT_HTTPHEADER => ['Authorization: Bearer ' . $secretKey]
        ]);
        $resp = curl_exec($ch);
        $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
        if ($resp === false || $httpCode !== 200) {
            return null;
        }
        $decoded = json_decode($resp, true);
        return is_array($decoded) ? $decoded : null;
    }

    private static function base64UrlDecode(string $data): string|false
    {
        $pad = strlen($data) % 4;
        if ($pad > 0) {
            $data .= str_repeat('=', 4 - $pad);
        }
        return base64_decode(strtr($data, '-_', '+/'), true);
    }

    private static function asn1Length(int $len): string
    {
        if ($len <= 0x7F) {
            return chr($len);
        }
        $temp = ltrim(pack('N', $len), "\x00");
        return chr(0x80 | strlen($temp)) . $temp;
    }

    private static function asn1Integer(string $raw): string
    {
        $raw = ltrim($raw, "\x00");
        if ($raw === '' || (ord($raw[0]) & 0x80) !== 0) {
            $raw = "\x00" . $raw;
        }
        return "\x02" . self::asn1Length(strlen($raw)) . $raw;
    }

    private static function jwkRsaToPem(string $nB64, string $eB64): ?string
    {
        $n = self::base64UrlDecode($nB64);
        $e = self::base64UrlDecode($eB64);
        if ($n === false || $e === false) {
            return null;
        }

        $rsaPub = self::asn1Integer($n) . self::asn1Integer($e);
        $rsaSeq = "\x30" . self::asn1Length(strlen($rsaPub)) . $rsaPub;
        $bitString = "\x03" . self::asn1Length(strlen($rsaSeq) + 1) . "\x00" . $rsaSeq;
        // rsaEncryption OID 1.2.840.113549.1.1.1 + NULL
        $algId = "\x30\x0d\x06\x09\x2a\x86\x48\x86\xf7\x0d\x01\x01\x01\x05\x00";
        $spkiInner = $algId . $bitString;
        $spki = "\x30" . self::asn1Length(strlen($spkiInner)) . $spkiInner;

        return "-----BEGIN PUBLIC KEY-----\n" . chunk_split(base64_encode($spki), 64, "\n") . "-----END PUBLIC KEY-----\n";
    }

    public function me(array $user): void
    {
        $profile = $this->userRepo->findById($user['id']);
        Response::success(['user' => $profile]);
    }
}

