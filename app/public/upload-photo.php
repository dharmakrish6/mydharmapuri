<?php
// Photo upload for signed-in users (property listings): https://mydharmapuri.com/upload-photo.php
//
// POST multipart: token = the user's Firebase ID token, file = a JPG/PNG/WebP (the app resizes it to 1600px first).
// The token is checked by asking Firestore for /admins/{uid} *with that token*: Firestore validates the token
// (signature, expiry, project) and answers 200 (admin) or 404 (signed-in user); anything else means not signed in.
// Each account may upload 40 photos a day. Files are stored outside public_html (deploys replace it) and served by
// media.php at https://mydharmapuri.com/media/<file>. Admin uploads use admin.mydharmapuri.com/upload.php.

const PROJECT = 'dharmapuri-directory';
const MAX_BYTES = 6 * 1024 * 1024;
const DAILY_LIMIT = 40;
const PUBLIC_BASE = 'https://mydharmapuri.com/media/';

header('Content-Type: application/json');
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex');

function fail(int $code, string $msg): void {
  http_response_code($code);
  echo json_encode(['error' => $msg]);
  exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail(405, 'POST only.');

// ---- Who is this? ----
$token = $_POST['token'] ?? '';
$parts = explode('.', $token);
if (count($parts) !== 3) fail(401, 'Please sign in again.');
$claims = json_decode(base64_decode(strtr($parts[1], '-_', '+/')), true);
$uid = is_array($claims) ? ($claims['user_id'] ?? '') : '';
if (($claims['aud'] ?? '') !== PROJECT || !preg_match('/^[A-Za-z0-9]{1,128}$/', $uid)) fail(401, 'Please sign in again.');

$ch = curl_init('https://firestore.googleapis.com/v1/projects/' . PROJECT . '/databases/(default)/documents/admins/' . $uid);
curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_HTTPHEADER => ['Authorization: Bearer ' . $token], CURLOPT_TIMEOUT => 10]);
curl_exec($ch);
$status = curl_getinfo($ch, CURLINFO_HTTP_CODE);
curl_close($ch);
if ($status !== 200 && $status !== 404) fail(401, 'Please sign in again.');

$dir = dirname(__DIR__) . '/mydharmapuri-media';
if (!is_dir($dir) && !mkdir($dir, 0755, true)) fail(500, 'Storage folder is not writable.');

// ---- Daily limit per account ----
$quotaDir = dirname(__DIR__) . '/mydharmapuri-upload-quota';
if (!is_dir($quotaDir)) @mkdir($quotaDir, 0755, true);
$quotaFile = $quotaDir . '/' . gmdate('Y-m-d') . '-' . $uid;
$used = is_file($quotaFile) ? (int) file_get_contents($quotaFile) : 0;
if ($status !== 200 && $used >= DAILY_LIMIT) fail(429, 'Daily photo limit reached. Try again tomorrow.');

// ---- The file ----
$f = $_FILES['file'] ?? null;
if (!$f || ($f['error'] ?? 1) !== UPLOAD_ERR_OK) fail(400, 'No photo received (or it was too large).');
if ($f['size'] > MAX_BYTES) fail(413, 'Photo is larger than 6 MB.');
$info = @getimagesize($f['tmp_name']);
$ext = [IMAGETYPE_JPEG => 'jpg', IMAGETYPE_PNG => 'png', IMAGETYPE_WEBP => 'webp'][$info[2] ?? 0] ?? null;
if (!$ext) fail(415, 'Use a JPG, PNG or WebP photo.');

$file = 'p-' . bin2hex(random_bytes(8)) . '.' . $ext;
if (!move_uploaded_file($f['tmp_name'], "$dir/$file")) fail(500, 'Could not save the photo.');
chmod("$dir/$file", 0644);
file_put_contents($quotaFile, (string) ($used + 1));

echo json_encode(['url' => PUBLIC_BASE . $file, 'width' => $info[0], 'height' => $info[1]]);
