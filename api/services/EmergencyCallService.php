<?php
/**
 * Emergency Call Escalation Service (State Machine)
 * AI-Based Women Safety & Security Alert System
 * 
 * CRITICAL SAFETY RULES:
 * 1. ONLY ONE CONTACT MAY BE CALLED AT A TIME.
 * 2. Calls strictly follow priority order (1, 2, 3...).
 * 3. Never call all contacts simultaneously.
 * 4. Each contact receives a MAXIMUM OF ONE call attempt per emergency session.
 * 5. As soon as a contact answers, STOP call escalation immediately.
 * 6. Every attempt and result is recorded.
 */

declare(strict_types=1);

require_once __DIR__ . '/../repositories/EmergencyContactRepository.php';
require_once __DIR__ . '/../repositories/CallAttemptRepository.php';
require_once __DIR__ . '/../repositories/EmergencySessionRepository.php';
require_once __DIR__ . '/TelephonyProviderInterface.php';
require_once __DIR__ . '/MockTelephonyProvider.php';
require_once __DIR__ . '/TwilioTelephonyProvider.php';
require_once __DIR__ . '/../config/environment.php';

class EmergencyCallService
{
    private EmergencyContactRepository $contactRepo;
    private CallAttemptRepository $attemptRepo;
    private EmergencySessionRepository $sessionRepo;
    private TelephonyProviderInterface $telephony;

    public function __construct(
        ?EmergencyContactRepository $contactRepo = null,
        ?CallAttemptRepository $attemptRepo = null,
        ?EmergencySessionRepository $sessionRepo = null,
        ?TelephonyProviderInterface $telephony = null
    ) {
        $this->contactRepo = $contactRepo ?? new EmergencyContactRepository();
        $this->attemptRepo = $attemptRepo ?? new CallAttemptRepository();
        $this->sessionRepo = $sessionRepo ?? new EmergencySessionRepository();
        if ($telephony !== null) {
            $this->telephony = $telephony;
        } else {
            Environment::load();
            $provider = Environment::get('TELEPHONY_PROVIDER', 'twilio');
            $sid = (string)Environment::get('TWILIO_ACCOUNT_SID', '');
            $isTesting = (Environment::get('APP_ENV') === 'testing');
            
            if ($provider === 'twilio' || !empty($sid)) {
                $this->telephony = new TwilioTelephonyProvider();
            } elseif ($isTesting) {
                $this->telephony = new MockTelephonyProvider();
            } else {
                // Production/Development with no credentials: use TwilioTelephonyProvider which reports not_configured
                $this->telephony = new TwilioTelephonyProvider();
            }
        }
    }

    /**
     * Executes the next logical step in the call escalation state machine.
     * @return array [ 'action' => 'dialed'|'stopped_answered'|'stopped_in_progress'|'exhausted'|'no_call_contacts', 'details' => ... ]
     */
    public function advanceEscalation(string $sessionId, string $userId, string $callerName = 'Emergency Alert User'): array
    {
        // 1. Session must be active
        $session = $this->sessionRepo->getById($sessionId);
        if (!$session || $session['status'] !== 'ACTIVE') {
            return [
                'action' => 'stopped_session_ended',
                'message' => 'Emergency session is not active.'
            ];
        }

        // 2. If any contact has ALREADY answered, STOP immediately!
        if ($this->attemptRepo->hasAnyCallAnswered($sessionId)) {
            return [
                'action' => 'stopped_answered',
                'message' => 'A contact has already answered. Call escalation is stopped.'
            ];
        }

        // 3. If a call is currently IN PROGRESS (dialing or ringing), do NOT call another simultaneously!
        $activeCall = $this->attemptRepo->getActiveCallAttempt($sessionId);
        if ($activeCall) {
            return [
                'action' => 'stopped_in_progress',
                'message' => 'A call is already actively in progress for contact ' . $activeCall['contact_id'],
                'current_call' => $activeCall
            ];
        }

        // 4. Fetch all contacts enabled for CALL, ordered strictly by priority (1, 2, 3...)
        $contacts = $this->contactRepo->getByUserId($userId);
        $callContacts = array_values(array_filter($contacts, fn($c) => !empty($c['call_enabled'])));

        if (empty($callContacts)) {
            return [
                'action' => 'no_call_contacts',
                'message' => 'No emergency contacts have voice calling enabled.'
            ];
        }

        // 5. Find the highest priority contact that has NOT YET BEEN CALLED in this session
        $nextContact = null;
        foreach ($callContacts as $candidate) {
            if (!$this->attemptRepo->hasContactBeenCalled($sessionId, $candidate['id'])) {
                $nextContact = $candidate;
                break;
            }
        }

        if (!$nextContact) {
            return [
                'action' => 'exhausted',
                'message' => 'All call-enabled emergency contacts have been called (maximum 1 attempt per contact reached). Escalation complete.'
            ];
        }

        // 6. Initiate call to this single contact
        $previousAttempts = $this->attemptRepo->getAttemptsForSession($sessionId);
        $attemptNum = count($previousAttempts) + 1;

        $telephonyResult = $this->telephony->initiateCall(
            $nextContact['phone_number'],
            $callerName,
            Environment::get('APP_URL') . "/api/emergencies/$sessionId/calls/callback"
        );

        $initialStatus = !empty($telephonyResult['success']) ? 'dialing' : ($telephonyResult['initial_status'] ?? 'failed');
        $failReason = !empty($telephonyResult['failure_reason']) ? $telephonyResult['failure_reason'] : null;

        $attemptId = $this->attemptRepo->recordAttempt(
            $sessionId,
            $nextContact['id'],
            $attemptNum,
            $initialStatus,
            $telephonyResult['provider_call_id'] ?? null
        );

        if (!$telephonyResult['success'] && $failReason) {
            $this->attemptRepo->updateAttemptStatus($attemptId, $initialStatus, $failReason);
        }

        return [
            'action' => !empty($telephonyResult['success']) ? 'dialed' : 'call_failed',
            'attempt_id' => $attemptId,
            'attempt_number' => $attemptNum,
            'contact' => [
                'id' => $nextContact['id'],
                'name' => $nextContact['name'],
                'phone' => $nextContact['phone_number'],
                'priority' => $nextContact['priority']
            ],
            'status' => $initialStatus,
            'failure_reason' => $failReason,
            'error_code' => $telephonyResult['error_code'] ?? null,
            'provider' => $telephonyResult['provider'] ?? 'telephony',
            'message' => !empty($telephonyResult['success']) 
                ? "Dialing priority #{$nextContact['priority']} contact: {$nextContact['name']}"
                : "Voice call could not be placed to {$nextContact['name']}: " . ($failReason ?: 'Provider failed')
        ];
    }

    /**
     * Updates call attempt result (e.g. from provider webhook or simulation).
     * If status is answered -> stops escalation.
     * If status is no_answer/rejected/failed -> marks attempt and prepares for next contact.
     */
    public function updateCallResult(int $attemptId, string $status, ?string $failureReason = null): array
    {
        $validStatuses = ['answered', 'rejected', 'no_answer', 'unreachable', 'failed', 'completed'];
        if (!in_array($status, $validStatuses, true)) {
            throw new InvalidArgumentException("Invalid call status: $status");
        }

        $this->attemptRepo->updateAttemptStatus($attemptId, $status, $failureReason);

        return [
            'success' => true,
            'attempt_id' => $attemptId,
            'status' => $status,
            'escalation_stopped' => ($status === 'answered')
        ];
    }
}
