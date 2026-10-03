<?php
/**
 * Normal Location Sharing Controller
 * AI-Based Women Safety & Security Alert System
 * 
 * "Sharing only runs while you choose. You can stop anytime."
 */

declare(strict_types=1);

require_once __DIR__ . '/../repositories/EmergencySessionRepository.php';
require_once __DIR__ . '/../repositories/LocationShareRepository.php';
require_once __DIR__ . '/../repositories/LocationRepository.php';
require_once __DIR__ . '/../repositories/EmergencyContactRepository.php';
require_once __DIR__ . '/../utils/Response.php';
require_once __DIR__ . '/../utils/Validator.php';
require_once __DIR__ . '/../utils/Logger.php';

class LocationSharingController
{
    private EmergencySessionRepository $sessionRepo;
    private LocationShareRepository $tokenRepo;
    private LocationRepository $locationRepo;
    private EmergencyContactRepository $contactRepo;

    public function __construct()
    {
        $this->sessionRepo = new EmergencySessionRepository();
        $this->tokenRepo = new LocationShareRepository();
        $this->locationRepo = new LocationRepository();
        $this->contactRepo = new EmergencyContactRepository();
    }

    public function start(array $user, array $body): void
    {
        $selectedContacts = $body['contacts'] ?? [];
        if (!is_array($selectedContacts) || empty($selectedContacts)) {
            Response::error('MISSING_CONTACTS', 'At least one contact must be selected for sharing.', 422);
        }

        // Prevent duplicate sharing session
        $existing = $this->sessionRepo->getActiveSessionForUser($user['id'], 'LOCATION_SHARE');
        if ($existing) {
            $this->sessionRepo->endSession($existing['id'], 'NEW_SESSION_STARTED');
            $this->tokenRepo->revokeAllSessionTokens($existing['id']);
        }

        $sessionId = 'share_' . bin2hex(random_bytes(16));
        $authSecret = bin2hex(random_bytes(32));

        $created = $this->sessionRepo->createSession($sessionId, $user['id'], 'LOCATION_SHARE', $authSecret, json_encode(['contacts' => $selectedContacts]));
        if (!$created) {
            Response::error('SESSION_CREATE_FAILED', 'Failed to start location sharing session.', 500);
        }

        // Record initial position if provided
        if (!empty($body['initial_location'])) {
            $loc = $body['initial_location'];
            $lat = (float)($loc['latitude'] ?? 0.0);
            $lng = (float)($loc['longitude'] ?? 0.0);
            if (Validator::validateCoordinates($lat, $lng)) {
                $acc = isset($loc['accuracy']) ? (float)$loc['accuracy'] : null;
                $spd = isset($loc['speed']) ? (float)$loc['speed'] : null;
                $hdg = isset($loc['heading']) ? (float)$loc['heading'] : null;
                $alt = isset($loc['altitude']) ? (float)$loc['altitude'] : null;
                $rec = (string)($loc['recorded_at'] ?? gmdate('Y-m-d H:i:s'));

                $this->locationRepo->addLocationUpdate($sessionId, $lat, $lng, $acc, $spd, $hdg, $alt, $rec);
                $this->sessionRepo->updateLastLocation($sessionId, $lat, $lng, $acc, $spd, $hdg);
            }
        }

        // Dispatch alerts to selected contacts via NotificationService (WhatsApp delivery)
        require_once __DIR__ . '/../services/NotificationService.php';
        $notifService = new NotificationService();
        $appUrl = (string)Environment::get('APP_URL');
        $dispatchResult = $notifService->dispatchLocationSharingAlerts(
            $sessionId,
            $user['id'],
            $user['name'] ?? 'User',
            $selectedContacts,
            $appUrl
        );

        $tokens = $dispatchResult['tokens'];
        $deliveryResults = $dispatchResult['delivery_results'];

        Logger::audit('LOCATION_SHARING_STARTED', $user['id'], [
            'session_id' => $sessionId,
            'recipients' => $selectedContacts,
            'whatsapp_dispatched' => count($deliveryResults)
        ]);

        Response::success([
            'session_id' => $sessionId,
            'auth_secret' => $authSecret,
            'tokens' => $tokens,
            'primary_token' => $tokens[0]['token'] ?? null,
            'primary_live_url' => $tokens[0]['live_url'] ?? null,
            'delivery_results' => $deliveryResults,
            'started_at' => gmdate('Y-m-d H:i:s')
        ], 'Location sharing started. Emergency contacts notified via WhatsApp.');
    }

    public function stop(array $user, array $body): void
    {
        $sessionId = (string)($body['session_id'] ?? '');
        $authSecret = (string)($body['auth_secret'] ?? '');

        $session = $this->sessionRepo->getById($sessionId);
        if (!$session) {
            Response::error('SESSION_NOT_FOUND', 'Session not found.', 404);
        }

        if ($session['user_id'] !== $user['id'] || !hash_equals($session['auth_secret'], $authSecret)) {
            Response::error('UNAUTHORIZED_SECRET', 'Invalid session authorization.', 403);
        }

        $this->sessionRepo->endSession($sessionId, 'USER_STOPPED_SHARING');
        $this->tokenRepo->revokeAllSessionTokens($sessionId);

        Logger::audit('LOCATION_SHARING_STOPPED', $user['id'], ['session_id' => $sessionId]);

        Response::success([
            'session_id' => $sessionId,
            'status' => 'ENDED',
            'ended_at' => gmdate('Y-m-d H:i:s')
        ], 'Location sharing stopped. Access revoked.');
    }

