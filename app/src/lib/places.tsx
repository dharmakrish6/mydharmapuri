import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import seed from '@/data/places.seed.json';
import { db, firebaseConfigured } from './firebase';
import type { CategoryKey, Place } from './types';
import { loadAppCache, merge, syncApp, webChanges } from './placesCache';

const FEATURED_SLOTS = 8;

/**
 * The app keeps its own saved copy of the places and fetches only changes (see placesCache.ts).
 * The website ships the snapshot taken at build time (scripts/sync-places.mjs) and only checks for
 * places changed since then. Redeploy the site to publish removals.
 */
const LIVE = Platform.OS !== 'web';
/** How often the app checks for changed places when it comes back to the front. */
const RESYNC_MS = 15 * 60_000;

/** When the bundled snapshot was taken: the newest `updatedAt` in it. */
const SNAPSHOT_AT = (seed as { updatedAt?: string }[]).reduce((m, p) => (p.updatedAt && p.updatedAt > m ? p.updatedAt : m), '');

export type TrackEvent = 'views' | 'calls' | 'directions' | 'shares';

/** Today and this month in India time, as YYYY-MM-DD / YYYY-MM. */
function istDate() {
  return new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
}

/** Drop the featured pin from places whose sponsorship has ended. */
function withActiveFeatured(list: Place[]): Place[] {
  const today = istDate();
  return list.map((p) =>
    p.featuredRank != null && p.featuredUntil && p.featuredUntil < today
      ? { ...p, featuredRank: null, featuredLabel: null }
      : p,
  );
}

interface PlacesState {
  places: Place[];
  loading: boolean;
  error: string | null;
  /** True when showing bundled data because Firebase isn't configured or is unreachable. */
  offline: boolean;
  byId: (id: string) => Place | undefined;
  /** Featured (pinned/sponsored) first, then the most viewed places. */
  popular: Place[];
  /** Website only: fetch one place missing from the build snapshot (e.g. approved since the last deploy). */
  lookup: (id: string) => void;
  /** Whether `byId(id)` is final — false while a website lookup is still running. */
  resolved: (id: string) => boolean;
  recordView: (id: string) => void;
  /** Count a call / directions / share tap for the monthly analytics (once per session each). */
  track: (id: string, event: Exclude<TrackEvent, 'views'>) => void;
  submitPlace: (input: NewPlaceInput, user: { uid: string; name: string | null; email: string | null }) => Promise<string>;
  /** Ask admins to change details of an existing listing (only the fields that differ are sent). */
  suggestUpdate: (place: Place, changes: Partial<NewPlaceInput>, user: { uid: string; name: string | null; email: string | null }) => Promise<string>;
}

export interface NewPlaceInput {
  category: CategoryKey;
  name: string;
  subcategory: string | null;
  taluk: string;
  address: string;
  phone: string | null;
  description: string | null;
}

const PlacesContext = createContext<PlacesState | null>(null);

