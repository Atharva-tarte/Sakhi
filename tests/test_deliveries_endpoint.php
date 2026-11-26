<?php
declare(strict_types=1);

require_once __DIR__ . '/../api/controllers/EmergencyController.php';
require_once __DIR__ . '/../api/database/Migrator.php';

$user = [
    'id' => 'usr_atharva_default_guardian',
    'name' => 'Atharva'
];

$ctl = new EmergencyController();

// Intercept Response output
ob_start();
$ctl->getActive($user);
$out = ob_get_clean();

$data = json_decode($out, true);
$activeSess = $data['data']['session']['id'] ?? null;
echo "Active Session: " . ($activeSess ?: 'None') . "\n";

if ($activeSess) {
    ob_start();
    $ctl->getDeliveries($user, $activeSess);
    $outDel = ob_get_clean();
    $delData = json_decode($outDel, true);
    echo "Summary Calls Status: " . $delData['data']['summary']['calls']['status'] . "\n";
    echo "Summary SMS Status: " . $delData['data']['summary']['sms']['status'] . "\n";
    echo "Summary Push Status: " . $delData['data']['summary']['push']['status'] . "\n";
    echo "Summary WhatsApp Status: " . $delData['data']['summary']['whatsapp']['status'] . "\n";
    echo "Total deliveries logged: " . count($delData['data']['deliveries']) . "\n";
}
