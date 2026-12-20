import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLayout } from '@/lib/layout';
import { useSponsoredBanners, type SponsoredBanner } from '@/lib/banners';
import { radius, shadow, space, useInBrowser, useTheme } from '@/theme';

// Website ads, in fixed spots below or between the content (never pop-ups, overlays or sticky bars).
// A spot shows one of the sponsored banners from admin (Banners tab) when any are live, otherwise Google
// AdSense. The app uses AdMob instead (see Ads.native.tsx).
//
// Ads only show once AdSense has approved mydharmapuri.com and SLOTS has the ad unit IDs from
// AdSense → Ads → By ad unit. Keep "Auto ads" switched off in AdSense, or Google adds its own
// anchor and full-screen ads on top of the pages.

/** Publisher ID (the same account as the app's AdMob). The AdSense script in +html.tsx uses it too. */
export const ADSENSE_CLIENT = 'ca-pub-7096292729380486';

const SLOTS = {
  /** Responsive display unit ("Native Ads" in AdSense): under lists and on detail pages. */
  banner: '4295138961',
  /** Multiplex unit (a grid of small ads, format "autorelaxed"): the card spot on the home page. */
  card: '8246313060',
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
function AdSenseUnit({ slot, multiplex = false, onStatus }: { slot: string; multiplex?: boolean; onStatus: (s: Status) => void }) {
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
      {...(multiplex ? { 'data-ad-format': 'autorelaxed' } : { 'data-ad-format': 'auto', 'data-full-width-responsive': 'true' })}
    />
  );
}

function useAd(slot: string) {
  const inBrowser = useInBrowser();
  const [status, onStatus] = useState<Status>('waiting');
  // Pre-built pages render no ad, so they hydrate cleanly; the unit is added in the browser.
  return { show: inBrowser && !!slot && status !== 'empty', filled: status === 'filled', onStatus };
}

/** A sponsored banner from admin: square image + title, linking out (new tab) only when it has a URL. */
function SponsoredCard({ banner, style }: { banner: SponsoredBanner; style?: object }) {
  const { c } = useTheme();
  const { isPhone } = useLayout();
  const side = isPhone ? 84 : 104;
  const body = (
    <>
      <Image source={{ uri: banner.image }} style={[styles.sqImage, { width: side, height: side, backgroundColor: c.line }]} accessibilityIgnoresInvertColors />
      <View style={styles.sqText}>
        <Text style={[styles.sponsored, { color: c.muted }]}>Sponsored</Text>
        <Text style={[styles.sqTitle, { color: c.ink }]} numberOfLines={3}>{banner.title}</Text>
        {banner.url && (
          <View style={styles.visit}>
            <Text style={[styles.visitText, { color: c.sky }]}>Visit</Text>
            <Ionicons name="open-outline" size={13} color={c.sky} />
          </View>
        )}
      </View>
    </>
  );
  const frame = [styles.sqCard, { backgroundColor: c.card, borderColor: c.line }, shadow(c), style];
  if (!banner.url) {
    return <View style={frame} accessibilityLabel={`Sponsored: ${banner.title}`}>{body}</View>;
  }
  // A real link (react-native-web renders href/hrefAttrs as <a target="_blank" rel="sponsored …">).
  const link = { href: banner.url, hrefAttrs: { target: '_blank', rel: 'sponsored noopener noreferrer' } } as object;
  return (
    <Pressable {...link} accessibilityRole="link" accessibilityLabel={`Sponsored: ${banner.title}`} style={({ hovered }: { hovered?: boolean }) => [frame, hovered && { borderColor: c.muted }]}>
      {body}
    </Pressable>
  );
}

/** A live sponsored banner for this spot (picked at random when there are several), null while loading, or undefined when none. */
function useSponsor() {
  const inBrowser = useInBrowser();
  const banners = useSponsoredBanners(inBrowser);
  const [pick] = useState(Math.random);
  if (!inBrowser || banners === null) return null;
  return banners.length ? banners[Math.floor(pick * banners.length)] : undefined;
}

/** A labelled ad under the page content. */
export function AdBanner({ style }: { style?: object }) {
  const sponsor = useSponsor();
  if (sponsor === null) return null;
  if (sponsor) return <SponsoredCard banner={sponsor} style={[styles.banner, style]} />;
  return <AdSenseBanner style={style} />;
}

function AdSenseBanner({ style }: { style?: object }) {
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

/** A labelled ad card between sections, framed like the cards around it. */
export function NativeAdCard({ style }: { style?: object }) {
  const sponsor = useSponsor();
  if (sponsor === null) return null;
  if (sponsor) return <SponsoredCard banner={sponsor} style={style} />;
  return <AdSenseCard style={style} />;
}

function AdSenseCard({ style }: { style?: object }) {
  const { c } = useTheme();
  const multiplex = !!SLOTS.card;
  const slot = SLOTS.card || SLOTS.banner;
  const { show, filled, onStatus } = useAd(slot);
  if (!show) return null;
  return (
    <View
      style={filled ? [styles.card, { backgroundColor: c.card, borderColor: c.line }, style] : styles.hidden}
      accessibilityLabel={filled ? 'Advertisement' : undefined}
    >
      {filled && <Text style={[styles.label, { color: c.muted }]}>Advertisement</Text>}
      <AdSenseUnit slot={slot} multiplex={multiplex} onStatus={onStatus} />
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { width: '100%', marginTop: space.xl, gap: space.xs, overflow: 'hidden' },
  card: { padding: space.md, borderRadius: radius.lg, borderWidth: 1, gap: space.xs, overflow: 'hidden' },
  // Waiting for Google: full width so AdSense can size the ad, but no spacing (an empty unit has no height).
  hidden: { width: '100%' },
  sqCard: { flexDirection: 'row', alignItems: 'center', padding: space.md, borderRadius: radius.lg, borderWidth: 1, width: '100%', maxWidth: 720, alignSelf: 'center' },
  sqImage: { borderRadius: radius.md },
  sqText: { flex: 1, gap: 4, minWidth: 0, paddingLeft: space.md },
  sponsored: { fontSize: 10.5, fontWeight: '800', letterSpacing: 0.6, textTransform: 'uppercase' },
  sqTitle: { fontSize: 16, fontWeight: '800', lineHeight: 21 },
  visit: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  visitText: { fontSize: 13, fontWeight: '700' },
  label: { fontSize: 10.5, fontWeight: '700', letterSpacing: 0.6, textTransform: 'uppercase', textAlign: 'center' },
});
