import { useState } from 'react';
import { bannerLive, createBanner, fmtDate, normalizeUrl, removeBanner, setBannerActive, todayIST, updateBanner } from './data';
import { uploadImage } from './upload';
import type { Banner, BannerDraft } from './types';

const EMPTY: BannerDraft = { title: '', image: '', url: null, active: true, until: null };

/** Sponsored banners shown on the website in the ad spots (below lists and page details). */
export function BannersTab({ banners, loading, error, act }: {
  banners: Banner[];
  loading: boolean;
  error: string | null;
  act: (fn: () => Promise<void>, msg: string) => Promise<void>;
}) {
  const [editing, setEditing] = useState<Banner | 'new' | null>(null);
  const live = banners.filter(bannerLive).length;

  return (
    <div className="stack">
      <div className="toolbar">
        <p className="muted small" style={{ flex: 1, minWidth: '16rem', margin: 0 }}>
          Banners show on mydharmapuri.com in the ad spots: under the job, property and search lists, on business, job
          and property pages, and once on the home page. With more than one live banner, each spot picks one at random.
          {' '}{live} live now.
        </p>
        <button className="btn primary" onClick={() => setEditing('new')}>+ New banner</button>
      </div>
      {error && <p className="error">{error}</p>}

      {loading ? <div className="spinner" /> : banners.length === 0 ? (
        <div className="empty">No banners yet. Add one with a square image, a title and an optional link.</div>
      ) : (
        <div className="cards">
          {banners.map((b) => {
            const expired = b.active && !!b.until && b.until < todayIST();
            return (
              <article key={b.id} className="card banner-card">
                <img className="banner-thumb" src={b.image} alt="" />
                <div className="stack banner-body">
                  <div className="card-head">
                    <span className={`pill ${bannerLive(b) ? '' : 'soft'}`}>{bannerLive(b) ? 'Live' : expired ? 'Ended' : 'Off'}</span>
                    {b.until && <span className="muted small">until {fmtDate(b.until)}</span>}
                  </div>
                  <strong>{b.title}</strong>
                  {b.url
                    ? <a className="small banner-link" href={b.url} target="_blank" rel="noreferrer">{b.url}</a>
                    : <span className="muted small">No link</span>}
                  <div className="actions">
                    <button className="btn small" onClick={() => setEditing(b)}>Edit</button>
                    <button className="btn small" onClick={() => act(() => setBannerActive(b.id, !b.active), b.active ? `${b.title} switched off` : `${b.title} switched on`)}>
                      {b.active ? 'Switch off' : 'Switch on'}
                    </button>
                    <button
                      className="btn small ghost danger"
                      onClick={() => { if (confirm(`Delete the banner "${b.title}"?`)) act(() => removeBanner(b.id), `Deleted ${b.title}`); }}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {editing && (
        <BannerForm
          initial={editing === 'new' ? null : editing}
          onCancel={() => setEditing(null)}
          onSave={async (d) => {
            if (editing === 'new') await act(() => createBanner(d), `Added ${d.title.trim()}`);
            else await act(() => updateBanner(editing.id, d), `Saved ${d.title.trim()}`);
            setEditing(null);
          }}
        />
      )}
    </div>
  );
}

function BannerForm({ initial, onSave, onCancel }: {
  initial: Banner | null;
  onSave: (d: BannerDraft) => Promise<void>;
  onCancel: () => void;
}) {
  const [d, setD] = useState<BannerDraft>(() => (initial ? { title: initial.title, image: initial.image, url: initial.url, active: initial.active, until: initial.until } : EMPTY));
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const set = <K extends keyof BannerDraft>(k: K, v: BannerDraft[K]) => setD((prev) => ({ ...prev, [k]: v }));

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setProblem(null);
    setUploading(true);
    try {
      set('image', await uploadImage(file, d.title || 'banner', { square: true }));
    } catch (e) {
      setProblem(e instanceof Error ? e.message : String(e));
    } finally {
      setUploading(false);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setProblem(null);
    if (!d.title.trim()) return setProblem('Add a title.');
    if (!d.image) return setProblem('Upload a square image.');
    try {
      normalizeUrl(d.url ?? '');
    } catch (err) {
      return setProblem(err instanceof Error ? err.message : String(err));
    }
    setBusy(true);
    try {
      await onSave(d);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <h2>{initial ? 'Edit banner' : 'New banner'}</h2>

        <fieldset>
          <legend>Square image</legend>
          <div className="image-field">
            <div className="image-preview square">
              {d.image ? <img src={d.image} alt="" /> : <span className="muted small">No image yet</span>}
            </div>
            <div className="stack grow">
              <label className={`btn ${uploading ? 'disabled' : ''}`}>
                {uploading ? 'Uploading…' : d.image ? 'Upload a different image' : 'Upload image'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  hidden
                  disabled={uploading}
                  onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }}
                />
              </label>
              <p className="muted small">
                Use a square image (for example 800×800). Other shapes are cropped to the centre square when uploaded.
              </p>
            </div>
          </div>
        </fieldset>

        <label>Title
          <input className="input" maxLength={80} value={d.title} onChange={(e) => set('title', e.target.value)} placeholder="e.g. Grand opening offer: 20% off" />
        </label>
        <label>Link (optional)
          <input className="input" value={d.url ?? ''} onChange={(e) => set('url', e.target.value || null)} placeholder="https://example.com/offer" />
          <span className="muted small">Where a tap on the banner goes, in a new tab. Leave empty and the banner is not clickable.</span>
        </label>
        <div className="grid2">
          <label>Show until (optional)
            <input className="input" type="date" min={todayIST()} value={d.until ?? ''} onChange={(e) => set('until', e.target.value || null)} />
          </label>
          <label className="check" style={{ alignSelf: 'end' }}>
            <input type="checkbox" checked={d.active} onChange={(e) => set('active', e.target.checked)} /> Live on the website
          </label>
        </div>

        {problem && <p className="error">{problem}</p>}
        <div className="actions end">
          <button type="button" className="btn ghost" onClick={onCancel}>Cancel</button>
          <button type="submit" className="btn primary" disabled={busy || uploading}>{busy ? 'Saving…' : 'Save'}</button>
        </div>
      </form>
    </div>
  );
}
