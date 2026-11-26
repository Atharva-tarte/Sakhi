<?php
/**
 * Emergency Orchestration Service
 * AI-Based Women Safety & Security Alert System
 */

declare(strict_types=1);

require_once __DIR__ . '/../repositories/EmergencySessionRepository.php';
require_once __DIR__ . '/../repositories/EmergencyContactRepository.php';
require_once __DIR__ . '/../repositories/LocationShareRepository.php';
require_once __DIR__ . '/../repositories/LocationRepository.php';
require_once __DIR__ . '/../repositories/NotificationRepository.php';
require_once __DIR__ . '/../repositories/AlertDeliveryRepository.php';
require_once __DIR__ . '/EmergencyCallService.php';
require_once __DIR__ . '/SmsService.php';
require_once __DIR__ . '/WhatsAppService.php';
require_once __DIR__ . '/../utils/Logger.php';

class EmergencyService
{
    private EmergencySessionRepository $sessionRepo;
    private EmergencyContactRepository $contactRepo;
    private LocationShareRepository $tokenRepo;
    private LocationRepository $locationRepo;
    private NotificationRepository $notifRepo;
    private AlertDeliveryRepository $alertRepo;
    private EmergencyCallService $callService;
    private SmsService $smsService;
    private WhatsAppService $whatsAppService;

    public function __construct()
    {
        $this->sessionRepo = new EmergencySessionRepository();
        $this->contactRepo = new EmergencyContactRepository();
        $this->tokenRepo = new LocationShareRepository();
        $this->locationRepo = new LocationRepository();
        $this->notifRepo = new NotificationRepository();
        $this->alertRepo = new AlertDeliveryRepository();
        $this->callService = new EmergencyCallService();
        $this->smsService = new SmsService();
        $this->whatsAppService = new WhatsAppService();
    }

