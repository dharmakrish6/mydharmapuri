import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { MaterialIcons } from '@expo/vector-icons';
import { estimatedTotal, formatPrice, propertyPath, rupees, type Property } from '@/lib/property';
import { radius, shadow, space, useTheme } from '@/theme';
import { Badge, PressableScale } from './ui';

const TYPE_ICON = {
  House: 'house', 'Plot / Site': 'crop-square', 'Agricultural land': 'grass', Apartment: 'apartment', Commercial: 'storefront',
} as const;

/** A property listing: first photo, asking price, title, locality and size. */
export function PropertyCard({ item, showStatus }: { item: Property; showStatus?: boolean }) {
  const { c } = useTheme();
  const statusColor = { approved: c.leaf, pending: c.gold, rejected: c.crimson, sold: c.muted }[item.status];
  const statusLabel = { approved: 'Live', pending: 'Waiting for review', rejected: 'Not approved', sold: 'Sold' }[item.status];
  return (
    <PressableScale href={propertyPath(item)} scaleTo={0.98} style={[styles.card, { backgroundColor: c.card, borderColor: c.line }, shadow(c)]}>
      <View style={[styles.photo, { backgroundColor: c.orange + '1f' }]}>
        {item.photos[0] ? (
          <Image source={{ uri: item.photos[0] }} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} />
        ) : (
          <MaterialIcons name={TYPE_ICON[item.propertyType] ?? 'home'} size={36} color={c.orange} />
        )}
        {item.photos.length > 1 && (
          <View style={styles.count}><MaterialIcons name="photo-library" size={12} color="#fff" /><Text style={styles.countText}>{item.photos.length}</Text></View>
        )}
      </View>
      <View style={{ flex: 1, gap: 3, paddingVertical: 2 }}>
        <Text style={[styles.price, { color: c.ink }]}>
          {formatPrice(item)}
          {item.negotiable ? <Text style={{ color: c.muted, fontSize: 12, fontWeight: '600' }}> · negotiable</Text> : null}
        </Text>
        {estimatedTotal(item) != null && (
          <Text style={{ color: c.muted, fontSize: 12, fontWeight: '600' }}>≈ {rupees(estimatedTotal(item)!)} total</Text>
        )}
        <Text style={[styles.title, { color: c.ink }]} numberOfLines={2}>{item.title}</Text>
        <Text style={{ color: c.muted, fontSize: 12.5 }} numberOfLines={1}>{[item.size, item.taluk].filter(Boolean).join(' · ')}</Text>
        <View style={styles.tags}>
          <Badge label={item.deal === 'Rent' ? 'For rent' : 'For sale'} color={item.deal === 'Rent' ? c.violet : c.orange} />
          <Badge label="Owner" color={c.leaf} />
          {showStatus && <Badge label={statusLabel} color={statusColor} />}
        </View>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', gap: space.md, padding: space.sm, borderRadius: radius.lg, borderWidth: 1 },
  photo: { width: 112, minHeight: 112, borderRadius: radius.md, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  count: {
    position: 'absolute', right: 6, bottom: 6, flexDirection: 'row', alignItems: 'center', gap: 3,
    backgroundColor: 'rgba(0,0,0,0.55)', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 999,
  },
  countText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  price: { fontSize: 18, fontWeight: '900', letterSpacing: -0.3 },
  title: { fontSize: 14.5, fontWeight: '700' },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
});
