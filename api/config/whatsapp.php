<?php
/**
 * WhatsApp Configuration & Helper
 * AI-Based Women Safety & Security Alert System
 * 
 * Provides centralized WhatsApp credentials, provider selection, and phone normalization.
 */

declare(strict_types=1);

require_once __DIR__ . '/environment.php';

class WhatsAppConfig
{
    public static function getProvider(): string
    {
        return (string)Environment::get('WHATSAPP_PROVIDER', 'mock');
    }

    public static function getPhoneNumberId(): string
    {
        return (string)Environment::get('WHATSAPP_PHONE_NUMBER_ID', '');
    }

    public static function getAccessToken(): string
    {
        return (string)Environment::get('WHATSAPP_ACCESS_TOKEN', '');
    }

    public static function getTemplateName(): string
    {
        return (string)Environment::get('WHATSAPP_TEMPLATE_NAME', 'location_share_alert');
    }

    public static function getTemplateLanguage(): string
    {
        return (string)Environment::get('WHATSAPP_TEMPLATE_LANG', 'en_US');
    }

    public static function isTestMode(): bool
    {
        $val = Environment::get('WHATSAPP_TEST_MODE', 'true');
        if (is_bool($val)) return $val;
        return in_array(strtolower((string)$val), ['1', 'true', 'yes', 'on'], true);
    }

    /**
     * Normalizes phone number into strict E.164 without '+' or leading zeros for Meta Graph API.
     * e.g., "+91 98220 12345" -> "919822012345"
     *       "09822012345" -> "919822012345" (default India +91 if 10-digit)
     *       "9822012345"  -> "919822012345"
     */
    public static function normalizeE164(string $phone): string
    {
        // Strip everything except digits
        $digits = preg_replace('/[^\d]/', '', $phone);
        if (empty($digits)) return '';

        // If 10 digits (Standard Indian Mobile without prefix), prepend 91
        if (strlen($digits) === 10) {
            return '91' . $digits;
        }

        // If 11 digits starting with 0, drop leading 0 and prepend 91
        if (strlen($digits) === 11 && str_starts_with($digits, '0')) {
            return '91' . substr($digits, 1);
        }

        return $digits;
    }
}
