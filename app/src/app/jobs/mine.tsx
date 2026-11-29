import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SignInCard, SignedInRow } from '@/components/Form';
import { JobCard } from '@/components/JobCard';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Seo } from '@/components/Seo';
import { PressableScale } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { useMyJobs } from '@/lib/jobs';
import { space, useTheme } from '@/theme';
import Animated from 'react-native-reanimated';

/** The signed-in poster's job posts, with their review status. Open one to close it. */
export default function MyJobsScreen() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { user, ready } = useAuth();
  const { jobs, loading } = useMyJobs(user?.uid);

  return (
    <Animated.ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}>
      <Seo title="My job posts – MyDharmapuri" description="Your job posts on MyDharmapuri." path="/jobs/mine" noindex />
      <ScreenHeader title="My job posts" subtitle="Open a post to see it or close it" colors={[c.sky, c.violet]}
        icon={<Ionicons name="briefcase" size={26} color="rgba(255,255,255,0.9)" />} />
      <View style={styles.inner}>
        {!ready ? (
          <ActivityIndicator color={c.sky} />
        ) : !user ? (
          <SignInCard title="Sign in to see your posts" body="Use the Google account you posted with." onError={() => {}} />
        ) : (
          <View style={{ gap: space.md }}>
            <SignedInRow />
            {loading ? <ActivityIndicator color={c.sky} /> : jobs.length ? (
              jobs.map((j) => <JobCard key={j.id} job={j} showStatus />)
            ) : (
              <Text style={{ color: c.muted, textAlign: 'center', marginVertical: space.xl }}>You haven’t posted any jobs yet.</Text>
            )}
            <PressableScale href="/jobs/new" style={[styles.btn, { backgroundColor: c.sky }]}>
              <Ionicons name="add" size={18} color="#fff" />
              <Text style={{ color: '#fff', fontWeight: '800' }}>Post a job</Text>
            </PressableScale>
          </View>
        )}
      </View>
    </Animated.ScrollView>
  );
}

const styles = StyleSheet.create({
  inner: { width: '100%', maxWidth: 760, alignSelf: 'center', padding: space.lg, paddingTop: space.xl },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, height: 48, borderRadius: 999, marginTop: space.md },
});
