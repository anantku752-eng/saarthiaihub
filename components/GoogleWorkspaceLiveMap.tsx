import React, { useEffect, useRef, useState } from 'react';
import {
  APIProvider,
  Map as GoogleMap,
  AdvancedMarker,
  InfoWindow,
  useMap,
  useMapsLibrary,
  useApiLoadingStatus,
  APILoadingStatus,
  useAdvancedMarkerRef,
  ColorScheme
} from '@vis.gl/react-google-maps';
import {
  Layers,
  Navigation,
  Car,
  Truck,
  ShieldCheck,
  Star,
  Zap,
  Phone,
  Moon,
  Sun,
  Satellite,
  LocateFixed,
  Route as RouteIcon,
  ExternalLink
} from 'lucide-react';
import { DumpTruck, Worker } from '../types';
import FallbackInteractiveMap, { MapModeType } from './FallbackInteractiveMap';
import { calculateDistanceKm } from '../services/locationService';
import { getSafeWorkerAvatarUrl } from '../services/shareService';
import {
  useGoogleMapsApiKey,
  getInitialGoogleMapsApiKey,
  dispatchGoogleMapsError
} from '../services/googleMapsConfig';

interface GoogleWorkspaceLiveMapProps {
  center: { lat: number; lng: number };
  zoom?: number;
  height?: string;
  customerLocation: { lat: number; lng: number; area?: string; label?: string };
  dumpTrucks?: DumpTruck[];
  activeTruckId?: string;
  workers?: Worker[];
  showGeofenceCircle?: boolean;
  geofenceRadiusMeters?: number;
  onSelectDumpTruck?: (truck: DumpTruck) => void;
  onSelectWorker?: (worker: Worker) => void;
  onRequestGpsLocation?: () => void;
  topLeftBadge?: React.ReactNode;
}

