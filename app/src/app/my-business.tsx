import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Linking, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Field, Input, Notice, SignInCard, SignedInRow, formStyles } from '@/components/Form';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Seo } from '@/components/Seo';
import { PressableScale } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { firebaseConfigured } from '@/lib/firebase';
import { MAX_PHOTOS, loadOwnerStats, recentMonths, saveOwnerEdit, useMyListings, type MonthStats, type OwnedListing } from '@/lib/owner';
import { SALES_PHONE_LABEL, SALES_WHATSAPP } from '@/lib/packages';
import { pickPhotos, uploadPhoto } from '@/lib/photos';
import { placePath, type Place } from '@/lib/types';
import { radius, shadow, space, useTheme } from '@/theme';

const PLAN_LABEL: Record<string, string> = {
  featured: 'Featured Listing',
  premium: 'Premium Listing',
  banner: 'Sponsored Banner',
  homepage: 'Homepage Promotion',
  insights: 'Customer Search Insights',
};

const fmtDay = (ms: number) =>
  new Date(ms).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric' });
const monthName = (m: string) =>
  new Date(`${m}-01T00:00:00Z`).toLocaleDateString('en-IN', { month: 'short', year: '2-digit', timeZone: 'UTC' });

/** Paid business owners: their listings, editing, photos and analytics. */
export default function MyBusinessScreen() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { user, ready } = useAuth();
  const params = useLocalSearchParams<{ id?: string }>();
  const { listings, loading, error, reload } = useMyListings();
  const [signInError, setSignInError] = useState<string | null>(null);
  const open = listings.find((l) => l.place.id === params.id) ?? (listings.length === 1 ? listings[0] : null);

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Seo title="My business · MyDharmapuri" description="Manage your paid MyDharmapuri listing." path="/my-business" noindex />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}>
        <ScreenHeader
          title="My business"
          subtitle="Edit your listing, add photos and see how many people found you"
          colors={[c.heroFrom, c.heroTo]}
        />
        <View style={styles.inner}>
          {!firebaseConfigured ? (
            <Notice icon="construct-outline" text="Business accounts are not available right now." />
          ) : !ready ? (
            <ActivityIndicator style={{ marginTop: space.xxl }} color={c.leaf} />
          ) : !user ? (
            <>
              <SignInCard
                title="Sign in to manage your business"
                body="Use the Google account you gave us when you took a paid plan."
                onError={setSignInError}
              />
              {signInError && <Notice icon="alert-circle-outline" text={signInError} tone="error" />}
            </>
          ) : (
            <View style={{ gap: space.lg }}>
              <SignedInRow />
              {loading ? (
                <ActivityIndicator style={{ marginTop: space.xl }} color={c.leaf} />
              ) : error ? (
                <Notice icon="alert-circle-outline" text={`Could not load your listings: ${error}`} tone="error" />
              ) : listings.length === 0 ? (
                <NoListing email={user.email} />
              ) : open ? (
                <>
                  {listings.length > 1 && (
                    <PressableScale onPress={() => router.setParams({ id: '' })} haptic={false} style={{ alignSelf: 'flex-start' }}>
                      <Text style={{ color: c.leaf, fontWeight: '700' }}>← All my listings</Text>
                    </PressableScale>
                  )}
                  <ListingManager key={open.place.id} listing={open} onSaved={reload} />
                </>
              ) : (
                <View style={{ gap: space.md }}>
                  <Text style={[styles.h2, { color: c.ink }]}>Your listings</Text>
                  {listings.map((l) => (
                    <PressableScale
                      key={l.place.id}
                      onPress={() => router.setParams({ id: l.place.id })}
                      style={[styles.card, styles.row, { backgroundColor: c.card, borderColor: c.line }, shadow(c)]}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.name, { color: c.ink }]}>{l.place.name}</Text>
                        <Text style={{ color: c.muted, fontSize: 13 }}>{[l.place.subcategory, l.place.taluk].filter(Boolean).join(' · ')}</Text>
                      </View>
                      <PlanTag listing={l} />
                      <Ionicons name="chevron-forward" size={18} color={c.muted} />
                    </PressableScale>
                  ))}
                </View>
              )}
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

