<?php
/**
 * Emergency Contact Controller
 * AI-Based Women Safety & Security Alert System
 */

declare(strict_types=1);

require_once __DIR__ . '/../repositories/EmergencyContactRepository.php';
require_once __DIR__ . '/../utils/Response.php';
require_once __DIR__ . '/../utils/Validator.php';
require_once __DIR__ . '/../utils/Sanitizer.php';
require_once __DIR__ . '/../utils/Logger.php';

class EmergencyContactController
{
    private EmergencyContactRepository $contactRepo;

    public function __construct()
    {
        $this->contactRepo = new EmergencyContactRepository();
    }

    public function list(array $user): void
    {
        $contacts = $this->contactRepo->getByUserId($user['id']);
        Response::success(['contacts' => $contacts]);
    }

    public function get(array $user, string $id): void
    {
        $contact = $this->contactRepo->getById($id, $user['id']);
        if (!$contact) {
            Response::error('CONTACT_NOT_FOUND', 'Emergency contact not found.', 404);
        }
        Response::success(['contact' => $contact]);
    }

    public function create(array $user, array $body): void
    {
        $missing = Validator::validateRequired($body, ['name', 'phone_number']);
        if ($missing) {
            Response::error('MISSING_FIELD', "Required field missing: $missing", 422);
        }

        $phone = Sanitizer::cleanPhone((string)$body['phone_number']);
        if (!Validator::validatePhone($phone)) {
            Response::error('INVALID_PHONE', 'Invalid phone number format.', 422);
        }

        $contactId = $this->contactRepo->create($user['id'], [
            'name' => Sanitizer::cleanString((string)$body['name']),
            'phone_number' => $phone,
            'relationship' => Sanitizer::cleanString((string)($body['relationship'] ?? 'Contact')),
            'call_enabled' => $body['call_enabled'] ?? 1,
            'sms_enabled' => $body['sms_enabled'] ?? 1,
            'push_enabled' => $body['push_enabled'] ?? 1,
            'whatsapp_location_enabled' => $body['whatsapp_location_enabled'] ?? 1,
            'avatar_class' => $body['avatar_class'] ?? 'avatar-purple',
            'badge_class' => $body['badge_class'] ?? 'badge-purple'
        ]);

        $created = $this->contactRepo->getById($contactId, $user['id']);
        Logger::audit('CONTACT_CREATED', $user['id'], ['contact_id' => $contactId, 'name' => $body['name']]);

        Response::success(['contact' => $created], 'Emergency contact added successfully.', 201);
    }

    public function update(array $user, string $id, array $body): void
    {
        $existing = $this->contactRepo->getById($id, $user['id']);
        if (!$existing) {
            Response::error('CONTACT_NOT_FOUND', 'Emergency contact not found.', 404);
        }

        $updateData = [];
        if (isset($body['name'])) $updateData['name'] = Sanitizer::cleanString((string)$body['name']);
        if (isset($body['phone_number'])) {
            $phone = Sanitizer::cleanPhone((string)$body['phone_number']);
            if (!Validator::validatePhone($phone)) {
                Response::error('INVALID_PHONE', 'Invalid phone number format.', 422);
            }
            $updateData['phone_number'] = $phone;
        }
        if (isset($body['relationship'])) $updateData['relationship'] = Sanitizer::cleanString((string)$body['relationship']);
        if (isset($body['call_enabled'])) $updateData['call_enabled'] = (bool)$body['call_enabled'];
        if (isset($body['sms_enabled'])) $updateData['sms_enabled'] = (bool)$body['sms_enabled'];
        if (isset($body['push_enabled'])) $updateData['push_enabled'] = (bool)$body['push_enabled'];
        if (isset($body['whatsapp_location_enabled'])) $updateData['whatsapp_location_enabled'] = (bool)$body['whatsapp_location_enabled'];
        if (isset($body['priority'])) $updateData['priority'] = (int)$body['priority'];

        $this->contactRepo->update($id, $user['id'], $updateData);
        $updated = $this->contactRepo->getById($id, $user['id']);

        Logger::audit('CONTACT_UPDATED', $user['id'], ['contact_id' => $id]);
        Response::success(['contact' => $updated], 'Emergency contact updated successfully.');
    }

    public function delete(array $user, string $id): void
    {
        $existing = $this->contactRepo->getById($id, $user['id']);
        if (!$existing) {
            Response::error('CONTACT_NOT_FOUND', 'Emergency contact not found.', 404);
        }

        $this->contactRepo->delete($id, $user['id']);
        Logger::audit('CONTACT_DELETED', $user['id'], ['contact_id' => $id]);

        Response::success(null, 'Emergency contact deleted successfully.');
    }

    public function reorder(array $user, array $body): void
    {
        if (empty($body['ordered_ids']) || !is_array($body['ordered_ids'])) {
            Response::error('INVALID_ORDER_LIST', 'ordered_ids array is required.', 422);
        }

        $this->contactRepo->reorder($user['id'], $body['ordered_ids']);
        $contacts = $this->contactRepo->getByUserId($user['id']);

        Logger::audit('CONTACTS_REORDERED', $user['id'], ['order' => $body['ordered_ids']]);
        Response::success(['contacts' => $contacts], 'Contact priorities updated successfully.');
    }
}
