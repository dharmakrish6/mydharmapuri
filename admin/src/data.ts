import { useEffect, useMemo, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  documentId,
  getDocs,
  getDocsFromCache,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  Timestamp,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { db } from './firebase';
import { SERVICE_TYPES } from './types';
import type { OwnerPlan, PlaceOwner, SearchLog, UserProfile } from './types';
import type { Banner, BannerDraft, Payment, Place, PlaceDraft, PlaceUpdate, Job, JobStatus, Property, PropertyStatus, PlaceStats, PlaceStatus, StatKey, TrafficDay } from './types';

// ---------- Dates (all in India time) ----------

/** Today as YYYY-MM-DD in IST. */
export const todayIST = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
/** The IST day (YYYY-MM-DD) a Firestore timestamp falls on. */
export const dayIST = (t: Timestamp | null | undefined) =>
  t ? new Date(t.toMillis() + 330 * 60_000).toISOString().slice(0, 10) : null;
/** todayIST() that moves on at midnight while the page stays open. */
export function useToday() {
  const [today, setToday] = useState(todayIST);
  useEffect(() => {
    const timer = setInterval(() => setToday(todayIST()), 30_000);
    return () => clearInterval(timer);
  }, []);
  return today;
}
/** This month as YYYY-MM in IST. */
export const thisMonth = () => todayIST().slice(0, 7);

export function shiftMonth(month: string, delta: number) {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return d.toISOString().slice(0, 7);
}

/** The `count` months ending at `end`, oldest first. */
export const monthsEnding = (end: string, count: number) =>
  Array.from({ length: count }, (_, i) => shiftMonth(end, i - count + 1));

export function monthLabel(month: string, style: 'long' | 'short' = 'long') {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleString('en-IN', {
    month: style, year: style === 'long' ? 'numeric' : '2-digit', timeZone: 'UTC',
  });
}

/** Whether a place's sponsorship covers any day of `month`. ("-31" sorts after every real day.) */
export function featuredInMonth(p: Place, month: string) {
  if (p.featuredRank == null) return false;
  if (p.featuredFrom && p.featuredFrom > `${month}-31`) return false;
  if (p.featuredUntil && p.featuredUntil < `${month}-01`) return false;
  return true;
}

export const featureExpired = (p: Place) => !!p.featuredUntil && p.featuredUntil < todayIST();

/** YYYY-MM-DD → "12 Nov 2026". */
export function fmtDate(date: string | null | undefined) {
  if (!date) return null;
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

export const rupees = (n: number) => `₹${n.toLocaleString('en-IN')}`;

export const statTotal = (s: Partial<Record<StatKey, number>> | undefined) =>
  (s?.views ?? 0) + (s?.calls ?? 0) + (s?.directions ?? 0) + (s?.shares ?? 0);

/** Live list of every place (all statuses). Admin-only by Firestore rules. */
// ---------- Page URLs (slugs) ----------

/** Latest places seen by usePlaces(), used to keep slugs unique. */
let known: Place[] = [];

const slugify = (s: string) =>
  s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);

/** "Bright RO Systems" → "bright-ro-systems" (or "-harur", "-2" … if taken). Same rules as backend/scripts/backfill-slugs.mjs. */
function newSlug(name: string, taluk: string, ownId?: string) {
  const taken = new Set(known.filter((p) => p.id !== ownId).flatMap((p) => [p.id, p.slug].filter(Boolean) as string[]));
  const base = slugify(name) || 'place';
  const t = slugify(taluk);
  for (const s of [base, t && `${base}-${t}`]) if (s && !taken.has(s)) return s;
  for (let n = 2; ; n++) if (!taken.has(`${base}-${n}`)) return `${base}-${n}`;
}

/** The slug a place should have: its existing one, else a new one from its name. */
const slugFor = (id: string, name: string, taluk: string) => known.find((p) => p.id === id)?.slug || newSlug(name, taluk, id);

export const SITE = 'https://mydharmapuri.com';
export const sitePath = (p: Pick<Place, 'id' | 'slug'>) => `/place/${p.slug || p.id}`;

export function usePlaces() {
  const [places, setPlaces] = useState<Place[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!db) return;
    return onSnapshot(
      collection(db, 'places'),
      (snap) => {
        known = snap.docs.map((d) => ({ ...(d.data() as Omit<Place, 'id'>), id: d.id }));
        setPlaces(known);
        setLoading(false);
      },
      (err) => {
        setError(err.message);
        setLoading(false);
      },
    );
  }, []);

  return { places, loading, error };
}

