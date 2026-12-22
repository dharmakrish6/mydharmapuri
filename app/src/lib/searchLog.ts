import { useEffect } from 'react';
import { Platform } from 'react-native';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from './firebase';
import { useAuth } from './auth';

/**
 * Website searches go to /searchLogs (the Android app logs its own), so admin search
 * insights cover both. Visitors who aren't signed in get a random browser id ("web_…"),
 * never anything personal. A search is logged once the visitor stops typing for 2.5 s,
 * and the same search is logged only once per browser tab session.
 */

const PAUSE_MS = 2500;
const VISITOR_KEY = 'md-visitor';
const logged = new Set<string>();

function visitorId(): string | null {
  try {
    let id = localStorage.getItem(VISITOR_KEY);
    if (!id || !/^web_[A-Za-z0-9]{20}$/.test(id)) {
      const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
      const bytes = crypto.getRandomValues(new Uint8Array(20));
      id = 'web_' + Array.from(bytes, (b) => chars[b % chars.length]).join('');
      localStorage.setItem(VISITOR_KEY, id);
    }
    return id;
  } catch {
    return null;
  }
}

/** Logs a website search after a pause in typing. `category` is a category key or null for the main search. */
export function useSearchLog(query: string, category: string | null, results: number) {
  const { user } = useAuth();
  const uid = user?.uid ?? null;
  useEffect(() => {
    if (Platform.OS !== 'web' || !db || __DEV__) return;
    const q = query.trim().replace(/\s+/g, ' ').slice(0, 100);
    if (q.length < 2) return;
    const key = `${category ?? ''}|${q.toLowerCase()}`;
    if (logged.has(key)) return;
    const timer = setTimeout(() => {
      const id = uid ?? visitorId();
      if (!id || logged.has(key)) return;
      logged.add(key);
      addDoc(collection(db!, 'searchLogs'), {
        uid: id,
        query: q,
        category,
        results,
        source: 'web',
        createdAt: serverTimestamp(),
      }).catch(() => logged.delete(key));
    }, PAUSE_MS);
    return () => clearTimeout(timer);
  }, [query, category, results, uid]);
}
