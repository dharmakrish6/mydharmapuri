import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeIn, FadeInDown, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScreenHeader, goBack } from '@/components/ScreenHeader';
import { Field, Input, Notice, SignInCard, SignedInRow } from '@/components/Form';
import { ListingPackages } from '@/components/ListingPackages';
import { Seo } from '@/components/Seo';
import { ServiceTypePicker } from '@/components/ServiceTypePicker';
import { SUBMIT_SEO } from '@/lib/seo';
import { Chip, PressableScale } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { CATEGORIES, CATEGORY_BY_KEY, TALUKS } from '@/lib/categories';
import { firebaseConfigured } from '@/lib/firebase';
import { usePlaces } from '@/lib/places';
import { SERVICE_TYPE_MAX } from '@/lib/services';
import type { CategoryKey } from '@/lib/types';
import { space, useTheme } from '@/theme';

export default function SubmitScreen() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { user, ready } = useAuth();
  const { submitPlace } = usePlaces();

  // Links can preselect a category: /submit?category=services&type=Plumber
  const params = useLocalSearchParams<{ category?: string; type?: string }>();
  const [pickedCategory, setCategory] = useState<CategoryKey | null>(null);
  const category = pickedCategory ?? CATEGORIES.find((x) => x.key === params.category)?.key ?? null;
  const [name, setName] = useState('');
  const [pickedSub, setSubcategory] = useState<string | null>(null);
  const subcategory = pickedSub ?? params.type?.slice(0, SERVICE_TYPE_MAX) ?? '';
  const [taluk, setTaluk] = useState<string | null>(null);
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const valid = category && name.trim().length >= 3 && taluk && address.trim().length >= 5
    && (category !== 'services' || subcategory.trim());

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const submit = () => run(async () => {
    if (!user || !valid) return;
    await submitPlace(
      {
        category: category!,
        name: name.trim(),
        subcategory: subcategory.trim() || null,
        taluk: taluk!,
        address: address.trim(),
        phone: phone.trim() || null,
        description: description.trim() || null,
      },
      { uid: user.uid, name: user.displayName, email: user.email },
    );
    setDone(true);
  });

  if (done) {
    return (
      <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={[styles.doneScroll, { paddingTop: insets.top + space.xl, paddingBottom: insets.bottom + 40 }]}>
        <View style={styles.doneTop}>
          <Animated.View entering={ZoomIn.springify().damping(12)} style={[styles.doneIcon, { backgroundColor: c.leaf }]}>
            <Ionicons name="checkmark" size={48} color="#fff" />
          </Animated.View>
          <Animated.Text entering={FadeInDown.delay(150)} style={[styles.doneTitle, { color: c.ink }]}>Thanks for adding it!</Animated.Text>
          <Animated.Text entering={FadeInDown.delay(220)} style={[styles.doneBody, { color: c.muted }]}>
            {name} has been sent for review. It will appear once an admin approves it, as a free listing.
          </Animated.Text>
        </View>
        <Animated.View entering={FadeInDown.delay(300)} style={styles.doneInner}>
          <ListingPackages business={{ name: name.trim(), taluk }} />
          <PressableScale onPress={() => router.replace('/')} style={[styles.primary, { backgroundColor: c.ink, alignSelf: 'center', marginTop: space.xl }]}>
            <Text style={[styles.primaryText, { color: c.bg }]}>Continue with free listing</Text>
          </PressableScale>
        </Animated.View>
      </ScrollView>
    );
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: c.bg }}>
      <Seo {...SUBMIT_SEO} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}>
        <ScreenHeader title="Add a place" subtitle="Every submission is reviewed before it goes live" colors={[c.heroFrom, c.heroTo]} />
        <View style={styles.inner}>
          {!firebaseConfigured ? (
            <Notice icon="construct-outline" text="Submissions open once the Firebase backend is connected." />
          ) : !ready ? (
            <ActivityIndicator style={{ marginTop: space.xxl }} color={c.leaf} />
          ) : !user ? (
            <SignInCard
              title="Sign in to add a place"
              body="We ask you to sign in so we can contact you if a detail needs checking. Your email is never shown publicly."
              onError={setError}
            />
          ) : (
            <Animated.View entering={FadeIn} style={{ gap: space.xl }}>
              <SignedInRow />

              <Field label="Category">
                <View style={styles.wrap}>
                  {CATEGORIES.map((cat) => (
                    <Chip key={cat.key} label={cat.label} color={cat.color} active={category === cat.key} onPress={() => { setCategory(cat.key); setSubcategory(''); }} />
                  ))}
                </View>
              </Field>
              <Field label="Name *">
                <Input value={name} onChangeText={setName} placeholder="e.g. Sri Murugan Hotel" />
              </Field>
              {category === 'services' ? (
                <Field label="Service category *">
                  <ServiceTypePicker value={subcategory} onChange={setSubcategory} />
                </Field>
              ) : category && CATEGORY_BY_KEY[category].subLabel && (
                <Field label={CATEGORY_BY_KEY[category].subLabel!}>
                  <Input value={subcategory} onChangeText={setSubcategory} maxLength={60} placeholder="e.g. Biryani, Eye Care, Budget…" />
                </Field>
              )}
              <Field label="Area (taluk) *">
                <View style={styles.wrap}>
                  {TALUKS.map((t) => <Chip key={t} label={t} active={taluk === t} onPress={() => setTaluk(t)} />)}
                </View>
              </Field>
              <Field label="Address *">
                <Input value={address} onChangeText={setAddress} placeholder="Door no, street, landmark, PIN" multiline />
              </Field>
              <Field label="Phone">
                <Input value={phone} onChangeText={setPhone} placeholder="Business phone (optional)" keyboardType="phone-pad" />
              </Field>
              <Field label="About">
                <Input value={description} onChangeText={setDescription} placeholder="Anything visitors should know (optional)" multiline />
              </Field>

              <PressableScale disabled={!valid || busy} onPress={submit} style={[styles.primary, { backgroundColor: c.leaf }]}>
                {busy ? <ActivityIndicator color="#fff" /> : <Text style={[styles.primaryText, { color: '#fff' }]}>Submit for review</Text>}
              </PressableScale>
            </Animated.View>
          )}
          {error && <Notice icon="alert-circle-outline" text={error} tone="error" />}
          <PressableScale onPress={goBack} haptic={false} style={{ alignSelf: 'center', marginTop: space.xl }}>
            <Text style={{ color: c.muted }}>Cancel</Text>
          </PressableScale>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  inner: { width: '100%', maxWidth: 680, alignSelf: 'center', padding: space.lg, paddingTop: space.xl },
  doneScroll: { paddingHorizontal: space.lg },
  doneTop: { alignItems: 'center', gap: space.md },
  doneInner: { width: '100%', maxWidth: 960, alignSelf: 'center' },
  doneIcon: { width: 96, height: 96, borderRadius: 48, alignItems: 'center', justifyContent: 'center', marginBottom: space.md },
  doneTitle: { fontSize: 24, fontWeight: '900' },
  doneBody: { fontSize: 15, textAlign: 'center', lineHeight: 22, maxWidth: 360, marginBottom: space.lg },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  primary: { alignItems: 'center', justifyContent: 'center', height: 52, borderRadius: 999, paddingHorizontal: 28 },
  primaryText: { fontWeight: '800', fontSize: 15.5 },
});
