<?php
/**
 * Emergency SOS Controller
 * AI-Based Women Safety & Security Alert System
 */

declare(strict_types=1);

require_once __DIR__ . '/../services/EmergencyService.php';
require_once __DIR__ . '/../services/EmergencyCallService.php';
require_once __DIR__ . '/../repositories/EmergencySessionRepository.php';
require_once __DIR__ . '/../repositories/LocationRepository.php';
require_once __DIR__ . '/../repositories/CallAttemptRepository.php';
require_once __DIR__ . '/../utils/Response.php';
require_once __DIR__ . '/../utils/Validator.php';

class EmergencyController
{
    private EmergencyService $emergencyService;
    private EmergencyCallService $callService;
    private EmergencySessionRepository $sessionRepo;
    private LocationRepository $locationRepo;
    private CallAttemptRepository $attemptRepo;

    public function __construct()
    {
        $this->emergencyService = new EmergencyService();
        $this->callService = new EmergencyCallService();
        $this->sessionRepo = new EmergencySessionRepository();
        $this->locationRepo = new LocationRepository();
        $this->attemptRepo = new CallAttemptRepository();
    }

    public function getActive(array $user): void
    {
        $session = $this->sessionRepo->getActiveSessionForUser($user['id'], 'SOS');
        if (!$session) {
            Response::success(['session' => null]);
            return;
        }

        unset($session['auth_secret']);
        $latestLoc = $this->locationRepo->getLatest($session['id']);
        $calls = $this->attemptRepo->getAttemptsForSession($session['id']);

        Response::success([
            'session' => $session,
            'latest_location' => $latestLoc,
            'call_attempts' => $calls
        ]);
    }

    public function escalate(array $user, string $sessionId): void
    {
        $this->callNext($user, $sessionId);
    }

    public function start(array $user, array $body): void
    {
        $initialLoc = $body['initial_location'] ?? [];
        $triggerType = (string)($body['trigger_type'] ?? 'HOLD_BUTTON');


        $result = $this->emergencyService->startEmergency(
            $user['id'],
            $user['name'],
            $initialLoc,
            $triggerType
        );

        Response::success($result, 'Emergency activated successfully.', 201);
    }

    public function status(array $user, string $sessionId): void
    {
        $session = $this->sessionRepo->getById($sessionId);
        if (!$session) {
            Response::error('SESSION_NOT_FOUND', 'Emergency session not found.', 404);
        }

        if ($session['user_id'] !== $user['id']) {
            Response::error('UNAUTHORIZED_SESSION', 'Session ownership check failed.', 403);
        }

        // Redact auth secret
        unset($session['auth_secret']);

        $latestLoc = $this->locationRepo->getLatest($sessionId);
        $calls = $this->attemptRepo->getAttemptsForSession($sessionId);

        Response::success([
            'session' => $session,
            'latest_location' => $latestLoc,
            'call_attempts' => $calls
        ]);
    }

