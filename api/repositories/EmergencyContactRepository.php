<?php
/**
 * Emergency Contact Repository
 * AI-Based Women Safety & Security Alert System
 * 
 * Enforces strictly sequential priority ordering (1, 2, 3...)
 * with zero duplicates.
 */

declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';

class EmergencyContactRepository
{
    private PDO $pdo;

    public function __construct(?PDO $pdo = null)
    {
        $this->pdo = $pdo ?? Database::getConnection();
    }

    public function getByUserId(string $userId): array
    {
        $stmt = $this->pdo->prepare("
            SELECT id, user_id, name, phone_number, relationship, priority,
                   call_enabled, sms_enabled, push_enabled, whatsapp_location_enabled,
                   is_active, avatar_class, badge_class, created_at, updated_at
            FROM emergency_contacts
            WHERE user_id = :user_id AND is_active = 1
            ORDER BY priority ASC
        ");
        $stmt->execute([':user_id' => $userId]);
        $rows = $stmt->fetchAll();

        // Map boolean flags for JSON consumers
        return array_map(function($r) {
            $r['priority'] = (int)$r['priority'];
            $r['call_enabled'] = (bool)$r['call_enabled'];
            $r['sms_enabled'] = (bool)$r['sms_enabled'];
            $r['push_enabled'] = (bool)$r['push_enabled'];
            $r['whatsapp_location_enabled'] = (bool)$r['whatsapp_location_enabled'];
            $r['is_active'] = (bool)$r['is_active'];
            return $r;
        }, $rows);
    }

    public function getById(string $id, string $userId): ?array
    {
        $stmt = $this->pdo->prepare("
            SELECT id, user_id, name, phone_number, relationship, priority,
                   call_enabled, sms_enabled, push_enabled, whatsapp_location_enabled,
                   is_active, avatar_class, badge_class, created_at, updated_at
            FROM emergency_contacts
            WHERE id = :id AND user_id = :user_id
            LIMIT 1
        ");
        $stmt->execute([':id' => $id, ':user_id' => $userId]);
        $row = $stmt->fetch();
        if (!$row) return null;

        $row['priority'] = (int)$row['priority'];
        $row['call_enabled'] = (bool)$row['call_enabled'];
        $row['sms_enabled'] = (bool)$row['sms_enabled'];
        $row['push_enabled'] = (bool)$row['push_enabled'];
        $row['whatsapp_location_enabled'] = (bool)$row['whatsapp_location_enabled'];
        $row['is_active'] = (bool)$row['is_active'];
        return $row;
    }

    public function findByPhone(string $userId, string $phone): ?array
    {
        $cleanPhone = preg_replace('/[^\d+]/', '', $phone);
        $noPlus = ltrim($cleanPhone, '+');
        $stmt = $this->pdo->prepare("
            SELECT * FROM emergency_contacts
            WHERE user_id = :user_id 
              AND (phone_number = :p1 OR phone_number = :p2 OR phone_number LIKE :p3)
            LIMIT 1
        ");
        $stmt->execute([
            ':user_id' => $userId,
            ':p1' => $phone,
            ':p2' => $cleanPhone,
            ':p3' => '%' . substr($noPlus, -10)
        ]);
        $row = $stmt->fetch();
        return $row ?: null;
    }

    public function create(string $userId, array $data): string
    {
        $id = 'contact_' . bin2hex(random_bytes(8));
        $now = gmdate('Y-m-d H:i:s');

        // Determine next priority number
        $stmtCount = $this->pdo->prepare("
            SELECT COALESCE(MAX(priority), 0) + 1 FROM emergency_contacts WHERE user_id = :user_id AND is_active = 1
        ");
        $stmtCount->execute([':user_id' => $userId]);
        $nextPriority = (int)$stmtCount->fetchColumn();

        $stmt = $this->pdo->prepare("
            INSERT INTO emergency_contacts (
                id, user_id, name, phone_number, relationship, priority,
                call_enabled, sms_enabled, push_enabled, whatsapp_location_enabled,
                is_active, avatar_class, badge_class, created_at, updated_at
            ) VALUES (
                :id, :user_id, :name, :phone_number, :relationship, :priority,
                :call_enabled, :sms_enabled, :push_enabled, :whatsapp_location_enabled,
                1, :avatar_class, :badge_class, :created_at, :updated_at
            )
        ");

        $stmt->execute([
            ':id' => $id,
            ':user_id' => $userId,
            ':name' => $data['name'],
            ':phone_number' => $data['phone_number'],
            ':relationship' => $data['relationship'] ?? 'Contact',
            ':priority' => $data['priority'] ?? $nextPriority,
            ':call_enabled' => isset($data['call_enabled']) ? (int)$data['call_enabled'] : 1,
            ':sms_enabled' => isset($data['sms_enabled']) ? (int)$data['sms_enabled'] : 1,
            ':push_enabled' => isset($data['push_enabled']) ? (int)$data['push_enabled'] : 1,
            ':whatsapp_location_enabled' => isset($data['whatsapp_location_enabled']) ? (int)$data['whatsapp_location_enabled'] : 1,
            ':avatar_class' => $data['avatar_class'] ?? 'avatar-purple',
            ':badge_class' => $data['badge_class'] ?? 'badge-purple',
            ':created_at' => $now,
            ':updated_at' => $now
        ]);

        $this->normalizePriorities($userId);
        return $id;
    }

    public function update(string $id, string $userId, array $data): bool
    {
        $fields = [];
        $params = [':id' => $id, ':user_id' => $userId, ':updated_at' => gmdate('Y-m-d H:i:s')];

        if (isset($data['name'])) {
            $fields[] = "name = :name";
            $params[':name'] = $data['name'];
        }
        if (isset($data['phone_number'])) {
            $fields[] = "phone_number = :phone_number";
            $params[':phone_number'] = $data['phone_number'];
        }
        if (isset($data['relationship'])) {
            $fields[] = "relationship = :relationship";
            $params[':relationship'] = $data['relationship'];
        }
        if (isset($data['call_enabled'])) {
            $fields[] = "call_enabled = :call_enabled";
            $params[':call_enabled'] = (int)$data['call_enabled'];
        }
        if (isset($data['sms_enabled'])) {
            $fields[] = "sms_enabled = :sms_enabled";
            $params[':sms_enabled'] = (int)$data['sms_enabled'];
        }
        if (isset($data['push_enabled'])) {
            $fields[] = "push_enabled = :push_enabled";
            $params[':push_enabled'] = (int)$data['push_enabled'];
        }
        if (isset($data['whatsapp_location_enabled'])) {
            $fields[] = "whatsapp_location_enabled = :whatsapp_location_enabled";
            $params[':whatsapp_location_enabled'] = (int)$data['whatsapp_location_enabled'];
        }
        if (isset($data['priority'])) {
            $fields[] = "priority = :priority";
            $params[':priority'] = (int)$data['priority'];
        }

        if (empty($fields)) return true;

        $sql = "UPDATE emergency_contacts SET " . implode(', ', $fields) . ", updated_at = :updated_at WHERE id = :id AND user_id = :user_id";
        $stmt = $this->pdo->prepare($sql);
        $res = $stmt->execute($params);

        if (isset($data['priority'])) {
            $this->normalizePriorities($userId);
        }

        return $res;
    }

    public function delete(string $id, string $userId): bool
    {
        $stmt = $this->pdo->prepare("
            DELETE FROM emergency_contacts WHERE id = :id AND user_id = :user_id
        ");
        $stmt->execute([':id' => $id, ':user_id' => $userId]);
        $affected = $stmt->rowCount();
        if ($affected > 0) {
            $this->normalizePriorities($userId);
            return true;
        }
        return false;
    }

    /**
     * Reorders contacts based on an array of contact IDs.
     * Enforces strictly sequential priority: 1, 2, 3...
     */
    public function reorder(string $userId, array $orderedIds): bool
    {
        $this->pdo->beginTransaction();
        try {
            $now = gmdate('Y-m-d H:i:s');
            $stmt = $this->pdo->prepare("
                UPDATE emergency_contacts
                SET priority = :priority, updated_at = :now
                WHERE id = :id AND user_id = :user_id
            ");

            $priority = 1;
            foreach ($orderedIds as $contactId) {
                $stmt->execute([
                    ':priority' => $priority++,
                    ':now' => $now,
                    ':id' => $contactId,
                    ':user_id' => $userId
                ]);
            }

            $this->pdo->commit();
            return true;
        } catch (Throwable $e) {
            $this->pdo->rollBack();
            throw $e;
        }
    }

    /**
     * Normalizes priorities so there are no duplicate numbers or gaps.
     */
    public function normalizePriorities(string $userId): void
    {
        $stmt = $this->pdo->prepare("
            SELECT id FROM emergency_contacts
            WHERE user_id = :user_id AND is_active = 1
            ORDER BY priority ASC, created_at ASC
        ");
        $stmt->execute([':user_id' => $userId]);
        $ids = $stmt->fetchAll(PDO::FETCH_COLUMN);

        $update = $this->pdo->prepare("
            UPDATE emergency_contacts SET priority = :priority WHERE id = :id
        ");

        $p = 1;
        foreach ($ids as $cid) {
            $update->execute([':priority' => $p++, ':id' => $cid]);
        }
    }
}