/** Urban service types to choose from: the built-in list plus any in use on approved places. */
export function serviceTypes(): string[] {
  const used = known.filter((p) => p.category === 'services' && p.status === 'approved' && p.subcategory).map((p) => p.subcategory!);
  return [...new Set([...SERVICE_TYPES, ...used])];
}

function clean(draft: PlaceDraft) {
  const t = (v: string | null) => (v && v.trim() ? v.trim() : null);
  return {
    ...draft,
    name: draft.name.trim(),
    image: draft.image?.url.trim()
      ? { url: draft.image.url.trim(), credit: draft.image.credit.trim(), license: draft.image.license.trim(), sourcePage: draft.image.sourcePage.trim() }
      : null,
    subcategory: t(draft.subcategory),
    address: t(draft.address),
    phone: t(draft.phone),
    type: t(draft.type),
    brand: t(draft.brand),
    ownership: t(draft.ownership),
    description: t(draft.description),
    howToReach: t(draft.howToReach),
    featuredLabel: draft.featuredRank == null ? null : t(draft.featuredLabel),
    featuredFee: draft.featuredRank == null || !draft.featuredFee ? null : draft.featuredFee,
    featuredFrom: draft.featuredRank == null ? null : t(draft.featuredFrom),
    featuredUntil: draft.featuredRank == null ? null : t(draft.featuredUntil),
  };
}

