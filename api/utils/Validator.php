<?php
/**
 * Request Validation Engine
 * AI-Based Women Safety & Security Alert System
 */

declare(strict_types=1);

class Validator
{
    public static function validateCoordinates(float $lat, float $lng): bool
    {
        if ($lat < -90.0 || $lat > 90.0) return false;
        if ($lng < -180.0 || $lng > 180.0) return false;
        // Exclude exact (0, 0) null island
        if (abs($lat) < 0.000001 && abs($lng) < 0.000001) return false;
        return true;
    }

    public static function validateEmail(string $email): bool
    {
        return (bool)filter_var($email, FILTER_VALIDATE_EMAIL);
    }

    public static function validatePhone(string $phone): bool
    {
        $clean = preg_replace('/[^\d+]/', '', $phone);
        return strlen($clean) >= 8 && strlen($clean) <= 18;
    }

    public static function validatePriority(int $priority): bool
    {
        return $priority >= 1 && $priority <= 20;
    }

    public static function validateRequired(array $data, array $requiredFields): ?string
    {
        foreach ($requiredFields as $field) {
            if (!isset($data[$field]) || (is_string($data[$field]) && trim($data[$field]) === '')) {
                return $field;
            }
        }
        return null;
    }
}
