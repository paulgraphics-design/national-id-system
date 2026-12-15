<?php
declare(strict_types=1);
require_once __DIR__ . '/../config/app.php';

function e(?string $value): string { return htmlspecialchars((string)$value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); }
function url(string $path = ''): string { return (APP_BASE !== '' ? APP_BASE : '') . '/' . ltrim($path, '/'); }
function csrf_token(): string { if (empty($_SESSION['csrf'])) $_SESSION['csrf'] = bin2hex(random_bytes(32)); return $_SESSION['csrf']; }
function csrf_check(): void { if (!hash_equals($_SESSION['csrf'] ?? '', (string)($_POST['csrf'] ?? ''))) { http_response_code(419); exit('Your session expired. Please go back and try again.'); } }
function flash(string $kind, string $message): void { $_SESSION['flash'] = ['kind'=>$kind, 'message'=>$message]; }
function take_flash(): ?array { $value = $_SESSION['flash'] ?? null; unset($_SESSION['flash']); return $value; }
function redirect(string $path): never { header('Location: ' . url($path)); exit; }
function admin_required(): void { if (empty($_SESSION['admin_id'])) { flash('error', 'Please sign in to continue.'); redirect('admin/login.php'); } }
function client_ip(): string { return substr((string)($_SERVER['REMOTE_ADDR'] ?? 'unknown'), 0, 45); }
function log_event(string $event, ?int $adminId = null, ?int $applicationId = null, ?string $detail = null): void {
    $stmt = db()->prepare('INSERT INTO administrator_actions (admin_id, application_id, action_performed, reason_comment, ip_address) VALUES (?, ?, ?, ?, ?)');
    $stmt->execute([$adminId, $applicationId, $event, $detail, client_ip()]);
}
function status_label(string $status): string { return ucwords(str_replace('_', ' ', strtolower($status))); }
function status_class(string $status): string { return 'status-' . strtolower(str_replace('_', '-', $status)); }
function rate_limited(string $key, int $limit, int $window): bool {
    $now = time(); $items = $_SESSION['attempts'][$key] ?? [];
    $items = array_values(array_filter($items, static fn($t) => $t > $now - $window));
    if (count($items) >= $limit) { $_SESSION['attempts'][$key] = $items; return true; }
    $items[] = $now; $_SESSION['attempts'][$key] = $items; return false;
}
function verify_photo(array $file): array {
    if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) return [false, 'Choose a photograph to continue.'];
    if (($file['size'] ?? 0) > MAX_PHOTO_BYTES) return [false, 'The photograph must be no larger than 5 MB.'];
    $info = @getimagesize($file['tmp_name']);
    if (!$info) return [false, 'This file is not a readable image. Please choose a JPEG, PNG, or WebP photograph.'];
    $allowed = [IMAGETYPE_JPEG=>'jpg', IMAGETYPE_PNG=>'png'];
    if (defined('IMAGETYPE_WEBP')) $allowed[IMAGETYPE_WEBP] = 'webp';
    $detectedMime = (new finfo(FILEINFO_MIME_TYPE))->file($file['tmp_name']);
    if (!isset($allowed[$info[2]]) || !in_array($info['mime'] ?? '', ['image/jpeg','image/png','image/webp'], true) || $detectedMime !== ($info['mime'] ?? null)) return [false, 'Use a valid JPEG, PNG, or WebP photograph.'];
    if (!image_structure_valid($file['tmp_name'], (int)$info[2])) return [false, 'The photograph appears incomplete or corrupted. Choose another image.'];
    if ($info[0] < MIN_PHOTO_WIDTH || $info[1] < MIN_PHOTO_HEIGHT) return [false, 'The photograph must be at least 300 × 300 pixels.'];
    if ($info[0] > 8000 || $info[1] > 8000 || ($info[0] * $info[1]) > 25000000) return [false, 'The photograph dimensions are too large. Resize it and upload again.'];
    if (!is_dir(UPLOAD_DIR) && !mkdir(UPLOAD_DIR, 0700, true)) return [false, 'Photo storage is unavailable. Please try again later.'];
    return [true, $allowed[$info[2]]];
}
function image_structure_valid(string $path, int $type): bool {
    $data = @file_get_contents($path);
    if ($data === false) return false;
    $length = strlen($data);
    if ($type === IMAGETYPE_JPEG) return $length >= 4 && substr($data, 0, 2) === "\xFF\xD8" && substr($data, -2) === "\xFF\xD9";
    if ($type === IMAGETYPE_PNG) {
        if ($length < 45 || substr($data, 0, 8) !== "\x89PNG\r\n\x1A\n") return false;
        $offset=8; $hasHeader=false; $hasData=false; $hasEnd=false;
        while ($offset + 12 <= $length) {
            $chunkLength=unpack('N',substr($data,$offset,4))[1]; $chunkType=substr($data,$offset+4,4);
            if ($chunkLength > $length || $offset + 12 + $chunkLength > $length) return false;
            $chunkBody=substr($data,$offset+4,4+$chunkLength); $expected=sprintf('%u',unpack('N',substr($data,$offset+8+$chunkLength,4))[1]);
            if (sprintf('%u',crc32($chunkBody)) !== $expected) return false;
            if (!$hasHeader) { if ($chunkType !== 'IHDR' || $chunkLength !== 13) return false; $hasHeader=true; }
            if ($chunkType==='IDAT') $hasData=true;
            $offset += 12 + $chunkLength;
            if ($chunkType==='IEND') { if ($chunkLength!==0 || $offset!==$length) return false; $hasEnd=true; break; }
        }
        return $hasHeader && $hasData && $hasEnd;
    }
    if (defined('IMAGETYPE_WEBP') && $type===IMAGETYPE_WEBP) {
        if ($length < 20 || substr($data,0,4)!=='RIFF' || substr($data,8,4)!=='WEBP' || unpack('V',substr($data,4,4))[1]!==$length-8) return false;
        $offset=12; $hasImage=false;
        while ($offset+8 <= $length) { $chunkType=substr($data,$offset,4); $chunkLength=unpack('V',substr($data,$offset+4,4))[1]; $end=$offset+8+$chunkLength+($chunkLength%2); if($end>$length)return false; if(in_array($chunkType,['VP8 ','VP8L','VP8X'],true))$hasImage=true; $offset=$end; }
        return $hasImage && $offset===$length;
    }
    return false;
}
function text_length(string $value): int { return function_exists('mb_strlen') ? mb_strlen($value, 'UTF-8') : strlen($value); }
function private_photo_path(?string $stored): ?string {
    if (!$stored || basename($stored) !== $stored) return null;
    $path = UPLOAD_DIR . DIRECTORY_SEPARATOR . $stored;
    return is_file($path) ? $path : null;
}
function image_type_to_mime(int $type): string { return image_type_to_mime_type($type) ?: 'application/octet-stream'; }
