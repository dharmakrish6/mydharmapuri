<?php
// /real-estate/<slug> for listings approved after the last deploy (pages that weren't pre-rendered).
// Reads the listing from Firestore and serves the app's template with its own <title>, description and Open Graph
// tags — including the first property photo — so links shared on WhatsApp, Facebook, etc. show a proper preview.

const PROJECT = 'dharmapuri-directory';
const SITE = 'https://mydharmapuri.com';

$id = $_GET['p'] ?? '';
$tpl = __DIR__ . '/real-estate/[id].html';
$html = is_file($tpl) ? file_get_contents($tpl) : '';
if ($html === '') {
  http_response_code(404);
  readfile(__DIR__ . '/404.html');
  exit;
}
header('Content-Type: text/html; charset=utf-8');

$p = null;
if (preg_match('/^[a-z0-9-]{3,100}$/', $id)) {
  $ch = curl_init('https://firestore.googleapis.com/v1/projects/' . PROJECT . '/databases/(default)/documents/properties/' . $id);
  curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 8]);
  $res = curl_exec($ch);
  $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
  curl_close($ch);
  if ($code === 200) {
    $f = json_decode($res, true)['fields'] ?? [];
    $s = fn($k) => $f[$k]['stringValue'] ?? null;
    if ($s('status') === 'approved') {
      $photos = array_map(fn($v) => $v['stringValue'] ?? '', $f['photos']['arrayValue']['values'] ?? []);
      $p = ['title' => $s('title'), 'deal' => $s('deal'), 'size' => $s('size'), 'locality' => $s('locality'), 'taluk' => $s('taluk'),
        'price' => (int) ($f['price']['integerValue'] ?? 0), 'unit' => $s('priceUnit') ?? 'total', 'negotiable' => $f['negotiable']['booleanValue'] ?? false,
        'description' => $s('description'), 'photo' => $photos[0] ?? null];
    }
  }
}
if (!$p) {
  header('Cache-Control: no-cache');
  echo $html;
  exit;
}

// Same wording as formatPrice() / propertySeo() in the app.
function price_text(int $n, ?string $deal): string {
  if ($deal === 'Rent') return '₹' . number_format($n) . '/month';
  $trim = fn($x) => rtrim(rtrim(number_format($x, 2, '.', ''), '0'), '.');
  if ($n >= 10000000) return '₹' . $trim($n / 10000000) . ' crore';
  if ($n >= 100000) return '₹' . $trim($n / 100000) . ' lakh';
  return '₹' . number_format($n);
}
$price = price_text($p['price'], $p['deal']) . ($p['deal'] === 'Rent' ? '' : (['sqft' => '/sq ft', 'cent' => '/cent', 'acre' => '/acre'][$p['unit']] ?? ''));
$where = $p['taluk'] === 'Dharmapuri' ? 'Dharmapuri' : "{$p['taluk']}, Dharmapuri";
$title = "{$p['title']}, $where – $price";
$desc = "{$p['title']} ({$p['size']}) in {$p['locality']}, $where. Asking $price" . ($p['negotiable'] ? ', negotiable' : '')
  . '. Posted by the owner — no brokers. ' . ($p['description'] ?? '');
$desc = trim(preg_replace('/\s+/', ' ', $desc));
if (mb_strlen($desc) > 160) $desc = rtrim(mb_substr($desc, 0, 159)) . '…';
$url = SITE . '/real-estate/' . $id;
$image = $p['photo'] ?: SITE . '/icon-512.png';

$e = fn($x) => htmlspecialchars((string) $x, ENT_QUOTES, 'UTF-8');
$m = fn($k, $v, $attr = 'name') => "<meta $attr=\"$k\" content=\"{$e($v)}\"/>";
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
  $m('og:image:alt', $p['title'], 'property'),
  $m('twitter:card', $p['photo'] ? 'summary_large_image' : 'summary'),
  $m('twitter:title', $title),
  $m('twitter:description', $desc),
  $m('twitter:image', $image),
]);
$html = preg_replace('#<title>.*?</title>#s', '', $html);
$html = preg_replace('#<head>#', '<head>' . $tags, $html, 1);
header('Cache-Control: public, max-age=300');
echo $html;
