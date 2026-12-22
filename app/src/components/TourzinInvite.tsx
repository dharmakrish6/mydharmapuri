import { Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { radius, space, useTheme } from '@/theme';

/** Our partner site for tour buses, travels and taxis. */
export const TOURZIN_JOIN_URL = 'https://tourzin.com/for-operators/#join';

const TRAVEL_TYPES = new Set(['travel agency', 'taxi & car rental']);
const TRAVEL_WORDS = /\b(travels?|tours?|tourist|tour ?bus|bus(es)?|omni ?bus|mini ?bus|tempo ?traveller|taxi|cabs?|car rentals?|car hire|call ?taxi|drop ?taxi|holidays?|trips?)\b/i;

/** True for tour bus, travels, taxi and travel agency listings (by service type or name). */
export function isTravelBusiness(name: string, subcategory: string | null | undefined): boolean {
  const sub = (subcategory ?? '').trim().toLowerCase();
  return TRAVEL_TYPES.has(sub) || TRAVEL_WORDS.test(`${name} ${sub}`);
}

/** Asks tour bus / travels operators to also list on Tourzin. */
export function TourzinInvite({ compact }: { compact?: boolean }) {
  const { c } = useTheme();
  // Web: a real link that opens in a new tab (react-native-web renders href/hrefAttrs as <a>).
  const link = (Platform.OS === 'web'
    ? { href: TOURZIN_JOIN_URL, hrefAttrs: { target: '_blank', rel: 'noopener' } }
    : { onPress: () => Linking.openURL(TOURZIN_JOIN_URL) }) as object;
  return (
    <View style={[styles.card, { backgroundColor: c.card, borderColor: c.leaf + '66' }]}>
      <View style={styles.head}>
        <View style={[styles.icon, { backgroundColor: c.leaf + '1f' }]}>
          <Ionicons name="bus" size={20} color={c.leaf} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: c.ink }]}>Run tour buses or travels? List on Tourzin too</Text>
          <Text style={[styles.body, { color: c.muted }]}>
            {compact
              ? 'Tourzin is our partner site for tour buses and travels. Get trip bookings from travellers there as well.'
              : 'Tourzin is our partner site for tour bus and travels operators. Add your vehicles there too and get trip bookings from travellers across Tamil Nadu.'}
          </Text>
        </View>
      </View>
      <Pressable
        {...link}
        accessibilityRole="link"
        accessibilityLabel="Join Tourzin as an operator"
        style={({ pressed }) => [styles.btn, { backgroundColor: c.leaf, opacity: pressed ? 0.85 : 1 }]}
      >
        <Text style={styles.btnText}>Join Tourzin as an operator</Text>
        <Ionicons name="open-outline" size={15} color="#fff" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: radius.lg, padding: space.md, gap: space.sm, width: '100%' },
  head: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' },
  icon: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 15, fontWeight: '800' },
  body: { fontSize: 13.5, lineHeight: 19, marginTop: 2 },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 42, borderRadius: 999, alignSelf: 'flex-start', paddingHorizontal: space.lg },
  btnText: { color: '#fff', fontWeight: '800', fontSize: 14 },
});
