<?php
declare(strict_types=1);

require_once __DIR__ . '/../api/database/Migrator.php';
Migrator::run();

$pdo = Database::getConnection();
$pdo->exec("UPDATE emergency_sessions SET status = 'RESOLVED' WHERE status = 'ACTIVE'");

require_once __DIR__ . '/../api/repositories/EmergencyContactRepository.php';
require_once __DIR__ . '/../api/repositories/AlertDeliveryRepository.php';
require_once __DIR__ . '/../api/services/EmergencyService.php';

$userId = 'usr_atharva_default_guardian';
$cr = new EmergencyContactRepository();
$contacts = $cr->getByUserId($userId);

echo "Contacts found for user {$userId}: " . count($contacts) . "\n";
foreach ($contacts as $c) {
    echo "- #{$c['priority']} {$c['name']} ({$c['phone_number']}) [Call:{$c['call_enabled']} SMS:{$c['sms_enabled']} Push:{$c['push_enabled']}]\n";
}

$es = new EmergencyService();
$res = $es->startEmergency($userId, 'Atharva Test', ['latitude' => 19.0760, 'longitude' => 72.8777]);

echo "\nEmergency session created: " . $res['session_id'] . "\n";
echo "Initial Call Escalation Action: " . $res['call_escalation']['action'] . " - Status: " . ($res['call_escalation']['status'] ?? 'none') . "\n";
if (!empty($res['call_escalation']['failure_reason'])) {
    echo "Call failure reason: " . $res['call_escalation']['failure_reason'] . "\n";
}

$ar = new AlertDeliveryRepository();
$deliveries = $ar->getDeliveriesForSession($res['session_id']);

echo "\nAlert Deliveries recorded: " . count($deliveries) . "\n";
foreach ($deliveries as $d) {
    echo "  [{$d['channel']}] Contact: {$d['contact_name']} -> Status: {$d['status']} | Provider: {$d['provider']} | Reason: {$d['failure_reason']}\n";
}
