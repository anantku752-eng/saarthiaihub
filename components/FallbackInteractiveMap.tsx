import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Worker, Job, DumpTruck } from '../types';
import { offlineMapCache } from '../services/offlineMapCache';
import { buildStreetGridRoute } from '../services/trackingSocketService';

export type MapModeType = 'roadmap' | 'satellite' | 'hybrid' | 'terrain';
export type MapThemeType = 'midnight' | 'clean_light';

export interface FallbackCustomerBookingPin {
  id: string;
  customerName: string;
  avatar: string;
  locationArea: string;
  location: { lat: number; lng: number };
  serviceCategory: string;
  serviceTitle: string;
  price: number;
}

export interface LiveBookingWorkerPin {
  bookingId: string;
  customerName: string;
  workerName: string;
  workerPhoto?: string;
  location: { lat: number; lng: number };
  headingDeg?: number;
  etaMinutes?: number;
  progressPercent?: number;
  isSelected?: boolean;
}

interface FallbackInteractiveMapProps {
  center: { lat: number; lng: number };
  zoom?: number;
  mapTypeId: MapModeType;
  mapTheme?: MapThemeType;
  customerLocation: { lat: number; lng: number; area?: string; label?: string };
  trackedWorker?: {
    name: string;
    photoUrl?: string;
    location: { lat: number; lng: number };
    headingDeg?: number;
    etaMinutes?: number;
    distanceText?: string;
  } | null;
  routeDestination?: { lat: number; lng: number; label?: string } | null;
  routePath?: Array<{ lat: number; lng: number }>;
  coveredRoutePath?: Array<{ lat: number; lng: number }>;
  liveBookingWorkers?: LiveBookingWorkerPin[];
  showRouteLine?: boolean;
  fitTrackingBounds?: boolean;
  workers?: Worker[];
  jobs?: Job[];
  peopleBookings?: FallbackCustomerBookingPin[];
  dumpTrucks?: DumpTruck[];
  onSelectWorker?: (worker: Worker) => void;
  onSelectJob?: (job: Job) => void;
  onSelectPersonBooking?: (booking: FallbackCustomerBookingPin) => void;
  onSelectDumpTruck?: (truck: DumpTruck) => void;
  onMapClick?: (coords: { lat: number; lng: number }) => void;
  showServiceRadius?: boolean;
  cameraTrigger?: number;
  zoomPosition?: L.ControlPosition;
}

