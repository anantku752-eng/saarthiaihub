import React, { useEffect, useRef, useState, useMemo } from 'react';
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
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  MapPin,
  CheckCircle2,
  Navigation,
  IndianRupee,
  Moon,
  Sun,
  Satellite,
  Layers,
  Car,
  LocateFixed,
  Route as RouteIcon,
  ExternalLink
} from 'lucide-react';
import { getLiveGPSLocation, getSavedRealLocation, calculateDistanceKm } from '../services/locationService';

// Comprehensive Leaflet safeguards for fallback mode only
if (typeof window !== 'undefined' && L) {
  if ((L as any).DomUtil) {
    const domUtil = (L as any).DomUtil;
    const originalGetPosition = domUtil.getPosition;
    domUtil.getPosition = function (el: any) {
      if (!el || typeof el !== 'object') return new L.Point(0, 0);
      try {
        const pos = originalGetPosition ? originalGetPosition.call(domUtil, el) : el._leaflet_pos;
        return (el && el._leaflet_pos) || pos || new L.Point(0, 0);
      } catch {
        return (el && el._leaflet_pos) || new L.Point(0, 0);
      }
    };
    const originalSetPosition = domUtil.setPosition;
    domUtil.setPosition = function (el: any, point: any) {
      if (!el || typeof el !== 'object') return;
      try {
        if (originalSetPosition) originalSetPosition.call(domUtil, el, point);
        else el._leaflet_pos = point;
      } catch {
        try {
          if (el) el._leaflet_pos = point;
        } catch {}
      }
    };
  }
  if (L.Map && L.Map.prototype) {
    (L.Map.prototype as any)._getMapPanePos = function () {
      if (!this._mapPane) return new L.Point(0, 0);
      return (this._mapPane && this._mapPane._leaflet_pos) || new L.Point(0, 0);
    };
  }
}

import {
  useGoogleMapsApiKey,
  getInitialGoogleMapsApiKey,
  dispatchGoogleMapsError
} from '../services/googleMapsConfig';

export type MiniMapViewStyle = 'streets' | 'satellite' | 'hybrid' | 'night';

export interface CivicHazardLocation {
  id: string;
  title: string;
  category: string;
  riskLevel: 'High' | 'Medium' | 'Low';
  lat: number;
  lng: number;
  location: string;
  pincode: string;
  ticketId: string;
  escalationDay: number;
  imageUrl: string;
  payoutRupees?: number;
  status: 'reported' | 'assigned' | 'in_progress' | 'escalated' | 'resolved';
  reportedAt: string;
  vectorDiseaseRisk?: string;
}

export const getHazardLifecycleStatus = (hazard: CivicHazardLocation): {
  label: 'Escalated' | 'In Progress' | 'Resolved' | 'Reported';
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
  icon: string;
  detail: string;
} => {
  if (hazard.status === 'resolved') {
    return {
      label: 'Resolved',
      badgeBg: '#10B981',
      badgeText: '#FFFFFF',
      badgeBorder: '#059669',
      icon: '✓',
      detail: 'Sanitized & Disinfected by Worker'
    };
  }
  if (hazard.status === 'escalated' || hazard.escalationDay >= 3) {
    const isDay7 = hazard.escalationDay >= 7;
    return {
      label: 'Escalated',
      badgeBg: isDay7 ? '#DC2626' : '#EA580C',
      badgeText: '#FFFFFF',
      badgeBorder: isDay7 ? '#991B1B' : '#C2410C',
      icon: isDay7 ? '🚨' : '⚠️',
      detail: isDay7 ? 'Day 7 Urgent DM Escalation (Fallback Active)' : 'Day 3 Supervisory Alert Active'
    };
  }
  if (hazard.status === 'assigned' || hazard.status === 'in_progress') {
    return {
      label: 'In Progress',
      badgeBg: '#2563EB',
      badgeText: '#FFFFFF',
      badgeBorder: '#1D4ED8',
      icon: '⚡',
      detail: 'Local Trade Worker Dispatched & Clearing Spot'
    };
  }
  return {
    label: 'Reported',
    badgeBg: '#0284C7',
    badgeText: '#FFFFFF',
    badgeBorder: '#0369A1',
    icon: '📋',
    detail: 'Day 0 Filed (Awaiting Ward Inspection)'
  };
};

interface CivicHazardMiniMapProps {
  hazards?: CivicHazardLocation[];
  activeHazardId?: string;
  onSelectHazard?: (hazard: CivicHazardLocation) => void;
  onClaimTask?: (hazard: CivicHazardLocation) => void;
  portalMode: 'customer' | 'worker';
  height?: string;
  userLocation?: { lat: number; lng: number; area?: string; label?: string };
  onRequestGpsLocation?: () => void;
}

const DEFAULT_BASE_LAT = 28.6125;
const DEFAULT_BASE_LNG = 77.3015;

