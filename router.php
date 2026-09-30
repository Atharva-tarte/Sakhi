<?php
/**
 * Local Development Server Router for php -S
 * AI-Based Women Safety & Security Alert System
 */

$uri = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);

// Normalize path
$file = __DIR__ . $uri;

// 1. If static file exists, serve it directly
if ($uri !== '/' && file_exists($file) && !is_dir($file)) {
    return false;
}

// 2. If it's an API request, delegate to api/index.php
if (str_starts_with($uri, '/api')) {
    require __DIR__ . '/api/index.php';
    exit;
}

// 3. Fallback to index.html for root or SPA paths
if ($uri === '/' || !file_exists($file)) {
    require __DIR__ . '/index.html';
    exit;
}

return false;
