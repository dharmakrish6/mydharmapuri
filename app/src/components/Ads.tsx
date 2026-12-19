import { useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { radius, space, useInBrowser, useTheme } from '@/theme';

// Website ads: Google AdSense, in fixed spots below or between the content (never pop-ups, overlays or
// sticky bars). The app uses AdMob instead (see Ads.native.tsx).
//
// Ads only show once AdSense has approved mydharmapuri.com and SLOTS has the ad unit IDs from
// AdSense → Ads → By ad unit. Keep "Auto ads" switched off in AdSense, or Google adds its own
// anchor and full-screen ads on top of the pages.

/** Publisher ID (the same account as the app's AdMob). The AdSense script in +html.tsx uses it too. */
export const ADSENSE_CLIENT = 'ca-pub-7096292729380486';

const SLOTS = {
  /** Responsive display unit: under lists and on detail pages. */
  banner: '',
  /** Responsive display unit shown as a card between listings. Falls back to `banner`. */
  card: '',
};

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

export function AdsProvider({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

type Status = 'waiting' | 'filled' | 'empty';

/** One AdSense unit. Takes no space until Google fills it (ad blockers and unfilled spots leave nothing behind). */
function AdSenseUnit({ slot, onStatus }: { slot: string; onStatus: (s: Status) => void }) {
  const ref = useRef<HTMLModElement | null>(null);
  useEffect(() => {
    const ins = ref.current;
    if (!ins) return;
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      onStatus('empty'); // The unit was already filled.
      return;
    }
    // AdSense sets data-ad-status to "filled" or "unfilled" once it has decided.
    const observer = new MutationObserver(() => {
      const status = ins.getAttribute('data-ad-status');
      if (status === 'filled') onStatus('filled');
      else if (status === 'unfilled') onStatus('empty');
    });
    observer.observe(ins, { attributes: true, attributeFilter: ['data-ad-status'] });
    return () => observer.disconnect();
  }, [onStatus]);
  return (
    <ins
      ref={ref}
      className="adsbygoogle"
      style={{ display: 'block', width: '100%' }}
      data-ad-client={ADSENSE_CLIENT}
      data-ad-slot={slot}
      data-ad-format="auto"
      data-full-width-responsive="true"
    />
  );
}

function useAd(slot: string) {
  const inBrowser = useInBrowser();
  const [status, onStatus] = useState<Status>('waiting');
  // Pre-built pages render no ad, so they hydrate cleanly; the unit is added in the browser.
  return { show: inBrowser && !!slot && status !== 'empty', filled: status === 'filled', onStatus };
}

/** A labelled ad under the page content. */
export function AdBanner({ style }: { style?: object }) {
  const { c } = useTheme();
  const { show, filled, onStatus } = useAd(SLOTS.banner);
  if (!show) return null;
  return (
    <View style={filled ? [styles.banner, style] : styles.hidden} accessibilityLabel={filled ? 'Advertisement' : undefined}>
      {filled && <Text style={[styles.label, { color: c.muted }]}>Advertisement</Text>}
      <AdSenseUnit slot={SLOTS.banner} onStatus={onStatus} />
    </View>
  );
}

/** A labelled ad card between listings, framed like the cards around it. */
export function NativeAdCard({ style }: { style?: object }) {
  const { c } = useTheme();
  const slot = SLOTS.card || SLOTS.banner;
  const { show, filled, onStatus } = useAd(slot);
  if (!show) return null;
  return (
    <View
      style={filled ? [styles.card, { backgroundColor: c.card, borderColor: c.line }, style] : styles.hidden}
      accessibilityLabel={filled ? 'Advertisement' : undefined}
    >
      {filled && <Text style={[styles.label, { color: c.muted }]}>Advertisement</Text>}
      <AdSenseUnit slot={slot} onStatus={onStatus} />
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { width: '100%', marginTop: space.xl, gap: space.xs, overflow: 'hidden' },
  card: { padding: space.md, borderRadius: radius.lg, borderWidth: 1, gap: space.xs, overflow: 'hidden' },
  // Waiting for Google: full width so AdSense can size the ad, but no spacing (an empty unit has no height).
  hidden: { width: '100%' },
  label: { fontSize: 10.5, fontWeight: '700', letterSpacing: 0.6, textTransform: 'uppercase', textAlign: 'center' },
});