export const DEFAULT_HAZARDS: CivicHazardLocation[] = [
  {
    id: 'hazard-1',
    title: 'Stagnant Dirty Water & Mosquito Pool',
    category: 'Vector Disease Breeding Site',
    riskLevel: 'High',
    lat: 28.6139,
    lng: 77.2985,
    location: 'Mayur Vihar Phase 1, Pocket 4 Drain Junction',
    pincode: '110091',
    ticketId: 'DEL-2026-88412',
    escalationDay: 3,
    imageUrl: 'https://images.unsplash.com/photo-1541888946425-d0fbb186f5f8?w=500&auto=format&fit=crop&q=80',
    payoutRupees: 650,
    status: 'escalated',
    reportedAt: '3 days ago',
    vectorDiseaseRisk: 'High Dengue & Malaria Vector Spot'
  },
  {
    id: 'hazard-2',
    title: 'Overflowing Municipal Garbage Dump',
    category: 'Solid Waste Decomposition & Biohazard',
    riskLevel: 'High',
    lat: 28.6085,
    lng: 77.3042,
    location: 'Trilokpuri Block 18 Roadside Bin',
    pincode: '110091',
    ticketId: 'DEL-2026-77309',
    escalationDay: 7,
    imageUrl: 'https://images.unsplash.com/photo-1605600659908-0ef719419d41?w=500&auto=format&fit=crop&q=80',
    payoutRupees: 750,
    status: 'escalated',
    reportedAt: '7 days ago (Fallback Eligible)',
    vectorDiseaseRisk: 'Rodent & Flies Vector Breeding'
  },
  {
    id: 'hazard-3',
    title: 'Blocked Drainage & Sludge Overflow',
    category: 'Stormwater Clogging & Sanitation Failure',
    riskLevel: 'Medium',
    lat: 28.6201,
    lng: 77.3114,
    location: 'Patparganj Road #2, Near Phase-1 Border',
    pincode: '110091',
    ticketId: 'DEL-2026-91044',
    escalationDay: 1,
    imageUrl: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=500&auto=format&fit=crop&q=80',
    payoutRupees: 550,
    status: 'in_progress',
    reportedAt: 'Yesterday (Cleanup Ongoing)',
    vectorDiseaseRisk: 'Stagnant Sludge Hazard'
  },
  {
    id: 'hazard-4',
    title: 'Open Sewer Line Contamination',
    category: 'Biological Vector & Wastewater',
    riskLevel: 'High',
    lat: 28.6025,
    lng: 77.2950,
    location: 'Chilla Village Main Road, Mayur Vihar',
    pincode: '110091',
    ticketId: 'DEL-2026-44219',
    escalationDay: 0,
    imageUrl: 'https://images.unsplash.com/photo-1584467735871-8e85353a8413?w=500&auto=format&fit=crop&q=80',
    payoutRupees: 800,
    status: 'reported',
    reportedAt: 'Just Filed Today',
    vectorDiseaseRisk: 'Coliform & Typhoid Contamination'
  },
  {
    id: 'hazard-5',
    title: 'Cleared Community Waste Site',
    category: 'Resolved Citizen Cleanup',
    riskLevel: 'Low',
    lat: 28.6180,
    lng: 77.3010,
    location: 'Pocket 1 Community Park Edge, Mayur Vihar',
    pincode: '110091',
    ticketId: 'DEL-2026-11840',
    escalationDay: 0,
    imageUrl: 'https://images.unsplash.com/photo-1532996122724-e3c354a0b15b?w=500&auto=format&fit=crop&q=80',
    payoutRupees: 500,
    status: 'resolved',
    reportedAt: 'Resolved by Local Worker',
    vectorDiseaseRisk: 'Sanitized & Disinfected'
  }
];

const DEFAULT_HAZARD_IDS = new Set(DEFAULT_HAZARDS.map((h) => h.id));

const HazardGoogleMapController: React.FC<{
  center: { lat: number; lng: number };
  showRadius: boolean;
  showTraffic: boolean;
  showDirections: boolean;
  isNight: boolean;
  activeHazard: CivicHazardLocation | null;
  recenterNonce: number;
  onRouteInfo: (info: { distanceText: string; durationText: string } | null) => void;
  onMapFailure: () => void;
}> = ({
  center,
  showRadius,
  showTraffic,
  showDirections,
  isNight,
  activeHazard,
  recenterNonce,
  onRouteInfo,
  onMapFailure
}) => {
  const map = useMap();
  const status = useApiLoadingStatus();
  const routesLib = useMapsLibrary('routes') as any;
  const circleRef = useRef<any>(null);
  const trafficRef = useRef<any>(null);
  const routeLinesRef = useRef<any[]>([]);
  const lastCenterRef = useRef<{ lat: number; lng: number } | null>(null);

  useEffect(() => {
    if (status === APILoadingStatus.AUTH_FAILURE) {
      dispatchGoogleMapsError('AUTH_FAILURE');
      onMapFailure();
    } else if (status === APILoadingStatus.FAILED) {
      onMapFailure();
    }
  }, [status, onMapFailure]);

  // Smoothly recenter when user's live GPS shifts significantly
  useEffect(() => {
    if (!map) return;
    if (
      !lastCenterRef.current ||
      calculateDistanceKm(lastCenterRef.current.lat, lastCenterRef.current.lng, center.lat, center.lng) > 0.5
    ) {
      lastCenterRef.current = center;
      map.panTo(center);
      map.setZoom(14);
    }
  }, [map, center.lat, center.lng]);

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
    if (showRadius) {
      circleRef.current = new gMaps.Circle({
        map,
        center,
        radius: 1500,
        strokeColor: isNight ? '#38BDF8' : '#2563EB',
        strokeOpacity: 0.75,
        strokeWeight: 1.5,
        fillColor: isNight ? '#0EA5E9' : '#3B82F6',
        fillOpacity: isNight ? 0.12 : 0.08,
        clickable: false
      });
    }
    return () => {
      if (circleRef.current) {
        circleRef.current.setMap(null);
        circleRef.current = null;
      }
    };
  }, [map, showRadius, isNight, center.lat, center.lng]);

  // Draw road-following directions from User GPS -> Selected Hazard via Routes API
  useEffect(() => {
    const gMaps = (window as any).google?.maps;
    const clearLines = () => {
      routeLinesRef.current.forEach((l) => l.setMap(null));
      routeLinesRef.current = [];
    };

    if (!map || !showDirections || !activeHazard) {
      clearLines();
      onRouteInfo(null);
      return;
    }

    const origin = { lat: center.lat, lng: center.lng };
    const destination = { lat: activeHazard.lat, lng: activeHazard.lng };
    const distKm = calculateDistanceKm(origin.lat, origin.lng, destination.lat, destination.lng);
    const estDistLabel = distKm < 1 ? `${Math.max(50, Math.round(distKm * 1000))} m` : `${distKm.toFixed(1)} km`;
    const estMins = Math.max(2, Math.round((distKm / 24) * 60));

    let cancelled = false;
    const strokeColor = isNight ? '#38BDF8' : '#2563EB';

    const drawStraightFallback = () => {
      if (cancelled || !gMaps?.Polyline) return;
      clearLines();
      const line = new gMaps.Polyline({
        path: [origin, destination],
        geodesic: true,
        strokeColor,
        strokeOpacity: 0.9,
        strokeWeight: 4,
        map
      });
      routeLinesRef.current = [line];
      onRouteInfo({ distanceText: estDistLabel, durationText: `~${estMins} mins` });
    };

    if (routesLib?.Route?.computeRoutes && distKm <= 80) {
      routesLib.Route.computeRoutes({
        origin,
        destination,
        travelMode: routesLib.TravelMode?.DRIVING || 'DRIVING',
        fields: ['path', 'distanceMeters', 'durationMillis']
      })
        .then((res: any) => {
          if (cancelled) return;
          const r = res?.routes?.[0];
          if (r && r.path && r.path.length > 0) {
            clearLines();
            const polylines = r.createPolylines({
              polylineOptions: {
                strokeColor,
                strokeOpacity: 0.95,
                strokeWeight: 5
              }
            });
            polylines.forEach((p: any) => p.setMap(map));
            routeLinesRef.current = polylines;

            const dMeters = Number(r.distanceMeters || 0);
            const durSec = Number(r.durationMillis || 0) / 1000;
            onRouteInfo({
              distanceText:
                dMeters > 0
                  ? dMeters < 1000
                    ? `${Math.round(dMeters)} m`
                    : `${(dMeters / 1000).toFixed(1)} km`
                  : estDistLabel,
              durationText: durSec > 0 ? `~${Math.max(1, Math.round(durSec / 60))} mins` : `~${estMins} mins`
            });
          } else {
            drawStraightFallback();
          }
        })
        .catch((err: any) => {
          const msg = String(err?.message || err || '');
          if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('OVER_QUERY_LIMIT') || msg.includes('429')) {
            window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          }
          drawStraightFallback();
        });
    } else {
      drawStraightFallback();
    }

    return () => {
      cancelled = true;
    };
  }, [
    map,
    routesLib,
    showDirections,
    isNight,
    center.lat,
    center.lng,
    activeHazard?.id,
    activeHazard?.lat,
    activeHazard?.lng
  ]);

  useEffect(() => {
    if (!map || !activeHazard) return;
    if (showDirections && (window as any).google?.maps?.LatLngBounds) {
      const distKm = calculateDistanceKm(center.lat, center.lng, activeHazard.lat, activeHazard.lng);
      if (distKm <= 30) {
        const bounds = new (window as any).google.maps.LatLngBounds();
        bounds.extend(center);
        bounds.extend({ lat: activeHazard.lat, lng: activeHazard.lng });
        map.fitBounds(bounds, { top: 48, right: 48, bottom: 48, left: 48 });
        return;
      }
    }
    map.panTo({ lat: activeHazard.lat, lng: activeHazard.lng });
  }, [map, activeHazard?.id, showDirections]);

  useEffect(() => {
    if (!map || recenterNonce === 0) return;
    map.panTo(center);
    map.setZoom(14);
  }, [map, recenterNonce, center]);

  useEffect(() => {
    return () => {
      routeLinesRef.current.forEach((l) => l.setMap(null));
      routeLinesRef.current = [];
    };
  }, []);

  return null;
};

