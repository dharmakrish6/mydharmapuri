import { useMemo, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeIn, FadeInDown, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Field, Input, Notice, SignInCard, SignedInRow, formStyles } from '@/components/Form';
import { ScreenHeader, goBack } from '@/components/ScreenHeader';
import { Seo } from '@/components/Seo';
import { Chip, PressableScale } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { CATEGORY_BY_KEY, TALUKS } from '@/lib/categories';
import { firebaseConfigured } from '@/lib/firebase';
import { JOB_TYPES, useJobs, type JobType } from '@/lib/jobs';
import { usePlaces } from '@/lib/places';
import { POST_JOB_SEO } from '@/lib/seo';
import type { Place } from '@/lib/types';
import { radius, space, useTheme } from '@/theme';

/** Post a job opening: pick the business from the directory (or type a new one), then the job details. */
export default function PostJobScreen() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { user, ready } = useAuth();
  const { places } = usePlaces();
  const { postJob } = useJobs();

  // Business
  const [place, setPlace] = useState<Place | null>(null);
  const [businessQ, setBusinessQ] = useState('');
  const [newBusiness, setNewBusiness] = useState(false);
  const [taluk, setTaluk] = useState<string | null>(null);
  const [address, setAddress] = useState('');
  // Job
  const [title, setTitle] = useState('');
  const [jobType, setJobType] = useState<JobType>('Full-time');
  const [openings, setOpenings] = useState('');
  const [salary, setSalary] = useState('');
  const [description, setDescription] = useState('');
  const [phone, setPhone] = useState('');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [posted, setPosted] = useState<string | null>(null);

  const matches = useMemo(() => {
    const words = businessQ.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    return places.filter((p) => words.every((w) => p.name.toLowerCase().includes(w))).slice(0, 6);
  }, [places, businessQ]);

  const pick = (p: Place) => {
    setPlace(p);
    setNewBusiness(false);
    if (!phone && p.phone) setPhone(p.phone);
  };

  const businessName = place ? place.name : businessQ.trim();
  const businessOk = place || (newBusiness && businessName.length >= 3 && taluk);
  const count = openings ? Number(openings) : null;
  const valid = businessOk && title.trim().length >= 3 && description.trim().length >= 20
    && phone.replace(/\D/g, '').length >= 10 && (count === null || (Number.isInteger(count) && count >= 1 && count <= 500));

  const submit = async () => {
    if (!user || !valid) return;
    setBusy(true);
    setError(null);
    try {
      const id = await postJob(
        {
          title: title.trim(),
          businessName,
          placeId: place?.id ?? null,
          taluk: place?.taluk ?? taluk!,
          address: (place ? place.address : address.trim()) || null,
          jobType,
          salary: salary.trim() || null,
          openings: count,
          description: description.trim(),
          phone: phone.trim(),
        },
        { uid: user.uid, name: user.displayName, email: user.email },
      );
      setPosted(id);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  if (posted) {
    return (
      <View style={[styles.center, { backgroundColor: c.bg, paddingTop: insets.top }]}>
        <Animated.View entering={ZoomIn.springify().damping(12)} style={[styles.doneIcon, { backgroundColor: c.sky }]}>
          <Ionicons name="checkmark" size={48} color="#fff" />
        </Animated.View>
        <Animated.Text entering={FadeInDown.delay(150)} style={[styles.doneTitle, { color: c.ink }]}>Job posted!</Animated.Text>
        <Animated.Text entering={FadeInDown.delay(220)} style={[styles.doneBody, { color: c.muted }]}>
          {`“${title}” will appear on the Jobs page`} once an admin approves it, usually within a day. You can see it under My job posts.
        </Animated.Text>
        <Animated.View entering={FadeInDown.delay(300)} style={{ gap: space.md }}>
          <PressableScale onPress={() => router.replace('/jobs/mine')} style={[formStyles.primary, { backgroundColor: c.ink }]}>
            <Text style={[formStyles.primaryText, { color: c.bg }]}>My job posts</Text>
          </PressableScale>
          <PressableScale onPress={() => router.replace('/jobs')} haptic={false} style={{ alignSelf: 'center' }}>
            <Text style={{ color: c.muted }}>Back to jobs</Text>
          </PressableScale>
        </Animated.View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: c.bg }}>
      <Seo {...POST_JOB_SEO} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}>
        <ScreenHeader title="Post a job" subtitle="Free for Dharmapuri businesses · reviewed before it goes live" colors={[c.sky, c.violet]} />
        <View style={styles.inner}>
          {!firebaseConfigured ? (
            <Notice icon="construct-outline" text="Posting opens once the Firebase backend is connected." />
          ) : !ready ? (
            <ActivityIndicator style={{ marginTop: space.xxl }} color={c.sky} />
          ) : !user ? (
            <SignInCard
              title="Sign in to post a job"
              body="Business owners sign in with Google so we can check posts are genuine. Your email is never shown publicly."
              onError={setError}
            />
          ) : (
            <Animated.View entering={FadeIn} style={{ gap: space.xl }}>
              <SignedInRow />

              <Text style={[styles.section, { color: c.ink }]}>1. Your business</Text>
              {place ? (
                <View style={[styles.picked, { backgroundColor: c.card, borderColor: c.sky }]}>
                  <Ionicons name="checkmark-circle" size={22} color={c.sky} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: c.ink, fontWeight: '800', fontSize: 15 }}>{place.name}</Text>
                    <Text style={{ color: c.muted, fontSize: 12.5 }}>{CATEGORY_BY_KEY[place.category].label} · {place.taluk}</Text>
                  </View>
                  <PressableScale onPress={() => { setPlace(null); setBusinessQ(''); }} haptic={false}>
                    <Text style={{ color: c.sky, fontWeight: '700' }}>Change</Text>
                  </PressableScale>
                </View>
              ) : (
                <Field
                  label="Business name *"
                  hint={newBusiness ? undefined : 'Start typing; pick your business if it is already on MyDharmapuri.'}
                >
                  <Input value={businessQ} onChangeText={(t) => setBusinessQ(t)} placeholder="e.g. Lakme Salon" />
                  {!newBusiness && matches.length > 0 && (
                    <View style={[styles.suggest, { backgroundColor: c.card, borderColor: c.line }]}>
                      {matches.map((p) => (
                        <PressableScale key={p.id} onPress={() => pick(p)} haptic={false} style={[styles.suggestRow, { borderColor: c.line }]}>
                          <Text style={{ color: c.ink, fontWeight: '700' }}>{p.name}</Text>
                          <Text style={{ color: c.muted, fontSize: 12 }}>{CATEGORY_BY_KEY[p.category].short} · {p.taluk}</Text>
                        </PressableScale>
                      ))}
                    </View>
                  )}
                  {!newBusiness && businessQ.trim().length >= 3 && (
                    <PressableScale onPress={() => setNewBusiness(true)} haptic={false}>
                      <Text style={{ color: c.sky, fontWeight: '700' }}>{`+ “${businessQ.trim()}” isn’t listed — use this name`}</Text>
                    </PressableScale>
                  )}
                </Field>
              )}
              {!place && newBusiness && (
                <>
                  <Field label="Area (taluk) *">
                    <View style={formStyles.wrap}>
                      {TALUKS.map((t) => <Chip key={t} label={t} active={taluk === t} onPress={() => setTaluk(t)} color="sky" />)}
                    </View>
                  </Field>
                  <Field label="Work location / address">
                    <Input value={address} onChangeText={setAddress} placeholder="Street, landmark" multiline />
                  </Field>
                </>
              )}

              <Text style={[styles.section, { color: c.ink }]}>2. The job</Text>
              <Field label="Job title *">
                <Input value={title} onChangeText={setTitle} placeholder="e.g. Sales executive, Beautician, Driver" />
              </Field>
              <Field label="Job type *">
                <View style={formStyles.wrap}>
                  {JOB_TYPES.map((t) => <Chip key={t} label={t} active={jobType === t} onPress={() => setJobType(t)} color="violet" />)}
                </View>
              </Field>
              <View style={styles.two}>
                <View style={{ flex: 1 }}>
                  <Field label="Openings">
                    <Input value={openings} onChangeText={(t) => setOpenings(t.replace(/\D/g, ''))} placeholder="1" keyboardType="number-pad" />
                  </Field>
                </View>
                <View style={{ flex: 2 }}>
                  <Field label="Salary">
                    <Input value={salary} onChangeText={setSalary} placeholder="e.g. ₹12,000 – ₹15,000 / month" />
                  </Field>
                </View>
              </View>
              <Field label="Job details *" hint="Work, timings, experience or qualification needed (at least 20 characters).">
                <Input value={description} onChangeText={setDescription} placeholder="What will they do? Who are you looking for?" multiline />
              </Field>
              <Field label="Contact phone *" hint="Shown on the job so applicants can call or WhatsApp you.">
                <Input value={phone} onChangeText={setPhone} placeholder="10-digit mobile number" keyboardType="phone-pad" />
              </Field>

              <PressableScale disabled={!valid || busy} onPress={submit} style={[formStyles.primary, { backgroundColor: valid ? c.sky : c.line }]}>
                {busy ? <ActivityIndicator color="#fff" /> : <Text style={[formStyles.primaryText, { color: '#fff' }]}>Post job for review</Text>}
              </PressableScale>
              <Text style={{ color: c.muted, fontSize: 12, textAlign: 'center' }}>
                Posts stay up for 30 days. Asking applicants for money is not allowed.
              </Text>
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
  section: { fontSize: 17, fontWeight: '900', marginBottom: -space.sm },
  picked: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.md, borderWidth: 1.5 },
  suggest: { borderWidth: 1, borderRadius: radius.md, overflow: 'hidden' },
  suggestRow: { paddingHorizontal: space.md, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, gap: 2 },
  two: { flexDirection: 'row', gap: space.md },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl, gap: space.md },
  doneIcon: { width: 96, height: 96, borderRadius: 48, alignItems: 'center', justifyContent: 'center', marginBottom: space.md },
  doneTitle: { fontSize: 24, fontWeight: '900' },
  doneBody: { fontSize: 15, textAlign: 'center', lineHeight: 22, maxWidth: 380, marginBottom: space.lg },
});
