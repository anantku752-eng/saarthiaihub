// Real-Time Worker Route Tracking Socket & Road-Route Resolution Service
// Connects to /api/tracking-ws with automatic reconnection & state reconciliation,
// and resolves real road waypoints via Google Maps Routes API, OSRM, or Manhattan street grid fallback.
import { resolveWsUrl } from '../lib/apiBase';

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface WorkerRouteTelemetry {
  bookingId: string;
  workerId: string;
  workerName: string;
  position: LatLngPoint;
  headingDeg: number;
  speedKmH: number;
  progressPercent: number;
  remainingMeters: number;
  totalDistanceMeters: number;
  etaMinutes: number;
  status: 'en_route' | 'arriving' | 'arrived' | 'paused';
  routeIndex: number;
  route: LatLngPoint[];
  transport: 'websocket' | 'subscription';
  timestamp: number;
}

export function haversineMeters(a: LatLngPoint, b: LatLngPoint): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function computeBearingDeg(a: LatLngPoint, b: LatLngPoint): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const toDeg = (r: number) => (r * 180) / Math.PI;
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const dLng = toRad(b.lng - a.lng);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return (Math.round(toDeg(Math.atan2(y, x))) + 360) % 360;
}

/**
 * Subdivides route segments longer than `maxStepMeters` so workers follow turns smoothly
 * along road corridors without jumping between sparse vertices.
 */
export function densifyRoutePath(route: LatLngPoint[], maxStepMeters = 38): LatLngPoint[] {
  if (!Array.isArray(route) || route.length < 2) return route || [];
  const out: LatLngPoint[] = [route[0]];
  for (let i = 1; i < route.length; i++) {
    const prev = route[i - 1];
    const curr = route[i];
    const segDist = haversineMeters(prev, curr);
    if (segDist > maxStepMeters) {
      const steps = Math.min(24, Math.ceil(segDist / maxStepMeters));
      for (let s = 1; s < steps; s++) {
        const t = s / steps;
        out.push({
          lat: Number((prev.lat + (curr.lat - prev.lat) * t).toFixed(6)),
          lng: Number((prev.lng + (curr.lng - prev.lng) * t).toFixed(6))
        });
      }
    }
    out.push(curr);
  }
  return out;
}

/**
 * Generates a realistic multi-turn urban block street corridor (never a straight diagonal line)
 * when external Google Routes / OSRM road geometry is temporarily unavailable.
 */
export function buildStreetGridRoute(origin: LatLngPoint, destination: LatLngPoint): LatLngPoint[] {
  const dLat = destination.lat - origin.lat;
  const dLng = destination.lng - origin.lng;
  const raw: LatLngPoint[] = [
    origin,
    { lat: origin.lat + dLat * 0.24, lng: origin.lng + dLng * 0.03 },
    { lat: origin.lat + dLat * 0.26, lng: origin.lng + dLng * 0.36 },
    { lat: origin.lat + dLat * 0.54, lng: origin.lng + dLng * 0.39 },
    { lat: origin.lat + dLat * 0.56, lng: origin.lng + dLng * 0.76 },
    { lat: origin.lat + dLat * 0.84, lng: origin.lng + dLng * 0.79 },
    { lat: origin.lat + dLat * 0.88, lng: destination.lng },
    destination
  ];
  return densifyRoutePath(raw, 45);
}

const seededOriginCache: Record<string, LatLngPoint> = {};
const recentPickupHistory: Array<{ lat: number; lng: number; sectorIdx: number }> = [];

/**
 * Generates a genuinely diversified initial pickup spot 1.15 km – 3.05 km from `destination`
 * across 12 compass sectors, guaranteeing consecutive bookings/workers do not spawn from
 * the same location while staying consistent for the same explicit `seedKey`.
 */
