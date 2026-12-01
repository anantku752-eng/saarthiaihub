/**
 * Saarthi Offline Map Cache Service (IndexedDB)
 * Caches:
 * 1) Neighborhood vector segments, road nodes & emergency landmarks (`map_segments`)
 * 2) Resolved road routes & distance/ETA telemetry (`cached_routes`)
 * 3) ToS-compliant OpenStreetMap / CartoDB fallback map tiles (`map_tiles`)
 *    (Strictly for non-Google fallback rendering; Google Maps tiles are never scraped or stored per Maps ToS.)
 */

export interface CachedMapSegment {
  id: string;
  cityName: string;
  areaName: string;
  center: { lat: number; lng: number };
  boundingBox: {
    north: number;
    south: number;
    east: number;
    west: number;
  };
  cachedAt: string;
  landmarks: Array<{
    name: string;
    type: 'depot' | 'hospital' | 'hardware' | 'society' | 'junction';
    lat: number;
    lng: number;
    address: string;
  }>;
  streets: Array<{
    name: string;
    type: 'main' | 'arterial' | 'lane';
    coordinates: Array<[number, number]>;
  }>;
  workerPingsCount: number;
}

export interface CachedRouteRecord {
  key: string;
  route: Array<{ lat: number; lng: number }>;
  distanceMeters: number;
  durationSeconds: number;
  source: string;
  cachedAt: number;
}

export interface CachedTileRecord {
  key: string;
  url: string;
  blob: Blob;
  cachedAt: number;
}

const DB_NAME = 'saarthi_offline_map_db';
const DB_VERSION = 2;
const STORE_SEGMENTS = 'map_segments';
const STORE_TILES = 'map_tiles';
const STORE_ROUTES = 'cached_routes';

const MAX_CACHED_TILES = 350;
const MAX_CACHED_ROUTES = 80;

