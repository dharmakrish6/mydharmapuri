import type { ReactNode } from 'react';
import { PAGES, type Tab } from './pages';


/** Simple line icons (24×24, stroke). */
const ICONS: Record<Tab, ReactNode> = {
  pending: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  all: <><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></>,
  featured: <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" />,
  payments: <><rect x="3" y="6" width="18" height="13" rx="2" /><path d="M3 10h18M7 15h3" /></>,
  jobs: <><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18" /></>,
  realestate: <><path d="M3 11l9-7 9 7" /><path d="M5 10v10h14V10M10 20v-5h4v5" /></>,
  banners: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 16l5-5 4 4 3-3 6 6" /><circle cx="15.5" cy="8.5" r="1.5" /></>,
  users: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6.5 6.5 0 0 1 3.5 6" /></>,
  analytics: <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />,
};

function Icon({ name }: { name: Tab }) {
  return (
    <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICONS[name]}
    </svg>
  );
}

const GROUPS: { title: string; tabs: Tab[] }[] = [
  { title: 'Places', tabs: ['pending', 'all', 'featured'] },
  { title: 'Listings', tabs: ['jobs', 'realestate'] },
  { title: 'Revenue', tabs: ['payments', 'banners'] },
  { title: 'Insights', tabs: ['users', 'analytics'] },
];

interface Props {
  active: Tab | null;
  badges: Partial<Record<Tab, string | number>>;
  email: string | null;
  open: boolean;
  onPick: (t: Tab) => void;
  onAdd: () => void;
  onSignOut: () => void;
  onClose: () => void;
}

export function Sidebar({ active, badges, email, open, onPick, onAdd, onSignOut, onClose }: Props) {
  return (
    <>
      <div className={open ? 'sidebar-scrim show' : 'sidebar-scrim'} onClick={onClose} />
      <aside className={open ? 'sidebar open' : 'sidebar'}>
        <div className="sidebar-brand">
          <img className="brand-mark" src="/logo.png" alt="" />
          <div>
            <strong>MyDharmapuri</strong>
            <div className="muted small">Admin console</div>
          </div>
        </div>

        <button className="btn primary sidebar-add" onClick={onAdd}>+ Add place</button>

        <nav className="sidebar-nav">
          {GROUPS.map((g) => (
            <div key={g.title} className="nav-group">
              <div className="nav-group-title">{g.title}</div>
              {g.tabs.map((t) => (
                <button
                  key={t}
                  className={active === t ? 'nav-item active' : 'nav-item'}
                  aria-current={active === t ? 'page' : undefined}
                  onClick={() => onPick(t)}
                >
                  <Icon name={t} />
                  <span className="nav-label">{PAGES[t].label}</span>
                  {badges[t] ? <span className="pill warn">{badges[t]}</span> : null}
                </button>
              ))}
            </div>
          ))}
        </nav>

        <div className="sidebar-foot">
          <div className="sidebar-user">
            <span className="avatar">{(email ?? '?').charAt(0).toUpperCase()}</span>
            <span className="small sidebar-email" title={email ?? ''}>{email}</span>
          </div>
          <button className="btn ghost small" onClick={onSignOut}>Sign out</button>
        </div>
      </aside>
    </>
  );
}