export function generateVariedWorkerOrigin(
  destination: LatLngPoint,
  seedKey?: string,
  options?: { minRadiusKm?: number; maxRadiusKm?: number; forceFresh?: boolean }
): LatLngPoint {
  const normalizedKey = seedKey
    ? `${seedKey}:${destination.lat.toFixed(3)},${destination.lng.toFixed(3)}`
    : '';

  if (normalizedKey && !options?.forceFresh && seededOriginCache[normalizedKey]) {
    const cached = seededOriginCache[normalizedKey];
    if (haversineMeters(cached, destination) <= 25000) {
      return cached;
    }
  }

  // 12 well-separated compass bearings around the customer
  const sectors = [12, 42, 74, 106, 138, 168, 198, 228, 258, 288, 318, 346];
  const sourceStr = seedKey
    ? `${seedKey}-${destination.lat.toFixed(4)}-${destination.lng.toFixed(4)}`
    : `${Date.now()}-${Math.random()}`;

  // FNV-1a 32-bit hash for strong avalanche across sequential IDs (w1, w2, BK-1, BK-2...)
  let hash = 0x811c9dc5;
  for (let i = 0; i < sourceStr.length; i++) {
    hash ^= sourceStr.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }

  let sectorIdx = hash % sectors.length;
  const recentSectors = new Set(recentPickupHistory.slice(-4).map((r) => r.sectorIdx));
  for (let attempt = 0; attempt < sectors.length; attempt++) {
    const candidateIdx = (sectorIdx + attempt * 5) % sectors.length;
    if (!recentSectors.has(candidateIdx)) {
      sectorIdx = candidateIdx;
      break;
    }
  }

  const minR = options?.minRadiusKm ?? 1.15;
  const maxR = options?.maxRadiusKm ?? 3.05;
  const span = Math.max(0.3, maxR - minR);

  const cosLat = Math.max(0.25, Math.cos((destination.lat * Math.PI) / 180));
  let point: LatLngPoint = destination;

  for (let tryCount = 0; tryCount < 5; tryCount++) {
    const subHash = (hash + tryCount * 2654435761) >>> 0;
    const activeSector = (sectorIdx + tryCount * 3) % sectors.length;
    const angleJitter = ((subHash % 23) - 11); // ±11° inside sector
    const bearingRad = ((sectors[activeSector] + angleJitter) * Math.PI) / 180;
    const radiusKm = minR + (((subHash >>> 8) % 1000) / 1000) * span;

    const dLat = (radiusKm * Math.cos(bearingRad)) / 111.32;
    const dLng = (radiusKm * Math.sin(bearingRad)) / (111.32 * cosLat);
    point = {
      lat: Number((destination.lat + dLat).toFixed(6)),
      lng: Number((destination.lng + dLng).toFixed(6))
    };

    const tooCloseToRecent = recentPickupHistory
      .slice(-5)
      .some((prev) => haversineMeters(prev, point) < 380);
    if (!tooCloseToRecent) {
      sectorIdx = activeSector;
      break;
    }
  }

  recentPickupHistory.push({ lat: point.lat, lng: point.lng, sectorIdx });
  if (recentPickupHistory.length > 8) {
    recentPickupHistory.shift();
  }
  if (normalizedKey) {
    seededOriginCache[normalizedKey] = point;
  }
  return point;
}

import { offlineMapCache } from './offlineMapCache';

// Short-lived in-memory route cache for current browser session
const routeCache: Record<
  string,
  {
    route: LatLngPoint[];
    distanceMeters: number;
    durationSeconds: number;
    streetNames?: string[];
    source: 'google_routes' | 'osrm' | 'street_grid';
  }
> = {};

export function makeRouteKey(a: LatLngPoint, b: LatLngPoint): string {
  return `${a.lat.toFixed(4)},${a.lng.toFixed(4)}->${b.lat.toFixed(4)},${b.lng.toFixed(4)}`;
}