export function PlacesProvider({ children }: { children: ReactNode }) {
  // Start from the bundled snapshot so pages render real content immediately
  // (and in the static HTML that search engines read); Firestore replaces it live.
  // `loading` stays true until the live data arrives, so unknown ids aren't redirected early.
  const [places, setPlaces] = useState<Place[]>(() => withActiveFeatured(seed as Place[]));
  const [loading, setLoading] = useState(firebaseConfigured && LIVE);
  // Website lookups of places that aren't in the build snapshot: place, or null when not found.
  const [extra, setExtra] = useState<Record<string, Place | null>>({});
  const [error, setError] = useState<string | null>(null);
  const [offline, setOffline] = useState(!firebaseConfigured);
  const viewed = useRef(new Set<string>());

  // App: show the saved copy (or the bundled snapshot) at once, then fetch only what changed.
  // Checks again when the app returns to the front, at most every RESYNC_MS.
  useEffect(() => {
    if (!db || !LIVE) return;
    const fs = db;
    let current: { fullAt: number; places: Place[] } | null = null;
    let lastSync = 0;
    let running = false;
    let cancelled = false;

    const sync = async () => {
      if (running) return;
      running = true;
      try {
        if (!current) {
          const saved = await loadAppCache();
          current = saved ?? { fullAt: Date.parse(SNAPSHOT_AT) || 0, places: seed as Place[] };
          if (saved && !cancelled) setPlaces(withActiveFeatured(saved.places));
        }
        current = await syncApp(fs, current.places, current.fullAt);
        lastSync = Date.now();
        if (cancelled) return;
        setPlaces(withActiveFeatured(current.places));
        setOffline(false);
        setError(null);
      } catch (err) {
        // Keep showing the saved copy or bundled data so the app stays usable.
        if (!cancelled) {
          setError(err instanceof Error ? err.message : String(err));
          setOffline(true);
        }
      } finally {
        running = false;
        if (!cancelled) setLoading(false);
      }
    };

    sync();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active' && Date.now() - lastSync > RESYNC_MS) sync();
    });
    return () => {
      cancelled = true;
      sub.remove();
    };
  }, []);

  // Website: places approved or edited since the snapshot was built, so new listings show up
  // (and are searchable) before the next deploy. Saved in the browser; usually returns nothing.
  useEffect(() => {
    if (LIVE || !db || !SNAPSHOT_AT) return;
    webChanges(db, SNAPSHOT_AT)
      .then((fresh) => {
        if (fresh.length) setPlaces((prev) => withActiveFeatured(merge(prev, fresh)));
      })
      .catch(() => {}); // Offline or quota: the snapshot is still complete as of the last deploy.
  }, []);

  // Places by ID and by URL slug (page URLs use the slug; old links may still use the ID).
  const index = useMemo(() => {
    const m = new Map<string, Place>();
    for (const p of places) {
      m.set(p.id, p);
      if (p.slug) m.set(p.slug, p);
    }
    return m;
  }, [places]);
  const byId = useCallback((id: string) => index.get(id) ?? extra[id] ?? undefined, [index, extra]);
  const resolved = useCallback((id: string) => LIVE || index.has(id) || id in extra, [index, extra]);

  const lookup = useCallback((id: string) => {
    if (LIVE || !db || index.has(id) || id in extra) return;
    const fs = db;
    getDocs(query(collection(fs, 'places'), where('slug', '==', id), where('status', '==', 'approved'), limit(1)))
      .then(async (found) => (found.empty ? await getDoc(doc(fs, 'places', id)) : found.docs[0]))
      .then((snap) => {
        const data = snap.exists() ? ({ ...(snap.data() as Omit<Place, 'id'>), id: snap.id }) : null;
        setExtra((prev) => ({ ...prev, [id]: data && data.status === 'approved' ? withActiveFeatured([data])[0] : null }));
      })
      .catch(() => setExtra((prev) => ({ ...prev, [id]: null })));
  }, [index, extra]);

  const popular = useMemo(() => {
    const featured = places
      .filter((p) => p.featuredRank != null)
      .sort((a, b) => (a.featuredRank ?? 0) - (b.featuredRank ?? 0));
    const rest = places
      .filter((p) => p.featuredRank == null && p.views > 0)
      .sort((a, b) => b.views - a.views);
    return [...featured, ...rest].slice(0, Math.max(FEATURED_SLOTS, featured.length));
  }, [places]);

  const bumpMonthly = useCallback((id: string, event: TrackEvent) => {
    if (!db || offline) return Promise.resolve();
    const month = istDate().slice(0, 7);
    return setDoc(doc(db, 'stats', `${id}_${month}`), { placeId: id, month, [event]: increment(1) }, { merge: true });
  }, [offline]);

  const recordView = useCallback((id: string) => {
    // Count each place once per app session.
    if (!db || offline || viewed.current.has(id)) return;
    viewed.current.add(id);
    updateDoc(doc(db, 'places', id), { views: increment(1) }).catch(() => viewed.current.delete(id));
    bumpMonthly(id, 'views').catch(() => {});
  }, [offline, bumpMonthly]);

  const track = useCallback((id: string, event: Exclude<TrackEvent, 'views'>) => {
    const key = `${event}:${id}`;
    if (viewed.current.has(key)) return;
    viewed.current.add(key);
    bumpMonthly(id, event).catch(() => viewed.current.delete(key));
  }, [bumpMonthly]);

  const submitPlace = useCallback<PlacesState['submitPlace']>(async (input, user) => {
    if (!db) throw new Error('Submissions need Firebase to be configured.');
    const ref = await addDoc(collection(db, 'places'), {
      ...input,
      type: null,
      brand: null,
      ownership: null,
      howToReach: null,
      image: null,
      status: 'pending',
      views: 0,
      featuredRank: null,
      featuredLabel: null,
      source: 'user',
      submittedBy: user,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  }, []);

  const suggestUpdate = useCallback<PlacesState['suggestUpdate']>(async (place, changes, user) => {
    if (!db) throw new Error('Updates need Firebase to be configured.');
    if (!Object.keys(changes).length) throw new Error('Nothing has changed yet.');
    const ref = await addDoc(collection(db, 'placeUpdates'), {
      placeId: place.id,
      placeName: place.name,
      changes,
      status: 'pending',
      submittedBy: user,
      createdAt: serverTimestamp(),
    });
    return ref.id;
  }, []);

  const value = useMemo(
    () => ({ places, loading, error, offline, byId, popular, lookup, resolved, recordView, track, submitPlace, suggestUpdate }),
    [places, loading, error, offline, byId, popular, lookup, resolved, recordView, track, submitPlace, suggestUpdate],
  );
  return <PlacesContext.Provider value={value}>{children}</PlacesContext.Provider>;
}

export function usePlaces() {
  const ctx = useContext(PlacesContext);
  if (!ctx) throw new Error('usePlaces must be used inside PlacesProvider');
  return ctx;
}
