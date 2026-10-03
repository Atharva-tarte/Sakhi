<?php
/**
 * Journey Mode Controller
 * AI-Based Women Safety & Security Alert System
 */

declare(strict_types=1);

require_once __DIR__ . '/../repositories/JourneyRepository.php';
require_once __DIR__ . '/../repositories/EmergencySessionRepository.php';
require_once __DIR__ . '/../utils/Response.php';
require_once __DIR__ . '/../utils/Validator.php';
require_once __DIR__ . '/../utils/Logger.php';

class JourneyController
{
    private JourneyRepository $journeyRepo;
    private EmergencySessionRepository $sessionRepo;

    public function __construct()
    {
        $this->journeyRepo = new JourneyRepository();
        $this->sessionRepo = new EmergencySessionRepository();
    }

    public function getActive(array $user): void
    {
        $journey = $this->journeyRepo->getActiveJourney($user['id']);
        Response::success(['journey' => $journey]);
    }

    public function start(array $user, array $body): void
    {
        $missing = Validator::validateRequired($body, ['destination_name']);
        if ($missing) {
            Response::error('MISSING_FIELD', "Required field missing: $missing", 422);
        }

        $journeyId = $this->journeyRepo->createJourney([
            'user_id' => $user['id'],
            'destination_name' => (string)$body['destination_name'],
            'destination_address' => $body['destination_address'] ?? null,
            'destination_latitude' => isset($body['destination_latitude']) ? (float)$body['destination_latitude'] : null,
            'destination_longitude' => isset($body['destination_longitude']) ? (float)$body['destination_longitude'] : null,
            'origin_latitude' => isset($body['origin_latitude']) ? (float)$body['origin_latitude'] : null,
            'origin_longitude' => isset($body['origin_longitude']) ? (float)$body['origin_longitude'] : null,
            'trusted_contact_id' => $body['trusted_contact_id'] ?? null,
            'eta_minutes' => isset($body['eta_minutes']) ? (int)$body['eta_minutes'] : 18,
            'estimated_duration_minutes' => isset($body['estimated_duration_minutes']) ? (int)$body['estimated_duration_minutes'] : 32
        ]);

        $created = $this->journeyRepo->getById($journeyId, $user['id']);
        Logger::audit('JOURNEY_STARTED', $user['id'], ['journey_id' => $journeyId, 'destination' => $body['destination_name']]);

        Response::success(['journey' => $created], 'Journey started successfully.', 201);
    }

    public function end(array $user, string $journeyId, array $body): void
    {
        $journey = $this->journeyRepo->getById($journeyId, $user['id']);
        if (!$journey) {
            Response::error('JOURNEY_NOT_FOUND', 'Journey not found.', 404);
        }

        $status = (string)($body['status'] ?? 'completed');
        $this->journeyRepo->endJourney($journeyId, $user['id'], $status);

        Logger::audit('JOURNEY_ENDED', $user['id'], ['journey_id' => $journeyId, 'status' => $status]);
        Response::success(['journey_id' => $journeyId, 'status' => $status], 'Journey completed.');
    }

    public function reportDeviation(array $user, string $journeyId, array $body): void
    {
        $journey = $this->journeyRepo->getById($journeyId, $user['id']);
        if (!$journey) {
            Response::error('JOURNEY_NOT_FOUND', 'Journey not found.', 404);
            return;
        }

        $distance = (float)($body['deviation_meters'] ?? 0.0);
        Logger::warn("Journey {$journeyId} deviation reported: {$distance}m from expected route.");
        Response::success(['journey_id' => $journeyId, 'deviation_acknowledged' => true]);
    }
}

