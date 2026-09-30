<?php
/**
 * Sanitizer & Security Sanitization Engine
 * AI-Based Women Safety & Security Alert System
 */

declare(strict_types=1);

class Sanitizer
{
    public static function cleanString(?string $str): string
    {
        if ($str === null) return '';
        return htmlspecialchars(trim($str), ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    }

    public static function cleanPhone(string $phone): string
    {
        return preg_replace('/[^\d+\s-]/', '', trim($phone));
    }
}
