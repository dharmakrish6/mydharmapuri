import { Linking, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Grid } from '@/components/Grid';
import { PressableScale } from '@/components/ui';
import { PACKAGES, SALES_PHONE_LABEL, packagePrice, packageWhatsAppUrl } from '@/lib/packages';
import { radius, shadow, space, useTheme } from '@/theme';

const WHATSAPP_GREEN = '#1f9e55';

/** Optional paid packages, shown after a business is added. The free listing is what they already have. */
export function ListingPackages({ business }: { business: { name: string; taluk?: string | null } }) {
  const { c } = useTheme();
  return (
    <View style={styles.wrap}>
      <Text style={[styles.title, { color: c.ink }]}>Want more customers?</Text>
      <Text style={[styles.sub, { color: c.muted }]}>
        Your free listing is all set. If you want more visibility, pick a package and message us on WhatsApp to pay
        and get started. This is optional.
      </Text>
      <Grid minItemWidth={250} maxColumns={3} style={{ marginTop: space.md }}>
        {PACKAGES.map((p) => {
          const free = p.price === 0;
          return (
            <View
              key={p.id}
              style={[styles.card, { backgroundColor: c.card, borderColor: free ? c.leaf : c.line }, shadow(c)]}
            >
              <View style={styles.head}>
                <Text style={[styles.name, { color: c.ink }]}>{p.name}</Text>
                {free && (
                  <View style={[styles.tag, { backgroundColor: c.leaf + '22' }]}>
                    <Ionicons name="checkmark-circle" size={13} color={c.leaf} />
                    <Text style={[styles.tagText, { color: c.leaf }]}>Your plan</Text>
                  </View>
                )}
              </View>
              <Text style={[styles.price, { color: free ? c.leaf : c.ink }]}>{packagePrice(p)}</Text>
              <View style={styles.benefits}>
                {p.benefits.map((b) => (
                  <View key={b} style={styles.benefit}>
                    <Ionicons name="checkmark" size={15} color={c.leaf} style={{ marginTop: 2 }} />
                    <Text style={[styles.benefitText, { color: c.muted }]}>{b}</Text>
                  </View>
                ))}
              </View>
              {free ? (
                <Text style={[styles.included, { color: c.muted }]}>Included, no payment needed</Text>
              ) : (
                <PressableScale
                  onPress={() => Linking.openURL(packageWhatsAppUrl(p, business))}
                  style={[styles.btn, { backgroundColor: WHATSAPP_GREEN }]}
                  accessibilityLabel={`Ask about ${p.name} on WhatsApp`}
                >
                  <Ionicons name="logo-whatsapp" size={17} color="#fff" />
                  <Text style={styles.btnText}>Ask on WhatsApp</Text>
                </PressableScale>
              )}
            </View>
          );
        })}
      </Grid>
      <Text style={[styles.note, { color: c.muted }]}>
        Payments are arranged on WhatsApp at {SALES_PHONE_LABEL}. Paid features start once your listing is approved
        and payment is confirmed. Paid plans include My business: sign in at mydharmapuri.com/my-business to edit your
        listing, add photos and see your analytics.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: '100%', marginTop: space.md },
  title: { fontSize: 20, fontWeight: '900', textAlign: 'center' },
  sub: { fontSize: 14, lineHeight: 20, textAlign: 'center', marginTop: space.xs, maxWidth: 520, alignSelf: 'center' },
  card: { flex: 1, padding: space.md, borderRadius: radius.lg, borderWidth: 1, gap: space.sm },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm, flexWrap: 'wrap' },
  name: { fontSize: 15.5, fontWeight: '800' },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  tagText: { fontSize: 11.5, fontWeight: '800' },
  price: { fontSize: 22, fontWeight: '900' },
  benefits: { gap: 4, flex: 1 },
  benefit: { flexDirection: 'row', gap: 6 },
  benefitText: { fontSize: 13.5, lineHeight: 19, flex: 1 },
  included: { fontSize: 12.5, fontWeight: '600', paddingVertical: 10, textAlign: 'center' },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 42, borderRadius: 999 },
  btnText: { color: '#fff', fontWeight: '800', fontSize: 14 },
  note: { fontSize: 12, textAlign: 'center', marginTop: space.lg, lineHeight: 18 },
});