const HazardGoogleMarker: React.FC<{
  hazard: CivicHazardLocation;
  isSelected: boolean;
  onSelect: (hazard: CivicHazardLocation, marker: any) => void;
}> = ({ hazard, isSelected, onSelect }) => {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const lifecycle = getHazardLifecycleStatus(hazard);
  const isResolved = hazard.status === 'resolved';
  const pinColor = isResolved
    ? '#10B981'
    : lifecycle.label === 'Escalated'
    ? hazard.escalationDay >= 7
      ? '#DC2626'
      : '#EA580C'
    : lifecycle.label === 'In Progress'
    ? '#2563EB'
    : hazard.riskLevel === 'High'
    ? '#EF4444'
    : '#F59E0B';

  return (
    <AdvancedMarker
      ref={markerRef}
      position={{ lat: hazard.lat, lng: hazard.lng }}
      zIndex={isSelected ? 500 : 100}
      onClick={() => onSelect(hazard, marker)}
    >
      <div className="flex flex-col items-center cursor-pointer select-none">
        <div
          style={{ backgroundColor: lifecycle.badgeBg, color: lifecycle.badgeText }}
          className={`px-2 py-0.5 rounded-full text-[8.5px] font-black uppercase tracking-tight border border-white shadow-md whitespace-nowrap mb-0.5 transition-transform ${
            isSelected ? 'scale-110' : ''
          }`}
        >
          {lifecycle.icon} {lifecycle.label}
          {lifecycle.label === 'Escalated' ? ` (D${hazard.escalationDay})` : ''}
        </div>
        <div
          style={{ backgroundColor: pinColor }}
          className={`w-7 h-7 rounded-full border-2 border-white shadow-lg flex items-center justify-center text-white text-xs font-black transition-transform ${
            isSelected ? 'scale-120' : ''
          }`}
        >
          {isResolved ? '✓' : '!'}
        </div>
      </div>
    </AdvancedMarker>
  );
};