export async function createPlace(draft: PlaceDraft) {
  await addDoc(collection(db!, 'places'), {
    ...clean(draft),
    slug: newSlug(draft.name.trim(), draft.taluk),
    views: 0,
    source: 'admin',
    submittedBy: null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

/** Stamps the approval time when a place that wasn't live becomes approved (later edits keep the original). */
const approvalStamp = (id: string, status: PlaceStatus) =>
  status === 'approved' && known.find((p) => p.id === id)?.status !== 'approved' ? { approvedAt: serverTimestamp() } : {};

export async function updatePlace(id: string, draft: PlaceDraft) {
  await updateDoc(doc(db!, 'places', id), { ...clean(draft), slug: slugFor(id, draft.name.trim(), draft.taluk), ...approvalStamp(id, draft.status), updatedAt: serverTimestamp() });
}

export async function setStatus(id: string, status: PlaceStatus) {
  const p = known.find((x) => x.id === id);
  await updateDoc(doc(db!, 'places', id), {
    status,
    ...approvalStamp(id, status),
    ...(p && !p.slug && { slug: newSlug(p.name, p.taluk, id) }), // user submissions get their URL on review
    updatedAt: serverTimestamp(),
  });
}

export async function removePlace(id: string) {
  await deleteDoc(doc(db!, 'places', id));
}

// ---------- Featured ----------

/** Rewrite featured positions as 1..n in the given order. */
export async function reorderFeatured(ordered: Place[]) {
  const batch = writeBatch(db!);
  ordered.forEach((p, i) => {
    if (p.featuredRank !== i + 1) batch.update(doc(db!, 'places', p.id), { featuredRank: i + 1, updatedAt: serverTimestamp() });
  });
  await batch.commit();
}

export async function unfeature(id: string) {
  await updateDoc(doc(db!, 'places', id), {
    featuredRank: null, featuredLabel: null, featuredFee: null, featuredFrom: null, featuredUntil: null,
    updatedAt: serverTimestamp(),
  });
}

// ---------- Analytics ----------

/** Live monthly counters for the given months (max 30). */
export function useStats(months: string[]) {
  const key = months.join(',');
  const [result, setResult] = useState<{ key: string; stats: PlaceStats[]; error: string | null }>({ key: '', stats: [], error: null });

  useEffect(() => {
    if (!db || !key) return;
    return onSnapshot(
      query(collection(db, 'stats'), where('month', 'in', key.split(','))),
      (snap) => setResult({ key, stats: snap.docs.map((d) => ({ ...(d.data() as Omit<PlaceStats, 'id'>), id: d.id })), error: null }),
      (err) => setResult({ key, stats: [], error: err.message }),
    );
  }, [key]);

  const fresh = result.key === key;
  return { stats: fresh ? result.stats : [], loading: !fresh, error: fresh ? result.error : null };
}

/** Every monthly counter for one place (live). */
export function usePlaceStats(placeId: string) {
  const [result, setResult] = useState<{ id: string; stats: PlaceStats[]; error: string | null }>({ id: '', stats: [], error: null });
  useEffect(() => {
    if (!db) return;
    return onSnapshot(
      query(collection(db, 'stats'), where('placeId', '==', placeId)),
      (snap) => setResult({ id: placeId, stats: snap.docs.map((d) => ({ ...(d.data() as Omit<PlaceStats, 'id'>), id: d.id })), error: null }),
      (err) => setResult({ id: placeId, stats: [], error: err.message }),
    );
  }, [placeId]);
  const fresh = result.id === placeId;
  return { stats: fresh ? result.stats : [], loading: !fresh, error: fresh ? result.error : null };
}

/** Live site-wide visit counters for every day of `month` (YYYY-MM). */
export function useTraffic(month: string) {
  const [result, setResult] = useState<{ month: string; days: TrafficDay[]; error: string | null }>({ month: '', days: [], error: null });
  useEffect(() => {
    if (!db) return;
    return onSnapshot(
      query(collection(db, 'traffic'), where(documentId(), '>=', `${month}-01`), where(documentId(), '<=', `${month}-31`)),
      (snap) => setResult({ month, days: snap.docs.map((d) => ({ ...(d.data() as Omit<TrafficDay, 'id'>), id: d.id })), error: null }),
      (err) => setResult({ month, days: [], error: err.message }),
    );
  }, [month]);
  const fresh = result.month === month;
  return { days: fresh ? result.days : [], loading: !fresh, error: fresh ? result.error : null };
}

/** Page views + visitors summed over days. */
export function trafficTotals(days: TrafficDay[]) {
  const t = { webViews: 0, webVisits: 0, appViews: 0, appVisits: 0 };
  for (const d of days) {
    t.webViews += d.webViews ?? 0;
    t.webVisits += d.webVisits ?? 0;
    t.appViews += d.appViews ?? 0;
    t.appVisits += d.appVisits ?? 0;
  }
  return { ...t, views: t.webViews + t.appViews, visits: t.webVisits + t.appVisits };
}

// ---------- Payments ----------

export function usePayments() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!db) return;
    return onSnapshot(
      collection(db, 'payments'),
      (snap) => setPayments(snap.docs.map((d) => ({ ...(d.data() as Omit<Payment, 'id'>), id: d.id }))),
      (err) => setError(err.message),
    );
  }, []);
  return { payments, error };
}

export async function recordPayment(
  place: Pick<Place, 'id' | 'name'>,
  month: string,
  input: { amount: number; method: string; paidOn: string; note: string | null },
  recordedBy: string | null,
) {
  await setDoc(doc(db!, 'payments', `${place.id}_${month}`), {
    placeId: place.id,
    placeName: place.name,
    month,
    amount: input.amount,
    method: input.method,
    paidOn: input.paidOn,
    note: input.note?.trim() || null,
    recordedBy,
    createdAt: serverTimestamp(),
  });
}

