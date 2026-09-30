<?php
/**
 * User Profile Controller
 * AI-Based Women Safety & Security Alert System
 */

declare(strict_types=1);

require_once __DIR__ . '/../repositories/UserRepository.php';
require_once __DIR__ . '/../utils/Response.php';
require_once __DIR__ . '/../utils/Validator.php';
require_once __DIR__ . '/../utils/Sanitizer.php';
require_once __DIR__ . '/../utils/Logger.php';

class UserController
{
    private UserRepository $userRepo;

    public function __construct()
    {
        $this->userRepo = new UserRepository();
    }

    public function getProfile(array $user): void
    {
        $profile = $this->userRepo->findById($user['id']);
        if (!$profile) {
            Response::error('USER_NOT_FOUND', 'User not found.', 404);
        }
        Response::success(['profile' => $profile]);
    }

    public function updateProfile(array $user, array $body): void
    {
        $updateData = [];
        if (isset($body['name'])) {
            $updateData['name'] = Sanitizer::cleanString((string)$body['name']);
        }
        if (isset($body['phone'])) {
            $phone = Sanitizer::cleanPhone((string)$body['phone']);
            if (!Validator::validatePhone($phone)) {
                Response::error('INVALID_PHONE', 'Invalid phone number format.', 422);
            }
            $updateData['phone'] = $phone;
        }
        if (isset($body['avatar'])) {
            $updateData['avatar'] = Sanitizer::cleanString((string)$body['avatar']);
        }

        $this->userRepo->updateProfile($user['id'], $updateData);
        $updated = $this->userRepo->findById($user['id']);

        Logger::audit('PROFILE_UPDATED', $user['id'], $updateData);
        Response::success(['profile' => $updated], 'Profile updated successfully.');
    }

    public function changePassword(array $user, array $body): void
    {
        $missing = Validator::validateRequired($body, ['current_password', 'new_password']);
        if ($missing) {
            Response::error('MISSING_FIELD', "Required field missing: $missing", 422);
        }

        if (strlen((string)$body['new_password']) < 6) {
            Response::error('WEAK_PASSWORD', 'New password must be at least 6 characters long.', 422);
        }

        $fullUser = (new UserRepository())->findByEmail($user['email']);
        if (!$fullUser || !password_verify((string)$body['current_password'], $fullUser['password_hash'])) {
            Response::error('INVALID_CURRENT_PASSWORD', 'Current password is incorrect.', 403);
        }

        $newHash = password_hash((string)$body['new_password'], PASSWORD_DEFAULT);
        $this->userRepo->updatePassword($user['id'], $newHash);

        Logger::audit('PASSWORD_CHANGED', $user['id']);
        Response::success(null, 'Password changed successfully.');
    }
}
