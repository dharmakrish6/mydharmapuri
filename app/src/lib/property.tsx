import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';
import { collection, doc, getDoc, getDocs, onSnapshot, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore';
import seed from '@/data/properties.seed.json';
import { db } from './firebase';

/**
 * Real estate posted directly by owners (no brokers): /properties/{slug}. The document ID is the readable URL
 * (mydharmapuri.com/real-estate/3-bhk-house-for-sale-in-collectorate-x7k2). Posts start "pending"; admins approve.
 */

export const PROPERTY_TYPES = ['House', 'Plot / Site', 'Agricultural land', 'Apartment', 'Commercial'] as const;
export type PropertyType = (typeof PROPERTY_TYPES)[number];
export const DEALS = ['Sale', 'Rent'] as const;
export type Deal = (typeof DEALS)[number];
export type PropertyStatus = 'pending' | 'approved' | 'rejected' | 'sold';
/** What the asking price is for: the whole property, or a rate per sq ft / cent / acre (sale only). */
export const PRICE_UNITS = [
  { key: 'total', label: 'Total price' },
  { key: 'sqft', label: 'Per sq ft' },
  { key: 'cent', label: 'Per cent' },
  { key: 'acre', label: 'Per acre' },
] as const;
export type PriceUnit = (typeof PRICE_UNITS)[number]['key'];
export const MAX_PHOTOS = 8;

export interface Property {
  id: string;
  title: string;
  propertyType: PropertyType;
  deal: Deal;
  taluk: string;
  /** Area / street, e.g. "Collectorate, near Bus Stand". */
  locality: string;
  /** Plot or built-up size as typed, e.g. "1200 sq ft", "2.5 acres". */
  size: string;
  /** Asking price in rupees: per month for rent; for sale, the total or a rate per `priceUnit`. */
  price: number;
  /** Missing on older listings, which are all total prices. */
  priceUnit?: PriceUnit | null;
  negotiable: boolean;
  bedrooms: number | null;
  /** Optional notes from the owner. */
  description: string | null;
  photos: string[];
  ownerName: string;
  phone: string;
  /** Optional Google Maps link to the exact spot. */
  mapLink: string | null;
  status: PropertyStatus;
  expiresOn: string;
  postedAt: string;
  postedBy?: { uid: string; name: string | null; email: string | null } | null;
}

export type NewPropertyInput = Omit<Property, 'id' | 'title' | 'status' | 'expiresOn' | 'postedAt' | 'postedBy'>;

const LIVE = Platform.OS !== 'web';
const POST_DAYS = 60;

const todayIST = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
const isOpen = (p: Property) => p.status === 'approved' && p.expiresOn >= todayIST();
const newestFirst = (a: Property, b: Property) => b.postedAt.localeCompare(a.postedAt);
const slugify = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

/** "3 BHK house for sale in Collectorate", "Plot / site for sale in Harur". */
export function propertyTitle(p: Pick<Property, 'propertyType' | 'deal' | 'bedrooms' | 'locality' | 'taluk'>) {
  const bhk = p.bedrooms && (p.propertyType === 'House' || p.propertyType === 'Apartment') ? `${p.bedrooms} BHK ` : '';
  // "kullanur" → "Kullanur" (leave words the owner already capitalised, e.g. "DTCP").
  const where = (p.locality.split(',')[0].trim() || p.taluk).replace(/\b[a-z]/g, (ch) => ch.toUpperCase());
  return `${bhk}${p.propertyType} for ${p.deal.toLowerCase()} in ${where}`.replace(/^./, (c) => c.toUpperCase());
}

/** ₹45 lakh · ₹1.25 crore · ₹95,000. */
export function rupees(n: number) {
  const trim = (x: number) => x.toFixed(2).replace(/\.?0+$/, '');
  if (n >= 1e7) return `₹${trim(n / 1e7)} crore`;
  if (n >= 1e5) return `₹${trim(n / 1e5)} lakh`;
  return `₹${Math.round(n).toLocaleString('en-IN')}`;
}

const UNIT_SUFFIX: Record<PriceUnit, string> = { total: '', sqft: '/sq ft', cent: '/cent', acre: '/acre' };

/** The asking price as shown: ₹45 lakh · ₹2,500/sq ft · ₹3 lakh/cent · ₹8,000/month. */
export function formatPrice(p: Pick<Property, 'price' | 'deal' | 'priceUnit'>) {
  if (p.deal === 'Rent') return `₹${p.price.toLocaleString('en-IN')}/month`;
  return `${rupees(p.price)}${UNIT_SUFFIX[p.priceUnit ?? 'total']}`;
}

// Area units in sq ft, for turning a rate into a total.
const SQFT_PER: Record<Exclude<PriceUnit, 'total'>, number> = { sqft: 1, cent: 435.6, acre: 43_560 };

/** Reads an area such as "1200 sq ft", "3 cents", "2.5 acres" from the size text, in sq ft. */
export function sizeInSqft(size: string): number | null {
  const text = size.toLowerCase().replace(/,/g, '');
  const m = text.match(/(\d+(?:\.\d+)?)\s*(sq\.?\s*ft|sqft|sft|square\s*f(?:ee|oo)t|cents?|acres?)/);
  if (!m) {
    // Plot dimensions in feet: "30x40", "30 × 40 ft".
    const d = text.match(/(\d+(?:\.\d+)?)\s*[x×*]\s*(\d+(?:\.\d+)?)/);
    return d ? parseFloat(d[1]) * parseFloat(d[2]) : null;
  }
  const n = parseFloat(m[1]);
  const unit = m[2].startsWith('cent') ? 'cent' : m[2].startsWith('acre') ? 'acre' : 'sqft';
  return n * SQFT_PER[unit];
}

/** For a rate (per sq ft / cent / acre), the total it comes to for this size, when the size can be read. */
export function estimatedTotal(p: Pick<Property, 'price' | 'deal' | 'priceUnit' | 'size'>): number | null {
  const unit = p.priceUnit ?? 'total';
  if (p.deal === 'Rent' || unit === 'total') return null;
  const sqft = sizeInSqft(p.size);
  return sqft ? Math.round((sqft / SQFT_PER[unit]) * p.price) : null;
}

/** A number to sort listings by price: the total, or the estimated total for a rate. */
export function comparablePrice(p: Pick<Property, 'price' | 'deal' | 'priceUnit' | 'size'>) {
  return estimatedTotal(p) ?? p.price;
}

function fromDoc(id: string, data: Record<string, unknown>): Property {
  const ts = data.createdAt as { toDate?: () => Date } | string | null | undefined;
  const postedAt = typeof ts === 'string' ? ts : ts?.toDate ? ts.toDate().toISOString() : new Date().toISOString();
  const p = data as Omit<Property, 'id' | 'postedAt'>;
  return { ...p, photos: Array.isArray(p.photos) ? p.photos : [], id, postedAt };
}

interface PropertyState {
  properties: Property[];
  loading: boolean;
  refresh: () => void;
  byId: (id: string) => Property | undefined;
  lookup: (id: string) => void;
  resolved: (id: string) => boolean;
  postProperty: (input: NewPropertyInput, user: { uid: string; name: string | null; email: string | null }) => Promise<string>;
  markSold: (id: string) => Promise<void>;
}

const PropertyContext = createContext<PropertyState | null>(null);

export function PropertyProvider({ children }: { children: ReactNode }) {
  const [properties, setProperties] = useState<Property[]>(() => (seed as Property[]).filter(isOpen).sort(newestFirst));
  const [loading, setLoading] = useState(LIVE && !!db);
  const [extra, setExtra] = useState<Record<string, Property | null>>({});
  const fetched = useRef(false);

  useEffect(() => {
    if (!LIVE || !db) return;
    return onSnapshot(
      query(collection(db, 'properties'), where('status', '==', 'approved')),
      (snap) => {
        setProperties(snap.docs.map((d) => fromDoc(d.id, d.data())).filter(isOpen).sort(newestFirst));
        setLoading(false);
      },
      () => setLoading(false),
    );
  }, []);

  /** Website: fetch current listings once (the bundled snapshot may be older). */
  const refresh = useCallback(() => {
    if (LIVE || !db || fetched.current) return;
    fetched.current = true;
    setLoading(true);
    getDocs(query(collection(db, 'properties'), where('status', '==', 'approved')))
      .then((snap) => setProperties(snap.docs.map((d) => fromDoc(d.id, d.data())).filter(isOpen).sort(newestFirst)))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const index = useMemo(() => new Map(properties.map((p) => [p.id, p])), [properties]);
  const byId = useCallback((id: string) => index.get(id) ?? extra[id] ?? undefined, [index, extra]);
  const resolved = useCallback((id: string) => index.has(id) || id in extra, [index, extra]);
  const lookup = useCallback((id: string) => {
    if (!db || index.has(id) || id in extra) return;
    getDoc(doc(db, 'properties', id))
      .then((snap) => setExtra((prev) => ({ ...prev, [id]: snap.exists() ? fromDoc(snap.id, snap.data()) : null })))
      .catch(() => setExtra((prev) => ({ ...prev, [id]: null })));
  }, [index, extra]);

  const postProperty = useCallback<PropertyState['postProperty']>(async (input, user) => {
    if (!db) throw new Error('Posting needs Firebase to be configured.');
    const title = propertyTitle(input);
    const id = `${slugify(title).slice(0, 70).replace(/-+$/, '')}-${Math.random().toString(36).slice(2, 6)}`;
    const expires = new Date(Date.now() + 330 * 60_000 + POST_DAYS * 86_400_000).toISOString().slice(0, 10);
    await setDoc(doc(db, 'properties', id), {
      ...input,
      title,
      status: 'pending',
      expiresOn: expires,
      postedBy: user,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  }, []);

  const markSold = useCallback(async (id: string) => {
    if (!db) return;
    await updateDoc(doc(db, 'properties', id), { status: 'sold', updatedAt: serverTimestamp() });
    setExtra((prev) => (prev[id] ? { ...prev, [id]: { ...prev[id]!, status: 'sold' } } : prev));
  }, []);

  const value = useMemo(
    () => ({ properties, loading, refresh, byId, lookup, resolved, postProperty, markSold }),
    [properties, loading, refresh, byId, lookup, resolved, postProperty, markSold],
  );
  return <PropertyContext.Provider value={value}>{children}</PropertyContext.Provider>;
}

export function useProperties() {
  const ctx = useContext(PropertyContext);
  if (!ctx) throw new Error('useProperties must be used inside <PropertyProvider>');
  return ctx;
}

/** The signed-in owner's own listings (any status), live. */
export function useMyProperties(uid: string | undefined) {
  const [state, setState] = useState<{ uid?: string; items: Property[] }>({ items: [] });
  useEffect(() => {
    if (!db || !uid) return;
    return onSnapshot(
      query(collection(db, 'properties'), where('postedBy.uid', '==', uid)),
      (snap) => setState({ uid, items: snap.docs.map((d) => fromDoc(d.id, d.data())).sort(newestFirst) }),
      () => setState({ uid, items: [] }),
    );
  }, [uid]);
  return { items: state.uid === uid ? state.items : [], loading: !!uid && state.uid !== uid };
}

export const propertyPath = (p: Pick<Property, 'id'>) => `/real-estate/${p.id}` as const;
