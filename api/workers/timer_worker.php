<?php
/**
 * Safety Timer & Escalation Background Worker
 * AI-Based Women Safety & Security Alert System
 * 
 * Inspects all active safety timers. When a timer expires without the user
 * having checked in or cancelled, this worker transitions the timer to EXPIRED,
 * logs a security alert, and automatically triggers an SOS Emergency session
 * through EmergencyService so contacts are notified and calls escalate.
 * 
 * Can be run via cron (e.g. every minute) or directly via CLI.
 */

declare(strict_types=1);

require_once __DIR__ . '/../config/environment.php';
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../services/EmergencyService.php';
require_once __DIR__ . '/../repositories/SafetyTimerRepository.php';
require_once __DIR__ . '/../repositories/UserRepository.php';
require_once __DIR__ . '/../utils/Logger.php';

class SafetyTimerWorker
{
    private PDO $pdo;
    private SafetyTimerRepository $timerRepo;
    private EmergencyService $emergencyService;
    private UserRepository $userRepo;

    public function __construct()
    {
        Environment::load();
        $this->pdo = Database::getConnection();
        $this->timerRepo = new SafetyTimerRepository($this->pdo);
        $this->emergencyService = new EmergencyService();
        $this->userRepo = new UserRepository($this->pdo);
    }

    public function processExpiredTimers(): array
    {
        $now = gmdate('Y-m-d H:i:s');
        $stmt = $this->pdo->prepare("
            SELECT * FROM safety_timers 
            WHERE status = 'active' AND expires_at <= :now
            ORDER BY expires_at ASC
        ");
        $stmt->execute([':now' => $now]);
        $expiredTimers = $stmt->fetchAll(PDO::FETCH_ASSOC);

        $results = [];

        foreach ($expiredTimers as $timer) {
            $timerId = $timer['id'];
            $userId = $timer['user_id'];
            $user = $this->userRepo->findById($userId);
            $userName = $user ? $user['name'] : 'Guardian User';

            Logger::warn("Safety timer $timerId for user $userId expired without check-in. Auto-triggering SOS escalation.");

            // 1. Auto-trigger emergency session
            $emergencyResult = null;
            try {
                $emergencyResult = $this->emergencyService->startEmergency(
                    $userId,
                    $userName,
                    [], // no current GPS fix known to worker
                    'SAFETY_TIMER_EXPIRED'
                );
                $emergencySessionId = $emergencyResult['session_id'] ?? null;
            } catch (Throwable $e) {
                Logger::error("Failed to auto-trigger SOS for expired timer $timerId: " . $e->getMessage());
                $emergencySessionId = null;
            }

            // 2. Mark timer as expired & link emergency session
            $this->timerRepo->updateStatus($timerId, $userId, 'expired', $emergencySessionId);

            $results[] = [
                'timer_id' => $timerId,
                'user_id' => $userId,
                'user_name' => $userName,
                'status' => 'expired_and_escalated',
                'emergency_session_id' => $emergencySessionId,
                'processed_at' => $now
            ];
        }

        return $results;
    }
}

// Allow direct CLI invocation
if (php_sapi_name() === 'cli' && basename(__FILE__) === basename($_SERVER['SCRIPT_FILENAME'] ?? '')) {
    $worker = new SafetyTimerWorker();
    $processed = $worker->processExpiredTimers();
    echo "Safety Timer Worker executed at " . gmdate('Y-m-d H:i:s') . " UTC.\n";
    echo "Processed " . count($processed) . " expired timers.\n";
    foreach ($processed as $p) {
        echo "- Timer {$p['timer_id']} (User {$p['user_name']}): Escalated to SOS session {$p['emergency_session_id']}\n";
    }
}
