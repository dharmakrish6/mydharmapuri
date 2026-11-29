import { useState, type ComponentProps, type ReactNode } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeIn } from 'react-native-reanimated';
import { PressableScale } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { radius, shadow, space, useTheme } from '@/theme';

/** Shared pieces for the "Add a place" and "Post a job" forms. */

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  const { c } = useTheme();
  return (
    <View style={{ gap: space.sm }}>
      <Text style={[styles.label, { color: c.ink }]}>{label}</Text>
      {children}
      {hint && <Text style={{ color: c.muted, fontSize: 12.5 }}>{hint}</Text>}
    </View>
  );
}

export function Input({ multiline, style, ...props }: ComponentProps<typeof TextInput>) {
  const { c } = useTheme();
  return (
    <TextInput
      {...props}
      multiline={multiline}
      placeholderTextColor={c.muted}
      style={[styles.input, { color: c.ink, backgroundColor: c.card, borderColor: c.line }, multiline && { minHeight: 84, textAlignVertical: 'top' }, style]}
    />
  );
}

export function Notice({ icon, text, tone }: { icon: ComponentProps<typeof Ionicons>['name']; text: string; tone?: 'error' }) {
  const { c } = useTheme();
  const color = tone === 'error' ? c.crimson : c.gold;
  return (
    <View style={[styles.notice, { backgroundColor: color + '1f', borderColor: color + '55' }]}>
      <Ionicons name={icon} size={18} color={color} />
      <Text style={{ color: c.ink, flex: 1, fontSize: 13.5 }}>{text}</Text>
    </View>
  );
}

/** "Sign in with Google" card shown before a form. */
export function SignInCard({ title, body, onError }: { title: string; body: string; onError: (msg: string) => void }) {
  const { c } = useTheme();
  const { canSignIn, signIn } = useAuth();
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try {
      await signIn();
    } catch (e) {
      onError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Animated.View entering={FadeIn} style={[styles.card, { backgroundColor: c.card, borderColor: c.line }, shadow(c)]}>
      <Ionicons name="person-circle-outline" size={44} color={c.leaf} />
      <Text style={[styles.cardTitle, { color: c.ink }]}>{title}</Text>
      <Text style={[styles.cardBody, { color: c.muted }]}>{body}</Text>
      <PressableScale disabled={busy || !canSignIn} onPress={go} style={[styles.google, { borderColor: c.line, backgroundColor: c.bg }]}>
        <Ionicons name="logo-google" size={18} color={c.ink} />
        <Text style={[styles.googleText, { color: c.ink }]}>{busy ? 'Signing in…' : 'Continue with Google'}</Text>
      </PressableScale>
      {!canSignIn && (
        <Text style={[styles.cardBody, { color: c.muted, fontSize: 12 }]}>Google sign-in on phones needs the installed app build (not Expo Go).</Text>
      )}
    </Animated.View>
  );
}

/** "Signed in as … · Sign out" row. */
export function SignedInRow() {
  const { c } = useTheme();
  const { user, signOut } = useAuth();
  if (!user) return null;
  return (
    <View style={styles.signedIn}>
      <Text style={{ color: c.muted, flex: 1 }} numberOfLines={1}>Signed in as {user.email ?? user.displayName}</Text>
      <PressableScale onPress={() => signOut().catch(() => {})} haptic={false}><Text style={{ color: c.leaf, fontWeight: '700' }}>Sign out</Text></PressableScale>
    </View>
  );
}

export const formStyles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  primary: { alignItems: 'center', justifyContent: 'center', height: 52, borderRadius: 999, paddingHorizontal: 28 },
  primaryText: { fontWeight: '800', fontSize: 15.5 },
});

const styles = StyleSheet.create({
  label: { fontSize: 14, fontWeight: '700' },
  input: { borderWidth: 1, borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: 12, fontSize: 15 },
  notice: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderWidth: 1, borderRadius: radius.md, padding: space.md, marginTop: space.lg },
  card: { alignItems: 'center', gap: space.md, padding: space.xl, borderRadius: radius.xl, borderWidth: 1 },
  cardTitle: { fontSize: 19, fontWeight: '800' },
  cardBody: { fontSize: 14, lineHeight: 20, textAlign: 'center' },
  google: {
    flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1,
    borderRadius: 999, paddingHorizontal: 22, paddingVertical: 13, marginTop: space.sm,
  },
  googleText: { fontWeight: '700', fontSize: 15 },
  signedIn: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});