function PlanTag({ listing }: { listing: OwnedListing }) {
  const { c } = useTheme();
  return (
    <View style={[styles.tag, { backgroundColor: c.leaf + '1f' }]}>
      <Ionicons name="checkmark-circle" size={13} color={c.leaf} />
      <Text style={[styles.tagText, { color: c.leaf }]}>
        {PLAN_LABEL[listing.plan] ?? 'Paid'}{listing.until ? ` · till ${fmtDay(listing.until)}` : ''}
      </Text>
    </View>
  );
}

function NoListing({ email }: { email: string | null }) {
  const { c } = useTheme();
  const text = `Hi, I'd like a paid plan to manage my business on MyDharmapuri. My Google account is ${email ?? ''}.`;
  return (
    <View style={[styles.card, { backgroundColor: c.card, borderColor: c.line, gap: space.sm }]}>
      <Text style={[styles.name, { color: c.ink }]}>No paid listing on this account</Text>
      <Text style={{ color: c.muted, fontSize: 14, lineHeight: 20 }}>
        {email} isn&apos;t linked to a paid listing. With a paid plan you can edit your listing, add photos and see how
        many people viewed and called you. If you already paid, ask us to link this Google account.
      </Text>
      <PressableScale
        onPress={() => Linking.openURL(`https://wa.me/${SALES_WHATSAPP}?text=${encodeURIComponent(text)}`)}
        style={[styles.btn, { backgroundColor: '#1f9e55', alignSelf: 'flex-start' }]}
      >
        <Ionicons name="logo-whatsapp" size={17} color="#fff" />
        <Text style={styles.btnText}>Message {SALES_PHONE_LABEL}</Text>
      </PressableScale>
    </View>
  );
}

interface Photo { key: string; uri: string; url?: string; error?: string }

