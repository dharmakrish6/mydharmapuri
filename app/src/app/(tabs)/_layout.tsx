import { StyleSheet, Text, View } from 'react-native';
import { Tabs, type BottomTabBarProps } from 'expo-router/tabs';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SECTIONS, useWideWeb } from '@/components/TopNav';
import { PressableScale } from '@/components/ui';
import { shadow, space, useTheme } from '@/theme';

/** Main sections as tabs. Phones get a bottom tab bar; wide browser windows use the top bar in the root layout. */
export default function TabsLayout() {
  const wide = useWideWeb();
  return (
    <Tabs tabBar={(props) => (wide ? null : <TabBar {...props} />)} screenOptions={{ headerShown: false }}>
      {SECTIONS.map((s) => (
        <Tabs.Screen key={s.name} name={s.name} options={{ title: s.label }} />
      ))}
    </Tabs>
  );
}

function TabBar({ state }: BottomTabBarProps) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const current = state.routes[state.index]?.name;
  return (
    <View style={[styles.bar, { backgroundColor: c.card, borderTopColor: c.line, paddingBottom: Math.max(insets.bottom, space.sm) }, shadow(c, 2)]}>
      {SECTIONS.map((s) => {
        const on = s.name === current;
        return (
          <PressableScale key={s.name} href={s.href} accessibilityLabel={s.label} containerStyle={{ flex: 1 }} style={styles.item}>
            <View style={[styles.pill, on && { backgroundColor: c.leaf + '1f' }]}>
              <Ionicons name={(on ? s.icon : `${s.icon}-outline`) as never} size={21} color={on ? c.leaf : c.muted} />
            </View>
            <Text style={[styles.label, { color: on ? c.ink : c.muted, fontWeight: on ? '800' : '600' }]} numberOfLines={1}>{s.label}</Text>
          </PressableScale>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 6, paddingHorizontal: 4 },
  item: { alignItems: 'center', gap: 2, paddingVertical: 2 },
  pill: { width: 56, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 11 },
});