const WorkspaceMapController: React.FC<{
  center: { lat: number; lng: number };
  zoom: number;
  recenterNonce: number;
  showTraffic: boolean;
  showCircle: boolean;
  isNight: boolean;
  circleCenter: { lat: number; lng: number };
  circleRadius: number;
  isWithinGeofence: boolean;
  routeOrigin?: { lat: number; lng: number } | null;
  routeDestination?: { lat: number; lng: number } | null;
  onRouteMetrics: (metrics: { distanceText: string; durationText: string } | null) => void;
  onMapFailure: () => void;
}> = ({
  center,
  zoom,
  recenterNonce,
  showTraffic,
  showCircle,
  isNight,
  circleCenter,
  circleRadius,
  isWithinGeofence,
  routeOrigin,
  routeDestination,
  onRouteMetrics,
  onMapFailure
}) => {
  const map = useMap();
  const status = useApiLoadingStatus();
  const routesLib = useMapsLibrary('routes') as any;
  const trafficRef = useRef<any>(null);
  const circleRef = useRef<any>(null);
  const linesRef = useRef<any[]>([]);
  const lastRouteKeyRef = useRef<string>('');
  const lastCenterRef = useRef<{ lat: number; lng: number } | null>(null);

  useEffect(() => {
    if (status === APILoadingStatus.AUTH_FAILURE) {
      dispatchGoogleMapsError('AUTH_FAILURE');
      onMapFailure();
    } else if (status === APILoadingStatus.FAILED) {
      onMapFailure();
    }
  }, [status, onMapFailure]);

  // Keep map centered locally whenever user GPS or selected local truck shifts
  useEffect(() => {
    if (!map) return;
    if (
      !lastCenterRef.current ||
      calculateDistanceKm(lastCenterRef.current.lat, lastCenterRef.current.lng, center.lat, center.lng) > 0.4
    ) {
      lastCenterRef.current = center;
      map.panTo(center);
      map.setZoom(Math.max(13, zoom));
    }
  }, [map, center.lat, center.lng, zoom]);

  useEffect(() => {
    if (!map || recenterNonce === 0) return;
    map.panTo(center);
    map.setZoom(Math.max(13, zoom));
  }, [map, recenterNonce, center, zoom]);

  useEffect(() => {
    const gMaps = (window as any).google?.maps;
    if (!map || !gMaps) return;
    if (showTraffic) {
      if (!trafficRef.current && gMaps.TrafficLayer) {
        trafficRef.current = new gMaps.TrafficLayer();
      }
      trafficRef.current?.setMap(map);
    } else if (trafficRef.current) {
      trafficRef.current.setMap(null);
    }
    return () => {
      if (trafficRef.current) trafficRef.current.setMap(null);
    };
  }, [map, showTraffic]);

  useEffect(() => {
    const gMaps = (window as any).google?.maps;
    if (!map || !gMaps?.Circle) return;
    if (circleRef.current) {
      circleRef.current.setMap(null);
      circleRef.current = null;
    }
    if (showCircle) {
      circleRef.current = new gMaps.Circle({
        map,
        center: circleCenter,
        radius: circleRadius,
        strokeColor: isWithinGeofence ? '#EF4444' : isNight ? '#34D399' : '#10B981',
        strokeOpacity: 0.8,
        strokeWeight: 2,
        fillColor: isWithinGeofence ? '#EF4444' : '#10B981',
        fillOpacity: isNight ? 0.14 : 0.1,
        clickable: false
      });
    }
    return () => {
      if (circleRef.current) {
        circleRef.current.setMap(null);
        circleRef.current = null;
      }
    };
  }, [map, showCircle, isNight, circleCenter.lat, circleCenter.lng, circleRadius, isWithinGeofence]);

  // Road-following route polyline between user GPS and selected local truck using Routes API
  useEffect(() => {
    const gMaps = (window as any).google?.maps;
    if (!map || !routeOrigin || !routeDestination) {
      linesRef.current.forEach((l) => l.setMap(null));
      linesRef.current = [];
      onRouteMetrics(null);
      return;
    }

    const distKm = calculateDistanceKm(
      routeOrigin.lat,
      routeOrigin.lng,
      routeDestination.lat,
      routeDestination.lng
    );

    // Prevent cross-country multi-state zoom/lines when user selects a distant Pan-India demo vehicle
    if (distKm > 40) {
      linesRef.current.forEach((l) => l.setMap(null));
      linesRef.current = [];
      onRouteMetrics({
        distanceText: `${Math.round(distKm)} km`,
        durationText: 'Remote City Fleet'
      });
      return;
    }

    const estLabel =
      distKm < 1 ? `${Math.max(40, Math.round(distKm * 1000))} m` : `${distKm.toFixed(1)} km`;
    const estMins = Math.max(1, Math.round((distKm / 20) * 60));

    const key = `${routeOrigin.lat.toFixed(4)},${routeOrigin.lng.toFixed(4)}->${routeDestination.lat.toFixed(4)},${routeDestination.lng.toFixed(4)}:${isNight}`;
    if (lastRouteKeyRef.current === key && linesRef.current.length > 0) return;
    lastRouteKeyRef.current = key;

    let cancelled = false;
    const strokeColor = isNight ? '#34D399' : '#059669';

    const drawGeodesic = () => {
      if (cancelled || !gMaps?.Polyline) return;
      linesRef.current.forEach((l) => l.setMap(null));
      const line = new gMaps.Polyline({
        path: [routeOrigin, routeDestination],
        geodesic: true,
        strokeColor,
        strokeOpacity: 0.9,
        strokeWeight: 4,
        map
      });
      linesRef.current = [line];
      onRouteMetrics({ distanceText: estLabel, durationText: `~${estMins} min` });
    };

    if (routesLib?.Route?.computeRoutes) {
      routesLib.Route.computeRoutes({
        origin: routeOrigin,
        destination: routeDestination,
        travelMode: routesLib.TravelMode?.DRIVING || 'DRIVING',
        fields: ['path', 'distanceMeters', 'durationMillis']
      })
        .then((res: any) => {
          if (cancelled) return;
          const r = res?.routes?.[0];
          if (r && r.path && r.path.length > 0) {
            linesRef.current.forEach((l) => l.setMap(null));
            const polylines = r.createPolylines({
              polylineOptions: {
                strokeColor,
                strokeOpacity: 0.95,
                strokeWeight: 4.5
              }
            });
            polylines.forEach((p: any) => p.setMap(map));
            linesRef.current = polylines;

            const dMeters = Number(r.distanceMeters || 0);
            const durSec = Number(r.durationMillis || 0) / 1000;
            onRouteMetrics({
              distanceText:
                dMeters > 0
                  ? dMeters < 1000
                    ? `${Math.round(dMeters)} m`
                    : `${(dMeters / 1000).toFixed(1)} km`
                  : estLabel,
              durationText: durSec > 0 ? `~${Math.max(1, Math.round(durSec / 60))} min` : `~${estMins} min`
            });
          } else {
            drawGeodesic();
          }
        })
        .catch((err: any) => {
          const msg = String(err?.message || err || '');
          if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('OVER_QUERY_LIMIT') || msg.includes('429')) {
            window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          }
          drawGeodesic();
        });
    } else {
      drawGeodesic();
    }

    return () => {
      cancelled = true;
    };
  }, [
    map,
    routesLib,
    isNight,
    routeOrigin?.lat,
    routeOrigin?.lng,
    routeDestination?.lat,
    routeDestination?.lng
  ]);

  useEffect(() => {
    return () => {
      linesRef.current.forEach((l) => l.setMap(null));
      linesRef.current = [];
    };
  }, []);

  return null;
};

