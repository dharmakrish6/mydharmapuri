import { useEffect } from 'react';
import { ActivityIndicator, Linking, Platform, Share, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AdBanner } from '@/components/Ads';
import { PlaceCard } from '@/components/PlaceCard';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SITE_URL, Seo } from '@/components/Seo';
import { Badge, PressableScale } from '@/components/ui';
import seed from '@/data/jobs.seed.json';
import { useAuth } from '@/lib/auth';
import { jobPath, postedAgo, useJobs, type Job } from '@/lib/jobs';
import { usePlaces } from '@/lib/places';
import { NOT_FOUND_SEO, jobSeo } from '@/lib/seo';
import { radius, shadow, space, useTheme } from '@/theme';

/** Pre-render a page for every open job in the bundled snapshot (web static export). */
export function generateStaticParams() {
  return (seed as Job[]).map((j) => ({ id: j.id }));
}

export default function JobScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { byId, lookup, resolved, closeJob } = useJobs();
  const { byId: placeById } = usePlaces();
  const job = byId(id);
  const place = job?.placeId ? placeById(job.placeId) : undefined;

  useEffect(() => {
    if (!job && id) lookup(id);
  }, [job, id, lookup]);

  if (!job) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg }}>
        <ScreenHeader title="Job" colors={[c.sky, c.violet]} />
        {!resolved(id) ? (
          <ActivityIndicator style={{ marginTop: space.xxl }} color={c.sky} />
        ) : (
          <View style={styles.inner}>
            <Seo {...NOT_FOUND_SEO} />
            <Text style={{ color: c.ink, fontSize: 17, fontWeight: '700' }}>This job is no longer available.</Text>
            <PressableScale href="/jobs" style={{ marginTop: space.md }}>
              <Text style={{ color: c.sky, fontWeight: '700' }}>See all jobs →</Text>
            </PressableScale>
          </View>
        )}
      </View>
    );
  }

  const open = job.status === 'approved';
  const mine = !!user && job.postedBy?.uid === user.uid;
  const tel = job.phone.replace(/[^\d+]/g, '');
  const wa = tel.replace(/^\+/, '').replace(/^0/, '').replace(/^(\d{10})$/, '91$1');
  const url = `${SITE_URL}${jobPath(job)}`;

  const share = async () => {
    const details = [`${job.businessName} is hiring: ${job.title}`, [job.taluk, job.salary].filter(Boolean).join(' · ')].filter(Boolean).join('\n');
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.share) {
      await navigator.share({ title: job.title, text: details, url }).catch(() => {});
    } else {
      await Share.share({ message: `${url}\n\n${details}`, title: job.title }).catch(() => {});
    }
  };
  const apply = `Hi, I saw your "${job.title}" job on MyDharmapuri (${url}). I'd like to apply.`;

  return (
    <Animated.ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}>
      <Seo {...jobSeo(job, place)} />
      <ScreenHeader
        title={job.title}
        subtitle={job.businessName}
        colors={[c.sky, c.violet]}
        icon={<Ionicons name="briefcase" size={26} color="rgba(255,255,255,0.9)" />}
      />
      <View style={styles.inner}>
        {!open && (
          <View style={[styles.banner, { backgroundColor: c.gold + '1f', borderColor: c.gold + '55' }]}>
            <Ionicons name="information-circle-outline" size={18} color={c.gold} />
            <Text style={{ color: c.ink, flex: 1 }}>
              {job.status === 'pending' ? 'Waiting for review — only you can see this post until an admin approves it.'
                : job.status === 'closed' ? 'This job is closed.' : 'This post was not approved.'}
            </Text>
          </View>
        )}

        <Animated.View entering={FadeInDown.duration(400)} style={[styles.card, { backgroundColor: c.card, borderColor: c.line }, shadow(c)]}>
          <View style={styles.tags}>
            <Badge label={job.jobType} color={c.sky} />
            {!!job.openings && <Badge label={`${job.openings} opening${job.openings === 1 ? '' : 's'}`} color={c.teal} />}
            <Text style={{ color: c.muted, fontSize: 12 }}>{postedAgo(job.postedAt)}</Text>
          </View>
          <Row icon="business-outline" text={job.businessName} />
          <Row icon="location-outline" text={[job.address, job.taluk].filter(Boolean).join(', ')} />
          {job.salary && <Row icon="cash-outline" text={job.salary} />}
          <Row icon="calendar-outline" text={`Apply by ${new Date(`${job.expiresOn}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`} />
        </Animated.View>

        {open && (
          <Animated.View entering={FadeInDown.delay(120).springify().damping(16)} style={styles.actions}>
            <Action icon="call" label="Call" color={c.leaf} onPress={() => Linking.openURL(`tel:${tel}`)} />
            <Action icon="logo-whatsapp" label="WhatsApp" color="#1f9e55"
              onPress={() => Linking.openURL(`https://wa.me/${wa}?text=${encodeURIComponent(apply)}`)} />
            <Action icon="share-social" label="Share" color={c.violet} onPress={share} />
          </Animated.View>
        )}

        <View style={styles.block}>
          <Text style={[styles.blockTitle, { color: c.ink }]}>About the job</Text>
          <Text style={[styles.body, { color: c.ink }]}>{job.description}</Text>
        </View>

        {place && (
          <View style={styles.block}>
            <Text style={[styles.blockTitle, { color: c.ink }]}>About the business</Text>
            <PlaceCard place={place} />
          </View>
        )}

        {mine && job.status !== 'closed' && (
          <PressableScale onPress={() => closeJob(job.id).catch(() => {})} style={[styles.close, { borderColor: c.crimson }]}>
            <Text style={{ color: c.crimson, fontWeight: '700' }}>Close this job (position filled)</Text>
          </PressableScale>
        )}

        <AdBanner />
        <Text style={{ color: c.muted, fontSize: 12, marginTop: space.xl, textAlign: 'center' }}>
          Never pay money to get a job. Report suspicious posts to admin@techieqa.com.
        </Text>
      </View>
    </Animated.ScrollView>
  );
}

