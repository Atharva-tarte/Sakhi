<?php
/**
 * AI Safety Assistant Controller
 * AI-Based Women Safety & Security Alert System
 */

declare(strict_types=1);

require_once __DIR__ . '/../services/AssistantService.php';
require_once __DIR__ . '/../repositories/AssistantRepository.php';
require_once __DIR__ . '/../utils/Response.php';
require_once __DIR__ . '/../utils/Logger.php';

class AssistantController
{
    private AssistantService $assistantService;
    private AssistantRepository $assistantRepo;

    public function __construct(
        ?AssistantService $assistantService = null,
        ?AssistantRepository $assistantRepo = null
    ) {
        $this->assistantService = $assistantService ?? new AssistantService();
        $this->assistantRepo = $assistantRepo ?? new AssistantRepository();
    }

    /**
     * POST /api/assistant/message
     */
    public function sendMessage(array $user, array $body): void
    {
        $message = trim((string)($body['message'] ?? ''));
        if (empty($message)) {
            Response::badRequest('Message cannot be empty');
            return;
        }

        if (mb_strlen($message) > 1000) {
            Response::badRequest('Message length exceeds 1000 characters limit');
            return;
        }

        $response = $this->assistantService->processMessage($user['id'], $message);

        Logger::log('assistant_message_sent', [
            'user_id' => $user['id'],
            'scenario' => $response['scenario'] ?? 'general'
        ]);

        Response::success($response, 'AI Assistant guidance provided');
    }

    /**
     * GET /api/assistant/history
     */
    public function getHistory(array $user, array $queryParams): void
    {
        $limit = isset($queryParams['limit']) ? (int)$queryParams['limit'] : 50;
        $history = $this->assistantRepo->getHistory($user['id'], $limit);
        Response::success($history);
    }

    /**
     * DELETE /api/assistant/history
     */
    public function clearHistory(array $user): void
    {
        $this->assistantRepo->clearHistory($user['id']);
        Response::success(['cleared' => true], 'Assistant conversation history cleared');
    }
}