// Leaflet Fallback Map (supports Streets, Satellite, Hybrid, and Night dark tiles + night satellite filter + directions polyline)
const LeafletHazardFallback: React.FC<{
  hazards: CivicHazardLocation[];
  selectedHazard: CivicHazardLocation | null;
  portalMode: 'customer' | 'worker';
  mapType: 'roadmap' | 'satellite' | 'hybrid';
  isNight: boolean;
  showRadius: boolean;
  showDirections: boolean;
  centerLat: number;
  centerLng: number;
  height: string;
  recenterNonce: number;
  onSelectHazard: (h: CivicHazardLocation) => void;
}> = ({
  hazards,
  selectedHazard,
  portalMode,
  mapType,
  isNight,
  showRadius,
  showDirections,
  centerLat,
  centerLng,
  height,
  recenterNonce,
  onSelectHazard
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const labelLayerRef = useRef<L.TileLayer | null>(null);
  const radiusCircleRef = useRef<L.Circle | null>(null);
  const userMarkerRef = useRef<L.CircleMarker | null>(null);
  const routeLineRef = useRef<L.Polyline | null>(null);
  const markersRef = useRef<{ [id: string]: L.Marker }>({});

  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container) return;
    if ((container as any)._leaflet_id && !mapInstanceRef.current) {
      delete (container as any)._leaflet_id;
      container.innerHTML = '';
    }
    const map = L.map(container, {
      center: [centerLat, centerLng],
      zoom: 14,
      zoomControl: false,
      attributionControl: false
    });

    const GridFallbackLayer = L.GridLayer.extend({
      createTile() {
        const tile = document.createElement('canvas');
        const size = this.getTileSize();
        tile.width = size.x;
        tile.height = size.y;
        const ctx = tile.getContext('2d');
        if (ctx) {
          ctx.fillStyle = isNight ? '#0f172a' : '#F1F5F9';
          ctx.fillRect(0, 0, size.x, size.y);
        }
        return tile;
      }
    });
    new (GridFallbackLayer as any)({ zIndex: 1, maxZoom: 19 }).addTo(map);
    L.control.zoom({ position: 'topright' }).addTo(map);
    radiusCircleRef.current = L.circle([centerLat, centerLng], {
      radius: 1500,
      color: '#2563EB',
      fillColor: '#3B82F6',
      fillOpacity: 0.07,
      weight: 1.5,
      dashArray: '5, 8'
    }).addTo(map);

    userMarkerRef.current = L.circleMarker([centerLat, centerLng], {
      radius: 7,
      color: '#FFFFFF',
      weight: 2.5,
      fillColor: '#2563EB',
      fillOpacity: 1
    }).addTo(map);

    mapInstanceRef.current = map;
    const invalidate = () => {
      try {
        map.invalidateSize({ animate: false });
      } catch {}
    };
    const t1 = setTimeout(invalidate, 150);
    const t2 = setTimeout(invalidate, 500);
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => invalidate());
      observer.observe(container);
    }

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      observer?.disconnect();
      (Object.values(markersRef.current) as L.Marker[]).forEach((m) => {
        try {
          m.remove();
        } catch {}
      });
      markersRef.current = {};
      try {
        map.stop();
        map.off();
        map.remove();
      } catch {}
      mapInstanceRef.current = null;
      if (container) delete (container as any)._leaflet_id;
    };
  }, []);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    if (tileLayerRef.current) tileLayerRef.current.remove();
    if (labelLayerRef.current) {
      labelLayerRef.current.remove();
      labelLayerRef.current = null;
    }

    const tileUrl =
      mapType === 'satellite' || mapType === 'hybrid'
        ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
        : isNight
        ? 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
        : 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';

    tileLayerRef.current = L.tileLayer(tileUrl, { maxZoom: 19, zIndex: 2 }).addTo(map);

    if (mapType === 'hybrid') {
      labelLayerRef.current = L.tileLayer(
        'https://{s}.basemaps.cartocdn.com/rastertiles/voyager_only_labels/{z}/{x}/{y}{r}.png',
        { maxZoom: 19, zIndex: 3 }
      ).addTo(map);
    }
  }, [mapType, isNight]);

  useEffect(() => {
    if (radiusCircleRef.current) {
      radiusCircleRef.current.setLatLng([centerLat, centerLng]);
      radiusCircleRef.current.setStyle(
        showRadius ? { opacity: 1, fillOpacity: 0.08 } : { opacity: 0, fillOpacity: 0 }
      );
    }
    if (userMarkerRef.current) {
      userMarkerRef.current.setLatLng([centerLat, centerLng]);
    }
  }, [showRadius, centerLat, centerLng]);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    if (routeLineRef.current) {
      routeLineRef.current.remove();
      routeLineRef.current = null;
    }
    if (showDirections && selectedHazard) {
      routeLineRef.current = L.polyline(
        [
          [centerLat, centerLng],
          [selectedHazard.lat, selectedHazard.lng]
        ],
        {
          color: isNight ? '#38BDF8' : '#2563EB',
          weight: 4,
          opacity: 0.9,
          dashArray: '8, 6'
        }
      ).addTo(map);
    }
  }, [showDirections, selectedHazard?.id, selectedHazard?.lat, selectedHazard?.lng, centerLat, centerLng, isNight]);

  useEffect(() => {
    if (mapInstanceRef.current && recenterNonce > 0) {
      try {
        mapInstanceRef.current.setView([centerLat, centerLng], 14, { animate: false });
      } catch {}
    }
  }, [recenterNonce, centerLat, centerLng]);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    (Object.values(markersRef.current) as L.Marker[]).forEach((m) => {
      try {
        m.remove();
      } catch {}
    });
    markersRef.current = {};
    hazards.forEach((hazard) => {
      const lifecycle = getHazardLifecycleStatus(hazard);
      const isResolved = hazard.status === 'resolved';
      const pinColor = isResolved ? '#10B981' : lifecycle.badgeBg;
      const icon = L.divIcon({
        className: 'custom-hazard-pin-container',
        iconSize: [100, 44],
        iconAnchor: [50, 44],
        html: `<div style="display:flex;flex-direction:column;align-items:center;"><span style="background:${lifecycle.badgeBg};color:#fff;font-size:8px;font-weight:900;padding:1px 6px;border-radius:9999px;border:1px solid #fff;white-space:nowrap;">${lifecycle.icon} ${lifecycle.label}</span><div style="width:24px;height:24px;border-radius:9999px;background:${pinColor};border:2px solid #fff;color:#fff;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:11px;">${isResolved ? '✓' : '!'}</div></div>`
      });
      const marker = L.marker([hazard.lat, hazard.lng], { icon }).addTo(map);
      marker.bindPopup(`<strong>${hazard.title}</strong><br/>${hazard.location} (${hazard.ticketId}) • ${portalMode === 'worker' ? `₹${hazard.payoutRupees || 650}` : lifecycle.label}`);
      marker.on('click', () => onSelectHazard(hazard));
      markersRef.current[hazard.id] = marker;
    });
  }, [hazards, portalMode, selectedHazard?.id]);

  const isNightSat = isNight && (mapType === 'satellite' || mapType === 'hybrid');

  return (
    <div
      ref={mapContainerRef}
      style={{ height, minHeight: height, width: '100%' }}
      className={`relative z-0 isolate ${isNight ? 'bg-slate-950' : 'bg-slate-100'} ${
        isNightSat ? 'saarthi-night-sat' : ''
      }`}
    />
  );
};