/** Edit form, photos and analytics for one listing. */
function ListingManager({ listing, onSaved }: { listing: OwnedListing; onSaved: () => void }) {
  const { c } = useTheme();
  const p = listing.place;
  const [name, setName] = useState(p.name);
  const [subcategory, setSubcategory] = useState(p.subcategory ?? '');
  const [address, setAddress] = useState(p.address ?? '');
  const [phone, setPhone] = useState(p.phone ?? '');
  const [description, setDescription] = useState(p.description ?? '');
  const [howToReach, setHowToReach] = useState(p.howToReach ?? '');
  const [photos, setPhotos] = useState<Photo[]>(() => (p.photos ?? []).map((url) => ({ key: url, uri: url, url })));
  const [cover, setCover] = useState<string | null>(p.image?.url ?? null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; error?: boolean } | null>(null);

  const uploading = photos.some((x) => !x.url && !x.error);
  const urls = photos.filter((x) => x.url).map((x) => x.url!);
  const coverIsOwn = !!cover && cover.startsWith('https://mydharmapuri.com/media/');

  const addPhotos = async () => {
    setMsg(null);
    try {
      const picked = await pickPhotos(MAX_PHOTOS - photos.length);
      const fresh = picked.map((a, i) => ({ key: `${Date.now()}-${i}`, uri: a.uri, asset: a }));
      setPhotos((prev) => [...prev, ...fresh.map(({ key, uri }) => ({ key, uri }))]);
      for (const f of fresh) {
        try {
          const url = await uploadPhoto(f.asset);
          setPhotos((prev) => prev.map((x) => (x.key === f.key ? { ...x, url } : x)));
        } catch (e) {
          const m = e instanceof Error ? e.message : String(e);
          setPhotos((prev) => prev.map((x) => (x.key === f.key ? { ...x, error: m } : x)));
        }
      }
    } catch (e) {
      setMsg({ text: e instanceof Error ? e.message : String(e), error: true });
    }
  };

  const removePhoto = (key: string) => {
    const gone = photos.find((x) => x.key === key);
    setPhotos((prev) => prev.filter((x) => x.key !== key));
    if (gone?.url && gone.url === cover) setCover(null);
  };

  const save = async () => {
    if (name.trim().length < 3) return setMsg({ text: 'Enter the business name (at least 3 letters).', error: true });
    setBusy(true);
    setMsg(null);
    try {
      // The main photo: the starred one, else the first uploaded photo, else the current image.
      const own = (url: string) => ({ url, credit: '', license: '', sourcePage: '' });
      const image = coverIsOwn && urls.includes(cover!) ? own(cover!) : urls[0] ? own(urls[0]) : p.image;
      await saveOwnerEdit(p.id, { name, subcategory, address, phone, description, howToReach, image, photos: urls });
      setMsg({ text: 'Saved. Your listing is updated on mydharmapuri.com.' });
      onSaved();
    } catch (e) {
      setMsg({ text: `Could not save: ${e instanceof Error ? e.message : String(e)}`, error: true });
    } finally {
      setBusy(false);
    }
  };

  const viewHref = placePath(p);

  return (
    <View style={{ gap: space.lg }}>
      <View style={[styles.card, { backgroundColor: c.card, borderColor: c.line, gap: space.sm }, shadow(c)]}>
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.h2, { color: c.ink }]}>{p.name}</Text>
            <Text style={{ color: c.muted, fontSize: 13 }}>{[p.subcategory, p.taluk].filter(Boolean).join(' · ')}</Text>
          </View>
          <PlanTag listing={listing} />
        </View>
        <PressableScale
          onPress={() => (Platform.OS === 'web' ? window.open(viewHref, '_blank') : router.push(viewHref))}
          haptic={false}
          style={{ alignSelf: 'flex-start' }}
        >
          <Text style={{ color: c.leaf, fontWeight: '700' }}>View your public page ↗</Text>
        </PressableScale>
      </View>

      <Analytics place={p} />

      <View style={[styles.card, { backgroundColor: c.card, borderColor: c.line, gap: space.lg }]}>
        <Text style={[styles.h2, { color: c.ink }]}>Edit your listing</Text>

        <Field label={`Photos (${photos.length}/${MAX_PHOTOS})`} hint="Shop front, inside, products or menu. Tap ★ to choose the main photo.">
          <View style={styles.photos}>
            {photos.map((x) => {
              const isCover = !!x.url && x.url === cover;
              return (
                <View key={x.key} style={[styles.thumb, { borderColor: x.error ? c.crimson : isCover ? c.leaf : c.line, borderWidth: isCover ? 2 : 1 }]}>
                  <Image source={{ uri: x.uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
                  {!x.url && !x.error && <View style={styles.thumbBusy}><ActivityIndicator color="#fff" /></View>}
                  {x.error && <View style={styles.thumbBusy}><Ionicons name="alert-circle" size={22} color="#fff" /></View>}
                  {x.url && (
                    <PressableScale onPress={() => setCover(x.url!)} style={[styles.thumbBtn, { left: 4 }]} accessibilityLabel="Use as main photo">
                      <Ionicons name={isCover ? 'star' : 'star-outline'} size={13} color={isCover ? '#f5c542' : '#fff'} />
                    </PressableScale>
                  )}
                  <PressableScale onPress={() => removePhoto(x.key)} style={[styles.thumbBtn, { right: 4 }]} accessibilityLabel="Remove photo">
                    <Ionicons name="close" size={14} color="#fff" />
                  </PressableScale>
                </View>
              );
            })}
            {photos.length < MAX_PHOTOS && (
              <PressableScale onPress={addPhotos} style={[styles.thumb, styles.add, { borderColor: c.leaf, backgroundColor: c.leaf + '12' }]}>
                <Ionicons name="camera" size={24} color={c.leaf} />
                <Text style={{ color: c.leaf, fontWeight: '700', fontSize: 12 }}>Add photos</Text>
              </PressableScale>
            )}
          </View>
          {photos.some((x) => x.error) && (
            <Text style={{ color: c.crimson, fontSize: 12.5 }}>{photos.find((x) => x.error)?.error} Remove it and try again.</Text>
          )}
        </Field>

        <Field label="Business name *">
          <Input value={name} onChangeText={setName} maxLength={120} />
        </Field>
        <Field label="Type / speciality" hint="e.g. Biryani, Electrician, Textiles">
          <Input value={subcategory} onChangeText={setSubcategory} maxLength={60} />
        </Field>
        <Field label="Phone">
          <Input value={phone} onChangeText={setPhone} maxLength={40} keyboardType="phone-pad" placeholder="10-digit mobile or landline" />
        </Field>
        <Field label="Address">
          <Input value={address} onChangeText={setAddress} maxLength={300} multiline placeholder="Door no, street, landmark, PIN" />
        </Field>
        <Field label="About your business" hint="Opening hours, services, specialities, offers.">
          <Input value={description} onChangeText={setDescription} maxLength={3000} multiline style={{ minHeight: 110 }} />
        </Field>
        <Field label="How to reach">
          <Input value={howToReach} onChangeText={setHowToReach} maxLength={1000} multiline placeholder="e.g. 200 m from the new bus stand, opposite SBI" />
        </Field>

        {msg && <Notice icon={msg.error ? 'alert-circle-outline' : 'checkmark-circle-outline'} text={msg.text} tone={msg.error ? 'error' : undefined} />}
        <PressableScale
          onPress={save}
          disabled={busy || uploading}
          style={[formStyles.primary, { backgroundColor: c.ink, opacity: busy || uploading ? 0.6 : 1, alignSelf: 'flex-start' }]}
        >
          {busy ? <ActivityIndicator color={c.bg} /> : (
            <Text style={[formStyles.primaryText, { color: c.bg }]}>{uploading ? 'Uploading photos…' : 'Save changes'}</Text>
          )}
        </PressableScale>
        <Text style={{ color: c.muted, fontSize: 12 }}>
          Changes go live at once. Category and area can only be changed by our team: message us on WhatsApp.
        </Text>
      </View>
    </View>
  );
}

