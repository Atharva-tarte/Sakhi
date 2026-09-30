<?php
/**
 * History Controller
 * AI-Based Women Safety & Security Alert System
 */

declare(strict_types=1);

require_once __DIR__ . '/../repositories/EmergencySessionRepository.php';
require_once __DIR__ . '/../repositories/CallAttemptRepository.php';
require_once __DIR__ . '/../repositories/AlertDeliveryRepository.php';
require_once __DIR__ . '/../repositories/LocationRepository.php';
require_once __DIR__ . '/../repositories/PrivacyRepository.php';
require_once __DIR__ . '/../utils/Response.php';

class HistoryController
{
    private EmergencySessionRepository $sessionRepo;
    private CallAttemptRepository $callRepo;
    private AlertDeliveryRepository $alertRepo;
    private LocationRepository $locationRepo;
    private PrivacyRepository $privacyRepo;

    public function __construct(
        ?EmergencySessionRepository $sessionRepo = null,
        ?CallAttemptRepository $callRepo = null,
        ?AlertDeliveryRepository $alertRepo = null,
        ?LocationRepository $locationRepo = null,
        ?PrivacyRepository $privacyRepo = null
    ) {
        $this->sessionRepo = $sessionRepo ?? new EmergencySessionRepository();
        $this->callRepo = $callRepo ?? new CallAttemptRepository();
        $this->alertRepo = $alertRepo ?? new AlertDeliveryRepository();
        $this->locationRepo = $locationRepo ?? new LocationRepository();
        $this->privacyRepo = $privacyRepo ?? new PrivacyRepository();
    }

    /**
     * GET /api/history/emergencies
     */
    public function getEmergencies(array $user, array $queryParams): void
    {
        $limit = isset($queryParams['limit']) ? (int)$queryParams['limit'] : 20;
        $history = $this->sessionRepo->getEmergencyHistory($user['id'], $limit);
        Response::success($history);
    }

    /**
     * GET /api/history/emergencies/{id}
     */
    public function getEmergencyDetails(array $user, string $id): void
    {
        $session = $this->sessionRepo->getById($id);
        if (!$session || $session['user_id'] !== $user['id']) {
            Response::notFound('Emergency session not found or access denied');
            return;
        }

        $calls = $this->callRepo->getBySessionId($id);
        $alerts = $this->alertRepo->getBySessionId($id);
        $locations = $this->locationRepo->getSessionLocations($id, 200);

        Response::success([
            'session' => $session,
            'call_attempts' => $calls,
            'alert_deliveries' => $alerts,
            'location_track' => $locations
        ]);
    }

    /**
     * GET /api/history/locations
     */
    public function getLocations(array $user, array $queryParams): void
    {
        $settings = $this->privacyRepo->getSettings($user['id']);
        if (empty($settings['location_history'])) {
            Response::badRequest('Location history is disabled in your privacy settings');
            return;
        }

        $limit = isset($queryParams['limit']) ? (int)$queryParams['limit'] : 100;
        $locations = $this->locationRepo->getUserLocations($user['id'], $limit);
        Response::success($locations);
    }
}
