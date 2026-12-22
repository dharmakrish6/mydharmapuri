import { Fragment, useMemo, useState } from 'react';
import type { Timestamp } from 'firebase/firestore';
import { useSearchLogs, useUserProfiles } from './data';
import { SearchReport } from './SearchReport';
import { CATEGORY_LABEL, type SearchLog, type UserProfile } from './types';

const DAY = 86_400_000;

/** "restaurants" → "Restaurants", "area:Harur" → "Harur", null → "Search". */
function where(category: string | null) {
  if (!category) return 'Search';
  if (category.startsWith('area:')) return category.slice(5);
  return CATEGORY_LABEL[category as keyof typeof CATEGORY_LABEL] ?? category;
}

function when(t: Timestamp | undefined) {
  if (!t) return '—';
  return t.toDate().toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit',
  });
}

const spaced = (p: string) => `+91 ${p.slice(0, 5)} ${p.slice(5)}`;

interface Row {
  id: string;
  user: UserProfile | null;
  searches: SearchLog[];
  last: number;
}

/** Android app users (Google sign-in), their mobile numbers and what they searched, for follow-up calls. */
export function UsersTab() {
  const { users, loading, error, refresh: refreshUsers } = useUserProfiles();
  const { logs, loading: logsLoading, error: logsError, refresh: refreshLogs } = useSearchLogs();
  const [q, setQ] = useState('');
  const [withPhone, setWithPhone] = useState(false);
  const [open, setOpen] = useState<string | null>(null);

  const rows = useMemo(() => {
    const byUid = new Map<string, SearchLog[]>();
    for (const l of logs) byUid.set(l.uid, [...(byUid.get(l.uid) ?? []), l]);
    const all: Row[] = users.map((u) => ({
      id: u.id,
      user: u,
      searches: byUid.get(u.id) ?? [],
      last: 0,
    }));
    // Searches from someone whose profile is missing still show up; anonymous website visitors ("web_…") don't.
    for (const [uid, s] of byUid) if (!uid.startsWith('web_') && !users.some((u) => u.id === uid)) all.push({ id: uid, user: null, searches: s, last: 0 });
    for (const r of all) {
      r.last = Math.max(
        r.searches[0]?.createdAt?.toMillis() ?? 0,
        r.user?.updatedAt?.toMillis() ?? 0,
        r.user?.createdAt?.toMillis() ?? 0,
      );
    }
    return all.sort((a, b) => b.last - a.last);
  }, [users, logs]);

  const term = q.trim().toLowerCase();
  const shown = rows.filter((r) =>
    (!withPhone || r.user?.phone)
    && (!term
      || [r.user?.name, r.user?.email, r.user?.phone].some((v) => v?.toLowerCase().includes(term))
      || r.searches.some((s) => s.query.toLowerCase().includes(term))));

  // What people look for across the app in the last 30 days.
  const trends = useMemo(() => {
    const since = Date.now() - 30 * DAY;
    const map = new Map<string, { query: string; times: number; users: Set<string>; empty: number }>();
    for (const l of logs) {
      if ((l.createdAt?.toMillis() ?? 0) < since) continue;
      const key = l.query.trim().toLowerCase();
      const t = map.get(key) ?? { query: l.query.trim(), times: 0, users: new Set<string>(), empty: 0 };
      t.times++;
      t.users.add(l.uid);
      if (l.results === 0) t.empty++;
      map.set(key, t);
    }
    const list = [...map.values()].sort((a, b) => b.users.size - a.users.size || b.times - a.times);
    return { top: list.slice(0, 12), noResults: list.filter((t) => t.empty === t.times).slice(0, 12) };
  }, [logs]);

  const withNumber = users.filter((u) => u.phone).length;
  const week = logs.filter((l) => (l.createdAt?.toMillis() ?? 0) > Date.now() - 7 * DAY);
  const weekSearches = week.length;
  const weekWeb = week.filter((l) => l.source === 'web').length;

  return (
    <div className="stack">
      <p className="muted small" style={{ margin: 0 }}>
        People signed in to the Namma Dharmapuri Android app. Mobile numbers and searches are private to admins: use them
        to call people back with suggestions. {users.length} users · {withNumber} with a mobile number · {weekSearches}{' '}
        searches in the last 7 days ({weekWeb} on the website, {weekSearches - weekWeb} in the app). Website visitors who
        aren&apos;t signed in are counted in searches and reports but not listed below.
      </p>
      {(error || logsError) && <p className="error">{error ?? logsError}</p>}

      <div className="grid2">
        <section className="panel">
          <h3>Top searches · last 30 days</h3>
          {trends.top.length === 0 ? <p className="muted small">No searches yet.</p> : (
            <ul className="picker">
              {trends.top.map((t) => (
                <li key={t.query}>
                  <button className="link-btn" onClick={() => setQ(t.query)}>{t.query}</button>
                  <span className="muted small">{t.users.size} {t.users.size === 1 ? 'person' : 'people'} · {t.times}×</span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="panel">
          <h3>Searched, found nothing</h3>
          <p className="muted small" style={{ margin: 0 }}>Listings worth adding: nobody found a match for these.</p>
          {trends.noResults.length === 0 ? <p className="muted small">None in the last 30 days.</p> : (
            <ul className="picker">
              {trends.noResults.map((t) => (
                <li key={t.query}>
                  <button className="link-btn" onClick={() => setQ(t.query)}>{t.query}</button>
                  <span className="muted small">{t.users.size} {t.users.size === 1 ? 'person' : 'people'}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <SearchReport logs={logs} />

      <div className="toolbar">
        <input
          className="input grow"
          placeholder="Search name, email, mobile or what they searched…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <label className="small" style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
          <input type="checkbox" checked={withPhone} onChange={(e) => setWithPhone(e.target.checked)} />
          With mobile only
        </label>
        <button className="btn small" onClick={() => { refreshUsers(); refreshLogs(); }} disabled={loading || logsLoading}>
          {loading || logsLoading ? 'Loading…' : 'Check for new'}
        </button>
      </div>

      {loading || logsLoading ? <div className="spinner" /> : shown.length === 0 ? (
        <div className="empty">{rows.length === 0 ? 'No app users yet.' : 'Nobody matches.'}</div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>User</th><th>Mobile</th><th>Searches</th><th>Last active</th><th>Recent searches</th></tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <Fragment key={r.id}>
                  <tr className="clickable" onClick={() => setOpen(open === r.id ? null : r.id)}>
                    <td>
                      <strong>{r.user?.name ?? 'Unknown user'}</strong>
                      <div className="muted small">{r.user?.email ?? r.id}</div>
                    </td>
                    <td onClick={(e) => e.stopPropagation()}>
                      {r.user?.phone ? (
                        <>
                          <a href={`tel:+91${r.user.phone}`}>{spaced(r.user.phone)}</a>
                          <div className="small">
                            <a href={`https://wa.me/91${r.user.phone}`} target="_blank" rel="noreferrer">WhatsApp</a>
                          </div>
                        </>
                      ) : <span className="muted small">Not added</span>}
                    </td>
                    <td>{r.searches.length}</td>
                    <td className="small">{r.last ? when({ toDate: () => new Date(r.last) } as Timestamp) : '—'}</td>
                    <td>
                      <div className="chips">
                        {r.searches.slice(0, 4).map((s) => (
                          <span key={s.id} className={`pill ${s.results === 0 ? 'bad' : 'soft'}`} title={`${where(s.category)} · ${s.results} results`}>
                            {s.query}
                          </span>
                        ))}
                        {r.searches.length > 4 && <span className="muted small">+{r.searches.length - 4} more</span>}
                      </div>
                    </td>
                  </tr>
                  {open === r.id && (
                    <tr className="details">
                      <td colSpan={5}>
                        {r.searches.length === 0 ? <span className="muted small">No searches yet.</span> : (
                          <table className="inner">
                            <thead><tr><th>When</th><th>Searched</th><th>Where</th><th>Results</th></tr></thead>
                            <tbody>
                              {r.searches.map((s) => (
                                <tr key={s.id}>
                                  <td className="small">{when(s.createdAt)}</td>
                                  <td>{s.query}</td>
                                  <td className="small">{where(s.category)}</td>
                                  <td className={s.results === 0 ? 'error small' : 'small'}>{s.results === 0 ? 'None' : s.results}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        )}
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
