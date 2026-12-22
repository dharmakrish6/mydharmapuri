import type { Place } from './types';

/**
 * Finds listed places whose name looks like the one being added, so people update the existing
 * listing instead of adding a duplicate (many businesses were bulk-imported).
 */

// Words too common in business names to tell two places apart.
const FILLER = new Set([
  'the', 'and', 'of', 'a', 'in', 'sri', 'shri', 'sree', 'shree', 'new', 'shop', 'shops', 'store', 'stores',
  'pvt', 'private', 'ltd', 'limited', 'co', 'company', 'centre', 'center', 'dharmapuri',
]);

function words(name: string): string[] {
  const all = name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' and ')
    .split(/[^a-z0-9\u0b80-\u0bff]+/)
    .filter(Boolean);
  const meaningful = all.filter((w) => !FILLER.has(w));
  return meaningful.length ? meaningful : all;
}

// Trade words: shared ones say little about being the same business ("Royal Hotel" vs "Annapoorna Hotel").
const TRADE = new Set([
  'hotel', 'hotels', 'restaurant', 'mess', 'cafe', 'bakery', 'bakers', 'sweets', 'hospital', 'clinic', 'medicals',
  'medical', 'pharmacy', 'school', 'college', 'academy', 'institute', 'traders', 'trading', 'enterprises', 'agency',
  'agencies', 'service', 'services', 'sales', 'mobiles', 'mobile', 'electricals', 'electronics', 'textiles', 'silks',
  'readymades', 'jewellers', 'jewellery', 'motors', 'auto', 'tech', 'digital', 'studio', 'salon', 'spa', 'fitness',
  'gym', 'travels', 'tours', 'lodge', 'residency', 'inn', 'stationers', 'printers', 'hardwares', 'steels', 'furniture',
  'biryani', 'briyani', 'veg', 'garden', 'nursery', 'consultancy', 'solutions', 'systems', 'care', 'world', 'point',
]);
const weight = (w: string) => (TRADE.has(w) ? 0.3 : 1);
const total = (ws: string[]) => ws.reduce((n, w) => n + weight(w), 0);

/** "murugan" ~ "murugans", "jewellers" ~ "jewelers": the same word, or nearly (plural or a letter off at the end). */
const sameWord = (a: string, b: string) =>
  a === b || (Math.min(a.length, b.length) >= 5 && Math.abs(a.length - b.length) <= 2 && (a.startsWith(b) || b.startsWith(a)));

/**
 * Whether `short` appears as a run of whole words inside `long` ("krishna silks" in "krishna silks readymades",
 * but not "krishna" in "abikrishna"). `partialLast`: the last word may be half-typed ("royal fit").
 */
function containsRun(short: string[], long: string[], partialLast: boolean) {
  for (let i = 0; i + short.length <= long.length; i++) {
    const ok = short.every((w, j) => sameWord(w, long[i + j])
      || (partialLast && j === short.length - 1 && w.length >= 3 && long[i + j].startsWith(w)));
    if (ok) return true;
  }
  return false;
}

/**
 * 0..1: how much the name being typed (`typed`) looks like a listed business name (`listed`).
 * 1 the same · 0.85 one is part of the other and covers most of it · 0.75 most words match · 0.6 a weaker match.
 */
export function nameSimilarity(typed: string, listed: string): number {
  const wa = words(typed);
  const wb = words(listed);
  if (!wa.length || !wb.length) return 0;
  if (wa.join('') === wb.join('')) return 1;
  // A trade word on its own ("Hotel", "Medicals") is not a name.
  if (wa.every((w) => TRADE.has(w))) return 0;

  const typedShorter = wa.length <= wb.length;
  const [sw, lw] = typedShorter ? [wa, wb] : [wb, wa];
  if (containsRun(sw, lw, typedShorter)) return total(sw) / total(lw) >= 0.5 ? 0.85 : 0.6;

  const shared = wa.filter((w) => wb.some((v) => sameWord(w, v)));
  if (total(shared) < 1) return 0; // at least one distinctive word in common
  const overlap = total(shared) / Math.max(total(wa), total(wb));
  // Same distinctive word but different trades ("Royal Fitness" vs "Royal Briyani"): only a weak match.
  const tradesA = wa.filter((w) => TRADE.has(w));
  const tradesB = wb.filter((w) => TRADE.has(w));
  const tradeClash = tradesA.length > 0 && tradesB.length > 0 && !tradesA.some((w) => tradesB.some((v) => sameWord(w, v)));
  if (overlap >= 0.75 && !tradeClash) return 0.75;
  return overlap >= 0.5 ? 0.6 : 0;
}

/** Up to `limit` listed places that look like `name`, best first (same area / category ranks higher). */
export function findSimilarPlaces(
  places: Place[],
  name: string,
  hints: { taluk?: string | null; category?: string | null } = {},
  limit = 5,
): Place[] {
  if (words(name).join('').length < 3) return [];
  const scored = places
    .map((p) => {
      const base = nameSimilarity(name, p.name);
      const sameCategory = !!hints.category && hints.category === p.category;
      // Weaker matches only count within the category being added.
      const keep = base >= 0.75 || (base >= 0.6 && (sameCategory || !hints.category));
      const score = keep ? base + (hints.taluk === p.taluk ? 0.05 : 0) + (sameCategory ? 0.05 : 0) : 0;
      return { p, score };
    })
    .filter((x) => x.score > 0);
  // With a strong match, the weak ones are just noise.
  const strong = scored.some((x) => x.score >= 0.85);
  return scored
    .filter((x) => !strong || x.score >= 0.75)
    .sort((a, b) => b.score - a.score || b.p.views - a.p.views)
    .slice(0, limit)
    .map((x) => x.p);
}
