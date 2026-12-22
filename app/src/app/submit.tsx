import { useDeferredValue, useMemo, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeIn, FadeInDown, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScreenHeader, goBack } from '@/components/ScreenHeader';
import { Field, Input, Notice, SignInCard, SignedInRow } from '@/components/Form';
import { ListingPackages } from '@/components/ListingPackages';
import { SimilarPlaces } from '@/components/SimilarPlaces';
import { TourzinInvite, isTravelBusiness } from '@/components/TourzinInvite';
import { Seo } from '@/components/Seo';
import { ServiceTypePicker } from '@/components/ServiceTypePicker';
import { SUBMIT_SEO } from '@/lib/seo';
import { Chip, PressableScale } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { CATEGORIES, CATEGORY_BY_KEY, TALUKS } from '@/lib/categories';
import { firebaseConfigured } from '@/lib/firebase';
import { usePlaces, type NewPlaceInput } from '@/lib/places';
import { findSimilarPlaces } from '@/lib/similar';
import { SERVICE_TYPE_MAX } from '@/lib/services';
import type { CategoryKey, Place } from '@/lib/types';
import { space, useTheme } from '@/theme';

export default function SubmitScreen() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { user, ready } = useAuth();
  const { places, submitPlace, suggestUpdate } = usePlaces();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);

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
  // The existing listing being updated instead of adding a new place.
  const [updating, setUpdating] = useState<Place | null>(null);
  const [dismissedFor, setDismissedFor] = useState<string | null>(null);

  // Listed places with a similar name (many businesses were bulk-imported).
  const typedName = useDeferredValue(name);
  const similar = useMemo(
    () => (updating || typedName.trim().length < 3 ? [] : findSimilarPlaces(places, typedName, { taluk, category })),
    [places, typedName, taluk, category, updating],
  );
  const showSimilar = similar.length > 0 && dismissedFor !== typedName.trim().toLowerCase();

  const pickExisting = (p: Place) => {
    setUpdating(p);
    setCategory(p.category);
    setName(p.name);
    setSubcategory(p.subcategory ?? '');
    setTaluk(p.taluk);
    setAddress(p.address ?? '');
    setPhone(p.phone ?? '');
    setDescription(p.description ?? '');
    setError(null);
    scroll.current?.scrollTo({ y: 0, animated: true });
  };
  const addAsNew = () => {
    setUpdating(null);
    setDismissedFor(name.trim().toLowerCase());
  };

  const fields: NewPlaceInput = {
    category: category!,
    name: name.trim(),
    subcategory: subcategory.trim() || null,
    taluk: taluk!,
    address: address.trim(),
    phone: phone.trim() || null,
    description: description.trim() || null,
  };
  /** Only the fields that differ from the listing being updated. */
  const changes = useMemo(() => {
    if (!updating) return {};
    const out: Partial<NewPlaceInput> = {};
    const before: Record<keyof NewPlaceInput, string | null> = {
      category: updating.category, name: updating.name, subcategory: updating.subcategory, taluk: updating.taluk,
      address: updating.address, phone: updating.phone, description: updating.description,
    };
    for (const k of Object.keys(before) as (keyof NewPlaceInput)[]) {
      const now = fields[k] ?? null;
      if ((before[k] ?? null) !== (now === '' ? null : now)) (out as Record<string, unknown>)[k] = now === '' ? null : now;
    }
    return out;
  }, [updating, fields.category, fields.name, fields.subcategory, fields.taluk, fields.address, fields.phone, fields.description]); // eslint-disable-line react-hooks/exhaustive-deps
  const changed = Object.keys(changes).length > 0;

  const valid = category && name.trim().length >= 3 && taluk
    && (updating ? changed : address.trim().length >= 5)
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
    const who = { uid: user.uid, name: user.displayName, email: user.email };
    if (updating) await suggestUpdate(updating, changes, who);
    else await submitPlace(fields, who);
    setDone(true);
  });

  const travel = isTravelBusiness(name, subcategory);

  if (done) {
    return (
      <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={[styles.doneScroll, { paddingTop: insets.top + space.xl, paddingBottom: insets.bottom + 40 }]}>
        <View style={styles.doneTop}>
          <Animated.View entering={ZoomIn.springify().damping(12)} style={[styles.doneIcon, { backgroundColor: c.leaf }]}>
            <Ionicons name="checkmark" size={48} color="#fff" />
          </Animated.View>
          <Animated.Text entering={FadeInDown.delay(150)} style={[styles.doneTitle, { color: c.ink }]}>
            {updating ? 'Thanks for the update!' : 'Thanks for adding it!'}
          </Animated.Text>
          <Animated.Text entering={FadeInDown.delay(220)} style={[styles.doneBody, { color: c.muted }]}>
            {updating
              ? `Your changes to ${updating.name} have been sent for review. They will show once an admin approves them.`
              : `${name} has been sent for review. It will appear once an admin approves it, as a free listing.`}
          </Animated.Text>
        </View>
        <Animated.View entering={FadeInDown.delay(300)} style={styles.doneInner}>
          {travel && <TourzinInvite />}
          <ListingPackages business={{ name: name.trim(), taluk }} />
          <PressableScale onPress={() => router.replace('/')} style={[styles.primary, { backgroundColor: c.ink, alignSelf: 'center', marginTop: space.xl }]}>
            <Text style={[styles.primaryText, { color: c.bg }]}>{updating ? 'Back to home' : 'Continue with free listing'}</Text>
          </PressableScale>
        </Animated.View>
      </ScrollView>
    );
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: c.bg }}>
      <Seo {...SUBMIT_SEO} />
      <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}>
        <ScreenHeader
          title={updating ? 'Update a listing' : 'Add a place'}
          subtitle={updating ? 'Change what is wrong or missing; changes are reviewed before they go live' : 'Every submission is reviewed before it goes live'}
          colors={[c.heroFrom, c.heroTo]}
        />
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
              {updating && (
                <View style={[styles.updating, { backgroundColor: c.leaf + '14', borderColor: c.leaf + '66' }]}>
                  <Ionicons name="create-outline" size={20} color={c.leaf} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={{ color: c.ink, fontWeight: '800', fontSize: 15 }}>Updating: {updating.name}</Text>
                    <Text style={{ color: c.muted, fontSize: 13, lineHeight: 18 }}>
                      Its current details are filled in below. Change anything that is wrong or missing and send it for review.
                    </Text>
                    <PressableScale onPress={addAsNew} haptic={false} style={{ alignSelf: 'flex-start', marginTop: 2 }}>
                      <Text style={{ color: c.muted, fontSize: 12.5, fontWeight: '600', textDecorationLine: 'underline' }}>
                        Not this place? Add a new one instead
                      </Text>
                    </PressableScale>
                  </View>
                </View>
              )}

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
              {showSimilar && (
                <SimilarPlaces matches={similar} onPick={pickExisting} onDismiss={() => setDismissedFor(typedName.trim().toLowerCase())} />
              )}
              {category === 'services' ? (
                <Field label="Service category *">
                  <ServiceTypePicker value={subcategory} onChange={setSubcategory} />
                </Field>
              ) : category && CATEGORY_BY_KEY[category].subLabel && (
                <Field label={CATEGORY_BY_KEY[category].subLabel!}>
                  <Input value={subcategory} onChangeText={setSubcategory} maxLength={60} placeholder="e.g. Biryani, Eye Care, Budget…" />
                </Field>
              )}
              {travel && !updating && <TourzinInvite compact />}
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
                {busy ? <ActivityIndicator color="#fff" /> : (
                  <Text style={[styles.primaryText, { color: '#fff' }]}>{updating ? 'Send changes for review' : 'Submit for review'}</Text>
                )}
              </PressableScale>
              {updating && !changed && <Text style={{ color: c.muted, fontSize: 12.5, textAlign: 'center' }}>Change at least one detail to send an update.</Text>}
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
  updating: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start', borderWidth: 1, borderRadius: 16, padding: space.md },
  primary: { alignItems: 'center', justifyContent: 'center', height: 52, borderRadius: 999, paddingHorizontal: 28 },
  primaryText: { fontWeight: '800', fontSize: 15.5 },
});
