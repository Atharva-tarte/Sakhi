<?php
/**
 * Emergency Session API Endpoint
 * AI-Based Women Safety & Security Alert System
 *
 * Actions:
 * - start: Initializes SOS / Location Sharing / Journey session and generates secure tokens
 * - end: Terminates session, marks ended, and revokes live tracking links
 * - status: Inquires current session status
 */

declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

require_once __DIR__ . '/middleware/AuthMiddleware.php';
require_once __DIR__ . '/repositories/EmergencyContactRepository.php';
require_once __DIR__ . '/repository.php';

$repository = new EmergencySessionRepository();

// Helper to parse input JSON or POST params
$rawInput = file_get_contents('php://input');
$jsonBody = !empty($rawInput) ? json_decode($rawInput, true) : [];
$action = $_GET['action'] ?? ($jsonBody['action'] ?? null);

if (!$action) {
    http_response_code(400);
    echo json_encode(['success' => false, 'error' => 'MISSING_ACTION', 'message' => 'Action parameter is required.']);
    exit;
}

try {
    switch ($action) {
        case 'start':
            if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
                http_response_code(405);
                echo json_encode(['success' => false, 'error' => 'METHOD_NOT_ALLOWED']);
                exit;
            }

            // Require authenticated session before creating safety sessions or dispatching notifications
            $user = AuthMiddleware::authenticate();

            $sessionType = strtoupper((string)($jsonBody['session_type'] ?? 'SOS'));
            if (!in_array($sessionType, ['SOS', 'LOCATION_SHARE', 'JOURNEY'], true)) {
                $sessionType = 'SOS';
            }

            // Cryptographically secure identifiers bound strictly to authenticated user
            $sessionId = 'sess_' . bin2hex(random_bytes(16));
            $authSecret = bin2hex(random_bytes(32));
            $userId = (string)$user['id'];
            $meta = isset($jsonBody['meta']) ? json_encode($jsonBody['meta']) : null;

            $created = $repository->createSession($sessionId, $userId, $sessionType, $authSecret, $meta);
            if (!$created) {
                throw new Exception('Failed to record session in database.');
            }

            // If initial location provided, immediately record it
            if (!empty($jsonBody['initial_location'])) {
                $loc = $jsonBody['initial_location'];
                $lat = (float)($loc['latitude'] ?? 0.0);
                $lng = (float)($loc['longitude'] ?? 0.0);
                $acc = isset($loc['accuracy']) ? (float)$loc['accuracy'] : null;
                $spd = isset($loc['speed']) ? (float)$loc['speed'] : null;
                $hdg = isset($loc['heading']) ? (float)$loc['heading'] : null;
                $alt = isset($loc['altitude']) ? (float)$loc['altitude'] : null;
                $rec = (string)($loc['recorded_at'] ?? gmdate('Y-m-d H:i:s'));

                if ($lat !== 0.0 || $lng !== 0.0) {
                    $repository->addLocationUpdate($sessionId, $lat, $lng, $acc, $spd, $hdg, $alt, $rec);
                }
            }

            // Generate share tokens ONLY for verified saved contacts owned by this authenticated user
            $contactRepo = new EmergencyContactRepository();
            $savedContacts = $contactRepo->getAllByUser($userId);
            $requestedNames = is_array($jsonBody['contacts'] ?? null) ? array_map('strtolower', array_map('strval', $jsonBody['contacts'])) : [];

            $tokensList = [];
            $expiryHours = ($sessionType === 'SOS') ? 24 : 12;
            $expiresAt = gmdate('Y-m-d H:i:s', time() + ($expiryHours * 3600));

            require_once __DIR__ . '/services/WhatsAppService.php';
            $whatsAppService = new WhatsAppService();
            $deliveryResults = [];
            $userName = (string)($user['name'] ?? 'Sakhi User');

            foreach ($savedContacts as $savedContact) {
                $cleanName = trim((string)($savedContact['name'] ?? ''));
                if (empty($cleanName)) continue;
                if (!empty($requestedNames) && !in_array(strtolower($cleanName), $requestedNames, true)) {
                    continue;
                }

                $token = bin2hex(random_bytes(32));
                $repository->createShareToken($token, $sessionId, $cleanName, 'WHATSAPP', $expiresAt);
                $liveUrl = 'live.html?token=' . $token;

                $tokensList[] = [
                    'contact_name' => $cleanName,
                    'token' => $token,
                    'live_url' => $liveUrl,
                    'expires_at' => $expiresAt
                ];

                $contactPhone = (string)($savedContact['phone_number'] ?? '');
                if (!empty($contactPhone)) {
                    $waResult = $whatsAppService->sendLiveLocationLink(
                        $sessionId,
                        [
                            'id' => $savedContact['id'],
                            'name' => $cleanName,
                            'phone_number' => $contactPhone
                        ],
                        $userName,
                        $liveUrl,
                        $sessionType
                    );
                    $deliveryResults[] = $waResult;
                }
            }

            echo json_encode([
                'success' => true,
                'session_id' => $sessionId,
                'session_type' => $sessionType,
                'auth_secret' => $authSecret,
                'tokens' => $tokensList,
                'primary_token' => $tokensList[0]['token'] ?? null,
                'primary_live_url' => $tokensList[0]['live_url'] ?? null,
                'delivery_results' => $deliveryResults,
                'started_at' => gmdate('Y-m-d H:i:s')
            ]);
            break;

        case 'end':
            if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
                http_response_code(405);
                echo json_encode(['success' => false, 'error' => 'METHOD_NOT_ALLOWED']);
                exit;
            }

            $user = AuthMiddleware::authenticate();
            $sessionId = (string)($jsonBody['session_id'] ?? '');
            $authSecret = (string)($jsonBody['auth_secret'] ?? '');

            if (empty($sessionId) || empty($authSecret)) {
                http_response_code(400);
                echo json_encode(['success' => false, 'error' => 'MISSING_CREDENTIALS']);
                exit;
            }

            $session = $repository->getSession($sessionId);
            if (!$session) {
                http_response_code(404);
                echo json_encode(['success' => false, 'error' => 'SESSION_NOT_FOUND']);
                exit;
            }

            // Strictly verify both authenticated owner and ownership secret
            if (($session['user_id'] ?? '') !== $user['id'] || !hash_equals($session['auth_secret'], $authSecret)) {
                http_response_code(403);
                echo json_encode(['success' => false, 'error' => 'UNAUTHORIZED_SECRET']);
                exit;
            }

            $repository->updateSessionStatus($sessionId, 'ENDED');
            $repository->revokeAllSessionTokens($sessionId);

            echo json_encode([
                'success' => true,
                'session_id' => $sessionId,
                'status' => 'ENDED',
                'ended_at' => gmdate('Y-m-d H:i:s'),
                'message' => 'Emergency session successfully terminated and share links revoked.'
            ]);
            break;

        case 'status':
            $user = AuthMiddleware::authenticate();
            $sessionId = (string)($_GET['session_id'] ?? ($jsonBody['session_id'] ?? ''));
            if (empty($sessionId)) {
                http_response_code(400);
                echo json_encode(['success' => false, 'error' => 'MISSING_SESSION_ID']);
                exit;
            }

            $session = $repository->getSession($sessionId);
            if (!$session) {
                http_response_code(404);
                echo json_encode(['success' => false, 'error' => 'SESSION_NOT_FOUND']);
                exit;
            }

            if (($session['user_id'] ?? '') !== $user['id']) {
                http_response_code(403);
                echo json_encode(['success' => false, 'error' => 'UNAUTHORIZED_SESSION']);
                exit;
            }

            // Redact private auth_secret before sending
            unset($session['auth_secret']);
            echo json_encode([
                'success' => true,
                'session' => $session
            ]);
            break;

        default:
            http_response_code(400);
            echo json_encode(['success' => false, 'error' => 'INVALID_ACTION']);
            break;
    }
} catch (Throwable $e) {
    error_log('[Sakhi Session API] ' . $e->getMessage());
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'error' => 'SERVER_ERROR',
        'message' => 'An internal server error occurred.'
    ]);
}