export const FallbackInteractiveMap: React.FC<FallbackInteractiveMapProps> = ({
  center,
  zoom = 14,
  mapTypeId,
  mapTheme = 'midnight',
  customerLocation,
  trackedWorker,
  routeDestination,
  routePath = [],
  coveredRoutePath = [],
  liveBookingWorkers = [],
  showRouteLine = false,
  fitTrackingBounds = false,
  workers = [],
  jobs = [],
  peopleBookings = [],
  dumpTrucks = [],
  onSelectWorker,
  onSelectJob,
  onSelectPersonBooking,
  onSelectDumpTruck,
  onMapClick,
  showServiceRadius = false,
  cameraTrigger = 0,
  zoomPosition = 'topleft' as L.ControlPosition
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const baseLayerRef = useRef<L.TileLayer | null>(null);
  const labelLayerRef = useRef<L.TileLayer | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const hasFittedInitialRef = useRef<boolean>(false);

  // Initialize Leaflet map instance with ResizeObserver so containers never collapse
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    if ((container as any)._leaflet_id && !mapRef.current) {
      delete (container as any)._leaflet_id;
      container.innerHTML = '';
    }

    const map = L.map(container, {
      center: [center.lat, center.lng],
      zoom,
      zoomControl: false,
      attributionControl: false
    });

    L.control.zoom({ position: zoomPosition as L.ControlPosition }).addTo(map);

    const markersGroup = L.layerGroup().addTo(map);
    const routeGroup = L.layerGroup().addTo(map);

    markersLayerRef.current = markersGroup;
    routeLayerRef.current = routeGroup;
    mapRef.current = map;

    const invalidate = () => {
      try {
        map.invalidateSize({ animate: false });
      } catch {}
    };

    const resizeTimer = setTimeout(invalidate, 120);
    const resizeTimer2 = setTimeout(invalidate, 450);

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => invalidate());
      observer.observe(container);
    }

    return () => {
      clearTimeout(resizeTimer);
      clearTimeout(resizeTimer2);
      observer?.disconnect();
      try {
        map.stop();
        map.off();
        map.remove();
      } catch {}
      mapRef.current = null;
      baseLayerRef.current = null;
      labelLayerRef.current = null;
      markersLayerRef.current = null;
      routeLayerRef.current = null;
      hasFittedInitialRef.current = false;
      if (container) {
        delete (container as any)._leaflet_id;
      }
    };
  }, []);

  // Attach map click listener
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !onMapClick) return;
    const handler = (e: L.LeafletMouseEvent) => {
      onMapClick({ lat: e.latlng.lat, lng: e.latlng.lng });
    };
    map.on('click', handler);
    return () => {
      map.off('click', handler);
    };
  }, [onMapClick]);

  // Switch tile layers based on mapTypeId & mapTheme with IndexedDB tile blob caching
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (baseLayerRef.current) {
      baseLayerRef.current.remove();
      baseLayerRef.current = null;
    }
    if (labelLayerRef.current) {
      labelLayerRef.current.remove();
      labelLayerRef.current = null;
    }

    const makeCanvasFallbackUrl = (coords: L.Coords, dark: boolean) => {
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 256;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = dark ? '#0F172A' : '#F1F5F9';
        ctx.fillRect(0, 0, 256, 256);
        ctx.fillStyle = dark ? '#1E293B' : '#E2E8F0';
        if ((coords.x + coords.y) % 2 === 0) {
          ctx.fillRect(28, 28, 84, 72);
          ctx.fillRect(142, 138, 88, 82);
        }
        ctx.strokeStyle = dark ? '#334155' : '#FFFFFF';
        ctx.lineWidth = 5;
        for (let i = 0; i <= 256; i += 64) {
          ctx.beginPath();
          ctx.moveTo(i, 0);
          ctx.lineTo(i, 256);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(0, i);
          ctx.lineTo(256, i);
          ctx.stroke();
        }
        ctx.strokeStyle = dark ? '#475569' : '#CBD5E1';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(0, 0, 256, 256);
      }
      return canvas.toDataURL('image/png');
    };

    const createCachedLayer = (urlTemplate: string, variantKey: string, options: L.TileLayerOptions = {}) => {
      const isDark = variantKey === 'dark_all';
      const CachedLayer = L.TileLayer.extend({
        createTile(coords: L.Coords, done: L.DoneCallback) {
          const tile = document.createElement('img');
          tile.alt = '';
          tile.setAttribute('role', 'presentation');
          const tileUrl = this.getTileUrl(coords);
          const tileKey = `${variantKey}:${coords.z}:${coords.x}:${coords.y}`;

          const applyProceduralFallback = () => {
            tile.onload = () => done(undefined, tile);
            tile.onerror = () => done(undefined, tile);
            tile.src = makeCanvasFallbackUrl(coords, isDark);
          };

          offlineMapCache.getTileBlob(tileKey).then(async (cachedBlob) => {
            if (cachedBlob) {
              const objUrl = URL.createObjectURL(cachedBlob);
              tile.onload = () => {
                URL.revokeObjectURL(objUrl);
                done(undefined, tile);
              };
              tile.onerror = () => {
                URL.revokeObjectURL(objUrl);
                applyProceduralFallback();
              };
              tile.src = objUrl;
              return;
            }
            try {
              const resp = await fetch(tileUrl);
              if (resp.ok) {
                const blob = await resp.blob();
                if (blob.type.startsWith('image/')) {
                  offlineMapCache.cacheTileBlob(tileKey, tileUrl, blob).catch(() => {});
                  const objUrl = URL.createObjectURL(blob);
                  tile.onload = () => {
                    URL.revokeObjectURL(objUrl);
                    done(undefined, tile);
                  };
                  tile.onerror = () => {
                    URL.revokeObjectURL(objUrl);
                    applyProceduralFallback();
                  };
                  tile.src = objUrl;
                  return;
                }
              }
            } catch {
              // Fall back cleanly if fetch fails
            }
            tile.onload = () => done(undefined, tile);
            tile.onerror = () => applyProceduralFallback();
            tile.src = tileUrl;
          }).catch(() => {
            tile.onload = () => done(undefined, tile);
            tile.onerror = () => applyProceduralFallback();
            tile.src = tileUrl;
          });

          return tile;
        }
      });
      return new (CachedLayer as any)(urlTemplate, options) as L.TileLayer;
    };

    if (mapTypeId === 'satellite') {
      baseLayerRef.current = createCachedLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        'esri_sat',
        { maxZoom: 18 }
      ).addTo(map);
    } else if (mapTypeId === 'hybrid') {
      baseLayerRef.current = createCachedLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        'esri_sat',
        { maxZoom: 18 }
      ).addTo(map);
      labelLayerRef.current = createCachedLayer(
        'https://{s}.basemaps.cartocdn.com/light_only_labels/{z}/{x}/{y}{r}.png',
        'carto_labels',
        { maxZoom: 19, subdomains: ['a', 'b', 'c', 'd'] }
      ).addTo(map);
    } else if (mapTypeId === 'terrain') {
      baseLayerRef.current = createCachedLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
        'esri_topo',
        { maxZoom: 18 }
      ).addTo(map);
    } else if (mapTheme === 'midnight') {
      baseLayerRef.current = createCachedLayer(
        'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
        'dark_all',
        { maxZoom: 19, subdomains: ['a', 'b', 'c', 'd'] }
      ).addTo(map);
    } else {
      baseLayerRef.current = createCachedLayer(
        'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
        'voyager',
        { maxZoom: 19, subdomains: ['a', 'b', 'c', 'd'] }
      ).addTo(map);
    }
  }, [mapTypeId, mapTheme]);

  // Update camera only on explicit triggers / mode changes (never hijack pan/zoom during telemetry ticks)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    try {
      const targetDest = routeDestination || customerLocation;
      if (fitTrackingBounds && trackedWorker) {
        const bounds = L.latLngBounds(
          [targetDest.lat, targetDest.lng],
          [trackedWorker.location.lat, trackedWorker.location.lng]
        );
        routePath.forEach((pt) => bounds.extend([pt.lat, pt.lng]));
        map.fitBounds(bounds, { padding: [55, 55], maxZoom: 16 });
        hasFittedInitialRef.current = true;
      } else if (cameraTrigger > 0 || !hasFittedInitialRef.current) {
        map.setView([center.lat, center.lng], zoom, { animate: true });
        hasFittedInitialRef.current = true;
      }
    } catch {}
  }, [cameraTrigger, fitTrackingBounds, center.lat, center.lng, zoom]);

  // Render markers and live tracking route polyline
  useEffect(() => {
    const map = mapRef.current;
    const markersGroup = markersLayerRef.current;
    const routeGroup = routeLayerRef.current;
    if (!map || !markersGroup || !routeGroup) return;

    markersGroup.clearLayers();
    routeGroup.clearLayers();

    if (showServiceRadius) {
      L.circle([customerLocation.lat, customerLocation.lng], {
        radius: 1500,
        color: mapTheme === 'midnight' ? '#38bdf8' : '#3b82f6',
        fillColor: mapTheme === 'midnight' ? '#0ea5e9' : '#60a5fa',
        fillOpacity: mapTheme === 'midnight' ? 0.14 : 0.08,
        weight: 1.5,
        dashArray: '6, 6'
      }).addTo(routeGroup);
    }

    // Route polyline along actual road waypoints (covered trail + active remaining route)
    if (showRouteLine && (routePath.length >= 2 || trackedWorker)) {
      if (coveredRoutePath.length >= 2) {
        L.polyline(
          coveredRoutePath.map((p) => [p.lat, p.lng] as L.LatLngExpression),
          {
            color: '#10b981',
            weight: 4,
            opacity: 0.65,
            dashArray: '4, 6'
          }
        ).addTo(routeGroup);
      }

      const targetDest = routeDestination || customerLocation;
      const activeCoords: L.LatLngExpression[] =
        routePath.length >= 2
          ? routePath.map((p) => [p.lat, p.lng] as L.LatLngExpression)
          : trackedWorker
          ? buildStreetGridRoute(trackedWorker.location, targetDest).map(
              (p) => [p.lat, p.lng] as L.LatLngExpression
            )
          : [];

      if (activeCoords.length >= 2) {
        L.polyline(activeCoords, {
          color: '#0ea5e9',
          weight: 5,
          opacity: 0.92
        }).addTo(routeGroup);
      }
    }

    // 1. Customer Location Marker
    const customerIcon = L.divIcon({
      className: 'saarthi-customer-pin',
      iconSize: [140, 44],
      iconAnchor: [70, 38],
      html: `
        <div style="display:flex;flex-direction:column;align-items:center;">
          <div style="background:#0B2447;color:#fff;font-size:10px;font-weight:800;padding:2px 8px;border-radius:9999px;border:1.5px solid #fff;box-shadow:0 4px 10px rgba(0,0,0,0.35);white-space:nowrap;">
            🏠 ${customerLocation.label || customerLocation.area || 'Customer GPS'}
          </div>
          <div style="width:18px;height:18px;border-radius:9999px;background:#2563eb;border:3px solid #fff;box-shadow:0 2px 8px rgba(37,99,235,0.6);margin-top:2px;"></div>
        </div>
      `
    });
    L.marker([customerLocation.lat, customerLocation.lng], { icon: customerIcon }).addTo(markersGroup);

    // 2. Tracked Worker Live Marker
    if (trackedWorker) {
      const rot = Number(trackedWorker.headingDeg) || 0;
      const workerIcon = L.divIcon({
        className: 'saarthi-tracked-worker-pin',
        iconSize: [170, 56],
        iconAnchor: [85, 48],
        html: `
          <div style="display:flex;flex-direction:column;align-items:center;">
            <div style="background:#065f46;color:#ecfdf5;font-size:10px;font-weight:800;padding:3px 8px;border-radius:9999px;border:1.5px solid #34d399;box-shadow:0 4px 12px rgba(0,0,0,0.4);white-space:nowrap;">
              🏍️ ${trackedWorker.name.split(' ')[0]}${trackedWorker.etaMinutes !== undefined ? ` • ~${trackedWorker.etaMinutes}m` : ''}
            </div>
            <div style="width:24px;height:24px;border-radius:9999px;background:#10b981;border:3px solid #fff;box-shadow:0 0 0 6px rgba(16,185,129,0.28);margin-top:3px;display:flex;align-items:center;justify-content:center;color:#fff;font-size:11px;transform:rotate(${rot}deg);">▲</div>
          </div>
        `
      });
      L.marker([trackedWorker.location.lat, trackedWorker.location.lng], { icon: workerIcon }).addTo(markersGroup);
    }

    // 2B. Live Assigned Workers moving along CustomerMapBooking routes
    liveBookingWorkers.forEach((bw) => {
      const bwIcon = L.divIcon({
        className: 'saarthi-booking-worker-pin',
        iconSize: [165, 50],
        iconAnchor: [82, 42],
        html: `
          <div style="display:flex;flex-direction:column;align-items:center;">
            <div style="background:#064e3b;color:#a7f3d0;font-size:9px;font-weight:900;padding:2px 7px;border-radius:9999px;border:1.5px solid #34d399;box-shadow:0 3px 10px rgba(0,0,0,0.35);white-space:nowrap;">
              🏍️ ${bw.workerName.split(' ')[0]} → ${bw.customerName.split(' ')[0]}${bw.etaMinutes !== undefined ? ` (~${bw.etaMinutes}m)` : ''}
            </div>
            <div style="width:18px;height:18px;border-radius:9999px;background:#10b981;border:2.5px solid #fff;box-shadow:0 0 0 4px rgba(16,185,129,0.3);margin-top:2px;"></div>
          </div>
        `
      });
      L.marker([bw.location.lat, bw.location.lng], { icon: bwIcon }).addTo(markersGroup);
    });

    // 3. Workers
    workers.forEach((w) => {
      if (!w.location?.lat || !w.location?.lng) return;
      const wIcon = L.divIcon({
        className: 'saarthi-worker-pin',
        iconSize: [120, 40],
        iconAnchor: [60, 36],
        html: `
          <div style="display:flex;flex-direction:column;align-items:center;cursor:pointer;">
            <div style="background:#fff;color:#0f172a;font-size:9px;font-weight:800;padding:2px 7px;border-radius:9999px;border:1px solid #cbd5e1;box-shadow:0 2px 6px rgba(0,0,0,0.2);white-space:nowrap;">
              ${w.name.split(' ')[0]} ★${w.rating}
            </div>
            <div style="width:14px;height:14px;border-radius:9999px;background:#0284c7;border:2px solid #fff;margin-top:2px;"></div>
          </div>
        `
      });
      const marker = L.marker([w.location.lat, w.location.lng], { icon: wIcon }).addTo(markersGroup);
      if (onSelectWorker) marker.on('click', () => onSelectWorker(w));
    });

    // 4. Jobs
    jobs.forEach((job) => {
      if (!job.coordinates?.lat || !job.coordinates?.lng) return;
      const jIcon = L.divIcon({
        className: 'saarthi-job-pin',
        iconSize: [120, 38],
        iconAnchor: [60, 34],
        html: `
          <div style="display:flex;flex-direction:column;align-items:center;cursor:pointer;">
            <div style="background:#f59e0b;color:#0f172a;font-size:9px;font-weight:900;padding:2px 7px;border-radius:9999px;border:1px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.25);white-space:nowrap;">
              ₹${job.price} • GIG
            </div>
            <div style="width:13px;height:13px;border-radius:4px;background:#0f172a;border:2px solid #fbbf24;margin-top:2px;"></div>
          </div>
        `
      });
      const marker = L.marker([job.coordinates.lat, job.coordinates.lng], { icon: jIcon }).addTo(markersGroup);
      if (onSelectJob) marker.on('click', () => onSelectJob(job));
    });

    // 5. People Bookings
    peopleBookings.forEach((person) => {
      const pIcon = L.divIcon({
        className: 'saarthi-person-pin',
        iconSize: [130, 38],
        iconAnchor: [65, 34],
        html: `
          <div style="display:flex;flex-direction:column;align-items:center;cursor:pointer;">
            <div style="background:#312e81;color:#e0e7ff;font-size:9px;font-weight:800;padding:2px 7px;border-radius:9999px;border:1px solid #818cf8;box-shadow:0 2px 6px rgba(0,0,0,0.25);white-space:nowrap;">
              ${person.customerName.split(' ')[0]} • ₹${person.price}
            </div>
            <div style="width:13px;height:13px;border-radius:9999px;background:#6366f1;border:2px solid #fff;margin-top:2px;"></div>
          </div>
        `
      });
      const marker = L.marker([person.location.lat, person.location.lng], { icon: pIcon }).addTo(markersGroup);
      if (onSelectPersonBooking) marker.on('click', () => onSelectPersonBooking(person));
    });

    // 6. Dump Trucks
    dumpTrucks.forEach((truck) => {
      if (!truck.location?.lat || !truck.location?.lng) return;
      const tIcon = L.divIcon({
        className: 'saarthi-truck-pin',
        iconSize: [130, 38],
        iconAnchor: [65, 34],
        html: `
          <div style="display:flex;flex-direction:column;align-items:center;cursor:pointer;">
            <div style="background:#064e3b;color:#6ee7b7;font-size:9px;font-weight:800;padding:2px 7px;border-radius:9999px;border:1px solid #34d399;box-shadow:0 2px 6px rgba(0,0,0,0.25);white-space:nowrap;">
              🚚 ${truck.regNumber}
            </div>
            <div style="width:14px;height:14px;border-radius:4px;background:#059669;border:2px solid #fff;margin-top:2px;"></div>
          </div>
        `
      });
      const marker = L.marker([truck.location.lat, truck.location.lng], { icon: tIcon }).addTo(markersGroup);
      if (onSelectDumpTruck) marker.on('click', () => onSelectDumpTruck(truck));
    });
  }, [
    customerLocation.lat,
    customerLocation.lng,
    customerLocation.area,
    customerLocation.label,
    trackedWorker?.name,
    trackedWorker?.location.lat,
    trackedWorker?.location.lng,
    trackedWorker?.headingDeg,
    trackedWorker?.etaMinutes,
    routeDestination?.lat,
    routeDestination?.lng,
    routePath,
    coveredRoutePath,
    liveBookingWorkers,
    showRouteLine,
    showServiceRadius,
    workers,
    jobs,
    peopleBookings,
    dumpTrucks,
    mapTheme
  ]);

  const isNightSat =
    mapTheme === 'midnight' && (mapTypeId === 'satellite' || mapTypeId === 'hybrid');

  return (
    <div
      ref={containerRef}
      className={`relative z-0 isolate w-full h-full min-h-[240px] ${
        mapTheme === 'midnight' ? 'bg-slate-950' : 'bg-slate-100'
      } ${isNightSat ? 'saarthi-night-sat' : ''}`}
    />
  );
};

export default FallbackInteractiveMap;
