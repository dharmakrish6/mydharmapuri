import { useEffect, useState, type ComponentProps } from 'react';
import { ActivityIndicator, Linking, Platform, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Image } from 'expo-image';
import { Ionicons, MaterialIcons } from '@expo/vector-icons';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AdBanner } from '@/components/Ads';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SITE_URL, Seo } from '@/components/Seo';
import { Badge, PressableScale } from '@/components/ui';
import seed from '@/data/properties.seed.json';
import { useAuth } from '@/lib/auth';
import { estimatedTotal, formatPrice, propertyPath, rupees, useProperties, type Property } from '@/lib/property';
import { NOT_FOUND_SEO, propertySeo } from '@/lib/seo';
import { useLayout } from '@/lib/layout';
import { radius, shadow, space, useTheme } from '@/theme';

/** Pre-render a page for every open listing in the bundled snapshot (web static export). */
export function generateStaticParams() {
  return (seed as Property[]).map((p) => ({ id: p.id }));
}

export default function PropertyScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { byId, lookup, resolved, markSold } = useProperties();
  const item = byId(id);

  useEffect(() => {
    if (!item && id) lookup(id);
  }, [item, id, lookup]);

  if (!item) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg }}>
        <ScreenHeader title="Property" colors={[c.orange, c.rose]} />
        {!resolved(id) ? (
          <ActivityIndicator style={{ marginTop: space.xxl }} color={c.orange} />
        ) : (
          <View style={styles.inner}>
            <Seo {...NOT_FOUND_SEO} />
            <Text style={{ color: c.ink, fontSize: 17, fontWeight: '700' }}>This property is no longer listed.</Text>
            <PressableScale href="/real-estate" style={{ marginTop: space.md }}>
              <Text style={{ color: c.orange, fontWeight: '700' }}>See all properties →</Text>
            </PressableScale>
          </View>
        )}
      </View>
    );
  }

  const open = item.status === 'approved';
  const mine = !!user && item.postedBy?.uid === user.uid;
  const tel = item.phone.replace(/[^\d+]/g, '');
  const wa = tel.replace(/^\+/, '').replace(/^0/, '').replace(/^(\d{10})$/, '91$1');
  const url = `${SITE_URL}${propertyPath(item)}`;
  const price = formatPrice(item);
  const total = estimatedTotal(item);
  const mapUrl = item.mapLink
    || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${item.locality}, ${item.taluk}, Dharmapuri, Tamil Nadu`)}`;

  const share = async () => {
    const details = `${item.title}\n${price}${item.negotiable ? ' (negotiable)' : ''} · ${item.size}\nPosted by owner on MyDharmapuri`;
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.share) {
      await navigator.share({ title: item.title, text: details, url }).catch(() => {});
    } else {
      await Share.share({ message: `${url}\n\n${details}`, title: item.title }).catch(() => {});
    }
  };
  const hello = `Hi ${item.ownerName}, I saw your property "${item.title}" (${price}) on MyDharmapuri: ${url}. Is it still available?`;

  return (
    <Animated.ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}>
      <Seo {...propertySeo(item)} />
      <ScreenHeader title={price} subtitle={item.title} colors={[c.orange, c.rose]} />

      <View style={styles.inner}>
        {!open && (
          <View style={[styles.banner, { backgroundColor: c.gold + '1f', borderColor: c.gold + '55' }]}>
            <Ionicons name="information-circle-outline" size={18} color={c.gold} />
            <Text style={{ color: c.ink, flex: 1 }}>
              {item.status === 'pending' ? 'Waiting for review — only you can see this listing until an admin approves it.'
                : item.status === 'sold' ? 'This property has been marked as sold.' : 'This listing was not approved.'}
            </Text>
          </View>
        )}

        <Gallery photos={item.photos} />

        <Animated.View entering={FadeInDown.duration(400)} style={[styles.card, { backgroundColor: c.card, borderColor: c.line }, shadow(c)]}>
          <View style={styles.tags}>
            <Badge label={item.deal === 'Rent' ? 'For rent' : 'For sale'} color={item.deal === 'Rent' ? c.violet : c.orange} />
            <Badge label="Posted by owner · no brokers" color={c.leaf} />
          </View>
          <Text style={[styles.price, { color: c.ink }]}>
            {price}{item.negotiable ? <Text style={{ fontSize: 14, color: c.muted, fontWeight: '600' }}>  negotiable</Text> : null}
          </Text>
          {total != null && (
            <Text style={{ color: c.muted, fontSize: 13.5, fontWeight: '600' }}>≈ {rupees(total)} for {item.size}</Text>
          )}
          <Text style={[styles.title, { color: c.ink }]}>{item.title}</Text>
          <View style={styles.facts}>
            <Fact icon="category" label="Type" value={item.propertyType} />
            <Fact icon="straighten" label="Size" value={item.size} />
            {item.bedrooms != null && <Fact icon="bed" label="Bedrooms" value={`${item.bedrooms} BHK`} />}
            <Fact icon="place" label="Location" value={`${item.locality}, ${item.taluk}`} />
            <Fact icon="person" label="Owner" value={item.ownerName} />
          </View>
        </Animated.View>

        {open && (
          <Animated.View entering={FadeInDown.delay(120).springify().damping(16)} style={styles.actions}>
            <Action icon="call" label="Call" color={c.leaf} onPress={() => Linking.openURL(`tel:${tel}`)} />
            <Action icon="logo-whatsapp" label="WhatsApp" color="#1f9e55"
              onPress={() => Linking.openURL(`https://wa.me/${wa}?text=${encodeURIComponent(hello)}`)} />
            <Action icon="navigate" label="Location" color={c.sky} onPress={() => Linking.openURL(mapUrl)} />
            <Action icon="share-social" label="Share" color={c.violet} onPress={share} />
          </Animated.View>
        )}

        {!!item.description && (
          <View style={styles.block}>
            <Text style={[styles.blockTitle, { color: c.ink }]}>About this property</Text>
            <Text style={[styles.body, { color: c.ink }]}>{item.description}</Text>
          </View>
        )}

        {mine && item.status !== 'sold' && (
          <PressableScale onPress={() => markSold(item.id).catch(() => {})} style={[styles.sold, { borderColor: c.crimson }]}>
            <Text style={{ color: c.crimson, fontWeight: '700' }}>Mark as {item.deal === 'Rent' ? 'rented' : 'sold'} (remove listing)</Text>
          </PressableScale>
        )}

        <View style={[styles.tip, { backgroundColor: c.card, borderColor: c.line }]}>
          <Ionicons name="shield-checkmark-outline" size={18} color={c.leaf} />
          <Text style={{ color: c.muted, flex: 1, fontSize: 12.5, lineHeight: 18 }}>
            Deal directly with the owner. Visit the property and check documents (patta, chitta, EC, approvals) before paying
            any advance. Report brokers or fake listings to admin@techieqa.com.
          </Text>
        </View>
        <AdBanner />
      </View>
    </Animated.ScrollView>
  );
}