const TruckMarkerItem: React.FC<{
  truck: DumpTruck;
  isSelected: boolean;
  onSelect: (truck: DumpTruck, marker: any) => void;
}> = ({ truck, isSelected, onSelect }) => {
  const [markerRef, marker] = useAdvancedMarkerRef();
  if (!truck.location || typeof truck.location.lat !== 'number' || typeof truck.location.lng !== 'number') {
    return null;
  }

  return (
    <AdvancedMarker
      ref={markerRef}
      position={{ lat: truck.location.lat, lng: truck.location.lng }}
      zIndex={isSelected ? 500 : 100}
      onClick={() => onSelect(truck, marker)}
    >
      <div className="flex flex-col items-center cursor-pointer select-none">
        <div
          className={`px-2 py-0.5 rounded-full text-[9px] font-black shadow-md border border-white whitespace-nowrap mb-0.5 ${
            isSelected ? 'bg-[#0B2447] text-amber-300 scale-110' : 'bg-emerald-700 text-white'
          }`}
        >
          🚛 {truck.regNumber} • {truck.etaMinutes}m
        </div>
        <div
          className={`w-8 h-8 rounded-full border-2 border-white shadow-lg flex items-center justify-center ${
            isSelected ? 'bg-amber-400 text-slate-950 scale-110' : 'bg-emerald-600 text-white'
          }`}
        >
          <Truck size={15} />
        </div>
      </div>
    </AdvancedMarker>
  );
};

const WorkerMarkerItem: React.FC<{
  worker: Worker;
  isSelected: boolean;
  onSelect: (worker: Worker, marker: any) => void;
}> = ({ worker, isSelected, onSelect }) => {
  const [markerRef, marker] = useAdvancedMarkerRef();
  if (!worker.location || typeof worker.location.lat !== 'number' || typeof worker.location.lng !== 'number') {
    return null;
  }

  return (
    <AdvancedMarker
      ref={markerRef}
      position={{ lat: worker.location.lat, lng: worker.location.lng }}
      zIndex={isSelected ? 500 : 120}
      onClick={() => onSelect(worker, marker)}
    >
      <div className="flex flex-col items-center cursor-pointer select-none">
        <div
          className={`px-2 py-0.5 rounded-full text-[9px] font-black shadow-md border border-white whitespace-nowrap mb-0.5 ${
            isSelected ? 'bg-amber-400 text-slate-950 scale-110' : 'bg-[#0B2447] text-white'
          }`}
        >
          {(worker.isVolunteer || worker.basePrice === 0 || worker.id.startsWith('hygiene-'))
            ? `Volunteer · ${worker.name.split(' ')[0]}`
            : `₹${worker.basePrice} · ${worker.name.split(' ')[0]}`}
        </div>
        <div
          className={`w-9 h-9 rounded-full p-0.5 border-2 shadow-lg bg-white ${
            isSelected ? 'border-amber-400 scale-110' : 'border-emerald-500'
          }`}
        >
          <img
            src={worker.photoUrl || getSafeWorkerAvatarUrl(worker.name)}
            onError={(e) => {
              e.currentTarget.src = getSafeWorkerAvatarUrl(worker.name);
            }}
            alt={worker.name}
            className="w-full h-full rounded-full object-cover"
          />
        </div>
      </div>
    </AdvancedMarker>
  );
};

