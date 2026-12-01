import React, { useState, useEffect, useRef } from 'react';
import { APIProvider, Map, AdvancedMarker, useMap, useMapsLibrary, useApiLoadingStatus, APILoadingStatus, ColorScheme } from '@vis.gl/react-google-maps';
import { 
  X, 
  Phone, 
  MessageSquare, 
  MapPin, 
  Star, 
  Copy, 
  Check, 
  Sparkles,
  CheckCircle2,
  ShieldCheck,
  QrCode,
  Navigation,
  Camera,
  Bell,
  Home,
  Calendar,
  User,
  HelpCircle,
  Smartphone,
  RefreshCw,
  XCircle,
  LocateFixed,
  Compass,
  Satellite,
  Mountain,
  Layers,
  Map as MapIcon,
  Car,
  Radio,
  Moon,
  Receipt
} from 'lucide-react';
import { BookingRecord, BookingStatus, Review } from '../types';
import { calculateDistanceKm } from '../services/locationService';
import FallbackInteractiveMap, { MapModeType } from './FallbackInteractiveMap';
import SvgUpiQrCode from './SvgUpiQrCode';
import { hapticService } from '../services/hapticService';
import {
  trackingSocket,
  resolveRoadRoute,
  buildStreetGridRoute,
  splitRouteAroundWorker,
  generateVariedWorkerOrigin,
  extractGoogleRoutePath,
  densifyRoutePath,
  LatLngPoint
} from '../services/trackingSocketService';
import {
  useGoogleMapsApiKey,
  getInitialGoogleMapsApiKey,
  dispatchGoogleMapsError
} from '../services/googleMapsConfig';

interface LiveWorkerTrackerModalProps {
  booking: BookingRecord;
  onClose: () => void;
  onCancelBooking: (bookingId: string) => void;
  onCallWorker: (workerName: string) => void;
  onChatWorker: (workerName: string) => void;
  onJobComplete: (booking: BookingRecord) => void;
  onAddWorkReview?: (workerId: string, review: Review, lastPlace: string, lastPhoto: string) => void;
  onNavigateView?: (view: 'home' | 'jobs' | 'profile' | 'support') => void;
  onOpenBill?: (booking: BookingRecord) => void;
}

