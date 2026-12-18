<?php
/**
 * Location Ingestion & Live Query API Endpoint
 * AI-Based Women Safety & Security Alert System
 *
 * Supports:
 * - update: Real-time GPS coordinate ingestion from authenticated user device
 * - latest: Real-time query for emergency contacts using cryptographic tokens
 * - history: Breadcrumb trail for contact live map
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

require_once __DIR__ . '/repository.php';

$repository = new EmergencySessionRepository();

$rawInput = file_get_contents('php://input');
$jsonBody = !empty($rawInput) ? json_decode($rawInput, true) : [];
$action = $_GET['action'] ?? ($jsonBody['action'] ?? null);

if (!$action) {
    http_response_code(400);
    echo json_encode(['success' => false, 'error' => 'MISSING_ACTION']);
    exit;
}

try {
    switch ($action) {
        // 1. Ingestion: Device pushes verified GPS coordinate
        case 'update':
            if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
                http_response_code(405);
                echo json_encode(['success' => false, 'error' => 'METHOD_NOT_ALLOWED']);
                exit;
            }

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

            // Strictly verify secret
            if (!hash_equals($session['auth_secret'], $authSecret)) {
                http_response_code(403);
                echo json_encode(['success' => false, 'error' => 'UNAUTHORIZED_SECRET']);
                exit;
            }

            // Session must be active to accept updates
            if ($session['status'] !== 'ACTIVE') {
                http_response_code(409);
                echo json_encode([
                    'success' => false,
                    'error' => 'SESSION_INACTIVE',
                    'session_status' => $session['status'],
                    'message' => 'Emergency session is no longer active.'
                ]);
                exit;
            }

            $lat = (float)($jsonBody['latitude'] ?? 0.0);
            $lng = (float)($jsonBody['longitude'] ?? 0.0);
            $accuracy = isset($jsonBody['accuracy']) ? (float)$jsonBody['accuracy'] : null;
            $speed = isset($jsonBody['speed']) ? (float)$jsonBody['speed'] : null;
            $heading = isset($jsonBody['heading']) ? (float)$jsonBody['heading'] : null;
            $altitude = isset($jsonBody['altitude']) ? (float)$jsonBody['altitude'] : null;
            $recordedAt = (string)($jsonBody['recorded_at'] ?? gmdate('Y-m-d H:i:s'));

            // Basic coordinate bounds check
            if ($lat < -90.0 || $lat > 90.0 || $lng < -180.0 || $lng > 180.0 || ($lat === 0.0 && $lng === 0.0)) {
                http_response_code(422);
                echo json_encode(['success' => false, 'error' => 'INVALID_COORDINATES']);
                exit;
            }

            $updateId = $repository->addLocationUpdate($sessionId, $lat, $lng, $accuracy, $speed, $heading, $altitude, $recordedAt);

            echo json_encode([
                'success' => true,
                'update_id' => $updateId,
                'recorded_at' => $recordedAt,
                'server_time' => gmdate('Y-m-d H:i:s')
            ]);
            break;

        // 2. Query for Emergency Contacts / Live Viewer Page
        case 'latest':
            $token = trim((string)($_GET['token'] ?? ($jsonBody['token'] ?? '')));
            if (empty($token)) {
                http_response_code(400);
                echo json_encode(['success' => false, 'error' => 'MISSING_TOKEN']);
                exit;
            }

            $tokenDetails = $repository->getTokenDetails($token);
            if (!$tokenDetails) {
                http_response_code(404);
                echo json_encode([
                    'success' => false,
                    'error' => 'TOKEN_NOT_FOUND',
                    'message' => 'This emergency link does not exist or has expired.'
                ]);
                exit;
            }

            // Check if revoked
            if (!empty($tokenDetails['is_revoked'])) {
                http_response_code(403);
                echo json_encode([
                    'success' => false,
                    'error' => 'TOKEN_REVOKED',
                    'message' => 'This live tracking link has been revoked or the emergency alert ended.'
                ]);
                exit;
            }

            // Check expiration
            $now = gmdate('Y-m-d H:i:s');
            if ($tokenDetails['expires_at'] < $now) {
                http_response_code(410);
                echo json_encode([
                    'success' => false,
                    'error' => 'TOKEN_EXPIRED',
                    'message' => 'This live tracking link has expired.'
                ]);
                exit;
            }

            // Retrieve latest location
            $sessionId = $tokenDetails['session_id'];
            $latestLoc = $repository->getLatestLocation($sessionId);

            // Calculate staleness
            $staleSeconds = 0;
            if ($latestLoc && !empty($latestLoc['created_at'])) {
                $lastTime = strtotime($latestLoc['created_at'] . ' UTC');
                $staleSeconds = max(0, time() - $lastTime);
            }

            echo json_encode([
                'success' => true,
                'session_status' => $tokenDetails['session_status'], // 'ACTIVE', 'ENDED', 'CANCELLED'
                'session_type' => $tokenDetails['session_type'],
                'contact_name' => $tokenDetails['contact_name'],
                'is_active' => ($tokenDetails['session_status'] === 'ACTIVE'),
                'location' => $latestLoc ? [
                    'latitude' => (float)$latestLoc['latitude'],
                    'longitude' => (float)$latestLoc['longitude'],
                    'accuracy' => $latestLoc['accuracy'] !== null ? (float)$latestLoc['accuracy'] : null,
                    'speed' => $latestLoc['speed'] !== null ? (float)$latestLoc['speed'] : null,
                    'heading' => $latestLoc['heading'] !== null ? (float)$latestLoc['heading'] : null,
                    'recorded_at' => $latestLoc['recorded_at'],
                    'stale_seconds' => $staleSeconds,
                    'is_stale' => ($staleSeconds > 30)
                ] : null,
                'started_at' => $tokenDetails['started_at'],
                'ended_at' => $tokenDetails['ended_at'],
                'server_time' => $now
            ]);
            break;

        // 3. Historical Breadcrumbs for Trail Visualization
        case 'history':
            $token = trim((string)($_GET['token'] ?? ''));
            if (empty($token)) {
                http_response_code(400);
                echo json_encode(['success' => false, 'error' => 'MISSING_TOKEN']);
                exit;
            }

            $tokenDetails = $repository->getTokenDetails($token);
            if (!$tokenDetails || !empty($tokenDetails['is_revoked'])) {
                http_response_code(403);
                echo json_encode(['success' => false, 'error' => 'TOKEN_UNAUTHORIZED']);
                exit;
            }

            $limit = min(100, max(5, (int)($_GET['limit'] ?? 30)));
            $history = $repository->getLocationHistory($tokenDetails['session_id'], $limit);

            echo json_encode([
                'success' => true,
                'session_status' => $tokenDetails['session_status'],
                'history' => $history
            ]);
            break;

        default:
            http_response_code(400);
            echo json_encode(['success' => false, 'error' => 'INVALID_ACTION']);
            break;
    }
} catch (Throwable $e) {
    error_log('[Sakhi Location API] ' . $e->getMessage());
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'error' => 'SERVER_ERROR',
        'message' => 'An internal server error occurred.'
    ]);
}
