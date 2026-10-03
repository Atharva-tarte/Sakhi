<?php
/**
 * Notification Service
 * AI-Based Women Safety & Security Alert System
 * 
 * Orchestrates multi-channel alert delivery (WhatsApp, SMS, Push)
 * to emergency contacts during Location Sharing and SOS activation.
 */

declare(strict_types=1);

require_once __DIR__ . '/WhatsAppService.php';
require_once __DIR__ . '/SmsService.php';
require_once __DIR__ . '/../repositories/NotificationRepository.php';
require_once __DIR__ . '/../repositories/EmergencyContactRepository.php';
require_once __DIR__ . '/../repositories/LocationShareRepository.php';
require_once __DIR__ . '/../config/environment.php';

class NotificationService
{
    private WhatsAppService $whatsAppService;
    private SmsService $smsService;
    private NotificationRepository $notifRepo;
    private EmergencyContactRepository $contactRepo;
    private LocationShareRepository $tokenRepo;

    public function __construct(
        ?WhatsAppService $whatsAppService = null,
        ?SmsService $smsService = null,
        ?NotificationRepository $notifRepo = null,
        ?EmergencyContactRepository $contactRepo = null,
        ?LocationShareRepository $tokenRepo = null
    ) {
        $this->whatsAppService = $whatsAppService ?? new WhatsAppService();
        $this->smsService = $smsService ?? new SmsService();
        $this->notifRepo = $notifRepo ?? new NotificationRepository();
        $this->contactRepo = $contactRepo ?? new EmergencyContactRepository();
        $this->tokenRepo = $tokenRepo ?? new LocationShareRepository();
    }

    /**
     * Dispatches location sharing alerts to selected contacts via WhatsApp.
     * Generates a 256-bit cryptographic token per contact.
     * 
     * @param string $sessionId Location share session ID
     * @param string $userId User ID initiating sharing
     * @param string $userName User's display name
     * @param array $selectedContacts Array of contact IDs or names
     * @param string $appUrl Base application URL
     * @return array [ 'tokens' => array, 'delivery_results' => array ]
     */
    public function dispatchLocationSharingAlerts(
        string $sessionId,
        string $userId,
        string $userName,
        array $selectedContacts,
        string $appUrl
    ): array {
        // Load all active contacts for user
        $userContacts = $this->contactRepo->getByUserId($userId);

        $tokens = [];
        $deliveryResults = [];

        foreach ($selectedContacts as $selection) {
            // Find corresponding database contact by ID or name
            $matchedContact = null;
            foreach ($userContacts as $c) {
                if ($c['id'] === $selection || strcasecmp($c['name'], (string)$selection) === 0) {
                    $matchedContact = $c;
                    break;
                }
            }

            // Fallback object if not saved in database (e.g. from local UI mock)
            if (!$matchedContact) {
                $contactName = is_array($selection) ? ($selection['name'] ?? 'Contact') : (string)$selection;
                $contactPhone = is_array($selection) ? ($selection['phone'] ?? '+919822012345') : '+919822012345';
                $matchedContact = [
                    'id' => 'contact_' . substr(md5($contactName), 0, 8),
                    'name' => $contactName,
                    'phone_number' => $contactPhone,
                    'whatsapp_location_enabled' => true,
                    'sms_enabled' => false
                ];
            }

            // Generate cryptographically secure token
            $token = bin2hex(random_bytes(32));
            $this->tokenRepo->createToken(
                $token,
                $sessionId,
                $matchedContact['name'],
                $matchedContact['id'],
                'WHATSAPP',
                12 // Valid for 12 hours
            );

            $liveUrl = "$appUrl/live.html?token=$token";

            $tokens[] = [
                'contact_id' => $matchedContact['id'],
                'contact_name' => $matchedContact['name'],
                'token' => $token,
                'live_url' => $liveUrl
            ];

            // Deliver via WhatsApp Cloud API if enabled for this contact
            $whatsappEligible = !empty($matchedContact['whatsapp_location_enabled']);
            if ($whatsappEligible) {
                $sendResult = $this->whatsAppService->sendLiveLocationLink(
                    $sessionId,
                    $matchedContact,
                    $userName,
                    $liveUrl,
                    'LOCATION_SHARE'
                );
                $deliveryResults[] = $sendResult;
            } else {
                $deliveryResults[] = [
                    'success' => false,
                    'channel' => 'whatsapp',
                    'contact_id' => $matchedContact['id'],
                    'contact_name' => $matchedContact['name'],
                    'phone' => $matchedContact['phone_number'],
                    'status' => 'SKIPPED',
                    'error' => 'CHANNEL_DISABLED_BY_CONTACT_PREFERENCE',
                    'live_url' => $liveUrl
                ];
            }
        }

        return [
            'tokens' => $tokens,
            'delivery_results' => $deliveryResults
        ];
    }
}
