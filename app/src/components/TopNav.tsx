import { Image, Platform, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { usePathname } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { radius, space, useInBrowser, useTheme } from '@/theme';
import { PressableScale } from './ui';

/** The five main sections, shared by the phone tab bar and the desktop top bar. */
export const SECTIONS = [
  { name: 'index', label: 'Home', icon: 'home', href: '/' },
  { name: 'jobs', label: 'Jobs', icon: 'briefcase', href: '/jobs' },
  { name: 'urban-services', label: 'Services', icon: 'construct', href: '/urban-services' },
  { name: 'real-estate', label: 'Real Estate', icon: 'business', href: '/real-estate' },
  { name: 'search', label: 'Search', icon: 'search', href: '/search' },
] as const;

/** True in browser windows 900px or wider, where the top bar replaces the bottom tab bar. */
export function useWideWeb() {
  const { width } = useWindowDimensions();
  const inBrowser = useInBrowser();
  return Platform.OS === 'web' && inBrowser && width >= 900;
}

/** Which section a path belongs to (/jobs/abc → Jobs). */
function sectionOf(path: string) {
  if (path === '/') return 'index';
  const first = path.split('/')[1];
  return SECTIONS.find((s) => s.name === first)?.name ?? null;
}

/** Desktop navigation bar shown above every page on wide browser windows. */
export function TopNav() {
  const { c } = useTheme();
  const wide = useWideWeb();
  const current = sectionOf(usePathname());
  if (!wide) return null;
  return (
    <View style={[styles.bar, { backgroundColor: c.card, borderBottomColor: c.line }]}>
      <View style={styles.inner}>
        <PressableScale href="/" haptic={false} style={styles.brand} accessibilityLabel="MyDharmapuri home">
          <Image source={require('../../assets/logo-mark.png')} style={styles.logo} />
          <Text style={[styles.name, { color: c.ink }]}>MyDharmapuri</Text>
        </PressableScale>
        <View style={styles.links}>
          {SECTIONS.map((s) => {
            const on = s.name === current;
            return (
              <PressableScale key={s.name} href={s.href} haptic={false} accessibilityLabel={s.label}
                style={[styles.link, on && { backgroundColor: c.cardAlt }]}>
                <Ionicons name={(on ? s.icon : `${s.icon}-outline`) as never} size={17} color={on ? c.ink : c.muted} />
                <Text style={[styles.label, { color: on ? c.ink : c.muted }]}>{s.label}</Text>
              </PressableScale>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { borderBottomWidth: StyleSheet.hairlineWidth, paddingHorizontal: space.lg },
  inner: { width: '100%', maxWidth: 1100, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', height: 60 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  logo: { width: 30, height: 30 },
  name: { fontSize: 16, fontWeight: '900', letterSpacing: -0.3 },
  links: { flexDirection: 'row', gap: 4, marginLeft: 'auto' },
  link: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.sm },
  label: { fontSize: 14, fontWeight: '700' },
});
