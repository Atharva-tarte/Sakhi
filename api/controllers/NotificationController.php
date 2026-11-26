<?php
/**
 * Notification Controller
 * AI-Based Women Safety & Security Alert System
 */

declare(strict_types=1);

require_once __DIR__ . '/../repositories/NotificationRepository.php';
require_once __DIR__ . '/../repositories/DeviceTokenRepository.php';
require_once __DIR__ . '/../utils/Response.php';

class NotificationController
{
    private NotificationRepository $notifRepo;
    private DeviceTokenRepository $deviceRepo;

    public function __construct(
        ?NotificationRepository $notifRepo = null,
        ?DeviceTokenRepository $deviceRepo = null
    ) {
        $this->notifRepo = $notifRepo ?? new NotificationRepository();
        $this->deviceRepo = $deviceRepo ?? new DeviceTokenRepository();
    }

    /**
     * GET /api/notifications
     */
    public function list(array $user, array $queryParams): void
    {
        $limit = isset($queryParams['limit']) ? (int)$queryParams['limit'] : 20;
        $notifications = $this->notifRepo->getNotifications($user['id'], $limit);
        Response::success($notifications);
    }

    /**
     * POST /api/notifications/{id}/read
     */
    public function markRead(array $user, string $id): void
    {
        $ok = $this->notifRepo->markAsRead($id, $user['id']);
        if ($ok) {
            Response::success(['read' => true], 'Notification marked as read');
        } else {
            Response::notFound('Notification not found or access denied');
        }
    }

    /**
     * POST /api/device/register
     */
    public function registerDevice(array $user, array $body): void
    {
        $token = trim((string)($body['token'] ?? ''));
        if (empty($token)) {
            Response::error('MISSING_TOKEN', 'Device token is required.', 422);
        }

        $platform = (string)($body['platform'] ?? 'android');
        $endpoint = isset($body['endpoint']) ? (string)$body['endpoint'] : null;
        $authKey = isset($body['auth_key']) ? (string)$body['auth_key'] : null;
        $p256dhKey = isset($body['p256dh_key']) ? (string)$body['p256dh_key'] : null;

        $res = $this->deviceRepo->registerToken(
            $user['id'],
            $token,
            $platform,
            $endpoint,
            $authKey,
            $p256dhKey
        );

        Response::success($res, 'Device token registered successfully.');
    }

    /**
     * POST /api/device/unregister
     */
    public function unregisterDevice(array $user, array $body): void
    {
        $token = trim((string)($body['token'] ?? ''));
        if (empty($token)) {
            Response::error('MISSING_TOKEN', 'Device token is required.', 422);
        }

        $this->deviceRepo->unregisterToken($token);
        Response::success(['unregistered' => true], 'Device token unregistered.');
    }
}
