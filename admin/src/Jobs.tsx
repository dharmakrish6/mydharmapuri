import { useMemo, useState } from 'react';
import { extendJob, removeJob, setJobStatus, SITE, todayIST } from './data';
import { placeHref } from './links';
import type { Job, JobStatus } from './types';

const FILTERS: { key: JobStatus | 'expired' | 'all'; label: string }[] = [
  { key: 'pending', label: 'Waiting review' },
  { key: 'approved', label: 'Live' },
  { key: 'expired', label: 'Expired' },
  { key: 'closed', label: 'Closed' },
  { key: 'rejected', label: 'Rejected' },
  { key: 'all', label: 'All' },
];

/** Review job posts from businesses: approve, reject, close, extend or delete. */
export function JobsTab({ jobs, error, act }: {
  jobs: Job[];
  error: string | null;
  act: (fn: () => Promise<void>, msg: string) => Promise<void>;
}) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]['key']>('pending');
  const [q, setQ] = useState('');
  const today = todayIST();
  const expired = (j: Job) => j.status === 'approved' && j.expiresOn < today;

  const counts = useMemo(() => {
    const m: Record<string, number> = { all: jobs.length };
    for (const j of jobs) {
      const k = expired(j) ? 'expired' : j.status;
      m[k] = (m[k] ?? 0) + 1;
    }
    return m;
  }, [jobs, today]); // eslint-disable-line react-hooks/exhaustive-deps

  const rows = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return jobs
      .filter((j) => filter === 'all' || (filter === 'expired' ? expired(j) : j.status === filter && !expired(j)))
      .filter((j) => words.every((w) => `${j.title} ${j.businessName} ${j.postedBy?.email ?? ''}`.toLowerCase().includes(w)))
      .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
  }, [jobs, filter, q, today]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="stack">
      <div className="filters">
        {FILTERS.map((f) => (
          <button key={f.key} className={`btn ${filter === f.key ? 'primary' : 'ghost'}`} onClick={() => setFilter(f.key)}>
            {f.label} {counts[f.key] ? <span className={`pill ${f.key === 'pending' ? 'warn' : 'soft'}`}>{counts[f.key]}</span> : null}
          </button>
        ))}
        <input className="input grow" placeholder="Search title, business, poster email…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {error && <p className="error">{error}</p>}

      {rows.length === 0 ? (
        <div className="empty">{filter === 'pending' ? 'No job posts waiting for review.' : 'No job posts here.'}</div>
      ) : (
        <div className="job-list">
          {rows.map((j) => (
            <article key={j.id} className="panel job">
              <header className="job-head">
                <div>
                  <h3>{j.title}</h3>
                  <div className="muted small">
                    {j.placeId ? <a className="place-link" href={placeHref(j.placeId)}>{j.businessName}</a> : <>{j.businessName} <span className="pill soft">not listed</span></>}
                    {' · '}{j.taluk} · {j.jobType}{j.openings ? ` · ${j.openings} opening${j.openings === 1 ? '' : 's'}` : ''}
                  </div>
                </div>
                <span className={`pill ${expired(j) ? 'soft' : j.status === 'pending' ? 'warn' : j.status === 'rejected' ? 'bad' : 'soft'}`}>
                  {expired(j) ? 'Expired' : FILTERS.find((f) => f.key === j.status)?.label}
                </span>
              </header>
              <dl className="job-facts">
                {j.salary && <><dt>Salary</dt><dd>{j.salary}</dd></>}
                <dt>Phone</dt><dd><a href={`tel:${j.phone}`}>{j.phone}</a></dd>
                {j.address && <><dt>Address</dt><dd>{j.address}</dd></>}
                <dt>Posted by</dt><dd>{j.postedBy ? `${j.postedBy.name ?? ''} ${j.postedBy.email ?? ''}`.trim() : 'Admin'}</dd>
                <dt>Posted</dt><dd>{j.createdAt?.toDate().toLocaleDateString('en-IN') ?? '—'} · shown until {j.expiresOn}</dd>
              </dl>
              <p className="job-desc">{j.description}</p>
              <div className="actions">
                {j.status !== 'approved' && j.status !== 'closed' && (
                  <button className="btn primary" onClick={() => act(() => setJobStatus(j.id, 'approved'), `Approved "${j.title}"`)}>Approve</button>
                )}
                {j.status === 'pending' && (
                  <button className="btn" onClick={() => act(() => setJobStatus(j.id, 'rejected'), `Rejected "${j.title}"`)}>Reject</button>
                )}
                {j.status === 'approved' && (
                  <button className="btn" onClick={() => act(() => setJobStatus(j.id, 'closed'), `Closed "${j.title}"`)}>Close</button>
                )}
                {j.status === 'closed' && (
                  <button className="btn" onClick={() => act(() => setJobStatus(j.id, 'approved'), `Reopened "${j.title}"`)}>Reopen</button>
                )}
                {(j.status === 'approved' || j.status === 'closed') && (
                  <button className="btn ghost" onClick={() => act(() => extendJob(j.id), `"${j.title}" shown for 30 more days`)}>+30 days</button>
                )}
                {j.status === 'approved' && !expired(j) && (
                  <a className="btn ghost" href={`${SITE}/jobs/${j.id}`} target="_blank" rel="noreferrer">View on site ↗</a>
                )}
                <div className="spacer" />
                <button className="btn ghost danger" onClick={() => {
                  if (confirm(`Delete "${j.title}" permanently?`)) act(() => removeJob(j.id), `Deleted "${j.title}"`);
                }}>Delete</button>
              </div>
            </article>
          ))}
        </div>
      )}
      <p className="muted small">
        New posts from businesses wait here until approved. Posts are shown for 30 days; posters can close their own.
        Reject anything asking applicants for money.
      </p>
    </div>
  );
}
