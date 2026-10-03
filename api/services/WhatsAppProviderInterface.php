<?php
/**
 * WhatsApp Provider Interface
 * AI-Based Women Safety & Security Alert System
 */

declare(strict_types=1);

interface WhatsAppProviderInterface
{
    /**
     * Sends a live location link to the specified phone number.
     * 
     * @param string $toPhone Recipient phone number
     * @param string $recipientName Contact's display name
     * @param string $userName User initiating the alert
     * @param string $liveUrl Secure live tracking URL
     * @param string $sessionType 'LOCATION_SHARE' or 'SOS'
     * @return array [ 'success' => bool, 'provider_message_id' => string|null, 'status' => string, 'error' => string|null, 'payload' => array|null ]
     */
    public function sendLocationShareMessage(
        string $toPhone,
        string $recipientName,
        string $userName,
        string $liveUrl,
        string $sessionType = 'LOCATION_SHARE'
    ): array;
}
