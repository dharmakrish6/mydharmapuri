import { useEffect, useState } from 'react';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from './firebase';

/** Sponsored banner managed in admin (Banners tab): a square image, a title and an optional link. */
export interface SponsoredBanner {
  id: string;
  title: string;
  image: string;
  url: string | null;
  until: string | null;
}

const todayIST = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);

let request: Promise<SponsoredBanner[]> | null = null;

/** Live banners, fetched once per visit (a few Firestore reads) and shared by every ad spot. */
function loadBanners(): Promise<SponsoredBanner[]> {
  if (!db) return Promise.resolve([]);
  request ??= getDocs(query(collection(db, 'banners'), where('active', '==', true)))
    .then((snap) => {
      const today = todayIST();
      return snap.docs
        .map((d) => {
          const x = d.data();
          return { id: d.id, title: String(x.title ?? ''), image: String(x.image ?? ''), url: x.url ?? null, until: x.until ?? null };
        })
        .filter((b) => b.title && b.image && (!b.until || b.until >= today));
    })
    .catch(() => []);
  return request;
}

/** Live banners, or null while they're still loading. */
export function useSponsoredBanners(enabled: boolean) {
  const [banners, setBanners] = useState<SponsoredBanner[] | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    loadBanners().then((list) => alive && setBanners(list));
    return () => {
      alive = false;
    };
  }, [enabled]);
  return banners;
}
