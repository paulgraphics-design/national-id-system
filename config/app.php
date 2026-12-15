<?php
declare(strict_types=1);

define('APP_NAME', 'ID Registration & Tracking System');
$hostingConfig = is_file(__DIR__ . '/hosting.php') ? require __DIR__ . '/hosting.php' : [];
if (!is_array($hostingConfig)) $hostingConfig = [];
$configuredBaseUrl = getenv('APP_BASE');
if ($configuredBaseUrl === false && array_key_exists('app_base', $hostingConfig)) $configuredBaseUrl = (string)$hostingConfig['app_base'];
if ($configuredBaseUrl === false) {
    $scriptDirectory = rtrim(str_replace('\\', '/', dirname((string)($_SERVER['SCRIPT_NAME'] ?? ''))), '/.');
    if ($scriptDirectory === '/admin') $scriptDirectory = '';
    elseif (str_ends_with($scriptDirectory, '/admin')) $scriptDirectory = substr($scriptDirectory, 0, -6);
    $configuredBaseUrl = $scriptDirectory;
}
define('APP_BASE', rtrim($configuredBaseUrl, '/'));
define('APP_ENV', getenv('APP_ENV') ?: ($hostingConfig['app_env'] ?? 'local'));
$trackingPepper = getenv('TRACKING_PEPPER');
if (($trackingPepper === false || $trackingPepper === '') && !empty($hostingConfig['tracking_pepper'])) $trackingPepper = $hostingConfig['tracking_pepper'];
if ($trackingPepper === false || $trackingPepper === '') $trackingPepper = 'local-change-this-pepper';
if (APP_ENV === 'production' && ($trackingPepper === 'local-change-this-pepper' || str_starts_with($trackingPepper, 'REPLACE_') || strlen($trackingPepper) < 32)) {
    http_response_code(500);
    exit('Production TRACKING_PEPPER is not configured.');
}
define('TRACKING_PEPPER', $trackingPepper);
if (!headers_sent()) {
    header('X-Content-Type-Options: nosniff');
    header('Referrer-Policy: strict-origin-when-cross-origin');
    header('X-Frame-Options: DENY');
    if (APP_ENV === 'production' && (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')) header('Strict-Transport-Security: max-age=31536000');
}
define('UPLOAD_DIR', dirname(__DIR__) . DIRECTORY_SEPARATOR . 'storage' . DIRECTORY_SEPARATOR . 'uploads');
define('SESSION_DIR', dirname(__DIR__) . DIRECTORY_SEPARATOR . 'storage' . DIRECTORY_SEPARATOR . 'sessions');
define('MAX_PHOTO_BYTES', 5 * 1024 * 1024);
define('MIN_PHOTO_WIDTH', 300);
define('MIN_PHOTO_HEIGHT', 300);
date_default_timezone_set(getenv('APP_TIMEZONE') ?: ($hostingConfig['app_timezone'] ?? 'Africa/Kampala'));

if (session_status() !== PHP_SESSION_ACTIVE) {
    if (!is_dir(SESSION_DIR)) @mkdir(SESSION_DIR, 0700, true);
    if (is_dir(SESSION_DIR) && is_writable(SESSION_DIR)) session_save_path(SESSION_DIR);
    ini_set('session.use_strict_mode', '1');
    ini_set('session.cookie_httponly', '1');
    ini_set('session.cookie_samesite', 'Lax');
    if (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ini_set('session.cookie_secure', '1');
    session_start();
}

function db(): PDO {
    global $hostingConfig;
    static $pdo;
    if ($pdo instanceof PDO) return $pdo;
    $host = getenv('DB_HOST') ?: ($hostingConfig['db_host'] ?? '127.0.0.1');
    $name = getenv('DB_NAME') ?: ($hostingConfig['db_name'] ?? 'id_registration');
    $user = getenv('DB_USER') ?: ($hostingConfig['db_user'] ?? 'root');
    $pass = getenv('DB_PASS') ?: ($hostingConfig['db_pass'] ?? '');
    $pdo = new PDO("mysql:host={$host};dbname={$name};charset=utf8mb4", $user, $pass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);
    return $pdo;
}