/** Same tile buttons as a business page: tinted icon over a label, three to a row. */
function Action({ icon, label, color, onPress }: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  color: string;
  onPress: () => void;
}) {
  const { c } = useTheme();
  return (
    <PressableScale onPress={onPress} accessibilityLabel={label} containerStyle={{ flex: 1 }}
      style={[styles.action, { backgroundColor: c.card, borderColor: c.line }, shadow(c)]}>
      <View style={[styles.actionIcon, { backgroundColor: color + '1f' }]}>
        <Ionicons name={icon} size={20} color={color} />
      </View>
      <Text style={[styles.actionLabel, { color: c.ink }]} numberOfLines={1}>{label}</Text>
    </PressableScale>
  );
}

function Row({ icon, text }: { icon: React.ComponentProps<typeof Ionicons>['name']; text: string }) {
  const { c } = useTheme();
  return (
    <View style={styles.row}>
      <Ionicons name={icon} size={17} color={c.muted} />
      <Text style={{ color: c.ink, flex: 1, fontSize: 14.5 }}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  inner: { width: '100%', maxWidth: 760, alignSelf: 'center', padding: space.lg, paddingTop: space.xl },
  banner: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderWidth: 1, borderRadius: radius.md, padding: space.md, marginBottom: space.lg },
  card: { gap: space.md, padding: space.lg, borderRadius: radius.lg, borderWidth: 1 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  actions: { flexDirection: 'row', gap: space.md, marginTop: space.lg },
  action: { alignItems: 'center', gap: 8, paddingVertical: space.lg, borderRadius: radius.lg, borderWidth: 1 },
  actionIcon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  actionLabel: { fontSize: 13, fontWeight: '700' },
  block: { marginTop: space.xl, gap: space.sm },
  blockTitle: { fontSize: 17, fontWeight: '800' },
  body: { fontSize: 15, lineHeight: 22 },
  close: { alignItems: 'center', borderWidth: 1, borderRadius: 999, paddingVertical: 12, marginTop: space.xl },
});
