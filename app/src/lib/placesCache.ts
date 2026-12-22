import AsyncStorage from '@react-native-async-storage/async-storage';
import { collection, getDocs, query, Timestamp, where, type DocumentData, type Firestore } from 'firebase/firestore';
import type { Place } from './types';

/**
 * Keeps a copy of the approved places on the device so Firestore is asked only for what changed.
 *
 * App: the whole list is saved (AsyncStorage). Each launch, and when the app comes back to the
 * front after a while, only places with `updatedAt` newer than the newest saved one are fetched.
 * Every admin change to a place sets `updatedAt`. Places that are removed or unapproved don't show up in
 * that query, so the full list is reloaded every FULL_EVERY_MS.
 *
 * Website: pages already carry the build snapshot; only places changed since then are saved
 * (localStorage, via AsyncStorage), and the check is skipped if it ran in the last few minutes.
 */

const FULL_EVERY_MS = 3 * 86_400_000;
const APP_KEY = 'md-places-v1';
const WEB_KEY = 'md-places-delta-v1';

/** Firestore document → Place, with timestamps as ISO strings like the bundled snapshot. */
export function toPlace(id: string, data: DocumentData): Place {
  const out: Record<string, unknown> = { id };
  for (const [k, v] of Object.entries(data)) {
    out[k] = v instanceof Timestamp ? v.toDate().toISOString() : v;
  }
  return out as unknown as Place;
}

const millis = (s: unknown) => (typeof s === 'string' ? Date.parse(s) || 0 : 0);

/** The newest `updatedAt` in a list, in ms (0 if none). */
export const newestUpdate = (list: Place[]) =>
  list.reduce((m, p) => Math.max(m, millis((p as { updatedAt?: unknown }).updatedAt)), 0);

/** Places approved or edited after `sinceMs`. */
export async function fetchChangedSince(db: Firestore, sinceMs: number): Promise<Place[]> {
  const snap = await getDocs(query(
    collection(db, 'places'),
    where('status', '==', 'approved'),
    where('updatedAt', '>', Timestamp.fromMillis(sinceMs)),
  ));
  return snap.docs.map((d) => toPlace(d.id, d.data()));
}

export async function fetchAll(db: Firestore): Promise<Place[]> {
  const snap = await getDocs(query(collection(db, 'places'), where('status', '==', 'approved')));
  return snap.docs.map((d) => toPlace(d.id, d.data()));
}

/** Replace places in `base` with `fresh` ones by id, adding new ones. */
export function merge(base: Place[], fresh: Place[]): Place[] {
  if (!fresh.length) return base;
  const byId = new Map(base.map((p) => [p.id, p]));
  for (const p of fresh) byId.set(p.id, p);
  return [...byId.values()];
}

async function read<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown) {
  AsyncStorage.setItem(key, JSON.stringify(value)).catch(() => {}); // Full storage: just don't cache.
}

// ---------- App ----------

interface AppCache { fullAt: number; places: Place[] }

export const loadAppCache = () => read<AppCache>(APP_KEY);

/**
 * Brings `base` up to date: a full reload if the last one is older than FULL_EVERY_MS, otherwise
 * only the changes. Saves and returns the result.
 */
export async function syncApp(db: Firestore, base: Place[], fullAt: number): Promise<AppCache> {
  const result = Date.now() - fullAt > FULL_EVERY_MS
    ? { fullAt: Date.now(), places: await fetchAll(db) }
    : { fullAt, places: merge(base, await fetchChangedSince(db, newestUpdate(base))) };
  write(APP_KEY, result);
  return result;
}

// ---------- Website ----------

interface WebCache { snapshot: string; checkedAt: number; places: Place[] }

const WEB_RECHECK_MS = 5 * 60_000;

/**
 * Places changed since the build snapshot (`snapshotAt`, ISO). Uses the saved changes and asks
 * Firestore only for anything newer, at most every few minutes. A new deploy starts over.
 */
export async function webChanges(db: Firestore, snapshotAt: string): Promise<Place[]> {
  const saved = await read<WebCache>(WEB_KEY);
  const mine = saved && saved.snapshot === snapshotAt ? saved.places : [];
  if (saved && saved.snapshot === snapshotAt && Date.now() - saved.checkedAt < WEB_RECHECK_MS) return mine;
  const since = Math.max(Date.parse(snapshotAt) || 0, newestUpdate(mine));
  const fresh = await fetchChangedSince(db, since);
  const places = merge(mine, fresh);
  write(WEB_KEY, { snapshot: snapshotAt, checkedAt: Date.now(), places });
  return places;
}