    public function recordLocation(array $user, string $sessionId, array $body): void
    {
        $session = $this->sessionRepo->getById($sessionId);
        if (!$session) {
            Response::error('SESSION_NOT_FOUND', 'Emergency session not found.', 404);
        }

        if ($session['user_id'] !== $user['id']) {
            Response::error('UNAUTHORIZED_SESSION', 'Session ownership check failed.', 403);
        }

        $authSecret = (string)($body['auth_secret'] ?? '');
        if (!hash_equals($session['auth_secret'], $authSecret)) {
            Response::error('INVALID_SECRET', 'Session authorization secret mismatch.', 403);
        }

        if ($session['status'] !== 'ACTIVE') {
            Response::error('SESSION_INACTIVE', 'Emergency session is not active.', 409);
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

        $updateId = $this->locationRepo->addLocationUpdate($sessionId, $lat, $lng, $acc, $spd, $hdg, $alt, $rec);
        $this->sessionRepo->updateLastLocation($sessionId, $lat, $lng, $acc, $spd, $hdg);

        Response::success([
            'update_id' => $updateId,
            'recorded_at' => $rec,
            'server_time' => gmdate('Y-m-d H:i:s')
        ], 'Location update ingested successfully.');
    }

    public function end(array $user, string $sessionId, array $body): void
    {
        $authSecret = (string)($body['auth_secret'] ?? '');
        $reason = (string)($body['reason'] ?? 'USER_CONFIRMED_SAFE');

        try {
            $result = $this->emergencyService->endEmergency($sessionId, $user['id'], $authSecret, $reason);
            Response::success($result, 'Emergency resolved.');
        } catch (Throwable $e) {
            Response::error('EMERGENCY_END_FAILED', $e->getMessage(), 400);
        }
    }

    public function callNext(array $user, string $sessionId): void
    {
        $session = $this->sessionRepo->getById($sessionId);
        if (!$session || $session['user_id'] !== $user['id']) {
            Response::error('SESSION_NOT_FOUND', 'Session not found.', 404);
        }

        $result = $this->callService->advanceEscalation($sessionId, $user['id'], $user['name']);
        Response::success($result);
    }

    public function callStatus(array $user, string $sessionId): void
    {
        $attempts = $this->attemptRepo->getAttemptsForSession($sessionId);
        $hasAnswered = $this->attemptRepo->hasAnyCallAnswered($sessionId);
        $activeCall = $this->attemptRepo->getActiveCallAttempt($sessionId);

        Response::success([
            'session_id' => $sessionId,
            'call_attempts' => $attempts,
            'is_answered' => $hasAnswered,
            'active_call' => $activeCall
        ]);
    }

    public function callResult(array $user, string $sessionId, array $body): void
    {
        $attemptId = (int)($body['attempt_id'] ?? 0);
        $status = (string)($body['status'] ?? 'answered');
        $reason = isset($body['failure_reason']) ? (string)$body['failure_reason'] : null;

        try {
            $res = $this->callService->updateCallResult($attemptId, $status, $reason);
            Response::success($res);
        } catch (Throwable $e) {
            Response::error('CALL_RESULT_FAILED', $e->getMessage(), 400);
        }
    }

    /**
     * Webhook callback handler for telephony providers (e.g. Twilio status callbacks).
     * Public endpoint verified via Call SID or session binding.
     */
    public function handleCallCallback(string $sessionId, array $payload): void
    {
        $session = $this->sessionRepo->getById($sessionId);
        if (!$session) {
            Response::error('SESSION_NOT_FOUND', 'Emergency session not found.', 404);
            return;
        }

        $callSid = $payload['CallSid'] ?? ($payload['call_sid'] ?? null);
        $callStatus = strtolower((string)($payload['CallStatus'] ?? ($payload['status'] ?? 'in-progress')));

        Logger::audit('TELEPHONY_CALLBACK_RECEIVED', $session['user_id'], [
            'session_id' => $sessionId,
            'call_sid' => $callSid,
            'status' => $callStatus
        ]);

        // Map Twilio statuses to internal state machine
        $mappedStatus = match ($callStatus) {
            'completed', 'in-progress' => 'answered',
            'busy', 'rejected' => 'rejected',
            'no-answer' => 'no_answer',
            'failed', 'canceled' => 'failed',
            default => 'dialing'
        };

        // Find matching attempt by provider_call_id
        if ($callSid) {
            $stmt = Database::getConnection()->prepare("
                SELECT id FROM call_attempts 
                WHERE emergency_session_id = :sid AND provider_call_id = :pcid
                LIMIT 1
            ");
            $stmt->execute([':sid' => $sessionId, ':pcid' => $callSid]);
            $attemptId = (int)$stmt->fetchColumn();

            if ($attemptId > 0 && in_array($mappedStatus, ['answered', 'rejected', 'no_answer', 'failed'], true)) {
                $this->callService->updateCallResult($attemptId, $mappedStatus, "Twilio callback: $callStatus");
            }
        }

        Response::success(['status' => 'received', 'mapped_status' => $mappedStatus], 'Callback processed successfully.');
    }
}