/** Views and taps this month, and the last six months. */
function Analytics({ place }: { place: Place }) {
  const { c } = useTheme();
  const months = useMemo(() => recentMonths(6), []);
  const [stats, setStats] = useState<MonthStats[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadOwnerStats(place.id, months)
      .then((s) => { if (!cancelled) setStats(s); })
      .catch((e) => { if (!cancelled) setError(e instanceof Error ? e.message : String(e)); });
    return () => { cancelled = true; };
  }, [place.id, months]);

  const now = stats?.[stats.length - 1];
  const before = stats?.[stats.length - 2];
  const max = Math.max(1, ...(stats ?? []).map((s) => s.views + s.calls + s.directions + s.shares));
  const tiles: { label: string; key: keyof Omit<MonthStats, 'month'>; icon: string }[] = [
    { label: 'Page views', key: 'views', icon: 'eye-outline' },
    { label: 'Calls', key: 'calls', icon: 'call-outline' },
    { label: 'Directions', key: 'directions', icon: 'navigate-outline' },
    { label: 'Shares', key: 'shares', icon: 'share-social-outline' },
  ];

  return (
    <View style={[styles.card, { backgroundColor: c.card, borderColor: c.line, gap: space.md }]}>
      <View style={styles.row}>
        <Text style={[styles.h2, { color: c.ink, flex: 1 }]}>Your analytics</Text>
        <Text style={{ color: c.muted, fontSize: 12.5 }}>{(place.views || 0).toLocaleString('en-IN')} views all time</Text>
      </View>
      {error ? <Notice icon="alert-circle-outline" text={`Could not load analytics: ${error}`} tone="error" /> : !stats ? (
        <ActivityIndicator color={c.leaf} />
      ) : (
        <>
          <Text style={{ color: c.muted, fontSize: 13 }}>This month ({monthName(now!.month)})</Text>
          <View style={styles.tiles}>
            {tiles.map((t) => {
              const diff = now![t.key] - (before?.[t.key] ?? 0);
              return (
                <View key={t.key} style={[styles.tile, { borderColor: c.line }]}>
                  <Ionicons name={t.icon as never} size={18} color={c.leaf} />
                  <Text style={[styles.tileValue, { color: c.ink }]}>{now![t.key].toLocaleString('en-IN')}</Text>
                  <Text style={{ color: c.muted, fontSize: 12.5 }}>{t.label}</Text>
                  {before && diff !== 0 && (
                    <Text style={{ color: diff > 0 ? c.leaf : c.crimson, fontSize: 11.5, fontWeight: '700' }}>
                      {diff > 0 ? '▲' : '▼'} {Math.abs(diff)} vs last month
                    </Text>
                  )}
                </View>
              );
            })}
          </View>
          <Text style={{ color: c.muted, fontSize: 13, marginTop: space.sm }}>Last 6 months (views + taps)</Text>
          <View style={styles.bars}>
            {stats.map((s) => {
              const total = s.views + s.calls + s.directions + s.shares;
              return (
                <View key={s.month} style={styles.barCol}>
                  <Text style={{ color: c.ink, fontSize: 11.5, fontWeight: '700' }}>{total}</Text>
                  <View style={[styles.barTrack, { backgroundColor: c.line }]}>
                    <View style={[styles.barFill, { height: `${(total / max) * 100}%`, backgroundColor: c.leaf }]} />
                  </View>
                  <Text style={{ color: c.muted, fontSize: 11 }}>{monthName(s.month)}</Text>
                </View>
              );
            })}
          </View>
          <Text style={{ color: c.muted, fontSize: 12 }}>
            Calls, directions and shares count taps on those buttons on your page, once per visit.
          </Text>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  inner: { width: '100%', maxWidth: 760, alignSelf: 'center', padding: space.lg, paddingTop: space.xl },
  card: { borderWidth: 1, borderRadius: radius.lg, padding: space.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' },
  h2: { fontSize: 18, fontWeight: '900' },
  name: { fontSize: 16, fontWeight: '800' },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999 },
  tagText: { fontSize: 12, fontWeight: '800' },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 42, borderRadius: 999, paddingHorizontal: space.lg },
  btnText: { color: '#fff', fontWeight: '800', fontSize: 14 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tile: { flexGrow: 1, flexBasis: 140, borderWidth: 1, borderRadius: radius.md, padding: space.md, gap: 2 },
  tileValue: { fontSize: 24, fontWeight: '900' },
  bars: { flexDirection: 'row', gap: space.sm, height: 150, alignItems: 'flex-end' },
  barCol: { flex: 1, alignItems: 'center', gap: 4, height: '100%', justifyContent: 'flex-end' },
  barTrack: { width: '70%', maxWidth: 44, flex: 1, borderRadius: 6, overflow: 'hidden', justifyContent: 'flex-end' },
  barFill: { width: '100%', borderRadius: 6 },
  photos: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  thumb: { width: 96, height: 96, borderRadius: radius.md, overflow: 'hidden' },
  thumbBusy: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center' },
  thumbBtn: { position: 'absolute', top: 4, width: 24, height: 24, borderRadius: 12, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' },
  add: { alignItems: 'center', justifyContent: 'center', gap: 4, borderStyle: 'dashed', borderWidth: 1.5 },
});
