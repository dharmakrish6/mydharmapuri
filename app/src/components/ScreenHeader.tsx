import { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLayout } from '@/lib/layout';
import { radius, shadow, space, useTheme } from '@/theme';
import { PressableScale } from './ui';

export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

/**
 * Page header: a large title on a soft wash of the section's colour, with a round back button and the
 * section icon on a coloured tile. Tab pages (Jobs, Services…) pass `showBack={false}`.
 */
export function ScreenHeader({ title, subtitle, colors, icon, children, showBack = true }: {
  title: string;
  subtitle?: string;
  /** Section colours: the first tints the background wash, both fill the icon tile. */
  colors: [string, string];
  /** A white icon; it's shown on a tile filled with `colors`. */
  icon?: ReactNode;
  children?: ReactNode;
  showBack?: boolean;
}) {
  const { c, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { pick } = useLayout();
  const titleSize = pick({ xs: 27, sm: 32, md: 36, lg: 40 });
  return (
    <View style={[styles.header, { paddingTop: insets.top + space.md }]}>
      <LinearGradient
        colors={[colors[0] + (isDark ? '33' : '24'), colors[1] + (isDark ? '14' : '0d'), c.bg]}
        locations={[0, 0.6, 1]}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.inner}>
        <View style={[styles.row, !showBack && { justifyContent: 'flex-start' }]}>
          {showBack && (
            <PressableScale onPress={goBack} style={[styles.back, { backgroundColor: c.card }, shadow(c)]} accessibilityLabel="Back">
              <Ionicons name="chevron-back" size={20} color={c.ink} />
            </PressableScale>
          )}
          {icon && (
            <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.icon, shadow(c)]}>
              {icon}
            </LinearGradient>
          )}
        </View>
        <Animated.Text entering={FadeInDown.duration(400)} style={[styles.title, { color: c.ink, fontSize: titleSize, lineHeight: titleSize * 1.15 }]} numberOfLines={3}>{title}</Animated.Text>
        {subtitle && (
          <Animated.Text entering={FadeInDown.delay(50).duration(400)} style={[styles.subtitle, { color: c.muted }]}>{subtitle}</Animated.Text>
        )}
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { paddingBottom: space.md },
  inner: { width: '100%', maxWidth: 1100, alignSelf: 'center', paddingHorizontal: space.lg },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: space.lg, minHeight: 44 },
  back: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  icon: { width: 46, height: 46, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 32, fontWeight: '900', letterSpacing: -1, lineHeight: 37 },
  subtitle: { fontSize: 14.5, marginTop: 6, lineHeight: 20 },
});
