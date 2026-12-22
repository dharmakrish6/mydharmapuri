import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';

// Same Firebase web app config as the mobile app; see admin/.env.example.
const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const configured = Boolean(config.apiKey && config.projectId);

const app = configured ? initializeApp(config) : null;
export const auth = app ? getAuth(app) : null;

/**
 * Firestore keeps a copy of everything it has loaded in the browser (IndexedDB), shared across
 * tabs, so the admin opens instantly from the cache and listeners only download what changed
 * (reopening within ~30 minutes costs almost no reads). Falls back to memory-only if the browser
 * refuses storage (private mode).
 */
function makeDb(): Firestore | null {
  if (!app) return null;
  try {
    return initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
  } catch {
    return getFirestore(app);
  }
}
export const db = makeDb();
