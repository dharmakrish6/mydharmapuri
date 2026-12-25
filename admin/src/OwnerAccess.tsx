import { useState } from 'react';
import { ownerActive, removePlaceOwner, removePlacePhoto, savePlaceOwner, todayIST } from './data';
import { OWNER_PLANS, type OwnerPlan, type Place, type PlaceOwner } from './types';

const OWNER_PAGE = 'https://mydharmapuri.com/my-business';

/** Last day of access as YYYY-MM-DD (IST), from the stored end-of-day timestamp. */
const untilDay = (o?: PlaceOwner) =>
  o?.until ? new Date(o.until.toMillis() + 330 * 60_000).toISOString().slice(0, 10) : '';

/** Marks a place as paid and names the Google account that may manage it. */
export function OwnerAccess({ place, owner, act }: {
  place: Place;
  owner: PlaceOwner | undefined;
  act: (fn: () => Promise<void>, msg: string) => Promise<void>;
}) {
  const [email, setEmail] = useState(owner?.email ?? place.submittedBy?.email ?? '');
  const [plan, setPlan] = useState<OwnerPlan>(owner?.plan ?? 'featured');
  const [until, setUntil] = useState(untilDay(owner) || place.featuredUntil || '');
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const active = ownerActive(owner);
  const photos = place.photos ?? [];

  const save = () => act(() => savePlaceOwner(place, { email, plan, untilDay: until }, !owner), owner ? 'Owner access updated' : `${place.name} marked as paid`);
  const remove = () => {
    if (confirm(`Remove paid owner access for ${owner?.email}? They will no longer be able to edit ${place.name}.`)) {
      act(() => removePlaceOwner(place.id), 'Owner access removed');
    }
  };

  return (
    <div className="grid2">
      <section className="panel form stack">
        <div>
          <h3>Paid owner access</h3>
          <p className="muted small" style={{ margin: 0 }}>
            The owner signs in with this Google account at <a href={OWNER_PAGE} target="_blank" rel="noreferrer">mydharmapuri.com/my-business</a>.
            They can then edit the listing, add photos and see its analytics. Their changes go live at once.
          </p>
        </div>
        {owner && (
          <p className="small" style={{ margin: 0 }}>
            <span className={`pill ${active ? 'ok' : 'bad'}`}>{active ? 'Paid · active' : 'Paid · expired'}</span>{' '}
            <span className="muted">{owner.email}{owner.until ? ` · until ${untilDay(owner)}` : ' · no end date'}</span>
          </p>
        )}
        <label>
          Owner&apos;s Google e-mail
          <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="owner@gmail.com" />
        </label>
        <label>
          Plan
          <select className="input" value={plan} onChange={(e) => setPlan(e.target.value as OwnerPlan)}>
            {OWNER_PLANS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
        </label>
        <label>
          Access until (last day)
          <input className="input" type="date" value={until} min={todayIST()} onChange={(e) => setUntil(e.target.value)} />
          <span className="muted small">Leave empty for no end date.</span>
        </label>
        <div className="actions">
          <button className="btn primary" disabled={!validEmail} onClick={save}>{owner ? 'Save changes' : 'Mark as paid'}</button>
          {owner && <button className="btn danger ghost" onClick={remove}>Remove access</button>}
        </div>
      </section>

      <section className="panel stack">
        <h3>Owner photos · {photos.length}</h3>
        {place.updatedBy === 'owner' && place.updatedAt && (
          <p className="muted small" style={{ margin: 0 }}>Last edited by the owner on {place.updatedAt.toDate().toLocaleDateString('en-IN')}.</p>
        )}
        {photos.length === 0 ? <p className="muted small">No photos added yet.</p> : (
          <div className="owner-photos">
            {photos.map((url) => (
              <figure key={url}>
                <a href={url} target="_blank" rel="noreferrer"><img src={url} alt="" loading="lazy" /></a>
                <button
                  className="btn small danger ghost"
                  onClick={() => { if (confirm('Remove this photo from the listing?')) act(() => removePlacePhoto(place, url), 'Photo removed'); }}
                >
                  Remove
                </button>
              </figure>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
