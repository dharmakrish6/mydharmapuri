import { useWindowDimensions } from 'react-native';
import { useInBrowser } from '@/theme';

/** Widest the page content gets on large screens. */
export const MAX_CONTENT = 1100;

export type ScreenSize = 'xs' | 'sm' | 'md' | 'lg';

/**
 * Screen-size info for responsive layouts. Breakpoints (window width):
 *   xs < 360 (small phones) · sm < 600 (phones) · md < 1024 (tablets, foldables, landscape phones) · lg ≥ 1024 (desktop)
 * Pre-rendered web pages don't know the window size, so they render as `sm` and adjust right after hydration.
 */
export function useLayout() {
  const window = useWindowDimensions();
  const known = useInBrowser();
  const width = known ? window.width : 390;
  const size: ScreenSize = width < 360 ? 'xs' : width < 600 ? 'sm' : width < 1024 ? 'md' : 'lg';
  return {
    width,
    size,
    isPhone: size === 'xs' || size === 'sm',
    isWide: size === 'md' || size === 'lg',
    /** Width of the centred content column (page padding included). */
    contentWidth: Math.min(width, MAX_CONTENT),
    /** Pick a value per screen size; missing sizes fall back to the next smaller one. */
    pick<T>(values: Partial<Record<ScreenSize, T>> & { sm: T }): T {
      const order: ScreenSize[] = ['xs', 'sm', 'md', 'lg'];
      for (let i = order.indexOf(size); i >= 0; i--) {
        const v = values[order[i]];
        if (v !== undefined) return v;
      }
      return values.sm;
    },
  };
}

/**
 * How many columns of at least `minItem` px fit in `available` px with `gap` between them.
 * `allowed` limits the result to given counts (e.g. [8, 4, 2] so 8 tiles always fill whole rows).
 */
export function columnsFor(available: number, minItem: number, gap: number, opts: { max?: number; allowed?: number[] } = {}) {
  const fit = Math.max(1, Math.floor((available + gap) / (minItem + gap)));
  const capped = Math.min(fit, opts.max ?? fit);
  if (!opts.allowed) return capped;
  return [...opts.allowed].sort((a, b) => b - a).find((n) => n <= capped) ?? Math.min(...opts.allowed);
}

/** Columns + item width for card lists (FlatList numColumns): cards at least 340px, up to 3 across. */
export function useCardColumns(gap: number, pagePadding: number) {
  const { contentWidth } = useLayout();
  const available = contentWidth - pagePadding * 2;
  const cols = columnsFor(available, 340, gap, { max: 3 });
  return { cols, itemWidth: cols > 1 ? (available - gap * (cols - 1)) / cols : undefined };
}
