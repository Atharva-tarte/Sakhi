<?php
/**
 * Live Location Server-Sent Events (SSE) Stream
 * AI-Based Women Safety & Security Alert System
 * 
 * Provides continuous push-based location updates to live.html
 * for emergency contacts using cryptographic access tokens.
 * Emits heartbeat comments and streams when coordinates update.
 */

declare(strict_types=1);

header('Content-Type: text/event-stream');
header('Cache-Control: no-cache');
header('Connection: keep-alive');
header('X-Accel-Buffering: no'); // Disable buffering on Nginx/Apache proxy
header('Access-Control-Allow-Origin: *');

// Disable output buffering
if (ob_get_level() > 0) {
    ob_end_clean();
}

require_once __DIR__ . '/config/database.php';
require_once __DIR__ . '/repositories/LocationShareRepository.php';
require_once __DIR__ . '/repositories/EmergencySessionRepository.php';
require_once __DIR__ . '/repositories/LocationRepository.php';

$token = (string)($_GET['token'] ?? '');
if (empty($token)) {
    echo "event: error\ndata: " . json_encode(['error' => 'MISSING_TOKEN']) . "\n\n";
    exit;
}

$tokenRepo = new LocationShareRepository();
$sessionRepo = new EmergencySessionRepository();
$locationRepo = new LocationRepository();

$details = $tokenRepo->getTokenDetails($token);
if (!$details || !empty($details['is_revoked'])) {
    echo "event: error\ndata: " . json_encode(['error' => 'TOKEN_REVOKED', 'message' => 'Emergency link revoked']) . "\n\n";
    exit;
}

$sessionId = $details['session_id'];
$lastKnownId = 0;
$startTime = time();
$maxExecutionTime = 25; // 25 seconds execution then reconnect naturally

while ((time() - $startTime) < $maxExecutionTime) {
    // Check if session ended
    $session = $sessionRepo->getById($sessionId);
    if (!$session || in_array($session['status'], ['RESOLVED', 'CANCELLED', 'ENDED', 'EXPIRED'], true)) {
        echo "event: session_ended\ndata: " . json_encode(['status' => 'ENDED', 'session_id' => $sessionId]) . "\n\n";
        flush();
        break;
    }

    // Query latest coordinates
    $latest = $locationRepo->getLatest($sessionId);
    if ($latest && (!isset($latest['id']) || $latest['id'] !== $lastKnownId)) {
        $lastKnownId = $latest['id'] ?? $lastKnownId;
        echo "event: location\ndata: " . json_encode([
            'session_id' => $sessionId,
            'session_type' => $session['session_type'],
            'session_status' => $session['status'],
            'contact_name' => $details['contact_name'],
            'location' => $latest
        ]) . "\n\n";
        flush();
    } else {
        // SSE Heartbeat comment to keep connection alive
        echo ": heartbeat\n\n";
        flush();
    }

    // Sleep 1 second before next update check
    sleep(1);
}