    public function recordLocation(array $user, string $sessionId, array $body): void
    {
        $session = $this->sessionRepo->getById($sessionId);
        if (!$session) {
            Response::error('SESSION_NOT_FOUND', 'Session not found.', 404);
        }

        if ($session['user_id'] !== $user['id'] || !hash_equals($session['auth_secret'], (string)($body['auth_secret'] ?? ''))) {
            Response::error('UNAUTHORIZED_SECRET', 'Invalid session authorization.', 403);
        }

        // Section 18: Reject location updates after session ended
        if ($session['status'] !== 'ACTIVE') {
            Response::error('SESSION_INACTIVE', 'Location sharing session is not active. Updates rejected.', 409);
        }

        $lat = (float)($body['latitude'] ?? 0.0);
        $lng = (float)($body['longitude'] ?? 0.0);

        if (!Validator::validateCoordinates($lat, $lng)) {
            Response::error('INVALID_COORDINATES', 'Latitude or Longitude out of valid bounds.', 422);
        }

        $acc = isset($body['accuracy']) ? (float)$body['accuracy'] : null;
        $spd = isset($body['speed']) ? (float)$body['speed'] : null;
        $hdg = isset($body['heading']) ? (float)$body['heading'] : null;
        $alt = isset($body['altitude']) ? (float)$body['altitude'] : null;
        $rec = (string)($body['recorded_at'] ?? gmdate('Y-m-d H:i:s'));

        $this->locationRepo->addLocationUpdate($sessionId, $lat, $lng, $acc, $spd, $hdg, $alt, $rec);
        $this->sessionRepo->updateLastLocation($sessionId, $lat, $lng, $acc, $spd, $hdg);

        Response::success(['server_time' => gmdate('Y-m-d H:i:s')]);
    }

    public function ingestLocation(array $user, array $body): void
    {
        $sessionId = (string)($body['session_id'] ?? '');
        $this->recordLocation($user, $sessionId, $body);
    }

    public function getActiveShares(array $user): void
    {
        $session = $this->sessionRepo->getActiveSessionForUser($user['id'], 'LOCATION_SHARE');
        if (!$session) {
            Response::success(['shares' => []]);
            return;
        }

        $tokens = $this->tokenRepo->getTokensForSession($session['id']);
        Response::success(['shares' => [$session], 'tokens' => $tokens]);
    }

    public function generateToken(array $user, array $body): void
    {
        $session = $this->sessionRepo->getActiveSessionForUser($user['id'], 'LOCATION_SHARE');
        if (!$session) {
            Response::error('NO_ACTIVE_SESSION', 'No active location sharing session.', 404);
            return;
        }

        $contactName = Sanitizer::cleanString((string)($body['contact_name'] ?? 'Trusted Contact'));
        $contactId = $body['contact_id'] ?? null;
        $channel = (string)($body['channel'] ?? 'WHATSAPP');

        $token = bin2hex(random_bytes(32));
        $this->tokenRepo->createToken($token, $session['id'], $contactName, $contactId, $channel);

        Response::success([
            'token' => $token,
            'live_url' => Environment::get('APP_URL') . "/live.html?token=" . $token
        ], 'Token created successfully.', 201);
    }

    public function revokeToken(array $user, array $body): void
    {
        $token = (string)($body['token'] ?? '');
        if (empty($token)) {
            Response::error('MISSING_TOKEN', 'Token is required.', 422);
            return;
        }

        $this->tokenRepo->revokeToken($token);
        Response::success(['revoked' => true], 'Token revoked.');
    }

    public function getLiveByToken(array $queryParams): void
    {
        $token = (string)($queryParams['token'] ?? '');
        if (empty($token)) {
            Response::error('MISSING_TOKEN', 'Token required', 400);
            return;
        }

        $details = $this->tokenRepo->getTokenDetails($token);
        if (!$details || !empty($details['is_revoked'])) {
            Response::error('TOKEN_INVALID', 'Emergency link has been revoked or expired.', 403);
            return;
        }

        $sessionId = $details['session_id'];
        $session = $this->sessionRepo->getById($sessionId);
        if (!$session) {
            Response::error('SESSION_NOT_FOUND', 'Session not found.', 404);
            return;
        }

        $latestLoc = $this->locationRepo->getLatest($sessionId);

        Response::success([
            'session_id' => $sessionId,
            'session_type' => $session['session_type'],
            'session_status' => $session['status'],
            'contact_name' => $details['contact_name'],
            'location' => $latestLoc
        ]);
    }
}