/** Swipeable photos, one per screen width, with page dots. */
function Gallery({ photos }: { photos: string[] }) {
  const { c } = useTheme();
  const { pick } = useLayout();
  const [w, setW] = useState(0);
  // 4:3 on phones, wider on tablets/desktop, never taller than 460px.
  const height = w ? Math.min(460, w / pick({ sm: 4 / 3, md: 16 / 10, lg: 16 / 9 })) : 260;
  const [page, setPage] = useState(0);
  if (!photos.length) {
    return (
      <View style={[styles.noPhoto, { backgroundColor: c.orange + '14', borderColor: c.line }]}>
        <MaterialIcons name="home" size={44} color={c.orange} />
        <Text style={{ color: c.muted, fontSize: 12.5 }}>No photos yet</Text>
      </View>
    );
  }
  return (
    <View style={[styles.gallery, { height }]} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {w > 0 && (
        <ScrollView
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / w))}
          onScroll={Platform.OS === 'web' ? (e) => setPage(Math.round(e.nativeEvent.contentOffset.x / w)) : undefined}
          scrollEventThrottle={64}
        >
          {photos.map((uri, i) => (
            <Image key={uri} source={{ uri }} style={{ width: w, height: '100%' }} contentFit="cover" transition={200}
              accessibilityLabel={`Photo ${i + 1} of ${photos.length}`} />
          ))}
        </ScrollView>
      )}
      {photos.length > 1 && (
        <View style={styles.dots}>
          {photos.map((uri, i) => <View key={uri} style={[styles.dot, { opacity: i === page ? 1 : 0.45, width: i === page ? 16 : 6 }]} />)}
        </View>
      )}
    </View>
  );
}