const TrackerMapController: React.FC<{
  mapFocus: 'fit' | 'worker' | 'customer';
  focusNonce: number;
  originPos: LatLngPoint;
  workerPos: LatLngPoint;
  customerPos: LatLngPoint;
  coveredPath: LatLngPoint[];
  remainingPath: LatLngPoint[];
  showTraffic: boolean;
  onRoadRouteResolved?: (pts: LatLngPoint[]) => void;
  onLoadFailure: () => void;
}> = ({
  mapFocus,
  focusNonce,
  originPos,
  workerPos,
  customerPos,
  coveredPath,
  remainingPath,
  showTraffic,
  onRoadRouteResolved,
  onLoadFailure
}) => {
  const map = useMap();
  const status = useApiLoadingStatus();
  const routesLib = useMapsLibrary('routes') as any;
  const trafficRef = useRef<any>(null);
  const linesRef = useRef<any[]>([]);
  const latestWorkerRef = useRef(workerPos);
  const latestCustomerRef = useRef(customerPos);
  const resolvedKeyRef = useRef<string>('');
  latestWorkerRef.current = workerPos;
  latestCustomerRef.current = customerPos;

  useEffect(() => {
    if (status === APILoadingStatus.AUTH_FAILURE) {
      dispatchGoogleMapsError('AUTH_FAILURE');
      onLoadFailure();
    } else if (status === APILoadingStatus.FAILED) {
      onLoadFailure();
    }
  }, [status, onLoadFailure]);

  useEffect(() => {
    if (!map) return;
    const gMaps = (window as any).google?.maps;
    const wPos = latestWorkerRef.current;
    const cPos = latestCustomerRef.current;
    if (mapFocus === 'worker') {
      map.panTo(wPos);
      map.setZoom(16);
    } else if (mapFocus === 'customer') {
      map.panTo(cPos);
      map.setZoom(16);
    } else if (gMaps?.LatLngBounds) {
      const bounds = new gMaps.LatLngBounds();
      bounds.extend(wPos);
      bounds.extend(cPos);
      map.fitBounds(bounds, { top: 60, bottom: 45, left: 40, right: 40 });
    }
  }, [map, mapFocus, focusNonce]);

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

  // Resolve full Google Maps Routes API road geometry once per origin->destination pair
  useEffect(() => {
    if (!routesLib?.Route?.computeRoutes) return;
    const key = `${originPos.lat.toFixed(4)},${originPos.lng.toFixed(4)}->${customerPos.lat.toFixed(4)},${customerPos.lng.toFixed(4)}`;
    if (resolvedKeyRef.current === key) return;
    let cancelled = false;

    routesLib.Route.computeRoutes({
      origin: originPos,
      destination: customerPos,
      travelMode: routesLib.TravelMode?.DRIVING || 'DRIVING',
      fields: ['durationMillis', 'distanceMeters', 'path', 'legs']
    })
      .then((res: any) => {
        if (cancelled) return;
        const primary = res?.routes?.[0];
        const rawPts = extractGoogleRoutePath(primary);
        if (rawPts.length >= 2) {
          const pts = densifyRoutePath(rawPts, 45);
          resolvedKeyRef.current = key;
          onRoadRouteResolved?.(pts);
        }
      })
      .catch((err: any) => {
        const msg = String(err?.message || err || '');
        if (
          msg.includes('RESOURCE_EXHAUSTED') ||
          msg.includes('OVER_QUERY_LIMIT') ||
          msg.includes('429') ||
          msg.includes('Quota')
        ) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [routesLib, originPos.lat, originPos.lng, customerPos.lat, customerPos.lng, onRoadRouteResolved]);

  // Render live covered trail (emerald) + remaining road polyline (sky-blue) along actual road turns
  useEffect(() => {
    const gMaps = (window as any).google?.maps;
    if (!map || !gMaps?.Polyline) return;

    linesRef.current.forEach((l) => l.setMap(null));
    linesRef.current = [];

    const nextLines: any[] = [];
    if (coveredPath.length >= 2) {
      nextLines.push(
        new gMaps.Polyline({
          path: coveredPath,
          geodesic: true,
          strokeColor: '#10b981',
          strokeOpacity: 0.85,
          strokeWeight: 5,
          map
        })
      );
    }

    const activeRemaining =
      remainingPath.length >= 2 ? remainingPath : buildStreetGridRoute(workerPos, customerPos);
    if (activeRemaining.length >= 2) {
      nextLines.push(
        new gMaps.Polyline({
          path: activeRemaining,
          geodesic: true,
          strokeColor: '#0ea5e9',
          strokeOpacity: 0.95,
          strokeWeight: 5,
          map
        })
      );
    }

    linesRef.current = nextLines;

    return () => {
      linesRef.current.forEach((l) => l.setMap(null));
      linesRef.current = [];
    };
  }, [map, coveredPath, remainingPath, workerPos, customerPos]);

  return null;
};

const LiveWorkerTrackerModal: React.FC<LiveWorkerTrackerModalProps> = ({
  booking,
  onClose,
  onCancelBooking,
  onCallWorker,
  onChatWorker,
  onJobComplete,
  onAddWorkReview,
  onNavigateView,
  onOpenBill
}) => {
  const [currentStatus, setCurrentStatus] = useState<BookingStatus>(booking.status || 'heading_to_location');
  const [etaMinutes, setEtaMinutes] = useState<number>(booking.etaMinutes || 8);
  const [distanceKm, setDistanceKm] = useState<number>(booking.distanceKm || 1.8);
  const [copiedOtp, setCopiedOtp] = useState(false);
  const [workerEnteredOtp, setWorkerEnteredOtp] = useState('');
  const [otpError, setOtpError] = useState(false);

  // Dual-Party Map Tracking Perspective: 'customer' (tracking worker) vs 'worker' (where worker has to go & work)
  const [trackingParty, setTrackingParty] = useState<'customer' | 'worker'>('customer');
  const [mapFocus, setMapFocus] = useState<'fit' | 'worker' | 'customer'>('fit');
  const [focusNonce, setFocusNonce] = useState<number>(0);
  const [mapTypeId, setMapTypeId] = useState<MapModeType>('roadmap');
  const [isNightMode, setIsNightMode] = useState<boolean>(false);
  const [showTraffic, setShowTraffic] = useState<boolean>(false);
  const [isSharingLiveGps, setIsSharingLiveGps] = useState<boolean>(false);
  const [customerLivePos, setCustomerLivePos] = useState<{ lat: number; lng: number }>({
    lat: booking.customerLocation.lat,
    lng: booking.customerLocation.lng
  });
  const { apiKey: googleMapsApiKey, isResolving: isResolvingMapsKey } = useGoogleMapsApiKey();
  const [isTrackerMapReady, setIsTrackerMapReady] = useState<boolean>(false);
  const [mapsLoadError, setMapsLoadError] = useState<boolean>(() => !getInitialGoogleMapsApiKey());
  const [mapRetryKey, setMapRetryKey] = useState<number>(0);
  const [mapErrorLabel, setMapErrorLabel] = useState<string | null>(null);

  useEffect(() => {
    if (googleMapsApiKey && !mapErrorLabel) {
      setMapsLoadError(false);
    } else if (!isResolvingMapsKey && !googleMapsApiKey) {
      setMapsLoadError(true);
    }
  }, [googleMapsApiKey, isResolvingMapsKey, mapErrorLabel]);

  useEffect(() => {
    const handleInvalidKey = () => {
      setMapErrorLabel('Maps key restricted/invalid');
      setMapsLoadError(true);
    };
    const handleQuota = () => {
      setMapErrorLabel('Maps quota limit reached');
      setMapsLoadError(true);
    };
    window.addEventListener('gmp-invalid-key', handleInvalidKey);
    window.addEventListener('gmp-quota-exceeded', handleQuota);
    return () => {
      window.removeEventListener('gmp-invalid-key', handleInvalidKey);
      window.removeEventListener('gmp-quota-exceeded', handleQuota);
    };
  }, []);

  useEffect(() => {
    if (!googleMapsApiKey || mapsLoadError || isTrackerMapReady) return;
    const timer = setTimeout(() => {
      setIsTrackerMapReady((ready) => {
        if (!ready) {
          setMapErrorLabel('Map load timed out');
          setMapsLoadError(true);
        }
        return ready;
      });
    }, 14000);
    return () => clearTimeout(timer);
  }, [googleMapsApiKey, mapsLoadError, isTrackerMapReady, mapRetryKey]);

  useEffect(() => {
    if (!isSharingLiveGps || typeof navigator === 'undefined' || !navigator.geolocation) return;
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        if (trackingParty === 'worker') {
          setWorkerPos(coords);
        } else {
          setCustomerLivePos(coords);
        }
      },
      (err) => console.warn('Tracker GPS watch error:', err.message),
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 10000 }
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, [isSharingLiveGps, trackingParty]);

  // Dynamic Varied Local GPS positioning: Ensures every booking spawns the worker from a realistic
  // varied neighborhood point (~1.15 - 3.05 km away along roads), avoiding static repeat origins.
  const initialOriginRef = useRef<{ bookingKey: string; pos: LatLngPoint } | null>(null);
  const custLat = booking.customerLocation?.lat || 28.6200;
  const custLng = booking.customerLocation?.lng || 77.3000;
  const bookingOriginKey = `${booking.id}-${booking.worker?.id || 'w'}`;
  if (!initialOriginRef.current || initialOriginRef.current.bookingKey !== bookingOriginKey) {
    let chosen: LatLngPoint | null = null;
    if (booking.workerCurrentLocation?.lat && booking.workerCurrentLocation?.lng) {
      const d = calculateDistanceKm(custLat, custLng, booking.workerCurrentLocation.lat, booking.workerCurrentLocation.lng);
      const isLegacyFixedOffset =
        Math.abs((custLat - booking.workerCurrentLocation.lat) - 0.0105) < 0.0002 &&
        Math.abs((custLng - booking.workerCurrentLocation.lng) - 0.0085) < 0.0002;
      const isStaticWorkerPin =
        booking.worker?.location &&
        Math.abs(booking.workerCurrentLocation.lat - booking.worker.location.lat) < 0.0001 &&
        Math.abs(booking.workerCurrentLocation.lng - booking.worker.location.lng) < 0.0001;
      if (d <= 15 && d > 0.25 && !isLegacyFixedOffset && !isStaticWorkerPin) {
        chosen = {
          lat: booking.workerCurrentLocation.lat,
          lng: booking.workerCurrentLocation.lng
        };
      }
    }
    initialOriginRef.current = {
      bookingKey: bookingOriginKey,
      pos: chosen || generateVariedWorkerOrigin({ lat: custLat, lng: custLng }, `${bookingOriginKey}-${Date.now()}`)
    };
  }
  const initialOrigin = initialOriginRef.current.pos;
  const trackingRoomId = `modal-${booking.id}`;

  // Simulated live moving coordinates for Worker following road route toward Customer
  const [workerPos, setWorkerPos] = useState<LatLngPoint>(initialOrigin);
  const [routePath, setRoutePath] = useState<LatLngPoint[]>(() =>
    buildStreetGridRoute(initialOrigin, { lat: custLat, lng: custLng })
  );
  const [routeIndex, setRouteIndex] = useState<number>(0);
  const [workerHeadingDeg, setWorkerHeadingDeg] = useState<number>(0);

  // Post-Job / In-Modal Dynamic UPI QR Generator state (accessible on completion for customer scan & worker collection)
  const [showUpiQrGenerator, setShowUpiQrGenerator] = useState<boolean>(booking.status === 'completed');
  const [finalJobAmount, setFinalJobAmount] = useState<string>(String(booking.finalPrice || 1530));
  const [workerUpiId, setWorkerUpiId] = useState<string>(booking.worker.upiId || 'ramesh.plumber@okhdfcbank');
  const [qrPaymentPaid, setQrPaymentPaid] = useState<boolean>(booking.paymentStatus === 'paid');
  const [qrPaidRef, setQrPaidRef] = useState<string | null>(booking.upiTransactionId || null);
  const [manualUtrInput, setManualUtrInput] = useState<string>('');
  const [launchedUpiApp, setLaunchedUpiApp] = useState<string | null>(null);
  const [copiedUpiLink, setCopiedUpiLink] = useState<boolean>(false);

  // Geotagged Work Proof & Dual-Rating state on completion
  const [workProofPhoto, setWorkProofPhoto] = useState<string>(
    booking.worker.lastWorkPhoto || 'https://images.unsplash.com/photo-1581244277943-fe4a9c777189?w=600&auto=format&fit=crop&q=80'
  );
  const [geotagStamp] = useState<{ lat: number; lng: number; timestamp: string }>({
    lat: booking.customerLocation.lat,
    lng: booking.customerLocation.lng,
    timestamp: new Date().toLocaleString('en-IN')
  });
  const [ratingMode, setRatingMode] = useState<'customer_to_worker' | 'worker_to_customer'>('customer_to_worker');
  const [ratingStars, setRatingStars] = useState<number>(5);
  const [selectedTags, setSelectedTags] = useState<string[]>(['Punctual', 'High Quality', 'Polite Behavior']);
  const [reviewComment, setReviewComment] = useState<string>('Excellent work completed on time with verified GPS geotag.');
  const [reviewSubmitted, setReviewSubmitted] = useState<boolean>(false);

  // Cancellation Modal state
  const [showCancelModal, setShowCancelModal] = useState<boolean>(false);
  const [cancelReason, setCancelReason] = useState<string>('Technician taking too long / High ETA');

  const workerFirstName = booking.worker.name.split(' ')[0];
  const tradeUpper = (booking.serviceCategory || booking.worker.skills[0] || 'PLUMBER').toUpperCase();
  const subLabel = booking.worker.subscriptionPlan === 'monthly' ? '₹99 subscription model' : '₹10 subscription model';

  // Live automated GPS movement strictly along road polyline waypoints (via trackingSocket + resolveRoadRoute)
  const [workerSpeed, setWorkerSpeed] = useState<number>(24);
  const localAreaName = booking.customerLocation?.area || 'Local Sector';
  const [roadStreetNames, setRoadStreetNames] = useState<string[]>([
    `${localAreaName} Main Road`,
    `${localAreaName} Commercial Avenue`,
    `${localAreaName} Market Junction`,
    `Society Approach Lane`
  ]);
  const [currentStreet, setCurrentStreet] = useState<string>(`${localAreaName} Main Road`);
  const roadStreetsRef = useRef<string[]>(roadStreetNames);
  roadStreetsRef.current = roadStreetNames;

  useEffect(() => {
    if (currentStatus !== 'worker_assigned' && currentStatus !== 'heading_to_location') {
      return;
    }

    let cancelled = false;
    let arrivedNotified = false;
    const destPt: LatLngPoint = { lat: customerLivePos.lat, lng: customerLivePos.lng };
    const starterRoute = routePath.length >= 2 ? routePath : buildStreetGridRoute(initialOrigin, destPt);

    const unsubscribe = trackingSocket.subscribe(
      {
        bookingId: trackingRoomId,
        workerId: booking.worker.id,
        workerName: booking.worker.name,
        origin: initialOrigin,
        destination: destPt,
        route: starterRoute,
        speedKmH: 26
      },
      (telemetry) => {
        if (cancelled) return;
        setWorkerPos(telemetry.position);
        setWorkerHeadingDeg(telemetry.headingDeg);
        setRouteIndex(telemetry.routeIndex);
        if (Array.isArray(telemetry.route) && telemetry.route.length >= 2) {
          setRoutePath(telemetry.route);
        }
        setWorkerSpeed(telemetry.speedKmH || 24);
        const streets = roadStreetsRef.current;
        const streetIdx = Math.min(streets.length - 1, Math.floor(((telemetry.progressPercent || 0) / 100) * streets.length));
        setCurrentStreet(streets[streetIdx] || `${localAreaName} Main Road`);

        const remKm = Math.max(0, Math.round((telemetry.remainingMeters / 1000) * 10) / 10);
        setDistanceKm(remKm);
        setEtaMinutes(telemetry.etaMinutes);

        if (
          !arrivedNotified &&
          (telemetry.status === 'arrived' || telemetry.remainingMeters <= 35 || telemetry.progressPercent >= 98)
        ) {
          arrivedNotified = true;
          setWorkerPos(destPt);
          setDistanceKm(0);
          setEtaMinutes(0);
          setCurrentStatus('arrived');
          hapticService.bookingSuccess();
        }
      }
    );

    resolveRoadRoute(initialOrigin, destPt).then((res) => {
      if (!cancelled && res.route.length >= 2) {
        if (res.streetNames && res.streetNames.length > 0) {
          setRoadStreetNames(res.streetNames);
          setCurrentStreet(res.streetNames[0]);
        }
        setRoutePath(res.route);
        trackingSocket.updateRoute(trackingRoomId, res.route, false);
      }
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [currentStatus, trackingRoomId, booking.worker.id, booking.worker.name, customerLivePos.lat, customerLivePos.lng]);

  const handleRoadRouteResolved = React.useCallback(
    (pts: LatLngPoint[]) => {
      if (pts.length >= 2) {
        setRoutePath(pts);
        trackingSocket.updateRoute(trackingRoomId, pts, false);
      }
    },
    [trackingRoomId]
  );

  const { coveredPath, remainingPath } = splitRouteAroundWorker(routePath, workerPos, routeIndex);

  const handleCopyOtp = () => {
    navigator.clipboard?.writeText(booking.otpStartCode);
    setCopiedOtp(true);
    setTimeout(() => setCopiedOtp(false), 2000);
  };

  const handleVerifyOtpAndStartJob = () => {
    if (workerEnteredOtp.trim() === booking.otpStartCode) {
      setCurrentStatus('work_in_progress');
      setOtpError(false);
    } else {
      setOtpError(true);
    }
  };

  const handleTransitionToCompleted = () => {
    setCurrentStatus('completed');
    setShowUpiQrGenerator(true);
  };

  // Dynamic UPI QR Code URI
  const numericFinalPrice = Math.max(1, Number(finalJobAmount) || booking.finalPrice);
  const upiIntentUrl = `upi://pay?pa=${encodeURIComponent(workerUpiId)}&pn=${encodeURIComponent(booking.worker.name)}&am=${numericFinalPrice}&cu=INR&tn=${encodeURIComponent(booking.serviceTitle || 'Trade Service')}`;

  const handleOpenUpiApp = (app: 'GPay' | 'PhonePe' | 'Paytm') => {
    const schemeMap = { GPay: 'tez://upi/', PhonePe: 'phonepe://', Paytm: 'paytmmp://' };
    const deepLink = `${schemeMap[app]}${upiIntentUrl.replace('upi://', '')}`;
    setLaunchedUpiApp(app);
    window.open(deepLink, '_blank');
  };

  const handleConfirmDirectPayment = () => {
    const cleanRef = manualUtrInput.trim();
    setQrPaidRef(cleanRef ? `Ref: ${cleanRef}` : launchedUpiApp ? `${launchedUpiApp} Direct UPI` : 'Direct UPI / Sandbox Marked');
    setQrPaymentPaid(true);
  };

  const handleToggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleSubmitDualReview = () => {
    if (onAddWorkReview) {
      const newRev: Review = {
        id: `rev-${Date.now()}`,
        userName: ratingMode === 'customer_to_worker' ? booking.customerName : `${booking.worker.name} (Worker Review)`,
        rating: ratingStars,
        comment: `${reviewComment} [${selectedTags.join(', ')}]`,
        date: 'Just now',
        lastPlace: booking.customerLocation.formattedAddress,
        workPhoto: workProofPhoto,
        workTitle: booking.serviceTitle,
        category: booking.serviceCategory,
        completionTime: 'Completed today',
        verifiedBadge: true,
        tags: selectedTags,
        reviewType: ratingMode,
        geotag: geotagStamp
      };
      onAddWorkReview(booking.worker.id, newRev, booking.customerLocation.formattedAddress, workProofPhoto);
    }
    setReviewSubmitted(true);
  };

  const currentMapCenter = mapFocus === 'worker' 
    ? workerPos 
    : mapFocus === 'customer' 
    ? booking.customerLocation 
    : {
        lat: (workerPos.lat + booking.customerLocation.lat) / 2,
        lng: (workerPos.lng + booking.customerLocation.lng) / 2
      };

  const customerToWorkerTags = ['Punctual', 'High Quality', 'Polite Behavior', 'Fair Price', 'Clean Work'];
  const workerToCustomerTags = ['Prompt Payment', 'Safe Site Environment', 'Clear Instructions', 'Respectful Client'];

  return (
    <div 
      className="fixed inset-0 z-[125] bg-slate-950/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div 
        className="w-full max-w-md bg-[#F4F6F9] rounded-t-[2.5rem] sm:rounded-[2.5rem] max-h-[95vh] flex flex-col shadow-2xl animate-in slide-in-from-bottom duration-300 overflow-hidden border border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Deep Navy Curved Header matching Screenshot 2 (SERVICE TRACKING) */}
        <div className="bg-[#0B2447] text-white px-6 pt-5 pb-8 rounded-b-[2.25rem] relative z-10">
          <div className="flex items-start justify-between">
            <div>
              <h3 className="text-lg font-extrabold tracking-wide uppercase text-white">
                LOCALSTRADEINDIA
              </h3>
              <p className="text-xs text-slate-300 font-medium mt-0.5">
                {trackingParty === 'customer'
                  ? 'Customer with active booking'
                  : `Worker Route: Heading to ${booking.customerName}`}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowUpiQrGenerator(!showUpiQrGenerator)}
                className="px-2.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-[10px] font-black uppercase tracking-wider flex items-center gap-1 shadow-md border border-amber-300 transition-all cursor-pointer"
                title="Generate Dynamic UPI QR for Job Payment"
              >
                <QrCode size={13} />
                <span>UPI QR</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-all cursor-pointer"
              >
                <Bell size={16} className="hidden" />
                <X size={18} />
              </button>
            </div>
          </div>

          {/* Dual-Party Map Tracking Switcher (Track Both Parties on Map) */}
          <div className="mt-3 grid grid-cols-2 gap-1.5 p-1 bg-white/10 rounded-xl border border-white/10 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => setTrackingParty('customer')}
              className={`py-1.5 px-2 rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                trackingParty === 'customer'
                  ? 'bg-[#116D6E] text-white shadow'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <span>👤 Customer Map View</span>
            </button>
            <button
              type="button"
              onClick={() => setTrackingParty('worker')}
              className={`py-1.5 px-2 rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                trackingParty === 'worker'
                  ? 'bg-amber-500 text-slate-950 font-black shadow'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <span>🛠️ Worker Work-Site Map</span>
            </button>
          </div>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto px-4 pb-4 -mt-4 space-y-3.5 relative z-20">
          {/* LIVE INTERACTIVE GOOGLE MAP CARD */}
          <div className={`rounded-3xl p-2 shadow-lg border overflow-hidden transition-colors ${isNightMode ? 'bg-slate-950 border-slate-700' : 'bg-white border-slate-200/90'}`}>
            {/* Map Mode Switcher Strip (Roadmap / Satellite / Hybrid / Terrain + Night + Traffic + Live GPS Share) */}
            <div className="flex items-center justify-between gap-1 px-1 pb-2 flex-wrap">
              <div className={`flex items-center gap-0.5 p-0.5 rounded-xl border ${isNightMode ? 'bg-slate-900 border-slate-700' : 'bg-slate-100 border-slate-200'}`}>
                {(
                  [
                    { id: 'roadmap', label: 'Map', icon: <MapIcon size={10} /> },
                    { id: 'satellite', label: 'Satellite', icon: <Satellite size={10} /> },
                    { id: 'hybrid', label: 'Hybrid', icon: <Layers size={10} /> },
                    { id: 'terrain', label: 'Terrain', icon: <Mountain size={10} /> }
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMapTypeId(m.id)}
                    className={`px-2 py-1 rounded-lg text-[10px] font-black flex items-center gap-1 cursor-pointer transition-all ${
                      mapTypeId === m.id
                        ? 'bg-[#0B2447] text-white shadow-xs'
                        : isNightMode
                        ? 'text-slate-300 hover:text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {m.icon}
                    <span>{m.label}</span>
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1 flex-wrap">
                <button
                  type="button"
                  onClick={() => setIsNightMode((v) => !v)}
                  aria-pressed={isNightMode}
                  className={`px-2 py-1 rounded-lg text-[10px] font-black flex items-center gap-1 cursor-pointer border transition-all ${
                    isNightMode
                      ? 'bg-indigo-600 text-white border-indigo-400 shadow-xs'
                      : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                  }`}
                  title={isNightMode ? 'Switch to Day View' : 'Switch to Night View'}
                >
                  <Moon size={10} />
                  <span>Night</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowTraffic((v) => !v)}
                  className={`px-2 py-1 rounded-lg text-[10px] font-black flex items-center gap-1 cursor-pointer border ${
                    showTraffic
                      ? 'bg-amber-500 text-slate-950 border-amber-600'
                      : isNightMode
                      ? 'bg-slate-900 text-slate-200 border-slate-700'
                      : 'bg-slate-100 text-slate-700 border-slate-200'
                  }`}
                >
                  <Car size={10} />
                  <span>Traffic</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsSharingLiveGps((v) => !v)}
                  className={`px-2 py-1 rounded-lg text-[10px] font-black flex items-center gap-1 cursor-pointer border ${
                    isSharingLiveGps
                      ? 'bg-rose-600 text-white border-rose-700 animate-pulse'
                      : isNightMode
                      ? 'bg-slate-900 text-emerald-300 border-slate-700'
                      : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  }`}
                  title="Broadcast your live device GPS"
                >
                  <Radio size={10} />
                  <span>{isSharingLiveGps ? 'GPS ON' : 'Live GPS'}</span>
                </button>
              </div>
            </div>

            <div className={`relative h-64 w-full rounded-2xl overflow-hidden ${isNightMode ? 'bg-slate-950' : 'bg-slate-100'}`}>
              {/* Floating Perspective Focus Selector on Map */}
              <div className="absolute top-2.5 right-2.5 flex items-center gap-1 z-[450] bg-slate-900/85 backdrop-blur-md p-1 rounded-xl shadow-md border border-white/20">
                <button
                  type="button"
                  onClick={() => {
                    setMapFocus('fit');
                    setFocusNonce((n) => n + 1);
                  }}
                  className={`px-2 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                    mapFocus === 'fit' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-300 hover:text-white'
                  }`}
                  title="Fit Both Locations"
                >
                  📍 Route
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMapFocus('worker');
                    setFocusNonce((n) => n + 1);
                  }}
                  className={`px-2 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                    mapFocus === 'worker' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-300 hover:text-white'
                  }`}
                  title="Follow Worker Bike"
                >
                  🏍️ Pro
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMapFocus('customer');
                    setFocusNonce((n) => n + 1);
                  }}
                  className={`px-2 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                    mapFocus === 'customer' ? 'bg-amber-500 text-slate-950 shadow-xs' : 'text-slate-300 hover:text-white'
                  }`}
                  title="Doorstep Site"
                >
                  🏠 Site
                </button>
              </div>

              {mapsLoadError && googleMapsApiKey && (
                <div className="absolute bottom-3 right-3 z-[460] bg-slate-950/90 text-white text-[10px] font-bold px-2.5 py-1 rounded-xl border border-amber-400/40 shadow-md flex items-center gap-2">
                  <span>{mapErrorLabel || 'Fallback Map'}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setMapErrorLabel(null);
                      setIsTrackerMapReady(false);
                      setMapsLoadError(false);
                      setMapRetryKey((k) => k + 1);
                    }}
                    className="px-1.5 py-0.5 bg-blue-600 hover:bg-blue-500 rounded-md text-[9px] font-black cursor-pointer"
                  >
                    Retry
                  </button>
                </div>
              )}
              {googleMapsApiKey && !mapsLoadError ? (
              <APIProvider
                apiKey={googleMapsApiKey}
                libraries={['places', 'marker', 'geometry', 'routes']}
                language="en"
                region="IN"
                onError={(err) => {
                  const kind = dispatchGoogleMapsError(err);
                  setMapErrorLabel(
                    kind === 'quota'
                      ? 'Maps quota reached'
                      : kind === 'auth'
                      ? 'Maps key restricted'
                      : 'Maps unavailable'
                  );
                  setMapsLoadError(true);
                }}
              >
                <Map
                  key={`${mapRetryKey}-${isNightMode ? 'night' : 'day'}`}
                  style={{ width: '100%', height: '100%' }}
                  defaultCenter={currentMapCenter}
                  defaultZoom={15}
                  mapId="DEMO_MAP_ID"
                  colorScheme={isNightMode ? ColorScheme.DARK : ColorScheme.LIGHT}
                  mapTypeId={mapTypeId}
                  internalUsageAttributionIds={["gmp_mcp_codeassist_v1_aistudio"]}
                  gestureHandling="greedy"
                  disableDefaultUI={true}
                  isFractionalZoomEnabled={true}
                  onTilesLoaded={() => setIsTrackerMapReady(true)}
                  onIdle={() => setIsTrackerMapReady(true)}
                >
                  <TrackerMapController
                    mapFocus={mapFocus}
                    focusNonce={focusNonce}
                    originPos={initialOrigin}
                    workerPos={workerPos}
                    customerPos={customerLivePos}
                    coveredPath={coveredPath}
                    remainingPath={remainingPath}
                    showTraffic={showTraffic}
                    onRoadRouteResolved={handleRoadRouteResolved}
                    onLoadFailure={() => setMapsLoadError(true)}
                  />

                  {/* Customer Destination Marker (Where Worker Has to Go and Work) */}
                  <AdvancedMarker position={customerLivePos}>
                    <div className="relative flex flex-col items-center">
                      <div className="bg-[#0B2447] text-white text-[9px] font-bold px-2 py-0.5 rounded-full shadow-md mb-1 whitespace-nowrap border border-white">
                        {trackingParty === 'worker' ? `🎯 Customer: ${booking.customerLocation.area}` : '🏠 Customer Location'}
                      </div>
                      <div className="w-10 h-10 rounded-full bg-[#0B2447] text-white font-black text-sm shadow-xl border-2 border-white flex items-center justify-center relative">
                        <span>{(booking.customerName || 'C').trim().charAt(0).toUpperCase()}</span>
                        <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-[#116D6E] border-2 border-white" />
                      </div>
                    </div>
                  </AdvancedMarker>

                  {/* Worker Live Marker with Floating Callout */}
                  <AdvancedMarker position={workerPos}>
                    <div className="relative flex flex-col items-center">
                      <div className="bg-white rounded-2xl p-2 shadow-xl border border-slate-200 flex items-center gap-2 mb-1.5 min-w-[175px]">
                        <img
                          src={booking.worker.photoUrl}
                          alt={booking.worker.name}
                          className="w-8 h-8 rounded-full object-cover border border-slate-200 flex-shrink-0"
                        />
                        <div className="text-left leading-tight">
                          <h5 className="text-[11px] font-extrabold text-slate-900">{workerFirstName}</h5>
                          <span className="text-[9px] text-slate-500 block">({subLabel})</span>
                          <span className="text-[10px] font-bold text-[#116D6E] block">
                            {distanceKm > 0 ? `${distanceKm}km away` : 'Arrived at site'}
                          </span>
                        </div>
                      </div>

                      <div className="w-10 h-10 rounded-full bg-[#0B2447] p-0.5 shadow-2xl border-2 border-amber-400 flex items-center justify-center relative">
                        <img
                          src={booking.worker.photoUrl}
                          alt={booking.worker.name}
                          className="w-full h-full rounded-full object-cover"
                        />
                      </div>
                    </div>
                  </AdvancedMarker>
                </Map>
              </APIProvider>
              ) : (
                <FallbackInteractiveMap
                  center={
                    mapFocus === 'worker'
                      ? workerPos
                      : mapFocus === 'customer'
                      ? customerLivePos
                      : currentMapCenter
                  }
                  zoom={15}
                  mapTypeId={mapTypeId}
                  mapTheme={isNightMode ? 'midnight' : 'clean_light'}
                  zoomPosition="topleft"
                  customerLocation={{
                    lat: customerLivePos.lat,
                    lng: customerLivePos.lng,
                    area: booking.customerLocation.area,
                    label: trackingParty === 'worker' ? `TARGET CUSTOMER: ${booking.customerName}` : 'Customer GPS'
                  }}
                  trackedWorker={{
                    name: booking.worker.name,
                    photoUrl: booking.worker.photoUrl,
                    location: workerPos,
                    headingDeg: workerHeadingDeg,
                    etaMinutes: etaMinutes,
                    distanceText: `${distanceKm} km`
                  }}
                  routeDestination={{
                    lat: customerLivePos.lat,
                    lng: customerLivePos.lng,
                    label: booking.customerLocation.area
                  }}
                  routePath={remainingPath}
                  coveredRoutePath={coveredPath}
                  showRouteLine={true}
                  fitTrackingBounds={mapFocus === 'fit'}
                  cameraTrigger={focusNonce}
                />
              )}

              {/* Floating Real-time Telemetry Overlay (Automatic live GPS tracking) */}
              <div className="absolute bottom-2.5 left-2.5 right-2.5 z-[450] flex items-center justify-between gap-2 pointer-events-auto">
                <div className="bg-slate-900/90 backdrop-blur-md text-white px-2.5 py-1.5 rounded-xl text-[10px] font-mono flex items-center gap-1.5 shadow-md">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                  <span className="text-teal-300 font-bold">GPS:</span> {workerPos.lat.toFixed(4)}, {workerPos.lng.toFixed(4)}
                </div>
                {currentStatus !== 'arrived' && currentStatus !== 'work_in_progress' && currentStatus !== 'completed' && (
                  <div className="px-2.5 py-1.5 bg-emerald-950/90 border border-emerald-400/50 backdrop-blur-md text-emerald-200 rounded-xl text-[10px] font-black uppercase tracking-wider shadow-md flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    <span>{workerSpeed} km/h • {currentStreet}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Worker Destination Bar (Where Worker Has to Go and Work) */}
            <div className="p-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <MapPin size={15} className="text-[#116D6E] flex-shrink-0" />
                <div className="min-w-0">
                  <span className="text-[10px] font-black uppercase text-slate-400 block">
                    {trackingParty === 'worker' ? 'Work Destination (Go Here to Work)' : 'Customer Service Location'}
                  </span>
                  <p className="font-bold text-slate-900 truncate">{booking.customerLocation.formattedAddress}</p>
                </div>
              </div>
              <span className="text-[10px] font-mono font-bold text-[#0B2447] bg-slate-200/70 px-2 py-1 rounded-lg flex-shrink-0">
                PIN: {booking.customerLocation.pincode || '400014'}
              </span>
            </div>
          </div>

          {/* STATUS BANNER + ETA CARD matching Screenshot 2 ("PLUMBER IS EN ROUTE") */}
          <div className="bg-white rounded-3xl shadow-md border border-slate-200/90 overflow-hidden">
            {/* Dark Navy Banner */}
            <div className="bg-[#0B2447] text-white py-2.5 px-4 text-center">
              <span className="text-xs font-extrabold uppercase tracking-wider">
                {currentStatus === 'worker_assigned' && `${tradeUpper} IS CONFIRMED & DISPATCHED`}
                {currentStatus === 'heading_to_location' && `${tradeUpper} IS EN ROUTE`}
                {currentStatus === 'arrived' && `${tradeUpper} HAS ARRIVED AT WORK LOCATION`}
                {currentStatus === 'work_in_progress' && `WORK IN PROGRESS AT SITE`}
                {currentStatus === 'completed' && `JOB COMPLETED • 0% COMMISSION PAYOUT`}
              </span>
            </div>

            <div className="p-4 space-y-4">
              {/* Worker Avatar + Name ETA */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3.5">
                  <img
                    src={booking.worker.photoUrl}
                    alt={booking.worker.name}
                    className="w-14 h-14 rounded-full object-cover border-2 border-slate-100 shadow-sm"
                  />
                  <div>
                    <h4 className="text-base font-extrabold text-slate-900">
                      {workerFirstName} ETA
                    </h4>
                    <p className="text-sm text-slate-600 font-medium">
                      {currentStatus === 'completed'
                        ? 'Service Completed'
                        : currentStatus === 'work_in_progress'
                        ? 'Currently working at location'
                        : etaMinutes > 0
                        ? `Arriving in ${etaMinutes} mins`
                        : 'Arrived at your doorstep'}
                    </p>
                  </div>
                </div>

                {/* OTP Pill */}
                <div className="text-right bg-slate-50 px-3 py-1.5 rounded-2xl border border-slate-200">
                  <span className="text-[9px] font-black uppercase text-slate-400 block">Start OTP</span>
                  <div className="flex items-center gap-1">
                    <span className="font-mono font-black text-sm text-[#0B2447] tracking-widest">
                      {booking.otpStartCode}
                    </span>
                    <button onClick={handleCopyOtp} className="text-slate-400 hover:text-slate-700">
                      {copiedOtp ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                    </button>
                  </div>
                </div>
              </div>

              {/* VISUAL REAL-TIME ETA TIMELINE WITH ROUTE PROGRESS */}
              <div className="bg-gradient-to-br from-slate-900 to-[#0B2447] text-white p-4 rounded-2xl shadow-inner border border-blue-900/40 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                    <span className="font-black uppercase tracking-wider text-amber-300">Live Route Progress</span>
                  </div>
                  <div className="flex items-center gap-2 font-mono font-bold text-[11px] text-blue-200">
                    <span>{distanceKm > 0 ? `${distanceKm.toFixed(2)} km left` : 'Arrived at site'}</span>
                    <span>•</span>
                    <span className="text-emerald-400 font-extrabold">{etaMinutes > 0 ? `${etaMinutes}m ETA` : '0m'}</span>
                  </div>
                </div>

                {/* Progressive Linear Timeline Track */}
                <div className="relative pt-2 pb-1">
                  <div className="h-2 w-full bg-white/10 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-gradient-to-r from-blue-500 via-amber-400 to-emerald-500 transition-all duration-700 ease-out rounded-full"
                      style={{ 
                        width: currentStatus === 'completed' 
                          ? '100%' 
                          : currentStatus === 'work_in_progress' 
                          ? '95%' 
                          : currentStatus === 'arrived' 
                          ? '90%' 
                          : `${Math.min(85, Math.max(15, Math.round(((Math.max(0.1, (booking.distanceKm || 1.8) - distanceKm)) / (booking.distanceKm || 1.8)) * 85)))}%` 
                      }}
                    />
                  </div>
                </div>

                {/* 4 Interactive Milestones */}
                <div className="grid grid-cols-4 gap-1 text-center pt-1">
                  <div className="flex flex-col items-center">
                    <div className="w-6 h-6 rounded-full bg-emerald-500/20 border-2 border-emerald-400 text-emerald-400 flex items-center justify-center mb-1">
                      <Check size={11} />
                    </div>
                    <span className="text-[9px] font-black uppercase text-slate-300">Dispatched</span>
                    <span className="text-[8px] text-slate-400">Tools Ready</span>
                  </div>

                  <div className="flex flex-col items-center">
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center mb-1 border-2 transition-all ${
                      currentStatus === 'heading_to_location'
                        ? 'bg-amber-400 border-amber-300 text-slate-950 font-black animate-pulse shadow-md shadow-amber-400/50'
                        : distanceKm < 1.2
                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-400'
                        : 'bg-white/10 border-white/20 text-slate-400'
                    }`}>
                      <Navigation size={10} className="rotate-45" />
                    </div>
                    <span className="text-[9px] font-black uppercase text-slate-300">En Route</span>
                    <span className="text-[8px] text-amber-300 font-mono">~{workerSpeed} km/h</span>
                  </div>

                  <div className="flex flex-col items-center">
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center mb-1 border-2 transition-all ${
                      distanceKm <= 0.6 && distanceKm > 0
                        ? 'bg-blue-500 border-blue-300 text-white font-black animate-pulse shadow-md shadow-blue-500/50'
                        : distanceKm === 0
                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-400'
                        : 'bg-white/10 border-white/20 text-slate-400'
                    }`}>
                      <MapPin size={10} />
                    </div>
                    <span className="text-[9px] font-black uppercase text-slate-300">Sector</span>
                    <span className="text-[8px] text-slate-400">{distanceKm <= 0.6 ? '< 500m' : 'Nearby'}</span>
                  </div>

                  <div className="flex flex-col items-center">
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center mb-1 border-2 transition-all ${
                      currentStatus === 'arrived' || currentStatus === 'work_in_progress' || currentStatus === 'completed'
                        ? 'bg-emerald-400 border-emerald-300 text-slate-950 font-black shadow-md shadow-emerald-400/50'
                        : 'bg-white/10 border-white/20 text-slate-400'
                    }`}>
                      <Home size={10} />
                    </div>
                    <span className="text-[9px] font-black uppercase text-slate-300">Doorstep</span>
                    <span className="text-[8px] text-slate-400">Start OTP</span>
                  </div>
                </div>

                {/* Current Street Road Status */}
                <div className="bg-black/30 rounded-xl px-3 py-1.5 flex items-center justify-between text-[10px] text-slate-300 border border-white/5">
                  <div className="flex items-center gap-1.5 truncate">
                    <Compass size={12} className="text-amber-400 flex-shrink-0 animate-spin-slow" />
                    <span className="truncate">Approaching: <strong className="text-white">{currentStreet}</strong></span>
                  </div>
                  <span className="text-blue-300 font-mono font-bold flex-shrink-0">GPS Auto-Track</span>
                </div>
              </div>

              {/* Call & Message Pill Buttons matching Screenshot 2 */}
              <div className="grid grid-cols-2 gap-3">
                <a
                  href={`tel:${booking.customerPhone || '+919876543210'}`}
                  onClick={(e) => {
                    e.preventDefault();
                    onCallWorker(booking.worker.name);
                  }}
                  className="py-3 px-4 bg-[#116D6E] hover:bg-[#0d5657] text-white rounded-full font-bold text-xs flex items-center justify-center gap-2 shadow-md transition-all active:scale-95"
                >
                  <Phone size={15} />
                  <span>Call {workerFirstName}</span>
                </a>

                <button
                  type="button"
                  onClick={() => onChatWorker(booking.worker.name)}
                  className="py-3 px-4 bg-[#116D6E] hover:bg-[#0d5657] text-white rounded-full font-bold text-xs flex items-center justify-center gap-2 shadow-md transition-all active:scale-95 cursor-pointer"
                >
                  <MessageSquare size={15} />
                  <span>Message</span>
                </button>
              </div>

              {/* Official Itemized Bill & Refund Shortcut */}
              {onOpenBill && (
                <div className="pt-0.5">
                  <button
                    type="button"
                    onClick={() => onOpenBill(booking)}
                    className="w-full py-2.5 px-3 bg-slate-100 hover:bg-slate-200 text-[#0B2447] border border-slate-200 rounded-2xl font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer shadow-xs"
                  >
                    <Receipt size={15} className="text-[#116D6E]" />
                    <span>View Official Bill & Refund Options</span>
                  </button>
                </div>
              )}

              {/* Cancel Booking Option */}
              {currentStatus !== 'completed' && (
                <div className="pt-0.5">
                  <button
                    type="button"
                    onClick={() => setShowCancelModal(true)}
                    className="w-full py-2.5 px-3 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 hover:border-rose-300 rounded-2xl font-bold text-xs flex items-center justify-center gap-2 transition-all active:scale-98 cursor-pointer shadow-xs"
                  >
                    <XCircle size={15} className="text-rose-600" />
                    <span>Cancel Booking • 100% Free Cancellation</span>
                  </button>
                </div>
              )}

              {/* Action Progression Bar (Start Work / Complete Job / Generate UPI QR) */}
              {currentStatus !== 'work_in_progress' && currentStatus !== 'completed' && (
                <div className="pt-2 border-t border-slate-100 flex items-center gap-2">
                  <input
                    type="text"
                    maxLength={4}
                    value={workerEnteredOtp}
                    onChange={(e) => {
                      setWorkerEnteredOtp(e.target.value);
                      setOtpError(false);
                    }}
                    placeholder={`Enter OTP (${booking.otpStartCode})`}
                    className="w-36 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-mono font-bold text-center outline-none focus:border-[#116D6E]"
                  />
                  <button
                    type="button"
                    onClick={handleVerifyOtpAndStartJob}
                    className="flex-1 py-2.5 px-3 bg-[#0B2447] hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-all"
                  >
                    Verify OTP & Start Work
                  </button>
                </div>
              )}
              {otpError && <p className="text-[11px] text-red-600 font-bold">Incorrect OTP code.</p>}

              {currentStatus === 'work_in_progress' && (
                <div className="pt-2 border-t border-slate-100 flex gap-2">
                  <button
                    type="button"
                    onClick={handleTransitionToCompleted}
                    className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl text-xs font-black uppercase tracking-wider shadow-md flex items-center justify-center gap-1.5"
                  >
                    <CheckCircle2 size={16} />
                    <span>Complete Job & Generate UPI QR</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* GENERATE UPI QR FOR POST-JOB COMPLETION / DIRECT 0% COMMISSION PAYOUT */}
          {(showUpiQrGenerator || currentStatus === 'completed') && (
            <div className="bg-white rounded-3xl p-5 shadow-lg border-2 border-[#116D6E] space-y-4 animate-in zoom-in-95 duration-200">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-2xl bg-[#116D6E] text-white flex items-center justify-center shadow">
                    <QrCode size={20} />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h4 className="text-sm font-black text-slate-900 uppercase">
                        Direct Worker UPI QR
                      </h4>
                      <span className="bg-emerald-100 text-emerald-800 text-[9px] font-black px-2 py-0.5 rounded-full">
                        0% CUT
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500">
                      Scan with GPay, PhonePe, or Paytm to pay {booking.worker.name} directly
                    </p>
                  </div>
                </div>
              </div>

              {/* Editable Final Job Price for Dynamic QR */}
              <div className="grid grid-cols-2 gap-2.5 bg-slate-50 p-3 rounded-2xl border border-slate-200">
                <div>
                  <label className="text-[10px] font-black uppercase text-slate-400 block mb-1">
                    Final Job Price (₹)
                  </label>
                  <input
                    type="number"
                    value={finalJobAmount}
                    onChange={(e) => setFinalJobAmount(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-xl px-3 py-1.5 text-base font-mono font-black text-slate-900 outline-none focus:border-[#116D6E]"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black uppercase text-slate-400 block mb-1">
                    Worker UPI VPA
                  </label>
                  <input
                    type="text"
                    value={workerUpiId}
                    onChange={(e) => setWorkerUpiId(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-xl px-3 py-1.5 text-xs font-mono font-bold text-slate-800 outline-none focus:border-[#116D6E]"
                  />
                </div>
              </div>

              {/* Scannable Local SVG QR Code Card */}
              <div className="bg-[#0B2447] text-white rounded-3xl p-4 text-center space-y-3">
                <div className="bg-white p-2 rounded-2xl inline-block mx-auto shadow-xl">
                  <SvgUpiQrCode upiUri={upiIntentUrl} size={184} />
                </div>

                <div>
                  <span className="text-[11px] text-teal-300 font-bold block">
                    100% Direct to {booking.worker.name} • ₹0 Platform Commission
                  </span>
                  <span className="text-2xl font-black font-mono text-amber-400 mt-0.5 block">
                    ₹{numericFinalPrice.toLocaleString('en-IN')}
                  </span>
                </div>

                {qrPaymentPaid ? (
                  <div className="p-3 bg-emerald-600/30 border border-emerald-400/50 rounded-2xl text-xs font-bold text-emerald-200 flex items-center justify-center gap-2">
                    <CheckCircle2 size={16} className="text-emerald-300" />
                    <span>Payment Confirmed! {qrPaidRef ? `(${qrPaidRef})` : ''}</span>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-center gap-2 flex-wrap">
                      {(['GPay', 'PhonePe', 'Paytm'] as const).map((app) => (
                        <button
                          key={app}
                          type="button"
                          onClick={() => handleOpenUpiApp(app)}
                          className="px-3 py-1.5 bg-white/15 hover:bg-white/25 rounded-xl text-xs font-bold text-white flex items-center gap-1 transition-all cursor-pointer"
                        >
                          <Smartphone size={12} className="text-teal-300" />
                          <span>Open {app}</span>
                        </button>
                      ))}
                    </div>

                    <div className="flex gap-1.5 pt-1">
                      <input
                        type="text"
                        value={manualUtrInput}
                        onChange={(e) => setManualUtrInput(e.target.value)}
                        placeholder="Optional UPI Ref / UTR (last 6+ digits)"
                        className="flex-1 bg-white/10 border border-white/20 rounded-xl px-2.5 py-1.5 text-[11px] text-white placeholder-slate-400 outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleConfirmDirectPayment}
                        className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl text-[11px] font-black cursor-pointer"
                      >
                        Confirm Paid
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(upiIntentUrl);
                        setCopiedUpiLink(true);
                        setTimeout(() => setCopiedUpiLink(false), 2000);
                      }}
                      className="text-[11px] text-slate-300 hover:text-white underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      {copiedUpiLink ? <Check size={12} /> : <Copy size={12} />}
                      <span>{copiedUpiLink ? 'UPI Deep Link Copied' : 'Copy UPI Deep Link'}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Post-Job Completion: Geotagged Work Proof & Two-Way Rating */}
          {currentStatus === 'completed' && (
            <div className="bg-white rounded-3xl p-4 shadow-md border border-slate-200 space-y-3.5 animate-in fade-in">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-black uppercase tracking-wider text-slate-900 flex items-center gap-1.5">
                    <Camera size={14} className="text-[#116D6E]" />
                    <span>Geotagged Work Proof & Dual Rating</span>
                  </h4>
                  <p className="text-[10px] text-emerald-700 font-bold">
                    ✓ Verified Geotagged Location: {geotagStamp.lat.toFixed(4)}, {geotagStamp.lng.toFixed(4)}
                  </p>
                </div>
              </div>

              {/* Geotagged Photo Preview */}
              <div className="relative rounded-2xl overflow-hidden border border-slate-200 h-32">
                <img src={workProofPhoto} alt="Geotagged Work Proof" className="w-full h-full object-cover" />
                <div className="absolute bottom-0 inset-x-0 bg-slate-950/80 backdrop-blur-xs text-white p-2 text-[10px] font-mono flex items-center justify-between">
                  <span>📍 GPS: {geotagStamp.lat.toFixed(4)}° N, {geotagStamp.lng.toFixed(4)}° E</span>
                  <span className="text-emerald-400 font-bold">{geotagStamp.timestamp}</span>
                </div>
              </div>

              {/* Two-Way Feedback Toggle: Customer-to-Worker vs Worker-to-Customer */}
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => {
                    setRatingMode('customer_to_worker');
                    setSelectedTags(['Punctual', 'High Quality']);
                  }}
                  className={`py-1.5 rounded-lg transition-all ${
                    ratingMode === 'customer_to_worker' ? 'bg-white text-[#0B2447] shadow-xs' : 'text-slate-500'
                  }`}
                >
                  Rate Worker ({workerFirstName})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRatingMode('worker_to_customer');
                    setSelectedTags(['Prompt Payment', 'Safe Site Environment']);
                  }}
                  className={`py-1.5 rounded-lg transition-all ${
                    ratingMode === 'worker_to_customer' ? 'bg-white text-[#0B2447] shadow-xs' : 'text-slate-500'
                  }`}
                >
                  Rate Customer ({booking.customerName.split(' ')[0]})
                </button>
              </div>

              {/* Star Selector */}
              <div className="flex items-center justify-center gap-2 py-1">
                {[1, 2, 3, 4, 5].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setRatingStars(st)}
                    className="p-1 transition-transform hover:scale-110"
                  >
                    <Star
                      size={24}
                      className={st <= ratingStars ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}
                    />
                  </button>
                ))}
              </div>

              {/* Feedback Tags */}
              <div className="flex flex-wrap gap-1.5">
                {(ratingMode === 'customer_to_worker' ? customerToWorkerTags : workerToCustomerTags).map((tag) => {
                  const active = selectedTags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => handleToggleTag(tag)}
                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold border transition-all ${
                        active
                          ? 'bg-[#116D6E] text-white border-[#116D6E]'
                          : 'bg-slate-50 text-slate-600 border-slate-200'
                      }`}
                    >
                      {active ? `✓ ${tag}` : tag}
                    </button>
                  );
                })}
              </div>

              {!reviewSubmitted ? (
                <button
                  type="button"
                  onClick={handleSubmitDualReview}
                  className="w-full py-3 bg-[#0B2447] hover:bg-slate-800 text-white rounded-2xl text-xs font-black uppercase tracking-wider shadow-md"
                >
                  Submit Geotagged Review & Finish Job
                </button>
              ) : (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-center space-y-2">
                  <p className="text-xs font-bold text-emerald-900">
                    ✓ Verified Geotagged Review Saved!
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      onJobComplete({ ...booking, finalPrice: numericFinalPrice, status: 'completed' });
                    }}
                    className="w-full py-2.5 bg-[#116D6E] text-white rounded-xl text-xs font-black uppercase"
                  >
                    Done & Close Tracking
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Safety Verified Card matching Screenshot 2 */}
          <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-200/90 flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center flex-shrink-0 mt-0.5">
              <ShieldCheck size={18} />
            </div>
            <div className="text-xs">
              <h5 className="font-extrabold text-slate-900">Safety Verified</h5>
              <p className="text-slate-600 leading-snug mt-0.5">
                {workerFirstName} ({subLabel}). UIDAI Aadhaar & PAN background verified. 100% of job payment goes directly to the artisan.
              </p>
            </div>
          </div>
        </div>

        {/* Bottom Navigation Bar matching Screenshot 2 */}
        <div className="bg-white border-t border-slate-200 px-6 py-2.5 flex items-center justify-between text-[11px] font-semibold text-slate-500">
          <button
            type="button"
            onClick={() => {
              onClose();
              onNavigateView?.('home');
            }}
            className="flex flex-col items-center gap-1 text-[#0B2447] font-bold cursor-pointer"
          >
            <Home size={18} />
            <span>Home</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onNavigateView?.('jobs');
            }}
            className="flex flex-col items-center gap-1 text-[#116D6E] font-bold cursor-pointer"
          >
            <Calendar size={18} />
            <span>Bookings</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onNavigateView?.('profile');
            }}
            className="flex flex-col items-center gap-1 hover:text-slate-800 cursor-pointer"
          >
            <User size={18} />
            <span>Account</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onNavigateView?.('support');
            }}
            className="flex flex-col items-center gap-1 hover:text-slate-800 cursor-pointer"
          >
            <HelpCircle size={18} />
            <span>Support</span>
          </button>
        </div>
      </div>

      {/* Cancel Booking Confirmation Dialog */}
      {showCancelModal && (
        <div 
          className="fixed inset-0 z-[150] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200"
          onClick={() => setShowCancelModal(false)}
        >
          <div 
            className="w-full max-w-sm bg-white rounded-3xl p-5 shadow-2xl border border-slate-200 space-y-4 animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center font-bold">
                  <XCircle size={22} />
                </div>
                <div>
                  <h4 className="text-base font-black text-slate-900">Cancel Booking?</h4>
                  <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                    ₹0 Penalty • Free Cancellation
                  </span>
                </div>
              </div>
              <button 
                type="button"
                onClick={() => setShowCancelModal(false)}
                className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Are you sure you want to cancel the service with <strong>{booking.worker.name}</strong>? You will not be charged any penalty.
            </p>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider block">
                Reason for cancellation:
              </label>
              {[
                'Technician taking too long / High ETA',
                'Booked by mistake / wrong trade',
                'Found another artisan locally',
                'Issue resolved myself',
                'Change of schedule / Not at home'
              ].map((reason) => (
                <button
                  key={reason}
                  type="button"
                  onClick={() => setCancelReason(reason)}
                  className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer flex items-center justify-between ${
                    cancelReason === reason
                      ? 'bg-rose-50 border-rose-300 text-rose-900 font-bold'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span>{reason}</span>
                  {cancelReason === reason && <Check size={14} className="text-rose-600" />}
                </button>
              ))}
            </div>

            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowCancelModal(false)}
                className="flex-1 py-3 px-4 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-2xl text-xs font-bold transition-all cursor-pointer"
              >
                Keep Booking
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowCancelModal(false);
                  onCancelBooking(booking.id);
                }}
                className="flex-1 py-3 px-4 bg-rose-600 hover:bg-rose-700 text-white rounded-2xl text-xs font-black uppercase tracking-wider shadow-md shadow-rose-200 transition-all cursor-pointer active:scale-95"
              >
                Confirm Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default LiveWorkerTrackerModal;