export const GoogleWorkspaceLiveMap: React.FC<GoogleWorkspaceLiveMapProps> = ({
  center,
  zoom = 14,
  height = '265px',
  customerLocation,
  dumpTrucks = [],
  activeTruckId,
  workers = [],
  showGeofenceCircle = true,
  geofenceRadiusMeters = 500,
  onSelectDumpTruck,
  onSelectWorker,
  onRequestGpsLocation,
  topLeftBadge
}) => {
  const { apiKey: googleMapsApiKey, isResolving: isResolvingMapsKey } = useGoogleMapsApiKey();
  const [useFallbackMap, setUseFallbackMap] = useState<boolean>(() => !getInitialGoogleMapsApiKey());
  const [isMapReady, setIsMapReady] = useState<boolean>(false);
  const [mapRetryKey, setMapRetryKey] = useState<number>(0);
  const [mapFallbackReason, setMapFallbackReason] = useState<string | null>(null);
  const [mapTypeId, setMapTypeId] = useState<MapModeType>('roadmap');
  const [mapThemeMode, setMapThemeMode] = useState<'day' | 'night'>('day');
  const [showTraffic, setShowTraffic] = useState<boolean>(false);
  const [showRadius, setShowRadius] = useState<boolean>(showGeofenceCircle);
  const [recenterNonce, setRecenterNonce] = useState<number>(0);
  const [routeMetrics, setRouteMetrics] = useState<{ distanceText: string; durationText: string } | null>(null);
  const [infoTruck, setInfoTruck] = useState<{
    truck: DumpTruck;
    anchor: any;
  } | null>(null);
  const [infoWorker, setInfoWorker] = useState<{
    worker: Worker;
    anchor: any;
  } | null>(null);

  useEffect(() => {
    if (googleMapsApiKey && !mapFallbackReason) {
      setUseFallbackMap(false);
    } else if (!isResolvingMapsKey && !googleMapsApiKey) {
      setUseFallbackMap(true);
    }
  }, [googleMapsApiKey, isResolvingMapsKey, mapFallbackReason]);

  useEffect(() => {
    if (!googleMapsApiKey || useFallbackMap || isMapReady) return;
    const timer = setTimeout(() => {
      setIsMapReady((ready) => {
        if (!ready) {
          setMapFallbackReason('Map tiles timed out — interactive fallback active');
          setUseFallbackMap(true);
        }
        return ready;
      });
    }, 14000);
    return () => clearTimeout(timer);
  }, [googleMapsApiKey, useFallbackMap, isMapReady, mapRetryKey]);

  useEffect(() => {
    const handleInvalidKey = () => {
      setMapFallbackReason('Google Maps API key fallback active');
      setUseFallbackMap(true);
    };
    const handleQuota = () => {
      setMapFallbackReason('Google Maps quota reached — fallback active');
      setUseFallbackMap(true);
    };
    window.addEventListener('gmp-invalid-key', handleInvalidKey);
    window.addEventListener('gmp-quota-exceeded', handleQuota);
    return () => {
      window.removeEventListener('gmp-invalid-key', handleInvalidKey);
      window.removeEventListener('gmp-quota-exceeded', handleQuota);
    };
  }, []);

  const activeTruck = dumpTrucks.find((t) => t.id === activeTruckId) || dumpTrucks[0] || null;
  // Show only trucks within 60km of the customer's GPS on the local radar map so pan-India markers don't clutter or zoom out the view
  const localTrucks = dumpTrucks.filter((t) => {
    if (!t?.location) return false;
    const dist = calculateDistanceKm(customerLocation.lat, customerLocation.lng, t.location.lat, t.location.lng);
    return dist <= 60 || t.id === activeTruck?.id;
  });

  const isWithinGeofence = Boolean(activeTruck && activeTruck.etaMinutes <= 3);
  const isNight = mapThemeMode === 'night';

  const setLayerMode = (mode: 'roadmap' | 'satellite' | 'hybrid') => {
    setMapTypeId(mode);
  };

  const toggleNightMode = () => {
    setMapThemeMode((prev) => (prev === 'night' ? 'day' : 'night'));
  };

  const directionsOrigin = activeTruck?.location || center;
  const truckDirectionsHref = activeTruck?.location
    ? `https://www.google.com/maps/dir/?api=1&origin=${customerLocation.lat},${customerLocation.lng}&destination=${activeTruck.location.lat},${activeTruck.location.lng}&travelmode=driving`
    : undefined;

  return (
    <div
      className={`w-full shrink-0 rounded-2xl overflow-hidden border shadow-md flex flex-col ${
        isNight ? 'border-slate-700 bg-slate-950' : 'border-slate-200 bg-white'
      }`}
    >
      {/* Dedicated Map View Control Bar (Map / Satellite / Hybrid / Night + Traffic + Radius) */}
      <div
        className={`px-2 py-1.5 border-b flex items-center justify-between gap-1.5 flex-wrap ${
          isNight ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-slate-50 border-slate-200 text-slate-800'
        }`}
      >
        <div
          className={`flex items-center p-0.5 rounded-xl border ${
            isNight ? 'bg-slate-950 border-slate-700' : 'bg-white border-slate-200'
          }`}
        >
          <button
            type="button"
            onClick={() => setLayerMode('roadmap')}
            className={`px-2 py-0.5 rounded-lg text-[10px] font-black flex items-center gap-1 cursor-pointer transition-all ${
              mapTypeId === 'roadmap'
                ? 'bg-blue-600 text-white shadow-2xs'
                : isNight
                ? 'text-slate-300 hover:text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
            title="Street Map View"
          >
            <Sun size={10} />
            <span>Map</span>
          </button>
          <button
            type="button"
            onClick={() => setLayerMode('satellite')}
            className={`px-2 py-0.5 rounded-lg text-[10px] font-black flex items-center gap-1 cursor-pointer transition-all ${
              mapTypeId === 'satellite'
                ? 'bg-emerald-600 text-white shadow-2xs'
                : isNight
                ? 'text-slate-300 hover:text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
            title="Satellite Imagery View"
          >
            <Satellite size={10} />
            <span>Satellite</span>
          </button>
          <button
            type="button"
            onClick={() => setLayerMode('hybrid')}
            className={`px-2 py-0.5 rounded-lg text-[10px] font-black flex items-center gap-1 cursor-pointer transition-all ${
              mapTypeId === 'hybrid'
                ? 'bg-teal-600 text-white shadow-2xs'
                : isNight
                ? 'text-slate-300 hover:text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
            title="Hybrid Satellite + Labels View"
          >
            <Layers size={10} />
            <span>Hybrid</span>
          </button>
        </div>

        <div className="flex items-center gap-1 flex-wrap">
          <button
            type="button"
            onClick={toggleNightMode}
            aria-pressed={isNight}
            className={`px-2 py-0.5 rounded-lg text-[10px] font-black flex items-center gap-1 cursor-pointer border transition-all ${
              isNight
                ? 'bg-indigo-600 text-white border-indigo-400 shadow-xs'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
            }`}
            title={isNight ? 'Switch to Day View' : 'Switch to Night View'}
          >
            <Moon size={10} />
            <span>Night</span>
          </button>

          <button
            type="button"
            onClick={() => setShowTraffic((v) => !v)}
            className={`px-1.5 py-0.5 text-[10px] font-black rounded-lg border flex items-center gap-1 cursor-pointer transition-all ${
              showTraffic
                ? 'bg-amber-400 text-slate-950 border-amber-500'
                : isNight
                ? 'bg-slate-950 text-slate-200 border-slate-700 hover:bg-slate-800'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
            }`}
            title="Toggle Live Google Maps Traffic"
          >
            <Car size={10} />
            <span className="hidden sm:inline">Traffic</span>
          </button>

          <button
            type="button"
            onClick={() => setShowRadius((v) => !v)}
            className={`px-1.5 py-0.5 text-[10px] font-bold rounded-lg border cursor-pointer transition-all ${
              showRadius
                ? 'bg-emerald-600 text-white border-emerald-700'
                : isNight
                ? 'bg-slate-950 text-slate-200 border-slate-700 hover:bg-slate-800'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
            }`}
            title="Toggle Geofence Radius"
          >
            {geofenceRadiusMeters >= 1000 ? `${(geofenceRadiusMeters / 1000).toFixed(1)}km` : `${geofenceRadiusMeters}m`}
          </button>
        </div>
      </div>

      {/* Interactive Map Canvas */}
      <div
        className={`relative w-full shrink-0 overflow-hidden ${
          isNight ? 'bg-slate-950' : 'bg-slate-100'
        }`}
        style={{ height, minHeight: height }}
      >
        {useFallbackMap && googleMapsApiKey && (
          <div className="absolute top-2.5 right-2.5 z-[460] bg-slate-950/90 text-white text-[10px] font-bold px-2.5 py-1 rounded-xl border border-amber-400/40 shadow-md flex items-center gap-2">
            <span>{mapFallbackReason || 'Fallback map active'}</span>
            <button
              type="button"
              onClick={() => {
                setMapFallbackReason(null);
                setIsMapReady(false);
                setUseFallbackMap(false);
                setMapRetryKey((k) => k + 1);
              }}
              className="px-1.5 py-0.5 bg-blue-600 hover:bg-blue-500 rounded-md text-[9px] font-black cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}
        {!googleMapsApiKey || useFallbackMap ? (
          <FallbackInteractiveMap
            center={center}
            zoom={Math.max(13, zoom)}
            mapTypeId={mapTypeId}
            mapTheme={isNight ? 'midnight' : 'clean_light'}
            zoomPosition="topright"
            customerLocation={customerLocation}
            dumpTrucks={localTrucks}
            workers={workers}
            routeDestination={
              activeTruck?.location
                ? { lat: customerLocation.lat, lng: customerLocation.lng, label: customerLocation.area || 'Your Society' }
                : null
            }
            showRouteLine={Boolean(activeTruck?.location)}
            showServiceRadius={showRadius}
            onSelectDumpTruck={onSelectDumpTruck}
            onSelectWorker={onSelectWorker}
          />
        ) : (
          <APIProvider
            apiKey={googleMapsApiKey}
            libraries={['places', 'marker', 'geometry', 'routes']}
            language="en"
            region="IN"
            onError={(err) => {
              const kind = dispatchGoogleMapsError(err);
              setMapFallbackReason(
                kind === 'quota'
                  ? 'Google Maps quota reached'
                  : kind === 'auth'
                  ? 'Google Maps key restricted'
                  : 'Google Maps unavailable'
              );
              setUseFallbackMap(true);
            }}
          >
            <GoogleMap
              key={`${mapRetryKey}-${mapThemeMode}`}
              mapId="DEMO_MAP_ID"
              colorScheme={isNight ? ColorScheme.DARK : ColorScheme.LIGHT}
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              defaultCenter={center}
              defaultZoom={Math.max(13, zoom)}
              mapTypeId={mapTypeId}
              gestureHandling="greedy"
              disableDefaultUI={false}
              streetViewControl={false}
              mapTypeControl={false}
              fullscreenControl={true}
              clickableIcons={false}
              onTilesLoaded={() => setIsMapReady(true)}
              onIdle={() => setIsMapReady(true)}
              style={{ width: '100%', height: '100%' }}
            >
            <WorkspaceMapController
              center={center}
              zoom={Math.max(13, zoom)}
              recenterNonce={recenterNonce}
              showTraffic={showTraffic}
              showCircle={showRadius}
              isNight={isNight}
              circleCenter={{ lat: customerLocation.lat, lng: customerLocation.lng }}
              circleRadius={geofenceRadiusMeters}
              isWithinGeofence={isWithinGeofence}
              routeOrigin={directionsOrigin}
              routeDestination={activeTruck ? { lat: customerLocation.lat, lng: customerLocation.lng } : null}
              onRouteMetrics={setRouteMetrics}
              onMapFailure={() => setUseFallbackMap(true)}
            />

            {/* Customer / Society Home Pin */}
            <AdvancedMarker
              position={{ lat: customerLocation.lat, lng: customerLocation.lng }}
              title={customerLocation.label || 'Your GPS Location'}
              zIndex={400}
            >
              <div className="flex flex-col items-center select-none">
                <div className="bg-[#0B2447] text-white text-[9px] font-black px-2 py-0.5 rounded-full shadow border border-white mb-0.5 whitespace-nowrap">
                  🏠 {customerLocation.label || customerLocation.area || 'Your GPS'}
                </div>
                <div className="relative w-5 h-5 flex items-center justify-center">
                  <div className="absolute w-5 h-5 rounded-full bg-blue-500/40 animate-ping" />
                  <div className="w-4 h-4 rounded-full bg-blue-600 border-2 border-white shadow-md" />
                </div>
              </div>
            </AdvancedMarker>

            {/* Nearby Dump Trucks */}
            {localTrucks.map((truck) => (
              <TruckMarkerItem
                key={truck.id}
                truck={truck}
                isSelected={truck.id === activeTruck?.id}
                onSelect={(t, anchor) => {
                  setInfoWorker(null);
                  setInfoTruck({ truck: t, anchor });
                  onSelectDumpTruck?.(t);
                }}
              />
            ))}

            {/* Hygiene / Service Workers */}
            {workers.map((w) => (
              <WorkerMarkerItem
                key={w.id}
                worker={w}
                isSelected={infoWorker?.worker.id === w.id}
                onSelect={(worker, anchor) => {
                  setInfoTruck(null);
                  setInfoWorker({ worker, anchor });
                }}
              />
            ))}

            {/* Interactive InfoWindow for Dump Truck */}
            {infoTruck && infoTruck.anchor && (
              <InfoWindow
                anchor={infoTruck.anchor}
                pixelOffset={[0, -6]}
                onCloseClick={() => setInfoTruck(null)}
              >
                <div className="p-1 max-w-[220px] space-y-1.5 text-slate-900">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-black bg-emerald-700 text-white px-2 py-0.5 rounded-full">
                      {infoTruck.truck.regNumber}
                    </span>
                    <span className="text-[10px] font-mono font-black text-emerald-700">
                      ~{infoTruck.truck.etaMinutes} min ETA
                    </span>
                  </div>
                  <p className="text-xs font-extrabold leading-tight">
                    Driver: {infoTruck.truck.driverName}
                  </p>
                  <p className="text-[10px] text-slate-600">
                    {infoTruck.truck.speedKmH} km/h • {infoTruck.truck.wasteType}
                  </p>
                  <div className="flex items-center gap-1.5">
                    <a
                      href={`tel:${infoTruck.truck.driverPhone}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-700 text-white rounded-lg text-[10px] font-black"
                    >
                      <Phone size={10} /> Call
                    </a>
                    {infoTruck.truck.location && (
                      <a
                        href={`https://www.google.com/maps/dir/?api=1&origin=${customerLocation.lat},${customerLocation.lng}&destination=${infoTruck.truck.location.lat},${infoTruck.truck.location.lng}&travelmode=driving`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-600 text-white rounded-lg text-[10px] font-black"
                      >
                        <Navigation size={10} /> Directions
                      </a>
                    )}
                  </div>
                </div>
              </InfoWindow>
            )}

            {/* Interactive InfoWindow for Worker */}
            {infoWorker && infoWorker.anchor && (
              <InfoWindow
                anchor={infoWorker.anchor}
                pixelOffset={[0, -6]}
                onCloseClick={() => setInfoWorker(null)}
              >
                <div className="p-1 max-w-[225px] space-y-1.5 text-slate-900">
                  <div className="flex items-center gap-2">
                    <img
                      src={infoWorker.worker.photoUrl || getSafeWorkerAvatarUrl(infoWorker.worker.name)}
                      onError={(e) => {
                        e.currentTarget.src = getSafeWorkerAvatarUrl(infoWorker.worker.name);
                      }}
                      alt={infoWorker.worker.name}
                      className="w-8 h-8 rounded-full object-cover border"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-black truncate">{infoWorker.worker.name}</p>
                      <p className="text-[10px] text-slate-500 flex items-center gap-1">
                        <Star size={10} className="text-amber-500 fill-amber-400" />
                        {infoWorker.worker.rating} • {infoWorker.worker.city}
                      </p>
                    </div>
                  </div>
                  {(infoWorker.worker.isVolunteer || infoWorker.worker.basePrice === 0 || infoWorker.worker.id.startsWith('hygiene-')) ? (
                    <div className="flex items-center justify-between bg-blue-50 border border-blue-200 rounded-lg px-2 py-1 text-[10px]">
                      <span className="font-bold text-blue-900 flex items-center gap-1">
                        <ShieldCheck size={11} /> Community Volunteer
                      </span>
                      <span className="font-black text-emerald-700">Free Service</span>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between bg-emerald-50 border border-emerald-200 rounded-lg px-2 py-1 text-[10px]">
                      <span className="font-bold text-emerald-900 flex items-center gap-1">
                        <ShieldCheck size={11} /> 0% Cut Rate
                      </span>
                      <span className="font-mono font-black text-emerald-700">₹{infoWorker.worker.basePrice}</span>
                    </div>
                  )}
                  <div className="flex items-center gap-1.5">
                    {onSelectWorker && (
                      <button
                        type="button"
                        onClick={() => {
                          onSelectWorker(infoWorker.worker);
                          setInfoWorker(null);
                        }}
                        className="flex-1 py-1.5 px-2 bg-[#0F172A] hover:bg-slate-800 text-white rounded-lg text-[10px] font-black uppercase flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Zap size={10} className="text-emerald-400" />
                        <span>{(infoWorker.worker.isVolunteer || infoWorker.worker.basePrice === 0 || infoWorker.worker.id.startsWith('hygiene-')) ? 'Request Volunteer' : 'Book'}</span>
                      </button>
                    )}
                    {infoWorker.worker.location && (
                      <a
                        href={`https://www.google.com/maps/dir/?api=1&origin=${customerLocation.lat},${customerLocation.lng}&destination=${infoWorker.worker.location.lat},${infoWorker.worker.location.lng}&travelmode=driving`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="py-1.5 px-2 bg-blue-600 text-white rounded-lg text-[10px] font-black flex items-center gap-1"
                      >
                        <Navigation size={10} /> Route
                      </a>
                    )}
                  </div>
                </div>
              </InfoWindow>
            )}
          </GoogleMap>
        </APIProvider>
      )}

        {/* Optional Top-Left Badge inside Map Canvas */}
        {topLeftBadge && (
          <div className="absolute top-2.5 left-2.5 z-[450] pointer-events-none">
            {topLeftBadge}
          </div>
        )}

        {/* Bottom-Left Route & Directions Strip */}
        {(routeMetrics || truckDirectionsHref) && (
          <div
            className={`absolute bottom-2.5 left-2.5 z-[450] px-2.5 py-1 rounded-xl border shadow-md backdrop-blur-md flex items-center gap-2 text-[10px] font-bold ${
              isNight
                ? 'bg-slate-950/90 text-emerald-300 border-slate-700'
                : 'bg-white/95 text-slate-800 border-slate-200'
            }`}
          >
            <RouteIcon size={11} className={isNight ? 'text-emerald-400' : 'text-emerald-600'} />
            <span>{routeMetrics ? `${routeMetrics.distanceText} • ${routeMetrics.durationText}` : 'Live Route'}</span>
            {truckDirectionsHref && (
              <a
                href={truckDirectionsHref}
                target="_blank"
                rel="noopener noreferrer"
                className="px-1.5 py-0.5 bg-blue-600 hover:bg-blue-700 text-white rounded-md text-[9px] font-black flex items-center gap-0.5"
              >
                <span>Directions</span>
                <ExternalLink size={8} />
              </a>
            )}
          </div>
        )}

        {/* Bottom-Right GPS Snap & Recenter Buttons */}
        <div className="absolute bottom-2.5 right-2.5 z-[450] flex items-center gap-1.5">
          {onRequestGpsLocation && (
            <button
              type="button"
              onClick={onRequestGpsLocation}
              title="Use My Live GPS Location"
              className={`h-7 px-2 rounded-xl flex items-center justify-center gap-1 shadow-md border text-[9px] font-black cursor-pointer active:scale-95 ${
                isNight
                  ? 'bg-slate-950/95 text-cyan-300 border-slate-700 hover:bg-slate-900'
                  : 'bg-white text-blue-700 border-slate-200 hover:bg-blue-50'
              }`}
            >
              <LocateFixed size={12} />
              <span>GPS</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setRecenterNonce((n) => n + 1)}
            title="Recenter Google Map"
            className={`w-7 h-7 rounded-xl flex items-center justify-center shadow-md border cursor-pointer ${
              isNight
                ? 'bg-slate-950/95 text-emerald-300 border-slate-700 hover:bg-slate-900'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Navigation size={13} className={isNight ? 'text-emerald-400' : 'text-teal-700'} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default GoogleWorkspaceLiveMap;
