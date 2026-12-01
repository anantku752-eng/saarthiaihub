import { Capacitor } from '@capacitor/core';

const DEFAULT_PRODUCTION_BACKEND_URL =
  'https://ais-pre-ikl2ouf6ytltzyxynwjtkd-41800157921.asia-southeast1.run.app';

let fetchBridgeInstalled = false;

function normalizeBaseUrl(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  return raw.trim().replace(/\/+$/, '');
}

export function isNativeAndroidApp(): boolean {
  try {
    if (Capacitor.isNativePlatform()) return true;
  } catch {}
  if (typeof window !== 'undefined') {
    const proto = window.location.protocol;
    if (proto === 'capacitor:' || proto === 'file:') return true;
  }
  return false;
}

export function getApiBaseUrl(): string {
  const envBase = normalizeBaseUrl(
    (import.meta as any)?.env?.VITE_API_BASE_URL as string | undefined
  );
  if (envBase) return envBase;

  if (typeof window !== 'undefined') {
    try {
      const storedBase = normalizeBaseUrl(window.localStorage.getItem('saarthi_api_base_url'));
      if (storedBase && /^https?:\/\//i.test(storedBase)) {
        return storedBase;
      }
    } catch {}
  }

  if (isNativeAndroidApp()) {
    return DEFAULT_PRODUCTION_BACKEND_URL;
  }

  return '';
}

export function resolveApiUrl(inputUrl: string): string {
  if (!inputUrl || typeof inputUrl !== 'string') return inputUrl;
  if (!inputUrl.startsWith('/api/') && inputUrl !== '/api') {
    return inputUrl;
  }
  const base = getApiBaseUrl();
  if (!base) return inputUrl;
  return `${base}${inputUrl}`;
}

export function resolveWsUrl(wsPath: string): string {
  const cleanPath = wsPath.startsWith('/') ? wsPath : `/${wsPath}`;
  const base = getApiBaseUrl();
  if (base) {
    try {
      const parsed = new URL(base);
      const wsProto = parsed.protocol === 'https:' ? 'wss:' : 'ws:';
      return `${wsProto}//${parsed.host}${cleanPath}`;
    } catch {}
  }
  if (typeof window === 'undefined') {
    return `ws://localhost:3000${cleanPath}`;
  }
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}${cleanPath}`;
}

export function installGlobalApiFetchBridge(): void {
  if (fetchBridgeInstalled || typeof window === 'undefined' || typeof window.fetch !== 'function') {
    return;
  }
  fetchBridgeInstalled = true;

  if (!getApiBaseUrl() && !isNativeAndroidApp()) {
    return;
  }

  const originalFetch = window.fetch.bind(window);
  const bridgedFetch = (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    try {
      if (typeof input === 'string') {
        if (input.startsWith('/api/') || input === '/api') {
          return originalFetch(resolveApiUrl(input), init);
        }
      } else if (input instanceof URL) {
        if (input.pathname.startsWith('/api/')) {
          const base = getApiBaseUrl();
          if (base) {
            return originalFetch(`${base}${input.pathname}${input.search}`, init);
          }
        }
      } else if (typeof Request !== 'undefined' && input instanceof Request) {
        const originPrefix = `${window.location.origin}/api/`;
        if (input.url.startsWith(originPrefix)) {
          const base = getApiBaseUrl();
          if (base) {
            const relPath = input.url.slice(window.location.origin.length);
            const rewrittenRequest = new Request(`${base}${relPath}`, input);
            return originalFetch(rewrittenRequest, init);
          }
        }
      }
    } catch {
      // Fall through to originalFetch
    }
    return originalFetch(input, init);
  };

  try {
    const ownDesc = Object.getOwnPropertyDescriptor(window, 'fetch');
    if (ownDesc && !ownDesc.configurable && !ownDesc.writable && !ownDesc.set) {
      return;
    }
    Object.defineProperty(window, 'fetch', {
      value: bridgedFetch,
      configurable: true,
      writable: true,
      enumerable: ownDesc ? ownDesc.enumerable : true
    });
  } catch {
    // Environment enforces a read-only/getter-only window.fetch; leave native fetch intact
  }
}
