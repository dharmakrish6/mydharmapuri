import { useMemo, useState } from 'react';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NativeAdCard } from '@/components/Ads';
import { PlaceCard } from '@/components/PlaceCard';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Seo } from '@/components/Seo';
import { CATEGORIES } from '@/lib/categories';
import { categorySeo } from '@/lib/seo';
import { Chip, EmptyState, SearchField } from '@/components/ui';
import { CATEGORY_BY_KEY } from '@/lib/categories';
import { usePlaces } from '@/lib/places';
import { matches } from '@/lib/search';
import { useSearchLog } from '@/lib/searchLog';
import type { CategoryKey, Place } from '@/lib/types';
import { useCardColumns } from '@/lib/layout';
import { space, useTheme } from '@/theme';

type Row = Place | { adSlot: number };

/** Pre-render one page per category (web static export). */
export function generateStaticParams() {
  return CATEGORIES.map((c) => ({ key: c.key }));
}

export default function CategoryScreen() {
  // ?type= opens one sub-type on its own, e.g. /category/services?type=Electrician
  const { key, type } = useLocalSearchParams<{ key: string; type?: string }>();
  const meta = CATEGORY_BY_KEY[key as CategoryKey];
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { places } = usePlaces();
  const [q, setQ] = useState('');
  const [taluk, setTaluk] = useState<string | null>(null);
  const [sub, setSub] = useState<string | null>(null);
  const { cols, itemWidth } = useCardColumns(space.md, space.lg);

  const inCategory = useMemo(
    () => places.filter((p) => p.category === key && (!type || (p.subcategory ?? 'Other') === type)),
    [places, key, type],
  );
  const taluks = useMemo(() => countBy(inCategory.map((p) => p.taluk)), [inCategory]);
  const subs = useMemo(
    () => countBy(inCategory.filter((p) => !taluk || p.taluk === taluk).map((p) => p.subcategory).filter((s): s is string => !!s)),
    [inCategory, taluk],
  );
  const results = useMemo(
    () => inCategory
      .filter((p) => (!taluk || p.taluk === taluk) && (!sub || p.subcategory === sub) && matches(p, q))
      .sort((a, b) => b.views - a.views || a.name.localeCompare(b.name)),
    [inCategory, taluk, sub, q],
  );
  useSearchLog(q, meta ? key : null, results.length);

  // In the app, a native ad card after the 4th listing and then every 10th (none on the website).
  const rows = useMemo<Row[]>(() => {
    if (Platform.OS === 'web') return results;
    const out: Row[] = [];
    results.forEach((p, i) => {
      out.push(p);
      if (i === 3 || (i > 3 && (i - 3) % 10 === 0)) out.push({ adSlot: i });
    });
    return out;
  }, [results]);

  if (!meta) return <Redirect href="/" />;
  const tint = c[meta.color];
  const title = type === 'Other' ? `Other ${meta.label.toLowerCase()}` : type || meta.label;

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Seo {...categorySeo(meta.key, [...inCategory].sort((a, b) => b.views - a.views))} />
      <Animated.FlatList
        key={`cols-${cols}`}
        numColumns={cols}
        columnWrapperStyle={cols > 1 ? styles.columns : undefined}
        data={rows}
        keyExtractor={(r) => ('adSlot' in r ? `ad-${r.adSlot}` : r.id)}
        // On the web render every listing up front so each place is a crawlable link in the HTML.
        initialNumToRender={Platform.OS === 'web' ? Math.max(results.length, 10) : 10}
        itemLayoutAnimation={LinearTransition.springify().damping(18)}
        contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <>
            <ScreenHeader
              title={title}
              subtitle={`${results.length} of ${inCategory.length} listings`}
              colors={[tint, tint + 'b3']}
              icon={<Ionicons name={meta.icon} size={28} color="rgba(255,255,255,0.9)" />}
            >
              <View style={{ marginTop: space.lg }}>
                <SearchField value={q} onChangeText={setQ} placeholder={`Search ${title.toLowerCase()}…`} />
              </View>
            </ScreenHeader>
            <View style={styles.filters}>
              <ChipRow>
                <Chip label="All areas" active={!taluk} onPress={() => { setTaluk(null); setSub(null); }} color={meta.color} count={inCategory.length} />
                {taluks.map(([t, n]) => (
                  <Chip key={t} label={t} active={taluk === t} onPress={() => { setTaluk(t); setSub(null); }} color={meta.color} count={n} />
                ))}
              </ChipRow>
              {!type && meta.subLabel && subs.length > 1 && (
                <ChipRow>
                  <Chip label={meta.subAll} active={!sub} onPress={() => setSub(null)} color={meta.color} />
                  {subs.map(([s, n]) => (
                    <Chip key={s} label={s} active={sub === s} onPress={() => setSub(s)} color={meta.color} count={n} />
                  ))}
                </ChipRow>
              )}
            </View>
          </>
        }
        renderItem={({ item, index }) => ('adSlot' in item ? (
          <NativeAdCard style={cols > 1 ? { width: itemWidth, marginTop: space.md } : styles.adItem} />
        ) : (
          <Animated.View entering={FadeInDown.delay(Math.min(index, 10) * 40).duration(350)} style={cols > 1 ? { width: itemWidth, marginTop: space.md } : styles.item}>
            <PlaceCard place={item} />
          </Animated.View>
        ))}
        ListEmptyComponent={<EmptyState icon="search" title="Nothing found" body="Try a different area, filter or search word." />}
      />
    </View>
  );
}

function ChipRow({ children }: { children: React.ReactNode }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
      {children}
    </ScrollView>
  );
}

function countBy(values: string[]): [string, number][] {
  const m = new Map<string, number>();
  for (const v of values) m.set(v, (m.get(v) ?? 0) + 1);
  return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]));
}

const styles = StyleSheet.create({
  filters: { paddingTop: space.lg, gap: space.sm, width: '100%', maxWidth: 1100, alignSelf: 'center' },
  chipRow: { gap: space.sm, paddingHorizontal: space.lg },
  adItem: { marginHorizontal: space.lg, marginTop: space.md },
  item: { paddingHorizontal: space.lg, marginTop: space.md, width: '100%', maxWidth: 1100, alignSelf: 'center' },
  columns: { gap: space.md, paddingHorizontal: space.lg, width: '100%', maxWidth: 1100, alignSelf: 'center' },
});
