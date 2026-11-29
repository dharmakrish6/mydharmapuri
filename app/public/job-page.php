<?php
// /jobs/<slug> for job posts approved after the last deploy (pages that weren't pre-rendered).
// Reads the job from Firestore and serves the app's job template with its own <title>, description and Open Graph
// tags, so links shared on WhatsApp, Facebook, Telegram, etc. show a proper preview. Missing jobs get the template
// as-is (the page itself says "no longer available").

const PROJECT = 'dharmapuri-directory';
const SITE = 'https://mydharmapuri.com';

$id = $_GET['j'] ?? '';
$tpl = __DIR__ . '/jobs/[id].html';
$html = is_file($tpl) ? file_get_contents($tpl) : '';
if ($html === '') {
  http_response_code(404);
  readfile(__DIR__ . '/404.html');
  exit;
}
header('Content-Type: text/html; charset=utf-8');

$job = null;
if (preg_match('/^[a-z0-9-]{3,100}$/', $id)) {
  $ch = curl_init('https://firestore.googleapis.com/v1/projects/' . PROJECT . '/databases/(default)/documents/jobs/' . $id);
  curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 8]);
  $res = curl_exec($ch);
  $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
  curl_close($ch);
  if ($code === 200) {
    $f = json_decode($res, true)['fields'] ?? [];
    $v = fn($k) => $f[$k]['stringValue'] ?? null;
    if ($v('status') === 'approved') $job = ['title' => $v('title'), 'business' => $v('businessName'), 'taluk' => $v('taluk'),
      'type' => $v('jobType'), 'salary' => $v('salary'), 'description' => $v('description')];
  }
}
if (!$job) {
  header('Cache-Control: no-cache');
  echo $html;
  exit;
}

$where = $job['taluk'] === 'Dharmapuri' ? 'Dharmapuri' : "{$job['taluk']}, Dharmapuri";
$title = "{$job['title']} job at {$job['business']}, $where";
$desc = implode(' ', array_filter([
  "{$job['business']} is hiring: {$job['title']} (" . strtolower((string) $job['type']) . ") in $where.",
  $job['salary'] ? "Salary: {$job['salary']}." : null,
  $job['description'],
]));
$desc = trim(preg_replace('/\s+/', ' ', $desc));
if (mb_strlen($desc) > 160) $desc = rtrim(mb_substr($desc, 0, 159)) . '…';
$url = SITE . '/jobs/' . $id;
$image = SITE . '/icon-512.png';

$e = fn($s) => htmlspecialchars((string) $s, ENT_QUOTES, 'UTF-8');
$m = fn($k, $val, $attr = 'name') => "<meta $attr=\"$k\" content=\"{$e($val)}\"/>";
$tags = implode('', [
  "<title>{$e($title)}</title>",
  $m('description', $desc),
  "<link rel=\"canonical\" href=\"{$e($url)}\"/>",
  $m('og:site_name', 'MyDharmapuri', 'property'),
  $m('og:type', 'website', 'property'),
  $m('og:locale', 'en_IN', 'property'),
  $m('og:title', $title, 'property'),
  $m('og:description', $desc, 'property'),
  $m('og:url', $url, 'property'),
  $m('og:image', $image, 'property'),
  $m('twitter:card', 'summary'),
  $m('twitter:title', $title),
  $m('twitter:description', $desc),
  $m('twitter:image', $image),
]);
$html = preg_replace('#<title>.*?</title>#s', '', $html);
$html = preg_replace('#<head>#', '<head>' . $tags, $html, 1);
header('Cache-Control: public, max-age=300');
echo $html;