export function extractGoogleRoutePath(primaryRoute: any): LatLngPoint[] {
  if (!primaryRoute) return [];
  const toPoint = (pt: any): LatLngPoint | null => {
    if (!pt) return null;
    const lat = typeof pt.lat === 'function' ? pt.lat() : Number(pt.lat ?? pt.latitude);
    const lng = typeof pt.lng === 'function' ? pt.lng() : Number(pt.lng ?? pt.longitude);
    if (Number.isFinite(lat) && Number.isFinite(lng)) return { lat, lng };
    return null;
  };

  if (Array.isArray(primaryRoute.path) && primaryRoute.path.length >= 2) {
    const pts = primaryRoute.path.map(toPoint).filter(Boolean) as LatLngPoint[];
    if (pts.length >= 2) return pts;
  }

  if (Array.isArray(primaryRoute.legs) && primaryRoute.legs.length > 0) {
    const legPts: LatLngPoint[] = [];
    for (const leg of primaryRoute.legs) {
      if (Array.isArray(leg.path)) {
        leg.path.forEach((pt: any) => {
          const p = toPoint(pt);
          if (p) legPts.push(p);
        });
      } else if (Array.isArray(leg.steps)) {
        leg.steps.forEach((st: any) => {
          if (Array.isArray(st.path)) {
            st.path.forEach((pt: any) => {
              const p = toPoint(pt);
              if (p) legPts.push(p);
            });
          }
        });
      }
    }
    if (legPts.length >= 2) return legPts;
  }

  if (typeof primaryRoute.createPolylines === 'function') {
    try {
      const polylines = primaryRoute.createPolylines();
      const linePts: LatLngPoint[] = [];
      for (const poly of polylines || []) {
        const arr = poly?.getPath?.()?.getArray?.() || [];
        arr.forEach((pt: any) => {
          const p = toPoint(pt);
          if (p) linePts.push(p);
        });
        poly?.setMap?.(null);
      }
      if (linePts.length >= 2) return linePts;
    } catch {
      // Ignore polyline extraction failure
    }
  }

  return [];
}

/**
 * Resolves real driving road waypoints between origin and destination:
 * 1) Session memory cache (for already-resolved Google/OSRM road geometry)
 * 2) Google Maps Routes API (`routesLib.Route.computeRoutes`) when SDK is loaded
 * 3) Server-side `/api/maps/route` proxy (Google Routes/Directions REST -> OSRM driving road geometry, zero CORS)
 * 4) Direct OSRM Driving Road Geometry API + IndexedDB offline cache
 * 5) Dense multi-turn urban block street-grid corridor (never a straight line)
 */
