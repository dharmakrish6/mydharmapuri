import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Grid } from '@/components/Grid';
import { AdBanner } from '@/components/Ads';
import { JobCard } from '@/components/JobCard';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Seo } from '@/components/Seo';
import { Chip, PressableScale } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { TALUKS } from '@/lib/categories';
import { JOB_TYPES, useJobs } from '@/lib/jobs';
import { jobsSeo } from '@/lib/seo';
import { radius, space, useTheme } from '@/theme';

/** Job openings from local businesses, newest first, with search and area / type filters. */
export default function JobsScreen() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { jobs, loading, refresh } = useJobs();
  const { user } = useAuth();
  const [q, setQ] = useState('');
  const [taluk, setTaluk] = useState<string | null>(null);
  const [type, setType] = useState<string | null>(null);

  useEffect(refresh, [refresh]);

  const shown = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return jobs
      .filter((j) => !taluk || j.taluk === taluk)
      .filter((j) => !type || j.jobType === type)
      .filter((j) => words.every((w) => `${j.title} ${j.businessName} ${j.description}`.toLowerCase().includes(w)));
  }, [jobs, q, taluk, type]);

  return (
    <Animated.ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={{ paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled">
      <Seo {...jobsSeo(jobs)} />
      <ScreenHeader
        showBack={false}
        title="Jobs in Dharmapuri"
        subtitle={jobs.length ? `${jobs.length} opening${jobs.length === 1 ? '' : 's'} from local businesses` : 'Openings from local businesses'}
        colors={[c.sky, c.violet]}
        icon={<Ionicons name="briefcase" size={26} color="rgba(255,255,255,0.9)" />}
      />

      <View style={styles.inner}>
        {/* For employers */}
        <View style={[styles.employer, { backgroundColor: c.card, borderColor: c.line }]}>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={[styles.employerTitle, { color: c.ink }]}>Hiring? Post a job free</Text>
            <Text style={{ color: c.muted, fontSize: 13 }}>For your listed business or a new one. Reviewed before it goes live.</Text>
          </View>
          <PressableScale href="/jobs/new" style={[styles.postBtn, { backgroundColor: c.sky }]}>
            <Ionicons name="add" size={18} color="#fff" />
            <Text style={styles.postBtnText}>Post a job</Text>
          </PressableScale>
        </View>
        {user && (
          <PressableScale href="/jobs/mine" haptic={false} style={{ alignSelf: 'flex-end', marginTop: space.sm }}>
            <Text style={{ color: c.sky, fontWeight: '700' }}>My job posts →</Text>
          </PressableScale>
        )}

        {/* Search + filters */}
        <View style={[styles.search, { backgroundColor: c.card, borderColor: c.line }]}>
          <Ionicons name="search" size={18} color={c.muted} />
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder="Search jobs, e.g. driver, nurse, sales"
            placeholderTextColor={c.muted}
            style={[styles.searchInput, { color: c.ink }]}
          />
        </View>
        <View style={styles.chips}>
          <Chip label="All areas" active={!taluk} onPress={() => setTaluk(null)} color="sky" />
          {TALUKS.map((t) => <Chip key={t} label={t} active={taluk === t} onPress={() => setTaluk(taluk === t ? null : t)} color="sky" />)}
        </View>
        <View style={styles.chips}>
          <Chip label="All types" active={!type} onPress={() => setType(null)} color="violet" />
          {JOB_TYPES.map((t) => <Chip key={t} label={t} active={type === t} onPress={() => setType(type === t ? null : t)} color="violet" />)}
        </View>

        {loading && !jobs.length ? (
          <ActivityIndicator style={{ marginTop: space.xxl }} color={c.sky} />
        ) : shown.length ? (
          <Grid minItemWidth={340} maxColumns={3} style={{ marginTop: space.lg }}>
            {shown.map((j, i) => (
              <Animated.View key={j.id} entering={FadeInDown.delay(Math.min(i, 8) * 40).duration(350)} style={{ flex: 1 }}>
                <JobCard job={j} />
              </Animated.View>
            ))}
          </Grid>
        ) : (
          <View style={[styles.empty, { borderColor: c.line }]}>
            <Ionicons name="briefcase-outline" size={32} color={c.muted} />
            <Text style={{ color: c.ink, fontWeight: '700', fontSize: 15.5 }}>
              {jobs.length ? 'No jobs match these filters' : 'No openings posted yet'}
            </Text>
            <Text style={{ color: c.muted, textAlign: 'center' }}>
              {jobs.length ? 'Try another area or search.' : 'Businesses in Dharmapuri can post the first one.'}
            </Text>
            {!jobs.length && (
              <PressableScale onPress={() => router.push('/jobs/new')} style={[styles.postBtn, { backgroundColor: c.sky, marginTop: space.sm }]}>
                <Text style={styles.postBtnText}>Post a job</Text>
              </PressableScale>
            )}
          </View>
        )}

        <AdBanner />
        <Text style={{ color: c.muted, fontSize: 12, marginTop: space.xl, textAlign: 'center' }}>
          Never pay money to get a job. Report suspicious posts to admin@techieqa.com.
        </Text>
      </View>
    </Animated.ScrollView>
  );
}

const styles = StyleSheet.create({
  inner: { width: '100%', maxWidth: 1100, alignSelf: 'center', paddingHorizontal: space.lg, paddingTop: space.xl },
  employer: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.lg, borderWidth: 1, flexWrap: 'wrap' },
  employerTitle: { fontSize: 15.5, fontWeight: '800' },
  postBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 999 },
  postBtnText: { color: '#fff', fontWeight: '800', fontSize: 14 },
  search: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderWidth: 1, borderRadius: radius.lg, paddingHorizontal: space.md, height: 48, marginTop: space.lg },
  searchInput: { flex: 1, fontSize: 15, height: '100%' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.md },
  empty: { alignItems: 'center', gap: space.sm, padding: space.xl, borderRadius: radius.lg, borderWidth: 1, borderStyle: 'dashed', marginTop: space.lg },
});