function latLngToTile(lat: number, lng: number, zoom: number): { x: number; y: number } {
  const n = Math.pow(2, zoom);
  const x = Math.floor(((lng + 180) / 360) * n);
  const latRad = (lat * Math.PI) / 180;
  const y = Math.floor(((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n);
  return { x, y };
}

class OfflineMapCacheService {
  private db: IDBDatabase | null = null;
  private isSupported = typeof window !== 'undefined' && 'indexedDB' in window;

  private async getDB(): Promise<IDBDatabase> {
    if (this.db) return this.db;
    if (!this.isSupported) throw new Error('IndexedDB not supported in this browser environment');

    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event: any) => {
        const db = event.target.result as IDBDatabase;
        if (!db.objectStoreNames.contains(STORE_SEGMENTS)) {
          const segmentStore = db.createObjectStore(STORE_SEGMENTS, { keyPath: 'id' });
          segmentStore.createIndex('cityName', 'cityName', { unique: false });
        }
        if (!db.objectStoreNames.contains(STORE_TILES)) {
          const tileStore = db.createObjectStore(STORE_TILES, { keyPath: 'key' });
          tileStore.createIndex('cachedAt', 'cachedAt', { unique: false });
        }
        if (!db.objectStoreNames.contains(STORE_ROUTES)) {
          const routeStore = db.createObjectStore(STORE_ROUTES, { keyPath: 'key' });
          routeStore.createIndex('cachedAt', 'cachedAt', { unique: false });
        }
      };

      request.onsuccess = (event: any) => {
        this.db = event.target.result;
        resolve(this.db!);
      };

      request.onerror = (event: any) => {
        reject(event.target.error);
      };
    });
  }

  async cacheSegment(segment: CachedMapSegment): Promise<void> {
    try {
      const db = await this.getDB();
      return new Promise((resolve, reject) => {
        const tx = db.transaction([STORE_SEGMENTS], 'readwrite');
        const store = tx.objectStore(STORE_SEGMENTS);
        const req = store.put(segment);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
    } catch (e) {
      console.warn('[OfflineMapCache] Failed to cache segment to IndexedDB:', e);
    }
  }

  async getAllCachedSegments(): Promise<CachedMapSegment[]> {
    try {
      const db = await this.getDB();
      return new Promise((resolve, reject) => {
        const tx = db.transaction([STORE_SEGMENTS], 'readonly');
        const store = tx.objectStore(STORE_SEGMENTS);
        const req = store.getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => reject(req.error);
      });
    } catch (e) {
      console.warn('[OfflineMapCache] Failed to get segments from IndexedDB:', e);
      return [];
    }
  }

  async cacheRoute(record: Omit<CachedRouteRecord, 'cachedAt'>): Promise<void> {
    try {
      const db = await this.getDB();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction([STORE_ROUTES], 'readwrite');
        const store = tx.objectStore(STORE_ROUTES);
        const req = store.put({ ...record, cachedAt: Date.now() });
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
      // Bound cache size gently
      const count = await this.countStore(STORE_ROUTES);
      if (count > MAX_CACHED_ROUTES) {
        await this.trimOldest(STORE_ROUTES, count - MAX_CACHED_ROUTES);
      }
    } catch {
      // ignore non-fatal cache error
    }
  }

  async getCachedRoute(key: string): Promise<CachedRouteRecord | null> {
    try {
      const db = await this.getDB();
      return new Promise((resolve) => {
        const tx = db.transaction([STORE_ROUTES], 'readonly');
        const req = tx.objectStore(STORE_ROUTES).get(key);
        req.onsuccess = () => resolve((req.result as CachedRouteRecord) || null);
        req.onerror = () => resolve(null);
      });
    } catch {
      return null;
    }
  }

  async getAllCachedRoutes(): Promise<CachedRouteRecord[]> {
    try {
      const db = await this.getDB();
      return new Promise((resolve) => {
        const tx = db.transaction([STORE_ROUTES], 'readonly');
        const req = tx.objectStore(STORE_ROUTES).getAll();
        req.onsuccess = () => resolve((req.result as CachedRouteRecord[]) || []);
        req.onerror = () => resolve([]);
      });
    } catch {
      return [];
    }
  }

  async cacheTileBlob(key: string, url: string, blob: Blob): Promise<void> {
    try {
      const db = await this.getDB();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction([STORE_TILES], 'readwrite');
        const req = tx.objectStore(STORE_TILES).put({
          key,
          url,
          blob,
          cachedAt: Date.now()
        } satisfies CachedTileRecord);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
      const count = await this.countStore(STORE_TILES);
      if (count > MAX_CACHED_TILES) {
        await this.trimOldest(STORE_TILES, count - MAX_CACHED_TILES);
      }
    } catch {
      // ignore non-fatal cache error
    }
  }

  async getTileBlob(key: string): Promise<Blob | null> {
    try {
      const db = await this.getDB();
      return new Promise((resolve) => {
        const tx = db.transaction([STORE_TILES], 'readonly');
        const req = tx.objectStore(STORE_TILES).get(key);
        req.onsuccess = () => {
          const rec = req.result as CachedTileRecord | undefined;
          resolve(rec?.blob || null);
        };
        req.onerror = () => resolve(null);
      });
    } catch {
      return null;
    }
  }

  /**
   * Pre-caches a 3x3 ring of open CartoDB / OSM fallback tiles around coordinates for offline resilience.
   */
  async precacheViewportFallbackTiles(
    centerLat: number,
    centerLng: number,
    zoom = 14,
    theme: 'midnight' | 'clean_light' = 'midnight'
  ): Promise<number> {
    if (typeof window === 'undefined' || !this.isSupported) return 0;
    const clampedZ = Math.max(11, Math.min(16, Math.round(zoom)));
    const { x, y } = latLngToTile(centerLat, centerLng, clampedZ);
    const variant = theme === 'midnight' ? 'dark_all' : 'light_all';
    let saved = 0;

    const tasks: Promise<void>[] = [];
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const tx = x + dx;
        const ty = y + dy;
        const tileKey = `${variant}:${clampedZ}:${tx}:${ty}`;
        const url = `https://a.basemaps.cartocdn.com/${variant}/${clampedZ}/${tx}/${ty}.png`;
        tasks.push(
          this.getTileBlob(tileKey).then(async (existing) => {
            if (existing) {
              saved += 1;
              return;
            }
            const resp = await fetch(url);
            if (resp.ok) {
              const blob = await resp.blob();
              await this.cacheTileBlob(tileKey, url, blob);
              saved += 1;
            }
          }).catch(() => {})
        );
      }
    }

    await Promise.all(tasks);
    return saved;
  }

  async getCacheStats(): Promise<{ segments: number; routes: number; tiles: number }> {
    try {
      const [segments, routes, tiles] = await Promise.all([
        this.countStore(STORE_SEGMENTS),
        this.countStore(STORE_ROUTES),
        this.countStore(STORE_TILES)
      ]);
      return { segments, routes, tiles };
    } catch {
      return { segments: 0, routes: 0, tiles: 0 };
    }
  }

  private async countStore(storeName: string): Promise<number> {
    const db = await this.getDB();
    return new Promise((resolve) => {
      const tx = db.transaction([storeName], 'readonly');
      const req = tx.objectStore(storeName).count();
      req.onsuccess = () => resolve(req.result || 0);
      req.onerror = () => resolve(0);
    });
  }

  private async trimOldest(storeName: string, deleteCount: number): Promise<void> {
    if (deleteCount <= 0) return;
    const db = await this.getDB();
    return new Promise((resolve) => {
      const tx = db.transaction([storeName], 'readwrite');
      const store = tx.objectStore(storeName);
      const index = store.index('cachedAt');
      let removed = 0;
      const req = index.openCursor();
      req.onsuccess = (ev: any) => {
        const cursor = ev.target.result as IDBCursorWithValue | null;
        if (cursor && removed < deleteCount) {
          cursor.delete();
          removed += 1;
          cursor.continue();
        } else {
          resolve();
        }
      };
      req.onerror = () => resolve();
    });
  }

  async seedInitialOfflineSegments(): Promise<number> {
    const existing = await this.getAllCachedSegments();
    if (existing.length > 0) return existing.length;

    const initialSegments: CachedMapSegment[] = [
      {
        id: 'seg_mumbai_dadar',
        cityName: 'Mumbai',
        areaName: 'Dadar West & Shivaji Park',
        center: { lat: 19.0215, lng: 72.8435 },
        boundingBox: { north: 19.035, south: 19.010, east: 72.855, west: 72.830 },
        cachedAt: new Date().toISOString(),
        workerPingsCount: 14,
        landmarks: [
          { name: 'Shivaji Park Ground & Gate 3', type: 'junction', lat: 19.0265, lng: 72.8390, address: 'Dadar West, Mumbai' },
          { name: 'Gokhale Road Plumbing & Hardware Mart', type: 'hardware', lat: 19.0220, lng: 72.8430, address: 'Gokhale Rd, Dadar' },
          { name: 'Shushrusha Citizen Hospital', type: 'hospital', lat: 19.0235, lng: 72.8415, address: 'Ranade Rd, Dadar' },
          { name: 'Dadar Central Railway Goods Depot', type: 'depot', lat: 19.0180, lng: 72.8445, address: 'Dadar Station' }
        ],
        streets: [
          { name: 'Gokhale Road North', type: 'main', coordinates: [[19.0215, 72.8435], [19.0255, 72.8420]] },
          { name: 'Ranade Road West', type: 'arterial', coordinates: [[19.0230, 72.8400], [19.0235, 72.8450]] },
          { name: 'Keluskar Road (Shivaji Park)', type: 'arterial', coordinates: [[19.0265, 72.8385], [19.0290, 72.8395]] }
        ]
      },
      {
        id: 'seg_delhi_mayur_vihar',
        cityName: 'Delhi NCR',
        areaName: 'Mayur Vihar Phase 1 & Trilokpuri',
        center: { lat: 28.6139, lng: 77.2985 },
        boundingBox: { north: 28.630, south: 28.600, east: 77.315, west: 77.285 },
        cachedAt: new Date().toISOString(),
        workerPingsCount: 19,
        landmarks: [
          { name: 'Pocket 2 DDA Market & Hardware Row', type: 'hardware', lat: 28.6120, lng: 77.2990, address: 'Mayur Vihar Phase 1' },
          { name: 'Trilokpuri Sector 15 Cleanliness Depot', type: 'depot', lat: 28.6085, lng: 77.3042, address: 'Sector 15, Trilokpuri' },
          { name: 'Lal Bahadur Shastri Govt Hospital', type: 'hospital', lat: 28.6210, lng: 77.3080, address: 'Khichripur, Mayur Vihar' },
          { name: 'Mayur Vihar Phase 1 Metro Interchange', type: 'junction', lat: 28.6045, lng: 77.2950, address: 'Pink/Blue Line' }
        ],
        streets: [
          { name: 'Mayur Vihar Main Spine Road', type: 'main', coordinates: [[28.6139, 77.2985], [28.6190, 77.3020]] },
          { name: 'Trilokpuri Sector Road', type: 'arterial', coordinates: [[28.6085, 77.3042], [28.6120, 77.2990]] }
        ]
      },
      {
        id: 'seg_bengaluru_indiranagar',
        cityName: 'Bengaluru',
        areaName: 'Indiranagar 100ft Road & Defence Colony',
        center: { lat: 12.9716, lng: 77.6412 },
        boundingBox: { north: 12.985, south: 12.955, east: 77.655, west: 77.625 },
        cachedAt: new Date().toISOString(),
        workerPingsCount: 16,
        landmarks: [
          { name: '100ft Road Electrical & Tool Supply Mart', type: 'hardware', lat: 12.9720, lng: 77.6415, address: '100ft Rd, Indiranagar' },
          { name: 'CMH General Hospital', type: 'hospital', lat: 12.9780, lng: 77.6380, address: 'CMH Road, Indiranagar' },
          { name: 'Indiranagar Metro Terminal', type: 'junction', lat: 12.9785, lng: 77.6390, address: 'Purple Line' }
        ],
        streets: [
          { name: '100ft Road', type: 'main', coordinates: [[12.9716, 77.6412], [12.9780, 77.6420]] },
          { name: 'CMH Road', type: 'main', coordinates: [[12.9780, 77.6380], [12.9785, 77.6450]] }
        ]
      }
    ];

    for (const seg of initialSegments) {
      await this.cacheSegment(seg);
    }

    return initialSegments.length;
  }
}

export const offlineMapCache = new OfflineMapCacheService();
