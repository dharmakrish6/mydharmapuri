import type { Timestamp } from 'firebase/firestore';

// Keep in sync with app/src/lib/types.ts and app/src/lib/categories.ts.
export const CATEGORIES = [
  { key: 'restaurants', label: 'Restaurants', subLabel: 'Cuisine' },
  { key: 'hotels', label: 'Hotels', subLabel: 'Tier' },
  { key: 'hospitals', label: 'Hospitals', subLabel: 'Speciality' },
  { key: 'sightseeing', label: 'Places to visit', subLabel: null },
  { key: 'showrooms', label: 'Showrooms', subLabel: 'Type' },
  { key: 'colleges', label: 'Colleges', subLabel: 'Stream' },
  { key: 'schools', label: 'Schools', subLabel: 'Type' },
  { key: 'government_offices', label: 'Government offices', subLabel: 'Office type' },
  { key: 'services', label: 'Urban services', subLabel: 'Service' },
] as const;

/** Built-in urban service types (keep in sync with app/src/lib/services.ts). Users can also submit their own. */
export const SERVICE_TYPES: readonly string[] = [
  'Electrician',
  'Plumber',
  'Carpenter',
  'Painter',
  'Mason / Building contractor',
  'Welding & fabrication',
  'Borewell & motor service',
  'RO water purifier service',
  'Interior designer',
  'CCTV & security',
  'Solar & inverter service',
  'AC & fridge repair',
  'Washing machine repair',
  'TV repair',
  'Mobile repair',
  'Computer & laptop repair',
  'Internet & cable TV',
  'Two-wheeler mechanic',
  'Car mechanic',
  'Tyre & puncture shop',
  'Vehicle wash',
  'Taxi & car rental',
  'Driving school',
  'Packers & movers',
  'Courier service',
  'Beauty parlour',
  'Barber / Salon',
  'Spa & massage',
  'Gym',
  'Yoga centre',
  'Medical lab',
  'Physiotherapy',
  'Home nursing & elder care',
  'Veterinary & pet care',
  'House cleaning',
  'Pest control',
  'Laundry & ironing',
  'Cook & maid service',
  'Gardening',
  'Water can supply',
  'Gas agency',
  'Catering',
  'Photography & video',
  'Marriage hall',
  'Event decoration',
  'Tent, chair & sound hire',
  'Mehendi & bridal makeup',
  'Tuition centre',
  'Computer training centre',
  'Music & dance class',
  'Tailoring',
  'Printing & xerox',
  'E-service centre',
  'Travel agency',
  'Insurance agent',
  'Accountant & tax consultant',
  'Advocate',
  'Digital marketing & web design',
];

export type CategoryKey = (typeof CATEGORIES)[number]['key'];
export const CATEGORY_LABEL = Object.fromEntries(CATEGORIES.map((c) => [c.key, c.label])) as Record<CategoryKey, string>;

export const TALUKS = ['Dharmapuri', 'Harur', 'Karimangalam', 'Nallampalli', 'Palacode', 'Pappireddipatti', 'Pennagaram'];

export type PlaceStatus = 'approved' | 'pending' | 'rejected';

export interface Place {
  id: string;
  /** Readable page URL: mydharmapuri.com/place/<slug>. Set once, kept when the name changes. */
  slug?: string | null;
  category: CategoryKey;
  name: string;
  subcategory: string | null;
  taluk: string;
  address: string | null;
  phone: string | null;
  type: string | null;
  brand: string | null;
  ownership: string | null;
  description: string | null;
  howToReach: string | null;
  image: { url: string; credit: string; license: string; sourcePage: string } | null;
  status: PlaceStatus;
  views: number;
  featuredRank: number | null;
  featuredLabel: string | null;
  /** Monthly sponsorship fee in rupees. */
  featuredFee: number | null;
  /** Sponsorship period, YYYY-MM-DD (IST). featuredUntil = last featured day. */
  featuredFrom: string | null;
  featuredUntil: string | null;
  source: 'import' | 'user' | 'admin';
  submittedBy: { uid: string; name: string | null; email: string | null } | null;
  createdAt?: Timestamp;
  /** When an admin approved it. Missing on places approved before Dec 2026 and on ones added already live. */
  approvedAt?: Timestamp;
  updatedAt?: Timestamp;
  /** Gallery photos added by a paid owner (mydharmapuri.com/media/… URLs). */
  photos?: string[];
  /** 'owner' when a paid owner made the last change. */
  updatedBy?: 'owner' | null;
}

/** Paid plans that give an owner access to manage their listing. */
export const OWNER_PLANS = [
  { id: 'featured', label: 'Featured Listing' },
  { id: 'premium', label: 'Premium Listing' },
  { id: 'banner', label: 'Sponsored Banner' },
  { id: 'homepage', label: 'Homepage Promotion' },
  { id: 'insights', label: 'Customer Search Insights' },
] as const;
export type OwnerPlan = (typeof OWNER_PLANS)[number]['id'];