export const CivicHazardMiniMap: React.FC<CivicHazardMiniMapProps> = ({
  hazards = DEFAULT_HAZARDS,
  activeHazardId,
  onSelectHazard,
  onClaimTask,
  portalMode,
  height = '265px',
  userLocation,
  onRequestGpsLocation
}) => {
  const [filter, setFilter] = useState<'all' | 'escalated' | 'in_progress' | 'resolved' | 'reported' | 'high'>('all');
  const [mapType, setMapType] = useState<'roadmap' | 'satellite' | 'hybrid'>('roadmap');
  const [isNight, setIsNight] = useState<boolean>(false);
  const [showRadius, setShowRadius] = useState<boolean>(true);
  const [showTraffic, setShowTraffic] = useState<boolean>(false);
  const [showDirections, setShowDirections] = useState<boolean>(true);
  const { apiKey: googleMapsApiKey, isResolving: isResolvingMapsKey } = useGoogleMapsApiKey();
  const [routeInfo, setRouteInfo] = useState<{ distanceText: string; durationText: string } | null>(null);
  const [useFallbackMap, setUseFallbackMap] = useState<boolean>(() => !getInitialGoogleMapsApiKey());
  const [isMapReady, setIsMapReady] = useState<boolean>(false);
  const [mapRetryKey, setMapRetryKey] = useState<number>(0);
  const [mapFallbackReason, setMapFallbackReason] = useState<string | null>(null);
  const [recenterNonce, setRecenterNonce] = useState<number>(0);
  const [isLocating, setIsLocating] = useState<boolean>(false);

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
          setMapFallbackReason('Map tiles timed out — fallback active');
          setUseFallbackMap(true);
        }
        return ready;
      });
    }, 14000);
    return () => clearTimeout(timer);
  }, [googleMapsApiKey, useFallbackMap, isMapReady, mapRetryKey]);

  const [localGps, setLocalGps] = useState<{ lat: number; lng: number; area?: string }>(() => {
    if (userLocation?.lat && userLocation?.lng) {
      return userLocation;
    }
    const saved = getSavedRealLocation();
    if (saved?.lat && saved?.lng) {
      return { lat: saved.lat, lng: saved.lng, area: saved.area || saved.city };
    }
    return { lat: DEFAULT_BASE_LAT, lng: DEFAULT_BASE_LNG, area: 'Mayur Vihar 110091' };
  });

  useEffect(() => {
    if (userLocation?.lat && userLocation?.lng) {
      setLocalGps(userLocation);
    }
  }, [userLocation?.lat, userLocation?.lng, userLocation?.area]);

  const centerLat = localGps.lat;
  const centerLng = localGps.lng;

  // Re-anchor baseline preset hazards around user's real GPS if user is outside Delhi NCR (>25km)
  const localizedHazards = useMemo(() => {
    const distFromDefaultKm = calculateDistanceKm(centerLat, centerLng, DEFAULT_BASE_LAT, DEFAULT_BASE_LNG);
    if (distFromDefaultKm <= 25) return hazards;
    const areaName = localGps.area || 'Your Neighborhood';
    return hazards.map((h) => {
      if (!DEFAULT_HAZARD_IDS.has(h.id)) return h;
      return {
        ...h,
        lat: Number((centerLat + (h.lat - DEFAULT_BASE_LAT)).toFixed(6)),
        lng: Number((centerLng + (h.lng - DEFAULT_BASE_LNG)).toFixed(6)),
        location: h.location.includes(areaName) ? h.location : `${areaName} • Sector Zone`
      };
    });
  }, [hazards, centerLat, centerLng, localGps.area]);

  const [selectedHazardIdState, setSelectedHazardIdState] = useState<string | undefined>(
    activeHazardId || hazards[0]?.id
  );
  const [infoAnchor, setInfoAnchor] = useState<any>(null);
  const [isInfoOpen, setIsInfoOpen] = useState<boolean>(false);

  useEffect(() => {
    if (activeHazardId) setSelectedHazardIdState(activeHazardId);
  }, [activeHazardId]);

  const selectedHazard = useMemo(() => {
    return (
      localizedHazards.find((h) => h.id === selectedHazardIdState) ||
      localizedHazards[0] ||
      null
    );
  }, [localizedHazards, selectedHazardIdState]);

  useEffect(() => {
    const handleFailure = () => setUseFallbackMap(true);
    window.addEventListener('gmp-invalid-key', handleFailure);
    window.addEventListener('gmp-quota-exceeded', handleFailure);
    return () => {
      window.removeEventListener('gmp-invalid-key', handleFailure);
      window.removeEventListener('gmp-quota-exceeded', handleFailure);
    };
  }, []);

  const filteredHazards = useMemo(() => {
    return localizedHazards.filter((h) => {
      const lifecycle = getHazardLifecycleStatus(h);
      if (filter === 'escalated') return lifecycle.label === 'Escalated';
      if (filter === 'in_progress') return lifecycle.label === 'In Progress';
      if (filter === 'resolved') return lifecycle.label === 'Resolved';
      if (filter === 'reported') return lifecycle.label === 'Reported';
      if (filter === 'high') return h.riskLevel === 'High';
      return true;
    });
  }, [localizedHazards, filter]);

  const handleUseMyGps = async () => {
    setIsLocating(true);
    try {
      onRequestGpsLocation?.();
      const realLoc = await getLiveGPSLocation();
      setLocalGps({
        lat: realLoc.lat,
        lng: realLoc.lng,
        area: realLoc.area || realLoc.city || 'My Live GPS'
      });
      setRecenterNonce((n) => n + 1);
    } catch {
      setRecenterNonce((n) => n + 1);
    } finally {
      setIsLocating(false);
    }
  };

  const selectedLifecycle = selectedHazard ? getHazardLifecycleStatus(selectedHazard) : null;
  const fallbackDistKm = selectedHazard
    ? calculateDistanceKm(centerLat, centerLng, selectedHazard.lat, selectedHazard.lng)
    : 0;
  const displayDistance =
    routeInfo?.distanceText ||
    (fallbackDistKm < 1
      ? `${Math.max(50, Math.round(fallbackDistKm * 1000))} m`
      : `${fallbackDistKm.toFixed(1)} km`);
  const displayEta =
    routeInfo?.durationText || `~${Math.max(2, Math.round((fallbackDistKm / 24) * 60))} mins`;

  const directionsHref = selectedHazard
    ? `https://www.google.com/maps/dir/?api=1&origin=${centerLat},${centerLng}&destination=${selectedHazard.lat},${selectedHazard.lng}&travelmode=driving`
    : undefined;

  return (
    <div className="space-y-2 w-full">
      {/* Mini-Map Header & Lifecycle Status Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-xs">
        <div className="flex items-center gap-1.5">
          <MapPin size={14} className="text-red-600 animate-bounce" />
          <span className="font-black text-slate-900 text-[11px] uppercase tracking-wider">
            Civic Hazard Google Map
          </span>
          <span className="bg-slate-200 text-slate-800 text-[9px] font-black px-1.5 py-0.2 rounded-md font-mono">
            {filteredHazards.length} Pins
          </span>
        </div>

        {/* Lifecycle Status Filter Pills */}
        <div className="flex items-center gap-1 overflow-x-auto text-[10px] font-bold pb-0.5">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`px-2 py-0.5 rounded-lg transition-all cursor-pointer ${
              filter === 'all' ? 'bg-[#0F172A] text-white shadow-2xs' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            All ({localizedHazards.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('escalated')}
            className={`px-2 py-0.5 rounded-lg transition-all cursor-pointer ${
              filter === 'escalated' ? 'bg-red-600 text-white shadow-2xs' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            🚨 Escalated ({localizedHazards.filter((h) => h.status === 'escalated' || h.escalationDay >= 3).length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('in_progress')}
            className={`px-2 py-0.5 rounded-lg transition-all cursor-pointer ${
              filter === 'in_progress' ? 'bg-blue-600 text-white shadow-2xs' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            ⚡ In Progress ({localizedHazards.filter((h) => h.status === 'in_progress' || h.status === 'assigned').length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('resolved')}
            className={`px-2 py-0.5 rounded-lg transition-all cursor-pointer ${
              filter === 'resolved' ? 'bg-emerald-700 text-white shadow-2xs' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            ✓ Resolved ({localizedHazards.filter((h) => h.status === 'resolved').length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('reported')}
            className={`px-2 py-0.5 rounded-lg transition-all cursor-pointer ${
              filter === 'reported' ? 'bg-slate-700 text-white shadow-2xs' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            📋 Reported ({localizedHazards.filter((h) => h.status === 'reported' && h.escalationDay < 3).length})
          </button>
        </div>
      </div>

      {/* Interactive Map Card with Dedicated View Controls + Map Canvas */}
      <div
        className={`w-full shrink-0 rounded-2xl overflow-hidden border shadow-md flex flex-col ${
          isNight ? 'border-slate-700 bg-slate-950' : 'border-slate-200 bg-white'
        }`}
      >
        {/* Dedicated Map View Control Bar (Map / Satellite / Hybrid / Night + Traffic + Route + Radius) */}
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
              onClick={() => setMapType('roadmap')}
              className={`px-2 py-0.5 rounded-lg text-[10px] font-black flex items-center gap-1 cursor-pointer transition-all ${
                mapType === 'roadmap'
                  ? 'bg-blue-600 text-white shadow-2xs'
                  : isNight
                  ? 'text-slate-300 hover:text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
              title="Streets Map View"
            >
              <Sun size={10} />
              <span>Map</span>
            </button>
            <button
              type="button"
              onClick={() => setMapType('satellite')}
              className={`px-2 py-0.5 rounded-lg text-[10px] font-black flex items-center gap-1 cursor-pointer transition-all ${
                mapType === 'satellite'
                  ? 'bg-emerald-600 text-white shadow-2xs'
                  : isNight
                  ? 'text-slate-300 hover:text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
              title="Satellite View"
            >
              <Satellite size={10} />
              <span>Satellite</span>
            </button>
            <button
              type="button"
              onClick={() => setMapType('hybrid')}
              className={`px-2 py-0.5 rounded-lg text-[10px] font-black flex items-center gap-1 cursor-pointer transition-all ${
                mapType === 'hybrid'
                  ? 'bg-teal-600 text-white shadow-2xs'
                  : isNight
                  ? 'text-slate-300 hover:text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
              title="Hybrid Satellite + Labels"
            >
              <Layers size={10} />
              <span>Hybrid</span>
            </button>
          </div>

          <div className="flex items-center gap-1 flex-wrap">
            <button
              type="button"
              onClick={() => setIsNight((v) => !v)}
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
              title="Toggle Live Traffic Layer"
            >
              <Car size={10} />
              <span className="hidden sm:inline">Traffic</span>
            </button>

            <button
              type="button"
              onClick={() => setShowDirections((v) => !v)}
              className={`px-1.5 py-0.5 text-[10px] font-black rounded-lg border flex items-center gap-1 cursor-pointer transition-all ${
                showDirections
                  ? 'bg-blue-600 text-white border-blue-700'
                  : isNight
                  ? 'bg-slate-950 text-slate-200 border-slate-700 hover:bg-slate-800'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
              }`}
              title="Show GPS Directions Route Line"
            >
              <RouteIcon size={10} />
            </button>

            <button
              type="button"
              onClick={() => setShowRadius((prev) => !prev)}
              className={`px-1.5 py-0.5 text-[10px] font-bold rounded-lg border transition-all cursor-pointer ${
                showRadius
                  ? 'bg-emerald-600 text-white border-emerald-700'
                  : isNight
                  ? 'bg-slate-950 text-slate-200 border-slate-700 hover:bg-slate-800'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
              }`}
              title="Toggle 1.5km Sanitation Boundary Circle"
            >
              1.5km
            </button>
          </div>
        </div>

        {/* Map Canvas Container */}
        <div
          className={`relative w-full shrink-0 overflow-hidden group ${
            isNight ? 'bg-slate-950' : 'bg-slate-100'
          }`}
          style={{ height, minHeight: height, width: '100%' }}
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
          {googleMapsApiKey && !useFallbackMap ? (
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
                key={`${mapRetryKey}-${isNight ? 'night' : 'day'}`}
                mapId="DEMO_MAP_ID"
                colorScheme={isNight ? ColorScheme.DARK : ColorScheme.LIGHT}
                internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                defaultCenter={{ lat: centerLat, lng: centerLng }}
                defaultZoom={14}
                mapTypeId={mapType}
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
              <HazardGoogleMapController
                center={{ lat: centerLat, lng: centerLng }}
                showRadius={showRadius}
                showTraffic={showTraffic}
                showDirections={showDirections}
                isNight={isNight}
                activeHazard={selectedHazard}
                recenterNonce={recenterNonce}
                onRouteInfo={setRouteInfo}
                onMapFailure={() => setUseFallbackMap(true)}
              />

              {/* Live User GPS Beacon */}
              <AdvancedMarker
                position={{ lat: centerLat, lng: centerLng }}
                title={`Your GPS (${localGps.area || 'Live Zone'})`}
                zIndex={350}
              >
                <div className="relative w-7 h-7 flex items-center justify-center">
                  <div className="absolute w-7 h-7 rounded-full bg-blue-500/40 animate-ping" />
                  <div className="w-4 h-4 rounded-full bg-blue-600 border-2 border-white shadow-lg" />
                </div>
              </AdvancedMarker>

              {/* Filtered Hazard Pins */}
              {filteredHazards.map((hazard) => (
                <HazardGoogleMarker
                  key={hazard.id}
                  hazard={hazard}
                  isSelected={selectedHazard?.id === hazard.id}
                  onSelect={(h, marker) => {
                    setSelectedHazardIdState(h.id);
                    setInfoAnchor(marker);
                    setIsInfoOpen(true);
                    onSelectHazard?.(h);
                  }}
                />
              ))}

              {/* InfoWindow on Pin Click */}
              {isInfoOpen && infoAnchor && selectedHazard && selectedLifecycle && (
                <InfoWindow
                  anchor={infoAnchor}
                  pixelOffset={[0, -6]}
                  onCloseClick={() => setIsInfoOpen(false)}
                >
                  <div className="p-1 max-w-[235px] space-y-1.5 text-slate-900">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        style={{ backgroundColor: selectedLifecycle.badgeBg, color: selectedLifecycle.badgeText }}
                        className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full"
                      >
                        {selectedLifecycle.icon} {selectedLifecycle.label}
                      </span>
                      <span className="text-[10px] font-mono font-bold text-slate-500">
                        {displayDistance} • {displayEta}
                      </span>
                    </div>
                    <h4 className="text-xs font-extrabold leading-tight">{selectedHazard.title}</h4>
                    <p className="text-[10px] text-slate-600">
                      📍 {selectedHazard.location}
                    </p>
                    <div className="flex items-center gap-1.5 pt-0.5">
                      {portalMode === 'worker' && selectedHazard.status !== 'resolved' ? (
                        <button
                          type="button"
                          onClick={() => onClaimTask?.(selectedHazard)}
                          className="flex-1 py-1 px-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[10px] font-black uppercase cursor-pointer"
                        >
                          Claim (+₹{selectedHazard.payoutRupees || 650})
                        </button>
                      ) : (
                        <span className="text-[10px] font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2 py-1 flex-1">
                          SLA Day {selectedHazard.escalationDay}/7
                        </span>
                      )}
                      {directionsHref && (
                        <a
                          href={directionsHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="py-1 px-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-[10px] font-black flex items-center gap-1"
                        >
                          <Navigation size={10} />
                          <span>Go</span>
                        </a>
                      )}
                    </div>
                  </div>
                </InfoWindow>
              )}
            </GoogleMap>
          </APIProvider>
          ) : (
            <LeafletHazardFallback
              hazards={filteredHazards}
              selectedHazard={selectedHazard}
              portalMode={portalMode}
              mapType={mapType}
              isNight={isNight}
              showRadius={showRadius}
              showDirections={showDirections}
              centerLat={centerLat}
              centerLng={centerLng}
              height={height}
              recenterNonce={recenterNonce}
              onSelectHazard={(h) => {
                setSelectedHazardIdState(h.id);
                onSelectHazard?.(h);
              }}
            />
          )}

          {/* Floating Top Left Badge: Active GPS Zone */}
          <div className="absolute top-2.5 left-2.5 z-[450] flex items-center gap-1 flex-wrap pointer-events-none max-w-[65%]">
            <span
              className={`backdrop-blur-md text-[9px] font-mono px-2 py-1 rounded-xl shadow border flex items-center gap-1 pointer-events-auto truncate ${
                isNight
                  ? 'bg-slate-950/90 text-cyan-200 border-slate-700'
                  : 'bg-slate-900/90 text-white border-white/20'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
              <span className="truncate">{localGps.area || 'Your GPS'} • 1.5km</span>
            </span>
          </div>

          {/* Bottom Left Route Summary Pill */}
          {selectedHazard && showDirections && (
            <div
              className={`absolute bottom-2.5 left-2.5 z-[450] px-2.5 py-1 rounded-xl border shadow-md backdrop-blur-md flex items-center gap-2 text-[10px] font-bold ${
                isNight
                  ? 'bg-slate-950/90 text-cyan-200 border-slate-700'
                  : 'bg-white/95 text-slate-800 border-slate-200'
              }`}
            >
              <RouteIcon size={11} className={isNight ? 'text-cyan-400' : 'text-blue-600'} />
              <span>
                {displayDistance} • {displayEta}
              </span>
            </div>
          )}

          {/* Bottom Right GPS Locate + Recenter Buttons */}
          <div className="absolute bottom-2.5 right-2.5 z-[450] flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleUseMyGps}
              title="Snap to My Live GPS Location"
              className={`h-7 px-2 rounded-xl flex items-center justify-center gap-1 shadow-md border text-[9px] font-black cursor-pointer transition-transform active:scale-95 ${
                isNight
                  ? 'bg-slate-950/95 text-cyan-300 border-slate-700 hover:bg-slate-900'
                  : 'bg-white text-blue-700 border-slate-200 hover:bg-blue-50'
              }`}
            >
              <LocateFixed size={12} className={isLocating ? 'animate-spin' : ''} />
              <span>GPS</span>
            </button>
            <button
              type="button"
              onClick={() => setRecenterNonce((n) => n + 1)}
              title="Recenter Map"
              className={`w-7 h-7 rounded-xl flex items-center justify-center shadow-md border transition-transform active:scale-90 cursor-pointer ${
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

      {/* Selected Hazard Spotlight Card below the Map with Directions & Lifecycle Progress */}
      {selectedHazard && selectedLifecycle && (
        <div
          className={`p-3.5 rounded-2xl border text-xs transition-all space-y-2.5 ${
            selectedHazard.status === 'resolved'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
              : selectedLifecycle.label === 'Escalated'
              ? 'bg-red-50/90 border-red-200 text-red-950'
              : selectedLifecycle.label === 'In Progress'
              ? 'bg-blue-50/90 border-blue-200 text-blue-950'
              : 'bg-slate-50 border-slate-200 text-slate-900'
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <img
                src={selectedHazard.imageUrl}
                alt={selectedHazard.title}
                className="w-12 h-12 rounded-xl object-cover border border-white/80 shadow-xs flex-shrink-0"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span
                    style={{ backgroundColor: selectedLifecycle.badgeBg, color: selectedLifecycle.badgeText }}
                    className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full flex items-center gap-1 shadow-2xs"
                  >
                    <span>{selectedLifecycle.icon}</span>
                    <span>Status: {selectedLifecycle.label}</span>
                  </span>
                  <span className="text-[9px] font-bold bg-white/80 text-slate-700 px-1.5 py-0.2 rounded border">
                    {displayDistance} • {displayEta}
                  </span>
                  <span className="font-mono text-[10px] text-slate-500 font-bold">
                    {selectedHazard.ticketId}
                  </span>
                </div>
                <h5 className="font-extrabold text-slate-900 text-xs mt-1 truncate">{selectedHazard.title}</h5>
                <p className="text-[10px] text-slate-600 truncate">
                  📍 {selectedHazard.location}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-auto flex-shrink-0">
              {directionsHref && (
                <a
                  href={directionsHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-1.5 px-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-[11px] font-black flex items-center gap-1 shadow-xs"
                  title="Open accurate turn-by-turn directions from your GPS"
                >
                  <Navigation size={11} />
                  <span>Directions</span>
                  <ExternalLink size={10} />
                </a>
              )}
              {portalMode === 'worker' ? (
                selectedHazard.status === 'resolved' ? (
                  <span className="text-[10px] font-black text-emerald-800 bg-emerald-100 px-2.5 py-1 rounded-xl flex items-center gap-1">
                    <CheckCircle2 size={12} /> Cleaned Up ✓
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => onClaimTask?.(selectedHazard)}
                    className="py-1.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1 shadow-sm active:scale-95 transition-all cursor-pointer"
                  >
                    <IndianRupee size={12} />
                    <span>Claim (+₹{selectedHazard.payoutRupees || 650})</span>
                  </button>
                )
              ) : (
                <div className="text-right">
                  <span className="text-[10px] font-bold text-slate-500 block">Swachhata SLA:</span>
                  <span
                    className={`text-xs font-black font-mono ${
                      selectedHazard.escalationDay >= 7 ? 'text-red-700' : 'text-amber-700'
                    }`}
                  >
                    Day {selectedHazard.escalationDay} / 7
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="pt-2 border-t border-slate-200/70">
            <div className="flex items-center justify-between text-[9px] font-bold text-slate-500 mb-1">
              <span className="uppercase tracking-wider">Hazard Lifecycle:</span>
              <span className="font-semibold text-slate-700">{selectedLifecycle.detail}</span>
            </div>
            <div className="grid grid-cols-4 gap-1 text-center text-[8.5px] font-extrabold uppercase">
              <div
                className={`p-1 rounded-lg border transition-all ${
                  selectedHazard.status !== 'resolved' &&
                  (selectedLifecycle.label === 'Reported' ||
                    selectedLifecycle.label === 'Escalated' ||
                    selectedLifecycle.label === 'In Progress')
                    ? 'bg-slate-800 text-white border-slate-900'
                    : 'bg-white/60 text-slate-400 border-slate-200'
                }`}
              >
                1. Filed (D0)
              </div>
              <div
                className={`p-1 rounded-lg border transition-all ${
                  selectedLifecycle.label === 'Escalated'
                    ? 'bg-red-600 text-white border-red-700'
                    : selectedHazard.status === 'resolved'
                    ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                    : 'bg-white/60 text-slate-400 border-slate-200'
                }`}
              >
                2. Escalated (D{selectedHazard.escalationDay || 3})
              </div>
              <div
                className={`p-1 rounded-lg border transition-all ${
                  selectedLifecycle.label === 'In Progress'
                    ? 'bg-blue-600 text-white border-blue-700'
                    : selectedHazard.status === 'resolved'
                    ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                    : 'bg-white/60 text-slate-400 border-slate-200'
                }`}
              >
                3. In Progress
              </div>
              <div
                className={`p-1 rounded-lg border transition-all ${
                  selectedHazard.status === 'resolved'
                    ? 'bg-emerald-600 text-white border-emerald-700'
                    : 'bg-white/60 text-slate-400 border-slate-200'
                }`}
              >
                4. Resolved ✓
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CivicHazardMiniMap;