export async function removePayment(id: string) {
  await deleteDoc(doc(db!, 'payments', id));
}

// ---------- Jobs ----------

/** Every job post (any status), live. */
export function useJobs() {
  const [state, setState] = useState<{ jobs: Job[]; loading: boolean; error: string | null }>({ jobs: [], loading: true, error: null });
  useEffect(() => {
    if (!db) return;
    return onSnapshot(
      collection(db, 'jobs'),
      (snap) => setState({ jobs: snap.docs.map((d) => ({ ...(d.data() as Omit<Job, 'id'>), id: d.id })), loading: false, error: null }),
      (err) => setState({ jobs: [], loading: false, error: err.message }),
    );
  }, []);
  return state;
}

export async function setJobStatus(id: string, status: JobStatus) {
  await updateDoc(doc(db!, 'jobs', id), { status, updatedAt: serverTimestamp() });
}

/** Keep a post up for `days` more days from today. */
export async function extendJob(id: string, days = 30) {
  const until = new Date(Date.now() + 330 * 60_000 + days * 86_400_000).toISOString().slice(0, 10);
  await updateDoc(doc(db!, 'jobs', id), { expiresOn: until, updatedAt: serverTimestamp() });
}

export async function removeJob(id: string) {
  await deleteDoc(doc(db!, 'jobs', id));
}

// ---------- Real estate ----------

/** Every property listing (any status), live. */
export function useProperties() {
  const [state, setState] = useState<{ items: Property[]; loading: boolean; error: string | null }>({ items: [], loading: true, error: null });
  useEffect(() => {
    if (!db) return;
    return onSnapshot(
      collection(db, 'properties'),
      (snap) => setState({ items: snap.docs.map((d) => { const p = d.data() as Omit<Property, 'id'>; return { ...p, photos: p.photos ?? [], id: d.id }; }), loading: false, error: null }),
      (err) => setState({ items: [], loading: false, error: err.message }),
    );
  }, []);
  return state;
}

export async function setPropertyStatus(id: string, status: PropertyStatus) {
  await updateDoc(doc(db!, 'properties', id), { status, updatedAt: serverTimestamp() });
}

export async function extendProperty(id: string, days = 60) {
  const until = new Date(Date.now() + 330 * 60_000 + days * 86_400_000).toISOString().slice(0, 10);
  await updateDoc(doc(db!, 'properties', id), { expiresOn: until, updatedAt: serverTimestamp() });
}

export async function removeProperty(id: string) {
  await deleteDoc(doc(db!, 'properties', id));
}

/** ₹45 lakh · ₹2,500/sq ft · ₹3 lakh/cent · ₹8,000/month (same as the app). */
export function formatPrice(p: { price: number; deal: 'Sale' | 'Rent'; priceUnit?: string | null }) {
  if (p.deal === 'Rent') return `₹${p.price.toLocaleString('en-IN')}/month`;
  const trim = (n: number) => n.toFixed(2).replace(/\.?0+$/, '');
  const amount = p.price >= 1e7 ? `₹${trim(p.price / 1e7)} crore` : p.price >= 1e5 ? `₹${trim(p.price / 1e5)} lakh` : `₹${p.price.toLocaleString('en-IN')}`;
  return amount + ({ sqft: '/sq ft', cent: '/cent', acre: '/acre' }[p.priceUnit ?? ''] ?? '');
}

// ---------- Sponsored banners ----------

/** Every banner (live or not), newest first. */
export function useBanners() {
  const [state, setState] = useState<{ banners: Banner[]; loading: boolean; error: string | null }>({ banners: [], loading: true, error: null });
  useEffect(() => {
    if (!db) return;
    return onSnapshot(
      collection(db, 'banners'),
      (snap) => setState({
        banners: snap.docs
          .map((d) => ({ ...(d.data() as Omit<Banner, 'id'>), id: d.id }))
          .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0)),
        loading: false,
        error: null,
      }),
      (err) => setState({ banners: [], loading: false, error: err.message }),
    );
  }, []);
  return state;
}