function Fact({ icon, label, value }: { icon: ComponentProps<typeof MaterialIcons>['name']; label: string; value: string }) {
  const { c } = useTheme();
  return (
    <View style={styles.fact}>
      <MaterialIcons name={icon} size={17} color={c.muted} />
      <Text style={{ color: c.muted, width: 78, fontSize: 13.5 }}>{label}</Text>
      <Text style={{ color: c.ink, flex: 1, fontSize: 14.5, fontWeight: '600' }}>{value}</Text>
    </View>
  );
}

/** Tile button: tinted icon over a label, four to a row (same style as business pages). */
function Action({ icon, label, color, onPress }: { icon: ComponentProps<typeof Ionicons>['name']; label: string; color: string; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <PressableScale onPress={onPress} accessibilityLabel={label} containerStyle={{ flex: 1 }}
      style={[styles.action, { backgroundColor: c.card, borderColor: c.line }, shadow(c)]}>
      <View style={[styles.actionIcon, { backgroundColor: color + '1f' }]}>
        <Ionicons name={icon} size={20} color={color} />
      </View>
      <Text style={[styles.actionLabel, { color: c.ink }]} numberOfLines={1}>{label}</Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  inner: { width: '100%', maxWidth: 760, alignSelf: 'center', padding: space.lg, paddingTop: space.xl },
  banner: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderWidth: 1, borderRadius: radius.md, padding: space.md, marginBottom: space.lg },
  gallery: { height: 260, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: '#0002', marginBottom: space.lg },
  dots: { position: 'absolute', bottom: 10, alignSelf: 'center', flexDirection: 'row', gap: 5 },
  dot: { height: 6, borderRadius: 3, backgroundColor: '#fff' },
  noPhoto: { height: 160, borderRadius: radius.lg, borderWidth: 1, alignItems: 'center', justifyContent: 'center', gap: 6, marginBottom: space.lg },
  card: { gap: space.sm, padding: space.lg, borderRadius: radius.lg, borderWidth: 1 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  price: { fontSize: 26, fontWeight: '900', letterSpacing: -0.6, marginTop: 4 },
  title: { fontSize: 16, fontWeight: '700' },
  facts: { gap: 10, marginTop: space.sm },
  fact: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  actions: { flexDirection: 'row', gap: space.sm, marginTop: space.lg },
  action: { alignItems: 'center', gap: 8, paddingVertical: space.lg, borderRadius: radius.lg, borderWidth: 1 },
  actionIcon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  actionLabel: { fontSize: 12.5, fontWeight: '700' },
  block: { marginTop: space.xl, gap: space.sm },
  blockTitle: { fontSize: 17, fontWeight: '800' },
  body: { fontSize: 15, lineHeight: 22 },
  sold: { alignItems: 'center', borderWidth: 1, borderRadius: 999, paddingVertical: 12, marginTop: space.xl },
  tip: { flexDirection: 'row', gap: space.sm, borderWidth: 1, borderRadius: radius.md, padding: space.md, marginTop: space.xl },
});
