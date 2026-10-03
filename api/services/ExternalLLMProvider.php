<?php
/**
 * External LLM AI Provider (OpenAI / Gemini / Custom Gateway)
 * AI-Based Women Safety & Security Alert System
 * 
 * Interacts with external OpenAI-compatible or Gemini endpoints using
 * strict safety system prompts and JSON schema structured response envelopes.
 */

declare(strict_types=1);

require_once __DIR__ . '/AIProviderInterface.php';
require_once __DIR__ . '/../config/environment.php';
require_once __DIR__ . '/../utils/Logger.php';

class ExternalLLMProvider implements AIProviderInterface
{
    private string $provider;
    private string $apiKey;
    private string $model;
    private int $timeout;
    private int $maxTokens;

    public function __construct(
        ?string $provider = null,
        ?string $apiKey = null,
        ?string $model = null,
        ?int $timeout = null
    ) {
        Environment::load();
        $this->provider = $provider ?? (string)Environment::get('AI_PROVIDER', 'openai');
        $this->apiKey = $apiKey ?? (string)Environment::get('AI_API_KEY', '');
        $this->model = $model ?? (string)Environment::get('AI_MODEL', 'gpt-4o-mini');
        $this->timeout = $timeout ?? (int)Environment::get('AI_TIMEOUT', 10);
        $this->maxTokens = (int)Environment::get('AI_MAX_TOKENS', 600);
    }

    public function generateResponse(string $userMessage, array $safeContext = [], array $conversationHistory = []): array
    {
        if (empty($this->apiKey)) {
            throw new RuntimeException("AI_API_KEY is unconfigured in server environment.");
        }

        $systemPrompt = $this->buildSystemPrompt($safeContext);
        $messages = [
            ['role' => 'system', 'content' => $systemPrompt]
        ];

        // Append recent bounded history (max 6 turns to keep context tightly focused)
        $historySlice = array_slice($conversationHistory, -6);
        foreach ($historySlice as $turn) {
            $role = ($turn['role'] === 'user') ? 'user' : 'assistant';
            $messages[] = ['role' => $role, 'content' => (string)$turn['message']];
        }

        $messages[] = ['role' => 'user', 'content' => $userMessage];

        $payload = [
            'model' => $this->model,
            'messages' => $messages,
            'max_tokens' => $this->maxTokens,
            'temperature' => 0.3,
            'response_format' => ['type' => 'json_object']
        ];

        $url = 'https://api.openai.com/v1/chat/completions';
        if ($this->provider === 'gemini') {
            // Can use Google Gemini OpenAI-compatible v1beta endpoint or custom proxy
            $url = 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions';
        }

        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_POSTFIELDS => json_encode($payload),
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_HTTPHEADER => [
                'Authorization: Bearer ' . $this->apiKey,
                'Content-Type: application/json'
            ],
            CURLOPT_TIMEOUT => $this->timeout,
            CURLOPT_SSL_VERIFYPEER => true
        ]);

        $response = curl_exec($ch);
        $httpCode = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $curlError = curl_error($ch);
        curl_close($ch);

        if ($response === false || $httpCode < 200 || $httpCode >= 300) {
            Logger::error("External LLM API Error HTTP {$httpCode}: " . ($response ?: $curlError));
            throw new RuntimeException("External AI provider call failed (HTTP {$httpCode}).");
        }

        $data = json_decode((string)$response, true);
        $rawContent = $data['choices'][0]['message']['content'] ?? '';
        $parsed = json_decode($rawContent, true);

        if (!is_array($parsed) || empty($parsed['message'])) {
            throw new RuntimeException("Malformed JSON structured output from external AI provider.");
        }

        return [
            'message' => (string)$parsed['message'],
            'urgency' => (string)($parsed['urgency'] ?? 'moderate'),
            'scenario' => (string)($parsed['scenario'] ?? 'general_safety'),
            'suggestions' => is_array($parsed['suggestions'] ?? null) ? $parsed['suggestions'] : [],
            'follow_up_question' => isset($parsed['follow_up_question']) ? (string)$parsed['follow_up_question'] : null,
            'disclaimer' => (string)($parsed['disclaimer'] ?? 'AI safety guidance is advisory only. In imminent danger, activate SOS.'),
            'provider' => 'external_llm_' . $this->provider
        ];
    }

    private function buildSystemPrompt(array $safeContext): string
    {
        $contextSummary = json_encode([
            'is_sos_active' => !empty($safeContext['is_sos_active']),
            'is_sharing_active' => !empty($safeContext['is_sharing_active']),
            'is_journey_active' => !empty($safeContext['is_journey_active']),
            'is_timer_active' => !empty($safeContext['is_timer_active']),
            'contacts_count' => (int)($safeContext['contacts_count'] ?? 0)
        ]);

        return <<<PROMPT
You are Gavali AI Safety Guardian, an intelligent, empathetic, and cautious personal safety advisor embedded inside the Gavali Women Safety App.

CRITICAL SAFETY DIRECTIVES:
1. NEVER claim you can autonomously detect danger, listen through the microphone, or identify suspicious individuals.
2. Distinguish USER REPORTED INFORMATION from SYSTEM VERIFIED INFORMATION (say "Based on what you've described...", never "I detected an attacker").
3. NEVER autonomously trigger emergency SOS, dial contacts, or call 112. The human user must always maintain explicit control. You can suggest actions, which will be rendered as tap-to-execute buttons in the UI.
4. During high-urgency or panic situations, keep your advice extremely short, clear, and actionable. Do not write lengthy essays.
5. In severe danger, immediately recommend heading to a public space, alerting emergency contacts, and using Gavali's SOS button.
6. Available app capabilities you can suggest:
   - "share_location": Opens WhatsApp live-location sharing to trusted contacts.
   - "start_timer": Starts a countdown safety timer that auto-escalates if not checked in.
   - "open_contacts": Calls or notifies emergency contacts in priority order.
   - "open_journey": Tracks destination and warns if going off-route.
   - "open_sos": Opens the 3-second SOS countdown trigger.

CURRENT SANITIZED APPLICATION STATE:
$contextSummary

OUTPUT REQUIREMENT:
You MUST respond strictly with a valid JSON object matching this schema:
{
  "message": "Short, clear safety guidance and advice",
  "urgency": "low" | "moderate" | "high" | "immediate",
  "scenario": "being_followed" | "walking_alone" | "unsafe_vehicle" | "harassment" | "lost_or_off_route" | "imminent_danger" | "general_safety",
  "suggestions": [
    { "type": "share_location|start_timer|call_contact|open_journey|sos", "label": "Button Label", "action": "action_id", "isSos": false }
  ],
  "follow_up_question": "Useful follow-up question to clarify the user's situation, or null",
  "disclaimer": "AI guidance is advisory only."
}
PROMPT;
    }
}
