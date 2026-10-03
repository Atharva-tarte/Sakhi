<?php
/**
 * AI Provider Interface
 * AI-Based Women Safety & Security Alert System
 * 
 * Abstraction layer for conversational safety reasoning.
 * Providers (Gemini, OpenAI, deterministic fallback) implement this contract.
 */

declare(strict_types=1);

interface AIProviderInterface
{
    /**
     * Generate structured safety guidance and conversational response.
     * 
     * @param string $userMessage The user's input message
     * @param array $safeContext Sanitized, safe context (active state, contacts count, etc.)
     * @param array $conversationHistory Recent bounded dialogue turns
     * @return array [
     *   'message' => string,
     *   'urgency' => 'low'|'moderate'|'high'|'immediate',
     *   'scenario' => string,
     *   'suggestions' => array,
     *   'follow_up_question' => ?string,
     *   'disclaimer' => string,
     *   'provider' => string
     * ]
     */
    public function generateResponse(string $userMessage, array $safeContext = [], array $conversationHistory = []): array;
}
