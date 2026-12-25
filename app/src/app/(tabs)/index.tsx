import { useMemo } from 'react';
import { FlatList, Image, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Image as ExpoImage } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  FadeInDown,
  FadeInRight,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  Extrapolation,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppDownload } from '@/components/AppPrompt';
import { NativeAdCard } from '@/components/Ads';
import { FeaturedCard } from '@/components/PlaceCard';
import { Seo } from '@/components/Seo';
import { HOME_SEO } from '@/lib/seo';
import { PressableScale, SectionTitle } from '@/components/ui';
import { GRID_CATEGORIES, TALUKS, areaSlug } from '@/lib/categories';
import { Grid } from '@/components/Grid';
import { useWideWeb } from '@/components/TopNav';
import { useJobs } from '@/lib/jobs';
import { useLayout } from '@/lib/layout';
import { usePlaces } from '@/lib/places';
import { useProperties } from '@/lib/property';
import { radius, shadow, space, useTheme } from '@/theme';

const MAX_WIDTH = 1100;

export default function Home() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { places, popular, offline } = usePlaces();
  const { jobs } = useJobs();
  const { properties } = useProperties();
  const scrollY = useSharedValue(0);

  const counts = useMemo(() => {
    const m: Record<string, number> = {};
    for (const p of places) m[p.category] = (m[p.category] ?? 0) + 1;
    return m;
  }, [places]);
  const areas = useMemo(() => new Set(places.map((p) => p.taluk)).size, [places]);

  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.value = e.contentOffset.y;
  });
  // Hero drifts up slower than the page and fades as you scroll.
  const heroStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: interpolate(scrollY.value, [-200, 0, 300], [-60, 0, 120], Extrapolation.CLAMP) }],
    opacity: interpolate(scrollY.value, [0, 260], [1, 0.2], Extrapolation.CLAMP),
  }));

  // Wide browser windows already show the logo in the top navigation bar.
  const wideWeb = useWideWeb();
  const layout = useLayout();

  return (
    <Animated.ScrollView
      onScroll={onScroll}
      scrollEventThrottle={16}
      style={{ backgroundColor: c.bg }}
      contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
    >
      <Seo {...HOME_SEO} />
      {/* Hero */}
      <Animated.View style={heroStyle}>
        <View style={[styles.hero, { paddingTop: insets.top + space.xl, backgroundColor: c.heroFrom }]}>
          {/* Hogenakkal Falls — Photo: Ashwin Kumar, CC BY-SA 2.0 (credited below) */}
          <ExpoImage
            source={require('../../../assets/images/hero-hogenakkal.jpg')}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            contentPosition="center"
            transition={300}
            accessibilityLabel="Coracles on the Kaveri at Hogenakkal"
          />
          <LinearGradient
            colors={['rgba(8,26,19,0.70)', 'rgba(8,26,19,0.30)', 'rgba(8,26,19,0.88)']}
            locations={[0, 0.45, 1]}
            style={StyleSheet.absoluteFill}
          />
          <View style={[styles.inner, { maxWidth: MAX_WIDTH }]}>
            <Animated.View entering={FadeInDown.duration(500)} style={styles.brandRow}>
              {!wideWeb && (
                <>
                  <View style={styles.brandMark}>
                    <Image source={require('../../../assets/logo-mark.png')} style={styles.brandLogo} accessibilityLabel="MyDharmapuri logo" />
                  </View>
                  <Text style={styles.brandName}>MyDharmapuri</Text>
                </>
              )}
              <View style={{ flex: 1 }} />
              <PressableScale onPress={() => router.push('/submit')} style={styles.addBtn} accessibilityLabel="Add your Business">
                <Ionicons name="add" size={16} color="#122a20" />
                <Text style={styles.addBtnText}>Add your Business</Text>
              </PressableScale>
            </Animated.View>
            <Animated.Text entering={FadeInDown.delay(80).duration(600)} style={styles.heroKicker}>
              JOBS · SERVICES · REAL ESTATE · PLACES
            </Animated.Text>
            <Animated.Text entering={FadeInDown.delay(140).duration(600)} style={[styles.heroTitle, { fontSize: layout.pick({ xs: 36, sm: 44, md: 54, lg: 60 }), lineHeight: layout.pick({ xs: 40, sm: 48, md: 58, lg: 64 }) }]}>
              Namma{'\n'}Dharmapuri
            </Animated.Text>
            <Animated.Text entering={FadeInDown.delay(200).duration(600)} style={styles.heroSub}>
              {[jobs.length ? `${jobs.length} job${jobs.length === 1 ? '' : 's'}` : null, `${counts.services ?? 0} service providers`, properties.length ? `${properties.length} properties` : null, `${places.length} listings · ${areas} areas`].filter(Boolean).join(' · ')}
            </Animated.Text>
            <Animated.View entering={FadeInDown.delay(260).duration(600)}>
              <PressableScale href="/search" scaleTo={0.98} style={[styles.heroSearch, shadow(c, 2)]}>
                <Ionicons name="search" size={18} color="#5f7268" />
                <Text style={styles.heroSearchText}>Search gyms, parlours, hospitals, shops…</Text>
              </PressableScale>
            </Animated.View>
          </View>
          <Text style={styles.heroCredit}>Hogenakkal · Photo: Ashwin Kumar, CC BY-SA 2.0</Text>
        </View>
      </Animated.View>

      <View style={[styles.inner, styles.sheet, { backgroundColor: c.bg, maxWidth: MAX_WIDTH }]}>
        {offline && (
          <View style={[styles.notice, { backgroundColor: c.gold + '22', borderColor: c.gold + '55' }]}>
            <Ionicons name="cloud-offline-outline" size={16} color={c.gold} />
            <Text style={[styles.noticeText, { color: c.ink }]}>Showing saved data — live updates are off.</Text>
          </View>
        )}

        {/* Jobs, Urban Services and Real Estate first: what people come back for most.
            Wide screens: one row of three · phones: two side by side + Real Estate full width · small phones: stacked. */}
        {(() => {
          const jobsCard = (
            <Feature key="jobs" href="/jobs" colors={[c.sky, c.violet]} icon="briefcase" title="Jobs"
              count={jobs.length ? `${jobs.length} opening${jobs.length === 1 ? '' : 's'}` : 'New'}
              body={jobs.length ? 'Find work at local businesses' : 'Hiring? Post a job free'} delay={60} />
          );
          const servicesCard = (
            <Feature key="services" href="/urban-services" colors={[c.teal, '#1f5a3a']} icon="construct" title="Urban Services"
              count={`${counts.services ?? 0} providers`} body="Gyms, parlours, mechanics, RO service" delay={120} />
          );
          const estateCard = (
            <Feature key="estate" href="/real-estate" colors={[c.orange, c.rose]} icon="home"
              title={layout.isWide ? 'Real Estate' : 'Real Estate · direct from owners'}
              count={properties.length ? `${properties.length} propert${properties.length === 1 ? 'y' : 'ies'}` : 'New · no brokers'}
              body={layout.isWide ? 'Houses, plots and land from owners — no brokers' : 'Houses, plots and land for sale or rent. Owners post free — call them directly.'}
              delay={180} wide={!layout.isWide} />
          );
          if (layout.isWide) return <View style={styles.features}>{jobsCard}{servicesCard}{estateCard}</View>;
          if (layout.size === 'xs') return <View style={[styles.features, { flexDirection: 'column' }]}>{jobsCard}{servicesCard}{estateCard}</View>;
          return (
            <>
              <View style={[styles.features, { marginBottom: space.md }]}>{jobsCard}{servicesCard}</View>
              <View style={styles.features}>{estateCard}</View>
            </>
          );
        })()}

        <AppDownload style={{ marginBottom: space.xxl }} />

        {/* Categories */}
        <SectionTitle title="Explore places" />
        {/* 8 tiles: 8 per row on wide screens, 4 on phones — always whole rows. */}
        <Grid minItemWidth={layout.isPhone ? 64 : 92} allowed={[8, 4]} initialColumns={4} rowGap={space.lg}>
          {GRID_CATEGORIES.map((cat, i) => {
            const tint = c[cat.color];
            return (
              <Animated.View key={cat.key} entering={FadeInDown.delay(80 + i * 45).springify().damping(16)}>
                <PressableScale href={`/category/${cat.key}`} accessibilityLabel={cat.label} style={styles.tile}>
                  <LinearGradient colors={[tint, tint + 'b3']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                    style={[styles.tileIcon, layout.isWide && { width: 68, height: 68, borderRadius: 22 }, shadow(c)]}>
                    <Ionicons name={cat.icon} size={layout.isWide ? 28 : 24} color="#fff" />
                  </LinearGradient>
                  <Text style={[styles.tileLabel, { color: c.ink }]} numberOfLines={1}>{cat.short}</Text>
                  <Text style={[styles.tileCount, { color: c.muted }]}>{counts[cat.key] ?? 0}</Text>
                </PressableScale>
              </Animated.View>
            );
          })}
        </Grid>

        {/* Frequently looked up */}
        {popular.length > 0 && (
          <View style={styles.section}>
            <SectionTitle title="Frequently looked up" />
            <FlatList
              horizontal
              data={popular}
              keyExtractor={(p) => p.id}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: space.md, paddingRight: space.lg, paddingVertical: 6 }}
              style={{ marginHorizontal: -space.lg, paddingLeft: space.lg }}
              renderItem={({ item, index }) => (
                <Animated.View entering={FadeInRight.delay(120 + index * 70).springify().damping(18)}>
                  <FeaturedCard place={item} />
                </Animated.View>
              )}
            />
          </View>
        )}

        {/* Browse by area */}
        <View style={styles.section}>
          <SectionTitle title="Browse by area" />
          <View style={styles.areaWrap}>
            {TALUKS.map((t) => {
              const n = places.filter((p) => p.taluk === t).length;
              return (
                <PressableScale key={t} href={`/area/${areaSlug(t)}`} scaleTo={0.96} accessibilityLabel={`Places in ${t}`}
                  style={[styles.areaChip, { backgroundColor: c.card, borderColor: c.line }]}>
                  <Ionicons name="location-outline" size={15} color={c.leaf} />
                  <Text style={[styles.areaName, { color: c.ink }]}>{t}</Text>
                  <Text style={[styles.areaCount, { color: c.muted }]}>{n}</Text>
                </PressableScale>
              );
            })}
          </View>
        </View>

        <NativeAdCard style={{ marginTop: space.xl }} />

        {/* Add a place */}
        <Animated.View entering={FadeInDown.delay(360).duration(500)} style={styles.section}>
          <View style={[styles.cta, { backgroundColor: c.card, borderColor: c.line }, shadow(c)]}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={[styles.ctaTitle, { color: c.ink }]}>Know a place we’re missing?</Text>
              <Text style={[styles.ctaBody, { color: c.muted }]}>Add it — our team reviews every submission before it goes live.</Text>
            </View>
            <PressableScale onPress={() => router.push('/submit')} style={[styles.ctaBtn, { backgroundColor: c.ink }]}>
              <Text style={[styles.ctaBtnText, { color: c.bg }]}>Add a place</Text>
            </PressableScale>
          </View>
        </Animated.View>

        {/* Paid business owners */}
        <View style={styles.section}>
          <View style={[styles.cta, { backgroundColor: c.card, borderColor: c.line }, shadow(c)]}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={[styles.ctaTitle, { color: c.ink }]}>Business owner?</Text>
              <Text style={[styles.ctaBody, { color: c.muted }]}>Sign in to edit your listing, add photos and see how many people found you.</Text>
            </View>
            <PressableScale href="/my-business" style={[styles.ctaBtn, { backgroundColor: c.leaf }]}>
              <Text style={[styles.ctaBtnText, { color: '#fff' }]}>My business</Text>
            </PressableScale>
          </View>
        </View>

        <Text style={[styles.footer, { color: c.muted }]}>
          Independently compiled from public sources — please verify before relying on it.
        </Text>
      </View>
    </Animated.ScrollView>
  );
}

