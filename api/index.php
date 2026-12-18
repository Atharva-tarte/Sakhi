<?php
/**
 * Master REST API Router & Front Controller
 * AI-Based Women Safety & Security Alert System
 */

declare(strict_types=1);

require_once __DIR__ . '/config/security.php';
require_once __DIR__ . '/middleware/AuthMiddleware.php';
require_once __DIR__ . '/middleware/RateLimitMiddleware.php';
require_once __DIR__ . '/utils/Response.php';

// Controllers
require_once __DIR__ . '/controllers/AuthController.php';
require_once __DIR__ . '/controllers/UserController.php';
require_once __DIR__ . '/controllers/EmergencyContactController.php';
require_once __DIR__ . '/controllers/EmergencyController.php';
require_once __DIR__ . '/controllers/LocationSharingController.php';
require_once __DIR__ . '/controllers/JourneyController.php';
require_once __DIR__ . '/controllers/SafetyController.php';
require_once __DIR__ . '/controllers/PrivacyController.php';
require_once __DIR__ . '/controllers/AssistantController.php';
require_once __DIR__ . '/controllers/NotificationController.php';
require_once __DIR__ . '/controllers/HistoryController.php';

// 1. Security Headers & CORS Preflight
SecurityConfig::applyHeaders();

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

// 2. Rate Limiting Check
RateLimitMiddleware::check();

// 3. Request Method & URI Parsing
$method = $_SERVER['REQUEST_METHOD'];
if ($method === 'POST' && isset($_SERVER['HTTP_X_HTTP_METHOD_OVERRIDE'])) {
    $method = strtoupper($_SERVER['HTTP_X_HTTP_METHOD_OVERRIDE']);
}

$requestUri = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) ?? '/';

// Normalize path relative to /api or ?route= fallback
if (!empty($_GET['route'])) {
    $path = $_GET['route'];
} elseif (!empty($_GET['path'])) {
    $path = $_GET['path'];
} else {
    $pos = strpos($requestUri, '/api');
    if ($pos !== false) {
        $path = substr($requestUri, $pos + 4); // strip '/api'
    } else {
        $path = $requestUri;
    }
}

// Strip /index.php if present
if (str_starts_with($path, '/index.php')) {
    $path = substr($path, 10);
}
$path = '/' . trim($path, '/');

// Parse Query Parameters & Body
$queryParams = $_GET;
$rawInput = file_get_contents('php://input');
$body = [];
if (!empty($rawInput)) {
    $decoded = json_decode($rawInput, true);
    if (json_last_error() === JSON_ERROR_NONE && is_array($decoded)) {
        $body = $decoded;
    } else {
        parse_str($rawInput, $body);
    }
}
if (!empty($_POST)) {
    $body = array_merge($body, $_POST);
}

// 4. Helper for Route Matching with Placeholders (e.g. /contacts/{id})
function matchRoute(string $pattern, string $path, array &$params): bool
{
    $patternRegex = preg_replace('/\{([a-zA-Z0-9_]+)\}/', '(?P<$1>[^/]+)', $pattern);
    $patternRegex = "#^" . $patternRegex . "$#";
    if (preg_match($patternRegex, $path, $matches)) {
        $params = array_filter($matches, 'is_string', ARRAY_FILTER_USE_KEY);
        return true;
    }
    return false;
}