export async function resolveRoadRoute(
  origin: LatLngPoint,
  destination: LatLngPoint,
  googleRoutesLib?: any
): Promise<{
  route: LatLngPoint[];
  distanceMeters: number;
  durationSeconds: number;
  streetNames?: string[];
  source: 'google_routes' | 'osrm' | 'street_grid' | 'indexeddb_cache';
}> {
  const key = makeRouteKey(origin, destination);
  const mem = routeCache[key];
  if (mem && mem.source !== 'street_grid' && mem.route.length >= 4) {
    return mem;
  }

  // 1. Try Google Maps Routes API SDK first if loaded
  if (googleRoutesLib?.Route?.computeRoutes) {
    try {
      const res = await googleRoutesLib.Route.computeRoutes({
        origin,
        destination,
        travelMode: googleRoutesLib.TravelMode?.DRIVING || 'DRIVING',
        fields: ['durationMillis', 'distanceMeters', 'path', 'legs']
      });
      const primary = res?.routes?.[0];
      const rawPts = extractGoogleRoutePath(primary);
      if (rawPts.length >= 2) {
        const pts = densifyRoutePath(rawPts, 45);
        const distanceMeters = Number(primary?.distanceMeters) || computePathDistance(pts);
        const durationSeconds = Math.max(60, Math.round((Number(primary?.durationMillis) || 120000) / 1000));
        const resolved = { route: pts, distanceMeters, durationSeconds, source: 'google_routes' as const };
        routeCache[key] = resolved;
        return resolved;
      }
    } catch (err: any) {
      const msg = String(err?.message || err || '');
      if (
        typeof window !== 'undefined' &&
        (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('OVER_QUERY_LIMIT') || msg.includes('429') || msg.includes('Quota'))
      ) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }
      // Fall through to server proxy / OSRM
    }
  }

  // If offline, check IndexedDB non-Google cached routes immediately
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    const idbCached = await offlineMapCache.getCachedRoute(key);
    if (idbCached && Array.isArray(idbCached.route) && idbCached.route.length >= 2) {
      return {
        route: densifyRoutePath(idbCached.route, 45),
        distanceMeters: idbCached.distanceMeters,
        durationSeconds: idbCached.durationSeconds,
        source: 'indexeddb_cache'
      };
    }
  }

  // 2. Try Saarthi Backend Road Route Proxy (/api/maps/route -> Google Routes/Directions -> OSRM)
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4200);
    const resp = await fetch('/api/maps/route', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ origin, destination }),
      signal: controller.signal
    });
    clearTimeout(timer);
    if (resp.status === 429 && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    }
    if (resp.ok) {
      const data = await resp.json();
      if (data?.quotaExceeded && typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }
      if (Array.isArray(data?.route) && data.route.length >= 3) {
        const pts = densifyRoutePath(data.route, 45);
        const distanceMeters = Number(data.distanceMeters) || computePathDistance(pts);
        const durationSeconds = Math.max(60, Number(data.durationSeconds) || 180);
        const src: 'google_routes' | 'osrm' = data.source === 'google_routes' ? 'google_routes' : 'osrm';
        const resolved = {
          route: pts,
          distanceMeters,
          durationSeconds,
          streetNames: Array.isArray(data.streetNames) ? data.streetNames : undefined,
          source: src
        };
        routeCache[key] = resolved;
        if (src === 'osrm') {
          offlineMapCache.cacheRoute({ key, route: pts, distanceMeters, durationSeconds, source: 'osrm' }).catch(() => {});
        }
        return resolved;
      }
    }
  } catch {
    // Fall through to direct OSRM
  }

  // 3. Direct OSRM road routing fallback
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3200);
    const url = `https://router.project-osrm.org/route/v1/driving/${origin.lng},${origin.lat};${destination.lng},${destination.lat}?overview=full&geometries=geojson&steps=true`;
    const resp = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (resp.ok) {
      const data = await resp.json();
      const coords = data?.routes?.[0]?.geometry?.coordinates;
      if (Array.isArray(coords) && coords.length >= 2) {
        const rawPts: LatLngPoint[] = coords.map((c: [number, number]) => ({ lat: c[1], lng: c[0] }));
        const pts = densifyRoutePath(rawPts, 45);
        const distanceMeters = Number(data.routes[0].distance) || computePathDistance(pts);
        const durationSeconds = Math.max(60, Math.round(Number(data.routes[0].duration) || 180));
        const stepNames: string[] = [];
        for (const leg of data.routes[0].legs || []) {
          for (const st of leg.steps || []) {
            if (typeof st.name === 'string' && st.name.trim() && !stepNames.includes(st.name.trim())) {
              stepNames.push(st.name.trim());
            }
          }
        }
        const resolved = {
          route: pts,
          distanceMeters,
          durationSeconds,
          streetNames: stepNames.length > 0 ? stepNames : undefined,
          source: 'osrm' as const
        };
        routeCache[key] = resolved;
        offlineMapCache.cacheRoute({ key, route: pts, distanceMeters, durationSeconds, source: 'osrm' }).catch(() => {});
        return resolved;
      }
    }
  } catch {
    // Fall through to cached IDB route or multi-turn street grid
  }

  const idbCached = await offlineMapCache.getCachedRoute(key);
  if (idbCached && Array.isArray(idbCached.route) && idbCached.route.length >= 4 && idbCached.source !== 'street_grid') {
    return {
      route: densifyRoutePath(idbCached.route, 45),
      distanceMeters: idbCached.distanceMeters,
      durationSeconds: idbCached.durationSeconds,
      source: 'indexeddb_cache'
    };
  }

  // 4. Multi-turn urban street corridor fallback (not cached permanently so online road lookup retries next time)
  const grid = buildStreetGridRoute(origin, destination);
  const distanceMeters = computePathDistance(grid);
  const durationSeconds = Math.max(60, Math.round((distanceMeters / 1000 / 22) * 3600));
  return { route: grid, distanceMeters, durationSeconds, source: 'street_grid' };
}

