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
require_once __DIR__ . '/../repositories/AlertDeliveryRepository.php';
require_once __DIR__ . '/../repositories/EmergencyContactRepository.php';
require_once __DIR__ . '/../utils/Response.php';
require_once __DIR__ . '/../utils/Validator.php';

class EmergencyController
{
    private EmergencyService $emergencyService;
    private EmergencyCallService $callService;
    private EmergencySessionRepository $sessionRepo;
    private LocationRepository $locationRepo;
    private CallAttemptRepository $attemptRepo;
    private AlertDeliveryRepository $alertRepo;
    private EmergencyContactRepository $contactRepo;

    public function __construct()
    {
        $this->emergencyService = new EmergencyService();
        $this->callService = new EmergencyCallService();
        $this->sessionRepo = new EmergencySessionRepository();
        $this->locationRepo = new LocationRepository();
        $this->attemptRepo = new CallAttemptRepository();
        $this->alertRepo = new AlertDeliveryRepository();
        $this->contactRepo = new EmergencyContactRepository();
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
        $deliveries = $this->alertRepo->getDeliveriesForSession($session['id']);

        Response::success([
            'session' => $session,
            'latest_location' => $latestLoc,
            'call_attempts' => $calls,
            'deliveries' => $deliveries
        ]);
    }

    public function recordDeviceDeliveryReport(array $user, string $sessionId, array $body): void
    {
        $session = $this->sessionRepo->getById($sessionId);
        if (!$session) {
            Response::error('SESSION_NOT_FOUND', 'Emergency session not found.', 404);
            return;
        }

        if ($session['user_id'] !== $user['id']) {
            Response::error('UNAUTHORIZED_SESSION', 'Session ownership check failed.', 403);
            return;
        }

        $deliveries = $body['deliveries'] ?? [];
        $calls = $body['calls'] ?? [];
        $updatedDeliveries = 0;
        $recordedCalls = 0;

        foreach ($deliveries as $del) {
            $contactId = (string)($del['contact_id'] ?? '');
            if (!$contactId && !empty($del['phone_number'])) {
                $c = $this->contactRepo->findByPhone($user['id'], (string)$del['phone_number']);
                if ($c) $contactId = $c['id'];
            }
            if (!$contactId) continue;

            $channel = (string)($del['channel'] ?? 'sms');
            $status = (string)($del['status'] ?? 'sent');
            $bodyText = isset($del['message']) ? (string)$del['message'] : null;
            $msgId = isset($del['provider_message_id']) ? (string)$del['provider_message_id'] : null;
            $provider = (string)($del['provider'] ?? 'native_device_sim');
            $errCode = isset($del['error_code']) ? (string)$del['error_code'] : null;
            $failReason = isset($del['failure_reason']) ? (string)$del['failure_reason'] : null;

            $ok = $this->alertRepo->upsertDeviceDelivery(
                $sessionId,
                $contactId,
                $channel,
                $status,
                $bodyText,
                $msgId,
                $provider,
                $errCode,
                $failReason
            );
            if ($ok) $updatedDeliveries++;
        }

        foreach ($calls as $call) {
            $contactId = (string)($call['contact_id'] ?? '');
            if (!$contactId && !empty($call['phone_number'])) {
                $c = $this->contactRepo->findByPhone($user['id'], (string)$call['phone_number']);
                if ($c) $contactId = $c['id'];
            }
            if (!$contactId) continue;

            $status = (string)($call['status'] ?? 'dialing');
            $providerCallId = isset($call['provider_call_id']) ? (string)$call['provider_call_id'] : ('dev_call_' . bin2hex(random_bytes(6)));

            if (!$this->attemptRepo->hasContactBeenCalled($sessionId, $contactId)) {
                $existingAttempts = $this->attemptRepo->getAttemptsForSession($sessionId);
                $attemptNum = count($existingAttempts) + 1;
                $this->attemptRepo->recordAttempt($sessionId, $contactId, $attemptNum, $status, $providerCallId);
                $recordedCalls++;
            }
        }

        Response::success([
            'session_id' => $sessionId,
            'updated_deliveries_count' => $updatedDeliveries,
            'recorded_calls_count' => $recordedCalls
        ], 'Device delivery and call records synchronized.');
    }

