// Snapshot approved places from Firestore into src/data/places.seed.json before a web build,
// so the statically rendered pages (and the offline fallback) match what admins have published.
// Uses the public web API key: Firestore rules only expose approved places.
// If Firestore can't be reached, the existing snapshot is kept and the build continues.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const seedPath = join(root, 'src', 'data', 'places.seed.json');

function readEnv() {
  const env = { ...process.env };
  try {
    for (const line of readFileSync(join(root, '.env'), 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
      if (m && !(m[1] in process.env)) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  } catch {}
  return env;
}

/** Firestore REST value → plain JSON. */
function decode(v) {
  if ('nullValue' in v) return null;
  if ('stringValue' in v) return v.stringValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('timestampValue' in v) return v.timestampValue;
  if ('arrayValue' in v) return (v.arrayValue.values ?? []).map(decode);
  if ('mapValue' in v) return Object.fromEntries(Object.entries(v.mapValue.fields ?? {}).map(([k, x]) => [k, decode(x)]));
  return null;
}

const KEEP = [
  'slug', 'category', 'name', 'subcategory', 'taluk', 'address', 'phone', 'type', 'brand', 'ownership',
  'description', 'howToReach', 'image', 'status', 'views', 'featuredRank', 'featuredLabel', 'featuredUntil',
];
const ORDER = ['restaurants', 'hotels', 'hospitals', 'sightseeing', 'showrooms', 'colleges', 'schools', 'government_offices', 'services'];

const env = readEnv();
const projectId = env.EXPO_PUBLIC_FIREBASE_PROJECT_ID;
const apiKey = env.EXPO_PUBLIC_FIREBASE_API_KEY;
if (!projectId || !apiKey) {
  console.warn('sync-places: Firebase not configured in app/.env — keeping the existing snapshot.');
  process.exit(0);
}

try {
  const res = await fetch(
    `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents:runQuery?key=${apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'places' }],
          where: { fieldFilter: { field: { fieldPath: 'status' }, op: 'EQUAL', value: { stringValue: 'approved' } } },
        },
      }),
    },
  );
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
  const rows = (await res.json()).filter((r) => r.document);
  if (!rows.length) throw new Error('no approved places returned');

  const places = rows.map(({ document: d }) => {
    const data = decode({ mapValue: { fields: d.fields } });
    const place = { id: d.name.split('/').pop() };
    for (const k of KEEP) place[k] = data[k] ?? (k === 'views' ? 0 : null);
    // Owner gallery photos, only on places that have some (keeps the snapshot small).
    if (Array.isArray(data.photos) && data.photos.length) place.photos = data.photos;
    // Who submitted a place is never shipped in the public bundle.
    place.submittedBy = null;
    place.updatedAt = data.updatedAt ?? d.updateTime;
    return place;
  });
  places.sort((a, b) => ORDER.indexOf(a.category) - ORDER.indexOf(b.category) || a.name.localeCompare(b.name));
  writeFileSync(seedPath, `${JSON.stringify(places, null, 2)}\n`);
  console.log(`sync-places: wrote ${places.length} approved places from Firestore.`);
} catch (err) {
  console.warn(`sync-places: could not read Firestore (${err.message}) — keeping the existing snapshot.`);
}

// ---------- Jobs: open (approved, not expired) posts, for pre-rendered job pages ----------
const jobsPath = join(root, 'src', 'data', 'jobs.seed.json');
const JOB_KEEP = ['title', 'businessName', 'placeId', 'taluk', 'address', 'jobType', 'salary', 'openings', 'description', 'phone', 'status', 'expiresOn'];
try {
  const res = await fetch(
    `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents:runQuery?key=${apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'jobs' }],
          where: { fieldFilter: { field: { fieldPath: 'status' }, op: 'EQUAL', value: { stringValue: 'approved' } } },
        },
      }),
    },
  );
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
  const today = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
  const jobs = (await res.json())
    .filter((r) => r.document)
    .map(({ document: d }) => {
      const data = decode({ mapValue: { fields: d.fields } });
      const job = { id: d.name.split('/').pop() };
      for (const k of JOB_KEEP) job[k] = data[k] ?? null;
      job.postedAt = data.createdAt ?? d.createTime; // who posted it is never shipped
      return job;
    })
    .filter((j) => j.expiresOn >= today)
    .sort((a, b) => b.postedAt.localeCompare(a.postedAt));
  writeFileSync(jobsPath, `${JSON.stringify(jobs, null, 2)}\n`);
  console.log(`sync-places: wrote ${jobs.length} open jobs from Firestore.`);
} catch (err) {
  console.warn(`sync-places: could not read jobs (${err.message}) — keeping the existing snapshot.`);
}

// ---------- Real estate: open (approved, not expired) listings, for pre-rendered pages ----------
const propsPath = join(root, 'src', 'data', 'properties.seed.json');
const PROP_KEEP = ['title', 'propertyType', 'deal', 'taluk', 'locality', 'size', 'price', 'priceUnit', 'negotiable', 'bedrooms',
  'description', 'photos', 'ownerName', 'phone', 'mapLink', 'status', 'expiresOn'];
try {
  const res = await fetch(
    `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents:runQuery?key=${apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'properties' }],
          where: { fieldFilter: { field: { fieldPath: 'status' }, op: 'EQUAL', value: { stringValue: 'approved' } } },
        },
      }),
    },
  );
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
  const today = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
  const items = (await res.json())
    .filter((r) => r.document)
    .map(({ document: d }) => {
      const data = decode({ mapValue: { fields: d.fields } });
      const item = { id: d.name.split('/').pop() };
      for (const k of PROP_KEEP) item[k] = data[k] ?? (k === 'photos' ? [] : null);
      item.postedAt = data.createdAt ?? d.createTime; // the poster's account is never shipped
      return item;
    })
    .filter((p) => p.expiresOn >= today)
    .sort((a, b) => b.postedAt.localeCompare(a.postedAt));
  writeFileSync(propsPath, `${JSON.stringify(items, null, 2)}\n`);
  console.log(`sync-places: wrote ${items.length} open property listings from Firestore.`);
} catch (err) {
  console.warn(`sync-places: could not read properties (${err.message}) — keeping the existing snapshot.`);
}
