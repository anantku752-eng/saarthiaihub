import React, { useState, useEffect, useRef } from 'react';
import { APIProvider, Map, AdvancedMarker, InfoWindow, ColorScheme, useMap, useMapsLibrary, useApiLoadingStatus, APILoadingStatus } from '@vis.gl/react-google-maps';
import { 
  Navigation, 
  MapPin, 
  Search, 
  Star, 
  Bike, 
  BadgeCheck, 
  Crosshair,
  Loader2,
  Gift,
  Maximize2,
  Minimize2,
  Crown,
  Briefcase,
  Phone,
  CheckCircle2,
  Truck,
  Bell,
  Check,
  Globe,
  Clock,
  Radio,
  Layers,
  Sparkles,
  AlertTriangle,
  Compass,
  ArrowRight,
  RefreshCw,
  Users,
  UserCheck,
  Zap,
  Database,
  WifiOff,
  Volume2,
  Satellite,
  Mountain,
  Map as MapIcon,
  LocateFixed,
  Play,
  Pause,
  Route as RouteIcon,
  Car,
  Store,
  Moon,
  Sun,
  ExternalLink
} from 'lucide-react';
import { Worker, UserLocation, BookingRecord, Job, DumpTruck } from '../types';
import { getLiveGPSLocation, reverseGeocode, calculateDistanceKm, DEFAULT_LOCATIONS } from '../services/locationService';
import { INDIA_CITY_HUBS, CityHub, PAN_INDIA_DUMP_TRUCKS } from '../services/indiaWorkersData';
import { offlineMapCache, CachedMapSegment, CachedRouteRecord } from '../services/offlineMapCache';
import { soundService } from '../services/soundService';
import FallbackInteractiveMap, { MapModeType, MapThemeType, LiveBookingWorkerPin } from './FallbackInteractiveMap';
import { CustomerMapBooking, generatePeopleBookings } from '../services/mapWorkService';
export type { CustomerMapBooking };
import {
  trackingSocket,
  resolveRoadRoute,
  splitRouteAroundWorker,
  buildStreetGridRoute,
  generateVariedWorkerOrigin,
  extractGoogleRoutePath,
  densifyRoutePath,
  haversineMeters,
  makeRouteKey,
  WorkerRouteTelemetry,
  LatLngPoint
} from '../services/trackingSocketService';
import {
  useGoogleMapsApiKey,
  getInitialGoogleMapsApiKey,
  dispatchGoogleMapsError
} from '../services/googleMapsConfig';

// API Key provisioned via Google Maps Platform integration (injected via Vite .env)
export const GOOGLE_MAPS_API_KEY: string = getInitialGoogleMapsApiKey();

interface LiveMapExplorerProps {
  workers: Worker[];
  jobs?: Job[];
  role?: 'worker' | 'customer';
  customerLocation: UserLocation;
  onUpdateLocation: (newLocation: UserLocation) => void;
  onSelectWorkerToBook: (worker: Worker) => void;
  activeBooking?: BookingRecord | null;
  onOpenLiveTracker?: () => void;
  onOpenCouponCorner?: () => void;
  onAcceptJobFromMap?: (job: Job) => void;
  onAcceptBookingFromMap?: (booking: CustomerMapBooking) => void;
}

const DEFAULT_MAP_JOBS: Job[] = [
  {
    id: 'j1',
    title: 'Main Line Leakage & Faucet Repair',
    description: 'Urgent water tank pipe burst in hall. Need immediate pipe fitting.',
    category: 'plumbing',
    status: 'pending',
    isEmergency: true,
    location: 'Gokhale Road, Dadar West, Mumbai - 400028',
    coordinates: { lat: 19.0215, lng: 72.8435 },
    price: 1530,
    customerName: 'Rohan Sharma',
    customerPhone: '+91 98201 11223'
  },
  {
    id: 'j2',
    title: 'MCB Switchboard Sparking',
    description: 'Kitchen circuit tripping repeatedly. Need heavy-duty MCB replacement.',
    category: 'electrical',
    status: 'pending',
    isEmergency: true,
    location: 'Parijat CHS, Shivaji Park, Dadar, Mumbai - 400028',
    coordinates: { lat: 19.0265, lng: 72.8390 },
    price: 850,
    customerName: 'Anjali Gupta',
    customerPhone: '+91 98204 55441'
  },
  {
    id: 'j3',
    title: 'Split AC Gas Refill & Jet Service',
    description: '3 Split AC units deep servicing and cooling check.',
    category: 'ac_repair',
    status: 'pending',
    isEmergency: false,
    location: 'Worli Sea Face, Bldg 14, Mumbai - 400018',
    coordinates: { lat: 19.0095, lng: 72.8180 },
    price: 2100,
    customerName: 'Sunita Rao',
    customerPhone: '+91 98190 77889'
  },
  {
    id: 'j4',
    title: 'Modular Kitchen Hinge & Lock Work',
    description: 'Need carpenter for final cabinet alignment and door lock fitting.',
    category: 'carpentry',
    status: 'pending',
    isEmergency: false,
    location: 'Prabhadevi Temple Road, Mumbai - 400025',
    coordinates: { lat: 19.0145, lng: 72.8310 },
    price: 1400,
    customerName: 'Kabir Singh',
    customerPhone: '+91 98332 99001'
  }
];

