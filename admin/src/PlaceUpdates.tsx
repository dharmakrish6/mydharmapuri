import { applyPlaceUpdate, dismissPlaceUpdate } from './data';
import { placeHref } from './links';
import { CATEGORY_LABEL, type Place, type PlaceUpdate, type PlaceUpdateField } from './types';

const LABELS: Record<PlaceUpdateField, string> = {
  name: 'Name',
  category: 'Category',
  subcategory: 'Type',
  taluk: 'Area',
  address: 'Address',
  phone: 'Phone',
  description: 'About',
};
const ORDER = Object.keys(LABELS) as PlaceUpdateField[];

const show = (field: PlaceUpdateField, v: string | null | undefined) =>
  v == null || v === '' ? <span className="muted">(empty)</span> : field === 'category' ? (CATEGORY_LABEL as Record<string, string>)[v] ?? v : v;

/** Users' suggested changes to listings that already exist: compare, then apply or dismiss. */
export function PlaceUpdates({ updates, places, error, act }: {
  updates: PlaceUpdate[];
  places: Place[];
  error: string | null;
  act: (fn: () => Promise<void>, msg: string) => Promise<void>;
}) {
  if (error) return <p className="error">{error}</p>;
  if (!updates.length) return null;
  const byId = new Map(places.map((p) => [p.id, p]));
  return (
    <section className="stack">
      <h2 className="section-title">Update requests <span className="pill warn">{updates.length}</span></h2>
      <p className="muted small" style={{ margin: 0 }}>
        People who found their business already listed and suggested changes. Applying copies the new values onto the
        listing; its page address stays the same.
      </p>
      <div className="cards">
        {updates.map((u) => {
          const place = byId.get(u.placeId);
          const fields = ORDER.filter((f) => f in u.changes);
          return (
            <article key={u.id} className="card update-card">
              <div className="card-head">
                <span className="pill">Update</span>
                <span className="muted small">{u.createdAt?.toDate().toLocaleString() ?? 'just now'}</span>
              </div>
              <h3>{place ? <a className="place-link" href={placeHref(place.id)}>{place.name}</a> : u.placeName}</h3>
              {!place ? (
                <p className="error small">This listing no longer exists.</p>
              ) : (
                <table className="diff">
                  <thead><tr><th /><th>Now</th><th>Suggested</th></tr></thead>
                  <tbody>
                    {fields.map((f) => (
                      <tr key={f}>
                        <th>{LABELS[f]}</th>
                        <td>{show(f, place[f])}</td>
                        <td className="new">{show(f, u.changes[f])}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              <p className="muted small" style={{ margin: 0 }}>
                From {u.submittedBy ? `${u.submittedBy.name ?? ''} ${u.submittedBy.email ?? ''}`.trim() || 'a signed-in user' : 'unknown'}
              </p>
              <div className="actions">
                {place && (
                  <button className="btn success" onClick={() => act(() => applyPlaceUpdate(u), `Updated ${place.name}`)}>Apply changes</button>
                )}
                {place && <a className="btn" href={placeHref(place.id, 'edit')}>Edit listing</a>}
                <button className="btn danger ghost" onClick={() => act(() => dismissPlaceUpdate(u.id), 'Update request dismissed')}>Dismiss</button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