/** "example.com/offer" → "https://example.com/offer"; empty → null. Throws on anything that isn't a web address. */
export function normalizeUrl(raw: string): string | null {
  const v = raw.trim();
  if (!v) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(v) ? v : `https://${v}`;
  let u: URL;
  try {
    u = new URL(withScheme);
  } catch {
    throw new Error('The link is not a valid web address.');
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') throw new Error('The link must start with https:// or http://');
  return u.toString();
}

function cleanBanner(d: BannerDraft) {
  const title = d.title.trim();
  if (!title) throw new Error('Add a title.');
  if (!d.image.trim()) throw new Error('Add a square image.');
  return { title, image: d.image.trim(), url: normalizeUrl(d.url ?? ''), active: d.active, until: d.until || null };
}

export async function createBanner(d: BannerDraft) {
  await addDoc(collection(db!, 'banners'), { ...cleanBanner(d), createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
}

export async function updateBanner(id: string, d: BannerDraft) {
  await updateDoc(doc(db!, 'banners', id), { ...cleanBanner(d), updatedAt: serverTimestamp() });
}

export async function setBannerActive(id: string, active: boolean) {
  await updateDoc(doc(db!, 'banners', id), { active, updatedAt: serverTimestamp() });
}

export async function removeBanner(id: string) {
  await deleteDoc(doc(db!, 'banners', id));
}

/** Whether a banner shows on the website today. */
export const bannerLive = (b: Banner) => b.active && (!b.until || b.until >= todayIST());

// ---------- Suggested updates to listings ----------

/** Users' suggested changes to existing listings, oldest first. */
export function usePlaceUpdates() {
  const [state, setState] = useState<{ updates: PlaceUpdate[]; error: string | null }>({ updates: [], error: null });
  useEffect(() => {
    if (!db) return;
    return onSnapshot(
      collection(db, 'placeUpdates'),
      (snap) => setState({
        updates: snap.docs
          .map((d) => ({ ...(d.data() as Omit<PlaceUpdate, 'id'>), id: d.id }))
          .sort((a, b) => (a.createdAt?.toMillis() ?? 0) - (b.createdAt?.toMillis() ?? 0)),
        error: null,
      }),
      (err) => setState({ updates: [], error: err.message }),
    );
  }, []);
  return state;
}

/** Copies the suggested values onto the listing (its page URL stays the same) and removes the request. */
export async function applyPlaceUpdate(u: PlaceUpdate) {
  const batch = writeBatch(db!);
  batch.update(doc(db!, 'places', u.placeId), { ...u.changes, updatedAt: serverTimestamp() });
  batch.delete(doc(db!, 'placeUpdates', u.id));
  await batch.commit();
}

export async function dismissPlaceUpdate(id: string) {
  await deleteDoc(doc(db!, 'placeUpdates', id));
}

// ---------- App users (Android app sign-ins) ----------

type Cached<T> = { items: T[]; loading: boolean; error: string | null; refresh: () => void };

/**
 * Loads a collection that only grows or changes with a timestamp field: what is already in the
 * browser's Firestore cache costs nothing, and only documents newer than the newest cached one
 * are fetched from the server. `since` limits how far back to keep (ms ago), if set.
 */
function useCachedCollection<T extends { id: string }>(name: string, field: 'createdAt' | 'updatedAt', since?: number): Cached<T> {
  const [state, setState] = useState<Omit<Cached<T>, 'refresh'>>({ items: [], loading: true, error: null });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!db) return;
    let cancelled = false;
    const col = collection(db, name);
    const floor = since ? Timestamp.fromMillis(Date.now() - since) : null;
    const toItem = (d: QueryDocumentSnapshot) => ({ ...(d.data() as Omit<T, 'id'>), id: d.id }) as T;
    const newest = (list: T[]) =>
      list.reduce<Timestamp | null>((m, x) => {
        const t = (x as Record<string, unknown>)[field] as Timestamp | undefined;
        return t && (!m || t.toMillis() > m.toMillis()) ? t : m;
      }, null);
    (async () => {
      let cached: T[] = [];
      try {
        const q = floor ? query(col, where(field, '>=', floor)) : col;
        cached = (await getDocsFromCache(q)).docs.map(toItem);
        if (!cancelled && cached.length) setState({ items: cached, loading: true, error: null });
      } catch { /* nothing cached yet */ }
      try {
        const after = newest(cached) ?? floor;
        const fresh = (await getDocs(after ? query(col, where(field, '>', after)) : col)).docs.map(toItem);
        const byId = new Map(cached.map((x) => [x.id, x]));
        for (const x of fresh) byId.set(x.id, x);
        if (!cancelled) setState({ items: [...byId.values()], loading: false, error: null });
      } catch (e) {
        if (!cancelled) setState({ items: cached, loading: false, error: e instanceof Error ? e.message : String(e) });
      }
    })();
    return () => { cancelled = true; };
  }, [name, field, since, tick]);
  return { ...state, refresh: () => setTick((t) => t + 1) };
}

