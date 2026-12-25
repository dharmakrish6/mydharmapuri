import { useCallback, useEffect, useState } from 'react';
import { collection, doc, getDoc, getDocs, query, serverTimestamp, Timestamp, updateDoc, where } from 'firebase/firestore';
import { db } from './firebase';
import { useAuth } from './auth';
import { toPlace } from './placesCache';
import type { Place } from './types';

/**
 * Paid business owners. An admin links a listing to the owner's Google e-mail in
 * /placeOwners/{placeId}; that account can then edit the listing's public details and
 * photos (live at once) and read its monthly analytics. Firestore rules enforce all of it.
 */

export const MAX_PHOTOS = 12;

export interface OwnedListing {
  place: Place;
  plan: string;
  /** Last moment of access (ms), or null for no end date. */
  until: number | null;
}

/** Fields an owner may change. */
export type OwnerEdit = Pick<Place, 'name' | 'subcategory' | 'address' | 'phone' | 'description' | 'howToReach' | 'image'> & {
  photos: string[];
};

/** The signed-in user's paid listings, read fresh from Firestore. */
export function useMyListings() {
  const { user } = useAuth();
  const email = user?.email?.toLowerCase() ?? null;
  const [state, setState] = useState<{ listings: OwnedListing[]; loading: boolean; error: string | null }>({ listings: [], loading: true, error: null });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!db || !email) return;
    let cancelled = false;
    const fs = db;
    (async () => {
      const owned = await getDocs(query(collection(fs, 'placeOwners'), where('email', '==', email)));
      const now = Date.now();
      const listings: OwnedListing[] = [];
      for (const o of owned.docs) {
        const data = o.data() as { plan?: string; until?: Timestamp | null };
        const until = data.until ? data.until.toMillis() : null;
        if (until !== null && until < now) continue; // Expired: no access.
        const snap = await getDoc(doc(fs, 'places', o.id));
        if (!snap.exists()) continue;
        listings.push({ place: toPlace(snap.id, snap.data()), plan: data.plan ?? 'paid', until });
      }
      if (!cancelled) setState({ listings, loading: false, error: null });
    })().catch((e) => {
      if (!cancelled) setState({ listings: [], loading: false, error: e instanceof Error ? e.message : String(e) });
    });
    return () => { cancelled = true; };
  }, [email, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  if (!email) return { listings: [] as OwnedListing[], loading: false, error: null, reload };
  return { ...state, reload };
}

const clean = (v: string | null | undefined) => {
  const t = (v ?? '').trim();
  return t ? t : null;
};

/** Saves an owner's changes to their listing. */
export async function saveOwnerEdit(placeId: string, e: OwnerEdit) {
  if (!db) throw new Error('Not connected.');
  await updateDoc(doc(db, 'places', placeId), {
    name: e.name.trim(),
    subcategory: clean(e.subcategory),
    address: clean(e.address),
    phone: clean(e.phone),
    description: clean(e.description),
    howToReach: clean(e.howToReach),
    image: e.image,
    photos: e.photos.slice(0, MAX_PHOTOS),
    updatedAt: serverTimestamp(),
    updatedBy: 'owner',
  });
}

export interface MonthStats { month: string; views: number; calls: number; directions: number; shares: number }

/** The last `count` months (YYYY-MM, IST), oldest first. */
export function recentMonths(count: number): string[] {
  const now = new Date(Date.now() + 330 * 60_000);
  const out: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    out.push(d.toISOString().slice(0, 7));
  }
  return out;
}

/** Monthly views and taps for one listing (each month is one small read). */
export async function loadOwnerStats(placeId: string, months: string[]): Promise<MonthStats[]> {
  if (!db) return [];
  const fs = db;
  return Promise.all(months.map(async (month) => {
    const snap = await getDoc(doc(fs, 'stats', `${placeId}_${month}`));
    const d = (snap.exists() ? snap.data() : {}) as Partial<MonthStats>;
    return { month, views: d.views ?? 0, calls: d.calls ?? 0, directions: d.directions ?? 0, shares: d.shares ?? 0 };
  }));
}