export function computePathDistance(route: LatLngPoint[]): number {
  let total = 0;
  for (let i = 1; i < route.length; i++) {
    total += haversineMeters(route[i - 1], route[i]);
  }
  return Math.max(1, Math.round(total));
}

/**
 * Splits route polyline at the worker's current segment index so UI can highlight
 * covered trail (behind worker) and remaining route ahead (to customer pin).
 */
export function splitRouteAroundWorker(
  route: LatLngPoint[],
  workerPos: LatLngPoint,
  routeIndex: number
): { coveredPath: LatLngPoint[]; remainingPath: LatLngPoint[] } {
  if (!route || route.length < 2) {
    return { coveredPath: [], remainingPath: route || [] };
  }
  const safeIdx = Math.max(0, Math.min(routeIndex, route.length - 2));
  const coveredPath = [...route.slice(0, safeIdx + 1), workerPos];
  const remainingPath = [workerPos, ...route.slice(safeIdx + 1)];
  return { coveredPath, remainingPath };
}

type TelemetryListener = (telemetry: WorkerRouteTelemetry) => void;
type ConnectionListener = (connected: boolean) => void;

interface ActiveSubscriptionMeta {
  bookingId: string;
  workerId: string;
  workerName: string;
  origin: LatLngPoint;
  destination: LatLngPoint;
  route: LatLngPoint[];
  speedKmH?: number;
  listeners: Set<TelemetryListener>;
  lastTelemetry?: WorkerRouteTelemetry;
  fallbackTimer?: ReturnType<typeof setInterval>;
  fallbackProgressMeters: number;
  fallbackPaused: boolean;
}

class TrackingSocketService {
  private ws: WebSocket | null = null;
  private isConnected = false;
  private reconnectAttempts = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private subscriptions: Record<string, ActiveSubscriptionMeta> = {};
  private connectionListeners: Set<ConnectionListener> = new Set();
  private outboxQueue: string[] = [];

  private getWsUrl(): string {
    return resolveWsUrl('/api/tracking-ws');
  }

  public ensureConnected() {
    if (typeof window === 'undefined') return;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    try {
      const ws = new WebSocket(this.getWsUrl());
      this.ws = ws;

      ws.onopen = () => {
        this.isConnected = true;
        this.reconnectAttempts = 0;
        this.notifyConnectionListeners(true);

        // Flush queued messages
        while (this.outboxQueue.length > 0 && ws.readyState === WebSocket.OPEN) {
          const msg = this.outboxQueue.shift();
          if (msg) ws.send(msg);
        }

        // Re-subscribe all active booking rooms after reconnect
        Object.values(this.subscriptions).forEach((sub) => {
          this.stopLocalFallbackTicker(sub);
          this.sendRaw({
            type: 'tracking:subscribe',
            bookingId: sub.bookingId,
            workerId: sub.workerId,
            workerName: sub.workerName,
            origin: sub.origin,
            destination: sub.destination,
            route: sub.route,
            speedKmH: sub.speedKmH || 26
          });
        });
      };

      ws.onmessage = (evt) => {
        try {
          const data = JSON.parse(evt.data);
          if (data.type === 'tracking:state' || data.type === 'worker:moved') {
            const sub = this.subscriptions[data.bookingId];
            if (!sub) return;
            if (Array.isArray(data.route) && data.route.length >= 2) {
              sub.route = data.route;
            }
            const telemetry: WorkerRouteTelemetry = {
              bookingId: data.bookingId,
              workerId: data.workerId || sub.workerId,
              workerName: data.workerName || sub.workerName,
              position: data.position,
              headingDeg: Number(data.headingDeg) || 0,
              speedKmH: Number(data.speedKmH) || 0,
              progressPercent: Number(data.progressPercent) || 0,
              remainingMeters: Number(data.remainingMeters) || 0,
              totalDistanceMeters: Number(data.totalDistanceMeters) || computePathDistance(sub.route),
              etaMinutes: Number(data.etaMinutes) || 1,
              status: data.status || 'en_route',
              routeIndex: Number(data.routeIndex) || 0,
              route: Array.isArray(data.route) && data.route.length >= 2 ? data.route : sub.route,
              transport: 'websocket',
              timestamp: data.timestamp || Date.now()
            };
            sub.lastTelemetry = telemetry;
            sub.listeners.forEach((cb) => cb(telemetry));
          }
        } catch {
          // Ignore malformed frame
        }
      };

      ws.onclose = () => {
        this.isConnected = false;
        this.ws = null;
        this.notifyConnectionListeners(false);

        // Start resilient local subscription ticker for active rooms while reconnecting
        Object.values(this.subscriptions).forEach((sub) => {
          if (sub.listeners.size > 0) this.startLocalFallbackTicker(sub);
        });

        this.scheduleReconnect();
      };

      ws.onerror = () => {
        // Handled cleanly by onclose
      };
    } catch {
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect() {
    if (this.reconnectTimer || Object.keys(this.subscriptions).length === 0) return;
    const delay = Math.min(8000, 1000 * Math.pow(1.6, this.reconnectAttempts));
    this.reconnectAttempts += 1;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (Object.keys(this.subscriptions).length > 0) {
        this.ensureConnected();
      }
    }, delay);
  }