function calculateDistanceMeters(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371e3;
  const p1 = (lat1 * Math.PI) / 180;
  const p2 = (lat2 * Math.PI) / 180;
  const dp = ((lat2 - lat1) * Math.PI) / 180;
  const dl = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(dp / 2) * Math.sin(dp / 2) +
    Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) * Math.sin(dl / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

// Deterministic ~300m coordinate fuzzing so public artisan/worker residential addresses stay private
function fuzzPublicCoord(lat: number, lng: number, seedId: string): { lat: number; lng: number } {
  let hash = 0;
  for (let i = 0; i < seedId.length; i++) {
    hash = (hash * 31 + seedId.charCodeAt(i)) | 0;
  }
  const latOffset = (((hash % 200) - 100) / 100) * 0.0027;
  const lngOffset = ((((hash >> 8) % 200) - 100) / 100) * 0.0027;
  return { lat: lat + latOffset, lng: lng + lngOffset };
}

// Subcomponent to imperatively control Google Map Camera smoothly ONLY on deliberate actions
const MapCameraController: React.FC<{
  cameraTrigger: number;
  targetLocation: { lat: number; lng: number } | null;
  targetZoom?: number | null;
  fitBoundsCoords?: Array<{ lat: number; lng: number }> | null;
}> = ({ cameraTrigger, targetLocation, targetZoom, fitBoundsCoords }) => {
  const map = useMap();
  const latestTargetRef = useRef(targetLocation);
  const latestZoomRef = useRef(targetZoom);
  const latestBoundsRef = useRef(fitBoundsCoords);
  latestTargetRef.current = targetLocation;
  latestZoomRef.current = targetZoom;
  latestBoundsRef.current = fitBoundsCoords;

  useEffect(() => {
    if (!map) return;
    const gMaps = (window as any).google?.maps;
    const boundsCoords = latestBoundsRef.current;
    const loc = latestTargetRef.current;
    const zoom = latestZoomRef.current;
    if (boundsCoords && boundsCoords.length >= 2 && gMaps?.LatLngBounds) {
      const bounds = new gMaps.LatLngBounds();
      boundsCoords.forEach((pt) => bounds.extend(pt));
      map.fitBounds(bounds, { top: 140, bottom: 180, left: 60, right: 60 });
      return;
    }
    if (loc) {
      map.panTo(loc);
      if (zoom) map.setZoom(zoom);
    }
  }, [map, cameraTrigger]);
  return null;
};

// Subcomponent to manage Google Maps TrafficLayer, 1.5km Service Circle, and Road-Following Routes API Polylines
const GoogleMapLayersAndRoute: React.FC<{
  showTraffic: boolean;
  showRadius: boolean;
  customerLocation: { lat: number; lng: number };
  showTrackingRoute: boolean;
  workerPos: { lat: number; lng: number };
  routeOrigin?: { lat: number; lng: number };
  routeDestination?: { lat: number; lng: number };
  routePath?: LatLngPoint[];
  coveredRoutePath?: LatLngPoint[];
  onResolvedRoutePath?: (path: LatLngPoint[]) => void;
  onRouteMetrics?: (metrics: { distanceText: string; durationText: string }) => void;
  onLoadFailure?: () => void;
}> = ({
  showTraffic,
  showRadius,
  customerLocation,
  showTrackingRoute,
  workerPos,
  routeOrigin,
  routeDestination,
  routePath = [],
  coveredRoutePath = [],
  onResolvedRoutePath,
  onRouteMetrics,
  onLoadFailure
}) => {
  const map = useMap();
  const status = useApiLoadingStatus();
  const routesLib = useMapsLibrary('routes') as any;
  const trafficLayerRef = useRef<any>(null);
  const circleRef = useRef<any>(null);
  const routeLinesRef = useRef<any[]>([]);
  const lastFetchedRouteKeyRef = useRef<string>('');

  useEffect(() => {
    if (status === APILoadingStatus.AUTH_FAILURE) {
      dispatchGoogleMapsError('AUTH_FAILURE');
      onLoadFailure?.();
    } else if (status === APILoadingStatus.FAILED) {
      onLoadFailure?.();
    }
  }, [status, onLoadFailure]);

  const dest = routeDestination || customerLocation;
  const orig = routeOrigin || workerPos;

  // Live Traffic Layer toggle
  useEffect(() => {
    const gMaps = (window as any).google?.maps;
    if (!map || !gMaps) return;
    if (showTraffic) {
      if (!trafficLayerRef.current && gMaps.TrafficLayer) {
        trafficLayerRef.current = new gMaps.TrafficLayer();
      }
      trafficLayerRef.current?.setMap(map);
    } else if (trafficLayerRef.current) {
      trafficLayerRef.current.setMap(null);
    }
    return () => {
      if (trafficLayerRef.current) {
        trafficLayerRef.current.setMap(null);
      }
    };
  }, [map, showTraffic]);

  // 1.5km Service Radius Circle
  useEffect(() => {
    const gMaps = (window as any).google?.maps;
    if (!map || !gMaps) return;
    if (circleRef.current) {
      circleRef.current.setMap(null);
      circleRef.current = null;
    }
    if (showRadius && gMaps.Circle) {
      circleRef.current = new gMaps.Circle({
        map,
        center: { lat: customerLocation.lat, lng: customerLocation.lng },
        radius: 1500,
        strokeColor: '#38bdf8',
        strokeOpacity: 0.6,
        strokeWeight: 1.5,
        fillColor: '#0ea5e9',
        fillOpacity: 0.08,
        clickable: false
      });
    }
    return () => {
      if (circleRef.current) {
        circleRef.current.setMap(null);
        circleRef.current = null;
      }
    };
  }, [map, showRadius, customerLocation.lat, customerLocation.lng]);

  // Fetch exact Google Maps Routes API road geometry once per origin->destination pair so worker follows real streets
  useEffect(() => {
    if (!showTrackingRoute || !routesLib?.Route?.computeRoutes) return;
    const routeKey = `${orig.lat.toFixed(4)},${orig.lng.toFixed(4)}->${dest.lat.toFixed(4)},${dest.lng.toFixed(4)}`;
    if (lastFetchedRouteKeyRef.current === routeKey) return;
    lastFetchedRouteKeyRef.current = routeKey;

    let cancelled = false;
    routesLib.Route.computeRoutes({
      origin: orig,
      destination: dest,
      travelMode: routesLib.TravelMode?.DRIVING || 'DRIVING',
      fields: ['durationMillis', 'distanceMeters', 'path', 'legs']
    })
      .then((res: any) => {
        if (cancelled) return;
        const primaryRoute = res?.routes?.[0];
        const rawPts = extractGoogleRoutePath(primaryRoute);
        if (rawPts.length >= 2) {
          const pts = densifyRoutePath(rawPts, 45);
          onResolvedRoutePath?.(pts);
          const meters = primaryRoute?.distanceMeters || 0;
          const mins = Math.max(1, Math.round((primaryRoute?.durationMillis || 60000) / 60000));
          onRouteMetrics?.({
            distanceText: meters >= 1000 ? `${(meters / 1000).toFixed(1)} km` : `${meters} m`,
            durationText: `~${mins} mins`
          });
        }
      })
      .catch((err: any) => {
        const msg = String(err?.message || err || '');
        if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('OVER_QUERY_LIMIT') || msg.includes('429') || msg.includes('Quota')) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [routesLib, showTrackingRoute, orig.lat, orig.lng, dest.lat, dest.lng]);

  // Render covered trail + remaining road route polylines smoothly as worker moves
  useEffect(() => {
    const gMaps = (window as any).google?.maps;
    if (!map || !gMaps?.Polyline) return;

    routeLinesRef.current.forEach((line) => line.setMap(null));
    routeLinesRef.current = [];

    if (!showTrackingRoute) return;

    const created: any[] = [];

    if (coveredRoutePath.length >= 2) {
      created.push(
        new gMaps.Polyline({
          path: coveredRoutePath,
          geodesic: true,
          strokeColor: '#10b981',
          strokeOpacity: 0.7,
          strokeWeight: 4,
          map
        })
      );
    }

    const activeLinePath =
      routePath.length >= 2 ? routePath : buildStreetGridRoute(workerPos, dest);

    created.push(
      new gMaps.Polyline({
        path: activeLinePath,
        geodesic: true,
        strokeColor: '#0ea5e9',
        strokeOpacity: 0.95,
        strokeWeight: 5,
        map
      })
    );

    routeLinesRef.current = created;

    return () => {
      routeLinesRef.current.forEach((line) => line.setMap(null));
      routeLinesRef.current = [];
    };
  }, [map, showTrackingRoute, routePath, coveredRoutePath, workerPos.lat, workerPos.lng, dest.lat, dest.lng]);

  return null;
};

export const LiveMapExplorer: React.FC<LiveMapExplorerProps> = ({
  workers,
  jobs = DEFAULT_MAP_JOBS,
  role = 'customer',
  customerLocation,
  onUpdateLocation,
  onSelectWorkerToBook,
  activeBooking,
  onOpenLiveTracker,
  onOpenCouponCorner,
  onAcceptJobFromMap,
  onAcceptBookingFromMap
}) => {
  // Multi-Party Map Mode: Includes dedicated 2-Way Live Location Tracking & Kala Bazaar Artisans
  const [mapPartyMode, setMapPartyMode] = useState<'live_tracking' | 'people_bookings' | 'customer_party' | 'worker_party' | 'dump_truck' | 'artisans_repairs'>(
    activeBooking ? 'live_tracking' : role === 'worker' ? 'worker_party' : 'customer_party'
  );
  const [bazaarArtisans, setBazaarArtisans] = useState<Array<{
    uid: string;
    artisanName: string;
    workshopName: string;
    city: string;
    craftCategories: string[];
    verifiedByAdmin: boolean;
    lat: number;
    lng: number;
    rating: number;
  }>>([]);
  const [selectedArtisanPin, setSelectedArtisanPin] = useState<any | null>(null);

  useEffect(() => {
    fetch('/api/bazaar/artisans')
      .then((res) => res.json())
      .then((data) => {
        if (data?.success && Array.isArray(data.artisans)) {
          setBazaarArtisans(data.artisans);
        }
      })
      .catch(() => {});
  }, []);

  // Google Maps Mode, Theme ('Midnight' / 'Clean Light') & Overlay Controls
  const [mapTypeId, setMapTypeId] = useState<MapModeType>('roadmap');
  const [mapTheme, setMapTheme] = useState<MapThemeType>('midnight');
  const [showTrafficLayer, setShowTrafficLayer] = useState<boolean>(false);
  const [is3DTilt, setIs3DTilt] = useState<boolean>(false);
  const [showServiceRadius, setShowServiceRadius] = useState<boolean>(true);
  const [showPanIndiaBar, setShowPanIndiaBar] = useState<boolean>(false);

  // 2-Way Live Location Tracking & Real-Time Route Socket State (Customer <-> Worker)
  const [trackingPerspective, setTrackingPerspective] = useState<'customer_tracks_worker' | 'worker_tracks_customer'>(
    role === 'worker' ? 'worker_tracks_customer' : 'customer_tracks_worker'
  );
  const [trackedWorkerId, setTrackedWorkerId] = useState<string>(
    activeBooking?.worker.id || workers[0]?.id || 'w1'
  );
  const [trackingSessionNonce, setTrackingSessionNonce] = useState<number>(1);
  const [trackedWorkerPos, setTrackedWorkerPos] = useState<{ lat: number; lng: number }>(() => {
    const candidate = activeBooking?.workerCurrentLocation;
    const staticWorkerPt = activeBooking?.worker?.location;
    const isSameAsStatic =
      candidate &&
      staticWorkerPt &&
      haversineMeters(candidate, staticWorkerPt) < 25;
    if (candidate?.lat && candidate?.lng && !isSameAsStatic) {
      return candidate;
    }
    return generateVariedWorkerOrigin(customerLocation, `${activeBooking?.id || workers[0]?.id || 'init-track'}-1`);
  });
  const [trackedBookingDestination, setTrackedBookingDestination] = useState<{ lat: number; lng: number; label: string } | null>(null);
  const [isSimulatingLiveMove, setIsSimulatingLiveMove] = useState<boolean>(true);
  const [isSharingLiveGps, setIsSharingLiveGps] = useState<boolean>(false);
  const [trackingCameraFocus, setTrackingCameraFocus] = useState<'fit' | 'worker' | 'customer'>('fit');
  const [trackedWorkerSpeed, setTrackedWorkerSpeed] = useState<number>(24);
  const [liveRouteMetrics, setLiveRouteMetrics] = useState<{ distanceText: string; durationText: string }>({
    distanceText: '1.3 km',
    durationText: '~5 mins'
  });

  // WebSocket / Subscription telemetry state for route-following workers (main tracker + CustomerMapBooking pins)
  const [isTrackingSocketConnected, setIsTrackingSocketConnected] = useState<boolean>(false);
  const [mainTrackTelemetry, setMainTrackTelemetry] = useState<WorkerRouteTelemetry | null>(null);
  const [bookingTelemetries, setBookingTelemetries] = useState<Record<string, WorkerRouteTelemetry>>({});

  // People & Their Live Bookings around Customer Location
  const [peopleBookings, setPeopleBookings] = useState<CustomerMapBooking[]>(() =>
    generatePeopleBookings(
      { lat: customerLocation.lat, lng: customerLocation.lng },
      customerLocation.area || 'Dadar West'
    )
  );
  const [selectedPersonBooking, setSelectedPersonBooking] = useState<CustomerMapBooking | null>(null);

  const activeTrackedWorker = activeBooking?.worker || workers.find((w) => w.id === trackedWorkerId) || workers[0];
  const mainTrackingRoomId = activeBooking?.id ? `booking-${activeBooking.id}` : `main-track-${activeTrackedWorker?.id || 'w1'}-${trackingSessionNonce}`;
  const activeTrackDest = trackedBookingDestination || {
    lat: customerLocation.lat,
    lng: customerLocation.lng,
    label: customerLocation.area || 'Service Location'
  };

  // Sync map view mode & tracking perspective when role changes
  useEffect(() => {
    if (role === 'worker') {
      setTrackingPerspective('worker_tracks_customer');
      if (mapPartyMode === 'customer_party') setMapPartyMode('worker_party');
    } else {
      setTrackingPerspective('customer_tracks_worker');
      if (mapPartyMode === 'worker_party') setMapPartyMode('customer_party');
    }
  }, [role]);

  // Diversify pickup origin whenever switching into live tracking or changing tracked worker/booking
  useEffect(() => {
    if (mapPartyMode === 'live_tracking' || activeBooking?.id) {
      setTrackingSessionNonce((n) => n + 1);
    }
  }, [mapPartyMode, trackedWorkerId, activeBooking?.id]);

  // Switch to Live Tracking automatically if an activeBooking becomes active
  useEffect(() => {
    if (activeBooking) {
      setTrackedWorkerId(activeBooking.worker.id);
      const candidate = activeBooking.workerCurrentLocation;
      const staticWorkerPt = activeBooking.worker.location;
      const isSameAsStatic =
        candidate &&
        staticWorkerPt &&
        haversineMeters(candidate, staticWorkerPt) < 25;
      if (candidate?.lat && candidate?.lng && !isSameAsStatic) {
        setTrackedWorkerPos(candidate);
      } else {
        setTrackedWorkerPos(
          generateVariedWorkerOrigin(customerLocation, `booking-${activeBooking.id}-${Date.now()}`, { forceFresh: true })
        );
      }
    }
  }, [activeBooking?.id]);

  // Monitor WebSocket connectivity for /api/tracking-ws
  useEffect(() => {
    return trackingSocket.onConnectionChange((connected) => {
      setIsTrackingSocketConnected(connected);
    });
  }, []);

  // Real-time WebSocket / Subscription for 2-Way Live Tracking (strictly follows road route)
  useEffect(() => {
    if (mapPartyMode !== 'live_tracking' || !activeTrackedWorker) return;

    const bookingOrigin = activeBooking?.workerCurrentLocation;
    const isBookingOriginStatic =
      bookingOrigin &&
      activeTrackedWorker.location &&
      haversineMeters(bookingOrigin, activeTrackedWorker.location) < 25;
    const isBookingOriginNearby =
      bookingOrigin &&
      !isBookingOriginStatic &&
      calculateDistanceKm(bookingOrigin.lat, bookingOrigin.lng, activeTrackDest.lat, activeTrackDest.lng) <= 30;
    const originPt = isBookingOriginNearby
      ? bookingOrigin!
      : generateVariedWorkerOrigin(activeTrackDest, mainTrackingRoomId);
    const destPt = { lat: activeTrackDest.lat, lng: activeTrackDest.lng };

    let cancelled = false;

    const unsubscribe = trackingSocket.subscribe(
      {
        bookingId: mainTrackingRoomId,
        workerId: activeTrackedWorker.id,
        workerName: activeTrackedWorker.name,
        origin: originPt,
        destination: destPt,
        route: buildStreetGridRoute(originPt, destPt),
        speedKmH: 26
      },
      (telemetry) => {
        if (cancelled) return;
        setMainTrackTelemetry(telemetry);
        setTrackedWorkerPos(telemetry.position);
        setTrackedWorkerSpeed(telemetry.speedKmH);
        const distLabel =
          telemetry.remainingMeters < 1000
            ? `${telemetry.remainingMeters} m`
            : `${(telemetry.remainingMeters / 1000).toFixed(1)} km`;
        setLiveRouteMetrics({
          distanceText: distLabel,
          durationText: telemetry.status === 'arrived' ? 'Arrived!' : `~${telemetry.etaMinutes} mins`
        });
      }
    );

    resolveRoadRoute(originPt, destPt).then((res) => {
      if (!cancelled && res.route.length >= 2) {
        trackingSocket.updateRoute(mainTrackingRoomId, res.route, false);
      }
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [
    mapPartyMode,
    mainTrackingRoomId,
    activeTrackedWorker?.id,
    activeTrackDest.lat,
    activeTrackDest.lng
  ]);

  // Real-time WebSocket / Subscription for CustomerMapBooking view (people_bookings + selectedPersonBooking)
  useEffect(() => {
    const activeBookingList: CustomerMapBooking[] = [];

    if (mapPartyMode === 'people_bookings') {
      peopleBookings.forEach((pb) => {
        if (pb.status === 'pro_assigned' || pb.status === 'in_progress') {
          activeBookingList.push(pb);
        }
      });
    }

    if (selectedPersonBooking && !activeBookingList.some((b) => b.id === selectedPersonBooking.id)) {
      activeBookingList.push(selectedPersonBooking);
    }

    if (activeBookingList.length === 0) return;

    let cancelled = false;
    const unsubs: Array<() => void> = [];

    activeBookingList.forEach((booking) => {
      const matchedWorker =
        workers.find((w) => w.id === booking.assignedWorkerId) ||
        workers.find((w) =>
          w.skills.some((s) => s.toLowerCase().includes(booking.serviceCategory.toLowerCase()))
        ) ||
        workers[0];

      const explicitStart = booking.workerStartLocation;
      const isOriginNearby =
        explicitStart &&
        calculateDistanceKm(explicitStart.lat, explicitStart.lng, booking.location.lat, booking.location.lng) <= 30;
      const originPt = isOriginNearby
        ? explicitStart!
        : generateVariedWorkerOrigin(booking.location, `cmb-origin-${booking.id}-${matchedWorker?.id || 'v'}`);

      const workerId = booking.assignedWorkerId || matchedWorker?.id || 'w1';
      const workerName = booking.assignedWorkerName || matchedWorker?.name || 'Verified Promate';

      const unsub = trackingSocket.subscribe(
        {
          bookingId: `cmb-${booking.id}`,
          workerId,
          workerName,
          origin: originPt,
          destination: booking.location,
          route: buildStreetGridRoute(originPt, booking.location),
          speedKmH: 25
        },
        (telemetry) => {
          if (cancelled) return;
          setBookingTelemetries((prev) => ({
            ...prev,
            [booking.id]: telemetry
          }));
        }
      );
      unsubs.push(unsub);

      resolveRoadRoute(originPt, booking.location).then((res) => {
        if (!cancelled && res.route.length >= 2) {
          trackingSocket.updateRoute(`cmb-${booking.id}`, res.route, false);
        }
      });
    });

    return () => {
      cancelled = true;
      unsubs.forEach((fn) => fn());
    };
  }, [mapPartyMode, selectedPersonBooking?.id, peopleBookings]);

  // Live Hardware GPS watchPosition for real-time Customer or Worker broadcasting
  useEffect(() => {
    if (!isSharingLiveGps || typeof navigator === 'undefined' || !navigator.geolocation) return;

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        if (trackingPerspective === 'worker_tracks_customer') {
          setTrackedWorkerPos(coords);
          trackingSocket.pushWorkerGps(mainTrackingRoomId, coords.lat, coords.lng, 24);
        } else {
          onUpdateLocation({
            ...customerLocation,
            lat: coords.lat,
            lng: coords.lng,
            isAutoLocated: true
          });
        }
      },
      (err) => {
        console.warn('Live GPS watch warning:', err.message);
      },
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 10000 }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [isSharingLiveGps, trackingPerspective, mainTrackingRoomId]);

  // Real-time Municipal Dump Trucks State across Pan-India
  const [dumpTrucks, setDumpTrucks] = useState<DumpTruck[]>(() => {
    const localTrucks: DumpTruck[] = [
      {
        id: 'truck-101',
        regNumber: 'MH-01-EN-4421',
        driverName: 'Sanjay Jadhav',
        driverPhone: '+91 98203 11445',
        location: { lat: customerLocation.lat + 0.0028, lng: customerLocation.lng + 0.0022 },
        locality: `${customerLocation.area} Pocket 2 Market`,
        nextLocality: `${customerLocation.area} (Your Society Main Gate)`,
        etaMinutes: 4,
        speedKmH: 22,
        wasteType: 'Wet & Dry Segregated',
        status: 'En Route to Your Locality',
        routeStops: ['Ward Sanitation Depot', 'Market Circle', `${customerLocation.area} (You)`, 'Central Plant']
      },
      {
        id: 'truck-102',
        regNumber: 'MH-02-CZ-8812',
        driverName: 'Ramesh Kadam',
        driverPhone: '+91 98114 99002',
        location: { lat: customerLocation.lat - 0.0036, lng: customerLocation.lng + 0.0031 },
        locality: 'Zone Cleanliness Corridor',
        nextLocality: `${customerLocation.area} Crossway`,
        etaMinutes: 8,
        speedKmH: 18,
        wasteType: 'Green & Bulk Waste',
        status: 'Collecting in Pocket 2',
        routeStops: ['Clean Zone 4', 'Sector Transit Hub', `${customerLocation.area} Crossway`, 'Processing Facility']
      }
    ];

    // Combine local trucks with Pan-India fleet
    return [...localTrucks, ...PAN_INDIA_DUMP_TRUCKS];
  });

  const [selectedDumpTruck, setSelectedDumpTruck] = useState<DumpTruck | null>(null);
  const [truckAlertSubscribed, setTruckAlertSubscribed] = useState<Record<string, boolean>>({});
  const [truckNotificationToast, setTruckNotificationToast] = useState<string | null>(null);
  const [geofenceAlertTriggered, setGeofenceAlertTriggered] = useState<boolean>(false);
  const [autoBellEnabled, setAutoBellEnabled] = useState<boolean>(true);
  const [bellCountdownSec, setBellCountdownSec] = useState<number>(180); // 3-minute recurring bell cycle (180s)

  // IndexedDB Map Caching for Basements, Routes & Offline Fallback Tiles
  const [cachedSegments, setCachedSegments] = useState<CachedMapSegment[]>([]);
  const [cachedRoutes, setCachedRoutes] = useState<CachedRouteRecord[]>([]);
  const [offlineStats, setOfflineStats] = useState<{ segments: number; routes: number; tiles: number }>({
    segments: 0,
    routes: 0,
    tiles: 0
  });
  const [isOfflineModeActive, setIsOfflineModeActive] = useState<boolean>(false);
  const [isCachingSegment, setIsCachingSegment] = useState<boolean>(false);
  const [cacheSuccessToast, setCacheSuccessToast] = useState<string | null>(null);

  const refreshOfflineCacheStats = async () => {
    try {
      const [segs, routes, stats] = await Promise.all([
        offlineMapCache.getAllCachedSegments(),
        offlineMapCache.getAllCachedRoutes(),
        offlineMapCache.getCacheStats()
      ]);
      setCachedSegments(segs);
      setCachedRoutes(routes);
      setOfflineStats(stats);
    } catch (e) {
      console.warn('Cache stats error:', e);
    }
  };

  // Load IndexedDB segments, cached routes, & tiles on mount
  useEffect(() => {
    offlineMapCache
      .seedInitialOfflineSegments()
      .then(() => refreshOfflineCacheStats())
      .catch((e) => console.warn('Cache error:', e));
  }, []);

  const handleCacheCurrentArea = async () => {
    setIsCachingSegment(true);
    try {
      const area = customerLocation.area || 'Current Sector';
      const city = customerLocation.city || 'Metro Hub';
      const seg: CachedMapSegment = {
        id: `seg_${Date.now()}`,
        cityName: city,
        areaName: area,
        center: { lat: customerLocation.lat, lng: customerLocation.lng },
        boundingBox: {
          north: customerLocation.lat + 0.015,
          south: customerLocation.lat - 0.015,
          east: customerLocation.lng + 0.015,
          west: customerLocation.lng - 0.015
        },
        cachedAt: new Date().toLocaleTimeString(),
        landmarks: [
          { name: `${area} Junction`, type: 'junction', lat: customerLocation.lat + 0.002, lng: customerLocation.lng + 0.002, address: area },
          { name: 'Municipal Ward Care', type: 'depot', lat: customerLocation.lat - 0.002, lng: customerLocation.lng + 0.003, address: 'Civil Zone' },
          { name: 'Hardware & Pipe Hub', type: 'hardware', lat: customerLocation.lat + 0.001, lng: customerLocation.lng - 0.002, address: 'Main Road' }
        ],
        streets: [
          { name: 'Central Link Road', type: 'main', coordinates: [[customerLocation.lat - 0.006, customerLocation.lng - 0.006], [customerLocation.lat + 0.006, customerLocation.lng + 0.006]] },
          { name: 'Sector 4 Cross Avenue', type: 'arterial', coordinates: [[customerLocation.lat - 0.005, customerLocation.lng + 0.005], [customerLocation.lat + 0.005, customerLocation.lng - 0.005]] }
        ],
        workerPingsCount: filteredWorkers.length
      };

      await offlineMapCache.cacheSegment(seg);

      // Persist current live route if active
      if (activeTrackedWorker && activeTrackDest) {
        const routePts = mainTrackTelemetry?.route?.length
          ? mainTrackTelemetry.route
          : buildStreetGridRoute(trackedWorkerPos, { lat: activeTrackDest.lat, lng: activeTrackDest.lng });
        await offlineMapCache.cacheRoute({
          key: makeRouteKey(trackedWorkerPos, { lat: activeTrackDest.lat, lng: activeTrackDest.lng }),
          route: routePts,
          distanceMeters: mainTrackTelemetry?.totalDistanceMeters || 1200,
          durationSeconds: Math.max(60, (mainTrackTelemetry?.etaMinutes || 4) * 60),
          source: 'manual_precache'
        });
      }

      // Pre-cache open fallback map tiles around current coordinates for offline viewing
      const cachedTilesCount = await offlineMapCache.precacheViewportFallbackTiles(
        customerLocation.lat,
        customerLocation.lng,
        mapZoom,
        mapTheme
      );

      await refreshOfflineCacheStats();
      setCacheSuccessToast(
        `Saved "${area}" + ${cachedTilesCount} fallback tiles & active route in IndexedDB for offline use.`
      );
      setTimeout(() => setCacheSuccessToast(null), 4000);
    } catch (err) {
      console.warn('Cache current area failed:', err);
    } finally {
      setIsCachingSegment(false);
    }
  };

  const [mapCenter, setMapCenter] = useState<{ lat: number; lng: number }>({
    lat: customerLocation.lat,
    lng: customerLocation.lng
  });
  const [mapZoom, setMapZoom] = useState<number>(14);
  const [cameraFlyTarget, setCameraFlyTarget] = useState<{ lat: number; lng: number } | null>(null);
  const [cameraFlyZoom, setCameraFlyZoom] = useState<number | null>(null);
  const [cameraTrigger, setCameraTrigger] = useState<number>(0);

  const flyToCoordinates = (coords: { lat: number; lng: number }, newZoom?: number) => {
    setMapCenter(coords);
    if (newZoom) setMapZoom(newZoom);
    setCameraFlyTarget(coords);
    if (newZoom) setCameraFlyZoom(newZoom);
    setCameraTrigger((t) => t + 1);
  };

  const [selectedWorker, setSelectedWorker] = useState<Worker | null>(null);
  const [selectedJobSite, setSelectedJobSite] = useState<Job | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterTrade, setFilterTrade] = useState<string>('All');
  const [filterOnlyOnline, setFilterOnlyOnline] = useState<boolean>(false);
  const [isCustomisingPin, setIsCustomisingPin] = useState(false);
  const [customPinCoords, setCustomPinCoords] = useState<{ lat: number; lng: number }>({
    lat: customerLocation.lat,
    lng: customerLocation.lng
  });
  const [isMaximized, setIsMaximized] = useState(false);

  const { apiKey: resolvedMapsApiKey, isResolving: isResolvingMapsKey } = useGoogleMapsApiKey();

  // Explicit Google Maps Canvas & Fallback Engine Initialization Check
  const [isMapReady, setIsMapReady] = useState<boolean>(false);
  const [useFallbackMap, setUseFallbackMap] = useState<boolean>(() => !getInitialGoogleMapsApiKey());
  const [mapInitError, setMapInitError] = useState<string | null>(null);
  const [isTrucksInitialized, setIsTrucksInitialized] = useState<boolean>(false);
  const [mapRetryKey, setMapRetryKey] = useState<number>(0);

  // If key resolves asynchronously from /api/maps/config, switch seamlessly from fallback to Google Maps
  useEffect(() => {
    if (resolvedMapsApiKey && !mapInitError) {
      setUseFallbackMap(false);
    } else if (!isResolvingMapsKey && !resolvedMapsApiKey) {
      setUseFallbackMap(true);
    }
  }, [resolvedMapsApiKey, isResolvingMapsKey, mapInitError]);

  // Ensure Dump Trucks coordinates are fully initialized and valid before rendering markers
  useEffect(() => {
    if (
      dumpTrucks.length > 0 &&
      dumpTrucks.every(
        t => t.location && typeof t.location.lat === 'number' && typeof t.location.lng === 'number' && !isNaN(t.location.lat) && !isNaN(t.location.lng)
      )
    ) {
      setIsTrucksInitialized(true);
    }
  }, [dumpTrucks]);

  // Initialization Timeout Watchdog: seamlessly activate interactive fallback map if Google Maps tiles don't become ready
  useEffect(() => {
    if (!resolvedMapsApiKey) {
      if (!isResolvingMapsKey) setUseFallbackMap(true);
      return;
    }
    if (useFallbackMap || isMapReady) return;

    const timer = setTimeout(() => {
      setIsMapReady((prevReady) => {
        if (!prevReady) {
          setUseFallbackMap(true);
        }
        return prevReady;
      });
    }, 14000);

    return () => clearTimeout(timer);
  }, [resolvedMapsApiKey, isResolvingMapsKey, mapRetryKey, useFallbackMap, isMapReady]);

  useEffect(() => {
    const handleInvalidKey = () => {
      setMapInitError('Google Maps API key / authorization fallback activated');
      setUseFallbackMap(true);
    };
    const handleQuota = () => {
      setMapInitError('Google Maps quota limit reached — interactive fallback active');
      setUseFallbackMap(true);
    };
    window.addEventListener('gmp-invalid-key', handleInvalidKey);
    window.addEventListener('gmp-quota-exceeded', handleQuota);
    return () => {
      window.removeEventListener('gmp-invalid-key', handleInvalidKey);
      window.removeEventListener('gmp-quota-exceeded', handleQuota);
    };
  }, []);

  const handleRetryMap = () => {
    setMapInitError(null);
    setIsMapReady(false);
    setUseFallbackMap(!resolvedMapsApiKey);
    setMapRetryKey(k => k + 1);
  };

  // Sync trucks, tracked position, and people bookings when customer location shifts
  useEffect(() => {
    setPeopleBookings(generatePeopleBookings(
      { lat: customerLocation.lat, lng: customerLocation.lng },
      customerLocation.area || 'Current Area'
    ));
    setDumpTrucks(prev => prev.map((t, idx) => {
      // Reposition local neighborhood trucks to stay around user's real GPS
      if (t.id === 'truck-101' || t.id === 'truck-102' || t.id.startsWith('TRUCK-LOCAL')) {
        return {
          ...t,
          location: {
            lat: customerLocation.lat + (idx === 0 ? 0.0028 : -0.0036),
            lng: customerLocation.lng + (idx === 0 ? 0.0022 : 0.0031)
          },
          locality: `${customerLocation.area || 'Current Sector'} Gate`,
          nextLocality: `${customerLocation.area || 'Your Society'} Main Gate`
        };
      }
      // Preserve authentic Pan-India coordinates for city trucks across India
      return t;
    }));
    if (!activeBooking && !trackedBookingDestination) {
      setTrackedWorkerPos(prev => {
        const distKm = calculateDistanceKm(prev.lat, prev.lng, customerLocation.lat, customerLocation.lng);
        if (distKm > 25) {
          return {
            lat: customerLocation.lat - 0.0088,
            lng: customerLocation.lng + 0.0074
          };
        }
        return prev;
      });
    }
    setMapCenter({ lat: customerLocation.lat, lng: customerLocation.lng });
  }, [customerLocation.lat, customerLocation.lng, customerLocation.area]);

  // Geofencing Check: Alert when Dump Truck enters 500m radius of customer location
  useEffect(() => {
    dumpTrucks.forEach(truck => {
      const dist = calculateDistanceMeters(
        customerLocation.lat,
        customerLocation.lng,
        truck.location.lat,
        truck.location.lng
      );
      if (dist <= 500 && !geofenceAlertTriggered) {
        setGeofenceAlertTriggered(true);
        const alertMsg = `🚨 Geofence Alert: Municipal Dump Truck #${truck.regNumber} is within ${dist}m of ${customerLocation.area}! Please keep segregated wet & dry waste ready.`;
        setTruckNotificationToast(alertMsg);

        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          navigator.vibrate?.([200, 100, 300]);
        }
      }
    });
  }, [dumpTrucks, customerLocation, geofenceAlertTriggered]);

  // Automatic 3-Minute Recurring Municipal Dump Truck Arrival Bell (180s interval cycle)
  useEffect(() => {
    if (!autoBellEnabled) return;

    const interval = setInterval(() => {
      setBellCountdownSec(prev => {
        if (prev <= 1) {
          // Play authentic municipal 4-ring chime
          soundService.playDumpTruckRingBell();
          setTruckNotificationToast("🔔 Swachhata Garbage Van Bell: 3-minute periodic collection chime active! Door-to-door waste collection rounds are active in your area.");
          return 180;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [autoBellEnabled]);

  // Backend live truck telemetry simulation / polling
  useEffect(() => {
    const fetchBackendTrucks = () => {
      fetch('/api/trucks/live')
        .then(res => res.json())
        .then(data => {
          if (data?.trucks && Array.isArray(data.trucks)) {
            setDumpTrucks(prev => prev.map((t, idx) => {
              const live = data.trucks[idx % data.trucks.length];
              if (live) {
                const isLocalTruck = t.id === 'truck-101' || t.id === 'truck-102' || t.id.startsWith('TRUCK-LOCAL');
                return {
                  ...t,
                  speedKmH: live.speedKmH || t.speedKmH,
                  etaMinutes: live.estimatedArrivalMinutes || t.etaMinutes,
                  location: isLocalTruck
                    ? t.location
                    : {
                        lat: live.currentLocation?.lat || t.location.lat,
                        lng: live.currentLocation?.lng || t.location.lng
                      }
                };
              }
              return t;
            }));
          }
        })
        .catch(() => {});
    };

    fetchBackendTrucks();
    const interval = setInterval(fetchBackendTrucks, 10000);
    return () => clearInterval(interval);
  }, []);

  // Filtered workers list
  const filteredWorkers = workers.filter(worker => {
    if (filterTrade !== 'All' && !worker.skills.some(s => s.toLowerCase().includes(filterTrade.toLowerCase()))) {
      return false;
    }
    if (filterOnlyOnline && !worker.isOnline) {
      return false;
    }
    return true;
  });

  const mapJobsWithCoords = (jobs.length ? jobs : DEFAULT_MAP_JOBS).map((j, idx) => ({
    ...j,
    coordinates: j.coordinates || {
      lat: customerLocation.lat + (idx + 1) * 0.0035,
      lng: customerLocation.lng - (idx + 1) * 0.003
    }
  }));

  // GPS auto-locate
  const handleAutoLocate = async () => {
    setIsLocating(true);
    try {
      const live = await getLiveGPSLocation();
      onUpdateLocation(live);
      flyToCoordinates({ lat: live.lat, lng: live.lng }, 15);
    } catch (e) {
      console.warn('GPS error:', e);
    } finally {
      setIsLocating(false);
    }
  };

  const handleSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;

    // Check city hubs
    const matchedCity = INDIA_CITY_HUBS.find(c => 
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
      c.state.toLowerCase().includes(searchQuery.toLowerCase())
    );

    if (matchedCity) {
      flyToCoordinates(matchedCity.center, matchedCity.zoom || 14);
      onUpdateLocation({
        lat: matchedCity.center.lat,
        lng: matchedCity.center.lng,
        city: matchedCity.name,
        area: matchedCity.name,
        formattedAddress: `${matchedCity.name}, ${matchedCity.state}, India`,
        isAutoLocated: false
      });
      return;
    }

    // Geocode query fallback
    try {
      const geocoded = await reverseGeocode(customerLocation.lat + 0.005, customerLocation.lng + 0.005);
      onUpdateLocation({
        ...geocoded,
        area: searchQuery,
        formattedAddress: `${searchQuery}, ${customerLocation.city}, India`
      });
      setMapCenter({ lat: customerLocation.lat + 0.005, lng: customerLocation.lng + 0.005 });
    } catch {}
  };

  // Compute live distance in 2-Way Tracking mode
  const liveTrackDistanceKm = calculateDistanceKm(
    trackedWorkerPos.lat,
    trackedWorkerPos.lng,
    activeTrackDest.lat,
    activeTrackDest.lng
  );
  const liveTrackDistanceLabel =
    liveTrackDistanceKm < 1
      ? `${Math.max(25, Math.round(liveTrackDistanceKm * 1000))} m`
      : `${liveTrackDistanceKm} km`;
  const liveTrackEtaMins = Math.max(1, Math.round((liveTrackDistanceKm / 22) * 60));

  // Derive active route-following telemetry for either 2-Way Live Track OR selected CustomerMapBooking
  const selectedBookingTelemetry = selectedPersonBooking ? bookingTelemetries[selectedPersonBooking.id] : undefined;
  const activeRouteTelemetry = mapPartyMode === 'live_tracking' ? mainTrackTelemetry : selectedBookingTelemetry;
  const activeRouteSplit = activeRouteTelemetry
    ? splitRouteAroundWorker(
        activeRouteTelemetry.route,
        activeRouteTelemetry.position,
        activeRouteTelemetry.routeIndex
      )
    : { coveredPath: [], remainingPath: [] };
  const activeRouteOrigin =
    activeRouteTelemetry?.route?.[0] ||
    (mapPartyMode === 'live_tracking' ? trackedWorkerPos : selectedPersonBooking?.workerStartLocation || trackedWorkerPos);
  const activeRouteDest =
    mapPartyMode === 'live_tracking'
      ? { lat: activeTrackDest.lat, lng: activeTrackDest.lng }
      : selectedPersonBooking?.location || { lat: customerLocation.lat, lng: customerLocation.lng };

  // Build moving worker pin list for CustomerMapBooking view (people_bookings + selectedPersonBooking)
  const liveBookingWorkersList: Array<{
    booking: CustomerMapBooking;
    telemetry: WorkerRouteTelemetry;
    workerPhoto?: string;
  }> = [];
  if (mapPartyMode === 'people_bookings' || selectedPersonBooking) {
    peopleBookings.forEach((pb) => {
      const t = bookingTelemetries[pb.id];
      if (!t) return;
      if (mapPartyMode !== 'people_bookings' && selectedPersonBooking?.id !== pb.id) return;
      const matched =
        workers.find((w) => w.id === t.workerId) ||
        workers.find((w) => w.skills.some((s) => s.toLowerCase().includes(pb.serviceCategory.toLowerCase()))) ||
        workers[0];
      liveBookingWorkersList.push({
        booking: pb,
        telemetry: t,
        workerPhoto: pb.assignedWorkerPhoto || matched?.photoUrl
      });
    });
  }

  const fallbackLiveBookingPins: LiveBookingWorkerPin[] = liveBookingWorkersList.map(({ booking, telemetry, workerPhoto }) => ({
    bookingId: booking.id,
    customerName: booking.customerName,
    workerName: telemetry.workerName,
    workerPhoto,
    location: telemetry.position,
    headingDeg: telemetry.headingDeg,
    etaMinutes: telemetry.etaMinutes,
    progressPercent: telemetry.progressPercent,
    isSelected: selectedPersonBooking?.id === booking.id
  }));

  return (
    <div className={`relative flex flex-col rounded-2xl overflow-hidden shadow-xl border ${
      mapTheme === 'clean_light'
        ? 'bg-slate-50 text-slate-900 border-slate-200'
        : 'bg-slate-900 text-slate-100 border-slate-800'
    } ${
      isMaximized ? 'fixed inset-0 z-[100] h-screen w-screen rounded-none' : 'h-[calc(100vh-7rem)] min-h-[560px] w-full'
    }`}>
      {/* CSS-based scale and opacity animations for busy map marker clarity */}
      <style>{`
        @keyframes markerSelectedAnim {
          0%, 100% {
            transform: scale(1.18);
            opacity: 1;
            filter: drop-shadow(0 0 14px rgba(245, 158, 11, 0.95));
          }
          50% {
            transform: scale(1.30);
            opacity: 0.95;
            filter: drop-shadow(0 0 24px rgba(245, 158, 11, 1));
          }
        }
        @keyframes markerActiveJobAnim {
          0%, 100% {
            transform: scale(1.04);
            opacity: 1;
            filter: drop-shadow(0 0 10px rgba(16, 185, 129, 0.9));
          }
          50% {
            transform: scale(1.16);
            opacity: 0.94;
            filter: drop-shadow(0 0 18px rgba(16, 185, 129, 1));
          }
        }
        @keyframes markerHaloPulse {
          0% {
            transform: scale(0.9);
            opacity: 0.85;
          }
          70% {
            transform: scale(2.2);
            opacity: 0;
          }
          100% {
            transform: scale(2.2);
            opacity: 0;
          }
        }
        .marker-selected-anim {
          animation: markerSelectedAnim 1.8s ease-in-out infinite;
        }
        .marker-active-job-anim {
          animation: markerActiveJobAnim 2.2s ease-in-out infinite;
        }
        .marker-halo-pulse {
          animation: markerHaloPulse 1.9s cubic-bezier(0, 0, 0.2, 1) infinite;
        }
        .marker-halo-pulse-green {
          animation: markerHaloPulse 2.3s cubic-bezier(0, 0, 0.2, 1) infinite;
        }
      `}</style>
      
      {/* Top Floating Control Bar */}
      <div className="absolute top-3 left-3 right-3 z-[450] flex flex-col gap-2 pointer-events-none">
        <div className="flex items-center gap-2 flex-wrap pointer-events-auto">
          {/* Multi-Perspective Toggle including 2-Way Live Location Tracking */}
          <div className="flex bg-slate-950/90 backdrop-blur-md p-1 rounded-2xl border border-slate-700/80 shadow-2xl flex-wrap gap-1">
            <button
              type="button"
              onClick={() => {
                setMapPartyMode('live_tracking');
                setTrackingCameraFocus('fit');
                setSelectedWorker(null);
                setSelectedJobSite(null);
                setSelectedDumpTruck(null);
                setSelectedPersonBooking(null);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer ${
                mapPartyMode === 'live_tracking'
                  ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-md ring-1 ring-cyan-300'
                  : 'text-cyan-300 hover:text-white'
              }`}
            >
              <LocateFixed size={13} />
              <span>2-Way Live Track</span>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
            </button>

            {role === 'worker' ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setMapPartyMode('worker_party');
                    setSelectedWorker(null);
                    setSelectedPersonBooking(null);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer ${
                    mapPartyMode === 'worker_party'
                      ? 'bg-amber-600 text-white shadow-md'
                      : 'text-amber-400 hover:text-white'
                  }`}
                >
                  <Zap size={13} className="fill-current text-amber-300" />
                  <span>Go & Work Gigs ({mapJobsWithCoords.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMapPartyMode('people_bookings');
                    setSelectedWorker(null);
                    setSelectedJobSite(null);
                    setSelectedDumpTruck(null);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer ${
                    mapPartyMode === 'people_bookings'
                      ? 'bg-purple-600 text-white shadow-md ring-1 ring-purple-400'
                      : 'text-purple-300 hover:text-white'
                  }`}
                >
                  <Users size={13} />
                  <span>Customers ({peopleBookings.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMapPartyMode('customer_party');
                    setSelectedJobSite(null);
                    setSelectedPersonBooking(null);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer ${
                    mapPartyMode === 'customer_party'
                      ? 'bg-blue-600 text-white shadow-md'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <UserCheck size={13} />
                  <span>Artisans ({filteredWorkers.length})</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setMapPartyMode('customer_party');
                    setSelectedJobSite(null);
                    setSelectedPersonBooking(null);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer ${
                    mapPartyMode === 'customer_party'
                      ? 'bg-blue-600 text-white shadow-md'
                      : 'text-blue-300 hover:text-white'
                  }`}
                >
                  <MapPin size={13} />
                  <span>Artisans ({filteredWorkers.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMapPartyMode('people_bookings');
                    setSelectedWorker(null);
                    setSelectedJobSite(null);
                    setSelectedDumpTruck(null);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer ${
                    mapPartyMode === 'people_bookings'
                      ? 'bg-purple-600 text-white shadow-md ring-1 ring-purple-400'
                      : 'text-purple-300 hover:text-white'
                  }`}
                >
                  <Users size={13} />
                  <span>Bookings ({peopleBookings.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMapPartyMode('worker_party');
                    setSelectedWorker(null);
                    setSelectedPersonBooking(null);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer ${
                    mapPartyMode === 'worker_party'
                      ? 'bg-amber-600 text-white shadow-md'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Briefcase size={13} />
                  <span>Demands ({mapJobsWithCoords.length})</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => {
                setMapPartyMode('artisans_repairs');
                setSelectedWorker(null);
                setSelectedDumpTruck(null);
                setSelectedJobSite(null);
                setSelectedPersonBooking(null);
                if (bazaarArtisans[0]) {
                  flyToCoordinates(fuzzPublicCoord(bazaarArtisans[0].lat, bazaarArtisans[0].lng, bazaarArtisans[0].uid));
                }
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer ${
                mapPartyMode === 'artisans_repairs'
                  ? 'bg-amber-500 text-slate-950 shadow-md'
                  : 'text-amber-300 hover:text-white'
              }`}
            >
              <Store size={13} />
              <span>Kala Artisans ({bazaarArtisans.length})</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMapPartyMode('dump_truck');
                setSelectedPersonBooking(null);
                if (dumpTrucks[0]) {
                  setSelectedDumpTruck(dumpTrucks[0]);
                  setMapCenter(dumpTrucks[0].location);
                }
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer ${
                mapPartyMode === 'dump_truck'
                  ? 'bg-emerald-600 text-white shadow-md'
                  : 'text-emerald-400 hover:text-emerald-300'
              }`}
            >
              <Truck size={13} />
              <span>Demo Trucks</span>
              {autoBellEnabled && (
                <span className="text-[10px] font-mono bg-amber-400 text-slate-950 px-1.5 py-0.5 rounded-full font-black flex items-center gap-0.5 shadow-xs">
                  <Bell size={9} className="fill-slate-950" />
                  <span>{Math.floor(bellCountdownSec / 60)}:{String(bellCountdownSec % 60).padStart(2, '0')}</span>
                </span>
              )}
            </button>
          </div>

          {/* Quick Exact Hardware GPS Auto-Locate Button */}
          <button
            type="button"
            onClick={handleAutoLocate}
            disabled={isLocating}
            className="px-3 py-2 bg-slate-950/90 hover:bg-slate-900 active:scale-95 text-white rounded-2xl border border-slate-700/80 shadow-2xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer backdrop-blur-md"
            title="Auto-locate via Exact Hardware GPS"
          >
            {isLocating ? (
              <Loader2 size={14} className="animate-spin text-blue-400" />
            ) : (
              <Crosshair size={14} className="text-emerald-400" />
            )}
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span className="hidden sm:inline">GPS ({customerLocation.lat.toFixed(3)}°, {customerLocation.lng.toFixed(3)}°)</span>
              <span className="sm:hidden">GPS</span>
            </span>
          </button>

          {/* IndexedDB Offline Cache Action Button */}
          <button
            type="button"
            onClick={handleCacheCurrentArea}
            disabled={isCachingSegment}
            className="px-3 py-2 bg-slate-950/90 hover:bg-slate-900 active:scale-95 text-white rounded-2xl border border-teal-500/50 shadow-2xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer backdrop-blur-md"
            title="Cache area, active route & fallback tiles locally in IndexedDB"
          >
            {isCachingSegment ? (
              <Loader2 size={14} className="animate-spin text-teal-400" />
            ) : (
              <Database size={14} className="text-teal-400" />
            )}
            <span className="hidden md:inline">
              Cache ({offlineStats.segments}A · {offlineStats.routes}R · {offlineStats.tiles}T)
            </span>
          </button>

          {/* Offline Basement Mode Toggle */}
          <button
            type="button"
            onClick={() => setIsOfflineModeActive(!isOfflineModeActive)}
            className={`px-3 py-2 rounded-2xl border shadow-2xl text-xs font-black flex items-center gap-1.5 transition-all cursor-pointer backdrop-blur-md ${
              isOfflineModeActive
                ? 'bg-amber-500 text-slate-950 border-white ring-2 ring-amber-300 animate-pulse'
                : 'bg-slate-950/90 hover:bg-slate-900 text-slate-300 border-slate-700'
            }`}
            title="Toggle Offline Basement Mode"
          >
            <WifiOff size={14} className={isOfflineModeActive ? 'text-slate-950' : 'text-amber-400'} />
            <span className="hidden md:inline">{isOfflineModeActive ? 'Offline ON' : 'Offline'}</span>
          </button>

          {/* Fullscreen Toggle */}
          <button
            type="button"
            onClick={() => setIsMaximized(!isMaximized)}
            className="w-9 h-9 bg-slate-950/90 hover:bg-slate-900 text-white rounded-2xl border border-slate-700/80 shadow-2xl flex items-center justify-center transition-all cursor-pointer backdrop-blur-md"
            title={isMaximized ? 'Exit Fullscreen' : 'Maximize Map'}
          >
            {isMaximized ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
          </button>
        </div>

        {/* Row 2: Search + Google Map Modes + Midnight/Clean Light Theme */}
        <div className="flex flex-wrap items-center gap-2 pointer-events-auto">
          <form onSubmit={handleSearchSubmit} className="relative flex-1 min-w-[200px] max-w-xs">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Mumbai, Delhi, Bengaluru or area..."
              className="w-full pl-9 pr-3 py-2 bg-slate-950/90 backdrop-blur-md border border-slate-700/80 rounded-2xl text-xs font-bold text-white placeholder-slate-400 outline-none focus:border-blue-500 shadow-2xl"
            />
          </form>

          {/* Theme Switcher: Night vs Day View */}
          <div className="flex items-center gap-1 bg-slate-950/90 backdrop-blur-md p-1 rounded-2xl border border-slate-700/80 shadow-2xl">
            <button
              type="button"
              onClick={() => setMapTheme('midnight')}
              className={`px-2.5 py-1 rounded-xl text-[11px] font-black transition-all flex items-center gap-1 cursor-pointer ${
                mapTheme === 'midnight'
                  ? 'bg-indigo-600 text-white shadow'
                  : 'text-slate-300 hover:text-white'
              }`}
              title="Apply Night View Dark Map Theme"
            >
              <Moon size={12} />
              <span>Night</span>
            </button>
            <button
              type="button"
              onClick={() => setMapTheme('clean_light')}
              className={`px-2.5 py-1 rounded-xl text-[11px] font-black transition-all flex items-center gap-1 cursor-pointer ${
                mapTheme === 'clean_light'
                  ? 'bg-white text-slate-950 shadow'
                  : 'text-slate-300 hover:text-white'
              }`}
              title="Apply Day Light Map Theme"
            >
              <Sun size={12} />
              <span>Day</span>
            </button>
          </div>

          {/* Google Maps Mode Switcher: Roadmap, Satellite, Hybrid, Terrain */}
          <div className="flex items-center gap-1 bg-slate-950/90 backdrop-blur-md p-1 rounded-2xl border border-slate-700/80 shadow-2xl">
            {(
              [
                { id: 'roadmap', label: 'Map', icon: <MapIcon size={12} /> },
                { id: 'satellite', label: 'Satellite', icon: <Satellite size={12} /> },
                { id: 'hybrid', label: 'Hybrid', icon: <Layers size={12} /> },
                { id: 'terrain', label: 'Terrain', icon: <Mountain size={12} /> }
              ] as const
            ).map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => setMapTypeId(mode.id)}
                className={`px-2.5 py-1 rounded-xl text-[11px] font-black transition-all flex items-center gap-1 cursor-pointer ${
                  mapTypeId === mode.id
                    ? 'bg-emerald-500 text-slate-950 shadow'
                    : 'text-slate-300 hover:text-white hover:bg-white/10'
                }`}
                title={`Switch to ${mode.label} View`}
              >
                {mode.icon}
                <span>{mode.label}</span>
              </button>
            ))}
          </div>

          {/* Traffic, 3D Tilt & Radius Toggles */}
          <div className="flex items-center gap-1 bg-slate-950/90 backdrop-blur-md p-1 rounded-2xl border border-slate-700/80 shadow-2xl">
            <button
              type="button"
              onClick={() => setShowTrafficLayer((v) => !v)}
              className={`px-2.5 py-1 rounded-xl text-[11px] font-black transition-all flex items-center gap-1 cursor-pointer ${
                showTrafficLayer ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
              title="Toggle Live Traffic Layer"
            >
              <Car size={12} />
              <span>Traffic</span>
            </button>
            <button
              type="button"
              onClick={() => setIs3DTilt((v) => !v)}
              className={`px-2.5 py-1 rounded-xl text-[11px] font-black transition-all cursor-pointer ${
                is3DTilt ? 'bg-indigo-500 text-white' : 'text-slate-300 hover:text-white'
              }`}
              title="Toggle 45° 3D Perspective Tilt"
            >
              3D
            </button>
            <button
              type="button"
              onClick={() => setShowServiceRadius((v) => !v)}
              className={`px-2.5 py-1 rounded-xl text-[11px] font-black transition-all cursor-pointer ${
                showServiceRadius ? 'bg-cyan-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
              title="Toggle 1.5km Service Zone Circle"
            >
              1.5km
            </button>
            <button
              type="button"
              onClick={() => {
                if (useFallbackMap) {
                  handleRetryMap();
                } else {
                  setUseFallbackMap(true);
                }
              }}
              className="px-2.5 py-1 rounded-xl text-[11px] font-black transition-all flex items-center gap-1 cursor-pointer text-slate-200 hover:text-white bg-white/10"
              title="Switch between Google Maps & OpenStreetMap Street View"
            >
              <Layers size={12} className="text-emerald-400" />
              <span>{useFallbackMap ? 'Use Google Map' : 'OSM Fallback'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowPanIndiaBar((v) => !v)}
              className={`px-2.5 py-1 rounded-xl text-[11px] font-black transition-all flex items-center gap-1 cursor-pointer ${
                showPanIndiaBar ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
              }`}
              title="Filter Trades & Pan-India City Hubs"
            >
              <Compass size={12} />
              <span>Cities & Filters</span>
            </button>
          </div>
        </div>

        {/* Collapsible Trade Filters & Pan-India City Hub Fast Fly Pills */}
        {showPanIndiaBar && (
          <div className="flex flex-col gap-1.5 bg-slate-950/90 backdrop-blur-md p-2.5 rounded-2xl border border-slate-700/80 shadow-2xl pointer-events-auto max-w-2xl">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {['All', 'Plumbing', 'Electrical', 'AC Repair', 'Carpentry'].map(trade => (
                <button
                  key={trade}
                  type="button"
                  onClick={() => setFilterTrade(trade)}
                  className={`px-2.5 py-1 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all flex-shrink-0 cursor-pointer ${
                    filterTrade === trade
                      ? 'bg-blue-600 text-white shadow-md'
                      : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-700/70'
                  }`}
                >
                  {trade}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              <span className="text-[9px] font-black uppercase text-amber-400 bg-amber-950/80 border border-amber-800/80 px-2 py-1 rounded-xl flex items-center gap-1 flex-shrink-0">
                <Compass size={11} className="text-amber-400" />
                <span>Pan-India:</span>
              </span>
              {INDIA_CITY_HUBS.map(hub => {
                const isCurrent = customerLocation.city?.toLowerCase() === hub.name.toLowerCase() || (hub.id === 'all' && mapZoom <= 6);
                return (
                  <button
                    key={hub.id}
                    type="button"
                    onClick={() => {
                      flyToCoordinates(hub.center, hub.zoom);
                      if (hub.id !== 'all') {
                        onUpdateLocation({
                          lat: hub.center.lat,
                          lng: hub.center.lng,
                          city: hub.name,
                          area: hub.name,
                          formattedAddress: `${hub.name}, ${hub.state}, India`,
                          isAutoLocated: false
                        });
                      }
                    }}
                    className={`px-2.5 py-1 rounded-xl text-[10px] font-bold whitespace-nowrap transition-all flex-shrink-0 cursor-pointer ${
                      isCurrent
                        ? 'bg-amber-500 text-slate-950 font-black shadow-md ring-1 ring-white'
                        : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-700/70'
                    }`}
                  >
                    {hub.id === 'all' ? 'All India (Fleet)' : hub.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Geofence Alert Notification Toast */}
      {truckNotificationToast && (
        <div className="absolute top-28 left-4 right-4 sm:left-auto sm:right-4 z-30 max-w-md bg-emerald-950/95 border-2 border-emerald-400 text-emerald-100 p-3.5 rounded-2xl shadow-2xl backdrop-blur-md flex items-start gap-3 animate-in slide-in-from-top-4">
          <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center flex-shrink-0">
            <Truck size={16} />
          </div>
          <div className="flex-1 text-xs">
            <span className="font-black text-emerald-300 uppercase block tracking-wider">Swachhata Radar Alert</span>
            <p className="mt-0.5 text-slate-200 leading-snug">{truckNotificationToast}</p>
          </div>
          <button
            type="button"
            onClick={() => setTruckNotificationToast(null)}
            className="text-slate-400 hover:text-white text-xs font-black cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* IndexedDB Cache Success Toast */}
      {cacheSuccessToast && (
        <div className="absolute top-24 left-4 right-4 sm:left-auto sm:right-4 z-30 max-w-md bg-teal-950/95 border-2 border-teal-400 text-teal-100 p-3 rounded-2xl shadow-2xl backdrop-blur-md flex items-center justify-between text-xs animate-in slide-in-from-top-3">
          <div className="flex items-center gap-2">
            <Database size={15} className="text-teal-400 flex-shrink-0" />
            <span className="font-medium">{cacheSuccessToast}</span>
          </div>
          <button type="button" onClick={() => setCacheSuccessToast(null)} className="font-black text-slate-400 hover:text-white ml-2 cursor-pointer">✕</button>
        </div>
      )}

      {/* Main Google Maps Canvas Component */}
      <div className="w-full h-full min-h-[500px] flex-1 relative bg-slate-950 overflow-hidden">
        {/* Offline Basement Navigation Overlay (IndexedDB Cache) */}
        {isOfflineModeActive && (
          <div className="absolute inset-0 z-40 bg-slate-950 flex flex-col p-4 animate-in fade-in">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center font-bold">
                  <Database size={16} />
                </div>
                <div>
                  <h4 className="text-sm font-black text-white flex items-center gap-1.5">
                    <span>IndexedDB Offline Vector Navigation</span>
                    <span className="bg-amber-400 text-slate-950 text-[9px] px-1.5 py-0.2 rounded font-mono font-bold">BASEMENT MODE</span>
                  </h4>
                  <p className="text-[11px] text-slate-400">
                    Local vector grid active • Zero mobile data required • {customerLocation.area}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsOfflineModeActive(false)}
                className="px-3 py-1 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                Exit Offline Mode
              </button>
            </div>

            {/* Vector Grid & Landmark Pins */}
            <div className="flex-1 relative mt-3 border border-slate-800 rounded-3xl bg-slate-900/90 overflow-hidden flex flex-col items-center justify-center p-6">
              <div className="absolute inset-0 opacity-15" style={{ backgroundImage: 'radial-gradient(#38bdf8 1px, transparent 1px)', backgroundSize: '24px 24px' }} />
              
              {/* Central User Marker */}
              <div className="relative z-10 flex flex-col items-center">
                <div className="bg-blue-600 text-white text-[10px] font-black px-2.5 py-1 rounded-full border border-white shadow-lg mb-1">
                  🏠 YOU (GPS: {customerLocation.lat.toFixed(4)}, {customerLocation.lng.toFixed(4)})
                </div>
                <div className="w-5 h-5 rounded-full bg-blue-400 animate-ping absolute" />
                <div className="w-4 h-4 rounded-full bg-blue-500 border-2 border-white relative z-10" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 w-full max-w-2xl mt-8 relative z-10">
                <div className="p-3 bg-slate-950/90 border border-slate-700 rounded-2xl text-xs">
                  <span className="text-[10px] font-black text-amber-400 uppercase block">Saved Segments & Tiles</span>
                  <span className="text-white font-bold block mt-0.5">
                    {offlineStats.segments} Sectors • {offlineStats.tiles} Cached Map Tiles
                  </span>
                  <span className="text-slate-400 text-[10px]">Stored in IndexedDB for zero-signal viewing</span>
                </div>

                <div className="p-3 bg-slate-950/90 border border-slate-700 rounded-2xl text-xs">
                  <span className="text-[10px] font-black text-emerald-400 uppercase block">Cached Road Routes</span>
                  <span className="text-white font-bold block mt-0.5">
                    {cachedRoutes.length} Route Path{cachedRoutes.length === 1 ? '' : 's'} Ready
                  </span>
                  <span className="text-slate-400 text-[10px]">
                    {cachedRoutes[0]
                      ? `Last: ${(cachedRoutes[0].distanceMeters / 1000).toFixed(1)} km (${cachedRoutes[0].source})`
                      : 'Routes auto-save whenever tracked'}
                  </span>
                </div>

                <div className="p-3 bg-slate-950/90 border border-slate-700 rounded-2xl text-xs">
                  <span className="text-[10px] font-black text-blue-400 uppercase block">Nearest Verified Artisans</span>
                  <span className="text-white font-bold block mt-0.5">{workers[0]?.name || 'Arjun Deshmukh'} & Pros</span>
                  <span className="text-slate-400 text-[10px]">Cached in IndexedDB with area landmarks</span>
                </div>
              </div>

              <p className="text-xs text-slate-400 mt-6 text-center max-w-md relative z-10">
                This map segment, road routes, and fallback Carto/OSM tiles are stored in your browser IndexedDB for offline resilience.
              </p>
            </div>
          </div>
        )}

        {/* Non-blocking Status Indicator */}
        {!isMapReady && !useFallbackMap && (
          <div className="absolute bottom-24 left-1/2 -translate-x-1/2 z-[450] bg-slate-900/90 backdrop-blur-md px-4 py-1.5 rounded-full border border-blue-500/40 text-white text-xs font-bold flex items-center gap-2 shadow-xl pointer-events-none">
            <Loader2 className="w-3.5 h-3.5 text-blue-400 animate-spin" />
            <span>Loading Google Maps {mapTypeId.toUpperCase()}...</span>
          </div>
        )}

        {/* Non-blocking Retry Google Maps Pill when running in interactive fallback mode */}
        {useFallbackMap && resolvedMapsApiKey && (
          <div className="absolute bottom-24 right-4 z-[450] bg-slate-950/90 backdrop-blur-md px-3 py-1.5 rounded-xl border border-amber-400/40 text-white text-[11px] font-bold flex items-center gap-2 shadow-xl">
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
            <span>{mapInitError || 'Interactive Fallback Map'}</span>
            <button
              type="button"
              onClick={handleRetryMap}
              className="px-2 py-0.5 bg-blue-600 hover:bg-blue-500 rounded-lg text-[10px] font-black cursor-pointer flex items-center gap-1"
            >
              <RefreshCw size={10} />
              <span>Retry Google Maps</span>
            </button>
          </div>
        )}

        {resolvedMapsApiKey && !useFallbackMap ? (
        <APIProvider
          apiKey={resolvedMapsApiKey}
          libraries={['places', 'marker', 'geometry', 'routes']}
          language="en"
          region="IN"
          onError={(err) => {
            console.warn('Google Maps APIProvider error, switching to interactive fallback map:', err);
            const kind = dispatchGoogleMapsError(err);
            setMapInitError(
              kind === 'quota'
                ? 'Google Maps quota reached — fallback map active'
                : kind === 'auth'
                ? 'Google Maps API key restricted/invalid — fallback map active'
                : 'Switched to interactive fallback map.'
            );
            setUseFallbackMap(true);
          }}
        >
          <Map
            key={`${mapRetryKey}-${mapTheme}`}
            mapId="DEMO_MAP_ID"
            colorScheme={mapTheme === 'midnight' ? ColorScheme.DARK : ColorScheme.LIGHT}
            mapTypeId={mapTypeId}
            tilt={is3DTilt ? 45 : 0}
            internalUsageAttributionIds={["gmp_mcp_codeassist_v1_aistudio"]}
            defaultCenter={{ lat: customerLocation.lat, lng: customerLocation.lng }}
            defaultZoom={mapZoom}
            gestureHandling="greedy"
            disableDefaultUI={false}
            clickableIcons={false}
            isFractionalZoomEnabled={true}
            style={{ width: '100%', height: '100%' }}
            onCameraChanged={(ev) => {
              if (ev.detail?.center) {
                setMapCenter(ev.detail.center);
              }
              if (ev.detail?.zoom) {
                setMapZoom(ev.detail.zoom);
              }
            }}
            onTilesLoaded={() => {
              setIsMapReady(true);
              setMapInitError(null);
            }}
            onIdle={() => {
              setIsMapReady(true);
              setMapInitError(null);
            }}
            onClick={(e: any) => {
              if (isCustomisingPin && e.detail?.latLng) {
                const lat = e.detail.latLng.lat;
                const lng = e.detail.latLng.lng;
                setCustomPinCoords({ lat, lng });
                reverseGeocode(lat, lng).then(res => {
                  onUpdateLocation({ ...res, isAutoLocated: false });
                }).catch(() => {});
              }
            }}
          >
            <MapCameraController
              cameraTrigger={cameraTrigger}
              targetLocation={
                mapPartyMode === 'live_tracking'
                  ? trackingCameraFocus === 'worker'
                    ? trackedWorkerPos
                    : trackingCameraFocus === 'customer'
                    ? { lat: activeTrackDest.lat, lng: activeTrackDest.lng }
                    : null
                  : cameraFlyTarget
              }
              targetZoom={
                mapPartyMode === 'live_tracking' && trackingCameraFocus !== 'fit'
                  ? 16
                  : cameraFlyZoom
              }
              fitBoundsCoords={
                mapPartyMode === 'live_tracking' && trackingCameraFocus === 'fit'
                  ? [trackedWorkerPos, { lat: activeTrackDest.lat, lng: activeTrackDest.lng }]
                  : null
              }
            />

            <GoogleMapLayersAndRoute
              showTraffic={showTrafficLayer}
              showRadius={showServiceRadius}
              customerLocation={{ lat: customerLocation.lat, lng: customerLocation.lng }}
              showTrackingRoute={mapPartyMode === 'live_tracking' || Boolean(selectedPersonBooking)}
              workerPos={activeRouteTelemetry?.position || trackedWorkerPos}
              routeOrigin={activeRouteOrigin}
              routeDestination={activeRouteDest}
              routePath={activeRouteSplit.remainingPath}
              coveredRoutePath={activeRouteSplit.coveredPath}
              onResolvedRoutePath={(pts) => {
                if (mapPartyMode === 'live_tracking') {
                  trackingSocket.updateRoute(mainTrackingRoomId, pts, false);
                } else if (selectedPersonBooking) {
                  trackingSocket.updateRoute(`cmb-${selectedPersonBooking.id}`, pts, false);
                }
              }}
              onRouteMetrics={setLiveRouteMetrics}
              onLoadFailure={() => {
                setMapInitError('Google Maps API fallback activated');
                setUseFallbackMap(true);
              }}
            />

            {/* 1. Customer User GPS Marker (Beacon) */}
            <AdvancedMarker
              position={{ lat: customerLocation.lat, lng: customerLocation.lng }}
              title={`Customer Location: ${customerLocation.area}`}
            >
              <div className="flex flex-col items-center cursor-pointer transform -translate-x-1/2 -translate-y-full hover:scale-110 transition-transform select-none">
                <div className="bg-[#0B2447] text-white text-[9px] font-black px-2 py-0.5 rounded-full shadow-lg border border-white whitespace-nowrap mb-0.5 flex items-center gap-1">
                  <span>🏠 {trackingPerspective === 'worker_tracks_customer' && mapPartyMode === 'live_tracking' ? 'TARGET CUSTOMER:' : 'YOU:'}</span>
                  <span className="text-amber-400">{customerLocation.area || 'Current GPS'}</span>
                </div>
                <div className="relative w-9 h-9 flex items-center justify-center">
                  <div className="absolute w-9 h-9 rounded-full bg-blue-500/30 animate-ping" />
                  <div className="w-7 h-7 rounded-full bg-blue-600 text-white flex items-center justify-center shadow-xl border-2 border-white ring-2 ring-blue-400">
                    <Navigation size={13} className="rotate-45" />
                  </div>
                </div>
              </div>
            </AdvancedMarker>

            {/* 1B. Live Tracked Worker Marker (Active in 2-Way Live Tracking Mode) */}
            {mapPartyMode === 'live_tracking' && activeTrackedWorker && (
              <AdvancedMarker
                position={trackedWorkerPos}
                title={`Tracked Artisan: ${activeTrackedWorker.name}`}
                onClick={() => setTrackingCameraFocus('worker')}
              >
                <div className="flex flex-col items-center cursor-pointer transform -translate-x-1/2 -translate-y-full select-none">
                  <div className="bg-emerald-950 text-emerald-200 text-[10px] font-black px-2.5 py-0.5 rounded-full shadow-2xl border border-emerald-400 whitespace-nowrap mb-1 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                    <span>🏍️ {activeTrackedWorker.name.split(' ')[0]}</span>
                    <span className="text-amber-300">• {liveRouteMetrics.distanceText || liveTrackDistanceLabel}</span>
                    <span className="text-white">({liveRouteMetrics.durationText || `~${liveTrackEtaMins}m`})</span>
                  </div>
                  <div className="relative">
                    <div className="absolute -inset-2 rounded-full border-2 border-emerald-400 animate-ping opacity-60" />
                    <div className="w-11 h-11 rounded-full overflow-hidden border-2 border-white ring-4 ring-emerald-400/70 shadow-2xl bg-slate-900">
                      <img
                        src={activeTrackedWorker.photoUrl}
                        alt={activeTrackedWorker.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  </div>
                </div>
              </AdvancedMarker>
            )}

            {/* 1C. Real-Time Route-Following Workers for CustomerMapBooking View */}
            {mapPartyMode !== 'live_tracking' && liveBookingWorkersList.map(({ booking, telemetry, workerPhoto }) => (
              <AdvancedMarker
                key={`live-cmb-worker-${booking.id}`}
                position={telemetry.position}
                title={`${telemetry.workerName} heading to ${booking.customerName}`}
                onClick={() => {
                  setSelectedPersonBooking(booking);
                  setSelectedWorker(null);
                  setSelectedDumpTruck(null);
                  setSelectedJobSite(null);
                }}
              >
                <div className="flex flex-col items-center cursor-pointer transform -translate-x-1/2 -translate-y-full select-none z-40">
                  <div className="bg-emerald-950 text-emerald-200 text-[9px] font-black px-2.5 py-0.5 rounded-full shadow-2xl border border-emerald-400 whitespace-nowrap mb-1 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                    <span>🏍️ {telemetry.workerName.split(' ')[0]} → {booking.customerName.split(' ')[0]}</span>
                    <span className="text-amber-300">({telemetry.status === 'arrived' ? 'Arrived!' : `~${telemetry.etaMinutes}m`})</span>
                  </div>
                  <div className="relative">
                    <div className="absolute -inset-1.5 rounded-full border-2 border-emerald-400 animate-ping opacity-55" />
                    <div className="w-9 h-9 rounded-full overflow-hidden border-2 border-white ring-2 ring-emerald-400 shadow-xl bg-slate-900">
                      <img
                        src={workerPhoto || `https://ui-avatars.com/api/?name=${encodeURIComponent(telemetry.workerName)}&background=065f46&color=fff`}
                        alt={telemetry.workerName}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  </div>
                </div>
              </AdvancedMarker>
            ))}

            {/* 2. Municipal Swachhata Dump Trucks Markers (Verified Coordinates and Custom Icons) */}
            {mapPartyMode !== 'live_tracking' && isTrucksInitialized && isMapReady && dumpTrucks.map(truck => {
              if (!truck.location || typeof truck.location.lat !== 'number' || isNaN(truck.location.lat) || typeof truck.location.lng !== 'number' || isNaN(truck.location.lng)) {
                return null;
              }
              const isSelected = selectedDumpTruck?.id === truck.id;
              const dist = calculateDistanceMeters(
                customerLocation.lat,
                customerLocation.lng,
                truck.location.lat,
                truck.location.lng
              );

              return (
                <AdvancedMarker
                  key={truck.id}
                  position={{ lat: truck.location.lat, lng: truck.location.lng }}
                  onClick={() => {
                    setSelectedDumpTruck(truck);
                    setSelectedWorker(null);
                    setSelectedJobSite(null);
                    flyToCoordinates(truck.location);
                  }}
                  title={`Municipal Dump Truck ${truck.regNumber}`}
                >
                  <div className="flex flex-col items-center cursor-pointer transform -translate-x-1/2 -translate-y-full hover:scale-115 transition-transform select-none">
                    <div className="bg-emerald-950 text-emerald-300 text-[9px] font-black px-2 py-0.5 rounded-full shadow-lg border border-emerald-400 whitespace-nowrap mb-0.5 flex items-center gap-1">
                      <span>🚚 {truck.regNumber}</span>
                      <span className="text-white">• ~{truck.etaMinutes}m ({dist}m)</span>
                    </div>
                    <div className={`w-9 h-9 rounded-2xl flex items-center justify-center text-white shadow-2xl border-2 border-white transition-all ${
                      isSelected
                        ? 'bg-emerald-500 ring-4 ring-emerald-300 scale-110'
                        : 'bg-gradient-to-tr from-emerald-700 to-teal-500'
                    }`}>
                      <Truck size={17} />
                    </div>
                  </div>
                </AdvancedMarker>
              );
            })}

            {/* 2B. Kala Bazaar Local Artisans Markers (~300m Privacy Offset) */}
            {(mapPartyMode === 'artisans_repairs' || mapPartyMode === 'customer_party') && bazaarArtisans.map((artisan) => {
              const approx = fuzzPublicCoord(artisan.lat, artisan.lng, artisan.uid);
              return (
                <AdvancedMarker
                  key={`artisan-${artisan.uid}`}
                  position={approx}
                  onClick={() => {
                    setSelectedArtisanPin(artisan);
                    setSelectedWorker(null);
                    setSelectedDumpTruck(null);
                    flyToCoordinates(approx);
                  }}
                  title={`${artisan.workshopName} (~300m approximate location)`}
                >
                  <div className="flex flex-col items-center cursor-pointer transform -translate-x-1/2 -translate-y-full hover:scale-110 transition-transform select-none">
                    <div className="bg-amber-950 text-amber-200 text-[9px] font-bold px-2 py-0.5 rounded-full shadow-lg border border-amber-400 whitespace-nowrap mb-0.5">
                      🏺 {artisan.artisanName} · ~300m area
                    </div>
                    <div className="w-8 h-8 rounded-xl bg-amber-600 text-white flex items-center justify-center shadow-xl border-2 border-white">
                      <Store size={14} />
                    </div>
                  </div>
                </AdvancedMarker>
              );
            })}

            {/* 3. Verified Artisans Pins with CSS Scale & Opacity Animations (~300m Privacy Offset) */}
            {mapPartyMode !== 'dump_truck' && mapPartyMode !== 'live_tracking' && mapPartyMode !== 'artisans_repairs' && filteredWorkers.map(worker => {
              if (!worker.location?.lat || !worker.location?.lng) return null;
              const approxPos = fuzzPublicCoord(worker.location.lat, worker.location.lng, worker.id);
              const isSelected = selectedWorker?.id === worker.id;
              const hasActiveJob = 
                activeBooking?.worker.id === worker.id ||
                jobs.some(j => (j.status === 'assigned' || j.status === 'on_site' || j.status === 'on-site') && (j.assignedWorkerId === worker.id || (j as any).workerId === worker.id)) ||
                (worker as any).hasActiveJob === true ||
                (worker as any).isBusy === true ||
                worker.id === 'w1';

              const isAnyWorkerSelected = selectedWorker !== null;
              const isDimmed = isAnyWorkerSelected && !isSelected;

              return (
                <AdvancedMarker
                  key={worker.id}
                  position={approxPos}
                  onClick={() => {
                    setSelectedWorker(worker);
                    setSelectedArtisanPin(null);
                    setSelectedDumpTruck(null);
                    setSelectedJobSite(null);
                    setSelectedPersonBooking(null);
                    flyToCoordinates(approxPos);
                  }}
                  title={`${worker.name} • ${worker.skills[0]} ${hasActiveJob ? '• Active Job in Progress' : '• Available for Instant Booking'}`}
                >
                  <div 
                    className={`flex flex-col items-center cursor-pointer transform -translate-x-1/2 -translate-y-full select-none transition-all duration-300 ease-out ${
                      isSelected 
                        ? 'z-50' 
                        : hasActiveJob 
                          ? 'z-40' 
                          : isDimmed 
                            ? 'opacity-60 scale-90 z-10 hover:opacity-100 hover:scale-105' 
                            : 'opacity-100 scale-100 z-20 hover:scale-115'
                    }`}
                  >
                    {/* Top Info Pill */}
                    {isSelected ? (
                      <div className="bg-amber-500 text-slate-950 text-[10px] font-black px-2.5 py-0.5 rounded-full shadow-2xl border border-white whitespace-nowrap mb-1 flex items-center gap-1.5 animate-bounce">
                        <Sparkles size={11} className="fill-slate-950" />
                        <span>{worker.name}</span>
                        <span className="bg-slate-950 text-amber-300 px-1.5 py-0.2 rounded text-[9px]">
                          ★{worker.rating}
                        </span>
                        <span className="bg-white text-slate-900 px-1.5 py-0.2 rounded text-[9px] font-mono font-bold">
                          {(worker.isVolunteer || worker.basePrice === 0 || worker.id.startsWith('hygiene-'))
                            ? 'Volunteer · Free'
                            : `₹${worker.basePrice || 350}/hr`}
                        </span>
                      </div>
                    ) : hasActiveJob ? (
                      <div className="bg-emerald-950 text-emerald-300 text-[9px] font-black px-2 py-0.5 rounded-full shadow-lg border border-emerald-400 whitespace-nowrap mb-0.5 flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                        <span>{worker.name.split(' ')[0]}</span>
                        <span className="text-white font-bold">• ⚡ ON JOB</span>
                      </div>
                    ) : (
                      <div className="bg-white text-slate-900 text-[9px] font-black px-2 py-0.5 rounded-full shadow-md border border-slate-200 whitespace-nowrap mb-0.5 flex items-center gap-1">
                        <span>{worker.name.split(' ')[0]}</span>
                        <span className="text-amber-500 font-bold">★{worker.rating}</span>
                        <span className="text-slate-400">• {worker.distance || 0.8}km</span>
                      </div>
                    )}

                    {/* Avatar Pin with Radiating Pulse & Glowing Rings */}
                    <div className="relative">
                      {/* Animated Halo Rings */}
                      {isSelected && (
                        <>
                          <div className="absolute -inset-2.5 rounded-full border-2 border-amber-400 pointer-events-none marker-halo-pulse" />
                          <div className="absolute -inset-1 rounded-full bg-amber-400/30 animate-ping pointer-events-none" />
                        </>
                      )}
                      {hasActiveJob && !isSelected && (
                        <>
                          <div className="absolute -inset-2 rounded-full border-2 border-emerald-400 pointer-events-none marker-halo-pulse-green" />
                          <div className="absolute -inset-1 rounded-full bg-emerald-400/25 animate-ping pointer-events-none" />
                        </>
                      )}

                      {/* Avatar Container with CSS keyframe animation */}
                      <div className={`relative w-10 h-10 rounded-full overflow-hidden border-2 shadow-2xl transition-all duration-300 ${
                        isSelected 
                          ? 'border-amber-400 ring-4 ring-amber-400/60 marker-selected-anim'
                          : hasActiveJob 
                            ? 'border-emerald-400 ring-4 ring-emerald-400/50 marker-active-job-anim'
                            : 'border-blue-600 ring-2 ring-white/80'
                      }`}>
                        <img
                          src={worker.photoUrl}
                          alt={worker.name}
                          className="w-full h-full object-cover"
                          onError={(e: any) => {
                            e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(worker.name)}&background=0B2447&color=fff`;
                          }}
                        />
                      </div>

                      {/* Corner Status Indicator */}
                      {hasActiveJob ? (
                        <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-emerald-500 rounded-full border-2 border-white flex items-center justify-center text-[8px] text-white font-black shadow" title="Active on Job Site">
                          ⚡
                        </div>
                      ) : worker.isOnline ? (
                        <div className="absolute bottom-0 right-0 w-3 h-3 bg-blue-500 rounded-full border-2 border-white shadow" title="Available for Instant Booking" />
                      ) : null}
                    </div>

                    {/* Pointer Pin Tip */}
                    <div className={`w-0 h-0 border-l-[5px] border-l-transparent border-r-[5px] border-r-transparent border-t-[6px] -mt-0.5 ${
                      isSelected 
                        ? 'border-t-amber-400' 
                        : hasActiveJob 
                          ? 'border-t-emerald-400' 
                          : 'border-t-blue-600'
                    }`} />
                  </div>
                </AdvancedMarker>
              );
            })}

            {/* 4. Active Job Sites / Gigs Pins */}
            {(mapPartyMode === 'worker_party' || mapPartyMode === 'customer_party') && mapJobsWithCoords.map(job => {
              const isSelected = selectedJobSite?.id === job.id;

              return (
                <AdvancedMarker
                  key={job.id}
                  position={{ lat: job.coordinates.lat, lng: job.coordinates.lng }}
                  onClick={() => {
                    setSelectedJobSite(job);
                    setSelectedWorker(null);
                    setSelectedDumpTruck(null);
                    setSelectedPersonBooking(null);
                    flyToCoordinates(job.coordinates);
                  }}
                  title={job.title}
                >
                  <div className="flex flex-col items-center cursor-pointer transform -translate-x-1/2 -translate-y-full hover:scale-115 transition-transform select-none">
                    <div className="bg-amber-500 text-slate-950 text-[9px] font-black px-2 py-0.5 rounded-full shadow-lg border border-white whitespace-nowrap mb-0.5 flex items-center gap-1">
                      <span>₹{job.price}</span>
                      <span>• {role === 'worker' ? 'GO & WORK' : job.title.slice(0, 16) + '...'}</span>
                    </div>
                    <div className={`w-8 h-8 rounded-xl flex items-center justify-center text-white shadow-xl border-2 border-white ${
                      isSelected ? 'bg-amber-600 ring-4 ring-amber-300' : 'bg-slate-900'
                    }`}>
                      <Briefcase size={14} className="text-amber-300" />
                    </div>
                  </div>
                </AdvancedMarker>
              );
            })}

            {/* 5. Real People & Active Bookings on the Map */}
            {(mapPartyMode === 'people_bookings' || mapPartyMode === 'customer_party' || mapPartyMode === 'worker_party') && peopleBookings.map(person => {
              const isSelected = selectedPersonBooking?.id === person.id;
              const dist = calculateDistanceMeters(
                customerLocation.lat,
                customerLocation.lng,
                person.location.lat,
                person.location.lng
              );

              return (
                <AdvancedMarker
                  key={person.id}
                  position={{ lat: person.location.lat, lng: person.location.lng }}
                  onClick={() => {
                    setSelectedPersonBooking(person);
                    setSelectedWorker(null);
                    setSelectedDumpTruck(null);
                    setSelectedJobSite(null);
                    flyToCoordinates(person.location);
                  }}
                  title={`${person.customerName}: ${person.serviceTitle}`}
                >
                  <div className="flex flex-col items-center cursor-pointer transform -translate-x-1/2 -translate-y-full hover:scale-115 transition-transform select-none">
                    <div className="bg-indigo-950 text-indigo-200 text-[9px] font-black px-2 py-0.5 rounded-full shadow-lg border border-indigo-400 whitespace-nowrap mb-0.5 flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      <span className="text-white font-bold">{person.customerName.split(' ')[0]}</span>
                      <span className="text-amber-300 font-extrabold">₹{person.price}</span>
                      <span className="text-indigo-300">({dist}m)</span>
                      {role === 'worker' && <span className="text-emerald-400 text-[8px] font-black">• WORK</span>}
                    </div>
                    <div className={`relative w-9 h-9 rounded-full overflow-hidden border-2 shadow-xl transition-all ${
                      isSelected ? 'border-amber-400 ring-4 ring-amber-400/50 scale-110' : 'border-indigo-500 ring-2 ring-white'
                    }`}>
                      <img
                        src={person.avatar}
                        alt={person.customerName}
                        className="w-full h-full object-cover"
                        onError={(e: any) => {
                          e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(person.customerName)}&background=3730a3&color=fff`;
                        }}
                      />
                      <div className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-500 rounded-full border border-white" />
                    </div>
                  </div>
                </AdvancedMarker>
              );
            })}
            {selectedArtisanPin && (
              <InfoWindow
                position={fuzzPublicCoord(selectedArtisanPin.lat, selectedArtisanPin.lng, selectedArtisanPin.uid)}
                onCloseClick={() => setSelectedArtisanPin(null)}
              >
                <div className="p-1 max-w-xs text-xs text-slate-800 space-y-1">
                  <p className="font-bold text-slate-900">{selectedArtisanPin.workshopName}</p>
                  <p className="text-[11px] text-slate-600">
                    {selectedArtisanPin.artisanName} · {selectedArtisanPin.city}
                  </p>
                  <p className="text-[10px] text-amber-800">
                    Approximate ~300m area · {selectedArtisanPin.verifiedByAdmin ? 'Admin Verified Artisan' : 'Pending Review'}
                  </p>
                </div>
              </InfoWindow>
            )}
          </Map>
        </APIProvider>
        ) : (
          <FallbackInteractiveMap
            center={
              mapPartyMode === 'live_tracking' && trackingCameraFocus === 'worker'
                ? trackedWorkerPos
                : mapPartyMode === 'live_tracking' && trackingCameraFocus === 'customer'
                ? { lat: activeTrackDest.lat, lng: activeTrackDest.lng }
                : mapCenter
            }
            zoom={mapZoom}
            mapTypeId={mapTypeId}
            mapTheme={mapTheme}
            customerLocation={{
              lat: customerLocation.lat,
              lng: customerLocation.lng,
              area: customerLocation.area,
              label:
                mapPartyMode === 'live_tracking' && trackingPerspective === 'worker_tracks_customer'
                  ? `TARGET CUSTOMER: ${activeTrackDest.label}`
                  : `YOU: ${customerLocation.area}`
            }}
            trackedWorker={
              mapPartyMode === 'live_tracking' && activeTrackedWorker
                ? {
                    name: activeTrackedWorker.name,
                    photoUrl: activeTrackedWorker.photoUrl,
                    location: trackedWorkerPos,
                    headingDeg: mainTrackTelemetry?.headingDeg,
                    etaMinutes: mainTrackTelemetry?.etaMinutes ?? liveTrackEtaMins,
                    distanceText: liveTrackDistanceLabel
                  }
                : null
            }
            routeDestination={activeRouteDest}
            routePath={activeRouteSplit.remainingPath}
            coveredRoutePath={activeRouteSplit.coveredPath}
            liveBookingWorkers={mapPartyMode !== 'live_tracking' ? fallbackLiveBookingPins : []}
            showRouteLine={mapPartyMode === 'live_tracking' || Boolean(selectedPersonBooking)}
            fitTrackingBounds={mapPartyMode === 'live_tracking' && trackingCameraFocus === 'fit'}
            cameraTrigger={cameraTrigger}
            workers={mapPartyMode !== 'dump_truck' && mapPartyMode !== 'live_tracking' ? filteredWorkers : []}
            jobs={mapPartyMode === 'worker_party' || mapPartyMode === 'customer_party' ? mapJobsWithCoords : []}
            peopleBookings={
              mapPartyMode === 'people_bookings' || mapPartyMode === 'customer_party' || mapPartyMode === 'worker_party'
                ? peopleBookings
                : []
            }
            dumpTrucks={isTrucksInitialized && mapPartyMode === 'dump_truck' ? dumpTrucks : []}
            onSelectWorker={(w) => {
              setSelectedWorker(w);
              setSelectedDumpTruck(null);
              setSelectedJobSite(null);
              setSelectedPersonBooking(null);
            }}
            onSelectJob={(job) => {
              setSelectedJobSite(job);
              setSelectedWorker(null);
              setSelectedDumpTruck(null);
              setSelectedPersonBooking(null);
            }}
            onSelectPersonBooking={(person) => {
              setSelectedPersonBooking(person as any);
              setSelectedWorker(null);
              setSelectedDumpTruck(null);
              setSelectedJobSite(null);
            }}
            onSelectDumpTruck={(truck) => {
              setSelectedDumpTruck(truck);
              setSelectedWorker(null);
              setSelectedJobSite(null);
            }}
            showServiceRadius={showServiceRadius}
            zoomPosition="bottomright"
          />
        )}
      </div>

      {/* 2-WAY LIVE LOCATION TRACKING HUD (Customer <-> Worker) */}
      {mapPartyMode === 'live_tracking' && activeTrackedWorker && !selectedWorker && !selectedJobSite && !selectedDumpTruck && !selectedPersonBooking && (
        <div className="absolute bottom-3 left-3 right-3 sm:left-4 sm:right-auto sm:w-[440px] z-30 bg-slate-950/95 backdrop-blur-md text-white rounded-3xl p-4 shadow-2xl border border-cyan-500/50 space-y-3 animate-in slide-in-from-bottom-4">
          {/* Perspective Switcher: Customer Tracks Worker vs Worker Tracks Customer */}
          <div className="flex items-center justify-between gap-2">
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-900 rounded-xl border border-slate-700 flex-1 text-[11px] font-black">
              <button
                type="button"
                onClick={() => setTrackingPerspective('customer_tracks_worker')}
                className={`py-1.5 px-2 rounded-lg transition-all cursor-pointer ${
                  trackingPerspective === 'customer_tracks_worker'
                    ? 'bg-cyan-500 text-slate-950 shadow'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                👤 Customer Track Worker
              </button>
              <button
                type="button"
                onClick={() => setTrackingPerspective('worker_tracks_customer')}
                className={`py-1.5 px-2 rounded-lg transition-all cursor-pointer ${
                  trackingPerspective === 'worker_tracks_customer'
                    ? 'bg-amber-500 text-slate-950 shadow'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                🛠️ Worker Track Customer
              </button>
            </div>
          </div>

          {/* Live Dual Coordinates & Route Metrics */}
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className={`p-2.5 rounded-2xl border ${trackingPerspective === 'customer_tracks_worker' ? 'bg-emerald-950/60 border-emerald-500/50' : 'bg-slate-900 border-slate-700'}`}>
              <div className="flex items-center gap-2">
                <img
                  src={activeTrackedWorker.photoUrl}
                  alt={activeTrackedWorker.name}
                  className="w-8 h-8 rounded-full object-cover border border-emerald-400"
                />
                <div className="min-w-0">
                  <span className="text-[9px] font-black uppercase text-emerald-400 block">Worker GPS</span>
                  <p className="font-black text-white truncate">{activeTrackedWorker.name}</p>
                </div>
              </div>
              <p className="text-[10px] font-mono text-emerald-200 mt-1.5">
                {trackedWorkerPos.lat.toFixed(4)}, {trackedWorkerPos.lng.toFixed(4)} • {trackedWorkerSpeed} km/h
              </p>
            </div>

            <div className={`p-2.5 rounded-2xl border ${trackingPerspective === 'worker_tracks_customer' ? 'bg-amber-950/50 border-amber-400/60' : 'bg-slate-900 border-slate-700'}`}>
              <div className="flex items-center justify-between gap-1">
                <span className="text-[9px] font-black uppercase text-cyan-300 block">Customer Service GPS</span>
                {trackedBookingDestination && (
                  <button
                    type="button"
                    onClick={() => setTrackedBookingDestination(null)}
                    className="text-[9px] font-black text-amber-300 hover:underline cursor-pointer"
                  >
                    Reset
                  </button>
                )}
              </div>
              <p className="font-black text-white truncate mt-0.5">{activeTrackDest.label || customerLocation.area || 'Service Location'}</p>
              <p className="text-[10px] font-mono text-slate-300 mt-2">
                {activeTrackDest.lat.toFixed(4)}, {activeTrackDest.lng.toFixed(4)}
              </p>
            </div>
          </div>

          {/* Route Distance/ETA + Socket Telemetry + Select Artisan */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-900/90 px-3 py-2 rounded-2xl border border-slate-800 text-xs">
            <div className="flex items-center gap-2 flex-wrap">
              <RouteIcon size={14} className="text-cyan-400" />
              <span className="font-black text-cyan-300">{liveRouteMetrics.distanceText || liveTrackDistanceLabel}</span>
              <span className="text-slate-500">•</span>
              <span className="font-bold text-amber-300">ETA {liveRouteMetrics.durationText || `~${liveTrackEtaMins} mins`}</span>
              {mainTrackTelemetry && (
                <span className="text-[10px] font-mono bg-emerald-950/80 text-emerald-300 px-1.5 py-0.5 rounded border border-emerald-500/30">
                  {mainTrackTelemetry.progressPercent}% route • {isTrackingSocketConnected ? 'WS Live' : 'Sub Live'}
                </span>
              )}
            </div>

            {!activeBooking && workers.length > 1 && (
              <select
                value={activeTrackedWorker.id}
                onChange={(e) => {
                  const nextW = workers.find((w) => w.id === e.target.value);
                  setTrackedWorkerId(e.target.value);
                  if (nextW?.location) {
                    const dist = calculateDistanceKm(nextW.location.lat, nextW.location.lng, activeTrackDest.lat, activeTrackDest.lng);
                    setTrackedWorkerPos(dist <= 30 ? nextW.location : {
                      lat: activeTrackDest.lat - 0.0088,
                      lng: activeTrackDest.lng + 0.0074
                    });
                  }
                }}
                className="bg-slate-800 border border-slate-600 rounded-lg px-2 py-1 text-[11px] font-bold text-white outline-none"
                aria-label="Select Artisan to Track"
              >
                {workers.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name} ({w.skills[0]})
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Camera Focus + Live GPS Sharing + Socket Route Motion Controls */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setTrackingCameraFocus('fit');
                setCameraTrigger((t) => t + 1);
              }}
              className={`px-2.5 py-1.5 rounded-xl text-[11px] font-black cursor-pointer ${
                trackingCameraFocus === 'fit' ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-300 hover:text-white'
              }`}
            >
              📍 Fit Route
            </button>
            <button
              type="button"
              onClick={() => {
                setTrackingCameraFocus('worker');
                setCameraTrigger((t) => t + 1);
              }}
              className={`px-2.5 py-1.5 rounded-xl text-[11px] font-black cursor-pointer ${
                trackingCameraFocus === 'worker' ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300 hover:text-white'
              }`}
            >
              🏍️ Worker
            </button>
            <button
              type="button"
              onClick={() => {
                setTrackingCameraFocus('customer');
                setCameraTrigger((t) => t + 1);
              }}
              className={`px-2.5 py-1.5 rounded-xl text-[11px] font-black cursor-pointer ${
                trackingCameraFocus === 'customer' ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300 hover:text-white'
              }`}
            >
              🏠 Customer
            </button>

            <button
              type="button"
              onClick={() => setIsSharingLiveGps((v) => !v)}
              className={`px-2.5 py-1.5 rounded-xl text-[11px] font-black cursor-pointer flex items-center gap-1 ${
                isSharingLiveGps ? 'bg-rose-600 text-white animate-pulse' : 'bg-slate-800 text-cyan-300 hover:text-white'
              }`}
              title="Broadcast real device GPS coordinates"
            >
              <Radio size={11} />
              <span>{isSharingLiveGps ? 'GPS Live ON' : 'Share My GPS'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const next = !isSimulatingLiveMove;
                setIsSimulatingLiveMove(next);
                trackingSocket.control(mainTrackingRoomId, next ? 'play' : 'pause');
              }}
              className={`px-2.5 py-1.5 rounded-xl text-[11px] font-black cursor-pointer flex items-center gap-1 ${
                isSimulatingLiveMove ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' : 'bg-slate-800 text-slate-400'
              }`}
            >
              {isSimulatingLiveMove ? <Pause size={11} /> : <Play size={11} />}
              <span>{isSimulatingLiveMove ? 'Route Live' : 'Paused'}</span>
            </button>

            <a
              href={`https://www.google.com/maps/dir/?api=1&origin=${customerLocation.lat},${customerLocation.lng}&destination=${
                trackingPerspective === 'worker_tracks_customer'
                  ? `${activeTrackDest.lat},${activeTrackDest.lng}`
                  : `${trackedWorkerPos.lat},${trackedWorkerPos.lng}`
              }&travelmode=driving`}
              target="_blank"
              rel="noopener noreferrer"
              className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-cyan-500/40 rounded-xl text-[11px] font-black flex items-center gap-1"
              title="Open live GPS turn-by-turn directions from your GPS location"
            >
              <Navigation size={11} />
              <span>Directions</span>
              <ExternalLink size={10} />
            </a>

            {activeBooking ? (
              <button
                type="button"
                onClick={onOpenLiveTracker}
                className="ml-auto px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl text-[11px] font-black cursor-pointer"
              >
                Full Booking Tracker →
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onSelectWorkerToBook(activeTrackedWorker)}
                className="ml-auto px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-[11px] font-black cursor-pointer"
              >
                Book {activeTrackedWorker.name.split(' ')[0]} →
              </button>
            )}
          </div>
        </div>
      )}

      {/* BOTTOM FLOATING DETAILS SHEET */}
      
      {/* 1. Selected Worker Details Drawer */}
      {selectedWorker && (
        <div className="absolute bottom-4 left-4 right-4 sm:left-auto sm:right-4 z-30 max-w-sm bg-white text-slate-900 rounded-3xl p-4 shadow-2xl border border-slate-200 animate-in slide-in-from-bottom-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl overflow-hidden border-2 border-blue-600 flex-shrink-0">
                <img
                  src={selectedWorker.photoUrl}
                  alt={selectedWorker.name}
                  className="w-full h-full object-cover"
                />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <h4 className="font-black text-sm text-slate-900">{selectedWorker.name}</h4>
                  <BadgeCheck size={14} className="text-blue-600" />
                </div>
                <p className="text-xs text-slate-500 font-semibold">{selectedWorker.skills.join(', ')}</p>
                <div className="flex items-center gap-2 text-xs font-bold mt-0.5">
                  <span className="text-amber-500 flex items-center gap-0.5">
                    <Star size={11} fill="currentColor" /> {selectedWorker.rating} ({selectedWorker.reviewsCount || 42})
                  </span>
                  <span className="text-slate-400">•</span>
                  <span className="text-emerald-700 bg-emerald-50 px-2 py-0.2 rounded-full text-[10px] font-black border border-emerald-200">
                    0% Commission Pro
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSelectedWorker(null)}
              className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 cursor-pointer"
            >
              ✕
            </button>
          </div>

          <div className="mt-3 pt-3 border-t border-slate-100 flex flex-col gap-2">
            {selectedWorker.location && (
              <div className="flex items-center gap-2">
                <a
                  href={`https://www.google.com/maps/dir/?api=1&origin=${customerLocation.lat},${customerLocation.lng}&destination=${
                    calculateDistanceKm(selectedWorker.location.lat, selectedWorker.location.lng, customerLocation.lat, customerLocation.lng) <= 30
                      ? `${selectedWorker.location.lat},${selectedWorker.location.lng}`
                      : `${(customerLocation.lat - 0.0088).toFixed(6)},${(customerLocation.lng + 0.0074).toFixed(6)}`
                  }&travelmode=driving`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 py-2 px-3 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-all"
                  title="Navigate from your live GPS location"
                >
                  <Navigation size={13} className="text-blue-600" />
                  <span>Directions from My GPS</span>
                  <ExternalLink size={11} className="text-slate-400" />
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setTrackedWorkerId(selectedWorker.id);
                    const dist = calculateDistanceKm(selectedWorker.location!.lat, selectedWorker.location!.lng, customerLocation.lat, customerLocation.lng);
                    setTrackedWorkerPos(dist <= 30 ? selectedWorker.location! : {
                      lat: customerLocation.lat - 0.0088,
                      lng: customerLocation.lng + 0.0074
                    });
                    setMapPartyMode('live_tracking');
                    setTrackingCameraFocus('fit');
                    setSelectedWorker(null);
                  }}
                  className="px-3 py-2 bg-cyan-50 hover:bg-cyan-100 text-cyan-800 border border-cyan-200 font-black text-xs rounded-xl cursor-pointer transition-all"
                >
                  Route on Map
                </button>
              </div>
            )}

            <div className="flex items-center gap-2">
              {role === 'customer' ? (
                <button
                  type="button"
                  onClick={() => {
                    onSelectWorkerToBook(selectedWorker);
                    setSelectedWorker(null);
                  }}
                  className="flex-1 py-3 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-md transition-all cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Zap size={14} className="fill-current text-amber-300" />
                  <span>
                    {(selectedWorker.isVolunteer || selectedWorker.basePrice === 0 || selectedWorker.id.startsWith('hygiene-'))
                      ? 'Request Community Volunteer (Free Service)'
                      : `⚡ Instant Book Artisan (₹${selectedWorker.basePrice || 350}/hr)`}
                  </span>
                  <ArrowRight size={13} />
                </button>
              ) : (
                <div className="flex items-center gap-2 w-full">
                  {selectedWorker.id === workers[0]?.id ? (
                    <button
                      type="button"
                      onClick={() => {
                        setMapPartyMode('worker_party');
                        setSelectedWorker(null);
                      }}
                      className="flex-1 py-3 bg-amber-600 hover:bg-amber-700 active:scale-95 text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-md transition-all cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <Zap size={14} className="fill-current text-amber-300" />
                      <span>⚡ Find Gigs & Go to Work</span>
                      <ArrowRight size={13} />
                    </button>
                  ) : (
                    <a
                      href="tel:+919820111223"
                      className="flex-1 py-3 bg-slate-900 hover:bg-slate-800 active:scale-95 text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-md transition-all cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <Phone size={13} />
                      <span>Contact Peer Artisan</span>
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 2. Selected Dump Truck Details Drawer */}
      {selectedDumpTruck && (
        <div className="absolute bottom-4 left-4 right-4 sm:left-auto sm:right-4 z-30 max-w-sm bg-slate-900/95 text-white rounded-3xl p-4 shadow-2xl border-2 border-emerald-500/50 backdrop-blur-md animate-in slide-in-from-bottom-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-500 text-white flex items-center justify-center flex-shrink-0 shadow-lg">
                <Truck size={22} />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <h4 className="font-black text-sm text-white">Truck #{selectedDumpTruck.regNumber}</h4>
                  <span className="text-[9px] bg-amber-400 text-slate-950 font-black px-1.5 py-0.2 rounded uppercase">
                    Demo Radar
                  </span>
                </div>
                <p className="text-xs text-emerald-300 font-semibold">{selectedDumpTruck.driverName} • {selectedDumpTruck.driverPhone}</p>
                <p className="text-[10px] text-slate-400 mt-0.5">Speed: {selectedDumpTruck.speedKmH} km/h • Waste: {selectedDumpTruck.wasteType}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSelectedDumpTruck(null)}
              className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-slate-400 cursor-pointer"
            >
              ✕
            </button>
          </div>

          <div className="mt-3 p-2.5 bg-emerald-950/60 rounded-xl border border-emerald-500/30 text-xs">
            <span className="text-[10px] text-emerald-400 font-bold uppercase block">Next Stop:</span>
            <span className="font-black text-white">{selectedDumpTruck.nextLocality}</span>
            <span className="text-slate-400 block text-[10px] mt-0.5">Arriving in ~{selectedDumpTruck.etaMinutes} minutes</span>
          </div>

          {/* Automatic 3-Minute Municipal Ring Bell System */}
          <div className="mt-3 p-2.5 bg-slate-900/95 rounded-2xl border border-amber-400/40 text-xs space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="relative flex h-2.5 w-2.5">
                  <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${autoBellEnabled ? 'bg-amber-400' : 'bg-slate-500'}`} />
                  <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${autoBellEnabled ? 'bg-amber-400' : 'bg-slate-500'}`} />
                </span>
                <div>
                  <span className="text-[10px] text-slate-300 font-black uppercase tracking-wider block">
                    Auto-Bell (Every 3 Mins)
                  </span>
                  <span className="font-mono font-bold text-amber-300 text-[11px]">
                    {autoBellEnabled 
                      ? `Next Chime in: ${Math.floor(bellCountdownSec / 60)}m ${String(bellCountdownSec % 60).padStart(2, '0')}s` 
                      : 'Auto-Chime Paused'}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setAutoBellEnabled(!autoBellEnabled)}
                className={`px-2.5 py-1 text-[10px] font-black uppercase rounded-lg border transition-all cursor-pointer ${
                  autoBellEnabled 
                    ? 'bg-emerald-600/40 text-emerald-300 border-emerald-500/60' 
                    : 'bg-slate-800 text-slate-400 border-slate-700'
                }`}
              >
                {autoBellEnabled ? 'Active (ON)' : 'Muted (OFF)'}
              </button>
            </div>

            {/* Audio Synthesizer Horn & Manual 4-Ring Bell Triggers */}
            <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-800">
              <button
                type="button"
                onClick={() => {
                  soundService.playDumpTruckRingBell();
                  setTruckNotificationToast("🔔 Swachhata Garbage Van Bell ringing! Door-to-door waste collection is active.");
                }}
                className="py-2 px-2 bg-gradient-to-r from-amber-500 to-amber-400 hover:from-amber-400 hover:to-amber-300 text-slate-950 rounded-xl font-black text-[11px] uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-md active:scale-95 transition-all cursor-pointer"
                title="Ring authentic municipal garbage collection van bell now"
              >
                <Bell size={13} className="text-slate-950 fill-slate-950" />
                <span>Ring Bell Now 🔔</span>
              </button>

              <button
                type="button"
                onClick={() => soundService.playSwachhataTruckHorn()}
                className="py-2 px-2 bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-400/30 rounded-xl font-black text-[11px] uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-sm active:scale-95 transition-all cursor-pointer"
                title="Play Swachhata Garbage Van melodic horn chime"
              >
                <Volume2 size={13} />
                <span>Hear Horn 🎵</span>
              </button>
            </div>
          </div>

          <div className="mt-2 flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setTruckAlertSubscribed(prev => ({
                  ...prev,
                  [selectedDumpTruck.id]: !prev[selectedDumpTruck.id]
                }));
              }}
              className={`flex-1 py-2.5 rounded-xl font-black text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                truckAlertSubscribed[selectedDumpTruck.id]
                  ? 'bg-emerald-600 text-white'
                  : 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-400/50'
              }`}
            >
              <Bell size={13} />
              <span>{truckAlertSubscribed[selectedDumpTruck.id] ? 'Subscribed to 500m Alert ✓' : 'Notify on 500m Arrival'}</span>
            </button>

            <a
              href={`https://www.google.com/maps/dir/?api=1&origin=${customerLocation.lat},${customerLocation.lng}&destination=${selectedDumpTruck.location.lat},${selectedDumpTruck.location.lng}&travelmode=driving`}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-2.5 bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-cyan-500/40 rounded-xl font-black text-xs flex items-center gap-1"
              title="Get GPS directions to this vehicle"
            >
              <Navigation size={13} />
              <span>Directions</span>
            </a>
          </div>
        </div>
      )}

      {/* 3. Selected Job Site Drawer */}
      {selectedJobSite && (
        <div className="absolute bottom-4 left-4 right-4 sm:left-auto sm:right-4 z-30 max-w-sm bg-white text-slate-900 rounded-3xl p-4 shadow-2xl border border-slate-200 animate-in slide-in-from-bottom-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-[9px] font-black uppercase text-amber-900 bg-amber-100 px-2 py-0.5 rounded-full inline-block">
                {role === 'worker' ? `Urgent Gig • ₹${selectedJobSite.price}` : `Service Request • Est. ₹${selectedJobSite.price}`}
              </span>
              <h4 className="font-black text-sm text-slate-900 mt-1">{selectedJobSite.title}</h4>
              <p className="text-xs text-slate-600 mt-0.5">{selectedJobSite.description}</p>
              <p className="text-[10px] text-slate-400 mt-1">📍 {selectedJobSite.location}</p>
            </div>

            <button
              type="button"
              onClick={() => setSelectedJobSite(null)}
              className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 cursor-pointer"
            >
              ✕
            </button>
          </div>

          <div className="mt-3 pt-3 border-t border-slate-100 flex flex-col gap-2">
            {selectedJobSite.coordinates && (
              <a
                href={`https://www.google.com/maps/dir/?api=1&origin=${customerLocation.lat},${customerLocation.lng}&destination=${
                  calculateDistanceKm(selectedJobSite.coordinates.lat, selectedJobSite.coordinates.lng, customerLocation.lat, customerLocation.lng) <= 30
                    ? `${selectedJobSite.coordinates.lat},${selectedJobSite.coordinates.lng}`
                    : `${(customerLocation.lat + 0.0042).toFixed(6)},${(customerLocation.lng - 0.0038).toFixed(6)}`
                }&travelmode=driving`}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-2 px-3 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-all"
                title="Open turn-by-turn directions from your GPS location"
              >
                <Navigation size={13} className="text-blue-600" />
                <span>Directions from My GPS</span>
                <ExternalLink size={11} className="text-slate-400" />
              </a>
            )}
            <div className="flex items-center gap-2">
              {role === 'worker' ? (
                <button
                  type="button"
                  onClick={() => {
                    if (onAcceptJobFromMap) {
                      onAcceptJobFromMap(selectedJobSite);
                      setSelectedJobSite(null);
                    }
                  }}
                  className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-lg transition-all cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Zap size={14} className="fill-current text-amber-300" />
                  <span>⚡ Go & Work There (Accept Job ₹{selectedJobSite.price})</span>
                  <Navigation size={13} />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    const match = workers.find(w => 
                      w.skills.some(s => s.toLowerCase().includes(selectedJobSite.category.toLowerCase()))
                    ) || workers[0];
                    onSelectWorkerToBook(match);
                    setSelectedJobSite(null);
                  }}
                  className="flex-1 py-3 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-md transition-all cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Zap size={14} className="fill-current text-amber-300" />
                  <span>⚡ Instant Book Artisan for This Work</span>
                  <ArrowRight size={13} />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 4. Selected Person & Booking Details Drawer */}
      {selectedPersonBooking && (
        <div className="absolute bottom-4 left-4 right-4 sm:left-auto sm:right-4 z-30 max-w-sm bg-white text-slate-900 rounded-3xl p-4 shadow-2xl border-2 border-indigo-400/80 animate-in slide-in-from-bottom-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="relative w-12 h-12 rounded-2xl overflow-hidden border-2 border-indigo-600 flex-shrink-0">
                <img
                  src={selectedPersonBooking.avatar}
                  alt={selectedPersonBooking.customerName}
                  className="w-full h-full object-cover"
                  onError={(e: any) => {
                    e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(selectedPersonBooking.customerName)}&background=3730a3&color=fff`;
                  }}
                />
                <span className="absolute bottom-0.5 right-0.5 w-2.5 h-2.5 bg-emerald-500 rounded-full border border-white" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <h4 className="font-black text-sm text-slate-900">{selectedPersonBooking.customerName}</h4>
                  <BadgeCheck size={14} className="text-emerald-600" />
                  <span className="text-[9px] font-black bg-indigo-50 text-indigo-700 px-1.5 py-0.2 rounded border border-indigo-200">
                    {selectedPersonBooking.serviceCategory}
                  </span>
                </div>
                <p className="text-xs text-slate-500 font-semibold">{selectedPersonBooking.locationArea} • {selectedPersonBooking.phone}</p>
                <div className="flex items-center gap-1.5 text-xs mt-0.5">
                  <span className="text-amber-500 font-black flex items-center gap-0.5">
                    <Star size={11} fill="currentColor" /> {selectedPersonBooking.clientRating}
                  </span>
                  <span className="text-slate-400">•</span>
                  <span className="text-emerald-700 font-black text-[10px]">
                    Active Booking ({selectedPersonBooking.bookedAgo})
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSelectedPersonBooking(null)}
              className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 cursor-pointer"
            >
              ✕
            </button>
          </div>

          {/* Service Title & Price Badge */}
          <div className="mt-3 p-2.5 bg-slate-50 rounded-2xl border border-slate-200/80">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-slate-900">{selectedPersonBooking.serviceTitle}</span>
              <span className="text-sm font-black text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-xl border border-emerald-200">
                ₹{selectedPersonBooking.price}
              </span>
            </div>
            <p className="text-[11px] text-slate-600 mt-1 leading-snug">{selectedPersonBooking.description}</p>
            {selectedPersonBooking.clientReviewQuote && (
              <div className="mt-2 text-[10px] text-slate-500 italic bg-white p-2 rounded-xl border border-slate-100 flex items-start gap-1">
                <span>💬</span>
                <span>"{selectedPersonBooking.clientReviewQuote}"</span>
              </div>
            )}
          </div>

          {/* Live Worker Route-Following Subscription Card for CustomerMapBooking */}
          {selectedBookingTelemetry && (
            <div className="mt-2.5 p-3 bg-slate-950 text-white rounded-2xl border border-cyan-500/40 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping flex-shrink-0" />
                  <div className="min-w-0">
                    <span className="text-[9px] font-black uppercase text-cyan-300 block">
                      {isTrackingSocketConnected ? 'LIVE ROUTE SOCKET' : 'LIVE ROUTE SUBSCRIPTION'}
                    </span>
                    <p className="text-xs font-black truncate">{selectedBookingTelemetry.workerName}</p>
                  </div>
                </div>
                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 flex-shrink-0">
                  {selectedBookingTelemetry.status === 'arrived'
                    ? 'Arrived!'
                    : selectedBookingTelemetry.status === 'paused'
                    ? 'Paused'
                    : `~${selectedBookingTelemetry.etaMinutes}m • ${selectedBookingTelemetry.speedKmH} km/h`}
                </span>
              </div>

              {/* Route Progress Bar */}
              <div className="space-y-1">
                <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all duration-500"
                    style={{ width: `${selectedBookingTelemetry.progressPercent}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[10px] text-slate-300 font-mono">
                  <span>{selectedBookingTelemetry.progressPercent}% along route</span>
                  <span>
                    {selectedBookingTelemetry.remainingMeters < 1000
                      ? `${selectedBookingTelemetry.remainingMeters}m left`
                      : `${(selectedBookingTelemetry.remainingMeters / 1000).toFixed(1)} km left`}
                  </span>
                </div>
              </div>

              {/* Controls: Play/Pause, Restart, Switch to Full 2-Way Route Focus */}
              <div className="flex items-center gap-1.5 pt-0.5">
                <button
                  type="button"
                  onClick={() =>
                    trackingSocket.control(
                      `cmb-${selectedPersonBooking.id}`,
                      selectedBookingTelemetry.status === 'paused' ? 'play' : 'pause'
                    )
                  }
                  className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-cyan-300 rounded-lg text-[10px] font-black flex items-center gap-1 cursor-pointer"
                >
                  {selectedBookingTelemetry.status === 'paused' ? <Play size={10} /> : <Pause size={10} />}
                  <span>{selectedBookingTelemetry.status === 'paused' ? 'Resume' : 'Pause'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => trackingSocket.control(`cmb-${selectedPersonBooking.id}`, 'reset')}
                  className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-[10px] font-black flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw size={10} />
                  <span>Replay</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const matchedW =
                      workers.find((w) => w.id === selectedBookingTelemetry.workerId) || workers[0];
                    if (matchedW) setTrackedWorkerId(matchedW.id);
                    setTrackedWorkerPos(selectedBookingTelemetry.position);
                    setTrackedBookingDestination({
                      lat: selectedPersonBooking.location.lat,
                      lng: selectedPersonBooking.location.lng,
                      label: `${selectedPersonBooking.customerName} (${selectedPersonBooking.locationArea})`
                    });
                    setMapPartyMode('live_tracking');
                    setTrackingCameraFocus('fit');
                    setSelectedPersonBooking(null);
                  }}
                  className="ml-auto px-2.5 py-1 bg-cyan-500 hover:bg-cyan-400 text-slate-950 rounded-lg text-[10px] font-black cursor-pointer"
                >
                  2-Way Track →
                </button>
              </div>
            </div>
          )}

          {/* Worker Mode: Go & Work There (Accept Job) vs Customer Mode: Instant Book Service */}
          <div className="mt-3 flex flex-col gap-2">
            <a
              href={`https://www.google.com/maps/dir/?api=1&origin=${customerLocation.lat},${customerLocation.lng}&destination=${selectedPersonBooking.location.lat},${selectedPersonBooking.location.lng}&travelmode=driving`}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-2 px-3 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-all"
              title="Navigate from your live GPS location to this customer booking"
            >
              <Navigation size={13} className="text-indigo-600" />
              <span>Directions from My GPS</span>
              <ExternalLink size={11} className="text-slate-400" />
            </a>

            <div className="flex items-center gap-2">
              {role === 'worker' ? (
                <button
                  type="button"
                  onClick={() => {
                    if (onAcceptBookingFromMap) {
                      onAcceptBookingFromMap(selectedPersonBooking);
                    } else if (onAcceptJobFromMap) {
                      onAcceptJobFromMap({
                        id: selectedPersonBooking.id,
                        title: selectedPersonBooking.serviceTitle,
                        description: selectedPersonBooking.description,
                        category: selectedPersonBooking.serviceCategory.toLowerCase() as any,
                        status: 'assigned',
                        isEmergency: true,
                        location: selectedPersonBooking.locationArea,
                        coordinates: selectedPersonBooking.location,
                        price: selectedPersonBooking.price,
                        customerName: selectedPersonBooking.customerName,
                        customerPhone: selectedPersonBooking.phone
                      });
                    }
                    setSelectedPersonBooking(null);
                  }}
                  className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-lg transition-all cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Zap size={14} className="fill-current text-amber-300" />
                  <span>⚡ Go & Work There (Accept Job ₹{selectedPersonBooking.price})</span>
                  <Navigation size={13} />
                </button>
              ) : (
                <div className="flex items-center gap-2 w-full">
                  <button
                    type="button"
                    onClick={() => {
                      const match = workers.find(w => 
                        w.skills.some(s => s.toLowerCase().includes(selectedPersonBooking.serviceCategory.toLowerCase()))
                      ) || workers[0];
                      onSelectWorkerToBook(match);
                      setSelectedPersonBooking(null);
                    }}
                    className="flex-1 py-3 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-md transition-all cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <Zap size={14} className="fill-current text-amber-300" />
                    <span>⚡ Instant Book Service (₹{selectedPersonBooking.price})</span>
                    <ArrowRight size={13} />
                  </button>
                  <a
                    href={`tel:${selectedPersonBooking.phone}`}
                    className="px-3.5 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-all cursor-pointer flex items-center gap-1"
                    title="Call Directly"
                  >
                    <Phone size={13} />
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Floating Active Booking Tracker Quick Pill */}
      {activeBooking && (
        <button
          type="button"
          onClick={onOpenLiveTracker}
          className="absolute bottom-4 left-4 z-20 px-4 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-2xl font-black text-xs flex items-center gap-2 shadow-2xl animate-bounce cursor-pointer"
        >
          <Bike size={16} />
          <span>Tracking {activeBooking.worker.name} (~{activeBooking.etaMinutes}m away)</span>
        </button>
      )}
    </div>
  );
};

export default LiveMapExplorer;
