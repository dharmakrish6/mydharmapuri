import { useMemo, useState } from 'react';
import { extendProperty, formatPrice, removeProperty, setPropertyStatus, SITE, todayIST } from './data';
import type { Property, PropertyStatus } from './types';

const FILTERS: { key: PropertyStatus | 'expired' | 'all'; label: string }[] = [
  { key: 'pending', label: 'Waiting review' },
  { key: 'approved', label: 'Live' },
  { key: 'expired', label: 'Expired' },
  { key: 'sold', label: 'Sold' },
  { key: 'rejected', label: 'Rejected' },
  { key: 'all', label: 'All' },
];

/** Review property listings from owners: approve, reject (brokers / fakes), mark sold, extend or delete. */
export function RealEstateTab({ items, error, act }: {
  items: Property[];
  error: string | null;
  act: (fn: () => Promise<void>, msg: string) => Promise<void>;
}) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]['key']>('pending');
  const [q, setQ] = useState('');
  const today = todayIST();
  const expired = (p: Property) => p.status === 'approved' && p.expiresOn < today;

  const counts = useMemo(() => {
    const m: Record<string, number> = { all: items.length };
    for (const p of items) {
      const k = expired(p) ? 'expired' : p.status;
      m[k] = (m[k] ?? 0) + 1;
    }
    return m;
  }, [items, today]); // eslint-disable-line react-hooks/exhaustive-deps

  // Same phone on several listings is a common sign of a broker.
  const byPhone = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of items) {
      const k = p.phone.replace(/\D/g, '').slice(-10);
      m.set(k, (m.get(k) ?? 0) + 1);
    }
    return m;
  }, [items]);

  const rows = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return items
      .filter((p) => filter === 'all' || (filter === 'expired' ? expired(p) : p.status === filter && !expired(p)))
      .filter((p) => words.every((w) => `${p.title} ${p.locality} ${p.description ?? ''} ${p.ownerName} ${p.phone} ${p.postedBy?.email ?? ''}`.toLowerCase().includes(w)))
      .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
  }, [items, filter, q, today]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="stack">
      <div className="filters">
        {FILTERS.map((f) => (
          <button key={f.key} className={`btn ${filter === f.key ? 'primary' : 'ghost'}`} onClick={() => setFilter(f.key)}>
            {f.label} {counts[f.key] ? <span className={`pill ${f.key === 'pending' ? 'warn' : 'soft'}`}>{counts[f.key]}</span> : null}
          </button>
        ))}
        <input className="input grow" placeholder="Search title, locality, owner, phone, email…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {error && <p className="error">{error}</p>}

      {rows.length === 0 ? (
        <div className="empty">{filter === 'pending' ? 'No listings waiting for review.' : 'No listings here.'}</div>
      ) : (
        <div className="job-list">
          {rows.map((p) => {
            const repeats = byPhone.get(p.phone.replace(/\D/g, '').slice(-10)) ?? 0;
            return (
              <article key={p.id} className="panel job">
                <header className="job-head">
                  <div>
                    <h3>{formatPrice(p.price, p.deal)}{p.negotiable ? <span className="muted small"> · negotiable</span> : null}</h3>
                    <div><strong>{p.title}</strong></div>
                    <div className="muted small">{p.propertyType} · {p.size} · {p.locality}, {p.taluk}</div>
                  </div>
                  <span className={`pill ${expired(p) ? 'soft' : p.status === 'pending' ? 'warn' : p.status === 'rejected' ? 'bad' : 'soft'}`}>
                    {expired(p) ? 'Expired' : FILTERS.find((f) => f.key === p.status)?.label}
                  </span>
                </header>
                {p.photos.length > 0 && (
                  <div className="prop-photos">
                    {p.photos.map((u) => <a key={u} href={u} target="_blank" rel="noreferrer"><img src={u} alt="" loading="lazy" /></a>)}
                  </div>
                )}
                <dl className="job-facts">
                  <dt>Owner</dt><dd>{p.ownerName}</dd>
                  <dt>Phone</dt>
                  <dd>
                    <a href={`tel:${p.phone}`}>{p.phone}</a>
                    {repeats > 1 && <span className="pill bad" title="Same phone on several listings — check it isn't a broker"> on {repeats} listings</span>}
                  </dd>
                  <dt>Account</dt><dd>{p.postedBy ? `${p.postedBy.name ?? ''} ${p.postedBy.email ?? ''}`.trim() : 'Admin'}</dd>
                  {p.mapLink && <><dt>Map</dt><dd><a href={p.mapLink} target="_blank" rel="noreferrer">Open pin ↗</a></dd></>}
                  <dt>Posted</dt><dd>{p.createdAt?.toDate().toLocaleDateString('en-IN') ?? '—'} · shown until {p.expiresOn}</dd>
                </dl>
                {p.description && <p className="job-desc">{p.description}</p>}
                <div className="actions">
                  {p.status !== 'approved' && p.status !== 'sold' && (
                    <button className="btn primary" onClick={() => act(() => setPropertyStatus(p.id, 'approved'), `Approved "${p.title}"`)}>Approve</button>
                  )}
                  {p.status === 'pending' && (
                    <button className="btn" onClick={() => act(() => setPropertyStatus(p.id, 'rejected'), `Rejected "${p.title}"`)}>Reject</button>
                  )}
                  {p.status === 'approved' && (
                    <button className="btn" onClick={() => act(() => setPropertyStatus(p.id, 'sold'), `Marked "${p.title}" sold`)}>Mark sold</button>
                  )}
                  {p.status === 'sold' && (
                    <button className="btn" onClick={() => act(() => setPropertyStatus(p.id, 'approved'), `Relisted "${p.title}"`)}>Relist</button>
                  )}
                  {(p.status === 'approved' || p.status === 'sold') && (
                    <button className="btn ghost" onClick={() => act(() => extendProperty(p.id), `"${p.title}" shown for 60 more days`)}>+60 days</button>
                  )}
                  {p.status === 'approved' && !expired(p) && (
                    <a className="btn ghost" href={`${SITE}/real-estate/${p.id}`} target="_blank" rel="noreferrer">View on site ↗</a>
                  )}
                  <div className="spacer" />
                  <button className="btn ghost danger" onClick={() => {
                    if (confirm(`Delete "${p.title}" permanently?`)) act(() => removeProperty(p.id), `Deleted "${p.title}"`);
                  }}>Delete</button>
                </div>
              </article>
            );
          })}
        </div>
      )}
      <p className="muted small">
        Owners post free; listings wait here until approved and stay up 60 days. Reject brokers, agents and listings
        without a real owner phone. A red “on N listings” tag means the same phone posted several properties.
      </p>
    </div>
  );
}
