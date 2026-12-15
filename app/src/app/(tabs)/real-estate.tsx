import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Grid } from '@/components/Grid';
import { AdBanner } from '@/components/Ads';
import { PropertyCard } from '@/components/PropertyCard';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Seo } from '@/components/Seo';
import { Chip, PressableScale } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { TALUKS } from '@/lib/categories';
import { DEALS, PROPERTY_TYPES, comparablePrice, useProperties } from '@/lib/property';
import { realEstateSeo } from '@/lib/seo';
import { radius, space, useTheme } from '@/theme';

type Sort = 'new' | 'low' | 'high';

/** Houses, plots and land posted by owners, with sale/rent, type, area filters and price sort. */
export default function RealEstateScreen() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { properties, loading, refresh } = useProperties();
  const { user } = useAuth();
  const [deal, setDeal] = useState<string | null>(null);
  const [type, setType] = useState<string | null>(null);
  const [taluk, setTaluk] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<Sort>('new');

  useEffect(refresh, [refresh]);

  const shown = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const list = properties
      .filter((p) => !deal || p.deal === deal)
      .filter((p) => !type || p.propertyType === type)
      .filter((p) => !taluk || p.taluk === taluk)
      .filter((p) => words.every((w) => `${p.title} ${p.locality} ${p.description ?? ''}`.toLowerCase().includes(w)));
    if (sort === 'low') return [...list].sort((a, b) => comparablePrice(a) - comparablePrice(b));
    if (sort === 'high') return [...list].sort((a, b) => comparablePrice(b) - comparablePrice(a));
    return list;
  }, [properties, deal, type, taluk, q, sort]);

  return (
    <Animated.ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={{ paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled">
      <Seo {...realEstateSeo(properties)} />
      <ScreenHeader
        showBack={false}
        title="Real Estate"
        subtitle={properties.length ? `${properties.length} properties posted by owners · no brokers` : 'Posted directly by owners · no brokers'}
        colors={[c.orange, c.rose]}
        icon={<Ionicons name="home" size={26} color="rgba(255,255,255,0.9)" />}
      />

      <View style={styles.inner}>
        <View style={[styles.owner, { backgroundColor: c.card, borderColor: c.line }]}>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={[styles.ownerTitle, { color: c.ink }]}>Selling or renting? Post free</Text>
            <Text style={{ color: c.muted, fontSize: 13 }}>Add photos and your price. Buyers call you directly — no commission.</Text>
          </View>
          <PressableScale href="/real-estate/new" style={[styles.postBtn, { backgroundColor: c.orange }]}>
            <Ionicons name="add" size={18} color="#fff" />
            <Text style={styles.postBtnText}>Post property</Text>
          </PressableScale>
        </View>
        {user && (
          <PressableScale href="/real-estate/mine" haptic={false} style={{ alignSelf: 'flex-end', marginTop: space.sm }}>
            <Text style={{ color: c.orange, fontWeight: '700' }}>My listings →</Text>
          </PressableScale>
        )}

        <View style={[styles.search, { backgroundColor: c.card, borderColor: c.line }]}>
          <Ionicons name="search" size={18} color={c.muted} />
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder="Search locality, e.g. Collectorate, Bypass"
            placeholderTextColor={c.muted}
            style={[styles.searchInput, { color: c.ink }]}
          />
        </View>
        <View style={styles.chips}>
          <Chip label="Buy & rent" active={!deal} onPress={() => setDeal(null)} color="orange" />
          {DEALS.map((d) => <Chip key={d} label={d === 'Sale' ? 'For sale' : 'For rent'} active={deal === d} onPress={() => setDeal(deal === d ? null : d)} color="orange" />)}
        </View>
        <View style={styles.chips}>
          <Chip label="All types" active={!type} onPress={() => setType(null)} color="rose" />
          {PROPERTY_TYPES.map((t) => <Chip key={t} label={t} active={type === t} onPress={() => setType(type === t ? null : t)} color="rose" />)}
        </View>
        <View style={styles.chips}>
          <Chip label="All areas" active={!taluk} onPress={() => setTaluk(null)} />
          {TALUKS.map((t) => <Chip key={t} label={t} active={taluk === t} onPress={() => setTaluk(taluk === t ? null : t)} />)}
        </View>
        <View style={[styles.chips, { alignItems: 'center' }]}>
          <Text style={{ color: c.muted, fontSize: 13, fontWeight: '600' }}>Sort:</Text>
          <Chip label="Newest" active={sort === 'new'} onPress={() => setSort('new')} color="sky" />
          <Chip label="Price ↑" active={sort === 'low'} onPress={() => setSort('low')} color="sky" />
          <Chip label="Price ↓" active={sort === 'high'} onPress={() => setSort('high')} color="sky" />
        </View>

        {loading && !properties.length ? (
          <ActivityIndicator style={{ marginTop: space.xxl }} color={c.orange} />
        ) : shown.length ? (
          <Grid minItemWidth={340} maxColumns={3} style={{ marginTop: space.lg }}>
            {shown.map((p, i) => (
              <Animated.View key={p.id} entering={FadeInDown.delay(Math.min(i, 8) * 40).duration(350)} style={{ flex: 1 }}>
                <PropertyCard item={p} />
              </Animated.View>
            ))}
          </Grid>
        ) : (
          <View style={[styles.empty, { borderColor: c.line }]}>
            <Ionicons name="home-outline" size={32} color={c.muted} />
            <Text style={{ color: c.ink, fontWeight: '700', fontSize: 15.5 }}>
              {properties.length ? 'No properties match these filters' : 'No properties posted yet'}
            </Text>
            <Text style={{ color: c.muted, textAlign: 'center' }}>
              {properties.length ? 'Try another area or type.' : 'Owners in Dharmapuri can post the first one, free.'}
            </Text>
            {!properties.length && (
              <PressableScale onPress={() => router.push('/real-estate/new')} style={[styles.postBtn, { backgroundColor: c.orange, marginTop: space.sm }]}>
                <Text style={styles.postBtnText}>Post property</Text>
              </PressableScale>
            )}
          </View>
        )}

        <AdBanner />
        <Text style={{ color: c.muted, fontSize: 12, marginTop: space.xl, textAlign: 'center', lineHeight: 18 }}>
          Listings are posted by owners and checked by our team, but always verify documents (patta, EC, approvals)
          before paying any advance. Report brokers or fake listings to admin@techieqa.com.
        </Text>
      </View>
    </Animated.ScrollView>
  );
}

const styles = StyleSheet.create({
  inner: { width: '100%', maxWidth: 1100, alignSelf: 'center', paddingHorizontal: space.lg, paddingTop: space.xl },
  owner: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.lg, borderWidth: 1, flexWrap: 'wrap' },
  ownerTitle: { fontSize: 15.5, fontWeight: '800' },
  postBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 999 },
  postBtnText: { color: '#fff', fontWeight: '800', fontSize: 14 },
  search: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderWidth: 1, borderRadius: radius.lg, paddingHorizontal: space.md, height: 48, marginTop: space.lg },
  searchInput: { flex: 1, fontSize: 15, height: '100%' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.md },
  empty: { alignItems: 'center', gap: space.sm, padding: space.xl, borderRadius: radius.lg, borderWidth: 1, borderStyle: 'dashed', marginTop: space.lg },
});
