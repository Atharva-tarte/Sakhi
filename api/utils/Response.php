<?php
/**
 * Standardized API JSON Response Formatter
 * AI-Based Women Safety & Security Alert System
 */

declare(strict_types=1);

class Response
{
    public static function success(mixed $data = null, ?string $message = null, int $statusCode = 200): void
    {
        http_response_code($statusCode);
        $payload = [
            'success' => true,
            'data' => $data ?? new stdClass(),
            'message' => $message,
            'timestamp' => gmdate('Y-m-d\TH:i:s\Z')
        ];
        echo json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
        exit;
    }

    public static function error(string $errorCode, string $message, int $statusCode = 400, mixed $details = null): void
    {
        http_response_code($statusCode);
        $payload = [
            'success' => false,
            'error' => [
                'code' => $errorCode,
                'message' => $message,
                'details' => $details
            ],
            'timestamp' => gmdate('Y-m-d\TH:i:s\Z')
        ];
        echo json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
        exit;
    }

    public static function notFound(string $message = 'Endpoint not found.'): void
    {
        self::error('NOT_FOUND', $message, 404);
    }

    public static function serverError(string $message = 'An internal server error occurred.'): void
    {
        self::error('SERVER_ERROR', $message, 500);
    }
}
