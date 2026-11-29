import { StyleSheet, Text, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { jobPath, postedAgo, type Job } from '@/lib/jobs';
import { radius, shadow, space, useTheme } from '@/theme';
import { Badge, PressableScale } from './ui';

/** One job opening in a list: title, business, area, type, salary. */
export function JobCard({ job, showStatus }: { job: Job; showStatus?: boolean }) {
  const { c } = useTheme();
  const statusColor = { approved: c.leaf, pending: c.gold, rejected: c.crimson, closed: c.muted }[job.status];
  const statusLabel = { approved: 'Live', pending: 'Waiting for review', rejected: 'Not approved', closed: 'Closed' }[job.status];
  return (
    <PressableScale href={jobPath(job)} scaleTo={0.98} style={[styles.card, { backgroundColor: c.card, borderColor: c.line }, shadow(c)]}>
      <View style={[styles.icon, { backgroundColor: c.sky + '1f' }]}>
        <MaterialIcons name="work-outline" size={24} color={c.sky} />
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={[styles.title, { color: c.ink }]} numberOfLines={2}>{job.title}</Text>
        <Text style={[styles.business, { color: c.ink }]} numberOfLines={1}>{job.businessName}</Text>
        <Text style={{ color: c.muted, fontSize: 12.5 }} numberOfLines={1}>
          {[job.taluk, job.salary].filter(Boolean).join(' · ')}
        </Text>
        <View style={styles.tags}>
          <Badge label={job.jobType} color={c.sky} />
          {!!job.openings && job.openings > 1 && <Badge label={`${job.openings} openings`} color={c.teal} />}
          {showStatus ? <Badge label={statusLabel} color={statusColor} /> : <Text style={{ color: c.muted, fontSize: 11.5 }}>{postedAgo(job.postedAt)}</Text>}
        </View>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', gap: space.md, padding: space.md, borderRadius: radius.lg, borderWidth: 1 },
  icon: { width: 48, height: 48, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 16, fontWeight: '800', letterSpacing: -0.2 },
  business: { fontSize: 13.5, fontWeight: '600' },
  tags: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 4 },
});