/** App user profiles; only new or changed profiles are downloaded after the first load. */
export function useUserProfiles() {
  const { items, loading, error, refresh } = useCachedCollection<UserProfile>('userProfiles', 'updatedAt');
  return { users: items, loading, error, refresh };
}

/** Searches from the last 180 days, newest first; only new searches are downloaded after the first load. */
export function useSearchLogs() {
  const { items, loading, error, refresh } = useCachedCollection<SearchLog>('searchLogs', 'createdAt', 180 * 86_400_000);
  const logs = useMemo(
    () => [...items].sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0)),
    [items],
  );
  return { logs, loading, error, refresh };
}

// ---------- Paid owners ----------

/** Every paid owner record (a handful of documents). */
export function usePlaceOwners() {
  const [state, setState] = useState<{ owners: Map<string, PlaceOwner>; error: string | null }>({ owners: new Map(), error: null });
  useEffect(() => {
    if (!db) return;
    return onSnapshot(
      collection(db, 'placeOwners'),
      (snap) => setState({ owners: new Map(snap.docs.map((d) => [d.id, { ...(d.data() as Omit<PlaceOwner, 'id'>), id: d.id }])), error: null }),
      (err) => setState({ owners: new Map(), error: err.message }),
    );
  }, []);
  return state;
}

/** Whether the owner can sign in and manage the listing right now. */
export const ownerActive = (o: PlaceOwner | undefined) => !!o && (!o.until || o.until.toMillis() > Date.now());

/** Gives (or updates) owner access. `untilDay` is the last day (YYYY-MM-DD, IST), or '' for no end. */
export async function savePlaceOwner(place: Place, d: { email: string; plan: OwnerPlan; untilDay: string }, isNew: boolean) {
  const until = d.untilDay ? Timestamp.fromMillis(Date.parse(`${d.untilDay}T23:59:59+05:30`)) : null;
  await setDoc(doc(db!, 'placeOwners', place.id), {
    email: d.email.trim().toLowerCase(),
    plan: d.plan,
    until,
    placeName: place.name,
    updatedAt: serverTimestamp(),
    ...(isNew ? { createdAt: serverTimestamp() } : {}),
  }, { merge: true });
}

export async function removePlaceOwner(placeId: string) {
  await deleteDoc(doc(db!, 'placeOwners', placeId));
}

/** Removes one gallery photo (admin moderation). */
export async function removePlacePhoto(place: Place, url: string) {
  await updateDoc(doc(db!, 'places', place.id), { photos: (place.photos ?? []).filter((p) => p !== url), updatedAt: serverTimestamp() });
}