/** A paid business owner who can manage a listing: /placeOwners/{placeId}. */
export interface PlaceOwner {
  /** The place id. */
  id: string;
  /** Google account e-mail, lowercase. */
  email: string;
  plan: OwnerPlan;
  /** Access ends after this moment; null = no end date. */
  until: Timestamp | null;
  placeName: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

/** Fields an admin edits in the place form. */
export type PlaceDraft = Pick<
  Place,
  'category' | 'name' | 'subcategory' | 'taluk' | 'address' | 'phone' | 'type' | 'brand' | 'ownership'
  | 'description' | 'howToReach' | 'image' | 'status' | 'featuredRank' | 'featuredLabel'
  | 'featuredFee' | 'featuredFrom' | 'featuredUntil'
>;

export const EMPTY_DRAFT: PlaceDraft = {
  category: 'restaurants',
  name: '',
  subcategory: null,
  taluk: 'Dharmapuri',
  address: null,
  phone: null,
  type: null,
  brand: null,
  ownership: null,
  description: null,
  howToReach: null,
  image: null,
  status: 'approved',
  featuredRank: null,
  featuredLabel: null,
  featuredFee: null,
  featuredFrom: null,
  featuredUntil: null,
};

export type StatKey = 'views' | 'calls' | 'directions' | 'shares';
export const STAT_KEYS: { key: StatKey; label: string }[] = [
  { key: 'views', label: 'Views' },
  { key: 'calls', label: 'Calls' },
  { key: 'directions', label: 'Directions' },
  { key: 'shares', label: 'Shares' },
];

/** /stats/{placeId}_{YYYY-MM} — monthly counters written by the app. */
export interface PlaceStats {
  id: string;
  placeId: string;
  month: string;
  views?: number;
  calls?: number;
  directions?: number;
  shares?: number;
}

export const PAYMENT_METHODS = ['UPI', 'Cash', 'Bank transfer', 'Cheque'] as const;

/** /payments/{placeId}_{YYYY-MM} — one sponsorship payment per business per month. */
export interface Payment {
  id: string;
  placeId: string;
  placeName: string;
  month: string;
  amount: number;
  method: string;
  paidOn: string;
  note: string | null;
  recordedBy: string | null;
  createdAt?: Timestamp;
}

/** Site-wide visit counters for one day: /traffic/{YYYY-MM-DD}. */
export interface TrafficDay {
  id: string; // YYYY-MM-DD
  webViews?: number;
  webVisits?: number;
  appViews?: number;
  appVisits?: number;
}

// ---------- Jobs (/jobs/{slug}; see app/src/lib/jobs.tsx) ----------
export type JobStatus = 'pending' | 'approved' | 'rejected' | 'closed';
export interface Job {
  id: string;
  title: string;
  businessName: string;
  placeId: string | null;
  taluk: string;
  address: string | null;
  jobType: string;
  salary: string | null;
  openings: number | null;
  description: string;
  phone: string;
  status: JobStatus;
  expiresOn: string;
  postedBy: { uid: string; name: string | null; email: string | null } | null;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

// ---------- Real estate (/properties/{slug}; see app/src/lib/property.tsx) ----------
export type PropertyStatus = 'pending' | 'approved' | 'rejected' | 'sold';
export interface Property {
  id: string;
  title: string;
  propertyType: string;
  deal: 'Sale' | 'Rent';
  taluk: string;
  locality: string;
  size: string;
  price: number;
  priceUnit?: 'total' | 'sqft' | 'cent' | 'acre' | null;
  negotiable: boolean;
  bedrooms: number | null;
  description: string | null;
  photos: string[];
  ownerName: string;
  phone: string;
  mapLink: string | null;
  status: PropertyStatus;
  expiresOn: string;
  postedBy: { uid: string; name: string | null; email: string | null } | null;
  createdAt?: Timestamp;
}

/** Sponsored banner on the website: a square image, a title and an optional link. /banners/{id} */
export interface Banner {
  id: string;
  title: string;
  /** Square image URL. */
  image: string;
  /** Where a tap goes (http/https). Null: the banner isn't a link. */
  url: string | null;
  active: boolean;
  /** Last day it shows (YYYY-MM-DD, India time); null runs until switched off. */
  until: string | null;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type BannerDraft = Pick<Banner, 'title' | 'image' | 'url' | 'active' | 'until'>;

/** Fields a user may suggest changing on an existing listing. */
export type PlaceUpdateField = 'category' | 'name' | 'subcategory' | 'taluk' | 'address' | 'phone' | 'description';

/** A user's suggested changes to an existing listing, waiting for review. /placeUpdates/{id} */
export interface PlaceUpdate {
  id: string;
  placeId: string;
  /** The listing's name when the request was sent. */
  placeName: string;
  changes: Partial<Record<PlaceUpdateField, string | null>>;
  status: 'pending';
  submittedBy: { uid: string; name: string | null; email: string | null } | null;
  createdAt?: Timestamp;
}

/** A signed-in user of the Android app: /userProfiles/{uid}. */
export interface UserProfile {
  id: string;
  name: string | null;
  email: string | null;
  /** 10 digits, without +91; missing until the user adds it. */
  phone?: string | null;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

/** One search by a signed-in app user: /searchLogs/{id}. */
export interface SearchLog {
  id: string;
  uid: string;
  query: string;
  /** A category key ("restaurants"), "area:Harur", or null for the main search. */
  category: string | null;
  results: number;
  /** 'web' for website searches; missing for the Android app. */
  source?: 'web' | 'app';
  createdAt?: Timestamp;
}
