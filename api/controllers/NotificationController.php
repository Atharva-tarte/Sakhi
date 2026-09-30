<?php
/**
 * Notification Controller
 * AI-Based Women Safety & Security Alert System
 */

declare(strict_types=1);

require_once __DIR__ . '/../repositories/NotificationRepository.php';
require_once __DIR__ . '/../utils/Response.php';

class NotificationController
{
    private NotificationRepository $notifRepo;

    public function __construct(?NotificationRepository $notifRepo = null)
    {
        $this->notifRepo = $notifRepo ?? new NotificationRepository();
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
}
