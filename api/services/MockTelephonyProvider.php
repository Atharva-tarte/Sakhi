<?php
/**
 * Mock / Sandbox Telephony Provider
 * AI-Based Women Safety & Security Alert System
 */

declare(strict_types=1);

require_once __DIR__ . '/TelephonyProviderInterface.php';

class MockTelephonyProvider implements TelephonyProviderInterface
{
    public function initiateCall(string $toPhone, string $callerName, string $callbackUrl): array
    {
        $providerCallId = 'call_mock_' . bin2hex(random_bytes(8));
        return [
            'success' => true,
            'provider_call_id' => $providerCallId,
            'initial_status' => 'dialing',
            'simulated_phone' => $toPhone,
            'message' => "Mock dialer initiated call to $toPhone for $callerName"
        ];
    }

    public function checkCallStatus(string $providerCallId): string
    {
        // Deterministic mock status for automated test suite or testing
        return 'ringing';
    }
}
