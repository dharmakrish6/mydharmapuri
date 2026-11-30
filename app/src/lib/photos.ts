import { Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { SITE_URL } from '@/components/Seo';
import { auth } from './firebase';

const MAX_SIDE = 1600;

/** Lets the user pick up to `max` photos from their gallery. Returns local URIs with their size. */
export async function pickPhotos(max: number): Promise<ImagePicker.ImagePickerAsset[]> {
  if (max <= 0) return [];
  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: true,
    selectionLimit: max,
    quality: 1,
  });
  return res.canceled ? [] : res.assets.slice(0, max);
}

/** Shrinks a photo to 1600px on its longest side (JPEG), then uploads it. Returns its public URL. */
export async function uploadPhoto(asset: Pick<ImagePicker.ImagePickerAsset, 'uri' | 'width' | 'height'>): Promise<string> {
  const user = auth?.currentUser;
  if (!user) throw new Error('Please sign in again.');

  const ctx = ImageManipulator.manipulate(asset.uri);
  if (Math.max(asset.width, asset.height) > MAX_SIDE) {
    ctx.resize(asset.width >= asset.height ? { width: MAX_SIDE } : { height: MAX_SIDE });
  }
  const image = await ctx.renderAsync();
  const out = await image.saveAsync({ compress: 0.8, format: SaveFormat.JPEG });

  const form = new FormData();
  form.append('token', await user.getIdToken());
  if (Platform.OS === 'web') {
    form.append('file', await (await fetch(out.uri)).blob(), 'photo.jpg');
  } else {
    // React Native's FormData takes a { uri, name, type } file descriptor.
    form.append('file', { uri: out.uri, name: 'photo.jpg', type: 'image/jpeg' } as unknown as Blob);
  }
  const endpoint = Platform.OS === 'web' ? '/upload-photo.php' : `${SITE_URL}/upload-photo.php`;
  // Give up after 90 s so a stalled connection doesn't leave the form waiting forever.
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 90_000);
  const res = await fetch(endpoint, { method: 'POST', body: form, signal: abort.signal })
    .catch((e) => {
      throw new Error(abort.signal.aborted ? 'Photo upload timed out — check your connection.' : `Photo upload failed: ${e instanceof Error ? e.message : e}`);
    })
    .finally(() => clearTimeout(timer));
  const json = (await res.json().catch(() => null)) as { url?: string; error?: string } | null;
  if (!res.ok || !json?.url) throw new Error(json?.error ?? `Photo upload failed (${res.status}).`);
  return json.url;
}
