import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';
import { collection, doc, getDoc, getDocs, onSnapshot, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore';
import seed from '@/data/jobs.seed.json';
import { db } from './firebase';

/**
 * Job openings posted by businesses: /jobs/{slug}. The document ID is the readable URL
 * (mydharmapuri.com/jobs/sales-executive-lakme-salon-k3p9). Posts start "pending" and an admin approves them.
 */

export const JOB_TYPES = ['Full-time', 'Part-time', 'Contract', 'Internship'] as const;
export type JobType = (typeof JOB_TYPES)[number];
export type JobStatus = 'pending' | 'approved' | 'rejected' | 'closed';

export interface Job {
  id: string;
  title: string;
  businessName: string;
  /** The directory listing this job belongs to, when the business is listed. */
  placeId: string | null;
  taluk: string;
  address: string | null;
  jobType: JobType;
  salary: string | null;
  openings: number | null;
  description: string;
  phone: string;
  status: JobStatus;
  /** Last day the post is shown (YYYY-MM-DD, India time). */
  expiresOn: string;
  /** ISO date-time the post was created. */
  postedAt: string;
  postedBy?: { uid: string; name: string | null; email: string | null } | null;
}

export type NewJobInput = Pick<Job, 'title' | 'businessName' | 'placeId' | 'taluk' | 'address' | 'jobType' | 'salary' | 'openings' | 'description' | 'phone'>;

const LIVE = Platform.OS !== 'web';
const POST_DAYS = 30;

export const todayIST = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
const isOpen = (j: Job) => j.status === 'approved' && j.expiresOn >= todayIST();
const newestFirst = (a: Job, b: Job) => b.postedAt.localeCompare(a.postedAt);

const slugify = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

/** Firestore doc → Job (timestamps → ISO strings). */
function fromDoc(id: string, data: Record<string, unknown>): Job {
  const ts = data.createdAt as { toDate?: () => Date } | string | null | undefined;
  const postedAt = typeof ts === 'string' ? ts : ts?.toDate ? ts.toDate().toISOString() : new Date().toISOString();
  return { ...(data as Omit<Job, 'id' | 'postedAt'>), id, postedAt };
}

interface JobsState {
  /** Open (approved, not expired) jobs, newest first. */
  jobs: Job[];
  loading: boolean;
  /** Website: fetch current jobs once (the bundled snapshot may be older). The app is always live. */
  refresh: () => void;
  byId: (id: string) => Job | undefined;
  lookup: (id: string) => void;
  resolved: (id: string) => boolean;
  postJob: (input: NewJobInput, user: { uid: string; name: string | null; email: string | null }) => Promise<string>;
  closeJob: (id: string) => Promise<void>;
}

const JobsContext = createContext<JobsState | null>(null);

export function JobsProvider({ children }: { children: ReactNode }) {
  const [jobs, setJobs] = useState<Job[]>(() => (seed as Job[]).filter(isOpen).sort(newestFirst));
  const [loading, setLoading] = useState(LIVE && !!db);
  const [extra, setExtra] = useState<Record<string, Job | null>>({});
  const fetched = useRef(false);

  // App: live list of approved jobs.
  useEffect(() => {
    if (!LIVE || !db) return;
    return onSnapshot(
      query(collection(db, 'jobs'), where('status', '==', 'approved')),
      (snap) => {
        setJobs(snap.docs.map((d) => fromDoc(d.id, d.data())).filter(isOpen).sort(newestFirst));
        setLoading(false);
      },
      () => setLoading(false),
    );
  }, []);

  const refresh = useCallback(() => {
    if (LIVE || !db || fetched.current) return;
    fetched.current = true;
    setLoading(true);
    getDocs(query(collection(db, 'jobs'), where('status', '==', 'approved')))
      .then((snap) => setJobs(snap.docs.map((d) => fromDoc(d.id, d.data())).filter(isOpen).sort(newestFirst)))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const index = useMemo(() => new Map(jobs.map((j) => [j.id, j])), [jobs]);
  const byId = useCallback((id: string) => index.get(id) ?? extra[id] ?? undefined, [index, extra]);
  const resolved = useCallback((id: string) => index.has(id) || id in extra, [index, extra]);

  /** A job not in the list (new, closed, or the poster's own pending post). */
  const lookup = useCallback((id: string) => {
    if (!db || index.has(id) || id in extra) return;
    getDoc(doc(db, 'jobs', id))
      .then((snap) => setExtra((prev) => ({ ...prev, [id]: snap.exists() ? fromDoc(snap.id, snap.data()) : null })))
      .catch(() => setExtra((prev) => ({ ...prev, [id]: null })));
  }, [index, extra]);

  const postJob = useCallback<JobsState['postJob']>(async (input, user) => {
    if (!db) throw new Error('Posting jobs needs Firebase to be configured.');
    const suffix = Math.random().toString(36).slice(2, 6);
    const id = `${slugify(`${input.title} ${input.businessName}`).slice(0, 70).replace(/-+$/, '')}-${suffix}`;
    const expires = new Date(Date.now() + 330 * 60_000 + POST_DAYS * 86_400_000).toISOString().slice(0, 10);
    await setDoc(doc(db, 'jobs', id), {
      ...input,
      status: 'pending',
      expiresOn: expires,
      postedBy: user,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  }, []);

  const closeJob = useCallback(async (id: string) => {
    if (!db) return;
    await updateDoc(doc(db, 'jobs', id), { status: 'closed', updatedAt: serverTimestamp() });
    setExtra((prev) => (prev[id] ? { ...prev, [id]: { ...prev[id]!, status: 'closed' } } : prev));
  }, []);

  const value = useMemo(
    () => ({ jobs, loading, refresh, byId, lookup, resolved, postJob, closeJob }),
    [jobs, loading, refresh, byId, lookup, resolved, postJob, closeJob],
  );
  return <JobsContext.Provider value={value}>{children}</JobsContext.Provider>;
}

export function useJobs() {
  const ctx = useContext(JobsContext);
  if (!ctx) throw new Error('useJobs must be used inside <JobsProvider>');
  return ctx;
}

/** The signed-in user's own posts (any status), live. */
export function useMyJobs(uid: string | undefined) {
  const [state, setState] = useState<{ uid?: string; jobs: Job[] }>({ jobs: [] });
  useEffect(() => {
    if (!db || !uid) return;
    return onSnapshot(
      query(collection(db, 'jobs'), where('postedBy.uid', '==', uid)),
      (snap) => setState({ uid, jobs: snap.docs.map((d) => fromDoc(d.id, d.data())).sort(newestFirst) }),
      () => setState({ uid, jobs: [] }),
    );
  }, [uid]);
  return { jobs: state.uid === uid ? state.jobs : [], loading: !!uid && state.uid !== uid };
}

export const jobPath = (j: Pick<Job, 'id'>) => `/jobs/${j.id}` as const;

/** "2 days ago", "today". */
export function postedAgo(iso: string) {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (days <= 0) return 'Posted today';
  if (days === 1) return 'Posted yesterday';
  if (days < 30) return `Posted ${days} days ago`;
  return `Posted ${new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`;
}