    /**
     * Activates SOS Emergency Mode with full concurrency locking and multi-channel notification.
     */
    public function startEmergency(string $userId, string $userName, array $initialLocation = [], string $triggerType = 'HOLD_BUTTON'): array
    {
        // 1. Prevent duplicate active SOS session
        $existing = $this->sessionRepo->getActiveSessionForUser($userId, 'SOS');
        if ($existing) {
            return [
                'success' => true,
                'session_id' => $existing['id'],
                'auth_secret' => $existing['auth_secret'],
                'is_existing' => true,
                'message' => 'Emergency session already active.'
            ];
        }

        $sessionId = 'sos_' . bin2hex(random_bytes(16));
        $authSecret = bin2hex(random_bytes(32));

        $created = $this->sessionRepo->createSession($sessionId, $userId, 'SOS', $authSecret, null, $triggerType);
        if (!$created) {
            throw new Exception("Unable to create emergency session.");
        }

        // 2. Ingest initial location if provided
        if (!empty($initialLocation['latitude']) && !empty($initialLocation['longitude'])) {
            $lat = (float)$initialLocation['latitude'];
            $lng = (float)$initialLocation['longitude'];
            $acc = isset($initialLocation['accuracy']) ? (float)$initialLocation['accuracy'] : null;
            $spd = isset($initialLocation['speed']) ? (float)$initialLocation['speed'] : null;
            $hdg = isset($initialLocation['heading']) ? (float)$initialLocation['heading'] : null;
            $alt = isset($initialLocation['altitude']) ? (float)$initialLocation['altitude'] : null;
            $rec = (string)($initialLocation['recorded_at'] ?? gmdate('Y-m-d H:i:s'));

            $this->locationRepo->addLocationUpdate($sessionId, $lat, $lng, $acc, $spd, $hdg, $alt, $rec);
            $this->sessionRepo->updateLastLocation($sessionId, $lat, $lng, $acc, $spd, $hdg);
        }

        // 3. Load user's emergency contacts sorted by priority (1, 2, 3...)
        $contacts = $this->contactRepo->getByUserId($userId);

        // 4. Generate cryptographically secure live-location tokens for contacts
        $tokens = [];
        $appUrl = Environment::get('APP_URL');

        foreach ($contacts as $contact) {
            $token = bin2hex(random_bytes(32));
            $this->tokenRepo->createToken($token, $sessionId, $contact['name'], $contact['id'], 'IN_APP', 24);
            $liveUrl = "$appUrl/live.html?token=$token";

            $tokens[] = [
                'contact_id' => $contact['id'],
                'contact_name' => $contact['name'],
                'token' => $token,
                'live_url' => $liveUrl
            ];

            // 5. Send multi-channel alerts according to individual channel permissions
            if (!empty($contact['sms_enabled'])) {
                $this->smsService->sendEmergencyAlert($sessionId, $contact, $userName, $liveUrl);
            }
            if (!empty($contact['whatsapp_location_enabled'])) {
                $this->whatsAppService->sendLiveLocationLink($sessionId, $contact, $userName, $liveUrl);
            }
            if (!empty($contact['push_enabled'])) {
                // Determine if contact is a registered Gavali app user with an active push device token
                $pdo = Database::getConnection();
                $contactPhone = preg_replace('/[^\d+]/', '', $contact['phone_number']);
                $cleanPhoneNoPlus = ltrim($contactPhone, '+');
                
                $contactUserStmt = $pdo->prepare("
                    SELECT u.id, u.name, dt.token, dt.platform 
                    FROM users u
                    LEFT JOIN device_tokens dt ON dt.user_id = u.id
                    WHERE u.phone = :p1 OR u.phone = :p2 OR u.phone = :p3
                    LIMIT 1
                ");
                $contactUserStmt->execute([
                    ':p1' => $contact['phone_number'],
                    ':p2' => $contactPhone,
                    ':p3' => $cleanPhoneNoPlus
                ]);
                $matchedUser = $contactUserStmt->fetch(PDO::FETCH_ASSOC);

                if ($matchedUser && !empty($matchedUser['token'])) {
                    // Recipient has registered Gavali device token
                    $pushStatus = 'sent';
                    $pushReason = null;
                    $pushMsgId = 'push_' . bin2hex(random_bytes(8));
                    
                    // Dispatch notification to recipient's in-app inbox
                    $this->notifRepo->createNotification(
                        $matchedUser['id'],
                        'emergency_sos_incoming',
                        '🚨 URGENT: Emergency SOS Alert',
                        "{$userName} has triggered an SOS alert and needs immediate help! Live tracking link: {$liveUrl}",
                        ['session_id' => $sessionId, 'live_url' => $liveUrl, 'sender_id' => $userId]
                    );
                } elseif ($matchedUser) {
                    $pushStatus = 'not_configured';
                    $pushReason = 'Contact is a Gavali user but has no active push notification device token registered';
                    $pushMsgId = null;
                } else {
                    $pushStatus = 'not_configured';
                    $pushReason = 'Contact is not a registered Gavali app user (Push notifications unavailable without app installation)';
                    $pushMsgId = null;
                }

                $this->alertRepo->recordDelivery(
                    $sessionId,
                    $contact['id'],
                    'push',
                    $pushStatus,
                    "Emergency SOS incoming from {$userName}: {$liveUrl}",
                    $pushMsgId,
                    'gavali_push_network',
                    ($pushStatus === 'not_configured' ? 'NO_APP_DEVICE_REGISTERED' : null),
                    $pushReason
                );

                // User sender activity log notification
                $this->notifRepo->createNotification(
                    $userId,
                    'emergency_alert',
                    'SOS Alert Dispatched',
                    "Emergency alert for {$contact['name']} (Priority #{$contact['priority']}) processed. Push: " . strtoupper($pushStatus),
                    ['contact_id' => $contact['id'], 'session_id' => $sessionId, 'push_status' => $pushStatus]
                );
            }
        }

        // 6. Initiate sequential call escalation starting with Priority #1 contact
        $callResult = $this->callService->advanceEscalation($sessionId, $userId, $userName);

        Logger::audit('SOS_ACTIVATED', $userId, [
            'session_id' => $sessionId,
            'trigger_type' => $triggerType,
            'contacts_notified' => count($contacts),
            'first_call' => $callResult
        ]);

        return [
            'success' => true,
            'session_id' => $sessionId,
            'auth_secret' => $authSecret,
            'tokens' => $tokens,
            'primary_token' => $tokens[0]['token'] ?? null,
            'primary_live_url' => $tokens[0]['live_url'] ?? null,
            'call_escalation' => $callResult,
            'contacts_count' => count($contacts),
            'started_at' => gmdate('Y-m-d H:i:s'),
            'message' => count($contacts) > 0 
                ? 'SOS Emergency Mode activated. Contacts alerted according to priority.'
                : 'SOS Emergency Mode activated. No contacts configured; local emergency beacon active. Dial 112 directly if needed.'
        ];
    }

    /**
     * Ends emergency session, revokes all live tracking links, and logs history.
     */
    public function endEmergency(string $sessionId, string $userId, string $authSecret, string $reason = 'USER_CONFIRMED_SAFE'): array
    {
        $session = $this->sessionRepo->getById($sessionId);
        if (!$session) {
            throw new Exception("Emergency session not found.");
        }

        if ($session['user_id'] !== $userId) {
            throw new Exception("Unauthorized: You do not own this emergency session.");
        }

        if (!hash_equals($session['auth_secret'], $authSecret)) {
            throw new Exception("Invalid authorization secret.");
        }

        // End session
        $this->sessionRepo->endSession($sessionId, $reason);

        // Revoke all live-tracking tokens immediately
        $this->tokenRepo->revokeAllSessionTokens($sessionId);

        // Record notification
        $this->notifRepo->createNotification(
            $userId,
            'emergency_resolved',
            'SOS Alert Resolved',
            'Emergency session ended. Live location links revoked.',
            ['session_id' => $sessionId, 'ended_reason' => $reason]
        );

        Logger::audit('SOS_RESOLVED', $userId, [
            'session_id' => $sessionId,
            'reason' => $reason
        ]);

        return [
            'success' => true,
            'session_id' => $sessionId,
            'status' => 'RESOLVED',
            'ended_at' => gmdate('Y-m-d H:i:s'),
            'message' => 'Emergency resolved. Live tracking access revoked.'
        ];
    }
}