    public function getDeliveries(array $user, string $sessionId): void
    {
        $session = $this->sessionRepo->getById($sessionId);
        if (!$session) {
            Response::error('SESSION_NOT_FOUND', 'Emergency session not found.', 404);
        }

        if ($session['user_id'] !== $user['id']) {
            Response::error('UNAUTHORIZED_SESSION', 'Session ownership check failed.', 403);
        }

        $deliveries = $this->alertRepo->getDeliveriesForSession($sessionId);
        $calls = $this->attemptRepo->getAttemptsForSession($sessionId);
        $contacts = $this->contactRepo->getByUserId($user['id']);

        // Compute summary statistics per channel
        $summary = [
            'calls' => [
                'total_contacts_enabled' => count(array_filter($contacts, fn($c) => !empty($c['call_enabled']))),
                'attempts_count' => count($calls),
                'has_answered' => false,
                'status' => 'pending',
                'active_call' => null
            ],
            'sms' => [
                'total_contacts_enabled' => count(array_filter($contacts, fn($c) => !empty($c['sms_enabled']))),
                'sent_count' => 0,
                'delivered_count' => 0,
                'failed_count' => 0,
                'not_configured_count' => 0,
                'status' => 'pending'
            ],
            'push' => [
                'total_contacts_enabled' => count(array_filter($contacts, fn($c) => !empty($c['push_enabled']))),
                'sent_count' => 0,
                'not_configured_count' => 0,
                'status' => 'pending'
            ],
            'whatsapp' => [
                'total_contacts_enabled' => count(array_filter($contacts, fn($c) => !empty($c['whatsapp_location_enabled']))),
                'sent_count' => 0,
                'not_configured_count' => 0,
                'failed_count' => 0,
                'status' => 'pending'
            ]
        ];

        // Process call status
        foreach ($calls as $call) {
            if ($call['status'] === 'answered') {
                $summary['calls']['has_answered'] = true;
                $summary['calls']['status'] = 'answered';
            } elseif ($call['status'] === 'dialing' || $call['status'] === 'ringing') {
                $summary['calls']['active_call'] = $call;
                if ($summary['calls']['status'] !== 'answered') {
                    $summary['calls']['status'] = 'dialing';
                }
            }
        }
        if (empty($calls) && $summary['calls']['total_contacts_enabled'] === 0) {
            $summary['calls']['status'] = 'not_configured';
        } elseif (empty($calls)) {
            $summary['calls']['status'] = 'pending';
        } elseif (!$summary['calls']['has_answered'] && empty($summary['calls']['active_call'])) {
            $lastCall = end($calls);
            $summary['calls']['status'] = ($lastCall['status'] === 'not_configured') ? 'not_configured' : $lastCall['status'];
        }

        // Process deliveries
        foreach ($deliveries as $del) {
            $ch = $del['channel'];
            $st = $del['status'];
            if ($ch === 'sms') {
                if ($st === 'delivered') $summary['sms']['delivered_count']++;
                elseif ($st === 'sent') $summary['sms']['sent_count']++;
                elseif ($st === 'not_configured') $summary['sms']['not_configured_count']++;
                else $summary['sms']['failed_count']++;
            } elseif ($ch === 'push') {
                if ($st === 'sent' || $st === 'delivered') $summary['push']['sent_count']++;
                elseif ($st === 'not_configured') $summary['push']['not_configured_count']++;
            } elseif ($ch === 'whatsapp') {
                if ($st === 'sent' || $st === 'delivered') $summary['whatsapp']['sent_count']++;
                elseif ($st === 'not_configured') $summary['whatsapp']['not_configured_count']++;
                else $summary['whatsapp']['failed_count']++;
            }
        }

        // Determine channel aggregate statuses
        if ($summary['sms']['total_contacts_enabled'] === 0) {
            $summary['sms']['status'] = 'disabled';
        } elseif ($summary['sms']['not_configured_count'] === $summary['sms']['total_contacts_enabled']) {
            $summary['sms']['status'] = 'not_configured';
        } elseif ($summary['sms']['delivered_count'] > 0 || $summary['sms']['sent_count'] > 0) {
            $summary['sms']['status'] = ($summary['sms']['delivered_count'] === $summary['sms']['total_contacts_enabled']) ? 'delivered' : 'sent';
        } elseif ($summary['sms']['failed_count'] > 0) {
            $summary['sms']['status'] = 'failed';
        }

        if ($summary['push']['total_contacts_enabled'] === 0) {
            $summary['push']['status'] = 'disabled';
        } elseif ($summary['push']['not_configured_count'] === $summary['push']['total_contacts_enabled']) {
            $summary['push']['status'] = 'not_configured';
        } elseif ($summary['push']['sent_count'] > 0) {
            $summary['push']['status'] = 'sent';
        }

        Response::success([
            'session_id' => $sessionId,
            'summary' => $summary,
            'deliveries' => $deliveries,
            'call_attempts' => $calls,
            'contacts' => array_map(function($c) {
                return [
                    'id' => $c['id'],
                    'name' => $c['name'],
                    'phone_number' => $c['phone_number'],
                    'priority' => (int)$c['priority'],
                    'call_enabled' => (bool)$c['call_enabled'],
                    'sms_enabled' => (bool)$c['sms_enabled'],
                    'push_enabled' => (bool)$c['push_enabled'],
                    'whatsapp_location_enabled' => (bool)$c['whatsapp_location_enabled']
                ];
            }, $contacts)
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
        $deliveries = $this->alertRepo->getDeliveriesForSession($sessionId);

        Response::success([
            'session' => $session,
            'latest_location' => $latestLoc,
            'call_attempts' => $calls,
            'deliveries' => $deliveries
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

