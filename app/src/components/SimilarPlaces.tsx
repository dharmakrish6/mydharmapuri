import { Linking, Platform, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeIn } from 'react-native-reanimated';
import { PressableScale } from '@/components/ui';
import { CATEGORY_BY_KEY } from '@/lib/categories';
import { placePath, type Place } from '@/lib/types';
import { radius, space, useTheme } from '@/theme';

/** "Already listed?": places with a similar name, so people update the existing listing instead of adding it twice. */
export function SimilarPlaces({ matches, onPick, onDismiss }: {
  matches: Place[];
  onPick: (p: Place) => void;
  onDismiss: () => void;
}) {
  const { c } = useTheme();
  if (!matches.length) return null;
  // Web: open the listing in a new tab so the form keeps what was typed.
  const view = (p: Place) => (Platform.OS === 'web' ? Linking.openURL(placePath(p)) : router.push(placePath(p)));
  return (
    <Animated.View entering={FadeIn} style={[styles.box, { backgroundColor: c.gold + '14', borderColor: c.gold + '66' }]}>
      <View style={styles.head}>
        <Ionicons name="information-circle" size={20} color={c.gold} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[styles.title, { color: c.ink }]}>Already listed?</Text>
          <Text style={[styles.sub, { color: c.muted }]}>
            {matches.length === 1 ? 'This place has a similar name.' : 'These places have a similar name.'} If one is
            yours, update its details instead of adding it again.
          </Text>
        </View>
      </View>
      {matches.map((p) => (
        <View key={p.id} style={[styles.row, { backgroundColor: c.card, borderColor: c.line }]}>
          <View style={{ flex: 1, gap: 2, minWidth: 180 }}>
            <Text style={[styles.name, { color: c.ink }]} numberOfLines={2}>{p.name}</Text>
            <Text style={[styles.meta, { color: c.muted }]} numberOfLines={1}>
              {[p.subcategory || CATEGORY_BY_KEY[p.category]?.label, p.taluk].filter(Boolean).join(' · ')}
            </Text>
            {!!p.address && <Text style={[styles.meta, { color: c.muted }]} numberOfLines={1}>{p.address}</Text>}
            {!!p.phone && <Text style={[styles.meta, { color: c.muted }]} numberOfLines={1}>{p.phone}</Text>}
          </View>
          <View style={styles.actions}>
            <PressableScale onPress={() => onPick(p)} style={[styles.pick, { backgroundColor: c.leaf }]} accessibilityLabel={`Update ${p.name}`}>
              <Ionicons name="create-outline" size={15} color="#fff" />
              <Text style={styles.pickText}>Update this</Text>
            </PressableScale>
            <PressableScale onPress={() => view(p)} haptic={false} style={styles.view} accessibilityLabel={`View ${p.name}`}>
              <Text style={[styles.viewText, { color: c.muted }]}>View</Text>
            </PressableScale>
          </View>
        </View>
      ))}
      <PressableScale onPress={onDismiss} haptic={false} style={{ alignSelf: 'flex-start' }}>
        <Text style={[styles.dismiss, { color: c.muted }]}>None of these, add a new place</Text>
      </PressableScale>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: 1, borderRadius: radius.lg, padding: space.md, gap: space.sm },
  head: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' },
  title: { fontSize: 15, fontWeight: '800' },
  sub: { fontSize: 13, lineHeight: 18 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm, padding: space.sm + 2, borderRadius: radius.md, borderWidth: 1 },
  name: { fontSize: 14.5, fontWeight: '800' },
  meta: { fontSize: 12.5 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  pick: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 14, height: 36, borderRadius: 999 },
  pickText: { color: '#fff', fontWeight: '800', fontSize: 13 },
  view: { paddingHorizontal: 10, height: 36, justifyContent: 'center' },
  viewText: { fontWeight: '700', fontSize: 13 },
  dismiss: { fontSize: 12.5, fontWeight: '600', textDecorationLine: 'underline', paddingVertical: 2 },
});
