import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons, MaterialIcons } from '@expo/vector-icons';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Grid } from '@/components/Grid';
import { PlaceCard } from '@/components/PlaceCard';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Seo } from '@/components/Seo';
import { Chip, PressableScale } from '@/components/ui';
import { placeArtIcon } from '@/lib/placeIcons';
import { usePlaces } from '@/lib/places';
import { urbanSeo } from '@/lib/seo';
import { SERVICE_TYPES } from '@/lib/services';
import { radius, shadow, space, useTheme } from '@/theme';

/** Urban Services: local service providers grouped by service type, plus the categories still waiting for a first listing. */
export default function UrbanServices() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { places } = usePlaces();

  const services = useMemo(
    () => places.filter((p) => p.category === 'services').sort((a, b) => b.views - a.views || a.name.localeCompare(b.name)),
    [places],
  );
  // Types with listings: built-in ones first (fixed order), then any that users or admins added.
  const groups = useMemo(() => {
    const byType = new Map<string, typeof services>();
    for (const p of services) {
      const type = p.subcategory ?? 'Other';
      byType.set(type, [...(byType.get(type) ?? []), p]);
    }
    const rank = (t: string) => (SERVICE_TYPES.includes(t) ? SERVICE_TYPES.indexOf(t) : SERVICE_TYPES.length);
    return [...byType]
      .map(([type, items]) => ({ type, items }))
      .sort((a, b) => rank(a.type) - rank(b.type) || a.type.localeCompare(b.type));
  }, [services]);
  const unlisted = SERVICE_TYPES.filter((t) => !groups.some((g) => g.type === t));
  const add = (type?: string) => router.push({ pathname: '/submit', params: { category: 'services', ...(type && { type }) } });

  return (
    <Animated.ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}>
      <Seo {...urbanSeo(services)} />
      <ScreenHeader
        showBack={false}
        title="Urban Services"
        subtitle={services.length ? `${services.length} trusted service providers across Dharmapuri` : "Dharmapuri's local services, in one place"}
        colors={[c.teal, c.violet]}
        icon={<Ionicons name="construct" size={26} color="rgba(255,255,255,0.9)" />}
      />

      <View style={styles.inner}>
        {/* Service type tiles */}
        <View style={styles.tiles}>
          {groups.map(({ type, items }, i) => (
            <Animated.View key={type} entering={FadeInDown.delay(60 + i * 50).springify().damping(16)} style={styles.tileWrap}>
              <View style={[styles.tile, { backgroundColor: c.card, borderColor: c.line }, shadow(c)]}>
                <View style={[styles.tileIcon, { backgroundColor: c.teal }]}>
                  <MaterialIcons name={placeArtIcon({ category: 'services', subcategory: type, name: type })} size={26} color="#fff" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.tileLabel, { color: c.ink }]}>{type}</Text>
                  <Text style={[styles.tileCount, { color: c.muted }]}>
                    {`${items.length} listing${items.length === 1 ? '' : 's'}`}
                  </Text>
                </View>
              </View>
            </Animated.View>
          ))}
        </View>

        {/* Providers per service type */}
        {groups.map(({ type, items }) => (
          <View key={type} style={styles.group}>
            <Text style={[styles.groupTitle, { color: c.ink }]}>{type === 'Other' ? 'Other services' : type} in Dharmapuri</Text>
            <Grid minItemWidth={340} maxColumns={3}>
              {items.map((p) => <PlaceCard key={p.id} place={p} />)}
            </Grid>
          </View>
        ))}

        {/* Categories without a listing yet: tap one to add the first */}
        <View style={styles.group}>
          <Text style={[styles.groupTitle, { color: c.ink }]}>Add your service</Text>
          <Text style={[styles.addHint, { color: c.muted }]}>Be the first listed in one of these categories.</Text>
          <View style={styles.chips}>
            {unlisted.map((type) => <Chip key={type} label={type} onPress={() => add(type)} />)}
          </View>
          <PressableScale onPress={() => add()} scaleTo={0.98} style={[styles.empty, { borderColor: c.line }]}>
            <Ionicons name="add-circle-outline" size={18} color={c.teal} />
            <Text style={{ color: c.muted, flex: 1 }}>Category not here? Add your business with your own category.</Text>
          </PressableScale>
        </View>
      </View>
    </Animated.ScrollView>
  );
}

const styles = StyleSheet.create({
  inner: { width: '100%', maxWidth: 1100, alignSelf: 'center', paddingHorizontal: space.lg, paddingTop: space.xl },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  tileWrap: { flexGrow: 1, flexBasis: 260 },
  tile: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.lg, borderWidth: 1 },
  tileIcon: { width: 52, height: 52, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  tileLabel: { fontSize: 15.5, fontWeight: '800' },
  tileCount: { fontSize: 12.5, fontWeight: '600', marginTop: 2 },
  group: { marginTop: space.xl },
  groupTitle: { fontSize: 18, fontWeight: '800', letterSpacing: -0.3, marginBottom: space.md },
  empty: {
    flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.md,
    borderRadius: radius.lg, borderWidth: 1, borderStyle: 'dashed',
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginBottom: space.md },
  addHint: { fontSize: 13.5, marginTop: -space.sm, marginBottom: space.md },
});
