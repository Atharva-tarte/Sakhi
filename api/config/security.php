<?php
/**
 * Security & Header Configuration
 * AI-Based Women Safety & Security Alert System
 */

declare(strict_types=1);

require_once __DIR__ . '/environment.php';

class SecurityConfig
{
    public static function applyHeaders(): void
    {
        // Prevent MIME type sniffing
        header('X-Content-Type-Options: nosniff');
        // Clickjacking protection
        header('X-Frame-Options: SAMEORIGIN');
        // XSS Filter
        header('X-XSS-Protection: 1; mode=block');
        // Referrer Policy
        header('Referrer-Policy: strict-origin-when-cross-origin');
        // Content-Type default
        header('Content-Type: application/json; charset=utf-8');

        // CORS Handling
        $allowedOrigin = Environment::get('APP_URL', '*');
        header('Access-Control-Allow-Origin: ' . $allowedOrigin);
        header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
        header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With, X-Session-Token');
        header('Access-Control-Max-Age: 86400');

        if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
            http_response_code(200);
            exit;
        }
    }
}
