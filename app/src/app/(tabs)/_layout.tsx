import { Image, Platform, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Tabs, type BottomTabBarProps } from 'expo-router/tabs';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PressableScale } from '@/components/ui';
import { radius, shadow, space, useInBrowser, useTheme } from '@/theme';

/** The five main sections. Order here is the order in the bar. */
const TABS = {
  index: { label: 'Home', icon: 'home', href: '/' },
  jobs: { label: 'Jobs', icon: 'briefcase', href: '/jobs' },
  'urban-services': { label: 'Services', icon: 'construct', href: '/urban-services' },
  'real-estate': { label: 'Real Estate', icon: 'business', href: '/real-estate' },
  search: { label: 'Search', icon: 'search', href: '/search' },
} as const;
type TabName = keyof typeof TABS;

/** Wide browser windows get a top navigation bar; phones get a bottom tab bar. */
function useWide() {
  const { width } = useWindowDimensions();
  return Platform.OS === 'web' && useInBrowser() && width >= 900;
}

export default function TabsLayout() {
  const wide = useWide();
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} wide={wide} />}
      screenOptions={{ headerShown: false, tabBarPosition: wide ? 'top' : 'bottom' }}
    >
      {(Object.keys(TABS) as TabName[]).map((name) => (
        <Tabs.Screen key={name} name={name} options={{ title: TABS[name].label }} />
      ))}
    </Tabs>
  );
}

function TabBar({ state, wide }: BottomTabBarProps & { wide: boolean }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const current = state.routes[state.index]?.name;

  if (wide) {
    return (
      <View style={[styles.top, { backgroundColor: c.card + 'f2', borderBottomColor: c.line }]}>
        <View style={styles.topInner}>
          <PressableScale href="/" haptic={false} style={styles.brand} accessibilityLabel="MyDharmapuri home">
            <Image source={require('../../../assets/logo-mark.png')} style={styles.brandLogo} />
            <Text style={[styles.brandName, { color: c.ink }]}>MyDharmapuri</Text>
          </PressableScale>
          <View style={styles.topLinks}>
            {state.routes.map((r) => {
              const tab = TABS[r.name as TabName];
              if (!tab) return null;
              const on = r.name === current;
              return (
                <PressableScale key={r.key} href={tab.href} haptic={false} accessibilityLabel={tab.label}
                  style={[styles.topLink, on && { backgroundColor: c.cardAlt }]}>
                  <Ionicons name={(on ? tab.icon : `${tab.icon}-outline`) as never} size={17} color={on ? c.ink : c.muted} />
                  <Text style={[styles.topLabel, { color: on ? c.ink : c.muted }]}>{tab.label}</Text>
                </PressableScale>
              );
            })}
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.bottom, { backgroundColor: c.card, borderTopColor: c.line, paddingBottom: Math.max(insets.bottom, space.sm) }, shadow(c, 2)]}>
      {state.routes.map((r) => {
        const tab = TABS[r.name as TabName];
        if (!tab) return null;
        const on = r.name === current;
        return (
          <PressableScale key={r.key} href={tab.href} accessibilityLabel={tab.label} containerStyle={{ flex: 1 }} style={styles.item}>
            <View style={[styles.pill, on && { backgroundColor: c.leaf + '1f' }]}>
              <Ionicons name={(on ? tab.icon : `${tab.icon}-outline`) as never} size={21} color={on ? c.leaf : c.muted} />
            </View>
            <Text style={[styles.label, { color: on ? c.ink : c.muted, fontWeight: on ? '800' : '600' }]} numberOfLines={1}>{tab.label}</Text>
          </PressableScale>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bottom: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 6, paddingHorizontal: 4 },
  item: { alignItems: 'center', gap: 2, paddingVertical: 2 },
  pill: { width: 56, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 11 },
  top: { borderBottomWidth: StyleSheet.hairlineWidth, paddingHorizontal: space.lg },
  topInner: { width: '100%', maxWidth: 1100, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', height: 60 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandLogo: { width: 30, height: 30 },
  brandName: { fontSize: 16, fontWeight: '900', letterSpacing: -0.3 },
  topLinks: { flexDirection: 'row', gap: 4, marginLeft: 'auto' },
  topLink: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.sm },
  topLabel: { fontSize: 14, fontWeight: '700' },
});
