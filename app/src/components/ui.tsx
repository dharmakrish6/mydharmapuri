import { type ReactNode } from 'react';
import { Link, type Href } from 'expo-router';
import { Platform, Pressable, StyleSheet, Text, TextInput, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { radius, space, useTheme, type ColorKey } from '@/theme';

type PressableScaleProps = {
  children: ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  /** Layout style for the outer touch target (e.g. flex: 1 in a row). */
  containerStyle?: StyleProp<ViewStyle>;
  scaleTo?: number;
  haptic?: boolean;
  accessibilityLabel?: string;
  disabled?: boolean;
};

/**
 * Pressable that springs down slightly when touched. With `href` it navigates
 * there and renders a real <a href> on the web, so search engines can follow it.
 */
export function PressableScale({ href, ...props }: PressableScaleProps & { href?: Href }) {
  if (href && !props.disabled) {
    // Link's asChild (Slot) rejects style arrays, so pass flattened styles through it.
    return (
      <Link href={href} asChild>
        <ScalePressable
          {...props}
          style={StyleSheet.flatten(props.style)}
          containerStyle={StyleSheet.flatten(props.containerStyle)}
        />
      </Link>
    );
  }
  return <ScalePressable {...props} />;
}

function ScalePressable({
  children,
  onPress,
  style,
  containerStyle,
  scaleTo = 0.96,
  haptic = true,
  accessibilityLabel,
  disabled,
  ...linkProps
}: PressableScaleProps & Record<string, unknown>) {
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Pressable
      {...linkProps}
      accessibilityRole={linkProps.href ? 'link' : 'button'}
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      style={containerStyle}
      onPressIn={() => (scale.value = withSpring(scaleTo, { damping: 18, stiffness: 320 }))}
      onPressOut={() => (scale.value = withSpring(1, { damping: 14, stiffness: 260 }))}
      onPress={() => {
        if (haptic && Platform.OS !== 'web') Haptics.selectionAsync();
        onPress?.();
      }}
    >
      <Animated.View style={[style, animated, disabled && { opacity: 0.5 }]}>{children}</Animated.View>
    </Pressable>
  );
}

export function Chip({ label, active, onPress, color = 'leaf', count }: {
  label: string;
  active?: boolean;
  onPress?: () => void;
  color?: ColorKey;
  count?: number;
}) {
  const { c } = useTheme();
  const tint = c[color];
  return (
    <PressableScale onPress={onPress} haptic={false} style={[
      styles.chip,
      { backgroundColor: active ? tint : c.cardAlt },
    ]}>
      <Text style={[styles.chipText, { color: active ? '#fff' : c.ink }]}>{label}</Text>
      {count != null && <Text style={[styles.chipCount, { color: active ? 'rgba(255,255,255,0.8)' : c.muted }]}>{count}</Text>}
    </PressableScale>
  );
}

export function SearchField({ value, onChangeText, placeholder, autoFocus }: {
  value: string;
  onChangeText: (t: string) => void;
  placeholder: string;
  autoFocus?: boolean;
}) {
  const { c } = useTheme();
  return (
    <View style={[styles.search, { backgroundColor: c.cardAlt }]}>
      <Ionicons name="search" size={18} color={c.muted} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={c.muted}
        autoFocus={autoFocus}
        returnKeyType="search"
        style={[styles.searchInput, { color: c.ink }]}
      />
      {value.length > 0 && (
        <Pressable onPress={() => onChangeText('')} hitSlop={10} accessibilityLabel="Clear search">
          <Ionicons name="close-circle" size={18} color={c.muted} />
        </Pressable>
      )}
    </View>
  );
}

export function SectionTitle({ title, action, href }: { title: string; action?: ReactNode; href?: Href }) {
  const { c } = useTheme();
  return (
    <View style={styles.sectionHead}>
      <Text style={[styles.sectionTitle, { color: c.ink }]}>{title}</Text>
      {action}
      {href && (
        <PressableScale href={href} haptic={false} style={styles.seeAll}>
          <Text style={{ color: c.muted, fontWeight: '700', fontSize: 13 }}>See all</Text>
          <Ionicons name="chevron-forward" size={14} color={c.muted} />
        </PressableScale>
      )}
    </View>
  );
}

export function Badge({ label, color }: { label: string; color: string }) {
  return (
    <View style={[styles.badge, { backgroundColor: color + '22' }]}>
      <Text style={[styles.badgeText, { color }]}>{label}</Text>
    </View>
  );
}

export function EmptyState({ icon, title, body }: { icon: React.ComponentProps<typeof Ionicons>['name']; title: string; body: string }) {
  const { c } = useTheme();
  return (
    <View style={styles.empty}>
      <Ionicons name={icon} size={40} color={c.muted} />
      <Text style={[styles.emptyTitle, { color: c.ink }]}>{title}</Text>
      <Text style={[styles.emptyBody, { color: c.muted }]}>{body}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
  },
  chipText: { fontSize: 13, fontWeight: '700' },
  chipCount: { fontSize: 11, fontWeight: '700' },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    borderRadius: radius.lg,
    paddingHorizontal: space.lg,
    height: 50,
  },
  searchInput: { flex: 1, fontSize: 15, height: '100%', outlineWidth: 0 } as object,
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: space.md,
  },
  sectionTitle: { fontSize: 21, fontWeight: '800', letterSpacing: -0.5, flex: 1 },
  seeAll: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingVertical: 4 },
  badge: { alignSelf: 'flex-start', paddingHorizontal: 9, paddingVertical: 3, borderRadius: 8 },
  badgeText: { fontSize: 11.5, fontWeight: '700' },
  empty: { alignItems: 'center', paddingVertical: 48, paddingHorizontal: 24, gap: 8 },
  emptyTitle: { fontSize: 17, fontWeight: '700' },
  emptyBody: { fontSize: 14, textAlign: 'center', lineHeight: 20 },
});
