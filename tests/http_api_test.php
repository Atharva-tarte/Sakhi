<?php
/**
 * REST API HTTP Endpoint Integration Test
 * AI-Based Women Safety & Security Alert System
 */

declare(strict_types=1);

$baseUrl = 'http://localhost/Gavali%20App/api';
$token = 'token_atharva_safety_session_2026';

function apiRequest(string $method, string $path, ?array $body = null, ?string $token = null): array
{
    global $baseUrl;
    $url = $baseUrl . $path;
    $ch = curl_init($url);
    curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
    curl_setopt($ch, CURLOPT_CUSTOMREQUEST, $method);

    $headers = ['Content-Type: application/json', 'Accept: application/json'];
    if ($token) {
        $headers[] = "Authorization: Bearer $token";
    }
    curl_setopt($ch, CURLOPT_HTTPHEADER, $headers);

    if ($body !== null) {
        curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($body));
    }

    $response = curl_exec($ch);
    $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    return [
        'code' => $httpCode,
        'body' => json_decode((string)$response, true),
        'raw' => $response
    ];
}

echo "Testing REST API HTTP Endpoints on $baseUrl...\n\n";

// 1. Health check
$res = apiRequest('GET', '/health');
assert($res['code'] === 200, "Health check failed with code {$res['code']}");
echo "  [PASS] GET /health (HTTP 200)\n";

// 2. User profile
$res = apiRequest('GET', '/user/profile', null, $token);
assert($res['code'] === 200 && $res['body']['data']['profile']['name'] === 'Atharva', "Profile retrieval failed");
echo "  [PASS] GET /user/profile (HTTP 200, user: Atharva)\n";

// 3. Emergency Contacts
$res = apiRequest('GET', '/contacts', null, $token);
assert($res['code'] === 200 && count($res['body']['data']['contacts']) >= 3, "Contacts retrieval failed");
echo "  [PASS] GET /contacts (HTTP 200, " . count($res['body']['data']['contacts']) . " contacts)\n";

// 4. Privacy settings
$res = apiRequest('GET', '/privacy', null, $token);
assert($res['code'] === 200 && isset($res['body']['data']['data_retention_days']), "Privacy retrieval failed");
echo "  [PASS] GET /privacy (HTTP 200, retention: {$res['body']['data']['data_retention_days']} days)\n";

// 5. AI Assistant advice
$res = apiRequest('POST', '/assistant/message', ['message' => 'I feel unsafe walking alone in this alley'], $token);
assert($res['code'] === 200 && !empty($res['body']['data']['recommendations']), "AI Assistant message failed");
echo "  [PASS] POST /assistant/message (HTTP 200, scenario: {$res['body']['data']['scenario']})\n";

// 6. Active emergency query
$res = apiRequest('GET', '/emergencies/active', null, $token);
assert($res['code'] === 200, "Active emergency query failed");
echo "  [PASS] GET /emergencies/active (HTTP 200)\n";

echo "\nALL HTTP API TESTS PASSED!\n";
