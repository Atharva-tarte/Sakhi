<?php
/**
 * AI Safety Assistant Service (Refactored & Upgraded)
 * AI-Based Women Safety & Security Alert System
 * 
 * Manages conversational safety reasoning with multi-turn bounded memory,
 * sanitized application context injection, external LLM provider delegation,
 * and deterministic instant fallback with zero loss of functionality.
 */

declare(strict_types=1);

require_once __DIR__ . '/AIProviderInterface.php';
require_once __DIR__ . '/RuleBasedSafetyAdvisor.php';
require_once __DIR__ . '/ExternalLLMProvider.php';
require_once __DIR__ . '/../repositories/AssistantRepository.php';
require_once __DIR__ . '/../repositories/EmergencySessionRepository.php';
require_once __DIR__ . '/../repositories/EmergencyContactRepository.php';
require_once __DIR__ . '/../repositories/SafetyTimerRepository.php';
require_once __DIR__ . '/../repositories/JourneyRepository.php';
require_once __DIR__ . '/../config/environment.php';
require_once __DIR__ . '/../utils/Logger.php';

class AssistantService
{
    private AssistantRepository $assistantRepo;
    private EmergencySessionRepository $sessionRepo;
    private EmergencyContactRepository $contactRepo;
    private SafetyTimerRepository $timerRepo;
    private JourneyRepository $journeyRepo;
    private AIProviderInterface $primaryProvider;
    private RuleBasedSafetyAdvisor $fallbackAdvisor;

    public function __construct(
        ?AssistantRepository $assistantRepo = null,
        ?AIProviderInterface $primaryProvider = null
    ) {
        Environment::load();
        $this->assistantRepo = $assistantRepo ?? new AssistantRepository();
        $this->sessionRepo = new EmergencySessionRepository();
        $this->contactRepo = new EmergencyContactRepository();
        $this->timerRepo = new SafetyTimerRepository();
        $this->journeyRepo = new JourneyRepository();

        $this->fallbackAdvisor = new RuleBasedSafetyAdvisor();

        if ($primaryProvider !== null) {
            $this->primaryProvider = $primaryProvider;
        } else {
            $apiKey = (string)Environment::get('AI_API_KEY', '');
            if (!empty($apiKey) && Environment::get('AI_PROVIDER') !== 'mock' && Environment::get('AI_PROVIDER') !== 'rule_based') {
                $this->primaryProvider = new ExternalLLMProvider();
            } else {
                $this->primaryProvider = $this->fallbackAdvisor;
            }
        }
    }

    public function processMessage(string $userId, string $userMessage): array
    {
        $cleanMsg = trim($userMessage);
        if (empty($cleanMsg)) {
            throw new InvalidArgumentException("Message cannot be empty.");
        }

        // 1. Collect safe, sanitized application context (Never expose tokens, secrets, or raw DB)
        $safeContext = $this->buildSafeContext($userId);

        // 2. Fetch recent conversation history (bounded to last 10 turns)
        $recentHistory = $this->assistantRepo->getHistory($userId, 10);

        // 3. Generate response via primary provider with safe fallback
        $response = null;
        try {
            $response = $this->primaryProvider->generateResponse($cleanMsg, $safeContext, $recentHistory);
        } catch (Throwable $e) {
            Logger::warn("Primary AI provider failed: " . $e->getMessage() . ". Engaging deterministic safety fallback.");
            $response = $this->fallbackAdvisor->generateResponse($cleanMsg, $safeContext, $recentHistory);
            $response['fallback_engaged'] = true;
        }

        // Ensure normalized recommendations for backwards compatibility
        $recs = [];
        if (!empty($response['suggestions']) && is_array($response['suggestions'])) {
            foreach ($response['suggestions'] as $idx => $s) {
                $recs[] = [
                    'id' => 'rec_' . ($idx + 1),
                    'type' => $s['type'] ?? 'guidance',
                    'text' => $s['label'] ?? ($s['text'] ?? 'Safety Guidance'),
                    'action' => $s['action'] ?? ($s['type'] ?? 'open'),
                    'isSos' => !empty($s['isSos'])
                ];
            }
        }
        $response['recommendations'] = $recs;

        // 4. Persist to SQLite conversation history
        $this->assistantRepo->recordMessage($userId, 'user', $cleanMsg);
        $this->assistantRepo->recordMessage(
            $userId,
            'assistant',
            $response['message'],
            $response['scenario'] ?? 'general_safety',
            $recs
        );

        return [
            'role' => 'assistant',
            'message' => $response['message'],
            'scenario' => $response['scenario'] ?? 'general_safety',
            'urgency' => $response['urgency'] ?? 'moderate',
            'suggestions' => $response['suggestions'] ?? [],
            'recommendations' => $recs,
            'follow_up_question' => $response['follow_up_question'] ?? null,
            'disclaimer' => $response['disclaimer'] ?? 'AI guidance is advisory only.',
            'provider' => $response['provider'] ?? 'gavali_safety_agent'
        ];
    }

    private function buildSafeContext(string $userId): array
    {
        $activeSos = $this->sessionRepo->getActiveSessionForUser($userId, 'SOS');
        $activeShare = $this->sessionRepo->getActiveSessionForUser($userId, 'LOCATION_SHARE');
        $activeJourney = $this->journeyRepo->getActiveJourney($userId);
        $activeTimer = $this->timerRepo->getActiveTimer($userId);
        $contacts = $this->contactRepo->getByUserId($userId);

        return [
            'is_sos_active' => ($activeSos !== null),
            'is_sharing_active' => ($activeShare !== null),
            'is_journey_active' => ($activeJourney !== null),
            'is_timer_active' => ($activeTimer !== null),
            'contacts_count' => count($contacts)
        ];
    }

    public function getHistory(string $userId, int $limit = 30): array
    {
        return $this->assistantRepo->getHistory($userId, $limit);
    }

    public function clearHistory(string $userId): void
    {
        $this->assistantRepo->clearHistory($userId);
    }
}
