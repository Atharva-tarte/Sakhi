<?php
/**
 * Environment Configuration Manager
 * AI-Based Women Safety & Security Alert System
 */

declare(strict_types=1);

class Environment
{
    private static array $env = [];
    private static bool $loaded = false;

    public static function load(): void
    {
        if (self::$loaded) return;

        // Default configurations
        self::$env = [
            'APP_ENV' => 'development',
            'APP_NAME' => 'Women Safety & Security Alert System',
            'APP_URL' => 'http://127.0.0.1:8088',
            'APP_SECRET' => 'dev_safety_secret_key_change_in_production_32b',
            'DB_DRIVER' => 'sqlite',
            'DB_SQLITE_PATH' => dirname(__DIR__, 2) . '/data/safety_system.db',
            'DB_HOST' => '127.0.0.1',
            'DB_PORT' => '3306',
            'DB_DATABASE' => 'safety_system',
            'DB_USERNAME' => 'root',
            'DB_PASSWORD' => '',
            'JWT_SECRET' => 'dev_jwt_secret_token_key_64_characters_long_for_safety_app_2026',
            'SESSION_LIFETIME_HOURS' => '720',
            'RATE_LIMIT_WINDOW_SEC' => '60',
            'RATE_LIMIT_MAX_REQUESTS' => '120',
            'TELEPHONY_PROVIDER' => 'mock',
            'SMS_PROVIDER' => 'mock', // 'mock', 'twilio', 'android_gateway'
            'TWILIO_ACCOUNT_SID' => '',
            'TWILIO_AUTH_TOKEN' => '',
            'TWILIO_PHONE_NUMBER' => '',
            'SMS_GATEWAY_URL' => 'http://127.0.0.1:8080/message', // Android SMS Gateway endpoint (Local Ktor or Cloud)
            'SMS_GATEWAY_USER' => '', // Basic Auth user / device login
            'SMS_GATEWAY_PASSWORD' => '', // Basic Auth password / device password
            'SMS_GATEWAY_TOKEN' => '', // Bearer JWT token (optional)
            'SMS_GATEWAY_SIM' => '1', // Default SIM slot (1 or 2)
            'WHATSAPP_PROVIDER' => 'mock', // 'mock', 'cloud_api', 'meta_graph'
            'WHATSAPP_PHONE_NUMBER_ID' => '',
            'WHATSAPP_ACCESS_TOKEN' => '',
            'WHATSAPP_TEMPLATE_NAME' => 'location_share_alert',
            'WHATSAPP_TEMPLATE_LANG' => 'en_US',
            'WHATSAPP_TEST_MODE' => 'true',
            'MAP_STYLE_URL' => 'https://tiles.openfreemap.org/styles/dark',
            'MAP_TILE_URL' => 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
            'MAP_ATTRIBUTION' => '&copy; OpenStreetMap contributors',
            'DATA_RETENTION_DAYS' => '30',
            'GOOGLE_CLIENT_ID' => ''
        ];

        // Parse .env if exists
        $envPath = dirname(__DIR__, 2) . '/.env';
        if (file_exists($envPath) && is_readable($envPath)) {
            $lines = file($envPath, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
            foreach ($lines as $line) {
                $line = trim($line);
                if (empty($line) || str_starts_with($line, '#')) continue;
                if (str_contains($line, '=')) {
                    [$key, $val] = explode('=', $line, 2);
                    $key = trim($key);
                    $val = trim($val, " \t\n\r\0\x0B\"'");
                    self::$env[$key] = $val;
                }
            }
        }

        self::$loaded = true;
    }

    public static function get(string $key, mixed $default = null): mixed
    {
        self::load();
        return self::$env[$key] ?? $default;
    }

    public static function set(string $key, mixed $val): void
    {
        self::load();
        self::$env[$key] = $val;
    }

    public static function isProduction(): bool
    {
        return self::get('APP_ENV') === 'production';
    }
}
