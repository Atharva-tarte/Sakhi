<?php
/**
 * Telephony Provider Abstraction Interface
 * AI-Based Women Safety & Security Alert System
 * 
 * Separates backend-initiated emergency telephony calls from device-native dialer triggers.
 */

declare(strict_types=1);

interface TelephonyProviderInterface
{
    /**
     * Initiates a telephony call to an emergency contact.
     * @return array [ 'success' => bool, 'provider_call_id' => string, 'initial_status' => string ]
     */
    public function initiateCall(string $toPhone, string $callerName, string $callbackUrl): array;

    /**
     * Checks current status of a call attempt.
     * @return string 'dialing', 'ringing', 'answered', 'rejected', 'no_answer', 'failed', 'completed'
     */
    public function checkCallStatus(string $providerCallId): string;
}
