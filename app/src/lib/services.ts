import type { ArtIcon } from './placeIcons';
import type { Place } from './types';

/**
 * Built-in urban service categories (the sub-types of the `services` category), grouped for the
 * "Add a place" picker. This is only the starting list: users can type their own, and it joins the
 * picker and the Urban Services page once an admin approves the listing (see `serviceTypesInUse`).
 * Names are stored on places, so don't rename them. Keep in sync with admin/src/types.ts SERVICE_TYPES.
 */
export const SERVICE_GROUPS: { title: string; types: Record<string, ArtIcon> }[] = [
  {
    title: 'Home repair & maintenance',
    types: {
      Electrician: 'electrical-services',
      Plumber: 'plumbing',
      Carpenter: 'carpenter',
      Painter: 'format-paint',
      'Mason / Building contractor': 'construction',
      'Welding & fabrication': 'precision-manufacturing',
      'Borewell & motor service': 'water',
      'RO water purifier service': 'water-drop',
      'Interior designer': 'chair',
      'CCTV & security': 'videocam',
      'Solar & inverter service': 'solar-power',
    },
  },
  {
    title: 'Appliances & electronics',
    types: {
      'AC & fridge repair': 'ac-unit',
      'Washing machine repair': 'local-laundry-service',
      'TV repair': 'tv',
      'Mobile repair': 'smartphone',
      'Computer & laptop repair': 'computer',
      'Internet & cable TV': 'wifi',
    },
  },
  {
    title: 'Vehicles & transport',
    types: {
      'Two-wheeler mechanic': 'two-wheeler',
      'Car mechanic': 'car-repair',
      'Tyre & puncture shop': 'tire-repair',
      'Vehicle wash': 'local-car-wash',
      'Taxi & car rental': 'local-taxi',
      'Driving school': 'directions-car',
      'Packers & movers': 'local-shipping',
      'Courier service': 'markunread-mailbox',
    },
  },
  {
    title: 'Beauty, health & fitness',
    types: {
      'Beauty parlour': 'face-retouching-natural',
      'Barber / Salon': 'content-cut',
      'Spa & massage': 'spa',
      Gym: 'fitness-center',
      'Yoga centre': 'self-improvement',
      'Medical lab': 'biotech',
      Physiotherapy: 'accessibility-new',
      'Home nursing & elder care': 'elderly',
      'Veterinary & pet care': 'pets',
    },
  },
  {
    title: 'Household help',
    types: {
      'House cleaning': 'cleaning-services',
      'Pest control': 'pest-control',
      'Laundry & ironing': 'iron',
      'Cook & maid service': 'soup-kitchen',
      Gardening: 'yard',
      'Water can supply': 'local-drink',
      'Gas agency': 'propane-tank',
    },
  },
  {
    title: 'Events & functions',
    types: {
      Catering: 'restaurant-menu',
      'Photography & video': 'photo-camera',
      'Marriage hall': 'celebration',
      'Event decoration': 'local-florist',
      'Tent, chair & sound hire': 'speaker',
      'Mehendi & bridal makeup': 'brush',
    },
  },
  {
    title: 'Learning & professional',
    types: {
      'Tuition centre': 'menu-book',
      'Computer training centre': 'keyboard',
      'Music & dance class': 'music-note',
      Tailoring: 'checkroom',
      'Printing & xerox': 'print',
      'E-service centre': 'description',
      'Travel agency': 'flight',
      'Insurance agent': 'shield',
      'Accountant & tax consultant': 'calculate',
      Advocate: 'gavel',
      'Digital marketing & web design': 'campaign',
    },
  },
];

export const SERVICE_ICONS: Record<string, ArtIcon> = Object.assign({}, ...SERVICE_GROUPS.map((g) => g.types));
export const SERVICE_TYPES = Object.keys(SERVICE_ICONS);

export const SERVICE_TYPE_MIN = 3;
export const SERVICE_TYPE_MAX = 40;

/** Every service type that has a listing, including ones users added themselves. */
export function serviceTypesInUse(places: Place[]): string[] {
  const used = places.filter((p) => p.category === 'services' && p.subcategory).map((p) => p.subcategory!);
  return [...new Set(used)];
}

/** Tidy a typed category, reusing the existing spelling when there is one ("gym " → "Gym"). */
export function normalizeServiceType(typed: string, known: readonly string[]): string {
  const text = typed.trim().replace(/\s+/g, ' ');
  const same = known.find((t) => t.toLowerCase() === text.toLowerCase());
  return same ?? text.charAt(0).toUpperCase() + text.slice(1);
}