/** Big gradient card for a top-level section (Jobs, Urban Services). */
function Feature({ href, colors, icon, title, count, body, delay, wide }: {
  href: '/jobs' | '/urban-services' | '/real-estate';
  colors: [string, string];
  icon: React.ComponentProps<typeof Ionicons>['name'];
  title: string;
  count: string;
  body: string;
  delay: number;
  /** Full-width card (one per row) instead of half. */
  wide?: boolean;
}) {
  const { c } = useTheme();
  return (
    <Animated.View entering={FadeInDown.delay(delay).springify().damping(16)} style={{ flex: 1 }}>
      <PressableScale href={href} scaleTo={0.97} accessibilityLabel={title} containerStyle={{ flex: 1 }}>
        <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.feature, wide && styles.featureWide, shadow(c, 2)]}>
          <View style={styles.featureTop}>
            <View style={styles.featureIcon}><Ionicons name={icon} size={22} color="#fff" /></View>
            <Ionicons name="arrow-forward" size={18} color="rgba(255,255,255,0.85)" />
          </View>
          <Text style={styles.featureTitle} numberOfLines={1} adjustsFontSizeToFit>{title}</Text>
          <View style={styles.featureCount}><Text style={styles.featureCountText}>{count}</Text></View>
          <Text style={styles.featureBody} numberOfLines={2}>{body}</Text>
        </LinearGradient>
      </PressableScale>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  features: { flexDirection: 'row', gap: space.md, marginBottom: space.xxl },
  feature: { flex: 1, minHeight: 168, padding: space.lg, borderRadius: radius.xl, gap: 6 },
  featureWide: { minHeight: 0 },
  featureTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: space.sm },
  featureIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  featureTitle: { color: '#fff', fontSize: 20, fontWeight: '900', letterSpacing: -0.4 },
  featureCount: { alignSelf: 'flex-start', backgroundColor: 'rgba(255,255,255,0.22)', paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999 },
  featureCountText: { color: '#fff', fontSize: 11.5, fontWeight: '800' },
  featureBody: { color: 'rgba(255,255,255,0.92)', fontSize: 12.5, lineHeight: 17, marginTop: 2 },
  hero: { paddingHorizontal: space.lg, paddingBottom: 84, overflow: 'hidden' },
  heroCredit: {
    position: 'absolute', right: space.lg, bottom: 44,
    color: 'rgba(255,255,255,0.6)', fontSize: 10,
  },
  inner: { width: '100%', alignSelf: 'center' },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 36 },
  brandMark: {
    width: 46, height: 46, borderRadius: 23, backgroundColor: '#fff',
    alignItems: 'center', justifyContent: 'center',
  },
  brandLogo: { width: 40, height: 40 },
  brandName: { color: '#fff', fontWeight: '800', letterSpacing: 0.6, fontSize: 15 },
  addBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#fff',
    paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999,
  },
  addBtnText: { color: '#122a20', fontWeight: '800', fontSize: 13 },
  heroKicker: { color: 'rgba(255,255,255,0.75)', fontWeight: '800', fontSize: 11.5, letterSpacing: 1.6 },
  heroTitle: { color: '#fff', fontSize: 44, lineHeight: 48, fontWeight: '900', letterSpacing: -1.2, marginTop: 10 },
  heroSub: { color: 'rgba(255,255,255,0.85)', fontSize: 15, marginTop: 10, marginBottom: 22 },
  heroSearch: {
    flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#fff',
    height: 54, borderRadius: radius.lg, paddingHorizontal: space.lg,
  },
  heroSearchText: { color: '#5f7268', fontSize: 15, flexShrink: 1 },
  sheet: {
    marginTop: -36, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl,
    paddingHorizontal: space.lg, paddingTop: space.xl,
  },
  notice: {
    flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1,
    borderRadius: radius.md, padding: space.md, marginBottom: space.lg,
  },
  noticeText: { fontSize: 13, flex: 1 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md, rowGap: space.lg },
  tile: { alignItems: 'center', gap: 6 },
  tileIcon: { width: 58, height: 58, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  tileLabel: { fontSize: 13, fontWeight: '700' },
  tileCount: { fontSize: 11, fontWeight: '600', marginTop: -4 },
  section: { marginTop: space.xxl },
  areaWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  areaChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: radius.lg,
    paddingHorizontal: 14, paddingVertical: 10,
  },
  areaName: { fontWeight: '700', fontSize: 14 },
  areaCount: { fontSize: 12.5, fontWeight: '600' },
  cta: {
    flexDirection: 'row', alignItems: 'center', gap: space.lg, flexWrap: 'wrap',
    padding: space.xl, borderRadius: radius.xl, borderWidth: 1,
  },
  ctaTitle: { fontSize: 17, fontWeight: '800' },
  ctaBody: { fontSize: 13.5, lineHeight: 19 },
  ctaBtn: { paddingHorizontal: 18, paddingVertical: 12, borderRadius: 999 },
  ctaBtnText: { fontWeight: '800', fontSize: 14 },
  footer: { textAlign: 'center', fontSize: 12, marginTop: space.xxl },
});
