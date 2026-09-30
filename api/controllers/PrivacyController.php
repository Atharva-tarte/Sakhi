<?php
/**
 * Privacy Controller
 * AI-Based Women Safety & Security Alert System
 */

declare(strict_types=1);

require_once __DIR__ . '/../repositories/PrivacyRepository.php';
require_once __DIR__ . '/../repositories/UserRepository.php';
require_once __DIR__ . '/../repositories/LocationRepository.php';
require_once __DIR__ . '/../utils/Response.php';
require_once __DIR__ . '/../utils/Logger.php';

class PrivacyController
{
    private PrivacyRepository $privacyRepo;
    private UserRepository $userRepo;
    private LocationRepository $locationRepo;

    public function __construct(
        ?PrivacyRepository $privacyRepo = null,
        ?UserRepository $userRepo = null,
        ?LocationRepository $locationRepo = null
    ) {
        $this->privacyRepo = $privacyRepo ?? new PrivacyRepository();
        $this->userRepo = $userRepo ?? new UserRepository();
        $this->locationRepo = $locationRepo ?? new LocationRepository();
    }

    /**
     * GET /api/privacy
     */
    public function getSettings(array $user): void
    {
        $settings = $this->privacyRepo->getSettings($user['id']);
        Response::success($settings);
    }

    /**
     * PUT /api/privacy
     */
    public function updateSettings(array $user, array $body): void
    {
        $data = [];
        if (isset($body['location_privacy'])) {
            $data['location_privacy'] = (bool)$body['location_privacy'];
        }
        if (isset($body['location_history'])) {
            $data['location_history'] = (bool)$body['location_history'];
        }
        if (isset($body['data_retention_days'])) {
            $days = (int)$body['data_retention_days'];
            if ($days < 1 || $days > 365) {
                Response::badRequest('Data retention days must be between 1 and 365');
                return;
            }
            $data['data_retention_days'] = $days;
        }
        if (isset($body['analytics_enabled'])) {
            $data['analytics_enabled'] = (bool)$body['analytics_enabled'];
        }

        $ok = $this->privacyRepo->updateSettings($user['id'], $data);
        if ($ok) {
            Logger::log('privacy_updated', ['user_id' => $user['id']]);
            $updated = $this->privacyRepo->getSettings($user['id']);
            Response::success($updated, 'Privacy settings updated successfully');
        } else {
            Response::serverError('Failed to update privacy settings');
        }
    }

    /**
     * POST /api/privacy/delete-all
     * Complete cascade wipe of all user data
     */
    public function deleteAllData(array $user, array $body): void
    {
        $confirmation = $body['confirm'] ?? false;
        if (!$confirmation) {
            Response::badRequest('Explicit confirmation required to delete all user data');
            return;
        }

        $userId = $user['id'];
        $deleted = $this->userRepo->deleteAllUserData($userId);

        if ($deleted) {
            Logger::log('user_all_data_deleted', ['user_id' => $userId]);
            Response::success([
                'deleted' => true,
                'user_id' => $userId,
                'message' => 'All account data, emergency history, contacts, and location logs have been permanently deleted.'
            ], 'All data permanently deleted');
        } else {
            Response::serverError('Failed to delete user data');
        }
    }

    /**
     * POST /api/privacy/prune-locations
     * Run data retention pruning based on configured retention days
     */
    public function pruneExpiredLocations(array $user): void
    {
        $settings = $this->privacyRepo->getSettings($user['id']);
        $retentionDays = $settings['data_retention_days'] ?? 30;
        $pruned = $this->locationRepo->deleteExpiredLocationData($retentionDays);

        Response::success([
            'pruned_count' => $pruned,
            'retention_days' => $retentionDays
        ], "Pruned location records older than {$retentionDays} days");
    }
}
