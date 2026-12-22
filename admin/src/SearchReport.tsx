import { useMemo, useState } from 'react';
import { CATEGORIES, CATEGORY_LABEL, type CategoryKey, type SearchLog } from './types';

const DAY = 86_400_000;

interface Report {
  searches: number;
  people: number;
  unmatched: number;
  web: number;
  keywords: { query: string; times: number }[];
  areas: { area: string; times: number }[];
  weeks: { label: string; times: number }[];
}

const fmt = (n: number) => n.toLocaleString('en-IN');

function build(logs: SearchLog[], words: string[], category: CategoryKey | '', days: number): Report {
  const since = Date.now() - days * DAY;
  const matched = logs.filter((l) => {
    if ((l.createdAt?.toMillis() ?? 0) < since) return false;
    if (category && l.category === category) return true;
    const q = l.query.toLowerCase();
    return words.some((w) => q.includes(w));
  });

  const count = <K,>(keyOf: (l: SearchLog) => K | null) => {
    const m = new Map<K, number>();
    for (const l of matched) {
      const k = keyOf(l);
      if (k !== null) m.set(k, (m.get(k) ?? 0) + 1);
    }
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  };

  const weeks = Math.ceil(days / 7);
  const perWeek = new Array<number>(weeks).fill(0);
  for (const l of matched) {
    const ago = Math.floor((Date.now() - (l.createdAt?.toMillis() ?? 0)) / (7 * DAY));
    if (ago < weeks) perWeek[weeks - 1 - ago]++;
  }

  return {
    searches: matched.length,
    people: new Set(matched.map((l) => l.uid)).size,
    unmatched: matched.filter((l) => l.results === 0).length,
    web: matched.filter((l) => l.source === 'web').length,
    keywords: count((l) => l.query.trim().toLowerCase()).slice(0, 10).map(([query, times]) => ({ query, times })),
    areas: count((l) => (l.category?.startsWith('area:') ? l.category.slice(5) : null)).slice(0, 8).map(([area, times]) => ({ area, times })),
    weeks: perWeek.map((times, i) => {
      const end = new Date(Date.now() - (weeks - 1 - i) * 7 * DAY);
      return { label: end.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short' }), times };
    }),
  };
}

/** Plain text for WhatsApp: counts and keywords only, never who searched. */
function reportText(r: Report, business: string, topic: string, days: number) {
  const lines = [
    `*MyDharmapuri – Customer Search Insights*`,
    business ? `For: ${business}` : null,
    `Topic: ${topic}`,
    `Period: last ${days} days`,
    '',
    `• ${fmt(r.searches)} searches by ${fmt(r.people)} people (${fmt(r.web)} on the website, ${fmt(r.searches - r.web)} in the app)`,
    r.unmatched > 0 ? `• ${fmt(r.unmatched)} searches found no matching business: demand you can win` : null,
  ];
  if (r.keywords.length) lines.push('', '*Top searches*', ...r.keywords.map((k) => `• ${k.query} – ${k.times}`));
  if (r.areas.length) lines.push('', '*Areas searched*', ...r.areas.map((a) => `• ${a.area} – ${a.times}`));
  lines.push('', '*Searches per week (week ending)*', ...r.weeks.map((w) => `• ${w.label}: ${w.times}`));
  lines.push('', 'Based on searches on mydharmapuri.com and the Namma Dharmapuri app. No personal details of searchers are shared.');
  return lines.filter((l) => l !== null).join('\n');
}

/** Builds the paid "Customer Search Insights" report for one business from app search logs. */
export function SearchReport({ logs }: { logs: SearchLog[] }) {
  const [business, setBusiness] = useState('');
  const [keywords, setKeywords] = useState('');
  const [category, setCategory] = useState<CategoryKey | ''>('');
  const [days, setDays] = useState(30);
  const [copied, setCopied] = useState(false);

  const words = useMemo(
    () => keywords.split(',').map((w) => w.trim().toLowerCase()).filter((w) => w.length >= 2),
    [keywords],
  );
  const ready = words.length > 0 || category !== '';
  const report = useMemo(() => (ready ? build(logs, words, category, days) : null), [logs, words, category, days, ready]);
  const topic = [category ? CATEGORY_LABEL[category] : null, ...words].filter(Boolean).join(', ');

  const copy = async () => {
    if (!report) return;
    await navigator.clipboard.writeText(reportText(report, business.trim(), topic, days));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const max = Math.max(1, ...(report?.weeks.map((w) => w.times) ?? []));

  return (
    <section className="panel stack">
      <div>
        <h3>Search insights report</h3>
        <p className="muted small" style={{ margin: 0 }}>
          For businesses on the paid Customer Search Insights plan. Pick their category and keywords, then copy the
          report to WhatsApp. It has counts only: no names, emails or mobile numbers.
        </p>
      </div>
      <div className="toolbar">
        <input className="input" placeholder="Business name (for the report)" value={business} onChange={(e) => setBusiness(e.target.value)} />
        <select className="input" value={category} onChange={(e) => setCategory(e.target.value as CategoryKey | '')}>
          <option value="">Any category</option>
          {CATEGORIES.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
        </select>
        <input className="input grow" placeholder="Keywords, comma separated: biryani, hotel, mess" value={keywords} onChange={(e) => setKeywords(e.target.value)} />
        <select className="input" value={days} onChange={(e) => setDays(Number(e.target.value))}>
          <option value={7}>Last 7 days</option>
          <option value={30}>Last 30 days</option>
          <option value={90}>Last 90 days</option>
        </select>
      </div>

      {!report ? <p className="muted small">Choose a category or type a keyword to see the report.</p> : (
        <>
          <div className="stats">
            <div className="stat"><div className="muted small">Searches</div><div className="stat-value">{fmt(report.searches)}</div></div>
            <div className="stat"><div className="muted small">People</div><div className="stat-value">{fmt(report.people)}</div></div>
            <div className="stat"><div className="muted small">Website · App</div><div className="stat-value">{fmt(report.web)} · {fmt(report.searches - report.web)}</div></div>
            <div className="stat"><div className="muted small">Found nothing</div><div className="stat-value">{fmt(report.unmatched)}</div></div>
          </div>
          <div className="grid2">
            <div>
              <h3>Top searches</h3>
              {report.keywords.length === 0 ? <p className="muted small">None.</p> : (
                <ul className="picker">
                  {report.keywords.map((k) => <li key={k.query}><span>{k.query}</span><span className="muted small">{k.times}×</span></li>)}
                </ul>
              )}
            </div>
            <div>
              <h3>Areas searched</h3>
              {report.areas.length === 0 ? <p className="muted small">No area searches.</p> : (
                <ul className="picker">
                  {report.areas.map((a) => <li key={a.area}><span>{a.area}</span><span className="muted small">{a.times}×</span></li>)}
                </ul>
              )}
            </div>
            <div>
              <h3>Per week</h3>
              <ul className="picker">
                {report.weeks.map((w) => (
                  <li key={w.label}>
                    <span className="small">{w.label}</span>
                    <span className="report-bar"><span style={{ width: `${(w.times / max) * 100}%` }} /></span>
                    <span className="muted small">{w.times}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div className="actions">
            <button className="btn primary" onClick={copy} disabled={report.searches === 0}>
              {copied ? 'Copied' : 'Copy report for WhatsApp'}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
