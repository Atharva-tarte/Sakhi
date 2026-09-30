<?php
/**
 * Rate Limiting Middleware
 * AI-Based Women Safety & Security Alert System
 */

declare(strict_types=1);

require_once __DIR__ . '/../config/environment.php';
require_once __DIR__ . '/../utils/Response.php';

class RateLimitMiddleware
{
    private static array $memoryCache = [];

    public static function check(string $endpointKey = 'api_global', int $maxRequests = 60, int $windowSeconds = 60): void
    {
        $ip = $_SERVER['REMOTE_ADDR'] ?? '127.0.0.1';
        $key = $endpointKey . '_' . $ip;
        $now = time();

        if (!isset(self::$memoryCache[$key])) {
            self::$memoryCache[$key] = ['count' => 1, 'start_time' => $now];
            return;
        }

        if ($now - self::$memoryCache[$key]['start_time'] < $windowSeconds) {
            self::$memoryCache[$key]['count']++;
            if (self::$memoryCache[$key]['count'] > $maxRequests) {
                Response::error('TOO_MANY_REQUESTS', 'Rate limit exceeded. Please retry shortly.', 429);
            }
        } else {
            self::$memoryCache[$key] = ['count' => 1, 'start_time' => $now];
        }
    }
}
