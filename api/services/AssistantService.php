<?php
/**
 * AI Safety Assistant Service
 * AI-Based Women Safety & Security Alert System
 * 
 * Strict Safety Guardrail:
 * The AI assistant advises on practical de-escalation & safety steps.
 * It NEVER claims to detect danger, identify persons, or activate emergencies automatically.
 */

declare(strict_types=1);

require_once __DIR__ . '/../repositories/AssistantRepository.php';

class AssistantService
{
    private AssistantRepository $assistantRepo;

    public function __construct(?AssistantRepository $assistantRepo = null)
    {
        $this->assistantRepo = $assistantRepo ?? new AssistantRepository();
    }

    public function processMessage(string $userId, string $userMessage): array
    {
        $cleanMsg = trim($userMessage);
        $lower = strtolower($cleanMsg);

        // Scenario Detection & Safe Advice
        if (str_contains($lower, 'follow') || str_contains($lower, 'behind me') || str_contains($lower, 'stalk')) {
            $scenario = 'followed';
            $aiText = "That sounds stressful. Trust your instincts. Here are steps that may help keep you safe right now:";
            $recs = [
                [
                    'id' => 'rec_public',
                    'type' => 'public',
                    'text' => 'Move toward a well-lit, public place (store, cafe, or open station)',
                    'isSos' => false
                ],
                [
                    'id' => 'rec_contact',
                    'type' => 'contact',
                    'text' => 'Call or message a trusted contact (let them know your route)',
                    'isSos' => false
                ],
                [
                    'id' => 'rec_sos',
                    'type' => 'sos',
                    'text' => 'Consider activating SOS if you feel immediately threatened',
                    'isSos' => true
                ]
            ];
        } elseif (str_contains($lower, 'alone') || str_contains($lower, 'night') || str_contains($lower, 'dark') || str_contains($lower, 'walking')) {
            $scenario = 'walking_alone';
            $aiText = "Stay alert and aware of your surroundings. Here are steps to keep you safe on your journey:";
            $recs = [
                [
                    'id' => 'rec_share',
                    'type' => 'share_loc',
                    'text' => 'Share your live location with trusted contacts',
                    'isSos' => false
                ],
                [
                    'id' => 'rec_timer',
                    'type' => 'timer',
                    'text' => 'Start a Safety Timer until you reach home',
                    'isSos' => false
                ],
                [
                    'id' => 'rec_route',
                    'type' => 'route',
                    'text' => 'Stay on main roads with good lighting and CCTV coverage',
                    'isSos' => false
                ]
            ];
        } else {
            $scenario = 'general_safety';
            $aiText = "Your safety is always top priority. How can I assist you right now?";
            $recs = [
                [
                    'id' => 'rec_share',
                    'type' => 'share_loc',
                    'text' => 'Share live location with emergency contacts',
                    'isSos' => false
                ],
                [
                    'id' => 'rec_contacts',
                    'type' => 'contacts',
                    'text' => 'Review emergency contacts & call escalation order',
                    'isSos' => false
                ],
                [
                    'id' => 'rec_sos',
                    'type' => 'sos',
                    'text' => 'Hold the central SOS button if you need immediate assistance',
                    'isSos' => true
                ]
            ];
        }

        // Record in database
        $this->assistantRepo->recordMessage($userId, 'user', $cleanMsg);
        $this->assistantRepo->recordMessage($userId, 'assistant', $aiText, $scenario, $recs);

        return [
            'role' => 'assistant',
            'message' => $aiText,
            'scenario' => $scenario,
            'recommendations' => $recs
        ];
    }

    public function getHistory(string $userId): array
    {
        return $this->assistantRepo->getHistory($userId);
    }
}
