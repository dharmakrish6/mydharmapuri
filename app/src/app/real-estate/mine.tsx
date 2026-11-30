import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SignInCard, SignedInRow } from '@/components/Form';
import { PropertyCard } from '@/components/PropertyCard';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Seo } from '@/components/Seo';
import { PressableScale } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { useMyProperties } from '@/lib/property';
import { space, useTheme } from '@/theme';

/** The signed-in owner's listings with their review status. Open one to mark it sold. */
export default function MyPropertiesScreen() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { user, ready } = useAuth();
  const { items, loading } = useMyProperties(user?.uid);

  return (
    <Animated.ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}>
      <Seo title="My property listings – MyDharmapuri" description="Your property listings on MyDharmapuri." path="/real-estate/mine" noindex />
      <ScreenHeader title="My listings" subtitle="Open a listing to see it or mark it sold" colors={[c.orange, c.rose]}
        icon={<Ionicons name="home" size={26} color="rgba(255,255,255,0.9)" />} />
      <View style={styles.inner}>
        {!ready ? (
          <ActivityIndicator color={c.orange} />
        ) : !user ? (
          <SignInCard title="Sign in to see your listings" body="Use the Google account you posted with." onError={() => {}} />
        ) : (
          <View style={{ gap: space.md }}>
            <SignedInRow />
            {loading ? <ActivityIndicator color={c.orange} /> : items.length ? (
              items.map((p) => <PropertyCard key={p.id} item={p} showStatus />)
            ) : (
              <Text style={{ color: c.muted, textAlign: 'center', marginVertical: space.xl }}>You haven’t posted any property yet.</Text>
            )}
            <PressableScale href="/real-estate/new" style={[styles.btn, { backgroundColor: c.orange }]}>
              <Ionicons name="add" size={18} color="#fff" />
              <Text style={{ color: '#fff', fontWeight: '800' }}>Post property</Text>
            </PressableScale>
          </View>
        )}
      </View>
    </Animated.ScrollView>
  );
}

const styles = StyleSheet.create({
  inner: { width: '100%', maxWidth: 760, alignSelf: 'center', padding: space.lg, paddingTop: space.xl },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, height: 48, borderRadius: 999, marginTop: space.md },
});