try {
    // -------------------------------------------------------------
    // PUBLIC ROUTES (No Token Required)
    // -------------------------------------------------------------
    if ($method === 'GET' && ($path === '' || $path === '/' || $path === '/health')) {
        Response::success([
            'status' => 'ONLINE',
            'system' => 'AI-Based Women Safety & Security Alert System API',
            'version' => '2.0.0',
            'map_engine' => 'MapLibre GL JS + OpenStreetMap (No Google Maps)',
            'timestamp' => gmdate('Y-m-d H:i:s')
        ], 'Safety API operational');
        exit;
    }

    if ($method === 'POST' && $path === '/auth/register') {
        (new AuthController())->register($body);
        exit;
    }

    if ($method === 'POST' && $path === '/auth/login') {
        (new AuthController())->login($body);
        exit;
    }

    if ($method === 'POST' && $path === '/auth/google') {
        (new AuthController())->googleLogin($body);
        exit;
    }

    if ($method === 'POST' && $path === '/auth/clerk') {
        (new AuthController())->clerkLogin($body);
        exit;
    }

    if ($method === 'POST' && $path === '/auth/refresh') {
        (new AuthController())->refresh($body);
        exit;
    }

    // Public Live Map Query for Emergency Contacts (Token-authorized)
    if ($method === 'GET' && $path === '/location/live') {
        (new LocationSharingController())->getLiveByToken($queryParams);
        exit;
    }

    // Public Telephony Webhook Callback (Twilio Status Callback — HMAC-SHA1 signature verified)
    if ($method === 'POST' && preg_match('#^/emergencies/([a-zA-Z0-9_\-]+)/calls/callback$#', $path, $matches)) {
        $twilioAuthToken = trim((string)Environment::get('TWILIO_AUTH_TOKEN', ''));
        $providedSig = trim((string)($_SERVER['HTTP_X_TWILIO_SIGNATURE'] ?? ''));
        if (empty($twilioAuthToken)) {
            Logger::audit('TWILIO_WEBHOOK_REJECTED_NO_SECRET', 'system', ['session_id' => $matches[1]]);
            Response::error('WEBHOOK_NOT_CONFIGURED', 'Twilio webhook verification secret is not configured.', 403);
        }
        $scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
        $host = $_SERVER['HTTP_HOST'] ?? 'localhost';
        $fullUrl = $scheme . '://' . $host . ($_SERVER['REQUEST_URI'] ?? '');
        $postParams = !empty($_POST) ? $_POST : $body;
        if (is_array($postParams)) {
            ksort($postParams);
            foreach ($postParams as $k => $v) {
                $fullUrl .= $k . (is_scalar($v) ? (string)$v : '');
            }
        }
        $expectedSig = base64_encode(hash_hmac('sha1', $fullUrl, $twilioAuthToken, true));
        if (empty($providedSig) || !hash_equals($expectedSig, $providedSig)) {
            Logger::audit('TWILIO_WEBHOOK_INVALID_SIGNATURE', 'system', ['session_id' => $matches[1]]);
            Response::error('INVALID_WEBHOOK_SIGNATURE', 'Invalid webhook signature.', 403);
        }

        (new EmergencyController())->handleCallCallback($matches[1], $body);
        exit;
    }

    // Public WhatsApp Webhook (Meta Graph API verification & X-Hub-Signature-256 signed receipts)
    if ($path === '/webhooks/whatsapp') {
        if ($method === 'GET') {
            $verifyToken = trim((string)Environment::get('WHATSAPP_WEBHOOK_VERIFY_TOKEN', ''));
            $mode = $queryParams['hub_mode'] ?? '';
            $token = (string)($queryParams['hub_verify_token'] ?? '');
            $challenge = $queryParams['hub_challenge'] ?? '';
            if (!empty($verifyToken) && $mode === 'subscribe' && hash_equals($verifyToken, $token)) {
                header('Content-Type: text/plain');
                echo $challenge;
                exit;
            }
            Response::error('VERIFICATION_FAILED', 'Invalid verify token', 403);
            exit;
        }
        if ($method === 'POST') {
            $appSecret = trim((string)Environment::get('WHATSAPP_APP_SECRET', ''));
            $sigHeader = trim((string)($_SERVER['HTTP_X_HUB_SIGNATURE_256'] ?? ''));
            if (empty($appSecret)) {
                Logger::audit('WHATSAPP_WEBHOOK_REJECTED_NO_SECRET', 'system', []);
                Response::error('WEBHOOK_NOT_CONFIGURED', 'WhatsApp webhook app secret is not configured.', 403);
            }
            $expectedHubSig = 'sha256=' . hash_hmac('sha256', (string)$rawInput, $appSecret);
            if (empty($sigHeader) || !hash_equals($expectedHubSig, $sigHeader)) {
                Logger::audit('WHATSAPP_WEBHOOK_INVALID_SIGNATURE', 'system', []);
                Response::error('INVALID_WEBHOOK_SIGNATURE', 'Invalid webhook signature.', 403);
            }

            // Process delivery receipts (delivered, read, failed)
            Logger::audit('WHATSAPP_WEBHOOK_EVENT', 'system', ['payload' => $body]);

            // Parse Meta Webhook payload structure
            if (!empty($body['entry']) && is_array($body['entry'])) {
                require_once __DIR__ . '/repositories/AlertDeliveryRepository.php';
                $alertRepo = new AlertDeliveryRepository();

                foreach ($body['entry'] as $entry) {
                    $changes = $entry['changes'] ?? [];
                    foreach ($changes as $change) {
                        $value = $change['value'] ?? [];
                        $statuses = $value['statuses'] ?? [];
                        foreach ($statuses as $st) {
                            $wamid = $st['id'] ?? null;
                            $metaStatus = $st['status'] ?? null;
                            if ($wamid && $metaStatus) {
                                $mappedStatus = match ($metaStatus) {
                                    'sent' => 'sent',
                                    'delivered' => 'delivered',
                                    'read' => 'delivered',
                                    'failed' => 'failed',
                                    default => 'sent'
                                };
                                $err = !empty($st['errors'][0]) ? json_encode($st['errors'][0]) : null;
                                $alertRepo->updateDeliveryStatusByProviderId($wamid, $mappedStatus, $metaStatus, $err);
                            }
                        }
                    }
                }
            }

            Response::success(['status' => 'received'], 'Webhook processed');
            exit;
        }
    }


    // -------------------------------------------------------------
    // PROTECTED ROUTES (Bearer or X-Session-Token Required)
    // -------------------------------------------------------------
    $user = AuthMiddleware::authenticate();

    $routeParams = [];

    // User Profile
    if ($method === 'GET' && $path === '/user/profile') {
        (new UserController())->getProfile($user);
        exit;
    }
    if ($method === 'PUT' && $path === '/user/profile') {
        (new UserController())->updateProfile($user, $body);
        exit;
    }
    if ($method === 'POST' && $path === '/auth/logout') {
        (new AuthController())->logout();
        exit;
    }

    // Emergency Contacts
    if ($method === 'GET' && $path === '/contacts') {
        (new EmergencyContactController())->list($user);
        exit;
    }
    if ($method === 'POST' && $path === '/contacts') {
        (new EmergencyContactController())->create($user, $body);
        exit;
    }
    if ($method === 'PUT' && $path === '/contacts/reorder') {
        (new EmergencyContactController())->reorder($user, $body);
        exit;
    }
    if (matchRoute('/contacts/{id}', $path, $routeParams)) {
        if ($method === 'PUT') {
            (new EmergencyContactController())->update($user, $routeParams['id'], $body);
            exit;
        }
        if ($method === 'DELETE') {
            (new EmergencyContactController())->delete($user, $routeParams['id']);
            exit;
        }
    }

    // Emergencies & SOS
    if ($method === 'GET' && $path === '/emergencies/active') {
        (new EmergencyController())->getActive($user);
        exit;
    }
    if ($method === 'POST' && $path === '/emergencies') {
        (new EmergencyController())->start($user, $body);
        exit;
    }
    if (matchRoute('/emergencies/{id}/deliveries', $path, $routeParams)) {
        if ($method === 'GET') {
            (new EmergencyController())->getDeliveries($user, $routeParams['id']);
            exit;
        }
    }
    if (matchRoute('/emergencies/{id}/device-delivery-report', $path, $routeParams)) {
        if ($method === 'POST') {
            (new EmergencyController())->recordDeviceDeliveryReport($user, $routeParams['id'], $body);
            exit;
        }
    }
    if (matchRoute('/emergencies/{id}/status', $path, $routeParams)) {
        if ($method === 'GET') {
            (new EmergencyController())->status($user, $routeParams['id']);
            exit;
        }
    }
    if (matchRoute('/emergencies/{id}/end', $path, $routeParams)) {
        if ($method === 'POST') {
            (new EmergencyController())->end($user, $routeParams['id'], $body);
            exit;
        }
    }
    if (matchRoute('/emergencies/{id}/escalate', $path, $routeParams)) {
        if ($method === 'POST') {
            (new EmergencyController())->escalate($user, $routeParams['id']);
            exit;
        }
    }

    // Live Location Ingestion & Sharing
    if ($method === 'POST' && $path === '/location/share/start') {
        (new LocationSharingController())->start($user, $body);
        exit;
    }
    if ($method === 'POST' && $path === '/location/share/stop') {
        (new LocationSharingController())->stop($user, $body);
        exit;
    }
    if ($method === 'POST' && $path === '/location/update') {
        (new LocationSharingController())->ingestLocation($user, $body);
        exit;
    }
    if ($method === 'POST' && $path === '/location/share/token') {
        (new LocationSharingController())->generateToken($user, $body);
        exit;
    }
    if ($method === 'POST' && $path === '/location/share/revoke') {
        (new LocationSharingController())->revokeToken($user, $body);
        exit;
    }
    if ($method === 'GET' && $path === '/location/active-shares') {
        (new LocationSharingController())->getActiveShares($user);
        exit;
    }

    // Journeys
    if ($method === 'GET' && $path === '/journeys/active') {
        (new JourneyController())->getActive($user);
        exit;
    }
    if ($method === 'POST' && $path === '/journeys') {
        (new JourneyController())->start($user, $body);
        exit;
    }
    if (matchRoute('/journeys/{id}/end', $path, $routeParams)) {
        if ($method === 'POST') {
            (new JourneyController())->end($user, $routeParams['id'], $body);
            exit;
        }
    }
    if (matchRoute('/journeys/{id}/deviation', $path, $routeParams)) {
        if ($method === 'POST') {
            (new JourneyController())->reportDeviation($user, $routeParams['id'], $body);
            exit;
        }
    }

    // Safety Timers & Preferences
    if ($method === 'GET' && $path === '/safety/timers/active') {
        (new SafetyController())->getActiveTimer($user);
        exit;
    }
    if ($method === 'POST' && $path === '/safety/timers') {
        (new SafetyController())->startTimer($user, $body);
        exit;
    }
    if (matchRoute('/safety/timers/{id}/cancel', $path, $routeParams)) {
        if ($method === 'POST') {
            (new SafetyController())->cancelTimer($user, $routeParams['id']);
            exit;
        }
    }
    if (matchRoute('/safety/timers/{id}/checkin', $path, $routeParams)) {
        if ($method === 'POST') {
            (new SafetyController())->checkin($user, $routeParams['id']);
            exit;
        }
    }
    if ($method === 'GET' && $path === '/safety/preferences') {
        (new SafetyController())->getPreferences($user);
        exit;
    }
    if ($method === 'PUT' && $path === '/safety/preferences') {
        (new SafetyController())->updatePreferences($user, $body);
        exit;
    }

    // Privacy & Data Retention / Deletion
    if ($method === 'GET' && $path === '/privacy') {
        (new PrivacyController())->getSettings($user);
        exit;
    }
    if ($method === 'PUT' && $path === '/privacy') {
        (new PrivacyController())->updateSettings($user, $body);
        exit;
    }
    if ($method === 'POST' && $path === '/privacy/delete-all') {
        (new PrivacyController())->deleteAllData($user, $body);
        exit;
    }
    if ($method === 'POST' && $path === '/privacy/prune-locations') {
        (new PrivacyController())->pruneExpiredLocations($user);
        exit;
    }

    // AI Safety Assistant
    if ($method === 'POST' && $path === '/assistant/message') {
        (new AssistantController())->sendMessage($user, $body);
        exit;
    }
    if ($method === 'GET' && $path === '/assistant/history') {
        (new AssistantController())->getHistory($user, $queryParams);
        exit;
    }
    if ($method === 'DELETE' && $path === '/assistant/history') {
        (new AssistantController())->clearHistory($user);
        exit;
    }

    // Notifications
    if ($method === 'GET' && $path === '/notifications') {
        (new NotificationController())->list($user, $queryParams);
        exit;
    }
    if (matchRoute('/notifications/{id}/read', $path, $routeParams)) {
        if ($method === 'POST') {
            (new NotificationController())->markRead($user, $routeParams['id']);
            exit;
        }
    }
    if ($method === 'POST' && $path === '/device/register') {
        (new NotificationController())->registerDevice($user, $body);
        exit;
    }
    if ($method === 'POST' && $path === '/device/unregister') {
        (new NotificationController())->unregisterDevice($user, $body);
        exit;
    }

    // History
    if ($method === 'GET' && $path === '/history/emergencies') {
        (new HistoryController())->getEmergencies($user, $queryParams);
        exit;
    }
    if (matchRoute('/history/emergencies/{id}', $path, $routeParams)) {
        if ($method === 'GET') {
            (new HistoryController())->getEmergencyDetails($user, $routeParams['id']);
            exit;
        }
    }
    if ($method === 'GET' && $path === '/history/locations') {
        (new HistoryController())->getLocations($user, $queryParams);
        exit;
    }

    // No Route Matched
    Response::notFound("Endpoint not found: {$method} {$path}");

} catch (Throwable $e) {
    Logger::log('api_exception', [
        'error' => $e->getMessage(),
        'file' => $e->getFile(),
        'line' => $e->getLine()
    ]);
    Response::serverError('An internal server error occurred.');
}
