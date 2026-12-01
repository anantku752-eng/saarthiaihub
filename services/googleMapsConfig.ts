import { useEffect, useState } from 'react';

const BUILD_TIME_KEY = String(
  (import.meta as any).env?.VITE_GOOGLE_MAPS_API_KEY || ''
).trim();

let cachedRuntimeKey: string | null = BUILD_TIME_KEY || null;
let inflightKeyPromise: Promise<string> | null = null;

export function getInitialGoogleMapsApiKey(): string {
  return cachedRuntimeKey ?? BUILD_TIME_KEY;
}

export async function fetchRuntimeGoogleMapsApiKey(): Promise<string> {
  if (cachedRuntimeKey !== null && cachedRuntimeKey.length > 0) {
    return cachedRuntimeKey;
  }
  if (inflightKeyPromise) return inflightKeyPromise;

  inflightKeyPromise = fetch('/api/maps/config', { cache: 'no-store' })
    .then(async (res) => {
      if (!res.ok) return '';
      const data = await res.json().catch(() => ({}));
      const k = typeof data?.apiKey === 'string' ? data.apiKey.trim() : '';
      cachedRuntimeKey = k;
      return k;
    })
    .catch(() => '')
    .finally(() => {
      inflightKeyPromise = null;
    });

  return inflightKeyPromise;
}

/**
 * Resolves the Google Maps JavaScript API key cleanly from build-time Vite env
 * (`import.meta.env.VITE_GOOGLE_MAPS_API_KEY` loaded from `.env`) and falls back
 * to `/api/maps/config` if `.env` was populated at server startup without rebuild.
 */
export function useGoogleMapsApiKey(): { apiKey: string; isResolving: boolean } {
  const [apiKey, setApiKey] = useState<string>(() => getInitialGoogleMapsApiKey());
  const [isResolving, setIsResolving] = useState<boolean>(() => !getInitialGoogleMapsApiKey());

  useEffect(() => {
    if (apiKey) {
      setIsResolving(false);
      return;
    }
    let mounted = true;
    fetchRuntimeGoogleMapsApiKey().then((resolved) => {
      if (!mounted) return;
      if (resolved) {
        setApiKey(resolved);
      }
      setIsResolving(false);
    });
    return () => {
      mounted = false;
    };
  }, [apiKey]);

  return { apiKey, isResolving };
}

export type GoogleMapsErrorKind = 'quota' | 'auth' | 'network';

export function classifyGoogleMapsError(err: unknown): GoogleMapsErrorKind {
  const msg =
    err instanceof Error
      ? err.message
      : typeof err === 'string'
      ? err
      : err && typeof err === 'object' && 'message' in err
      ? String((err as any).message)
      : String(err || '');

  const upper = msg.toUpperCase();
  if (
    upper.includes('OVERQUOTA') ||
    upper.includes('QUOTAEXCEEDED') ||
    upper.includes('RESOURCE_EXHAUSTED') ||
    upper.includes('OVER_QUERY_LIMIT') ||
    upper.includes('429')
  ) {
    return 'quota';
  }
  if (
    upper.includes('INVALIDKEY') ||
    upper.includes('APINOTACTIVATED') ||
    upper.includes('REFERERNOTALLOWED') ||
    upper.includes('BILLINGNOTENABLED') ||
    upper.includes('MISSINGKEY') ||
    upper.includes('AUTH_FAILURE') ||
    upper.includes('GM_AUTHFAILURE') ||
    upper.includes('REQUEST_DENIED')
  ) {
    return 'auth';
  }
  return 'network';
}

export function dispatchGoogleMapsError(err: unknown): GoogleMapsErrorKind {
  const kind = classifyGoogleMapsError(err);
  if (typeof window !== 'undefined') {
    if (kind === 'quota') {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    } else if (kind === 'auth') {
      window.dispatchEvent(new CustomEvent('gmp-invalid-key'));
    }
  }
  return kind;
}
