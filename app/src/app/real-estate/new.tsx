import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeIn, FadeInDown, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Field, Input, Notice, SignInCard, SignedInRow, formStyles } from '@/components/Form';
import { ScreenHeader, goBack } from '@/components/ScreenHeader';
import { Seo } from '@/components/Seo';
import { Chip, PressableScale } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { TALUKS } from '@/lib/categories';
import { firebaseConfigured } from '@/lib/firebase';
import { pickPhotos, uploadPhoto } from '@/lib/photos';
import {
  DEALS, MAX_PHOTOS, PRICE_UNITS, PROPERTY_TYPES, estimatedTotal, formatPrice, propertyTitle, rupees, useProperties,
  type Deal, type PriceUnit, type PropertyType,
} from '@/lib/property';
import { radius, space, useTheme } from '@/theme';

interface Photo { key: string; uri: string; url?: string; error?: string }

/** Owners post a house, plot or land: photos, price, location and how to reach them. */
export default function PostPropertyScreen() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { user, ready } = useAuth();
  const { postProperty } = useProperties();

  const [deal, setDeal] = useState<Deal>('Sale');
  const [propertyType, setPropertyType] = useState<PropertyType | null>(null);
  const [bedrooms, setBedrooms] = useState<number | null>(null);
  const [size, setSize] = useState('');
  const [price, setPrice] = useState('');
  const [negotiable, setNegotiable] = useState(false);
  const [priceUnit, setPriceUnit] = useState<PriceUnit>('total');
  const [taluk, setTaluk] = useState<string | null>(null);
  const [locality, setLocality] = useState('');
  const [mapLink, setMapLink] = useState('');
  const [description, setDescription] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [phone, setPhone] = useState('');
  const [isOwner, setIsOwner] = useState(false);
  const [photos, setPhotos] = useState<Photo[]>([]);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [posted, setPosted] = useState(false);

  const hasRooms = propertyType === 'House' || propertyType === 'Apartment';
  const amount = Number(price.replace(/\D/g, '')) || 0;
  const uploading = photos.some((p) => !p.url && !p.error);
  const name = ownerName || user?.displayName || '';
  // Everything still needed before posting, in form order — shown when "Post" is tapped too early.
  const missing = [
    !propertyType && 'property type',
    size.trim().length < 2 && 'size',
    !amount && (deal === 'Rent' ? 'monthly rent' : priceUnit === 'total' ? 'asking price' : 'price per unit'),
    !taluk && 'area (taluk)',
    locality.trim().length < 3 && 'locality',
    name.trim().length < 2 && 'your name',
    phone.replace(/\D/g, '').length < 10 && '10-digit phone number',
    !isOwner && 'tick "I am the owner"',
  ].filter(Boolean) as string[];
  const valid = missing.length === 0 && !uploading;
  const [showMissing, setShowMissing] = useState(false);

  const addPhotos = async () => {
    setError(null);
    try {
      const picked = await pickPhotos(MAX_PHOTOS - photos.length);
      const fresh = picked.map((a, i) => ({ key: `${Date.now()}-${i}`, uri: a.uri, asset: a }));
      setPhotos((prev) => [...prev, ...fresh.map(({ key, uri }) => ({ key, uri }))]);
      for (const f of fresh) {
        try {
          const url = await uploadPhoto(f.asset);
          setPhotos((prev) => prev.map((p) => (p.key === f.key ? { ...p, url } : p)));
        } catch (e) {
          const msg = e instanceof Error ? e.message : String(e);
          console.warn('[post property] photo upload failed:', msg);
          setPhotos((prev) => prev.map((p) => (p.key === f.key ? { ...p, error: msg } : p)));
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const submit = async () => {
    if (!user) return;
    if (!valid) {
      setShowMissing(true);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await postProperty(
        {
          deal,
          propertyType: propertyType!,
          bedrooms: hasRooms ? bedrooms : null,
          size: size.trim(),
          price: amount,
          priceUnit: deal === 'Rent' ? 'total' : priceUnit,
          negotiable,
          taluk: taluk!,
          locality: locality.trim(),
          mapLink: mapLink.trim() || null,
          description: description.trim() || null,
          ownerName: name.trim(),
          phone: phone.trim(),
          photos: photos.filter((p) => p.url).map((p) => p.url!),
        },
        { uid: user.uid, name: user.displayName, email: user.email },
      );
      setPosted(true);
    } catch (e) {
      console.warn('[post property] save failed:', e);
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  if (posted) {
    return (
      <View style={[styles.center, { backgroundColor: c.bg, paddingTop: insets.top }]}>
        <Animated.View entering={ZoomIn.springify().damping(12)} style={[styles.doneIcon, { backgroundColor: c.orange }]}>
          <Ionicons name="checkmark" size={48} color="#fff" />
        </Animated.View>
        <Animated.Text entering={FadeInDown.delay(150)} style={[styles.doneTitle, { color: c.ink }]}>Property posted!</Animated.Text>
        <Animated.Text entering={FadeInDown.delay(220)} style={[styles.doneBody, { color: c.muted }]}>
          It will appear on Real Estate once our team checks it, usually within a day. Buyers will contact you directly.
        </Animated.Text>
        <Animated.View entering={FadeInDown.delay(300)} style={{ gap: space.md }}>
          <PressableScale onPress={() => router.replace('/real-estate/mine')} style={[formStyles.primary, { backgroundColor: c.ink }]}>
            <Text style={[formStyles.primaryText, { color: c.bg }]}>My listings</Text>
          </PressableScale>
          <PressableScale onPress={() => router.replace('/real-estate')} haptic={false} style={{ alignSelf: 'center' }}>
            <Text style={{ color: c.muted }}>Back to Real Estate</Text>
          </PressableScale>
        </Animated.View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: c.bg }}>
      <Seo title="Post property – MyDharmapuri" description="Owners in Dharmapuri can post a house, plot or land for sale or rent, free." path="/real-estate/new" noindex />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}>
        <ScreenHeader title="Post property" subtitle="Free for owners · no brokers · reviewed before it goes live" colors={[c.orange, c.rose]} />
        <View style={styles.inner}>
          {!firebaseConfigured ? (
            <Notice icon="construct-outline" text="Posting opens once the Firebase backend is connected." />
          ) : !ready ? (
            <ActivityIndicator style={{ marginTop: space.xxl }} color={c.orange} />
          ) : !user ? (
            <SignInCard
              title="Sign in to post your property"
              body="Owners sign in with Google so we can keep brokers and fake listings out. Your email is never shown publicly."
              onError={setError}
            />
          ) : (
            <Animated.View entering={FadeIn} style={{ gap: space.xl }}>
              <SignedInRow />

              <Field label="I want to *">
                <View style={formStyles.wrap}>
                  {DEALS.map((d) => <Chip key={d} label={d === 'Sale' ? 'Sell' : 'Rent out'} active={deal === d} onPress={() => setDeal(d)} color="orange" />)}
                </View>
              </Field>
              <Field label="Property type *">
                <View style={formStyles.wrap}>
                  {PROPERTY_TYPES.map((t) => <Chip key={t} label={t} active={propertyType === t} onPress={() => setPropertyType(t)} color="rose" />)}
                </View>
              </Field>
              {hasRooms && (
                <Field label="Bedrooms">
                  <View style={formStyles.wrap}>
                    {[1, 2, 3, 4, 5].map((n) => <Chip key={n} label={n === 5 ? '5+ BHK' : `${n} BHK`} active={bedrooms === n} onPress={() => setBedrooms(bedrooms === n ? null : n)} color="rose" />)}
                  </View>
                </Field>
              )}
              <Field label="Size *" hint="Plot or built-up area, e.g. 1200 sq ft, 3 cents, 2.5 acres">
                <Input value={size} onChangeText={setSize} placeholder="e.g. 1200 sq ft" />
              </Field>
              {deal === 'Sale' && (
                <Field label="Price is for *">
                  <View style={formStyles.wrap}>
                    {PRICE_UNITS.map((u) => <Chip key={u.key} label={u.label} active={priceUnit === u.key} onPress={() => setPriceUnit(u.key)} color="orange" />)}
                  </View>
                </Field>
              )}
              <Field
                label={deal === 'Rent' ? 'Monthly rent (₹) *'
                  : priceUnit === 'total' ? 'Asking price (₹) *'
                  : `Expected price per ${priceUnit === 'sqft' ? 'sq ft' : priceUnit} (₹) *`}
                hint={(() => {
                  const unit = deal === 'Rent' ? 'total' : priceUnit;
                  if (!amount) {
                    return deal === 'Rent' || unit === 'total' ? 'Enter the full amount in rupees, e.g. 4500000 for 45 lakh'
                      : unit === 'sqft' ? 'e.g. 2500 for ₹2,500 per sq ft' : unit === 'cent' ? 'e.g. 300000 for ₹3 lakh per cent' : 'e.g. 2500000 for ₹25 lakh per acre';
                  }
                  const total = estimatedTotal({ price: amount, deal, priceUnit: unit, size });
                  return `= ${formatPrice({ price: amount, deal, priceUnit: unit })}${total ? ` · about ${rupees(total)} for ${size.trim()}` : ''}`;
                })()}>
                <Input value={price} onChangeText={(t) => setPrice(t.replace(/\D/g, ''))}
                  placeholder={deal === 'Rent' ? 'e.g. 8000' : priceUnit === 'total' ? 'e.g. 4500000' : priceUnit === 'sqft' ? 'e.g. 2500' : 'e.g. 300000'}
                  keyboardType="number-pad" />
                <View style={formStyles.wrap}>
                  <Chip label="Price is negotiable" active={negotiable} onPress={() => setNegotiable(!negotiable)} color="leaf" />
                </View>
              </Field>

              <Field label="Area (taluk) *">
                <View style={formStyles.wrap}>
                  {TALUKS.map((t) => <Chip key={t} label={t} active={taluk === t} onPress={() => setTaluk(t)} />)}
                </View>
              </Field>
              <Field label="Locality / street *" hint="Shown on the listing. You can leave out the door number.">
                <Input value={locality} onChangeText={setLocality} placeholder="e.g. Collectorate, near Bus Stand" />
              </Field>
              <Field label="Google Maps link" hint="Optional: open Google Maps, drop a pin on the property, tap Share and paste the link.">
                <Input value={mapLink} onChangeText={setMapLink} placeholder="https://maps.app.goo.gl/…" autoCapitalize="none" keyboardType="url" />
              </Field>

              <Field label={`Photos (${photos.length}/${MAX_PHOTOS})`} hint="Front view, rooms, road access, documents hidden. Listings with photos get far more calls.">
                <View style={styles.photos}>
                  {photos.map((p) => (
                    <View key={p.key} style={[styles.thumb, { borderColor: p.error ? c.crimson : c.line }]}>
                      <Image source={{ uri: p.uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
                      {!p.url && !p.error && <View style={styles.thumbBusy}><ActivityIndicator color="#fff" /></View>}
                      {p.error && <View style={styles.thumbBusy}><Ionicons name="alert-circle" size={22} color="#fff" /></View>}
                      <PressableScale onPress={() => setPhotos((prev) => prev.filter((x) => x.key !== p.key))} style={styles.thumbX} accessibilityLabel="Remove photo">
                        <Ionicons name="close" size={14} color="#fff" />
                      </PressableScale>
                    </View>
                  ))}
                  {photos.length < MAX_PHOTOS && (
                    <PressableScale onPress={addPhotos} style={[styles.thumb, styles.add, { borderColor: c.orange, backgroundColor: c.orange + '12' }]}>
                      <Ionicons name="camera" size={24} color={c.orange} />
                      <Text style={{ color: c.orange, fontWeight: '700', fontSize: 12 }}>Add photos</Text>
                    </PressableScale>
                  )}
                </View>
                {photos.some((p) => p.error) && (
                  <Text style={{ color: c.crimson, fontSize: 12.5 }}>{photos.find((p) => p.error)?.error} Remove it and try again.</Text>
                )}
              </Field>

              <Field label="Description" hint="Optional: facing, road width, water, approvals (DTCP/patta), nearby schools or bus stop…">
                <Input value={description} onChangeText={setDescription} placeholder="Tell buyers about the property" multiline maxLength={3000} />
              </Field>
              <Field label="Your name *">
                <Input value={name} onChangeText={setOwnerName} placeholder="Owner name" />
              </Field>
              <Field label="Phone *" hint="Shown on the listing so buyers can call or WhatsApp you.">
                <Input value={phone} onChangeText={setPhone} placeholder="10-digit mobile number" keyboardType="phone-pad" />
              </Field>

              <PressableScale onPress={() => setIsOwner(!isOwner)} haptic={false} style={[styles.check, { borderColor: isOwner ? c.leaf : c.line, backgroundColor: c.card }]}>
                <Ionicons name={isOwner ? 'checkbox' : 'square-outline'} size={22} color={isOwner ? c.leaf : c.muted} />
                <Text style={{ color: c.ink, flex: 1, fontSize: 14 }}>
                  I am the owner (or immediate family) of this property — not a broker or agent.
                </Text>
              </PressableScale>

              {!!propertyType && taluk && locality.trim().length >= 3 && (
                <Text style={{ color: c.muted, fontSize: 12.5, textAlign: 'center' }}>
                  Your listing will be titled: <Text style={{ color: c.ink, fontWeight: '700' }}>{propertyTitle({ propertyType, deal, bedrooms: hasRooms ? bedrooms : null, locality, taluk })}</Text>
                </Text>
              )}
              {showMissing && missing.length > 0 && (
                <Notice icon="alert-circle-outline" tone="error" text={`Please fill in: ${missing.join(', ')}.`} />
              )}
              {showMissing && !missing.length && uploading && (
                <Notice icon="cloud-upload-outline" text="Wait for the photos to finish uploading." />
              )}
              <PressableScale disabled={busy} onPress={submit} style={[formStyles.primary, { backgroundColor: valid ? c.orange : c.orange + '99' }]}>
                {busy ? <ActivityIndicator color="#fff" />
                  : <Text style={[formStyles.primaryText, { color: '#fff' }]}>{uploading ? 'Uploading photos…' : 'Post for review'}</Text>}
              </PressableScale>
              <Text style={{ color: c.muted, fontSize: 12, textAlign: 'center' }}>Listings stay up for 60 days. Mark it sold any time.</Text>
            </Animated.View>
          )}
          {error && <Notice icon="alert-circle-outline" text={error} tone="error" />}
          <PressableScale onPress={goBack} haptic={false} style={{ alignSelf: 'center', marginTop: space.xl }}>
            <Text style={{ color: c.muted }}>Cancel</Text>
          </PressableScale>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  inner: { width: '100%', maxWidth: 680, alignSelf: 'center', padding: space.lg, paddingTop: space.xl },
  photos: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  thumb: { width: 96, height: 96, borderRadius: radius.md, borderWidth: 1, overflow: 'hidden' },
  thumbBusy: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center' },
  thumbX: { position: 'absolute', top: 4, right: 4, width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' },
  add: { alignItems: 'center', justifyContent: 'center', gap: 4, borderStyle: 'dashed', borderWidth: 1.5 },
  check: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderWidth: 1.5, borderRadius: radius.md, padding: space.md },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl, gap: space.md },
  doneIcon: { width: 96, height: 96, borderRadius: 48, alignItems: 'center', justifyContent: 'center', marginBottom: space.md },
  doneTitle: { fontSize: 24, fontWeight: '900' },
  doneBody: { fontSize: 15, textAlign: 'center', lineHeight: 22, maxWidth: 380, marginBottom: space.lg },
});