  private sendRaw(payload: Record<string, any>) {
    const serialized = JSON.stringify(payload);
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(serialized);
    } else {
      this.outboxQueue.push(serialized);
      if (this.outboxQueue.length > 30) this.outboxQueue.shift();
      this.ensureConnected();
    }
  }

  private notifyConnectionListeners(connected: boolean) {
    this.connectionListeners.forEach((cb) => cb(connected));
  }

  public onConnectionChange(listener: ConnectionListener): () => void {
    this.connectionListeners.add(listener);
    listener(this.isConnected);
    return () => {
      this.connectionListeners.delete(listener);
    };
  }

  private startLocalFallbackTicker(sub: ActiveSubscriptionMeta) {
    if (sub.fallbackTimer || this.isConnected) return;
    const emitAtProgress = () => {
      const route = sub.route.length >= 2 ? sub.route : buildStreetGridRoute(sub.origin, sub.destination);
      const cum: number[] = [0];
      let total = 0;
      for (let i = 1; i < route.length; i++) {
        total += haversineMeters(route[i - 1], route[i]);
        cum.push(total);
      }
      total = Math.max(1, total);
      const target = Math.max(0, Math.min(sub.fallbackProgressMeters, total));
      let idx = 0;
      for (let i = 0; i < cum.length - 1; i++) {
        if (target >= cum[i] && target <= cum[i + 1]) {
          idx = i;
          break;
        }
        if (i === cum.length - 2) idx = i;
      }
      const a = route[idx];
      const b = route[idx + 1] || a;
      const segLen = Math.max(0.001, cum[idx + 1] - cum[idx]);
      const ratio = Math.max(0, Math.min(1, (target - cum[idx]) / segLen));
      const pos: LatLngPoint = {
        lat: a.lat + (b.lat - a.lat) * ratio,
        lng: a.lng + (b.lng - a.lng) * ratio
      };
      const rem = Math.max(0, Math.round(total - target));
      const telemetry: WorkerRouteTelemetry = {
        bookingId: sub.bookingId,
        workerId: sub.workerId,
        workerName: sub.workerName,
        position: pos,
        headingDeg: computeBearingDeg(a, b),
        speedKmH: sub.fallbackPaused ? 0 : 25,
        progressPercent: Math.min(100, Math.round((target / total) * 100)),
        remainingMeters: rem,
        totalDistanceMeters: Math.round(total),
        etaMinutes: rem <= 40 ? 0 : Math.max(1, Math.round(((rem / 1000) / 24) * 60)),
        status: sub.fallbackPaused ? 'paused' : rem <= 15 ? 'arrived' : rem <= 180 ? 'arriving' : 'en_route',
        routeIndex: idx,
        route,
        transport: 'subscription',
        timestamp: Date.now()
      };
      sub.lastTelemetry = telemetry;
      sub.listeners.forEach((cb) => cb(telemetry));
      return total;
    };

    sub.fallbackTimer = setInterval(() => {
      if (this.isConnected) {
        this.stopLocalFallbackTicker(sub);
        return;
      }
      if (sub.fallbackPaused) return;
      const total = emitAtProgress();
      const step = Math.max(18, Math.min(48, total * 0.032));
      sub.fallbackProgressMeters += step;
      if (sub.fallbackProgressMeters >= total) {
        sub.fallbackProgressMeters = 0;
      }
    }, 950);
  }

  private stopLocalFallbackTicker(sub: ActiveSubscriptionMeta) {
    if (sub.fallbackTimer) {
      clearInterval(sub.fallbackTimer);
      sub.fallbackTimer = undefined;
    }
  }

  /**
   * Subscribes to real-time route-following worker updates for a CustomerMapBooking or active booking.
   */
  public subscribe(
    params: {
      bookingId: string;
      workerId: string;
      workerName: string;
      origin: LatLngPoint;
      destination: LatLngPoint;
      route?: LatLngPoint[];
      speedKmH?: number;
    },
    listener: TelemetryListener
  ): () => void {
    const { bookingId, workerId, workerName, origin, destination, route, speedKmH } = params;
    const initialRoute = route && route.length >= 2 ? route : buildStreetGridRoute(origin, destination);

    let sub = this.subscriptions[bookingId];
    if (!sub) {
      sub = {
        bookingId,
        workerId,
        workerName,
        origin,
        destination,
        route: initialRoute,
        speedKmH,
        listeners: new Set(),
        fallbackProgressMeters: 0,
        fallbackPaused: false
      };
      this.subscriptions[bookingId] = sub;
    } else {
      sub.workerId = workerId;
      sub.workerName = workerName;
      sub.origin = origin;
      sub.destination = destination;
      if (route && route.length >= 2) sub.route = route;
    }

    sub.listeners.add(listener);
    if (sub.lastTelemetry) {
      listener(sub.lastTelemetry);
    }

    this.ensureConnected();
    this.sendRaw({
      type: 'tracking:subscribe',
      bookingId,
      workerId,
      workerName,
      origin,
      destination,
      route: sub.route,
      speedKmH: speedKmH || 26
    });

    if (!this.isConnected) {
      this.startLocalFallbackTicker(sub);
    }

    return () => {
      const current = this.subscriptions[bookingId];
      if (!current) return;
      current.listeners.delete(listener);
      if (current.listeners.size === 0) {
        this.stopLocalFallbackTicker(current);
        delete this.subscriptions[bookingId];
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
          this.ws.send(JSON.stringify({ type: 'tracking:unsubscribe', bookingId }));
        }
      }
    };
  }

  /**
   * Updates the road route polyline on the live socket session so the worker follows actual streets.
   */
  public updateRoute(bookingId: string, route: LatLngPoint[], resetProgress = false) {
    const sub = this.subscriptions[bookingId];
    if (sub && route.length >= 2) {
      sub.route = route;
      if (resetProgress) sub.fallbackProgressMeters = 0;
    }
    this.sendRaw({
      type: 'tracking:set_route',
      bookingId,
      route,
      resetProgress
    });
  }

  public control(bookingId: string, action: 'play' | 'pause' | 'reset') {
    const sub = this.subscriptions[bookingId];
    if (sub) {
      if (action === 'pause') sub.fallbackPaused = true;
      if (action === 'play') sub.fallbackPaused = false;
      if (action === 'reset') {
        sub.fallbackPaused = false;
        sub.fallbackProgressMeters = 0;
      }
    }
    this.sendRaw({
      type: 'tracking:control',
      bookingId,
      action
    });
  }

  public pushWorkerGps(bookingId: string, lat: number, lng: number, speedKmH = 24) {
    this.sendRaw({
      type: 'tracking:worker_gps',
      bookingId,
      lat,
      lng,
      speedKmH,
      enableManualGps: true
    });
  }
}

export const trackingSocket = new TrackingSocketService();
