import React, { useState, useEffect, useRef, Suspense } from 'react';
import Layout from './components/Layout';
import Logo from './components/Logo';
import ErrorBoundary from './components/ErrorBoundary';
import TrustTransparencyModal from './components/TrustTransparencyModal';
import { 
  AppView, 
  Worker, 
  Job, 
  JobIssueReport,
  JobSiteVerificationReport,
  Review, 
  AndroidNotification, 
  GoogleProfile,
  UserLocation,
  BookingRecord,
  CustomerWalletState,
  AccessibilityPreferences,
  NationalSkillCertificate,
  VerifiedArtisanBadge
} from './types';
import { CATEGORIES } from './constants';
import VerificationFlow from './components/VerificationFlow';
import WorkerCard from './components/WorkerCard';
import DigitalIdentityCard from './components/DigitalIdentityCard';
import JobCard from './components/JobCard';
import PostJobModal from './components/PostJobModal';
import Circle from './components/Circle';
import Chat from './components/Chat';
import SupportView from './components/SupportView';
import AIChatView from './components/AIChatView';
import CreativeHub from './components/CreativeHub';
import LiveVoiceSession from './components/LiveVoiceSession';
import LoginPortal from './components/LoginPortal';
import LanguagePreferenceGate from './components/LanguagePreferenceGate';
import GoogleVerificationModal from './components/GoogleVerificationModal';
import OtpSettingsView from './components/OtpSettingsView';
import LiveMapExplorer, { CustomerMapBooking } from './components/LiveMapExplorer';
import InstantBookingModal from './components/InstantBookingModal';
import LiveWorkerTrackerModal from './components/LiveWorkerTrackerModal';
import CouponCornerModal from './components/CouponCornerModal';
import ProSkillDetectorModal from './components/ProSkillDetectorModal';
import NationalSkillCertModal from './components/NationalSkillCertModal';
import WorkerSubscriptionModal from './components/WorkerSubscriptionModal';
import FeeTransparencyModal from './components/FeeTransparencyModal';
import WorkerWalletView from './components/WorkerWalletView';
import MonthlyReportStatementModal from './components/MonthlyReportStatementModal';
import EmpowermentPlatformView from './components/EmpowermentPlatformView';
import WorkerSkillVerificationModule from './components/WorkerSkillVerificationModule';
import VerifiedArtisanModule from './components/VerifiedArtisanModule';
import WorkerNutritionScreener from './components/WorkerNutritionScreener';
import ActiveCallModal from './components/ActiveCallModal';
import AvailabilityCalendarModal, { WorkerAvailabilitySchedule } from './components/AvailabilityCalendarModal';
import SaarthiLogo from './components/SaarthiLogo';
import ReferAndEarnCard from './components/ReferAndEarnCard';
import { PWAInstallButton, OfflineIndicator } from './components/PWAInstallButton';
import {
  validateIndianMobileNumber,
  requestPhoneOtp,
  verifyPhoneOtp,
  isPhoneVerifiedForNumber
} from './services/phoneVerificationService';
import ScratchCardModal from './components/ScratchCardModal';
import VoiceCommandLegendModal, { VoiceCommandItem } from './components/VoiceCommandLegendModal';
import { PAN_INDIA_WORKERS } from './services/indiaWorkersData';
import { offlineStore } from './services/offlineStore';
import { soundService } from './services/soundService';
import { hapticService } from './services/hapticService';
import { generateVariedWorkerOrigin } from './services/trackingSocketService';
import { getAppTranslations, getLanguageConfig } from './services/localizationService';
import { announceNearbyJobsViaVoiceService, speakWithVoiceGuide } from './services/voiceGuideService';
import { getMapWorkAsJobs } from './services/mapWorkService';
import { useFullPageTranslation } from './services/fullTranslator';
import { SharePayload, tryNativeShare, copyToClipboardReliable, getSafeWorkerAvatarUrl } from './services/shareService';
import { ShareCredentialModal } from './components/ShareCredentialModal';
import { auth, db, onAuthStateChanged, collection, addDoc, onSnapshot, logOutFirebase, syncCurrentUserWithBackend, fetchWorkerSkillCertificate, apiFetch } from './lib/firebase';
import { DEFAULT_LOCATIONS, getLiveGPSLocation, getSavedRealLocation, saveRealLocation, calculateDistanceKm } from './services/locationService';
import {
  getCachedVerifiedArtisanBadge,
  loadArtisanAssessments,
  setCachedVerifiedArtisanBadge
} from './services/verifiedArtisanService';
import BookingBillModal from './components/BookingBillModal';
import {
  getCustomerWallet,
  syncCustomerWalletFromBackend,
  debitCustomerWallet,
  getBookingHistory,
  saveBookingHistoryList,
  upsertBookingHistory,
  getKalaBazaarOrdersCache,
  saveKalaBazaarOrdersCache,
  sortBookingsChronological,
  sortKalaOrdersChronological
} from './services/customerWalletService';
import { AVAILABLE_COUPONS, validateCoupon } from './services/couponService';

const KalaBazaarHub = React.lazy(() => import('./components/kala-bazaar/KalaBazaarHub'));
const RepairReuseHub = React.lazy(() => import('./components/RepairReuseHub'));
const GovtSchemeNavigator = React.lazy(() => import('./components/GovtSchemeNavigator'));
const AdminSkillVerificationDashboard = React.lazy(() => import('./components/AdminSkillVerificationDashboard'));
import { 
  AlertCircle, 
  AlertTriangle,
  Search, 
  Star, 
  ShieldCheck, 
  UserCheck, 
  Wallet, 
  ChevronRight, 
  LogOut, 
  Globe, 
  CreditCard, 
  PhoneCall, 
  Phone,
  Zap, 
  History, 
  ShieldAlert, 
  Sparkles, 
  Smartphone, 
  Loader2, 
  Image as ImageIcon, 
  Plus, 
  Briefcase, 
  Users,
  Camera,
  BadgeCheck,
  CheckCircle,
  CheckCircle2,
  MapPin,
  Navigation,
  Tag,
  Bike,
  Compass,
  ArrowRight,
  Gift,
  Crown,
  Rocket,
  Award,
  Percent,
  FileText,
  Building2,
  Utensils,
  Activity,
  Share2,
  Instagram,
  Facebook,
  Linkedin,
  ExternalLink,
  Edit3,
  Check,
  Clock,
  Calendar,
  XCircle,
  Store,
  Hammer,
  Landmark,
  User,
  Mic,
  Receipt,
  RotateCcw,
  Video,
  Package,
  ShoppingBag,
  Truck,
  Volume2,
  X
} from 'lucide-react';

const INITIAL_WORKERS: Worker[] = PAN_INDIA_WORKERS;

const INITIAL_JOBS: Job[] = [
  { id: 'j-active', title: 'Solar Hybrid Inverter & Wiring Installation', description: 'Active: Technician on-site installing 3.5kVA hybrid solar inverter and testing load distribution.', category: 'electrical', status: 'assigned', isEmergency: false, location: 'Hiranandani Gardens, Powai, Mumbai', coordinates: { lat: 19.1176, lng: 72.9060 }, price: 2400, customerName: 'Kunal Malhotra', customerPhone: '+91 98200 88991' },
  { id: 'j-comp', title: 'Copper Pipe Gas Leakage Repair & Seal', description: 'Completed: Kitchen copper gas pipeline replaced, pressure tested under 1.5 bar, and verified zero leak.', category: 'plumbing', status: 'completed', isEmergency: false, location: 'Sea Face Apartments, Worli, Mumbai', coordinates: { lat: 19.0144, lng: 72.8175 }, price: 1250, customerName: 'Meenakshi Iyer', customerPhone: '+91 98112 33445' },
  { id: 'j0', title: 'Bathroom Concealed Pipeline Inspection', description: 'Main valve joint left untested; seepage detected behind wall tiles. Quality review required.', category: 'plumbing', status: 'incomplete', isEmergency: false, location: 'Lokhandwala Complex, Andheri West, Mumbai', coordinates: { lat: 19.1305, lng: 72.8250 }, price: 1800, customerName: 'Deepak Varma', customerPhone: '+91 98221 44556', attentionReason: 'Seepage detected behind bathroom wall tiles. Immediate artisan remediation needed.' },
  { id: 'j1', title: 'Main Line Leakage & Faucet Repair', description: 'Urgent: Water tank line burst. Flooding in hall.', category: 'plumbing', status: 'pending', isEmergency: true, location: 'Gokhale Road, Dadar East, Mumbai', coordinates: { lat: 19.0215, lng: 72.8435 }, price: 1500, customerName: 'Rohan Sharma', customerPhone: '+91 98201 11223' },
  { id: 'j2', title: 'Power Failure & MCB Sparking', description: 'Total blackout in kitchen and balcony. Sparking in MCB.', category: 'electrical', status: 'pending', isEmergency: true, location: 'Juhu Tara Road, Mumbai', coordinates: { lat: 19.0265, lng: 72.8390 }, price: 850, customerName: 'Anjali Gupta', customerPhone: '+91 98204 55441' },
  { id: 'j3', title: 'Home Sanitization & Deep Clean', description: 'Deep cleaning and pest control for new office space.', category: 'cleaning', status: 'pending', isEmergency: false, location: 'Bandra BKC, Mumbai', coordinates: { lat: 19.0607, lng: 72.8633 }, price: 3500, customerName: 'Vikram Mehra', customerPhone: '+91 98192 33445' },
  { id: 'j4', title: 'Split AC Servicing & Gas Check', description: 'General servicing for 3 split AC units.', category: 'ac_repair', status: 'pending', isEmergency: false, location: 'Worli Sea Link Road, Mumbai', coordinates: { lat: 19.0095, lng: 72.8180 }, price: 2100, customerName: 'Sunita Rao', customerPhone: '+91 98190 77889' },
  { id: 'j5', title: 'Modular Kitchen Cabinet Fitting', description: 'Need expert for final cabinet adjustments.', category: 'carpentry', status: 'pending', isEmergency: false, location: 'Powai Hiranandani, Mumbai', coordinates: { lat: 19.1176, lng: 72.9060 }, price: 4000, customerName: 'Kabir Singh', customerPhone: '+91 98332 99001' }
];

const SEEDED_JOB_OFFSETS: Record<string, { dLat: number; dLng: number; zoneSuffix: string }> = {
  'j-active': { dLat: 0.009, dLng: 0.008, zoneSuffix: 'Phase 2' },
  'j-comp': { dLat: -0.006, dLng: -0.005, zoneSuffix: 'West Block' },
  j0: { dLat: 0.011, dLng: -0.009, zoneSuffix: 'Central Enclave' },
  j1: { dLat: 0.006, dLng: 0.005, zoneSuffix: 'Main Market' },
  j2: { dLat: -0.007, dLng: 0.004, zoneSuffix: 'Sector B' },
  j3: { dLat: 0.010, dLng: -0.006, zoneSuffix: 'Commercial Avenue' },
  j4: { dLat: -0.005, dLng: -0.008, zoneSuffix: 'Residency Road' },
  j5: { dLat: 0.013, dLng: 0.009, zoneSuffix: 'Park Extension' }
};

const INITIAL_JOBS_MAP = new Map<string, Job>(INITIAL_JOBS.map((j) => [j.id, j]));

function localizeSeededJobsToArea(jobList: Job[], loc: UserLocation): Job[] {
  if (!loc || typeof loc.lat !== 'number' || typeof loc.lng !== 'number') return jobList;
  const distFromMumbaiKm = calculateDistanceKm(loc.lat, loc.lng, 19.0178, 72.8478);
  const areaLabel = (loc.area && !loc.area.startsWith('Exact GPS') ? loc.area : loc.city) || 'Local Area';
  const cityLabel = loc.city && loc.city !== 'Live Device GPS' ? loc.city : '';

  return jobList.map((job) => {
    const offset = SEEDED_JOB_OFFSETS[job.id];
    if (!offset) return job;
    if (distFromMumbaiKm <= 35) {
      const orig = INITIAL_JOBS_MAP.get(job.id);
      return orig ? { ...job, location: orig.location, coordinates: orig.coordinates } : job;
    }
    const localizedPlace = [areaLabel, offset.zoneSuffix, cityLabel].filter(Boolean).join(', ');
    return {
      ...job,
      location: localizedPlace,
      coordinates: {
        lat: Number((loc.lat + offset.dLat).toFixed(5)),
        lng: Number((loc.lng + offset.dLng).toFixed(5))
      }
    };
  });
}

function recalculateWorkersDistance(workerList: Worker[], loc: UserLocation): Worker[] {
  if (!loc || typeof loc.lat !== 'number' || typeof loc.lng !== 'number') return workerList;
  return workerList.map((w) => {
    if (!w.location || typeof w.location.lat !== 'number' || typeof w.location.lng !== 'number') return w;
    return {
      ...w,
      distance: calculateDistanceKm(loc.lat, loc.lng, w.location.lat, w.location.lng)
    };
  });
}

const App: React.FC = () => {
  const [showSplash, setShowSplash] = useState(true);
  const [hasConfirmedLanguage, setHasConfirmedLanguage] = useState<boolean>(() => {
    try {
      return localStorage.getItem('saarthi_language_confirmed') === 'true';
    } catch {
      return false;
    }
  });
  const [hasAnyRegisteredAccounts, setHasAnyRegisteredAccounts] = useState<boolean | undefined>(undefined);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [activeView, setActiveView] = useState<AppView>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('passport')) {
        return 'id-card';
      }
      if (params.get('job') || window.location.hash.startsWith('#job/')) {
        return 'jobs';
      }
    }
    return 'home';
  });
  const [passportTargetWorkerId, setPassportTargetWorkerId] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      return new URLSearchParams(window.location.search).get('passport');
    }
    return null;
  });
  const [profileSharePayload, setProfileSharePayload] = useState<SharePayload | null>(null);
  const [role, setRole] = useState<'worker' | 'customer'>('customer');
  const [workers, setWorkers] = useState<Worker[]>(INITIAL_WORKERS);
  const [jobs, setJobs] = useState<Job[]>(INITIAL_JOBS);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedChat, setSelectedChat] = useState<{ name: string; isCall: boolean } | null>(null);
  const [sosState, setSosState] = useState<'idle' | 'broadcasting' | 'assigned'>('idle');
  const [sosResponder, setSosResponder] = useState<Worker | null>(null);
  const [sosSelectedCategory, setSosSelectedCategory] = useState<string>('plumbing');
  const [sosCustomNote, setSosCustomNote] = useState<string>('');
  const [sosHoldProgress, setSosHoldProgress] = useState<number>(0);
  const [isHoldingSos, setIsHoldingSos] = useState<boolean>(false);
  const [sosHoldHint, setSosHoldHint] = useState<boolean>(false);
  const sosHoldTimerRef = useRef<number | null>(null);
  const sosHoldProgressRef = useRef<number>(0);
  const [isMapsQuotaExceeded, setIsMapsQuotaExceeded] = useState(false);
  const [isMapsAuthError, setIsMapsAuthError] = useState(false);
  const [showPostModal, setShowPostModal] = useState(false);

  // Real Customer Location (defaults to exact hardware GPS if saved, or Dadar Mumbai)
  const [customerLocation, setCustomerLocation] = useState<UserLocation>(() => getSavedRealLocation() || DEFAULT_LOCATIONS.mumbai_dadar);
  const [isLocatingGPS, setIsLocatingGPS] = useState(false);

  // Direct Booking & Live Tracking State
  const [bookingTargetWorker, setBookingTargetWorker] = useState<Worker | null>(null);
  const [bookingOpenBargain, setBookingOpenBargain] = useState(false);
  const [pendingCancelConfirmId, setPendingCancelConfirmId] = useState<string | null>(null);
  const [activeBooking, setActiveBooking] = useState<BookingRecord | null>(() => {
    try {
      const saved = localStorage.getItem('saarthi_active_booking');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [isLiveTrackerOpen, setIsLiveTrackerOpen] = useState(false);
  const [customerWallet, setCustomerWallet] = useState<CustomerWalletState>(() => getCustomerWallet());
  const [bookingHistory, setBookingHistory] = useState<BookingRecord[]>(() => getBookingHistory());
  const [kalaOrders, setKalaOrders] = useState<any[]>(() => getKalaBazaarOrdersCache());
  const [kalaInitialTab, setKalaInitialTab] = useState<'catalog' | 'custom-orders' | 'studio' | 'orders' | 'past-bookings' | 'analytics' | undefined>(undefined);
  const [kalaInitialOrderId, setKalaInitialOrderId] = useState<string | undefined>(undefined);
  const [accountActivityTab, setAccountActivityTab] = useState<'all' | 'bookings' | 'orders'>('all');
  const [billModalBooking, setBillModalBooking] = useState<BookingRecord | null>(null);
  const [isCouponCornerOpen, setIsCouponCornerOpen] = useState(false);

  useEffect(() => {
    syncCustomerWalletFromBackend().then(setCustomerWallet).catch(() => {});
  }, []);

  // Global lightweight tactile button press feedback via navigator.vibrate
  useEffect(() => {
    const handlePointerTap = (e: Event) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const interactive = target.closest('button, [role="button"]');
      if (!interactive) return;
      if ((interactive as HTMLButtonElement).disabled || interactive.getAttribute('aria-disabled') === 'true') {
        return;
      }
      if (interactive.getAttribute('data-haptic-skip') === 'true') return;
      hapticService.tap();
    };
    document.addEventListener('pointerdown', handlePointerTap, { passive: true, capture: true });
    return () => {
      document.removeEventListener('pointerdown', handlePointerTap, { capture: true } as EventListenerOptions);
    };
  }, []);

  // Sync persisted bookings from backend merged with local chronological history
  useEffect(() => {
    let mounted = true;
    fetch('/api/bookings')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!mounted || !data || !Array.isArray(data.bookings)) return;
        const local = getBookingHistory();
        const existingIds = new Set(local.map((b) => b.id));
        const mappedFromServer: BookingRecord[] = data.bookings
          .filter((sb: any) => sb && sb.id && !existingIds.has(sb.id))
          .map((sb: any) => {
            const matchedWorker =
              INITIAL_WORKERS.find((w) => w.id === sb.workerId || w.name === sb.workerName) || INITIAL_WORKERS[0];
            return {
              id: sb.id,
              billInvoiceId: sb.billInvoiceId || `INV-${sb.id}`,
              worker: matchedWorker,
              customerName: sb.customerName || 'Saarthi Customer',
              customerPhone: '+91 98201 11223',
              customerLocation: DEFAULT_LOCATIONS.mumbai_dadar,
              serviceCategory: sb.category || matchedWorker.skills[0] || 'Home Service',
              serviceTitle: sb.serviceTitle || 'Saarthi Service Visit',
              originalPrice: Number(sb.originalPrice ?? sb.finalPrice ?? 600),
              bargainedPrice: sb.bargainedPrice !== undefined ? Number(sb.bargainedPrice) : undefined,
              couponCode: sb.couponCode,
              couponDiscount: Number(sb.couponDiscountInr ?? sb.couponDiscount ?? 0),
              walletUsedInr: Number(sb.walletUsedInr ?? 0),
              safetyFee: Number(sb.convenienceFeeInr ?? 50),
              tax: 0,
              finalPrice: Number(sb.finalPrice ?? 650),
              status: sb.status === 'cancelled' ? 'cancelled' : sb.status === 'completed' ? 'completed' : 'heading_to_location',
              paymentMethod: sb.paymentMethod === 'upi_gpay' ? 'upi_gpay' : 'cash',
              paymentStatus: sb.paymentStatus === 'paid' ? 'paid' : 'pay_on_delivery',
              otpStartCode: sb.otpStartCode || '4829',
              workerCurrentLocation: sb.workerCurrentLocation || generateVariedWorkerOrigin(DEFAULT_LOCATIONS.mumbai_dadar, `${sb.id}-${matchedWorker.id}`),
              etaMinutes: 12,
              distanceKm: matchedWorker.distance || 1.8,
              refundStatus: sb.refundStatus,
              refundMethod: sb.refundMethod,
              refundAmountInr: sb.refundAmountInr,
              refundRefId: sb.refundRefId,
              refundedAt: sb.refundedAt,
              createdAt: sb.createdAt || new Date().toISOString(),
              paidAt: sb.updatedAt || sb.createdAt || new Date().toISOString()
            };
          });
        if (mappedFromServer.length > 0) {
          setBookingHistory(saveBookingHistoryList([...local, ...mappedFromServer]));
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);
  const [isProSkillDetectorOpen, setIsProSkillDetectorOpen] = useState(false);
  const [isNationalSkillModalOpen, setIsNationalSkillModalOpen] = useState(false);
  const [workerSkillCert, setWorkerSkillCert] = useState<NationalSkillCertificate | null>(() => {
    try {
      const saved = localStorage.getItem('saarthi_worker_skill_cert');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [verifiedArtisanBadge, setVerifiedArtisanBadge] = useState<VerifiedArtisanBadge | null>(() =>
    getCachedVerifiedArtisanBadge()
  );
  const [showAllCategories, setShowAllCategories] = useState(false);

  useEffect(() => {
    if (verifiedArtisanBadge) {
      setWorkers(prev => prev.map((w, idx) => (idx === 0 ? { ...w, verified: true, verifiedArtisanBadge } : w)));
    }
  }, [verifiedArtisanBadge]);

  useEffect(() => {
    try {
      if (activeBooking) {
        localStorage.setItem('saarthi_active_booking', JSON.stringify(activeBooking));
      } else {
        localStorage.removeItem('saarthi_active_booking');
      }
    } catch {}
  }, [activeBooking]);
  
  // Real-time Job Dashboard Filter & Proximity Sort State
  const [jobFilterMode, setJobFilterMode] = useState<'all' | 'emergency' | 'standard'>('all');
  const [isSortByProximity, setIsSortByProximity] = useState(false);
  const [isVoiceLegendOpen, setIsVoiceLegendOpen] = useState(false);
  const [voiceSuggestedPrimaryJob, setVoiceSuggestedPrimaryJob] = useState<{
    primaryJob: Job;
    distanceKm: number;
    within5KmTop3: Array<{ job: Job; distanceKm: number }>;
    spokenScript: string;
  } | null>(null);
  const [userEmail, setUserEmail] = useState<string>(() => {
    try {
      return localStorage.getItem('saarthi_user_email') || '';
    } catch {
      return '';
    }
  });
  const [userPhone, setUserPhone] = useState<string>(() => {
    try {
      return localStorage.getItem('saarthi_user_phone') || '';
    } catch {
      return '';
    }
  });
  const [userName, setUserName] = useState<string>(() => {
    try {
      return localStorage.getItem('saarthi_user_name') || '';
    } catch {
      return '';
    }
  });
  const [isEditProfileModalOpen, setIsEditProfileModalOpen] = useState(false);
  const [editEmailInput, setEditEmailInput] = useState('');
  const [editPhoneInput, setEditPhoneInput] = useState('');
  const [editNameInput, setEditNameInput] = useState('');
  const [editPhoneOtpSent, setEditPhoneOtpSent] = useState(false);
  const [editPhoneOtpCode, setEditPhoneOtpCode] = useState('');
  const [editPhoneOtpPreview, setEditPhoneOtpPreview] = useState('');
  const [editPhoneSandboxOtp, setEditPhoneSandboxOtp] = useState<string | null>(null);
  const [editPhoneError, setEditPhoneError] = useState<string | null>(null);
  const [isEditPhoneOtpBusy, setIsEditPhoneOtpBusy] = useState(false);
  const [isWorkerSubModalOpen, setIsWorkerSubModalOpen] = useState(false);
  const [isFeeTransparencyOpen, setIsFeeTransparencyOpen] = useState(false);
  const [isTrustTransparencyOpen, setIsTrustTransparencyOpen] = useState(false);
  const [isServerAdmin, setIsServerAdmin] = useState(false);
  const [firebaseUserUid, setFirebaseUserUid] = useState<string | undefined>(undefined);
  useEffect(() => {
    loadArtisanAssessments(firebaseUserUid || workers[0]?.id)
      .then(({ activeBadge }) => {
        if (activeBadge) {
          setVerifiedArtisanBadge(activeBadge);
          setCachedVerifiedArtisanBadge(activeBadge);
        }
      })
      .catch(() => {});
    if (firebaseUserUid) {
      apiFetch('/api/bazaar/orders/my')
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data && Array.isArray(data.orders)) {
            setKalaOrders(saveKalaBazaarOrdersCache([...data.orders, ...getKalaBazaarOrdersCache()]));
          }
        })
        .catch(() => {});
    }
  }, [firebaseUserUid]);
  const [accessibilityPrefs, setAccessibilityPrefs] = useState<AccessibilityPreferences>(() => {
    try {
      const saved = localStorage.getItem('saarthi_a11y_prefs');
      if (saved) return JSON.parse(saved);
    } catch {}
    return { largeText: false, highContrast: false, reducedMotion: false, voiceLang: 'en-IN' };
  });
  const [isMonthlyStatementOpen, setIsMonthlyStatementOpen] = useState(false);
  const [isWorkerOnline, setIsWorkerOnline] = useState(true);
  const [isAvailabilityModalOpen, setIsAvailabilityModalOpen] = useState(false);
  const [isProfileScratchModalOpen, setIsProfileScratchModalOpen] = useState(false);
  
  // App-Wide Language Localization (Synchronized with Language Gate, LoginPortal, Header & AI Mitra)
  const [currentLanguage, setCurrentLanguage] = useState<string>(() => {
    try {
      return localStorage.getItem('saarthi_app_language') || 'English';
    } catch {
      return 'English';
    }
  });

  const [aiVoiceGuide, setAiVoiceGuide] = useState<boolean>(() => {
    try {
      return localStorage.getItem('saarthi_ai_voice_guide') === 'true';
    } catch {
      return false;
    }
  });

  const handleSelectLanguage = (lang: string) => {
    setCurrentLanguage(lang);
    try {
      localStorage.setItem('saarthi_app_language', lang);
    } catch {}
    if (isAuthenticated && firebaseUserUid) {
      apiFetch('/api/auth/sync-user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ preferredLanguage: lang })
      }).catch(() => {});
    }
  };

  const handleConfirmLanguage = (lang: string) => {
    handleSelectLanguage(lang);
    setHasConfirmedLanguage(true);
    try {
      localStorage.setItem('saarthi_language_confirmed', 'true');
    } catch {}
  };

  const handleToggleAiVoiceGuide = (enabled: boolean) => {
    setAiVoiceGuide(enabled);
    try {
      localStorage.setItem('saarthi_ai_voice_guide', String(enabled));
    } catch {}
  };

  const t = getAppTranslations(currentLanguage);
  useFullPageTranslation(currentLanguage);

  // SOS Emergency Search & Real-time Live Location Sharing & Quick Municipal Call
  const [sosSearchQuery, setSosSearchQuery] = useState<string>('');
  const [isMunicipalQuickCallOpen, setIsMunicipalQuickCallOpen] = useState<boolean>(false);
  const [quickCallCountdown, setQuickCallCountdown] = useState<number>(3);
  const [isQuickCallConnected, setIsQuickCallConnected] = useState<boolean>(false);
  const [isShareLocationModalOpen, setIsShareLocationModalOpen] = useState<boolean>(false);
  const [copiedLiveLinkToast, setCopiedLiveLinkToast] = useState<boolean>(false);

  // Google Auth Modal state
  const [isGoogleModalOpen, setIsGoogleModalOpen] = useState(false);
  const [targetGoogleWorker, setTargetGoogleWorker] = useState<Worker | null>(null);

  // Real WebRTC VoIP & Video Calling State
  const [activeCallParams, setActiveCallParams] = useState<{
    isOpen: boolean;
    callerId: string;
    callerName: string;
    callerRole: 'customer' | 'promate';
    receiverId: string;
    receiverName: string;
    receiverRole: 'customer' | 'promate';
    receiverPhone?: string;
    callType: 'audio' | 'video';
  } | null>(null);

  const handleStartLiveCall = (
    receiverName: string, 
    receiverRole: 'customer' | 'promate' = 'promate', 
    receiverPhone?: string, 
    callType: 'audio' | 'video' = 'audio'
  ) => {
    setActiveCallParams({
      isOpen: true,
      callerId: `user_${(userName || 'User').toLowerCase().replace(/\s+/g, '_')}`,
      callerName: userName || 'Saarthi User',
      callerRole: role === 'worker' ? 'promate' : 'customer',
      receiverId: `user_${(receiverName || 'Peer').toLowerCase().replace(/\s+/g, '_')}`,
      receiverName: receiverName || 'Saarthi Contact',
      receiverRole,
      receiverPhone: receiverPhone || '+91 98201 11223',
      callType
    });
  };

  // User social links state for Profile View
  const [socialLinks, setSocialLinks] = useState<{
    instagram: string;
    facebook: string;
    linkedin: string;
  }>(() => {
    try {
      const saved = localStorage.getItem('saarthi_user_social_links');
      if (saved) return JSON.parse(saved);
    } catch {}
    return {
      instagram: '@arjun_deshmukh_trades',
      facebook: 'https://facebook.com/arjun.deshmukh.plumbing',
      linkedin: 'https://linkedin.com/in/arjun-deshmukh-trades'
    };
  });
  const [isEditingSocial, setIsEditingSocial] = useState(false);
  const [tempSocialLinks, setTempSocialLinks] = useState(socialLinks);
  const [socialSaveToast, setSocialSaveToast] = useState<string | null>(null);

  const [notifications, setNotifications] = useState<AndroidNotification[]>([
    {
      id: 'n1',
      title: 'Google & Aadhaar Security Verified',
      body: 'Verified primary Google identity account and UIDAI DigiLocker ID.',
      time: '10:40 AM',
      type: 'system',
      read: false
    },
    {
      id: 'n2',
      title: 'Coupon Corner Active',
      body: 'Use code FIRST50 for flat ₹100 off on your first technician booking!',
      time: '10:30 AM',
      type: 'job',
      read: false
    }
  ]);

  const handleSendSystemNotification = (
    title: string, 
    body: string, 
    otpCode?: string, 
    type: 'sms' | 'email' | 'job' | 'system' = 'sms'
  ) => {
    const newNotif: AndroidNotification = {
      id: `notif-${Date.now()}`,
      title,
      body,
      time: 'Just now',
      type: type === 'email' ? 'email' : type === 'sms' ? 'sms' : 'system',
      read: false,
      otpCode
    };
    setNotifications(prev => [newNotif, ...prev]);
  };

  const handleClearNotifications = () => {
    setNotifications([]);
  };

  const handleToggleJobStatus = (jobId: string, newStatus: Job['status'], reason?: string) => {
    setJobs(prev => prev.map(j => {
      if (j.id === jobId) {
        if (newStatus === 'completed') {
          fetch(`/api/bookings/${encodeURIComponent(jobId)}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: 'completed', paymentStatus: 'paid', workerPayoutInr: j.finalPrice || j.price })
          }).catch(() => {});
        }
        return {
          ...j,
          status: newStatus,
          attentionReason: reason || j.attentionReason
        };
      }
      return j;
    }));
  };

  const handleReportJobIssue = (jobId: string, report: JobIssueReport) => {
    setJobs(prev => prev.map(j => {
      if (j.id === jobId) {
        return {
          ...j,
          status: 'requires_attention',
          attentionReason: `${report.issueType}: ${report.description}`,
          issueReport: report
        };
      }
      return j;
    }));

    handleSendSystemNotification(
      `Dispute Logged #${report.id}`,
      `Issue '${report.issueType}' submitted with camera evidence for ${jobId}. Fair mediation active.`,
      undefined,
      'job'
    );
  };

  const handleSiteVerified = (
    jobId: string,
    report: JobSiteVerificationReport,
    markCompleted: boolean
  ) => {
    setJobs(prev => prev.map(j => {
      if (j.id !== jobId) return j;
      if (markCompleted) {
        fetch(`/api/bookings/${encodeURIComponent(jobId)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: 'completed', paymentStatus: 'paid', workerPayoutInr: j.finalPrice || j.price })
        }).catch(() => {});
      }
      return {
        ...j,
        siteVerification: report,
        status: markCompleted ? 'completed' : j.status
      };
    }));

    handleSendSystemNotification(
      `AI Site Check #${report.id}: ${report.overallStatus === 'verified_safe' ? 'Verified & Safe' : 'Inspection Saved'}`,
      `${report.verdictSummary} (Task ${report.completionConfidence}% · Safety ${report.safetyScore}%)`,
      undefined,
      'job'
    );
  };

  // In-person payment received handler from Dynamic UPI QR Code
  const handleJobPaymentReceived = (jobId: string, finalAmount: number, mode: string) => {
    handleJobPaymentMarked(jobId, 'worker', finalAmount, mode);
  };

  // Dual-Party Transparent Payment Marking Handler
  const handleJobPaymentMarked = async (
    jobId: string, 
    markedBy: 'customer' | 'worker', 
    finalAmount: number, 
    paymentMode: string = 'UPI'
  ) => {
    const nowStr = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    let updatedJobObj: Job | null = null;
    setJobs(prev => prev.map(j => {
      if (j.id === jobId) {
        const customerMarked = markedBy === 'customer' ? true : (j.paymentMarkedByCustomer || j.customerPaidMarked);
        const workerMarked = markedBy === 'worker' ? true : (j.paymentMarkedByWorker || j.workerPaymentMarked || j.paymentReceived);
        const isMutuallyVerified = Boolean(customerMarked && workerMarked);

        const updated: Job = {
          ...j,
          finalPrice: finalAmount,
          // Customer flags
          paymentMarkedByCustomer: customerMarked,
          paymentMarkedByCustomerAt: markedBy === 'customer' ? nowStr : (j.paymentMarkedByCustomerAt || j.customerPaidAt || nowStr),
          customerPaidMarked: customerMarked,
          customerPaidAt: markedBy === 'customer' ? nowStr : (j.customerPaidAt || nowStr),
          // Worker flags
          paymentMarkedByWorker: workerMarked,
          paymentMarkedByWorkerAt: markedBy === 'worker' ? nowStr : (j.paymentMarkedByWorkerAt || j.workerPaymentAt || nowStr),
          workerPaymentMarked: workerMarked,
          workerPaymentAt: markedBy === 'worker' ? nowStr : (j.workerPaymentAt || nowStr),
          // Mutual flags
          paymentReceived: Boolean(workerMarked),
          paymentConfirmationStatus: isMutuallyVerified ? 'mutually_verified' : (customerMarked ? 'customer_marked' : 'worker_marked'),
          status: isMutuallyVerified ? 'completed' : j.status
        };
        updatedJobObj = updated;
        return updated;
      }
      return j;
    }));

    // Cache updated job in IndexedDB
    try {
      if (updatedJobObj) {
        await offlineStore.cacheJobs([updatedJobObj]);
      }
    } catch (e) {
      console.warn('IndexedDB job cache error:', e);
    }

    // Call real backend verification endpoint & sync completed bookings to impact DB
    try {
      fetch(`/api/jobs/${jobId}/verify-payment`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          markedBy,
          amount: finalAmount,
          transactionRef: `UPI-${Date.now()}`
        })
      }).catch(() => {});
      if (updatedJobObj?.status === 'completed') {
        fetch(`/api/bookings/${encodeURIComponent(jobId)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            status: 'completed',
            paymentStatus: 'paid',
            workerPayoutInr: finalAmount
          })
        }).catch(() => {});
      }
    } catch {}

    const title = markedBy === 'customer' ? 'Customer Marked Payment Paid' : 'Pro Worker Confirmed Payment';
    const message = markedBy === 'customer' 
      ? `Customer marked ₹${finalAmount.toLocaleString('en-IN')} as paid via ${paymentMode}. Dual confirmation pending pro verification.`
      : `Promate Pro confirmed receipt of ₹${finalAmount.toLocaleString('en-IN')}. Mutual settlement complete with 0% commission!`;

    handleSendSystemNotification(title, message, undefined, 'job');
  };

  // Availability Calendar Schedule Handler
  const handleSaveAvailabilitySchedule = async (schedule: WorkerAvailabilitySchedule) => {
    setIsWorkerOnline(schedule.isOnline);
    setWorkers(prev => prev.map((w, idx) => {
      if (idx === 0) {
        return {
          ...w,
          isOnline: schedule.isOnline,
          workingHours: schedule.emergency24x7 ? '24x7 Emergency Available' : '08:00 AM - 08:00 PM',
          availabilitySchedule: schedule
        };
      }
      return w;
    }));

    // Persist to IndexedDB
    try {
      await offlineStore.cacheWorkers(workers);
    } catch (e) {
      console.warn('IndexedDB worker cache update:', e);
    }

    handleSendSystemNotification(
      'Availability Calendar Updated',
      `Your work shift hours and status (${schedule.isOnline ? 'Online on Map' : 'Offline'}) were saved to local device & cloud.`,
      undefined,
      'job'
    );
  };

  // Automated SMS customer reminder handler
  const handleJobCustomerReminded = (jobId: string, timestamp: string) => {
    setJobs(prev => prev.map(j => {
      if (j.id === jobId) {
        return {
          ...j,
          lastCustomerReminderAt: timestamp
        };
      }
      return j;
    }));

    handleSendSystemNotification(
      'Automated SMS Dispatched',
      `Automated SMS reminder successfully sent to customer for job #${jobId}.`,
      undefined,
      'job'
    );
  };

  useEffect(() => {
    const splashTimer = setTimeout(() => {
      setShowSplash(false);
    }, 2000);
    return () => clearTimeout(splashTimer);
  }, []);

  // Load and sync IndexedDB offline cache on mount
  useEffect(() => {
    async function initOfflineStore() {
      try {
        const cachedWorkers = await offlineStore.getCachedWorkers();
        if (cachedWorkers && cachedWorkers.length > 0) {
          console.log(`[OfflineDB] Loaded ${cachedWorkers.length} workers from IndexedDB`);
          // Ensure all workers have their ~50 verified client reviews even with existing cache
          setWorkers(prev => {
            const freshMap = new Map<string, Worker>(PAN_INDIA_WORKERS.map(w => [w.id, w]));
            return prev.map(w => {
              const fresh = freshMap.get(w.id);
              if (fresh && (!w.reviews || w.reviews.length < 40)) {
                return { ...w, reviews: fresh.reviews };
              }
              return w;
            });
          });
        } else {
          await offlineStore.cacheWorkers(PAN_INDIA_WORKERS);
        }

        const cachedJobs = await offlineStore.getCachedJobs();
        if (cachedJobs && cachedJobs.length > 0) {
          console.log(`[OfflineDB] Loaded ${cachedJobs.length} jobs from IndexedDB`);
          setJobs(prev => {
            const map = new Map<string, Job>(prev.map(j => [j.id, j]));
            cachedJobs.forEach((cj: Job) => {
              const existing = map.get(cj.id);
              map.set(cj.id, existing ? { ...existing, ...cj } : cj);
            });
            return Array.from(map.values());
          });
        } else {
          await offlineStore.cacheJobs(INITIAL_JOBS);
        }
      } catch (err) {
        console.warn('[OfflineDB] Initialization notice:', err);
      }
    }
    initOfflineStore();
  }, []);

  // Auto-locate user GPS quietly on startup
  useEffect(() => {
    getLiveGPSLocation()
      .then((loc) => {
        setCustomerLocation(loc);
        saveRealLocation(loc);
      })
      .catch((e) => console.warn('Silent startup GPS check:', e));
  }, []);

  // Keep worker distances and localized demo jobs synced whenever customerLocation changes
  useEffect(() => {
    setWorkers((prev) => recalculateWorkersDistance(prev, customerLocation));
    setJobs((prev) => localizeSeededJobsToArea(prev, customerLocation));
  }, [customerLocation.lat, customerLocation.lng, customerLocation.area, customerLocation.city]);

  useEffect(() => {
    if (sosState === 'broadcasting') {
      const timer = setTimeout(() => {
        setSosResponder(workers[0]);
        setSosState('assigned');
      }, 3500);
      return () => clearTimeout(timer);
    }
  }, [sosState, workers]);

  // Auth Epoch Policy Check + Firebase Auth State Listener, Server Role Verification & Auth-Gated Jobs Sync
  const isPortalFlowActiveRef = useRef(false);
  const sessionPolicyPromiseRef = useRef<Promise<void> | null>(null);

  useEffect(() => {
    let jobsUnsubscribe: (() => void) | null = null;
    let mounted = true;

    const policyPromise = (async () => {
      try {
        const res = await fetch('/api/auth/session-policy', { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        if (!mounted) return;
        setHasAnyRegisteredAccounts(Boolean(data.hasAnyAccounts));
        const serverEpoch = typeof data.authEpoch === 'string' ? data.authEpoch : '';
        let prevEpoch = '';
        try {
          prevEpoch = localStorage.getItem('saarthi_auth_epoch') || '';
        } catch {}

        if (serverEpoch && prevEpoch !== serverEpoch) {
          try {
            const keysToClear = [
              'saarthi_user_email',
              'saarthi_user_name',
              'saarthi_user_phone',
              'saarthi_user_uid',
              'saarthi_user_photo',
              'saarthi_user_role',
              'saarthi_active_booking',
              'saarthi_language_confirmed',
              'saarthi_app_language'
            ];
            keysToClear.forEach((k) => localStorage.removeItem(k));
            localStorage.setItem('saarthi_auth_epoch', serverEpoch);
          } catch {}
          setIsAuthenticated(false);
          setHasConfirmedLanguage(false);
          setCurrentLanguage('English');
          setUserName('');
          setUserEmail('');
          setUserPhone('');
          setFirebaseUserUid(undefined);
          setIsServerAdmin(false);
          await logOutFirebase().catch(() => {});
        }
      } catch (err) {
        console.warn('Session policy check skipped:', err);
      }
    })();

    sessionPolicyPromiseRef.current = policyPromise;

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (jobsUnsubscribe) {
        jobsUnsubscribe();
        jobsUnsubscribe = null;
      }

      if (sessionPolicyPromiseRef.current) {
        await sessionPolicyPromiseRef.current.catch(() => null);
      }

      // Never auto-authenticate anonymous sessions or stale users after epoch wipe
      if (user && !user.isAnonymous && auth.currentUser?.uid === user.uid) {
        setFirebaseUserUid(user.uid);
        if (!isPortalFlowActiveRef.current) {
          setIsAuthenticated(true);
        }
        if (user.email) {
          setUserEmail(user.email);
          localStorage.setItem('saarthi_user_email', user.email);
        }
        if (user.displayName) {
          setUserName(user.displayName);
          localStorage.setItem('saarthi_user_name', user.displayName);
        }
        if (user.photoURL) {
          localStorage.setItem('saarthi_user_photo', user.photoURL);
        }
        try {
          const synced = await syncCurrentUserWithBackend(user);
          setIsServerAdmin(Boolean(synced?.isAdmin));
          if (synced?.preferredLanguage) {
            let langAlreadyConfirmed = false;
            try {
              langAlreadyConfirmed = localStorage.getItem('saarthi_language_confirmed') === 'true';
            } catch {}
            if (!langAlreadyConfirmed) {
              setCurrentLanguage(synced.preferredLanguage);
              try {
                localStorage.setItem('saarthi_app_language', synced.preferredLanguage);
              } catch {}
            }
          }
          if (synced?.nationalSkillCert) {
            setWorkerSkillCert(synced.nationalSkillCert);
            try {
              localStorage.setItem('saarthi_worker_skill_cert', JSON.stringify(synced.nationalSkillCert));
            } catch {}
          } else {
            const fetchedCert = await fetchWorkerSkillCertificate();
            if (fetchedCert) setWorkerSkillCert(fetchedCert);
          }
        } catch {
          setIsServerAdmin(false);
        }

        // Only subscribe to Firestore jobs when authenticated
        try {
          const jobsCol = collection(db, 'jobs');
          jobsUnsubscribe = onSnapshot(jobsCol, (snap) => {
            if (!snap.empty) {
              const remoteJobs: Job[] = snap.docs.map(docSnap => ({
                id: docSnap.id,
                ...(docSnap.data() as any)
              }));
              if (remoteJobs.length > 0) {
                setJobs(prev => {
                  const remoteIds = new Set(remoteJobs.map(j => j.id));
                  const remaining = prev.filter(j => !remoteIds.has(j.id));
                  return [...remoteJobs, ...remaining];
                });
              }
            }
          }, (err) => console.warn('Firestore live jobs snapshot warning:', err));
        } catch (e) {
          console.warn('Could not establish Firestore live jobs listener:', e);
        }
      } else {
        setFirebaseUserUid(undefined);
        setIsServerAdmin(false);
      }
    });
    return () => {
      mounted = false;
      unsubscribe();
      if (jobsUnsubscribe) jobsUnsubscribe();
    };
  }, []);

  const getJobsSortedByGpsDistance = () => {
    const openFromState = jobs.filter((j) => j.status === 'pending' || j.status === 'incomplete');
    const stateIds = new Set(openFromState.map((j) => j.id));
    const mapSupplement = getMapWorkAsJobs(customerLocation, openFromState).filter((j) => !stateIds.has(j.id));
    const pool = openFromState.length > 0 ? openFromState : mapSupplement;

    return pool
      .map((j) => {
        const distanceKm =
          j.coordinates && typeof j.coordinates.lat === 'number' && typeof j.coordinates.lng === 'number'
            ? calculateDistanceKm(customerLocation.lat, customerLocation.lng, j.coordinates.lat, j.coordinates.lng)
            : calculateDistanceKm(
                customerLocation.lat,
                customerLocation.lng,
                customerLocation.lat + 0.008,
                customerLocation.lng + 0.006
              );
        return { job: j, distanceKm };
      })
      .sort((a, b) => {
        const distDiff = a.distanceKm - b.distanceKm;
        if (Math.abs(distDiff) > 0.2) return distDiff;
        if (a.job.isEmergency !== b.job.isEmergency) return a.job.isEmergency ? -1 : 1;
        return (b.job.price || 0) - (a.job.price || 0);
      });
  };

  const handleGetNearbyJobsVoiceCommand = (opts?: { speak?: boolean; navigateToJobs?: boolean }) => {
    const areaLabel =
      (customerLocation.area && !customerLocation.area.startsWith('Exact GPS')
        ? customerLocation.area
        : customerLocation.city) || 'your current GPS location';

    const sortedAll = getJobsSortedByGpsDistance();
    const within5KmTop3 = sortedAll.filter((item) => item.distanceKm <= 5).slice(0, 3);
    const nearestEntry = sortedAll[0] || null;

    const toVoiceItem = (item: { job: Job; distanceKm: number }) => ({
      id: item.job.id,
      title: item.job.title,
      location: item.job.location,
      price: item.job.price,
      distanceKm: item.distanceKm,
      isEmergency: item.job.isEmergency
    });

    const { spokenScript } = announceNearbyJobsViaVoiceService(
      {
        areaLabel,
        within5KmTop3: within5KmTop3.map(toVoiceItem),
        nearestPrimaryJob: nearestEntry ? toVoiceItem(nearestEntry) : null
      },
      currentLanguage
    );

    if (opts?.speak === false && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {}
    } else {
      soundService.playVoiceCommandAckTone('studio_hd');
    }

    if (nearestEntry) {
      setVoiceSuggestedPrimaryJob({
        primaryJob: nearestEntry.job,
        distanceKm: nearestEntry.distanceKm,
        within5KmTop3,
        spokenScript
      });
      setIsSortByProximity(true);
      handleSendSystemNotification(
        within5KmTop3.length > 0
          ? `📍 ${within5KmTop3.length} Nearby Jobs Found (< 5 km)`
          : `📍 Nearest Primary Job Suggested (${nearestEntry.distanceKm.toFixed(1)} km)`,
        `Primary task: ${nearestEntry.job.title} (${nearestEntry.distanceKm.toFixed(1)} km away · ₹${nearestEntry.job.price}).`,
        undefined,
        'job'
      );
    }

    if (opts?.navigateToJobs) {
      setActiveView('jobs');
    }

    return {
      primaryNearest: nearestEntry,
      top3: within5KmTop3,
      spokenScript
    };
  };

  const handleExecuteVoiceCommand = (cmd: VoiceCommandItem) => {
    setIsVoiceLegendOpen(false);
    const bcp47 = getLanguageConfig(currentLanguage).bcp47;

    if (cmd.id === 'cmd-nearby-jobs') {
      handleGetNearbyJobsVoiceCommand({ speak: true, navigateToJobs: true });
      return;
    }

    if (cmd.id === 'cmd-jobs') {
      const sortedAll = getJobsSortedByGpsDistance();
      const nearestEntry = sortedAll[0] || null;
      if (nearestEntry) {
        const within5KmTop3 = sortedAll.filter((item) => item.distanceKm <= 5).slice(0, 3);
        const areaLabel = customerLocation.area || customerLocation.city || 'your GPS location';
        const suggestionMsg = `Primary nearest task near ${areaLabel}: ${nearestEntry.job.title} at ${nearestEntry.job.location}, ${nearestEntry.distanceKm.toFixed(1)} kilometers away for ${nearestEntry.job.price} rupees.`;
        setVoiceSuggestedPrimaryJob({
          primaryJob: nearestEntry.job,
          distanceKm: nearestEntry.distanceKm,
          within5KmTop3,
          spokenScript: suggestionMsg
        });
        setIsSortByProximity(true);
        speakWithVoiceGuide(suggestionMsg, bcp47);
      }
      setActiveView('jobs');
      return;
    }

    if (cmd.id === 'cmd-sos') {
      setActiveView('sos');
      triggerSOS('plumbing');
      handleSendSystemNotification(
        'Voice SOS Activated',
        '15-minute emergency broadcast triggered via voice command.',
        undefined,
        'system'
      );
      speakWithVoiceGuide('Emergency SOS activated. Broadcasting to nearest verified responders.', bcp47);
      return;
    }

    if (cmd.actionView) {
      setActiveView(cmd.actionView as AppView);
      const label = cmd.id === 'cmd-truck'
        ? 'Opening live Swachhata dump truck radar on the map.'
        : `Opening ${cmd.phrase}.`;
      handleSendSystemNotification('Voice Navigation', label, undefined, 'system');
      speakWithVoiceGuide(label, bcp47);
      return;
    }

    if (cmd.bookingCategory) {
      const catKey = cmd.bookingCategory.toLowerCase();
      const synonymGroups: Record<string, string[]> = {
        plumbing: ['plumb', 'pipe', 'leak', 'nal', 'water'],
        electrical: ['electr', 'bijli', 'wiring', 'mcb', 'switch'],
        ac_repair: ['ac', 'cooling', 'hvac', 'refriger', 'compressor'],
        carpentry: ['carpen', 'wood', 'furniture', 'door'],
        cleaning: ['clean', 'sanit', 'sweeper', 'maid']
      };
      const terms = synonymGroups[catKey] || catKey.split(/[_\s]+/).filter(Boolean);
      const sortedPool = [...workers].sort((a, b) => {
        const aOnline = a.isOnline !== false ? 0 : 1;
        const bOnline = b.isOnline !== false ? 0 : 1;
        if (aOnline !== bOnline) return aOnline - bOnline;
        return (a.distance ?? 99) - (b.distance ?? 99);
      });
      const match =
        sortedPool.find((w) =>
          w.skills.some((s) => terms.some((t) => s.toLowerCase().includes(t)))
        ) || sortedPool[0];

      if (match) {
        setActiveView('home');
        setBookingTargetWorker(match);
        setBookingOpenBargain(false);
        const msg = `Selected verified ${match.skills[0] || cmd.phrase} pro ${match.name}. Ready to confirm booking.`;
        handleSendSystemNotification('Voice Booking Ready', msg, undefined, 'job');
        speakWithVoiceGuide(msg, bcp47);
      } else {
        setActiveView('home');
      }
    }
  };

  const handleVoiceTrigger = async () => {
    setIsVoiceLegendOpen(false);
    setActiveView('live-voice');
  };

  const handleLogout = () => {
    setActiveView('logout');
    logOutFirebase().catch(console.warn);
    try {
      [
        'saarthi_user_uid',
        'saarthi_user_photo',
        'saarthi_active_booking',
        'saarthi_user_email',
        'saarthi_user_name',
        'saarthi_user_phone'
      ].forEach((k) => localStorage.removeItem(k));
    } catch {}
    setTimeout(() => {
      setUserName('');
      setUserEmail('');
      setUserPhone('');
      setFirebaseUserUid(undefined);
      setIsServerAdmin(false);
      setIsAuthenticated(false);
      setActiveView('home');
    }, 450);
  };

  // Google Maps Quota & Auth Error Event Listeners
  useEffect(() => {
    const handleQuota = () => setIsMapsQuotaExceeded(true);
    const handleAuthErr = () => setIsMapsAuthError(true);
    window.addEventListener('gmp-quota-exceeded', handleQuota);
    window.addEventListener('gmp-invalid-key', handleAuthErr);
    return () => {
      window.removeEventListener('gmp-quota-exceeded', handleQuota);
      window.removeEventListener('gmp-invalid-key', handleAuthErr);
    };
  }, []);

  const cancelSosHold = (showHint = false) => {
    if (sosHoldTimerRef.current !== null) {
      window.clearInterval(sosHoldTimerRef.current);
      sosHoldTimerRef.current = null;
    }
    const hadStarted = sosHoldProgressRef.current > 0 && sosHoldProgressRef.current < 100;
    sosHoldProgressRef.current = 0;
    setSosHoldProgress(0);
    setIsHoldingSos(false);
    if (showHint && hadStarted) {
      soundService.triggerHaptic(15);
      setSosHoldHint(true);
      setTimeout(() => setSosHoldHint(false), 2600);
    }
  };

  const startSosHold = () => {
    if (sosHoldTimerRef.current !== null) {
      window.clearInterval(sosHoldTimerRef.current);
      sosHoldTimerRef.current = null;
    }
    setSosHoldHint(false);
    setIsHoldingSos(true);
    sosHoldProgressRef.current = 12;
    setSosHoldProgress(12);
    soundService.playSosHoldTick(12);

    let tickCount = 0;
    sosHoldTimerRef.current = window.setInterval(() => {
      tickCount += 1;
      const next = Math.min(100, sosHoldProgressRef.current + 11);
      sosHoldProgressRef.current = next;
      setSosHoldProgress(next);

      if (tickCount % 2 === 0 && next < 100) {
        soundService.playSosHoldTick(next);
      }

      if (next >= 100) {
        if (sosHoldTimerRef.current !== null) {
          window.clearInterval(sosHoldTimerRef.current);
          sosHoldTimerRef.current = null;
        }
        sosHoldProgressRef.current = 0;
        setIsHoldingSos(false);
        setSosHoldProgress(0);
        soundService.playSosConfirmedHaptic();
        triggerSOS(sosSelectedCategory);
      }
    }, 75);
  };

  const triggerSOS = (category?: string) => {
    const targetCat = category || sosSelectedCategory;
    hapticService.sosAlert();
    soundService.playSosConfirmedHaptic();
    setSosState('broadcasting');

    setTimeout(() => {
      const match = workers.find(w => 
        w.skills.some(s => s.toLowerCase().includes(targetCat.toLowerCase())) ||
        (targetCat === 'plumbing' && w.skills.some(s => s.toLowerCase().includes('plumb'))) ||
        (targetCat === 'electrical' && w.skills.some(s => s.toLowerCase().includes('electr'))) ||
        (targetCat === 'ac_repair' && w.skills.some(s => s.toLowerCase().includes('ac') || s.toLowerCase().includes('cool'))) ||
        (targetCat === 'carpentry' && w.skills.some(s => s.toLowerCase().includes('carpen') || s.toLowerCase().includes('wood'))) ||
        (targetCat === 'sanitation' && w.skills.some(s => s.toLowerCase().includes('clean') || s.toLowerCase().includes('drain')))
      ) || workers[0];

      setSosResponder(match);
      setSosState('assigned');
      handleSendSystemNotification(
        `🚨 Emergency Responder Assigned: ${match.name}`,
        `Verified ${targetCat.toUpperCase()} artisan heading to ${customerLocation.area}. ETA: ~5 mins with emergency toolkit.`,
        undefined,
        'job'
      );
    }, 2400);
  };

  // Trigger GPS auto locate manually
  const handleTriggerGPS = async () => {
    setIsLocatingGPS(true);
    try {
      const live = await getLiveGPSLocation();
      setCustomerLocation(live);
      saveRealLocation(live);
      handleSendSystemNotification(
        'GPS Location Updated',
        `Current address: ${live.formattedAddress}`
      );
    } catch (e) {
      console.warn(e);
    } finally {
      setIsLocatingGPS(false);
    }
  };

  // Worker Subscription & Priority Listing handlers
  const handleUpdateWorkerSubscription = (workerId: string, plan: 'daily' | 'monthly', expiresAt: string) => {
    setWorkers(prev => prev.map(w => {
      if (w.id === workerId || w.id === workers[0].id) {
        return {
          ...w,
          subscriptionPlan: plan,
          subscriptionActive: true,
          subscriptionExpiresAt: expiresAt
        };
      }
      return w;
    }));
    handleSendSystemNotification(
      'Worker Subscription Activated',
      `Plan: ${plan === 'monthly' ? '₹99/Month Pro Pass' : '₹10/Day Flex Pass'} activated. Valid till ${expiresAt}. 0% commission active!`,
      undefined,
      'job'
    );
  };

  const handleActivatePriorityListing = (workerId: string, expiresAt: string) => {
    setWorkers(prev => prev.map(w => {
      if (w.id === workerId || w.id === workers[0].id) {
        return {
          ...w,
          isPriorityFeatured: true,
          isPriorityListing: true,
          priorityFeaturedExpiresAt: expiresAt
        };
      }
      return w;
    }));
    handleSendSystemNotification(
      'Priority Visibility Boost Active',
      `Your profile is now featured at the top of local searches and Google Maps for 3 days (till ${expiresAt}).`,
      undefined,
      'job'
    );
  };

  // Booking confirmed handler
  const handleBookingConfirmed = (
    booking: BookingRecord,
    options?: { openBillModal?: boolean; skipServerPost?: boolean }
  ) => {
    hapticService.bookingSuccess();
    const variedOrigin =
      booking.workerCurrentLocation &&
      (booking.workerCurrentLocation.lat !== booking.worker.location?.lat ||
        booking.workerCurrentLocation.lng !== booking.worker.location?.lng)
        ? booking.workerCurrentLocation
        : generateVariedWorkerOrigin(booking.customerLocation, `${booking.id}-${booking.worker.id}-${Date.now()}`);
    const enrichedBooking: BookingRecord = {
      ...booking,
      workerCurrentLocation: variedOrigin,
      billInvoiceId: booking.billInvoiceId || `INV-${booking.id}`,
      couponCode: booking.couponCode || booking.appliedCoupon?.code,
      paidAt: booking.paidAt || booking.createdAt
    };

    if ((enrichedBooking.walletUsedInr || 0) > 0) {
      const nextWallet = debitCustomerWallet(
        enrichedBooking.walletUsedInr || 0,
        `Used for ${enrichedBooking.serviceTitle} (${enrichedBooking.worker.name})`,
        enrichedBooking.id
      );
      setCustomerWallet(nextWallet);
    }

    setBookingHistory(upsertBookingHistory(enrichedBooking));
    setActiveBooking(enrichedBooking);
    setIsLiveTrackerOpen(false);
    if (options?.openBillModal !== false) {
      setBillModalBooking(enrichedBooking);
    }

    const newBookedJob: Job = {
      id: enrichedBooking.id,
      title: `${enrichedBooking.serviceTitle} (${enrichedBooking.worker.name})`,
      description: `Direct instant booking with ${enrichedBooking.worker.name} · ETA ~${enrichedBooking.etaMinutes} mins · Start OTP ${enrichedBooking.otpStartCode}`,
      category: enrichedBooking.serviceCategory,
      price: enrichedBooking.finalPrice,
      location: enrichedBooking.customerLocation.formattedAddress || enrichedBooking.customerLocation.area || 'New Delhi',
      coordinates: { lat: enrichedBooking.customerLocation.lat, lng: enrichedBooking.customerLocation.lng },
      customerName: enrichedBooking.customerName,
      customerPhone: enrichedBooking.customerPhone,
      assignedWorkerId: enrichedBooking.worker.id,
      promateName: enrichedBooking.worker.name,
      status: 'assigned',
      isEmergency: false
    };
    setJobs(prev => [newBookedJob, ...prev.filter(j => j.id !== newBookedJob.id)]);
    offlineStore.cacheJobs([newBookedJob]).catch(() => {});

    if (!options?.skipServerPost) {
      fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: enrichedBooking.id,
          billInvoiceId: enrichedBooking.billInvoiceId,
          workerId: enrichedBooking.worker.id,
          workerName: enrichedBooking.worker.name,
          customerName: enrichedBooking.customerName,
          category: enrichedBooking.serviceCategory,
          serviceTitle: enrichedBooking.serviceTitle,
          originalPrice: enrichedBooking.originalPrice,
          bargainedPrice: enrichedBooking.bargainedPrice,
          couponCode: enrichedBooking.couponCode,
          couponDiscount: enrichedBooking.couponDiscount,
          walletUsedInr: enrichedBooking.walletUsedInr || 0,
          finalPrice: enrichedBooking.finalPrice,
          convenienceFeeInr: enrichedBooking.safetyFee,
          workerPayoutInr: enrichedBooking.bargainedPrice ?? enrichedBooking.originalPrice,
          paymentMethod: enrichedBooking.paymentMethod,
          upiTransactionId: enrichedBooking.upiTransactionId,
          status: 'confirmed',
          paymentStatus: enrichedBooking.paymentStatus,
          workerCurrentLocation: enrichedBooking.workerCurrentLocation
        })
      }).catch(() => {});
    }

    handleSendSystemNotification(
      enrichedBooking.worker.isVolunteer || enrichedBooking.originalPrice === 0
        ? 'Community Volunteer Confirmed'
        : 'Bill Issued & Worker Dispatched',
      `${enrichedBooking.worker.name} is arriving in ~${enrichedBooking.etaMinutes} mins. Bill ${enrichedBooking.billInvoiceId} · Start OTP: ${enrichedBooking.otpStartCode}`,
      enrichedBooking.otpStartCode,
      'job'
    );
  };

  const handleVoiceBookWorker = (params: {
    worker: Worker;
    serviceTitle: string;
    bargainedPrice?: number;
    couponCode?: string;
    couponDiscount?: number;
    overrideIds?: {
      bookingId: string;
      billInvoiceId: string;
      otpStartCode: string;
      originalPrice?: number;
      bargainedPrice?: number;
      couponCode?: string;
      couponDiscount?: number;
      convenienceFee: number;
      finalPrice: number;
      etaMinutes?: number;
    };
    openBillModal?: boolean;
    skipServerPost?: boolean;
  }): BookingRecord => {
    const isVolunteer = Boolean(params.worker.isVolunteer || params.worker.basePrice === 0);
    const originalPrice = isVolunteer ? 0 : params.overrideIds?.originalPrice ?? params.worker.basePrice ?? 600;
    const rawBargained = params.overrideIds?.bargainedPrice ?? params.bargainedPrice;
    const minFairBargain = isVolunteer ? 0 : Math.max(150, Math.round(originalPrice * 0.55));
    const bargainedPrice =
      !isVolunteer && typeof rawBargained === 'number' && Number.isFinite(rawBargained) && rawBargained > 0
        ? Math.max(minFairBargain, Math.min(originalPrice, Math.round(rawBargained)))
        : undefined;
    const effectiveRate = isVolunteer ? 0 : bargainedPrice ?? originalPrice;
    const convenienceFee = params.overrideIds?.convenienceFee ?? (isVolunteer ? 0 : 50);
    const subtotalBeforeCoupon = effectiveRate + convenienceFee;

    const rawCouponCode = (params.overrideIds?.couponCode ?? params.couponCode)?.trim().toUpperCase() || undefined;
    const explicitDiscount = Number(params.overrideIds?.couponDiscount ?? params.couponDiscount ?? 0);
    const couponEval = rawCouponCode ? validateCoupon(rawCouponCode, subtotalBeforeCoupon) : null;
    const couponDiscount =
      explicitDiscount > 0
        ? Math.min(subtotalBeforeCoupon, Math.round(explicitDiscount))
        : couponEval?.valid
        ? Math.min(subtotalBeforeCoupon, Math.round(couponEval.discountAmount))
        : 0;
    const appliedCoupon =
      couponEval?.coupon ||
      (rawCouponCode ? AVAILABLE_COUPONS.find((c) => c.code === rawCouponCode) : undefined);

    const finalPrice = Math.max(0, subtotalBeforeCoupon - couponDiscount);
    const bookingId = params.overrideIds?.bookingId || `BK-${Date.now().toString().slice(-6)}`;
    const billInvoiceId = params.overrideIds?.billInvoiceId || `INV-${bookingId}`;
    const otpStartCode = params.overrideIds?.otpStartCode || String(Math.floor(1000 + Math.random() * 9000));
    const etaMinutes = params.overrideIds?.etaMinutes ?? Math.max(5, Math.round((params.worker.distance || 1.6) * 5));

    const record: BookingRecord = {
      id: bookingId,
      billInvoiceId,
      worker: params.worker,
      customerName: userName || 'Saarthi Customer',
      customerPhone: userPhone || '+91 98201 11223',
      customerLocation,
      serviceCategory: params.worker.skills[0] || 'Home Service',
      serviceTitle: params.serviceTitle || `${params.worker.skills[0] || 'Home'} Service Visit`,
      originalPrice,
      bargainedPrice,
      appliedCoupon,
      couponCode: couponDiscount > 0 || couponEval?.valid ? (appliedCoupon?.code || rawCouponCode) : undefined,
      couponDiscount,
      walletUsedInr: 0,
      safetyFee: convenienceFee,
      tax: 0,
      finalPrice,
      status: 'heading_to_location',
      paymentMethod: 'cash',
      paymentStatus: isVolunteer ? 'paid' : 'pay_on_delivery',
      otpStartCode,
      workerCurrentLocation: generateVariedWorkerOrigin(customerLocation, `${bookingId}-${params.worker.id}-${Date.now()}`),
      etaMinutes,
      distanceKm: params.worker.distance || 1.8,
      createdAt: new Date().toISOString()
    };

    handleBookingConfirmed(record, {
      openBillModal: params.openBillModal ?? false,
      skipServerPost: params.skipServerPost
    });
    soundService.playVoiceBookingPing();
    return record;
  };

  const handleQuickBookWorker = (worker: Worker): BookingRecord => {
    const primaryTrade = worker.skills[0] || 'Home Service';
    return handleVoiceBookWorker({
      worker,
      serviceTitle: `${primaryTrade} Quick Voice Booking`,
      openBillModal: true
    });
  };

  // Updates customer location and stores exact coordinates
  const handleUpdateCustomerLocation = (loc: UserLocation) => {
    setCustomerLocation(loc);
    saveRealLocation(loc);
  };

  // Worker accepts / navigates to a customer job work site on Google Maps
  const handleWorkerNavigateToJob = (job: Job) => {
    const startOtp = String(Math.floor(1000 + Math.random() * 9000));
    const targetCoords = job.coordinates || {
      lat: customerLocation.lat + 0.006,
      lng: customerLocation.lng + 0.005
    };
    const jobBooking: BookingRecord = {
      id: `GIG-${job.id.toUpperCase()}`,
      worker: workers[0],
      customerName: job.customerName,
      customerPhone: job.customerPhone || '+91 98201 11223',
      customerLocation: {
        lat: targetCoords.lat,
        lng: targetCoords.lng,
        formattedAddress: job.location,
        area: job.location.split(',')[0] || customerLocation.area || 'Local Area',
        city: customerLocation.city || 'India',
        pincode: customerLocation.pincode || '',
        isAutoLocated: true
      },
      serviceCategory: job.category,
      serviceTitle: job.title,
      originalPrice: job.price,
      couponDiscount: 0,
      safetyFee: 50,
      tax: 0,
      finalPrice: job.price + 50,
      status: 'heading_to_location',
      paymentMethod: 'upi_gpay',
      paymentStatus: 'pending',
      otpStartCode: startOtp,
      workerCurrentLocation: generateVariedWorkerOrigin(targetCoords, `GIG-${job.id}-${Date.now()}`),
      etaMinutes: 8,
      distanceKm: 1.8,
      createdAt: 'Just now'
    };
    hapticService.bookingSuccess();
    setActiveBooking(jobBooking);
    setIsLiveTrackerOpen(true);
  };

  // Customer cancels active booking with 0 penalty
  const handleCancelActiveBooking = (reason?: string) => {
    if (!activeBooking) return;
    const workerName = activeBooking.worker.name;
    const cancelledId = activeBooking.id;
    setJobs(prev => prev.map(j => (
      j.id === cancelledId
        ? { ...j, status: 'cancelled', attentionReason: reason || 'Cancelled by customer (₹0 penalty)' }
        : j
    )));
    setPendingCancelConfirmId(null);
    setActiveBooking(null);
    setIsLiveTrackerOpen(false);
    handleSendSystemNotification(
      'Booking Cancelled',
      `Booking with ${workerName} has been cancelled (${reason || 'Zero cancellation fee applied'}).`
    );
  };

  // Worker accepts a gig/booking directly
  const handleAcceptJob = async (job: Job) => {
    const updatedJob: Job = { ...job, status: 'assigned', assignedWorkerId: workers[0]?.id, promateName: workers[0]?.name };
    setJobs(prev => {
      const exists = prev.some(j => j.id === job.id);
      return exists ? prev.map(j => (j.id === job.id ? updatedJob : j)) : [updatedJob, ...prev];
    });

    fetch('/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: job.id,
        workerId: workers[0]?.id || 'w1',
        workerName: workers[0]?.name || 'Rajesh Sharma',
        customerName: job.customerName,
        category: job.category,
        serviceTitle: job.title,
        finalPrice: job.price,
        convenienceFeeInr: 15,
        workerPayoutInr: job.price,
        status: 'confirmed',
        paymentStatus: 'pending'
      })
    }).catch(() => {});

    try {
      await offlineStore.cacheJobs([updatedJob]);
    } catch (e) {
      console.warn('Error caching accepted job in offlineStore:', e);
    }

    handleSendSystemNotification(
      `⚡ Gig Accepted: ${job.title}`,
      `You accepted this gig for ₹${job.price}. Customer: ${job.customerName}. Routing to work site...`,
      undefined,
      'job'
    );

    handleWorkerNavigateToJob(updatedJob);
  };

  // Worker accepts a booking directly from Google Map
  const handleAcceptBookingFromMap = (booking: CustomerMapBooking) => {
    const newJob: Job = {
      id: booking.id,
      title: booking.serviceTitle,
      description: booking.description,
      category: (booking.serviceCategory.toLowerCase() as any) || 'plumbing',
      status: 'assigned',
      isEmergency: true,
      location: booking.locationArea,
      coordinates: booking.location,
      price: booking.price,
      customerName: booking.customerName,
      customerPhone: booking.phone
    };

    setJobs(prev => {
      const exists = prev.some(j => j.id === newJob.id);
      return exists ? prev.map(j => j.id === newJob.id ? newJob : j) : [newJob, ...prev];
    });

    handleAcceptJob(newJob);
  };

  // Handle adding new review with last work place & work photo
  const handleUpdateWorkerReviews = (workerId: string, review: Review, lastPlace: string, lastPhoto: string) => {
    setWorkers(prev => prev.map(w => {
      if (w.id === workerId) {
        const updatedReviews = [review, ...(w.reviews || [])];
        return {
          ...w,
          reviews: updatedReviews,
          lastWorkPlace: lastPlace,
          lastWorkPhoto: lastPhoto,
          lastWorkTitle: review.workTitle || w.lastWorkTitle,
          lastWorkDate: 'Just now'
        };
      }
      return w;
    }));

    handleSendSystemNotification(
      'New Verified Review Published',
      `Review with work photo for ${lastPlace} added successfully.`
    );
  };

  // Trigger Google Auth Modal
  const handleOpenGoogleAuth = (worker?: Worker) => {
    setTargetGoogleWorker(worker || workers[0]);
    setIsGoogleModalOpen(true);
  };

  const handleGoogleVerified = (profile: GoogleProfile) => {
    setIsGoogleModalOpen(false);
    if (targetGoogleWorker) {
      setWorkers(prev => prev.map(w => {
        if (w.id === targetGoogleWorker.id) {
          return {
            ...w,
            googleVerified: true,
            googleEmail: profile.email
          };
        }
        return w;
      }));
    }

    handleSendSystemNotification(
      'Google Identity Verified',
      `Google Pro credential linked to ${profile.email}. Trust score 99.8%.`
    );
  };

  const filteredWorkers = workers.filter(worker => 
    worker.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    worker.skills.some(skill => skill.toLowerCase().includes(searchQuery.toLowerCase())) ||
    (worker.city && worker.city.toLowerCase().includes(searchQuery.toLowerCase())) ||
    (worker.lastWorkPlace && worker.lastWorkPlace.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const renderHome = () => {
    if (role === 'worker') {
      return (
        <div className="p-4 space-y-4 animate-in fade-in duration-500 pb-24">
          <div className="flex flex-col gap-3.5">
            {/* Header with Greeting & Online Toggle */}
            <div className="flex justify-between items-center bg-white p-3.5 rounded-2xl border border-gray-200 shadow-sm flex-wrap gap-2">
              <div>
                <h2 className="text-xl font-black text-gray-900">Namaste, {workers[0].name.split(' ')[0]}</h2>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <div className={`w-2.5 h-2.5 rounded-full ${isWorkerOnline ? 'bg-emerald-500 animate-pulse' : 'bg-gray-400'}`} />
                  <p className="text-gray-500 text-[10px] font-bold uppercase tracking-wider">
                    {isWorkerOnline ? `Online (${workers[0].workingHours || '08:00 AM - 08:00 PM'}) • Visible on Map` : 'Offline • Invisible to New Customers'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button 
                  onClick={() => setIsAvailabilityModalOpen(true)}
                  className="px-2.5 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all border flex items-center gap-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border-indigo-200 active:scale-95 shadow-xs cursor-pointer"
                  title="Configure Daily Shift Hours & Availability Calendar"
                >
                  <Clock size={12} className="text-indigo-600" />
                  <span>Work Hours</span>
                </button>
                <button 
                  onClick={() => {
                    const next = !isWorkerOnline;
                    setIsWorkerOnline(next);
                    setWorkers(prev => prev.map((w, idx) => idx === 0 ? { ...w, isOnline: next } : w));
                  }}
                  className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all border cursor-pointer ${
                    isWorkerOnline 
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100' 
                      : 'bg-gray-100 text-gray-600 border-gray-200 hover:bg-gray-200'
                  }`}
                  title="Toggle Live Availability on Map"
                >
                  {isWorkerOnline ? '🟢 Live on Map' : '⚪ Offline'}
                </button>
                <button onClick={() => setActiveView('live-voice')} className="px-2.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-[10px] font-black uppercase tracking-wider shadow-md active:scale-95 cursor-pointer flex items-center gap-1" title="Voice Command Dashboard">
                  <Mic size={12} />
                  <span>Voice Hub</span>
                </button>
                <button onClick={() => setActiveView('ai-chat')} className="w-9 h-9 bg-[#2D4356] rounded-xl flex items-center justify-center text-white shadow-md active:scale-95 cursor-pointer" title="AI Mitra">
                  <Sparkles size={16} />
                </button>
              </div>
            </div>

            {/* Availability Calendar & Shift Hours Card */}
            <div 
              onClick={() => setIsAvailabilityModalOpen(true)}
              className="bg-white p-3.5 rounded-2xl border border-gray-200 shadow-xs flex items-center justify-between cursor-pointer hover:border-indigo-400 transition-all active:scale-[0.99]"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold flex-shrink-0">
                  <Clock size={18} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-xs font-black text-gray-900 uppercase tracking-tight">Availability & Shift Calendar</h4>
                    <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${isWorkerOnline ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-100 text-gray-600'}`}>
                      {isWorkerOnline ? '🟢 Online (Visible on Map)' : '⚪ Offline'}
                    </span>
                  </div>
                  <p className="text-[10px] text-gray-500 mt-0.5">
                    {workers[0].workingHours || '08:00 AM - 08:00 PM'} · Tap to customize daily work hours & days off
                  </p>
                </div>
              </div>
              <ChevronRight size={16} className="text-gray-400 flex-shrink-0" />
            </div>

            {/* Quick Switch Persona Pill */}
            <div className="bg-white p-3 rounded-2xl border border-gray-200 flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-gray-800 block">Switch Role</span>
                <span className="text-[10px] text-gray-500">View app as a Customer booking services</span>
              </div>
              <button 
                onClick={() => setRole('customer')}
                className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-xl text-xs font-black uppercase tracking-wider border border-blue-200 active:scale-95 transition-all"
              >
                Customer Mode
              </button>
            </div>

            {/* 3-Column AI Health, Hygiene & Worker Empowerment Platform Launcher */}
            <div className="bg-gradient-to-r from-teal-900 via-[#0F172A] to-slate-900 rounded-2xl p-4 text-white shadow-md border-2 border-emerald-500/40 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400 bg-emerald-950/80 px-2 py-0.5 rounded-full border border-emerald-500/30">
                  3-COLUMN WORKSPACE
                </span>
                <span className="text-[9px] font-bold text-amber-300">Live Civic & Health</span>
              </div>
              <div>
                <h3 className="text-sm font-black text-white">
                  AI Health, Hygiene & Worker Empowerment Platform
                </h3>
                <p className="text-[11px] text-slate-300 mt-0.5">
                  Side-by-side: Marketplace Hub • Civic Hazard 7d Escalation • Worker Nutrition Screener
                </p>
              </div>
              <button
                onClick={() => setActiveView('empowerment-platform')}
                className="w-full py-2.5 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-slate-950 font-black text-xs uppercase tracking-wider rounded-xl shadow-md flex items-center justify-center gap-1.5 transition-all active:scale-95"
              >
                <Building2 size={14} />
                <span>Open 3-Column Execution Dashboard</span>
              </button>
            </div>

            {/* Worker Subscription & 0% Commission Hub (Primary Driver) */}
            <div className="bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 rounded-2xl p-4 text-white shadow-md space-y-3.5 border border-slate-800">
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="bg-emerald-500 text-slate-950 text-[10px] font-black uppercase px-2 py-0.5 rounded-full tracking-wider">
                      0% Commission Platform
                    </span>
                    <span className="text-emerald-300 text-xs font-semibold">
                      Keep 100% of Earnings
                    </span>
                  </div>
                  <h3 className="text-lg font-extrabold mt-1.5 tracking-tight">
                    Worker Subscription Pass
                  </h3>
                  <p className="text-xs text-slate-300">
                    Plan: <strong className="text-white">{workers[0].subscriptionPlan === 'daily' ? 'Daily Flex Pass (₹10/day)' : 'Pro Monthly Pass (₹99/month)'}</strong> · Active
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setIsMonthlyStatementOpen(true)}
                    className="px-2.5 py-1.5 bg-white/15 hover:bg-white/25 text-white rounded-xl text-xs font-bold shadow-xs active:scale-95 transition-all flex items-center gap-1"
                    title="Open Monthly Report Statement"
                  >
                    <FileText size={13} className="text-amber-300" />
                    <span>Statement</span>
                  </button>
                  <button
                    onClick={() => setIsWorkerSubModalOpen(true)}
                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-xs active:scale-95 transition-all flex items-center gap-1"
                  >
                    <span>Pass</span>
                    <ChevronRight size={13} />
                  </button>
                </div>
              </div>

              {/* Earnings & Savings Stats */}
              <div className="grid grid-cols-3 gap-2 pt-1">
                <div className="bg-white/10 p-2.5 rounded-xl border border-white/10 text-center">
                  <span className="text-[10px] text-slate-300 font-medium block">Earned</span>
                  <span className="text-sm font-extrabold text-white font-mono mt-0.5 block">
                    ₹{workers[0].lifetimeEarnings?.toLocaleString('en-IN') || '18,450'}
                  </span>
                </div>
                <div className="bg-white/10 p-2.5 rounded-xl border border-white/10 text-center">
                  <span className="text-[10px] text-slate-300 font-medium block">Platform Cut</span>
                  <span className="text-sm font-extrabold text-emerald-400 font-mono mt-0.5 block">
                    ₹0 (0%)
                  </span>
                </div>
                <div className="bg-white/10 p-2.5 rounded-xl border border-white/10 text-center">
                  <span className="text-[10px] text-slate-300 font-medium block">Saved</span>
                  <span className="text-sm font-extrabold text-amber-400 font-mono mt-0.5 block">
                    +₹{workers[0].commissionSaved?.toLocaleString('en-IN') || '3,690'}
                  </span>
                </div>
              </div>

              {/* Priority Visibility Listing status or upgrade */}
              <div className="bg-white/10 p-3 rounded-xl border border-white/10 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-amber-400 text-slate-950 flex items-center justify-center flex-shrink-0">
                    <Rocket size={16} />
                  </div>
                  <div className="min-w-0">
                    <span className="text-xs font-bold text-amber-300 block truncate">
                      {workers[0].isPriorityFeatured ? '⭐ Priority Featured (Active)' : 'Priority Visibility Listings'}
                    </span>
                    <p className="text-[11px] text-slate-300 truncate mt-0.5">
                      {workers[0].isPriorityFeatured ? 'Top placement in local searches & Google Map' : 'Pay ₹50 for 3 days to appear at top of searches'}
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => setIsWorkerSubModalOpen(true)}
                  className="px-3 py-1.5 bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-xl text-xs font-bold flex-shrink-0 active:scale-95 transition-all shadow-xs"
                >
                  {workers[0].isPriorityFeatured ? 'Extend' : 'Boost ₹50'}
                </button>
              </div>
            </div>

            {/* Quick Artisan Navigation Cards (Wallet, ID, KYC, Map, Repair Hub, Kala Bazaar, Schemes) */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <button
                onClick={() => setActiveView('worker-wallet')}
                className="p-3 bg-white hover:bg-emerald-50/50 rounded-2xl border border-gray-200 text-left transition-all active:scale-[0.98] shadow-sm flex items-center gap-3"
              >
                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold flex-shrink-0">
                  <Wallet size={18} />
                </div>
                <div className="min-w-0">
                  <h4 className="text-xs font-black text-gray-900 leading-tight">0% Cut Wallet</h4>
                  <span className="text-[10px] text-gray-500 block truncate">Payouts & History</span>
                </div>
              </button>

              <button
                onClick={() => setActiveView('repair-hub')}
                className="p-3 bg-white hover:bg-teal-50/50 rounded-2xl border border-gray-200 text-left transition-all active:scale-[0.98] shadow-sm flex items-center gap-3"
              >
                <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center font-bold flex-shrink-0">
                  <Hammer size={18} />
                </div>
                <div className="min-w-0">
                  <h4 className="text-xs font-black text-gray-900 leading-tight">Repair Hub</h4>
                  <span className="text-[10px] text-gray-500 block truncate">Fix Tools & Earn</span>
                </div>
              </button>

              <button
                onClick={() => {
                  setKalaInitialOrderId(undefined);
                  setKalaInitialTab('catalog');
                  setActiveView('kala-bazaar');
                }}
                className="p-3 bg-white hover:bg-amber-50/50 rounded-2xl border border-gray-200 text-left transition-all active:scale-[0.98] shadow-sm flex items-center gap-3"
              >
                <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center font-bold flex-shrink-0">
                  <Store size={18} />
                </div>
                <div className="min-w-0">
                  <h4 className="text-xs font-black text-gray-900 leading-tight">Kalaa Bazaar</h4>
                  <span className="text-[10px] text-gray-500 block truncate">Artisan Studio & Store</span>
                </div>
              </button>

              <button
                onClick={() => setActiveView('govt-schemes')}
                className="p-3 bg-white hover:bg-indigo-50/50 rounded-2xl border border-gray-200 text-left transition-all active:scale-[0.98] shadow-sm flex items-center gap-3"
              >
                <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center font-bold flex-shrink-0">
                  <Landmark size={18} />
                </div>
                <div className="min-w-0">
                  <h4 className="text-xs font-black text-gray-900 leading-tight">Govt Schemes</h4>
                  <span className="text-[10px] text-gray-500 block truncate">14+ Welfare Portals</span>
                </div>
              </button>

              <button
                onClick={() => setActiveView('id-card')}
                className="p-3 bg-white hover:bg-blue-50/50 rounded-2xl border border-gray-200 text-left transition-all active:scale-[0.98] shadow-sm flex items-center gap-3"
              >
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center font-bold flex-shrink-0">
                  <Award size={18} />
                </div>
                <div className="min-w-0">
                  <h4 className="text-xs font-black text-gray-900 leading-tight">Digital ID Card</h4>
                  <span className="text-[10px] text-gray-500 block truncate">Trade Passport & QR</span>
                </div>
              </button>

              <button
                onClick={() => setActiveView('google-map')}
                className="p-3 bg-white hover:bg-orange-50/50 rounded-2xl border border-gray-200 text-left transition-all active:scale-[0.98] shadow-sm flex items-center gap-3"
              >
                <div className="w-10 h-10 rounded-xl bg-orange-50 text-orange-700 flex items-center justify-center font-bold flex-shrink-0">
                  <Compass size={18} />
                </div>
                <div className="min-w-0">
                  <h4 className="text-xs font-black text-gray-900 leading-tight">Demand Radar</h4>
                  <span className="text-[10px] text-gray-500 block truncate">Map & KYC Setup</span>
                </div>
              </button>
            </div>

            {/* Platform Transparency Banner */}
            <div 
              onClick={() => setIsFeeTransparencyOpen(true)}
              className="bg-slate-900 text-white p-3 rounded-2xl border border-slate-800 flex items-center justify-between cursor-pointer hover:bg-slate-800 transition-all active:scale-[0.99]"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold">
                  <Sparkles size={16} />
                </div>
                <div>
                  <h5 className="text-xs font-black text-white">How We Make Money (0% Cut Model)</h5>
                  <p className="text-[10px] text-slate-300">₹99/mo or ₹10/day Pass · ₹50 Customer Fee · ₹150 Setup Fee</p>
                </div>
              </div>
              <ChevronRight size={16} className="text-slate-400" />
            </div>
          </div>

          <div className="space-y-5 pt-1">
            <div className="flex justify-between items-center">
              <h3 className="font-black text-gray-900 uppercase tracking-widest text-xs flex items-center gap-1.5">
                <span>Incoming Customer Gig Radar</span>
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              </h3>
              <span className="text-blue-600 text-[10px] font-black uppercase tracking-widest tabular-nums">
                {jobs.length} Active in {customerLocation.area || 'Mumbai'}
              </span>
            </div>

            {(() => {
              const sortedWorkerJobs = [...jobs].sort(
                (a, b) => Number(Boolean(b.isEmergency)) - Number(Boolean(a.isEmergency))
              );
              const emergencyWorkerJobs = sortedWorkerJobs.filter(j => j.isEmergency);
              const standardWorkerJobs = sortedWorkerJobs.filter(j => !j.isEmergency);
              const getRadarJobDistanceKm = (j: Job): number =>
                j.coordinates
                  ? calculateDistanceKm(customerLocation.lat, customerLocation.lng, j.coordinates.lat, j.coordinates.lng)
                  : 1.8;

              const renderWorkerRadarCard = (job: Job) => (
                <JobCard
                  key={job.id}
                  job={job}
                  distanceKm={getRadarJobDistanceKm(job)}
                  isWorker={true}
                  onSelect={() => setSelectedChat({ name: job.customerName, isCall: false })}
                  onCallJobParty={(j) => handleStartLiveCall(j.customerName || 'Customer', 'customer', j.customerPhone || '+91 98201 11223', 'audio')}
                  onNavigateWorkSite={handleWorkerNavigateToJob}
                  onOpenWalletQr={() => setActiveView('worker-wallet')}
                  onToggleStatus={handleToggleJobStatus}
                  onReportIssue={handleReportJobIssue}
                  onSiteVerified={handleSiteVerified}
                  onPaymentReceived={handleJobPaymentReceived}
                  onPaymentMarked={handleJobPaymentMarked}
                  onRemindCustomer={handleJobCustomerReminded}
                  onAcceptJob={handleAcceptJob}
                  workerName={userName || 'Saarthi Artisan'}
                />
              );

              return (
                <div className="space-y-5">
                  {emergencyWorkerJobs.length > 0 && (
                    <section
                      aria-label="Priority Emergency Dispatches"
                      className="relative overflow-hidden rounded-3xl border-2 border-rose-500/90 bg-gradient-to-br from-rose-50/90 via-white to-red-50/50 p-3.5 sm:p-4 shadow-md"
                    >
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 bg-rose-500/[0.035] motion-safe:animate-pulse"
                      />
                      <div className="relative z-10 space-y-3">
                        <div className="flex items-center justify-between gap-2 pb-2 border-b border-rose-200/80">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="w-7 h-7 rounded-xl bg-rose-600 text-white flex items-center justify-center flex-shrink-0 shadow-xs">
                              <AlertTriangle size={14} />
                            </span>
                            <div className="min-w-0">
                              <h4 className="text-xs font-black uppercase tracking-wider text-rose-950 truncate">
                                Priority Emergency Dispatches ({emergencyWorkerJobs.length})
                              </h4>
                              <p className="text-[11px] font-medium text-rose-700 truncate">
                                Immediate response needed · Pinned to top
                              </p>
                            </div>
                          </div>
                          <span className="text-[10px] font-black uppercase tracking-wider text-rose-700 whitespace-nowrap">
                            High Priority
                          </span>
                        </div>

                        <div className="space-y-3">
                          {emergencyWorkerJobs.map(renderWorkerRadarCard)}
                        </div>
                      </div>
                    </section>
                  )}

                  {standardWorkerJobs.length > 0 && (
                    <section aria-label="Standard Incoming Gigs" className="space-y-3">
                      <div className="flex items-center justify-between pt-1">
                        <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600">
                          Standard Incoming Gigs ({standardWorkerJobs.length})
                        </h4>
                        <span className="text-[11px] text-slate-500 font-medium">
                          Scheduled &amp; direct bookings
                        </span>
                      </div>
                      <div className="space-y-3.5">
                        {standardWorkerJobs.map(renderWorkerRadarCard)}
                      </div>
                    </section>
                  )}
                </div>
              );
            })()}
          </div>
        </div>
      );
    }

    // Customer Home View
    return (
      <div className="max-w-5xl mx-auto px-1 sm:px-3 py-1 space-y-4 animate-in fade-in duration-300 pb-28">
        {/* Top Location Bar with Real GPS Auto Locate */}
        <div className="bg-white rounded-2xl px-4 py-3 shadow-xs border border-slate-200/80 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-full bg-rose-50 text-rose-500 flex items-center justify-center flex-shrink-0">
              <MapPin size={16} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">Service Location</span>
                {customerLocation.isAutoLocated && (
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" title="GPS verified" />
                )}
              </div>
              <h4 className="text-xs sm:text-sm font-bold text-slate-900 truncate leading-tight mt-0.5">
                {customerLocation.formattedAddress}
              </h4>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-shrink-0 flex-wrap justify-end">
            <button
              type="button"
              onClick={handleTriggerGPS}
              disabled={isLocatingGPS}
              className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition-all active:scale-95 cursor-pointer"
              title="Auto Locate Current GPS"
            >
              {isLocatingGPS ? <Loader2 size={15} className="animate-spin text-blue-600" /> : <Navigation size={15} />}
            </button>
            <button
              type="button"
              onClick={() => setActiveView('ai-chat')}
              className="px-3 py-2 bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 rounded-full text-xs font-bold transition-all active:scale-95 flex items-center gap-1 shadow-xs cursor-pointer whitespace-nowrap"
              title="Open AI Mitra Assistant"
            >
              <Sparkles size={13} />
              <span data-i18n-dict="true">{t.aiMitra}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveView('profile')}
              className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-full text-xs font-bold transition-all active:scale-95 flex items-center gap-1 cursor-pointer whitespace-nowrap"
              title="Open Customer Account"
            >
              <User size={13} />
              <span data-i18n-dict="true" className="hidden sm:inline">{t.account}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveView('google-map')}
              className="px-3.5 py-2 bg-[#0F172A] text-white rounded-full text-xs font-bold transition-all hover:bg-black active:scale-95 flex items-center gap-1.5 shadow-xs cursor-pointer whitespace-nowrap"
            >
              <Compass size={13} />
              <span data-i18n-dict="true">{t.mapDay}</span>
            </button>
          </div>
        </div>

        {/* Active Booking Live Banner */}
        {activeBooking && (
          <div 
            onClick={() => setIsLiveTrackerOpen(true)}
            className="bg-slate-900 text-white p-4 rounded-2xl shadow-lg border border-slate-800 cursor-pointer hover:border-amber-400 transition-all active:scale-[0.99] space-y-2.5"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center font-bold">
                  <Bike size={16} className="animate-bounce" />
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 block">
                    Active Booking En Route
                  </span>
                  <h4 className="text-sm font-bold text-white">{activeBooking.worker.name} is on the way</h4>
                </div>
              </div>
              <div className="text-right">
                <span className="text-base font-extrabold text-amber-400 font-mono">~{activeBooking.etaMinutes}m</span>
                <span className="text-[10px] text-slate-400 block font-medium">{activeBooking.distanceKm} km away</span>
              </div>
            </div>

            <div className="bg-white/10 rounded-xl p-2.5 flex items-center justify-between gap-2 flex-wrap text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-slate-300">Start Job OTP:</span>
                <span className="font-mono font-bold text-amber-300 text-sm tracking-widest">
                  {activeBooking.otpStartCode}
                </span>
                <span className="text-slate-500">·</span>
                <span className="font-mono font-bold text-emerald-300">
                  Total ₹{activeBooking.finalPrice}
                </span>
                {activeBooking.bargainedPrice && activeBooking.bargainedPrice < activeBooking.originalPrice && (
                  <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-200 border border-emerald-400/30 text-[10px] font-bold">
                    Bargained ₹{activeBooking.originalPrice} → ₹{activeBooking.bargainedPrice}
                  </span>
                )}
                {activeBooking.couponDiscount > 0 && activeBooking.couponCode && (
                  <span className="px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-200 border border-amber-400/30 text-[10px] font-bold">
                    {activeBooking.couponCode} -₹{activeBooking.couponDiscount}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setBillModalBooking(activeBooking);
                  }}
                  className="px-2.5 py-1 bg-teal-500/20 hover:bg-teal-500 text-teal-200 hover:text-white rounded-lg text-[11px] font-bold border border-teal-400/40 transition-all cursor-pointer flex items-center gap-1"
                >
                  <FileText size={12} />
                  <span>Bill &amp; Refund</span>
                </button>
                {pendingCancelConfirmId === activeBooking.id ? (
                  <>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCancelActiveBooking('Cancelled by customer (₹0 fee)');
                      }}
                      className="px-2.5 py-1 bg-rose-600 hover:bg-rose-500 text-white rounded-lg text-[11px] font-black transition-all cursor-pointer"
                    >
                      Confirm Cancel
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setPendingCancelConfirmId(null);
                      }}
                      className="px-2 py-1 bg-white/15 hover:bg-white/25 text-white rounded-lg text-[11px] font-bold transition-all cursor-pointer"
                    >
                      Keep
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setPendingCancelConfirmId(activeBooking.id);
                    }}
                    className="px-2.5 py-1 bg-rose-500/20 hover:bg-rose-500 text-rose-300 hover:text-white rounded-lg text-[11px] font-bold border border-rose-400/40 transition-all cursor-pointer flex items-center gap-1"
                  >
                    <XCircle size={12} />
                    <span>Cancel</span>
                  </button>
                )}
                <span className="font-semibold text-amber-400 flex items-center gap-1 text-xs">
                  Live GPS <ArrowRight size={13} />
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Search Bar */}
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
          <input 
            type="text" 
            placeholder={t.searchPlaceholder} 
            className="w-full pl-11 pr-4 py-3.5 bg-white border border-slate-200/90 rounded-2xl shadow-xs outline-none text-slate-900 font-medium text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 transition-all"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs font-bold cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>

        {/* Primary 0% Commission Hero Banner */}
        <div className="bg-[#040B1A] border border-slate-800 rounded-3xl p-5 sm:p-7 text-white shadow-lg space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span data-i18n-dict="true" className="inline-flex items-center px-3 py-1 rounded-full bg-[#10B981] text-[#042F1E] text-[10px] font-black tracking-wider uppercase">
              {t.zeroCommissionTag}
            </span>
            <button
              type="button"
              onClick={() => setIsCouponCornerOpen(true)}
              className="text-amber-400 hover:text-amber-300 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Gift size={14} />
              <span data-i18n-dict="true">{t.offers}</span>
            </button>
          </div>

          <div className="space-y-1.5">
            <h2 data-i18n-dict="true" className="text-2xl sm:text-3xl font-black text-white tracking-tight leading-tight">
              {t.heroTitle}
            </h2>
            <p data-i18n-dict="true" className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
              {t.heroSubtitle}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setActiveView('google-map')}
              className="flex-1 py-3.5 px-5 bg-[#05C46B] hover:bg-[#04b05f] text-white rounded-2xl font-bold text-sm transition-colors flex items-center justify-center gap-2 shadow-md cursor-pointer"
            >
              <Compass size={17} />
              <span data-i18n-dict="true">{t.liveGoogleMap}</span>
            </button>
            <button
              type="button"
              onClick={() => setIsFeeTransparencyOpen(true)}
              className="px-5 py-3.5 bg-[#15223B] hover:bg-[#1E2E4E] text-white border border-slate-700/80 rounded-2xl font-bold text-sm transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Percent size={15} />
              <span data-i18n-dict="true">{t.pricing}</span>
            </button>
          </div>
        </div>

        {/* 3-Column AI Health, Hygiene & Citizen Care Workspace (Customer Section) */}
        <div className="bg-gradient-to-r from-teal-900 via-[#0F172A] to-slate-900 rounded-2xl p-4 sm:p-5 text-white shadow-md border-2 border-emerald-500/40 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400 bg-emerald-950/80 px-2.5 py-0.5 rounded-full border border-emerald-500/30">
              3-COLUMN WORKSPACE
            </span>
            <span className="text-[11px] font-bold text-amber-300">Health, Hygiene &amp; Civic Radar</span>
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-black text-white">
              AI Health, Hygiene &amp; Citizen Empowerment Workspace
            </h3>
            <p className="text-xs text-slate-300 mt-0.5">
              Side-by-side: Marketplace Hub • Civic Hazard 7-Day Escalation Map • Live Dump Truck GPS &amp; Nutrition Screener
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveView('empowerment-platform')}
            className="w-full py-2.5 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-slate-950 font-black text-xs uppercase tracking-wider rounded-xl shadow-md flex items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer"
          >
            <Building2 size={15} />
            <span>Open 3-Column Health &amp; Hygiene Workspace</span>
          </button>
        </div>

        {/* Quick Platform Hubs (Kala Bazaar, Repair Hub, Govt Schemes, My Account) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <button
            type="button"
            onClick={() => {
              setKalaInitialOrderId(undefined);
              setKalaInitialTab('catalog');
              setActiveView('kala-bazaar');
            }}
            className="bg-white hover:border-amber-300 border border-slate-200/90 rounded-2xl px-3.5 py-3 flex items-center gap-3 shadow-2xs text-left cursor-pointer transition-all"
          >
            <div className="w-9 h-9 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center flex-shrink-0">
              <Store size={16} />
            </div>
            <div className="min-w-0">
              <div data-i18n-dict="true" className="text-xs font-bold text-slate-900 truncate">{t.kalaaBazaar}</div>
              <div className="text-[11px] text-slate-500 truncate">54+ Crafts · Shop</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveView('repair-hub')}
            className="bg-white hover:border-emerald-300 border border-slate-200/90 rounded-2xl px-3.5 py-3 flex items-center gap-3 shadow-2xs text-left cursor-pointer transition-all"
          >
            <div className="w-9 h-9 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center flex-shrink-0">
              <Hammer size={16} />
            </div>
            <div className="min-w-0">
              <div data-i18n-dict="true" className="text-xs font-bold text-slate-900 truncate">{t.repairHub}</div>
              <div className="text-[11px] text-slate-500 truncate">Fix &amp; Reuse</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveView('govt-schemes')}
            className="bg-white hover:border-indigo-300 border border-slate-200/90 rounded-2xl px-3.5 py-3 flex items-center gap-3 shadow-2xs text-left cursor-pointer transition-all"
          >
            <div className="w-9 h-9 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center flex-shrink-0">
              <Landmark size={16} />
            </div>
            <div className="min-w-0">
              <div data-i18n-dict="true" className="text-xs font-bold text-slate-900 truncate">{t.govtSchemes}</div>
              <div className="text-[11px] text-slate-500 truncate">14+ Welfare Portals</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveView('profile')}
            className="bg-white hover:border-blue-300 border border-slate-200/90 rounded-2xl px-3.5 py-3 flex items-center gap-3 shadow-2xs text-left cursor-pointer transition-all"
          >
            <div className="w-9 h-9 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center flex-shrink-0">
              <User size={16} />
            </div>
            <div className="min-w-0">
              <div data-i18n-dict="true" className="text-xs font-bold text-slate-900 truncate">{t.account}</div>
              <div className="text-[11px] text-slate-500 truncate">Profile &amp; Settings</div>
            </div>
          </button>
        </div>

        {/* Trade Categories Grid */}
        <div className="space-y-2.5">
          <div className="flex justify-between items-center px-0.5">
            <span data-i18n-dict="true" className="text-xs sm:text-sm font-bold text-slate-800">{t.all} Categories</span>
            <button
              type="button"
              onClick={() => setShowAllCategories((prev) => !prev)}
              className="text-xs text-slate-600 hover:text-blue-600 font-semibold cursor-pointer"
            >
              {showAllCategories ? `Show Top 8 (${CATEGORIES.length} Trades)` : `${CATEGORIES.length} Trades · View All`}
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {(showAllCategories ? CATEGORIES : CATEGORIES.slice(0, 8)).map((cat) => {
              const translatedLabel = cat.id === 'plumbing' ? t.plumbing :
                                      cat.id === 'electrical' ? t.electrical :
                                      cat.id === 'ac_repair' ? t.acRepair :
                                      cat.id === 'carpentry' ? t.carpentry :
                                      (cat.id === 'cleaning' || cat.id === 'sanitation') ? t.sanitation :
                                      cat.id === 'painting' ? t.painting :
                                      cat.id === 'masonry' ? t.masonry : cat.label;
              const isSelected = searchQuery.toLowerCase() === cat.label.toLowerCase() || searchQuery.toLowerCase() === translatedLabel.toLowerCase();
              return (
                <button 
                  type="button"
                  key={cat.id} 
                  onClick={() => {
                    if (isSelected) {
                      setSearchQuery('');
                    } else {
                      setSearchQuery(cat.label);
                    }
                  }}
                  className={`flex flex-col items-center gap-2.5 py-4 px-3 rounded-2xl border transition-all active:scale-98 cursor-pointer shadow-2xs ${
                    isSelected 
                      ? 'bg-blue-50/80 border-blue-500 shadow-xs' 
                      : 'bg-white border-slate-200/80 hover:border-slate-300'
                  }`}
                >
                  <div className={`w-12 h-12 ${cat.color} rounded-full flex items-center justify-center`}>
                    {cat.icon}
                  </div>
                  <span data-i18n-dict="true" className="text-xs font-semibold text-slate-800 text-center leading-tight truncate w-full">
                    {translatedLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Verified Craftsmen List */}
        <div className="space-y-3 pt-1">
          <div className="flex justify-between items-center px-0.5">
            <div>
              <h3 data-i18n-dict="true" className="text-xs sm:text-sm font-bold text-slate-900 tracking-tight">
                {t.nearbyArtisans}
              </h3>
              <p className="text-[11px] text-slate-500 font-medium">GPS Sorted · Direct Booking</p>
            </div>
            <span className="text-slate-500 text-xs font-medium font-mono">{filteredWorkers.length} available</span>
          </div>

          <div className="space-y-3">
            {filteredWorkers.map(worker => (
              <WorkerCard 
                key={worker.id} 
                worker={worker} 
                onCall={(name) => setSelectedChat({ name, isCall: true })}
                onChat={(name) => setSelectedChat({ name, isCall: false })}
                onBook={(w, opts) => {
                  setBookingTargetWorker(w);
                  setBookingOpenBargain(Boolean(opts?.openBargain));
                }}
                onQuickBook={handleQuickBookWorker}
                onTriggerGoogleAuth={(w) => handleOpenGoogleAuth(w)}
                onUpdateWorkerReviews={handleUpdateWorkerReviews}
              />
            ))}
          </div>
        </div>

        {/* Prominent AI Mitra Floating Action Button (Customer Home Quick Chatbot Launch) */}
        <button
          type="button"
          onClick={() => setActiveView('ai-chat')}
          className="fixed bottom-48 lg:bottom-34 right-5 bg-gradient-to-r from-[#0F172A] via-slate-900 to-[#116D6E] hover:from-slate-800 hover:to-teal-800 text-white px-4 py-3 rounded-full shadow-2xl border-2 border-amber-400 flex items-center gap-2 font-black text-xs uppercase tracking-wider active:scale-95 transition-all z-30 cursor-pointer"
          title="Ask AI Mitra — 24x7 Multilingual Chatbot"
          aria-label="Open AI Mitra Chatbot"
        >
          <span className="w-6 h-6 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
            <Sparkles size={13} />
          </span>
          <span data-i18n-dict="true">{t.aiMitra}</span>
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping shrink-0" />
        </button>

        {/* Post Request Floating CTA */}
        <button 
          type="button"
          onClick={() => setShowPostModal(true)}
          className="fixed bottom-34 lg:bottom-20 right-5 bg-[#2563EB] hover:bg-blue-700 text-white px-5 py-3 rounded-full shadow-xl flex items-center gap-2 font-black text-xs uppercase tracking-wider active:scale-95 transition-all z-20 cursor-pointer"
        >
          <Plus size={16} /> <span data-i18n-dict="true">{t.postCustomGig}</span>
        </button>
      </div>
    );
  };

  const renderSOS = () => {
    const emergencyTrades = [
      { id: 'plumbing', icon: '🚰', label: 'Plumber', description: 'Pipe Burst, Tap Leak, Flooding, Drain Choke', badge: 'WATER HAZARD' },
      { id: 'electrical', icon: '⚡', label: 'Electrician', description: 'MCB Sparking, Circuit Failure, Blackout', badge: 'FIRE / SHOCK' },
      { id: 'ac_repair', icon: '❄️', label: 'AC & Cooling', description: 'Gas Leakage, Compressor Burn, Overheating', badge: 'APPLIANCE' },
      { id: 'carpentry', icon: '🪚', label: 'Carpenter / Lock', description: 'Door Jammed, Broken Latch, Window Lockout', badge: 'SECURITY' },
      { id: 'sanitation', icon: '🧹', label: 'Sanitation', description: 'Sewage Backflow, Toxic Drain Overflow', badge: 'BIOHAZARD' },
      { id: 'any', icon: '🚨', label: 'Nearest Pro', description: 'Any nearest verified artisan within 1.5km', badge: 'FAST DISPATCH' },
    ];

    // Filter workers based on SOS search query or selected emergency trade
    const emergencyRecommendations = workers.filter(w => {
      const q = sosSearchQuery.trim().toLowerCase();
      if (q) {
        return (
          w.name.toLowerCase().includes(q) ||
          w.city.toLowerCase().includes(q) ||
          w.skills.some(s => s.toLowerCase().includes(q))
        );
      }
      // If no query, prioritize workers matching the selected trade category
      if (sosSelectedCategory === 'any') return true;
      return (
        w.skills.some(s => s.toLowerCase().includes(sosSelectedCategory.toLowerCase())) ||
        (sosSelectedCategory === 'plumbing' && w.skills.some(s => s.toLowerCase().includes('plumb'))) ||
        (sosSelectedCategory === 'electrical' && w.skills.some(s => s.toLowerCase().includes('electr'))) ||
        (sosSelectedCategory === 'ac_repair' && w.skills.some(s => s.toLowerCase().includes('ac') || s.toLowerCase().includes('cool'))) ||
        (sosSelectedCategory === 'carpentry' && w.skills.some(s => s.toLowerCase().includes('carpen') || s.toLowerCase().includes('wood'))) ||
        (sosSelectedCategory === 'sanitation' && w.skills.some(s => s.toLowerCase().includes('clean') || s.toLowerCase().includes('drain') || s.toLowerCase().includes('sanit')))
      );
    }).slice(0, 4);

    const liveSosLink = `${window.location.origin}/#sos-live?token=SEC-30M-${customerLocation.lat.toString().replace('.', '')}&lat=${customerLocation.lat}&lng=${customerLocation.lng}&exp=30m`;

    const sosWhatsAppText = `🚨 EMERGENCY ALERT: I require immediate emergency assistance at ${customerLocation.area}, ${customerLocation.city} (${customerLocation.lat}, ${customerLocation.lng}). Track my live emergency location here (Valid 30 mins): ${liveSosLink}`;
    const sosWhatsAppHref = `https://api.whatsapp.com/send?text=${encodeURIComponent(sosWhatsAppText)}`;

    const handleCopyLiveLocation = async () => {
      await copyToClipboardReliable(liveSosLink);
      setCopiedLiveLinkToast(true);
      setTimeout(() => setCopiedLiveLinkToast(false), 2500);
    };

    const handleTriggerQuickCall = () => {
      soundService.playSosConfirmedHaptic();
      setIsMunicipalQuickCallOpen(true);
      setQuickCallCountdown(3);
      setIsQuickCallConnected(false);
      
      setTimeout(() => setQuickCallCountdown(2), 700);
      setTimeout(() => setQuickCallCountdown(1), 1400);
      setTimeout(() => {
        setIsQuickCallConnected(true);
        handleSendSystemNotification(
          'SOS Emergency Drill & 112 Dialer Ready',
          'Use the direct tel:112 button to place a real emergency voice call from your phone dialer.'
        );
      }, 2100);
    };

    const handleDispatchSpecificArtisan = (worker: Worker) => {
      setSosState('broadcasting');
      setTimeout(() => {
        setSosResponder(worker);
        setSosState('assigned');
        handleSendSystemNotification(
          `🚨 Emergency Responder Dispatched: ${worker.name}`,
          `Verified ${worker.skills[0]} artisan heading to ${customerLocation.area}. ETA: ~5 mins with emergency toolkit.`,
          undefined,
          'job'
        );
      }, 900);
    };

    return (
      <div className={`p-4 sm:p-6 h-full flex flex-col overflow-y-auto relative pb-28 transition-all duration-500 ${
        sosState === 'broadcasting'
          ? 'bg-gradient-to-b from-red-700 via-rose-700 to-red-900 text-white animate-pulse shadow-[inset_0_0_120px_rgba(255,0,0,0.7)] ring-8 ring-red-500/40'
          : 'bg-gradient-to-b from-red-50 via-rose-50/60 to-white'
      }`}>
        {/* Full-screen Emergency Warning Pulse Backdrop when Broadcasting */}
        {sosState === 'broadcasting' && (
          <div className="absolute inset-0 pointer-events-none z-0 overflow-hidden">
            <div className="absolute -top-24 -left-24 w-96 h-96 bg-red-500/30 rounded-full blur-3xl animate-ping" />
            <div className="absolute -bottom-24 -right-24 w-96 h-96 bg-rose-500/30 rounded-full blur-3xl animate-ping" />
            <div className="absolute inset-0 bg-red-600/10 animate-pulse" />
          </div>
        )}

        <div className="max-w-md mx-auto w-full flex-1 flex flex-col items-center justify-center text-center space-y-6 relative z-10">
          {sosState === 'idle' ? (
            <>
              {/* Emergency Banner */}
              <div className="relative">
                <div className="w-24 h-24 bg-gradient-to-tr from-red-600 to-rose-500 rounded-full flex items-center justify-center text-white shadow-2xl animate-pulse">
                  <PhoneCall size={44} />
                </div>
                <div className="absolute -top-1 -right-1 bg-amber-400 text-slate-950 text-[10px] font-black px-2 py-0.5 rounded-full uppercase shadow">
                  10-15m Rapid
                </div>
              </div>

              <div className="space-y-1">
                <h2 className="text-2xl font-black text-slate-900 uppercase tracking-tight">Emergency SOS Dispatch</h2>
                <p className="text-xs text-slate-600 font-semibold px-4">
                  Which type of skilled artisan do you need for this emergency at <strong>{customerLocation.area}</strong>?
                </p>
              </div>

              {/* DIRECT DIAL TO POLICE (NATIVE TEL: 112 / 100 CALL) */}
              <div className="w-full bg-gradient-to-r from-red-600 via-rose-600 to-red-700 text-white rounded-2xl p-3.5 flex items-center justify-between gap-3 shadow-lg border-2 border-white/40 ring-2 ring-red-400/40">
                <div className="flex items-center gap-2.5 text-left min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center flex-shrink-0 animate-bounce">
                    <PhoneCall size={18} className="text-amber-300" />
                  </div>
                  <div className="truncate">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-black uppercase text-amber-300 tracking-wider">
                        Direct Police Emergency
                      </span>
                      <span className="text-[9px] font-bold bg-white/20 px-1.5 py-0.2 rounded">
                        National 112
                      </span>
                    </div>
                    <span className="text-xs font-black text-white truncate block">
                      Direct Dial to Police & Emergency Services
                    </span>
                    <span className="text-[10px] text-rose-100 font-medium block">
                      Launches native cellular dialer (tel:112)
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 flex-shrink-0">
                  <a
                    href="tel:112"
                    className="px-3.5 py-2 bg-white text-red-700 hover:bg-rose-50 rounded-xl text-xs font-black uppercase tracking-wider shadow flex items-center gap-1.5 active:scale-95 transition-all cursor-pointer no-underline"
                    title="Launch Native Call to Police (112)"
                  >
                    <Phone size={13} className="fill-current text-red-600" />
                    <span>Call 112</span>
                  </a>
                  <a
                    href="tel:100"
                    className="px-2.5 py-2 bg-red-800/80 hover:bg-red-900 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow flex items-center gap-1 active:scale-95 transition-all cursor-pointer no-underline"
                    title="Launch Native Call to Police (100)"
                  >
                    <span>100</span>
                  </a>
                </div>
              </div>

              {/* Share Live Location Temporary Link Button */}
              <div className="w-full bg-rose-100/80 border border-rose-300 rounded-2xl p-3 flex items-center justify-between gap-2 shadow-xs">
                <div className="flex items-center gap-2 text-left min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-red-600 text-white flex items-center justify-center flex-shrink-0">
                    <Navigation size={16} />
                  </div>
                  <div className="truncate">
                    <span className="text-[10px] font-black uppercase text-red-900 block">
                      Real-Time GPS Emergency Sharing
                    </span>
                    <span className="text-xs font-bold text-slate-800 truncate block">
                      30-Min Temporary Tracking Link Ready
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsShareLocationModalOpen(true)}
                  className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1 flex-shrink-0 shadow cursor-pointer active:scale-95 transition-all"
                >
                  <Share2 size={13} />
                  <span>Share GPS</span>
                </button>
              </div>

              {/* Step 1: Search Emergency Artisan or Trade */}
              <div className="w-full text-left space-y-2">
                <label className="text-[11px] font-black text-slate-800 uppercase tracking-wider px-1 block">
                  1. Search Emergency Artisan or Problem:
                </label>
                <div className="relative">
                  <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={sosSearchQuery}
                    onChange={(e) => setSosSearchQuery(e.target.value)}
                    placeholder="Search by name, problem (e.g. Arjun, pipe burst, MCB, drain choke, gas)..."
                    className="w-full pl-10 pr-4 py-3 bg-white border border-slate-200 rounded-2xl text-xs font-semibold text-slate-900 outline-none focus:border-red-500 shadow-xs"
                  />
                  {sosSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setSosSearchQuery('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 hover:text-slate-600"
                    >
                      ✕
                    </button>
                  )}
                </div>
              </div>

              {/* Recommended Emergency Artisans (Direct 1-Tap Dispatch) */}
              <div className="w-full text-left space-y-2">
                <div className="flex items-center justify-between text-xs px-1">
                  <span className="font-black text-slate-800 uppercase tracking-wider text-[11px] flex items-center gap-1">
                    <Zap size={13} className="text-amber-500" />
                    <span>Recommended Emergency Artisans ({emergencyRecommendations.length}):</span>
                  </span>
                  <span className="text-[10px] text-emerald-700 font-bold">5-10m ETA</span>
                </div>

                <div className="space-y-2">
                  {emergencyRecommendations.map((artisan) => (
                    <div 
                      key={artisan.id} 
                      className="p-3 bg-white border border-slate-200/90 hover:border-red-400 rounded-2xl shadow-xs flex items-center justify-between gap-3 transition-all"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img 
                          src={artisan.photoUrl} 
                          alt={artisan.name}
                          className="w-11 h-11 rounded-xl object-cover border border-slate-200 flex-shrink-0"
                        />
                        <div className="truncate">
                          <div className="flex items-center gap-1.5">
                            <h4 className="font-black text-xs text-slate-900 truncate">{artisan.name}</h4>
                            <span className="text-[9px] font-bold text-emerald-700 bg-emerald-50 px-1 rounded flex-shrink-0">
                              ★{artisan.rating}
                            </span>
                          </div>
                          <p className="text-[10px] text-slate-500 truncate">
                            {artisan.skills.join(', ')} • {artisan.city}
                          </p>
                          <span className="text-[9px] font-mono text-slate-400 block">
                            Vehicle: {artisan.vehicleNumber || 'MH 02 DX 7719'}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleDispatchSpecificArtisan(artisan)}
                        className="px-3 py-2 bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white rounded-xl text-[10px] font-black uppercase tracking-wider shadow-sm flex items-center gap-1 active:scale-95 transition-all cursor-pointer flex-shrink-0"
                        title={`Immediately dispatch ${artisan.name}`}
                      >
                        <Zap size={12} />
                        <span>1-Tap Dispatch</span>
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Step 2: Select Worker Trade */}
              <div className="w-full text-left space-y-2">
                <div className="flex items-center justify-between text-xs px-1">
                  <span className="font-black text-slate-800 uppercase tracking-wider text-[11px]">
                    2. Or Filter by Emergency Trade Category:
                  </span>
                  <span className="text-[10px] text-red-600 font-bold">Quick Select</span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {emergencyTrades.map((trade) => {
                    const isSelected = sosSelectedCategory === trade.id;
                    return (
                      <button
                        key={trade.id}
                        type="button"
                        onClick={() => setSosSelectedCategory(trade.id)}
                        className={`p-3 rounded-2xl border text-left transition-all cursor-pointer relative overflow-hidden ${
                          isSelected
                            ? 'bg-white border-red-500 shadow-md ring-2 ring-red-400/50'
                            : 'bg-white/90 border-slate-200/90 hover:border-red-300'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-2xl">{trade.icon}</span>
                          <span className={`text-[8px] font-black uppercase px-1.5 py-0.2 rounded ${
                            isSelected ? 'bg-red-600 text-white' : 'bg-slate-100 text-slate-600'
                          }`}>
                            {trade.badge}
                          </span>
                        </div>
                        <h4 className="font-black text-xs text-slate-900 mt-1">{trade.label}</h4>
                        <p className="text-[10px] text-slate-500 mt-0.5 leading-tight line-clamp-1">
                          {trade.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Step 3: Custom Emergency Note */}
              <div className="w-full text-left space-y-1.5">
                <label className="text-[11px] font-black text-slate-800 uppercase tracking-wider px-1 block">
                  3. Describe Emergency Hazard (Optional):
                </label>
                <input
                  type="text"
                  value={sosCustomNote}
                  onChange={(e) => setSosCustomNote(e.target.value)}
                  placeholder="e.g. Main pipeline valve burst, hall flooding rapidly..."
                  className="w-full p-3 bg-white border border-slate-200 rounded-2xl text-xs font-semibold text-slate-900 outline-none focus:border-red-500 shadow-xs"
                />
              </div>

              {/* Hold-to-Broadcast SOS Trigger Button with Tactile Vibration */}
              <div className="w-full space-y-1.5">
                <button
                  type="button"
                  onPointerDown={startSosHold}
                  onPointerUp={() => cancelSosHold(true)}
                  onPointerLeave={() => cancelSosHold(false)}
                  onPointerCancel={() => cancelSosHold(false)}
                  onContextMenu={(e) => e.preventDefault()}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      triggerSOS(sosSelectedCategory);
                    }
                  }}
                  className={`relative overflow-hidden select-none touch-none w-full py-4 bg-gradient-to-r from-red-600 via-rose-600 to-red-700 hover:from-red-500 hover:to-rose-600 text-white rounded-2xl font-black text-sm uppercase tracking-widest shadow-xl shadow-red-500/30 transition-all cursor-pointer flex items-center justify-center gap-2 ${
                    isHoldingSos ? 'scale-[0.98] ring-4 ring-red-400/70' : ''
                  }`}
                  aria-label={`Hold to broadcast SOS to ${sosSelectedCategory} pros`}
                >
                  {sosHoldProgress > 0 && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-y-0 left-0 bg-white/25 transition-all duration-75"
                      style={{ width: `${sosHoldProgress}%` }}
                    />
                  )}
                  <span className="relative z-10 flex items-center justify-center gap-2">
                    <PhoneCall size={18} className={isHoldingSos ? 'animate-bounce' : ''} />
                    <span>
                      {isHoldingSos
                        ? `Confirming SOS (${sosHoldProgress}%)...`
                        : `Hold to Broadcast SOS (${sosSelectedCategory.toUpperCase()})`}
                    </span>
                  </span>
                </button>

                <div className="text-[10px] text-center font-bold text-slate-600">
                  {sosHoldHint ? (
                    <span className="text-red-600">
                      Keep holding for ~0.7s with vibration feedback to dispatch SOS alert
                    </span>
                  ) : (
                    <span>Press &amp; hold ~0.7s (vibrates while confirming emergency dispatch)</span>
                  )}
                </div>
              </div>

              <div className="text-[10px] text-slate-500 flex items-center justify-center gap-1">
                <ShieldCheck size={12} className="text-emerald-600" />
                <span>Verified Aadhaar background checked • 0% Commission dispatch</span>
              </div>
            </>
          ) : sosState === 'broadcasting' ? (
            <div className="space-y-6 py-8 relative z-10">
              <div className="relative mx-auto w-48 h-48 flex items-center justify-center">
                <div className="absolute inset-0 border-8 border-white/50 rounded-full animate-ping" />
                <div className="absolute -inset-4 border-4 border-red-300/40 rounded-full animate-pulse" />
                <div className="w-36 h-36 bg-white/20 backdrop-blur-md rounded-full flex items-center justify-center shadow-2xl border-4 border-white/60">
                  <ShieldAlert size={68} className="text-white animate-bounce drop-shadow-xl" />
                </div>
              </div>
              <div className="space-y-2">
                <div className="inline-block px-3 py-1 bg-white/20 backdrop-blur-sm rounded-full text-xs font-black uppercase tracking-widest text-amber-300 border border-white/30 animate-pulse">
                  ⚠️ URGENT EMERGENCY BROADCASTING ACTIVE
                </div>
                <h3 className="text-2xl font-black text-white uppercase tracking-tight drop-shadow-md">
                  Broadcasting SOS Radar...
                </h3>
                <p className="text-amber-200 font-black text-xs uppercase tracking-widest animate-pulse">
                  Scanning 1.5km GPS Radius for on-duty {sosSelectedCategory.toUpperCase()} Pros
                </p>
                <p className="text-xs text-white/90 max-w-xs mx-auto font-medium">
                  Alerting verified local technicians with rapid response tools near {customerLocation.area}.
                </p>
              </div>

              {/* Direct Native Police Dial Option during Active Emergency Broadcast */}
              <div className="pt-2">
                <a
                  href="tel:112"
                  className="inline-flex items-center gap-2 px-6 py-3 bg-white text-red-700 hover:bg-rose-50 rounded-2xl text-xs font-black uppercase tracking-wider shadow-2xl transition-all cursor-pointer no-underline active:scale-95 border-2 border-white/50"
                  title="Direct Call 112"
                >
                  <PhoneCall size={16} className="text-red-600 animate-bounce" />
                  <span>Immediate Police Threat? Native Dial 112</span>
                </a>
              </div>
            </div>
          ) : (
            <div className="w-full space-y-4 animate-in fade-in zoom-in duration-300">
              <div className="bg-white p-6 rounded-3xl border-2 border-emerald-500/40 shadow-2xl text-left space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-14 h-14 rounded-2xl overflow-hidden border-2 border-emerald-500 flex-shrink-0 shadow-md">
                    <img
                      src={sosResponder?.photoUrl || 'https://images.unsplash.com/photo-1540569014015-19a7be504e3a?w=400'}
                      alt={sosResponder?.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div>
                    <span className="bg-emerald-100 text-emerald-800 text-[9px] font-black uppercase px-2 py-0.5 rounded-full">
                      ✓ Emergency Responder Matched
                    </span>
                    <h3 className="text-base font-black text-slate-900 mt-1">{sosResponder?.name}</h3>
                    <p className="text-xs text-slate-500 font-semibold">{sosResponder?.skills.join(', ')} • ★{sosResponder?.rating}</p>
                  </div>
                </div>

                <div className="p-3 bg-emerald-50/80 rounded-2xl border border-emerald-200 text-xs text-emerald-950 space-y-1">
                  <div className="flex items-center justify-between font-bold">
                    <span>Estimated Arrival:</span>
                    <span className="font-mono text-emerald-700">~5 Minutes</span>
                  </div>
                  <div className="flex items-center justify-between font-bold">
                    <span>Equipped with:</span>
                    <span>Emergency Seal Kit & Heavy Duty Spares</span>
                  </div>
                  <div className="flex items-center justify-between font-bold">
                    <span>Contact Phone:</span>
                    <span className="font-mono">{sosResponder?.phone || '+91 98201 11223'}</span>
                  </div>
                </div>

                <div className="flex gap-2">
                  <button 
                    type="button"
                    onClick={() => {
                      if (sosResponder) setBookingTargetWorker(sosResponder);
                      setSosState('idle');
                      setActiveView('google-map');
                    }}
                    className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white rounded-xl font-black text-xs uppercase tracking-wider shadow-md transition-all cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <Navigation size={14} />
                    <span>Track on Google Map</span>
                  </button>

                  <button 
                    type="button"
                    onClick={() => handleStartLiveCall(sosResponder?.name || 'Artisan', 'promate', sosResponder?.phone, 'audio')}
                    className="px-4 py-3 bg-[#0B2447] hover:bg-slate-800 text-white rounded-xl font-black text-xs uppercase tracking-wider shadow-md transition-all cursor-pointer flex items-center gap-1"
                  >
                    <Phone size={14} />
                    <span>Call</span>
                  </button>
                </div>

                <button 
                  type="button"
                  onClick={() => setSosState('idle')} 
                  className="w-full py-2 text-center text-xs font-bold text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  Dismiss Emergency Alert
                </button>
              </div>
            </div>
          )}
        </div>

        {/* =========================================================
            FLOATING QUICK CALL BUTTON (MUNICIPAL EMERGENCY 112)
           ========================================================= */}
        <div className="fixed bottom-6 right-6 z-40">
          <button
            type="button"
            onClick={handleTriggerQuickCall}
            className="group px-4 py-3 bg-gradient-to-r from-red-600 via-rose-600 to-red-700 hover:from-red-500 hover:to-rose-600 text-white rounded-2xl font-black text-xs uppercase tracking-wider shadow-2xl shadow-red-600/50 flex items-center gap-2.5 active:scale-95 transition-all cursor-pointer border-2 border-white/40 ring-4 ring-red-400/40 animate-pulse"
            title="Open 112 Emergency Dialer & SOS Drill"
          >
            <div className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center text-white font-black flex-shrink-0 animate-bounce">
              <PhoneCall size={18} />
            </div>
            <div className="text-left">
              <span className="text-[9px] font-black uppercase text-amber-300 block tracking-widest">
                Emergency Dialer
              </span>
              <span className="font-extrabold text-sm block leading-none">
                Quick Call 112
              </span>
            </div>
          </button>
        </div>

        {/* =========================================================
            MODAL 1: EMERGENCY 112 DIALER & SOS SIMULATOR MODAL
           ========================================================= */}
        {isMunicipalQuickCallOpen && (
          <div className="fixed inset-0 z-[260] bg-black/85 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200">
            <div 
              className="bg-slate-900 border-2 border-red-500 text-white rounded-3xl max-w-sm w-full p-6 space-y-5 text-center shadow-2xl relative overflow-hidden animate-in zoom-in-95 duration-200"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-red-600 via-amber-400 to-red-600 animate-pulse" />
              
              <div className="relative mx-auto w-20 h-20 flex items-center justify-center">
                <div className="absolute inset-0 rounded-full border-4 border-red-500/30 animate-ping" />
                <div className="w-16 h-16 bg-red-600 rounded-full flex items-center justify-center text-white shadow-xl shadow-red-600/50">
                  <PhoneCall size={28} />
                </div>
              </div>

              <div>
                <span className="bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[10px] font-mono font-black uppercase px-2.5 py-1 rounded-full">
                  Simulated SOS Desk · Real Dialer Ready
                </span>
                <h3 className="text-lg font-black text-white mt-2">
                  {isQuickCallConnected ? '112 Emergency Dialer Ready' : 'Preparing SOS Checklist...'}
                </h3>
                <p className="text-xs text-slate-300 mt-1">
                  Share your live GPS coordinates when speaking to local authorities.
                </p>
              </div>

              {!isQuickCallConnected ? (
                <div className="p-3 bg-red-950/60 rounded-2xl border border-red-800/50 space-y-1 text-xs">
                  <span className="text-[10px] uppercase text-red-300 font-bold block">
                    Preparing Emergency Card in:
                  </span>
                  <span className="text-3xl font-black font-mono text-amber-400">
                    {quickCallCountdown}s
                  </span>
                  <span className="text-[10px] text-slate-400 block">
                    GPS Coordinates: {customerLocation.lat.toFixed(4)}, {customerLocation.lng.toFixed(4)}
                  </span>
                </div>
              ) : (
                <div className="p-3 bg-emerald-950/60 rounded-2xl border border-emerald-500/40 space-y-2 text-xs text-emerald-200 text-left">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                    <span className="font-black text-white text-xs">Location Card Ready ({customerLocation.area})</span>
                  </div>
                  <p className="text-[11px] text-emerald-200">
                    Note: This in-app screen does not bypass national 112 telecom queues. Tap below to launch your phone&apos;s real 112 dialer.
                  </p>
                  <a
                    href="tel:112"
                    className="block w-full text-center py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs uppercase tracking-wider"
                  >
                    Dial 112 via Phone App
                  </a>
                </div>
              )}

              <button
                type="button"
                onClick={() => setIsMunicipalQuickCallOpen(false)}
                className="w-full py-3 bg-red-600 hover:bg-red-700 text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-md cursor-pointer transition-all active:scale-95"
              >
                Close Emergency Modal
              </button>
            </div>
          </div>
        )}

        {/* =========================================================
            MODAL 2: SHARE LIVE LOCATION MODAL (TEMPORARY 30-MIN LINK)
           ========================================================= */}
        {isShareLocationModalOpen && (
          <div className="fixed inset-0 z-[260] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200">
            <div 
              className="bg-white rounded-3xl max-w-md w-full p-5 space-y-4 text-left shadow-2xl border border-slate-200 animate-in zoom-in-95 duration-200"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-2xl bg-rose-100 text-red-600 flex items-center justify-center font-bold">
                    <Navigation size={20} />
                  </div>
                  <div>
                    <h3 className="text-sm font-black uppercase text-slate-900 tracking-wider">
                      Share Live Location
                    </h3>
                    <span className="text-[10px] text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded-full">
                      ⏳ 30-Min Temporary Expiring Link
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setIsShareLocationModalOpen(false)}
                  className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 space-y-1 text-xs">
                <span className="text-[10px] font-black uppercase text-slate-500 block">
                  Current Hardware Coordinates:
                </span>
                <span className="font-bold text-slate-900 text-xs block truncate">
                  📍 {customerLocation.area}, {customerLocation.city}
                </span>
                <span className="text-[10px] font-mono text-slate-500">
                  {customerLocation.lat.toFixed(6)}° N, {customerLocation.lng.toFixed(6)}° E • Token Active
                </span>
              </div>

              {/* Pre-Defined Emergency Contacts */}
              <div className="space-y-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 block">
                  Pre-Defined Emergency Contacts:
                </span>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl">
                    <span className="font-bold text-slate-900 block truncate">👨‍👩‍👧 Family Contact</span>
                    <span className="text-[10px] font-mono text-slate-500">+91 98200 11990</span>
                  </div>
                  <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl">
                    <span className="font-bold text-slate-900 block truncate">🛡️ Society / RWA</span>
                    <span className="text-[10px] font-mono text-slate-500">+91 98112 33441</span>
                  </div>
                  <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl">
                    <span className="font-bold text-slate-900 block truncate">🚨 Police & Rescue</span>
                    <span className="text-[10px] font-mono text-slate-500">Dial 112 (National)</span>
                  </div>
                  <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl">
                    <span className="font-bold text-slate-900 block truncate">🏥 Ambulance Desk</span>
                    <span className="text-[10px] font-mono text-slate-500">Dial 108 (PHC)</span>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="space-y-2 pt-1">
                <a
                  href={sosWhatsAppHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-md transition-all active:scale-95"
                >
                  <Share2 size={14} />
                  <span>Send Live GPS to WhatsApp Contacts</span>
                </a>

                <button
                  type="button"
                  onClick={handleCopyLiveLocation}
                  className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-all border border-slate-200"
                >
                  <ExternalLink size={13} />
                  <span>{copiedLiveLinkToast ? '✓ Copied Secure Temporary Link!' : 'Copy 30-Min Temporary Link'}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderProfile = () => {
    const handleSaveSocialLinks = (e: React.FormEvent) => {
      e.preventDefault();
      setSocialLinks(tempSocialLinks);
      try {
        localStorage.setItem('saarthi_user_social_links', JSON.stringify(tempSocialLinks));
      } catch {}
      setIsEditingSocial(false);
      setSocialSaveToast('✓ Social portfolio profiles updated and verified!');
      setTimeout(() => setSocialSaveToast(null), 3000);
    };

    const handleShareArtisanProfile = async () => {
      const isWorker = role === 'worker';
      const displayName = isWorker ? workers[0].name : userName || 'Saarthi User';
      const artisanTrade = isWorker ? workers[0].skills.join(', ') : 'Verified Customer Account';
      const shareUrl = `${window.location.origin}/?passport=${encodeURIComponent(isWorker ? workers[0].id : 'customer-profile')}#profile/${encodeURIComponent(displayName.toLowerCase().replace(/\s+/g, '-'))}`;

      const payload: SharePayload = {
        title: `${displayName} • Verified Profile on Saarthi`,
        text: `Check out ${displayName}'s verified profile on Saarthi! ${isWorker ? `Skills: ${artisanTrade}.` : ''} Direct hiring with 0% commission & Aadhaar KYC verification.`,
        url: shareUrl
      };

      const shareRes = await tryNativeShare(payload);
      if (shareRes === 'shared') {
        setSocialSaveToast(`Shared ${displayName}'s profile!`);
        setTimeout(() => setSocialSaveToast(null), 3500);
        return;
      }
      if (shareRes === 'aborted') {
        return;
      }

      setProfileSharePayload(payload);
      const copied = await copyToClipboardReliable(`${payload.text}\n${payload.url}`);
      if (copied) {
        setSocialSaveToast(`Profile link for ${displayName} copied — choose any platform to share!`);
        setTimeout(() => setSocialSaveToast(null), 3500);
      }
    };

    const customerInitials = (userName || 'Saarthi Customer')
      .trim()
      .split(/\s+/)
      .map((part) => part.charAt(0))
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'SC';

    const profileAvatarUrl = workers[0].photoUrl || getSafeWorkerAvatarUrl(workers[0].name);

    return (
      <div className="flex flex-col h-full bg-gray-50 overflow-y-auto">
        <div className="bg-white p-6 border-b relative overflow-hidden">
          <div className="flex items-center justify-between gap-4 relative z-10 flex-wrap sm:flex-nowrap">
            <div className="flex items-center gap-4">
              <div className="relative flex-shrink-0">
                {role === 'worker' ? (
                  <img
                    src={profileAvatarUrl}
                    onError={(e: any) => {
                      e.currentTarget.src = getSafeWorkerAvatarUrl(workers[0].name);
                    }}
                    className="w-16 h-16 rounded-2xl object-cover border-4 border-white shadow-xl"
                    alt="Profile"
                  />
                ) : (
                  <div
                    className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#0B2447] via-slate-900 to-[#116D6E] text-white font-black text-xl tracking-wider flex items-center justify-center border-4 border-white shadow-xl select-none"
                    aria-label="Customer Account Monogram"
                  >
                    {customerInitials}
                  </div>
                )}
                <div className="absolute -bottom-1 -right-1 bg-blue-600 text-white p-1 rounded-lg border-2 border-white"><ShieldCheck size={12} /></div>
              </div>
              <div>
                <h2 className="text-xl font-black text-gray-900 tracking-tight">{role === 'worker' ? workers[0].name : (userName || 'Saarthi Member')}</h2>
                <div className="flex items-center gap-2 mt-0.5">
                  <p className="text-xs text-gray-600 font-medium">{userEmail || (role === 'worker' ? 'Add Promate Pro Gmail' : 'Add Your Gmail')}</p>
                  <button
                    type="button"
                    onClick={() => {
                      setEditNameInput(role === 'worker' ? workers[0].name : userName);
                      setEditEmailInput(userEmail);
                      setEditPhoneInput(userPhone);
                      setIsEditProfileModalOpen(true);
                    }}
                    className="text-[10px] font-bold text-blue-600 bg-blue-50 hover:bg-blue-100 px-2 py-0.5 rounded-md border border-blue-200 transition-all cursor-pointer"
                  >
                    ✏️ Edit Account
                  </button>
                </div>
                <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                  <span className="text-[10px] font-black text-blue-600 uppercase tracking-widest bg-blue-50 px-2 py-0.5 rounded-full">{role === 'worker' ? 'Trade Expert' : 'Customer Account'}</span>
                  {role === 'worker' && verifiedArtisanBadge && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider bg-slate-900 text-amber-300 px-2.5 py-0.5 rounded-full border border-amber-400/40">
                      <Award size={11} className="text-amber-400" />
                      <span>{verifiedArtisanBadge.badgeTier}</span>
                    </span>
                  )}
                  <div className="flex items-center gap-1 text-[10px] text-yellow-500 font-black"><Star size={11} fill="currentColor" /> 4.9</div>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleShareArtisanProfile}
              className="flex items-center gap-1.5 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white text-xs font-black uppercase tracking-wider rounded-xl shadow-md transition-all cursor-pointer flex-shrink-0"
              title="Share Public Profile via Web Share API"
            >
              <Share2 size={15} />
              <span>Share Profile</span>
            </button>
          </div>
        </div>

      <div className="p-4 space-y-3 pb-24">
        {/* Google Identity Verification Card */}
        <div className="bg-white rounded-2xl p-4 border border-gray-200 shadow-sm space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <BadgeCheck size={18} className="text-blue-600" />
              <div>
                <h4 className="text-xs font-black text-gray-900 uppercase tracking-tight">Google Identity Verification</h4>
                <p className="text-[10px] text-emerald-600 font-bold">{userEmail ? `${userEmail} • Verified` : 'Tap to verify your Google Account'}</p>
              </div>
            </div>

            <button 
              onClick={() => handleOpenGoogleAuth()}
              className="text-[10px] font-black uppercase text-blue-600 bg-blue-50 hover:bg-blue-100 px-3 py-1.5 rounded-xl border border-blue-200 transition-all active:scale-95 cursor-pointer"
            >
              Verify
            </button>
          </div>
        </div>

        {/* Customer Saarthi Wallet & Service Bills Card */}
        {role === 'customer' && (
          <div className="bg-gradient-to-br from-[#0B2447] via-slate-900 to-[#116D6E] text-white rounded-2xl p-4 shadow-md space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-white/15 text-amber-300 flex items-center justify-center">
                  <Wallet size={18} />
                </div>
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-teal-200 block">
                    Customer Saarthi Wallet
                  </span>
                  <h4 className="text-lg font-black font-mono leading-tight">
                    ₹{customerWallet.balanceInr.toLocaleString('en-IN')}
                  </h4>
                </div>
              </div>
              <span className="text-[10px] font-bold bg-white/15 text-emerald-200 px-2.5 py-1 rounded-full">
                Usable on Next Booking
              </span>
            </div>

            {customerWallet.transactions.length > 0 && (
              <div className="bg-white/10 rounded-xl p-2.5 space-y-1.5 text-[11px]">
                <span className="text-[9px] font-black uppercase tracking-wider text-slate-300 block">
                  Recent Wallet Activity
                </span>
                {customerWallet.transactions.slice(0, 3).map((txn) => (
                  <div key={txn.id} className="flex items-center justify-between gap-2">
                    <span className="truncate text-slate-100">{txn.description}</span>
                    <span className={`font-mono font-black shrink-0 ${txn.type === 'debit_booking' ? 'text-amber-300' : 'text-emerald-300'}`}>
                      {txn.type === 'debit_booking' ? '-' : '+'}₹{txn.amountInr}
                    </span>
                  </div>
                ))}
              </div>
            )}

          </div>
        )}

        {/* Account Section: Past Bookings & My Orders (Kalaa Bazaar) in Maintained Chronological Order */}
        {(() => {
          const orderedBookings = sortBookingsChronological(bookingHistory);
          const orderedKalaOrders = sortKalaOrdersChronological(kalaOrders);
          const combinedTimeline = [
            ...orderedBookings.map((bk) => ({
              kind: 'booking' as const,
              id: bk.id,
              timestamp: bk.paidAt || bk.createdAt || '',
              booking: bk
            })),
            ...orderedKalaOrders.map((ord) => ({
              kind: 'order' as const,
              id: ord.id,
              timestamp: ord.createdAt || ord.updatedAt || '',
              order: ord
            }))
          ].sort((a, b) => {
            const ta = a.timestamp && !isNaN(Date.parse(a.timestamp)) ? Date.parse(a.timestamp) : 0;
            const tb = b.timestamp && !isNaN(Date.parse(b.timestamp)) ? Date.parse(b.timestamp) : 0;
            return tb - ta;
          });

          const formatTs = (ts?: string) => {
            if (!ts || ts === 'Just now') return ts || 'Recent';
            const d = Date.parse(ts);
            if (!Number.isFinite(d)) return ts;
            return new Date(d).toLocaleString('en-IN', {
              day: 'numeric',
              month: 'short',
              hour: '2-digit',
              minute: '2-digit'
            });
          };

          return (
            <div className="bg-white rounded-2xl p-4 border border-gray-200 shadow-sm space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-slate-900 text-amber-400 flex items-center justify-center shadow-xs">
                    <History size={16} />
                  </div>
                  <div>
                    <h4 className="text-xs font-black text-slate-900 uppercase tracking-tight">
                      Past Bookings &amp; My Orders
                    </h4>
                    <p className="text-[10px] text-slate-500">
                      Maintained newest-first history · {orderedBookings.length} booking{orderedBookings.length === 1 ? '' : 's'} &amp; {orderedKalaOrders.length} Kalaa Bazaar order{orderedKalaOrders.length === 1 ? '' : 's'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setKalaInitialOrderId(undefined);
                    setKalaInitialTab('orders');
                    setActiveView('kala-bazaar');
                  }}
                  className="text-[10px] font-black uppercase text-amber-800 bg-amber-50 hover:bg-amber-100 px-2.5 py-1.5 rounded-xl border border-amber-200 transition-all cursor-pointer flex items-center gap-1"
                >
                  <Store size={11} />
                  <span>Kalaa Bazaar Orders</span>
                </button>
              </div>

              {/* Segmented Filter Tabs */}
              <div className="grid grid-cols-3 gap-1.5 bg-slate-100 p-1 rounded-xl text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setAccountActivityTab('all')}
                  className={`py-1.5 px-2 rounded-lg transition-all cursor-pointer ${
                    accountActivityTab === 'all' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  All ({combinedTimeline.length})
                </button>
                <button
                  type="button"
                  onClick={() => setAccountActivityTab('bookings')}
                  className={`py-1.5 px-2 rounded-lg transition-all cursor-pointer ${
                    accountActivityTab === 'bookings' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Past Bookings ({orderedBookings.length})
                </button>
                <button
                  type="button"
                  onClick={() => setAccountActivityTab('orders')}
                  className={`py-1.5 px-2 rounded-lg transition-all cursor-pointer ${
                    accountActivityTab === 'orders' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  My Orders ({orderedKalaOrders.length})
                </button>
              </div>

              {/* Maintained Chronological List */}
              {(() => {
                const visibleItems =
                  accountActivityTab === 'bookings'
                    ? orderedBookings.map((bk) => ({ kind: 'booking' as const, id: bk.id, timestamp: bk.paidAt || bk.createdAt || '', booking: bk }))
                    : accountActivityTab === 'orders'
                    ? orderedKalaOrders.map((ord) => ({ kind: 'order' as const, id: ord.id, timestamp: ord.createdAt || ord.updatedAt || '', order: ord }))
                    : combinedTimeline;

                if (visibleItems.length === 0) {
                  return (
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-center space-y-1">
                      <p className="text-xs font-bold text-slate-700">
                        {accountActivityTab === 'orders'
                          ? 'No Kalaa Bazaar orders placed yet.'
                          : accountActivityTab === 'bookings'
                          ? 'No past worker bookings yet.'
                          : 'No past bookings or Kalaa Bazaar orders yet.'}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        All future service bookings and Kalaa Bazaar purchases appear here in chronological order.
                      </p>
                    </div>
                  );
                }

                return (
                  <div className="space-y-2 max-h-96 overflow-y-auto pr-0.5">
                    {visibleItems.map((entry, idx) => {
                      if (entry.kind === 'booking') {
                        const bk = entry.booking;
                        const hasBargain = Boolean(bk.bargainedPrice && bk.bargainedPrice < bk.originalPrice);
                        return (
                          <div
                            key={`bk-${bk.id}`}
                            className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap text-[10px] font-mono text-slate-500">
                                  <span className="px-1.5 py-0.5 rounded bg-slate-900 text-white font-bold">
                                    #{idx + 1}
                                  </span>
                                  <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold uppercase">
                                    Booking
                                  </span>
                                  <span>{bk.billInvoiceId || `INV-${bk.id}`}</span>
                                  <span>· {formatTs(entry.timestamp)}</span>
                                </div>
                                <div className="font-bold text-slate-900 truncate mt-1">{bk.serviceTitle}</div>
                                <div className="text-[11px] text-slate-600 truncate">
                                  {bk.worker?.name || 'Verified Pro'} · OTP{' '}
                                  <span className="font-mono font-bold text-amber-700">{bk.otpStartCode}</span>
                                  {bk.refundStatus === 'refunded_wallet'
                                    ? ' · Refunded to Wallet'
                                    : bk.refundStatus === 'refunded_bank'
                                    ? ' · Refunded to Bank'
                                    : ''}
                                </div>
                              </div>
                              <div className="text-right shrink-0">
                                <div className="font-mono font-black text-slate-900">
                                  {bk.finalPrice === 0 ? '₹0' : `₹${bk.finalPrice.toLocaleString('en-IN')}`}
                                </div>
                                <span className="text-[10px] font-bold uppercase text-emerald-700">
                                  {bk.status.replace(/_/g, ' ')}
                                </span>
                              </div>
                            </div>
                            <div className="flex items-center justify-between gap-2 flex-wrap pt-1.5 border-t border-slate-200/70">
                              <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-600">
                                <span>Base ₹{bk.originalPrice}</span>
                                {hasBargain && (
                                  <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">
                                    Bargain ₹{bk.bargainedPrice}
                                  </span>
                                )}
                                {bk.couponDiscount > 0 && (
                                  <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold">
                                    {bk.couponCode} -₹{bk.couponDiscount}
                                  </span>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() => setBillModalBooking(bk)}
                                className="px-2.5 py-1 rounded-lg bg-[#0B2447] hover:bg-slate-900 text-white text-[10px] font-black cursor-pointer"
                              >
                                Bill / Refund
                              </button>
                            </div>
                          </div>
                        );
                      }

                      const ord = entry.order;
                      const itemsSummary = Array.isArray(ord.items)
                        ? ord.items.map((i: any) => `${i.title} ×${i.quantity}`).join(', ')
                        : 'Handmade Craft Order';
                      return (
                        <div
                          key={`ord-${ord.id}`}
                          className="p-3 rounded-xl bg-amber-50/50 border border-amber-200 space-y-2 text-xs"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap text-[10px] font-mono text-slate-500">
                                <span className="px-1.5 py-0.5 rounded bg-amber-600 text-white font-bold">
                                  #{idx + 1}
                                </span>
                                <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 font-bold uppercase">
                                  Kalaa Bazaar
                                </span>
                                <span>{ord.trackingCode || ord.id}</span>
                                <span>· {formatTs(entry.timestamp)}</span>
                              </div>
                              <div className="font-bold text-slate-900 truncate mt-1">{itemsSummary}</div>
                              <div className="text-[11px] text-slate-600 truncate">
                                {ord.shippingCity || 'Delivery'} ({ord.shippingPincode || '—'}) · Payment: {ord.paymentStatus || 'pending'}
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <div className="font-mono font-black text-slate-900">
                                ₹{Number(ord.totalAmount || 0).toLocaleString('en-IN')}
                              </div>
                              <span className="text-[10px] font-bold uppercase text-indigo-700">
                                {ord.orderStatus || 'placed'}
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-amber-200/70">
                            <span className="text-[10px] text-slate-600 truncate">
                              {ord.courierPartner || 'Saarthi Hyperlocal Dispatch'}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setKalaInitialOrderId(ord.id);
                                setKalaInitialTab('orders');
                                setActiveView('kala-bazaar');
                              }}
                              className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[10px] font-black cursor-pointer shrink-0"
                            >
                              Track Order
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>
          );
        })()}

        {/* Social Media Integration & Portfolio Showcase Section */}
        <div className="bg-white rounded-2xl p-4 border border-gray-200 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-pink-500 via-indigo-600 to-blue-600 text-white flex items-center justify-center font-bold shadow-xs">
                <Globe size={16} />
              </div>
              <div>
                <h4 className="text-xs font-black text-gray-900 uppercase tracking-tight flex items-center gap-1.5">
                  <span>Social Media Portfolio Showcase</span>
                  <span className="text-[9px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-full border border-emerald-300">
                    Live Showcase
                  </span>
                </h4>
                <p className="text-[10px] text-gray-500">
                  Linked Instagram, Facebook & LinkedIn profiles to showcase verified past works
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setTempSocialLinks(socialLinks);
                setIsEditingSocial(!isEditingSocial);
              }}
              className="text-[10px] font-black uppercase text-blue-600 bg-blue-50 hover:bg-blue-100 px-3 py-1.5 rounded-xl border border-blue-200 transition-all active:scale-95 cursor-pointer flex items-center gap-1"
            >
              <Edit3 size={11} />
              <span>{isEditingSocial ? 'Cancel' : 'Edit Profiles'}</span>
            </button>
          </div>

          {/* Social Links Badges (Display Mode) */}
          {!isEditingSocial ? (
            <div className="space-y-2 pt-1">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {/* Instagram Badge */}
                <a
                  href={socialLinks.instagram.startsWith('http') ? socialLinks.instagram : `https://instagram.com/${socialLinks.instagram.replace('@', '')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-2.5 rounded-xl bg-gradient-to-r from-pink-50 to-purple-50 hover:from-pink-100 hover:to-purple-100 border border-pink-200 flex items-center justify-between transition-all group"
                  title="View Instagram Portfolio"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-6 h-6 rounded-lg bg-gradient-to-tr from-amber-500 via-rose-500 to-purple-600 text-white flex items-center justify-center flex-shrink-0">
                      <Instagram size={13} />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[9px] font-bold text-pink-900 block uppercase">Instagram</span>
                      <span className="text-xs font-extrabold text-pink-950 truncate block">
                        {socialLinks.instagram || 'Not linked'}
                      </span>
                    </div>
                  </div>
                  <ExternalLink size={12} className="text-pink-400 group-hover:text-pink-700 flex-shrink-0 ml-1" />
                </a>

                {/* Facebook Badge */}
                <a
                  href={socialLinks.facebook.startsWith('http') ? socialLinks.facebook : `https://facebook.com/${socialLinks.facebook}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-2.5 rounded-xl bg-gradient-to-r from-blue-50 to-sky-50 hover:from-blue-100 hover:to-sky-100 border border-blue-200 flex items-center justify-between transition-all group"
                  title="View Facebook Profile"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-6 h-6 rounded-lg bg-[#1877F2] text-white flex items-center justify-center flex-shrink-0">
                      <Facebook size={13} />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[9px] font-bold text-blue-900 block uppercase">Facebook</span>
                      <span className="text-xs font-extrabold text-blue-950 truncate block">
                        {socialLinks.facebook ? (socialLinks.facebook.split('/').filter(Boolean).pop() || 'Profile') : 'Not linked'}
                      </span>
                    </div>
                  </div>
                  <ExternalLink size={12} className="text-blue-400 group-hover:text-blue-700 flex-shrink-0 ml-1" />
                </a>

                {/* LinkedIn Badge */}
                <a
                  href={socialLinks.linkedin.startsWith('http') ? socialLinks.linkedin : `https://linkedin.com/in/${socialLinks.linkedin}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-2.5 rounded-xl bg-gradient-to-r from-sky-50 to-indigo-50 hover:from-sky-100 hover:to-indigo-100 border border-indigo-200 flex items-center justify-between transition-all group"
                  title="View LinkedIn Profile"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-6 h-6 rounded-lg bg-[#0A66C2] text-white flex items-center justify-center flex-shrink-0">
                      <Linkedin size={13} />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[9px] font-bold text-indigo-900 block uppercase">LinkedIn</span>
                      <span className="text-xs font-extrabold text-indigo-950 truncate block">
                        {socialLinks.linkedin ? (socialLinks.linkedin.split('/').filter(Boolean).pop() || 'Profile') : 'Not linked'}
                      </span>
                    </div>
                  </div>
                  <ExternalLink size={12} className="text-indigo-400 group-hover:text-indigo-700 flex-shrink-0 ml-1" />
                </a>
              </div>
            </div>
          ) : (
            /* Social Links Edit Form */
            <form onSubmit={handleSaveSocialLinks} className="space-y-2.5 pt-2 animate-in fade-in duration-200">
              <div>
                <label className="text-[10px] font-bold text-gray-600 block mb-1 flex items-center gap-1">
                  <Instagram size={12} className="text-pink-600" />
                  <span>Instagram Handle or Portfolio URL</span>
                </label>
                <input
                  type="text"
                  value={tempSocialLinks.instagram}
                  onChange={(e) => setTempSocialLinks({ ...tempSocialLinks, instagram: e.target.value })}
                  placeholder="@your_trade_profile or https://instagram.com/..."
                  className="w-full p-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-900 outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="text-[10px] font-bold text-gray-600 block mb-1 flex items-center gap-1">
                  <Facebook size={12} className="text-blue-600" />
                  <span>Facebook Profile or Business Page URL</span>
                </label>
                <input
                  type="text"
                  value={tempSocialLinks.facebook}
                  onChange={(e) => setTempSocialLinks({ ...tempSocialLinks, facebook: e.target.value })}
                  placeholder="https://facebook.com/your.profile"
                  className="w-full p-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-900 outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="text-[10px] font-bold text-gray-600 block mb-1 flex items-center gap-1">
                  <Linkedin size={12} className="text-[#0A66C2]" />
                  <span>LinkedIn Professional Profile URL</span>
                </label>
                <input
                  type="text"
                  value={tempSocialLinks.linkedin}
                  onChange={(e) => setTempSocialLinks({ ...tempSocialLinks, linkedin: e.target.value })}
                  placeholder="https://linkedin.com/in/your-profile"
                  className="w-full p-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-900 outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="submit"
                  className="flex-1 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-sm transition-all active:scale-95 cursor-pointer flex items-center justify-center gap-1"
                >
                  <Check size={13} />
                  <span>Save Social Portfolio</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditingSocial(false)}
                  className="py-2 px-3 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {socialSaveToast && (
            <div className="p-2 bg-emerald-50 border border-emerald-300 text-emerald-800 rounded-xl text-[11px] font-bold flex items-center gap-1.5 animate-in fade-in duration-200">
              <CheckCircle2 size={13} className="text-emerald-600" />
              <span>{socialSaveToast}</span>
            </div>
          )}
        </div>

        {/* Worker Subscription & 0% Commission Profile Section */}
        {role === 'worker' && (
          <div className="bg-gradient-to-br from-emerald-50 via-teal-50 to-white rounded-2xl p-4 border-2 border-emerald-500/30 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Award size={18} className="text-emerald-700" />
                <span className="text-xs font-black uppercase tracking-wider text-emerald-900">
                  Worker Subscription Pass
                </span>
              </div>
              <span className="px-2 py-0.5 bg-emerald-600 text-white text-[9px] font-black uppercase rounded-full">
                0% Commission Active
              </span>
            </div>

            <p className="text-xs text-emerald-950 font-medium leading-relaxed">
              Active Plan: <strong>{workers[0].subscriptionPlan === 'daily' ? 'Daily Flex Pass (₹10/day)' : 'Pro Monthly Pass (₹99/month)'}</strong>. Keep 100% of your earnings with zero platform cut!
            </p>

            <div className="grid grid-cols-2 gap-2 text-center text-xs">
              <div className="bg-white/80 p-2.5 rounded-xl border border-emerald-200">
                <span className="text-[10px] text-gray-500 block uppercase font-bold">Total Earned</span>
                <span className="font-mono font-black text-emerald-900 text-sm">₹{workers[0].lifetimeEarnings?.toLocaleString('en-IN') || '18,450'}</span>
              </div>
              <div className="bg-white/80 p-2.5 rounded-xl border border-emerald-200">
                <span className="text-[10px] text-gray-500 block uppercase font-bold">Commission Saved</span>
                <span className="font-mono font-black text-emerald-700 text-sm">₹{workers[0].commissionSaved?.toLocaleString('en-IN') || '3,690'}</span>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => setIsWorkerSubModalOpen(true)}
                className="flex-1 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-md transition-all active:scale-95"
              >
                Change Plan (₹99/mo)
              </button>
              <button
                onClick={() => setIsWorkerSubModalOpen(true)}
                className="px-3 py-2.5 bg-amber-500 hover:bg-amber-600 text-slate-950 rounded-xl text-xs font-black uppercase tracking-wider shadow-md transition-all active:scale-95 flex items-center gap-1"
              >
                <Rocket size={13} />
                <span>Boost (₹50)</span>
              </button>
            </div>
          </div>
        )}

        {/* Tailored Profile Section: Civic Hygiene & Health for Worker vs Customer */}
        {role === 'worker' ? (
          <div className="bg-gradient-to-br from-teal-900 via-slate-900 to-slate-800 rounded-2xl p-4 text-white shadow-md border-2 border-teal-500/40 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Utensils size={18} className="text-teal-400" />
                <span className="text-xs font-black uppercase tracking-wider text-teal-200">
                  Worker Health, Hygiene & Bounties
                </span>
              </div>
              <span className="px-2 py-0.5 bg-emerald-600 text-white text-[9px] font-black uppercase rounded-full">
                Worker Pro Mode
              </span>
            </div>

            <p className="text-xs text-slate-200 font-medium leading-relaxed">
              Earn extra income by claiming local civic sanitation cleanups on the Leaflet radar. Track daily 2,400 kcal physical labor energy burn and prevent iron deficiency.
            </p>

            <div className="grid grid-cols-2 gap-2 text-center text-xs">
              <div className="bg-white/10 p-2.5 rounded-xl border border-white/15">
                <span className="text-[10px] text-teal-300 block uppercase font-bold">Open Sanitation Bounties</span>
                <span className="font-mono font-black text-white text-sm">₹1,950 (110091)</span>
              </div>
              <div className="bg-white/10 p-2.5 rounded-xl border border-white/15">
                <span className="text-[10px] text-teal-300 block uppercase font-bold">Daily Calorie Burn</span>
                <span className="font-mono font-black text-amber-300 text-sm">2,400 kcal Target</span>
              </div>
            </div>

            <button
              onClick={() => setActiveView('empowerment-platform')}
              className="w-full py-2.5 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-slate-950 rounded-xl text-xs font-black uppercase tracking-wider shadow-md transition-all active:scale-95 flex items-center justify-center gap-1.5"
            >
              <Building2 size={14} />
              <span>Open Sanitation Gigs Map & Nutrition Screener</span>
            </button>
          </div>
        ) : (
          <div className="bg-gradient-to-br from-amber-950 via-slate-900 to-slate-800 rounded-2xl p-4 text-white shadow-md border-2 border-amber-500/40 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck size={18} className="text-amber-400" />
                <span className="text-xs font-black uppercase tracking-wider text-amber-200">
                  Citizen Civic Hygiene & Family Health
                </span>
              </div>
              <span className="px-2 py-0.5 bg-amber-500 text-slate-950 text-[9px] font-black uppercase rounded-full">
                Customer Mode
              </span>
            </div>

            <p className="text-xs text-slate-200 font-medium leading-relaxed">
              Report local civic biohazards on the Leaflet mini-map and track automated 7-Day Municipal Escalations. Monitor neighborhood Dengue/Malaria outbreak risks and drinking water safety.
            </p>

            <div className="grid grid-cols-2 gap-2 text-center text-xs">
              <div className="bg-white/10 p-2.5 rounded-xl border border-white/15">
                <span className="text-[10px] text-amber-300 block uppercase font-bold">Local Hazards Tracked</span>
                <span className="font-mono font-black text-white text-sm">4 Pins (110091)</span>
              </div>
              <div className="bg-white/10 p-2.5 rounded-xl border border-white/15">
                <span className="text-[10px] text-emerald-300 block uppercase font-bold">Water Quality Score</span>
                <span className="font-mono font-black text-emerald-400 text-sm">94% Safe Pipeline</span>
              </div>
            </div>

            <button
              onClick={() => setActiveView('empowerment-platform')}
              className="w-full py-2.5 bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 rounded-xl text-xs font-black uppercase tracking-wider shadow-md transition-all active:scale-95 flex items-center justify-center gap-1.5"
            >
              <Building2 size={14} />
              <span>Open Civic Hazard Mini-Map & Health Radar</span>
            </button>
          </div>
        )}

        {/* Security & Worker Certification Cards Grid */}
        <div className={`grid gap-2.5 ${role === 'worker' ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'}`}>
          <button onClick={() => setActiveView('otp-settings')} className="bg-white p-3.5 rounded-2xl border border-blue-100 shadow-sm flex flex-col items-center text-center gap-1.5 active:scale-95 transition-all cursor-pointer">
            <div className="w-9 h-9 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center"><ShieldCheck size={18} /></div>
            <span className="text-[9px] font-black text-blue-900 uppercase tracking-tight">OTP Security</span>
          </button>
          <button onClick={() => setActiveView('verification')} className="bg-white p-3.5 rounded-2xl border border-gray-100 shadow-sm flex flex-col items-center text-center gap-1.5 active:scale-95 transition-all cursor-pointer">
            <div className="w-9 h-9 bg-indigo-50 text-indigo-600 rounded-xl flex items-center justify-center"><UserCheck size={18} /></div>
            <span className="text-[9px] font-black text-gray-500 uppercase tracking-tight">Aadhaar / PAN</span>
          </button>
          {role === 'worker' ? (
            <>
              <button onClick={() => setIsProSkillDetectorOpen(true)} className="bg-gradient-to-br from-teal-50 to-emerald-50 p-3.5 rounded-2xl border border-teal-200 shadow-sm flex flex-col items-center text-center gap-1.5 active:scale-95 transition-all cursor-pointer">
                <div className="w-9 h-9 bg-teal-600 text-white rounded-xl flex items-center justify-center shadow-xs"><Camera size={18} /></div>
                <span className="text-[9px] font-black text-teal-900 uppercase tracking-tight">Skill Detector</span>
              </button>
              <button
                onClick={() => setIsNationalSkillModalOpen(true)}
                className={`p-3.5 rounded-2xl border shadow-sm flex flex-col items-center text-center gap-1.5 active:scale-95 transition-all cursor-pointer relative ${
                  workerSkillCert
                    ? 'bg-gradient-to-br from-amber-50 to-orange-50 border-amber-300'
                    : 'bg-white border-amber-200/80 hover:border-amber-400'
                }`}
              >
                <span className={`px-1.5 py-0.5 rounded-full text-[7px] font-black uppercase tracking-wider ${
                  workerSkillCert ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                }`}>
                  {workerSkillCert ? '✓ Added (Opt)' : 'Optional'}
                </span>
                <div className="w-9 h-9 bg-amber-500 text-slate-950 rounded-xl flex items-center justify-center shadow-xs">
                  <Award size={18} />
                </div>
                <span className="text-[9px] font-black text-amber-950 uppercase tracking-tight leading-tight">
                  National Skill Cert
                </span>
              </button>
            </>
          ) : (
            <button onClick={() => setActiveView('coupon-corner')} className="bg-white p-3.5 rounded-2xl border border-gray-100 shadow-sm flex flex-col items-center text-center gap-1.5 active:scale-95 transition-all cursor-pointer">
              <div className="w-9 h-9 bg-amber-50 text-amber-600 rounded-xl flex items-center justify-center"><Tag size={18} /></div>
              <span className="text-[9px] font-black text-gray-500 uppercase tracking-tight">Coupons</span>
            </button>
          )}
        </div>

        <PWAInstallButton variant="menu" />

        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden divide-y divide-gray-100 text-xs">
          <button 
            onClick={() => setIsMonthlyStatementOpen(true)} 
            className="w-full p-4 flex items-center justify-between hover:bg-emerald-50/50 text-left bg-gradient-to-r from-emerald-50/40 via-teal-50/20 to-white"
          >
            <div className="flex items-center gap-3 text-slate-800">
              <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold">
                <FileText size={16} />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="font-extrabold text-slate-900 block">Monthly Report Statement</span>
                  <span className="text-[9px] font-black uppercase bg-emerald-100 text-emerald-800 px-1.5 py-0.2 rounded">Tax Ready</span>
                </div>
                <span className="text-[10px] text-slate-500">Gross earnings, 0% cut certificate & completed jobs ledger</span>
              </div>
            </div>
            <ChevronRight size={16} className="text-emerald-700" />
          </button>

          <button onClick={() => setActiveView('google-map')} className="w-full p-4 flex items-center justify-between hover:bg-gray-50 text-left">
            <div className="flex items-center gap-3 text-gray-700">
              <Compass size={17} className="text-blue-600" />
              <span className="font-bold">Google Map & Nearby Workers</span>
            </div>
            <ChevronRight size={16} className="text-gray-300" />
          </button>

          {/* Verified Artisan Video Skill Assessment Module (Worker Mode Only) */}
          {role === 'worker' && (
            <button onClick={() => setActiveView('verified-artisan')} className="w-full p-4 flex items-center justify-between hover:bg-amber-50/50 text-left bg-gradient-to-r from-slate-900 via-[#0B2447] to-slate-900 text-white cursor-pointer">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center font-bold">
                  <Video size={16} />
                </div>
                <div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-extrabold block text-white">Verified Artisan Video Assessment</span>
                    <span className="text-[9px] font-black uppercase bg-amber-400/20 text-amber-300 border border-amber-400/40 px-1.5 py-0.2 rounded">
                      {verifiedArtisanBadge ? `✓ ${verifiedArtisanBadge.badgeTier} (${verifiedArtisanBadge.overallScore}%)` : 'Earn Badge'}
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-300">Record a 5–20s trade skill demo clip to earn your Verified Artisan seal</span>
                </div>
              </div>
              <ChevronRight size={16} className="text-amber-300 shrink-0" />
            </button>
          )}

          {/* AI Skill Detection & Worker Verification Module (Worker Mode Only) */}
          {role === 'worker' && (
            <button onClick={() => setActiveView('worker-skills')} className="w-full p-4 flex items-center justify-between hover:bg-teal-50/50 text-left bg-gradient-to-r from-teal-50/40 via-emerald-50/20 to-white cursor-pointer">
              <div className="flex items-center gap-3 text-teal-900">
                <div className="w-8 h-8 rounded-xl bg-teal-700 text-white flex items-center justify-center font-bold">
                  <Award size={16} />
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold block">AI Skill Detection & Worker Verification</span>
                    <span className="text-[9px] font-black uppercase bg-teal-100 text-teal-800 px-1.5 py-0.2 rounded">AI Mitra</span>
                  </div>
                  <span className="text-[10px] text-slate-500">Upload work photos, live camera, short video & assessments</span>
                </div>
              </div>
              <ChevronRight size={16} className="text-teal-700" />
            </button>
          )}

          {/* Admin Verification Console (Server-Verified Admin Only) */}
          {isServerAdmin && (
            <button onClick={() => setActiveView('admin-skills')} className="w-full p-4 flex items-center justify-between hover:bg-slate-50 text-left cursor-pointer">
              <div className="flex items-center gap-3 text-slate-700">
                <div className="w-8 h-8 rounded-xl bg-slate-900 text-white flex items-center justify-center font-bold">
                  <ShieldCheck size={16} />
                </div>
                <div>
                  <span className="font-bold block">Admin Verification Console</span>
                  <span className="text-[10px] text-slate-500">Authorized reviewer queue, artisans & live platform pricing</span>
                </div>
              </div>
              <ChevronRight size={16} className="text-slate-400" />
            </button>
          )}

          <button onClick={() => setIsTrustTransparencyOpen(true)} className="w-full p-4 flex items-center justify-between hover:bg-slate-50 text-left cursor-pointer">
            <div className="flex items-center gap-3 text-slate-700">
              <ShieldCheck size={17} className="text-emerald-600" />
              <div>
                <span className="font-bold block">Trust, Privacy & Account Deletion</span>
                <span className="text-[10px] text-slate-500">Pricing schedule, AI disclosures, consent & data removal</span>
              </div>
            </div>
            <ChevronRight size={16} className="text-gray-300" />
          </button>

          {role === 'worker' ? (
            <button onClick={() => setIsProSkillDetectorOpen(true)} className="w-full p-4 flex items-center justify-between hover:bg-teal-50/50 text-left bg-gradient-to-r from-teal-50/30 to-white cursor-pointer">
              <div className="flex items-center gap-3 text-teal-900">
                <div className="w-8 h-8 rounded-xl bg-teal-600 text-white flex items-center justify-center font-bold">
                  <Camera size={16} />
                </div>
                <div>
                  <span className="font-bold block">Pro Skill Detector (AI Geotag Camera)</span>
                  <span className="text-[10px] text-slate-500">Snap work photos with GPS & timestamp for verified badge</span>
                </div>
              </div>
              <ChevronRight size={16} className="text-teal-700" />
            </button>
          ) : (
            <button onClick={() => setIsCouponCornerOpen(true)} className="w-full p-4 flex items-center justify-between hover:bg-gray-50 text-left cursor-pointer">
              <div className="flex items-center gap-3 text-gray-700">
                <Gift size={17} className="text-orange-500" />
                <span className="font-bold">Coupon Corner (Deals & Discounts)</span>
              </div>
              <ChevronRight size={16} className="text-gray-300" />
            </button>
          )}

          <button onClick={() => setActiveView('otp-settings')} className="w-full p-4 flex items-center justify-between hover:bg-gray-50 text-left">
            <div className="flex items-center gap-3 text-gray-700">
              <ShieldCheck size={17} className="text-emerald-600" />
              <span className="font-bold">OTP Settings (SMS & Gmail)</span>
            </div>
            <ChevronRight size={16} className="text-gray-300" />
          </button>

          <button onClick={() => setActiveView('nutrition-screener')} className="w-full p-4 flex items-center justify-between hover:bg-teal-50/50 text-left bg-gradient-to-r from-teal-50/30 to-white">
            <div className="flex items-center gap-3 text-teal-950">
              <Utensils size={17} className="text-teal-700" />
              <div>
                <span className="font-bold block text-teal-950">AI Worker Nutrition Screener (Module 3)</span>
                <span className="text-[10px] text-teal-700/80">Drag & drop thali photo scanner • Protein & iron boosters</span>
              </div>
            </div>
            <ChevronRight size={16} className="text-teal-600" />
          </button>

          <button onClick={() => setActiveView('empowerment-platform')} className="w-full p-4 flex items-center justify-between hover:bg-emerald-50/50 text-left bg-gradient-to-r from-emerald-50/30 to-white">
            <div className="flex items-center gap-3 text-emerald-950">
              <Sparkles size={17} className="text-emerald-700" />
              <div>
                <span className="font-bold block text-emerald-950">3-Column Empowerment Dashboard</span>
                <span className="text-[10px] text-emerald-700/80">Marketplace • Civic Hygiene Follow-Up • Nutrition Health Care</span>
              </div>
            </div>
            <ChevronRight size={16} className="text-emerald-600" />
          </button>

          <button
            onClick={() => {
              setPassportTargetWorkerId(workers[0].id);
              setActiveView('id-card');
            }}
            className="w-full p-4 flex items-center justify-between hover:bg-amber-50/50 text-left cursor-pointer"
          >
            <div className="flex items-center gap-3 text-slate-800">
              <CreditCard size={17} className="text-amber-600" />
              <div>
                <span className="font-bold block text-slate-900">Saarthi Skill Passport &amp; QR</span>
                <span className="text-[10px] text-slate-500">Unique Pro ID, QR verification, training &amp; privacy consent</span>
              </div>
            </div>
            <ChevronRight size={16} className="text-amber-600" />
          </button>
        </div>

        <button onClick={handleLogout} className="w-full py-4 bg-gray-100 text-gray-500 rounded-2xl font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-red-50 hover:text-red-600 transition-all">
          <LogOut size={16} /> End Session
        </button>
      </div>
    </div>
  );
};

  if (showSplash) {
    return (
      <div className="fixed inset-0 z-[200] flex flex-col items-center justify-center bg-gradient-to-b from-slate-900 via-slate-950 to-black overflow-hidden animate-in fade-in duration-500">
        <div className="relative flex flex-col items-center animate-in zoom-in-95 duration-500 px-6 text-center">
          <div className="flex items-center justify-center mb-4">
            <SaarthiLogo size="xl" theme="dark" />
          </div>
          <div className="flex items-center gap-2 mt-1">
            <h1 className="text-2xl font-black text-white tracking-widest">SAARTHI</h1>
            <span className="text-[10px] font-black uppercase tracking-widest text-amber-400 bg-amber-400/15 px-2.5 py-0.5 rounded-full border border-amber-400/30">
              PRO
            </span>
          </div>
          <p className="text-xs font-semibold text-slate-300 mt-2 tracking-wide max-w-xs">
            Hyperlocal Zero-Commission Pro & Civic Platform
          </p>
        </div>

        <div className="absolute bottom-12 flex flex-col items-center gap-2.5">
          <div className="flex items-center gap-2.5 bg-white/10 px-4 py-2 rounded-full border border-white/10 backdrop-blur-md">
            <Loader2 size={16} className="text-amber-400 animate-spin" />
            <p className="text-[9px] font-black text-slate-200 uppercase tracking-[0.25em]">
              Connecting GPS • Maps • Pan-India Pros...
            </p>
          </div>
          <span className="text-[8px] font-bold text-slate-500 uppercase tracking-widest">
            Offline First with IndexedDB • Realtime Calling & Chat
          </span>
        </div>
      </div>
    );
  }

  if (!hasConfirmedLanguage) {
    return (
      <ErrorBoundary onResetView={() => setActiveView('home')}>
        <LanguagePreferenceGate
          currentLanguage={currentLanguage}
          onSelectLanguage={handleSelectLanguage}
          onConfirmLanguage={handleConfirmLanguage}
          aiVoiceGuide={aiVoiceGuide}
          onToggleAiVoiceGuide={handleToggleAiVoiceGuide}
        />
      </ErrorBoundary>
    );
  }

  if (!isAuthenticated) {
    return (
      <ErrorBoundary onResetView={() => setActiveView('home')}>
        <LoginPortal 
          currentLanguage={currentLanguage}
          onSelectLanguage={handleSelectLanguage}
          aiVoiceGuide={aiVoiceGuide}
          onToggleAiVoiceGuide={handleToggleAiVoiceGuide}
          hasAnyAccounts={hasAnyRegisteredAccounts}
          onAuthFlowActiveChange={(active) => {
            isPortalFlowActiveRef.current = active;
          }}
          onLoginSuccess={(selectedRole, meta) => {
            isPortalFlowActiveRef.current = false;
            setRole(selectedRole);
            if (meta?.name) setUserName(meta.name);
            if (meta?.email) setUserEmail(meta.email);
            if (meta?.uid) setFirebaseUserUid(meta.uid);
            if (meta?.preferredLanguage) handleSelectLanguage(meta.preferredLanguage);
            setIsAuthenticated(true);
            if (typeof meta?.isAdmin === 'boolean') setIsServerAdmin(meta.isAdmin);
            if (meta?.redirectTo) setActiveView(meta.redirectTo);
          }} 
          onSendSystemNotification={handleSendSystemNotification}
        />
      </ErrorBoundary>
    );
  }

  if (activeView === 'empowerment-platform') {
    return (
      <ErrorBoundary onResetView={() => setActiveView('home')}>
        <EmpowermentPlatformView 
          initialMode={role}
          currentLanguage={currentLanguage}
          onSelectLanguage={handleSelectLanguage}
          aiVoiceGuide={aiVoiceGuide}
          onToggleAiVoiceGuide={handleToggleAiVoiceGuide}
          customerLocation={customerLocation}
          onUpdateLocation={handleUpdateCustomerLocation}
          onBackToMainApp={() => setActiveView('home')}
          onSendSystemNotification={handleSendSystemNotification}
          onBookWorker={(w, opts) => {
            setBookingTargetWorker(w);
            setBookingOpenBargain(Boolean(opts?.openBargain));
          }}
          onOpenKalaBazaar={() => {
            setKalaInitialOrderId(undefined);
            setKalaInitialTab('catalog');
            setActiveView('kala-bazaar');
          }}
          onOpenAccount={() => setActiveView('profile')}
        />
        {bookingTargetWorker && (
          <InstantBookingModal
            isOpen={!!bookingTargetWorker}
            onClose={() => {
              setBookingTargetWorker(null);
              setBookingOpenBargain(false);
            }}
            worker={bookingTargetWorker}
            customerLocation={customerLocation}
            onUpdateLocation={setCustomerLocation}
            onBookingConfirmed={handleBookingConfirmed}
            onOpenMapToCustomise={() => setActiveView('google-map')}
            onNavigateView={(view) => setActiveView(view)}
            initialOpenBargain={bookingOpenBargain}
          />
        )}
        {activeBooking && isLiveTrackerOpen && (
          <LiveWorkerTrackerModal
            booking={activeBooking}
            onClose={() => setIsLiveTrackerOpen(false)}
            onCancelBooking={() => handleCancelActiveBooking()}
            onCallWorker={(name) => {
              setIsLiveTrackerOpen(false);
              handleStartLiveCall(name, 'promate', activeBooking.worker.googleEmail ? '+91 98201 11223' : undefined, 'audio');
            }}
            onChatWorker={(name) => {
              setIsLiveTrackerOpen(false);
              setSelectedChat({ name, isCall: false });
            }}
            onJobComplete={(b) => {
              setActiveBooking(null);
              setIsLiveTrackerOpen(false);
              handleSendSystemNotification(
                'Job Completed & Rated',
                `Service with ${b.worker.name} completed successfully. Total: ₹${b.finalPrice}`
              );
            }}
            onAddWorkReview={handleUpdateWorkerReviews}
            onNavigateView={(view) => setActiveView(view)}
          />
        )}
        {selectedChat && (
          <div className="fixed inset-0 z-[260] bg-black/40 flex flex-col backdrop-blur-md">
            <div className="mt-auto h-full bg-white overflow-hidden shadow-2xl">
              <Chat
                name={selectedChat.name}
                initialCall={selectedChat.isCall}
                onClose={() => setSelectedChat(null)}
                onStartVoipCall={(callName, cType) => {
                  setSelectedChat(null);
                  handleStartLiveCall(callName, role === 'worker' ? 'customer' : 'promate', '+91 98201 11223', cType || 'audio');
                }}
              />
            </div>
          </div>
        )}
        {activeCallParams && activeCallParams.isOpen && (
          <ActiveCallModal
            isOpen={activeCallParams.isOpen}
            onClose={() => setActiveCallParams(null)}
            callerId={activeCallParams.callerId}
            callerName={activeCallParams.callerName}
            callerRole={activeCallParams.callerRole}
            receiverId={activeCallParams.receiverId}
            receiverName={activeCallParams.receiverName}
            receiverRole={activeCallParams.receiverRole}
            receiverPhone={activeCallParams.receiverPhone}
            initialCallType={activeCallParams.callType}
            onCallEnded={(durationSec) => {
              handleSendSystemNotification(
                'Call Ended',
                `Saarthi VoIP call with ${activeCallParams.receiverName} ended (${Math.floor(durationSec / 60)}m ${durationSec % 60}s). Encrypted end-to-end.`,
                undefined,
                'job'
              );
            }}
          />
        )}
      </ErrorBoundary>
    );
  }

  if (activeView === 'verified-artisan') {
    if (role !== 'worker') {
      return null;
    }
    return (
      <ErrorBoundary onResetView={() => setActiveView('profile')}>
        <VerifiedArtisanModule
          workerUid={firebaseUserUid || workers[0]?.id}
          workerName={workers[0]?.name || userName || 'Saarthi Artisan'}
          initialSkills={workers[0]?.skills}
          existingBadge={verifiedArtisanBadge}
          onBackToApp={() => setActiveView('profile')}
          onBadgeAwarded={(badge) => {
            setVerifiedArtisanBadge(badge);
            setCachedVerifiedArtisanBadge(badge);
            setWorkers(prev => prev.map((w, idx) => (idx === 0 ? { ...w, verified: true, verifiedArtisanBadge: badge } : w)));
            handleSendSystemNotification(
              `✓ ${badge.badgeTier} Badge Awarded!`,
              `Your ${badge.tradeCategory} video skill assessment passed with ${badge.overallScore}/100 (ID: ${badge.credentialId}).`,
              undefined,
              'job'
            );
          }}
        />
      </ErrorBoundary>
    );
  }

  if (activeView === 'worker-skills') {
    if (role !== 'worker') {
      return null;
    }
    return (
      <ErrorBoundary onResetView={() => setActiveView('profile')}>
        <WorkerSkillVerificationModule
          workerName={userName || 'Kailash Mistry'}
          workerPhone={userPhone || '+91 98290 88711'}
          onBackToApp={() => setActiveView('profile')}
          onProfilePublished={(profileData) => {
            handleSendSystemNotification(
              '✓ Verified Skills Profile Published!',
              `Skills (${profileData.skills.join(', ')}) in ${profileData.category} published to your SAARTHI discovery profile.`,
              undefined,
              'job'
            );
            setActiveView('profile');
          }}
        />
      </ErrorBoundary>
    );
  }

  if (activeView === 'admin-skills' || activeView === 'admin') {
    if (!isServerAdmin) {
      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-6 text-center space-y-4 shadow-sm">
            <ShieldAlert className="w-10 h-10 text-amber-600 mx-auto" />
            <h2 className="text-lg font-bold text-slate-900">Admin Access Restricted</h2>
            <p className="text-sm text-slate-600">
              Only server-verified Saarthi administrator accounts can review skill proofs, approve artisans, or update platform pricing.
            </p>
            <button
              type="button"
              onClick={() => setActiveView('home')}
              className="px-5 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold"
            >
              Return to Home
            </button>
          </div>
        </div>
      );
    }
    return (
      <ErrorBoundary onResetView={() => setActiveView('profile')}>
        <Suspense fallback={<div className="min-h-screen flex items-center justify-center text-sm text-slate-600">Loading Admin Console...</div>}>
          <AdminSkillVerificationDashboard
            onBackToApp={() => setActiveView('profile')}
          />
        </Suspense>
      </ErrorBoundary>
    );
  }

  if (activeView === 'nutrition-screener') {
    return (
      <div className="min-h-screen bg-slate-900 text-slate-100 p-4 sm:p-6 flex flex-col items-center">
        <div className="w-full max-w-4xl space-y-4">
          <div className="flex items-center justify-between bg-slate-800/80 backdrop-blur p-4 rounded-3xl border border-slate-700">
            <button
              type="button"
              onClick={() => setActiveView('home')}
              className="px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-xl text-xs font-bold transition-all shadow"
            >
              ← Back to Main App
            </button>
            <div className="text-center">
              <span className="text-[10px] font-black uppercase tracking-widest text-teal-400 block">
                LOCAL TRADES INDIA
              </span>
              <h1 className="text-sm font-black text-white">
                Worker Nutrition & Health Screener (Module 3)
              </h1>
            </div>
            <button
              type="button"
              onClick={() => setActiveView('empowerment-platform')}
              className="px-4 py-2 bg-teal-600 hover:bg-teal-500 text-white rounded-xl text-xs font-bold transition-all shadow"
            >
              Open 3-Column Hub →
            </button>
          </div>

          <div className="bg-white text-slate-900 rounded-3xl p-5 sm:p-6 shadow-2xl border border-slate-200">
            <WorkerNutritionScreener />
          </div>
        </div>
      </div>
    );
  }

  const updateAccessibility = (next: AccessibilityPreferences) => {
    setAccessibilityPrefs(next);
    try {
      localStorage.setItem('saarthi_a11y_prefs', JSON.stringify(next));
    } catch {}
  };

  return (
    <ErrorBoundary onResetView={() => setActiveView('home')}>
    <div className={`${accessibilityPrefs.largeText ? 'text-[108%]' : ''} ${accessibilityPrefs.highContrast ? 'contrast-125' : ''} ${accessibilityPrefs.reducedMotion ? 'motion-reduce' : ''}`}>
    <Layout 
      activeView={activeView} 
      setActiveView={setActiveView} 
      onVoiceTrigger={handleVoiceTrigger}
      onOpenVoiceLegend={() => setIsVoiceLegendOpen(true)}
      notifications={notifications}
      onClearNotifications={handleClearNotifications}
      hasActiveBooking={!!activeBooking}
      onOpenLiveTracker={() => setIsLiveTrackerOpen(true)}
      role={role}
      onToggleRole={(newRole) => setRole(newRole)}
      onOpenFeeTransparency={() => setIsFeeTransparencyOpen(true)}
      onOpenTrustTransparency={() => setIsTrustTransparencyOpen(true)}
      currentLanguage={currentLanguage}
      onSelectLanguage={handleSelectLanguage}
      aiVoiceGuide={aiVoiceGuide}
      onToggleAiVoiceGuide={handleToggleAiVoiceGuide}
      accessibility={accessibilityPrefs}
      onUpdateAccessibility={updateAccessibility}
    >
      {(isMapsQuotaExceeded || isMapsAuthError) && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2 text-xs md:text-sm sticky top-0 z-50 shadow-sm flex items-center justify-center gap-3">
          <span>
            {isMapsQuotaExceeded ? (
              <>
                Google Maps Platform quota reached. If you are the app owner, visit{' '}
                <a
                  href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline font-semibold text-amber-950 hover:text-amber-800"
                >
                  maps developer site
                </a>{' '}
                for instructions to update your account. Interactive fallback maps remain active.
              </>
            ) : (
              'Google Maps API key authorization failed — interactive fallback maps are active.'
            )}
          </span>
          <button
            type="button"
            onClick={() => {
              setIsMapsQuotaExceeded(false);
              setIsMapsAuthError(false);
            }}
            className="px-2 py-0.5 rounded-md bg-amber-200/70 hover:bg-amber-300 text-amber-950 text-[11px] font-bold cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}
      {activeView === 'home' && renderHome()}

      {/* Worker 0% Cut Wallet View */}
      {activeView === 'worker-wallet' && (
        <WorkerWalletView 
          worker={workers[0]}
          onOpenSubscriptionModal={() => setIsWorkerSubModalOpen(true)}
          onBackToHub={() => setActiveView('home')}
        />
      )}

      {/* Google Map View */}
      {activeView === 'google-map' && (
        <LiveMapExplorer 
          workers={workers}
          jobs={jobs}
          role={role}
          customerLocation={customerLocation}
          onUpdateLocation={handleUpdateCustomerLocation}
          onSelectWorkerToBook={(w) => {
            setBookingTargetWorker(w);
            setBookingOpenBargain(false);
          }}
          activeBooking={activeBooking}
          onOpenLiveTracker={() => setIsLiveTrackerOpen(true)}
          onOpenCouponCorner={() => setIsCouponCornerOpen(true)}
          onAcceptJobFromMap={handleAcceptJob}
          onAcceptBookingFromMap={handleAcceptBookingFromMap}
        />
      )}

      {/* Monthly Report Statement View */}
      {activeView === 'monthly-report' && (
        <div className="p-4 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-black text-gray-900">Monthly Report Statement</h2>
              <p className="text-xs text-gray-500">Tax-ready earnings, 0% commission certificate & jobs ledger</p>
            </div>
            <button 
              onClick={() => setActiveView('profile')}
              className="px-3 py-1.5 bg-gray-100 rounded-xl text-xs font-bold text-gray-700"
            >
              Back
            </button>
          </div>
          <button
            onClick={() => setIsMonthlyStatementOpen(true)}
            className="w-full py-4 bg-[#0F172A] text-white rounded-2xl font-black uppercase text-xs tracking-wider shadow-lg flex items-center justify-center gap-2 cursor-pointer active:scale-98 transition-all"
          >
            <FileText size={16} className="text-amber-400" /> Open Full Monthly Statement
          </button>
        </div>
      )}

      {/* Offers / Coupon Corner View */}
      {activeView === 'coupon-corner' && (
        <div className="p-4 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-black text-gray-900">Saarthi Offers &amp; Coupon Corner</h2>
              <p className="text-xs text-gray-500">Active promo codes &amp; fee waivers for home repairs and crafts</p>
            </div>
            <button
              type="button"
              onClick={() => setActiveView('home')}
              className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 rounded-xl text-xs font-bold text-gray-700 cursor-pointer"
            >
              Back
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {[
              { code: 'FIRST50', title: 'Flat ₹100 Off First Service', desc: 'Valid on bookings above ₹450' },
              { code: 'FEEFREE50', title: '100% Platform Fee Waived', desc: 'Save ₹50 convenience fee today' },
              { code: 'SWACHH25', title: 'Green Swachhata Rebate ₹75', desc: 'Eco waste segregation bonus' },
              { code: 'DESI20', title: '20% Off Local Artisans', desc: 'Up to ₹150 instant savings' },
              { code: 'QUICKFIX', title: 'Emergency Rapid Voucher', desc: 'Flat ₹60 off urgent dispatch' }
            ].map((cp) => (
              <div key={cp.code} className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs flex flex-col justify-between gap-3">
                <div>
                  <span className="inline-block px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 font-mono text-[11px] font-black">
                    {cp.code}
                  </span>
                  <h3 className="text-sm font-bold text-slate-900 mt-1.5">{cp.title}</h3>
                  <p className="text-xs text-slate-500 mt-0.5">{cp.desc}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(cp.code);
                    handleSendSystemNotification('Promo Code Copied', `Use "${cp.code}" at checkout.`);
                  }}
                  className="py-2 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
                >
                  Copy Code ({cp.code})
                </button>
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setIsCouponCornerOpen(true)}
            className="w-full py-4 bg-gradient-to-r from-amber-500 to-orange-600 text-white rounded-2xl font-black uppercase text-xs tracking-wider shadow-lg flex items-center justify-center gap-2 cursor-pointer"
          >
            <Gift size={16} /> Open Full Coupon Drawer &amp; Scratch Cards
          </button>
        </div>
      )}

      {activeView === 'jobs' && (() => {
        const getJobDistanceKm = (j: Job): number => {
          if (j.coordinates) {
            return calculateDistanceKm(customerLocation.lat, customerLocation.lng, j.coordinates.lat, j.coordinates.lng);
          }
          return 1.8;
        };

        const emergencyJobsCount = jobs.filter(j => j.isEmergency).length;
        const standardJobsCount = jobs.filter(j => !j.isEmergency).length;

        const displayedJobs = jobs
          .filter(j => {
            if (jobFilterMode === 'emergency') return j.isEmergency;
            if (jobFilterMode === 'standard') return !j.isEmergency;
            return true;
          })
          .sort((a, b) => {
            const urgencyDiff = Number(Boolean(b.isEmergency)) - Number(Boolean(a.isEmergency));
            if (urgencyDiff !== 0) return urgencyDiff;
            if (isSortByProximity) {
              return getJobDistanceKm(a) - getJobDistanceKm(b);
            }
            return 0;
          });

        const emergencyJobs = displayedJobs.filter(j => j.isEmergency);
        const standardJobs = displayedJobs.filter(j => !j.isEmergency);

        const renderJobsViewCard = (job: Job) => (
          <JobCard
            key={job.id}
            job={job}
            distanceKm={getJobDistanceKm(job)}
            isWorker={role === 'worker'}
            onSelect={() => setSelectedChat({ name: role === 'worker' ? job.customerName : 'Assigned Worker', isCall: false })}
            onCallJobParty={(j) => handleStartLiveCall(role === 'worker' ? (j.customerName || 'Customer') : (j.promateName || 'Promate Pro'), role === 'worker' ? 'customer' : 'promate', j.customerPhone || '+91 98201 11223', 'audio')}
            onNavigateWorkSite={handleWorkerNavigateToJob}
            onOpenWalletQr={() => setActiveView('worker-wallet')}
            onToggleStatus={handleToggleJobStatus}
            onReportIssue={handleReportJobIssue}
            onSiteVerified={handleSiteVerified}
            onPaymentReceived={handleJobPaymentReceived}
            onPaymentMarked={handleJobPaymentMarked}
            onRemindCustomer={handleJobCustomerReminded}
            onAcceptJob={handleAcceptJob}
            workerName={userName || 'Saarthi Artisan'}
          />
        );

        return (
          <div className="p-4 space-y-4 pb-20">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-black text-gray-900">{role === 'worker' ? 'Available Gigs & Direct Jobs' : 'Your Bookings & Requests'}</h2>
                <p className="text-xs text-gray-500 font-bold uppercase tracking-widest mt-0.5">Active in {customerLocation.area || 'Mumbai'}</p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleGetNearbyJobsVoiceCommand({ speak: true, navigateToJobs: false })}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 shadow-md active:scale-95 transition-all cursor-pointer"
                >
                  <Volume2 size={14} />
                  <span>Get Nearby Jobs (5km)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowPostModal(true)}
                  className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 shadow-md active:scale-95 transition-all cursor-pointer"
                >
                  <Plus size={14} />
                  <span>Post Gig</span>
                </button>
              </div>
            </div>

            {voiceSuggestedPrimaryJob && (
              <div className="rounded-2xl border-2 border-emerald-500/70 bg-gradient-to-br from-emerald-50 via-white to-teal-50/70 p-4 shadow-sm space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                      <MapPin size={11} />
                      Primary Nearest Task (GPS {voiceSuggestedPrimaryJob.distanceKm.toFixed(1)} km)
                    </span>
                    <h3 className="text-sm font-black text-slate-900 mt-1">
                      {voiceSuggestedPrimaryJob.primaryJob.title}
                    </h3>
                    <p className="text-xs text-slate-600">
                      {voiceSuggestedPrimaryJob.primaryJob.location} · ₹{voiceSuggestedPrimaryJob.primaryJob.price}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleGetNearbyJobsVoiceCommand({ speak: true, navigateToJobs: false })}
                      className="px-2.5 py-1.5 rounded-xl bg-slate-900 text-white text-[10px] font-bold uppercase flex items-center gap-1 cursor-pointer"
                    >
                      <Volume2 size={12} /> Read Top 3
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAcceptJob(voiceSuggestedPrimaryJob.primaryJob)}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-black uppercase cursor-pointer"
                    >
                      Accept Primary
                    </button>
                    <button
                      type="button"
                      onClick={() => setVoiceSuggestedPrimaryJob(null)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
                      aria-label="Dismiss suggested job"
                    >
                      <X size={14} />
                    </button>
                  </div>
                </div>
                {voiceSuggestedPrimaryJob.within5KmTop3.length > 0 && (
                  <div className="grid sm:grid-cols-3 gap-2 pt-2 border-t border-emerald-200/70">
                    {voiceSuggestedPrimaryJob.within5KmTop3.map((item, idx) => (
                      <div key={item.job.id} className="bg-white rounded-xl p-2.5 border border-emerald-100 flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <span className="text-[10px] font-black text-emerald-700 uppercase">#{idx + 1} · {item.distanceKm.toFixed(1)} km</span>
                          <p className="font-bold text-slate-900 truncate">{item.job.title}</p>
                          <p className="text-[10px] text-slate-500 truncate">₹{item.job.price} · {item.job.location}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleAcceptJob(item.job)}
                          className="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold cursor-pointer shrink-0"
                        >
                          Go
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* REAL-TIME FILTER PILLS & SORT BY PROXIMITY TOOLBAR */}
            <div className="bg-white p-3 sm:p-3.5 rounded-2xl border border-slate-200/90 shadow-xs space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                {/* Filter Pills */}
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setJobFilterMode('all')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      jobFilterMode === 'all'
                        ? 'bg-white text-slate-900 shadow-xs font-extrabold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {t.all} ({jobs.length})
                  </button>

                  <button
                    type="button"
                    onClick={() => setJobFilterMode('emergency')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer ${
                      jobFilterMode === 'emergency'
                        ? 'bg-rose-600 text-white shadow-xs font-extrabold'
                        : 'text-rose-700 hover:bg-rose-50'
                    }`}
                  >
                    <AlertTriangle size={12} />
                    <span>{t.emergency} ({emergencyJobsCount})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setJobFilterMode('standard')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer ${
                      jobFilterMode === 'standard'
                        ? 'bg-blue-600 text-white shadow-xs font-extrabold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Zap size={12} />
                    <span>{t.standard} ({standardJobsCount})</span>
                  </button>
                </div>

                {/* Sort by Proximity Button */}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setIsSortByProximity(prev => !prev)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer shadow-xs active:scale-95 border ${
                      isSortByProximity
                        ? 'bg-emerald-600 border-emerald-500 text-white ring-2 ring-emerald-200'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                    title="Sort jobs by nearest distance to your saved customer GPS coordinates"
                  >
                    <MapPin size={13} className={isSortByProximity ? 'text-white' : 'text-blue-600'} />
                    <span>{isSortByProximity ? t.sortedByProximity : t.sortByProximity}</span>
                  </button>

                  <button
                    type="button"
                    onClick={async () => {
                      setIsLocatingGPS(true);
                      try {
                        const live = await getLiveGPSLocation();
                        handleUpdateCustomerLocation(live);
                      } catch (e) {
                        console.warn(e);
                      } finally {
                        setIsLocatingGPS(false);
                      }
                    }}
                    className="p-1.5 text-slate-500 hover:text-blue-600 rounded-xl border border-slate-200 hover:border-blue-300 transition-all cursor-pointer"
                    title="Recalculate customer GPS location"
                  >
                    <Compass size={14} className={isLocatingGPS ? 'animate-spin text-blue-600' : ''} />
                  </button>
                </div>
              </div>

              {/* Active Proximity Context Banner */}
              {isSortByProximity && (
                <div className="bg-emerald-50 text-emerald-900 px-3 py-1.5 rounded-xl text-[11px] font-medium border border-emerald-200/80 flex items-center justify-between">
                  <div className="flex items-center gap-1.5 truncate">
                    <Navigation size={12} className="text-emerald-600 rotate-45 flex-shrink-0" />
                    <span className="truncate">Recalculated nearest to: <strong>{customerLocation.area || 'Current GPS'}</strong></span>
                  </div>
                  <span className="font-extrabold text-[10px] text-emerald-700 uppercase tracking-wider flex-shrink-0">Nearest First</span>
                </div>
              )}
            </div>

            {/* Active In-Progress Booking Card for Customer with Live Tracking & Cancel Booking */}
            {role === 'customer' && activeBooking && (
              <div className="bg-gradient-to-r from-slate-950 via-slate-900 to-indigo-950 text-white rounded-3xl p-5 shadow-xl border-2 border-amber-400 space-y-4 animate-in fade-in">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <img 
                      src={activeBooking.worker.photoUrl} 
                      alt={activeBooking.worker.name} 
                      className="w-14 h-14 rounded-2xl object-cover border-2 border-amber-400 shadow-md flex-shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="bg-amber-400 text-slate-950 text-[10px] font-black uppercase px-2 py-0.5 rounded-full flex-shrink-0">
                          En Route • ~{activeBooking.etaMinutes} mins
                        </span>
                        <span className="text-slate-400 text-xs font-mono truncate">#{activeBooking.id}</span>
                      </div>
                      <h3 className="text-base font-extrabold text-white mt-1 truncate">
                        {activeBooking.serviceTitle || activeBooking.serviceCategory}
                      </h3>
                      <p className="text-xs text-slate-300">
                        Assigned Pro: <strong className="text-white">{activeBooking.worker.name}</strong> • ₹{activeBooking.finalPrice}
                      </p>
                    </div>
                  </div>

                  <div className="bg-white/10 px-3 py-1.5 rounded-xl border border-white/10 text-right flex-shrink-0">
                    <span className="text-[9px] uppercase tracking-wider text-slate-400 block font-bold">Start OTP</span>
                    <span className="font-mono font-black text-amber-300 text-sm tracking-widest">{activeBooking.otpStartCode}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1 border-t border-white/10 flex-wrap sm:flex-nowrap">
                  <button
                    type="button"
                    onClick={() => setIsLiveTrackerOpen(true)}
                    className="flex-1 min-w-[120px] py-2.5 px-3 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl font-black text-xs uppercase tracking-wider shadow flex items-center justify-center gap-1.5 transition-all cursor-pointer active:scale-95"
                  >
                    <Navigation size={14} />
                    <span>Track Live GPS</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setBillModalBooking(activeBooking)}
                    className="py-2.5 px-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl font-black text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                    title="Open Official Service Bill & Refund Options"
                  >
                    <Receipt size={14} />
                    <span>Bill & Refund</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStartLiveCall(activeBooking.worker.name, 'promate', activeBooking.worker.googleEmail ? '+91 98201 11223' : undefined, 'audio')}
                    className="py-2.5 px-3.5 bg-white/10 hover:bg-white/20 text-white rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                  >
                    <Phone size={14} />
                    <span>Call</span>
                  </button>
                  {pendingCancelConfirmId === activeBooking.id ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleCancelActiveBooking('Cancelled by customer (₹0 penalty)')}
                        className="py-2.5 px-3.5 bg-rose-600 hover:bg-rose-500 text-white rounded-xl font-black text-xs cursor-pointer"
                      >
                        Confirm Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingCancelConfirmId(null)}
                        className="py-2.5 px-3 bg-white/15 hover:bg-white/25 text-white rounded-xl font-bold text-xs cursor-pointer"
                      >
                        Keep
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setPendingCancelConfirmId(activeBooking.id)}
                      className="py-2.5 px-3.5 bg-rose-600/30 hover:bg-rose-600 text-rose-200 hover:text-white border border-rose-500/40 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                      title="Cancel Active Booking"
                    >
                      <XCircle size={14} />
                      <span>Cancel Booking</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Empty state if filter yields 0 jobs */}
            {displayedJobs.length === 0 ? (
              <div className="bg-slate-50 border border-dashed border-slate-300 rounded-3xl p-8 text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-slate-200/60 text-slate-500 flex items-center justify-center mx-auto">
                  <Briefcase size={22} />
                </div>
                <h4 className="text-sm font-extrabold text-slate-800">
                  No {jobFilterMode} gigs found in this area
                </h4>
                <p className="text-xs text-slate-500 max-w-xs mx-auto">
                  Switch filter to 'All' or post a new direct service request without any platform fee.
                </p>
                <button
                  type="button"
                  onClick={() => setJobFilterMode('all')}
                  className="px-4 py-2 bg-slate-900 text-white text-xs font-bold rounded-xl shadow-xs"
                >
                  View All Gigs
                </button>
              </div>
            ) : (
              <div className="space-y-5">
                {emergencyJobs.length > 0 && (
                  <section
                    aria-label="Emergency Priority Jobs"
                    className="relative overflow-hidden rounded-3xl border-2 border-rose-500 bg-gradient-to-br from-rose-50/90 via-white to-red-50/60 p-3.5 sm:p-4 shadow-md"
                  >
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 bg-rose-500/[0.04] motion-safe:animate-pulse"
                    />
                    <div className="relative z-10 space-y-3">
                      <div className="flex items-center justify-between gap-2 pb-2 border-b border-rose-200/80">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-7 h-7 rounded-xl bg-rose-600 text-white flex items-center justify-center flex-shrink-0 shadow-xs">
                            <AlertTriangle size={14} />
                          </span>
                          <div className="min-w-0">
                            <h3 className="text-xs font-black uppercase tracking-wider text-rose-950 truncate">
                              Emergency Priority Jobs ({emergencyJobs.length})
                            </h3>
                            <p className="text-[11px] font-medium text-rose-700 truncate">
                              Dispatched first · High urgency response
                            </p>
                          </div>
                        </div>
                        <span className="text-[10px] font-black uppercase tracking-wider text-rose-700 whitespace-nowrap">
                          Priority Tier
                        </span>
                      </div>

                      <div className="space-y-3">
                        {emergencyJobs.map(renderJobsViewCard)}
                      </div>
                    </div>
                  </section>
                )}

                {standardJobs.length > 0 && (
                  <section aria-label="Standard Service Gigs" className="space-y-3">
                    <div className="flex items-center justify-between pt-1 border-t border-slate-200/70">
                      <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600">
                        Standard Service Gigs ({standardJobs.length})
                      </h3>
                      <span className="text-[11px] text-slate-500 font-medium">
                        {isSortByProximity ? 'Sorted by nearest distance' : 'Regular schedule'}
                      </span>
                    </div>
                    <div className="space-y-3.5">
                      {standardJobs.map(renderJobsViewCard)}
                    </div>
                  </section>
                )}
              </div>
            )}
          </div>
        );
      })()}

      {activeView === 'kala-bazaar' && (
        <Suspense fallback={<div className="p-10 text-center text-sm text-slate-500">Loading Saarthi Kalaa Bazaar...</div>}>
          <KalaBazaarHub
            currentUserUid={firebaseUserUid}
            currentUserName={userName}
            userCity={customerLocation.city}
            userRole={role}
            isAuthenticated={Boolean(firebaseUserUid)}
            onRequireLogin={() => setIsAuthenticated(false)}
            onNavigateSchemes={() => setActiveView('govt-schemes')}
            bookingHistory={bookingHistory}
            onOpenBillForBooking={(bk) => setBillModalBooking(bk)}
            onOrdersUpdated={(orders) => setKalaOrders(orders)}
            initialTab={kalaInitialTab}
            initialSelectedOrderId={kalaInitialOrderId}
          />
        </Suspense>
      )}

      {activeView === 'repair-hub' && (
        <Suspense fallback={<div className="p-10 text-center text-sm text-slate-500">Loading Repair & Reuse Hub...</div>}>
          <RepairReuseHub
            currentUserUid={firebaseUserUid}
            currentRole={role}
            userCity={customerLocation.city}
            isAuthenticated={Boolean(firebaseUserUid)}
            onRequireLogin={() => setIsAuthenticated(false)}
          />
        </Suspense>
      )}

      {activeView === 'govt-schemes' && (
        <Suspense fallback={<div className="p-10 text-center text-sm text-slate-500">Loading Government Scheme Navigator...</div>}>
          <GovtSchemeNavigator />
        </Suspense>
      )}

      {activeView === 'community' && <Circle />}
      {activeView === 'sos' && renderSOS()}
      {activeView === 'profile' && renderProfile()}
      {activeView === 'support' && <SupportView />}

      {/* AI Mitra Chat with Multi-turn Memory, Languages and GPS */}
      {activeView === 'ai-chat' && (
        <AIChatView 
          onBack={() => setActiveView('home')} 
          customerLocation={customerLocation}
          onUpdateLocation={handleUpdateCustomerLocation}
          onOpenMap={() => setActiveView('google-map')}
          currentLanguage={currentLanguage}
          onSelectLanguage={handleSelectLanguage}
        />
      )}

      {activeView === 'creative-hub' && <CreativeHub onBack={() => setActiveView('home')} />}
      {activeView === 'live-voice' && (
        <LiveVoiceSession
          onBack={() => setActiveView('home')}
          role={role}
          isWorkerOnline={isWorkerOnline}
          onToggleWorkerOnline={(next) => {
            const target = typeof next === 'boolean' ? next : !isWorkerOnline;
            setIsWorkerOnline(target);
            setWorkers(prev => prev.map((w, idx) => idx === 0 ? { ...w, isOnline: target } : w));
          }}
          availableJobs={jobs}
          onAcceptJob={handleAcceptJob}
          workerName={workers[0]?.name}
          workerSkills={workers[0]?.skills}
          availableWorkers={workers}
          customerLocation={customerLocation}
          onUpdateLocation={handleUpdateCustomerLocation}
          customerName={userName}
          activeBooking={activeBooking}
          selectedLanguage={currentLanguage}
          onSelectLanguage={handleSelectLanguage}
          onVoiceBookWorker={handleVoiceBookWorker}
          onGetNearbyJobs={handleGetNearbyJobsVoiceCommand}
          onExecuteVoiceCommand={handleExecuteVoiceCommand}
          onNavigateView={(view) => setActiveView(view as AppView)}
          onOpenBillForBooking={(bk) => {
            setActiveView('home');
            setBillModalBooking(bk);
          }}
        />
      )}

      {activeView === 'verification' && (
        <VerificationFlow 
          onComplete={() => setActiveView('profile')} 
          onSendSystemNotification={handleSendSystemNotification}
        />
      )}

      {activeView === 'otp-settings' && (
        <OtpSettingsView 
          onBack={() => setActiveView('profile')} 
          onSendTestOtpNotification={handleSendSystemNotification}
        />
      )}

      {activeView === 'id-card' && (() => {
        const canonicalPassportId = passportTargetWorkerId?.replace(/^w(\d+)$/i, '$1');
        const targetWorker =
          workers.find((w) => w.id === passportTargetWorkerId || w.id === canonicalPassportId) || workers[0];
        return (
          <div className="p-4 sm:p-6 h-full flex flex-col items-center gap-4 bg-gray-900/40 backdrop-blur-xl animate-in fade-in duration-500 overflow-y-auto pb-28">
            <DigitalIdentityCard
              worker={targetWorker}
              isOpen={true}
              isModal={false}
              canEditConsent={true}
            />
            <WorkerCard 
              worker={targetWorker} 
              isFullCard 
              onBook={(w, opts) => {
                setBookingTargetWorker(w);
                setBookingOpenBargain(Boolean(opts?.openBargain));
              }}
              onQuickBook={handleQuickBookWorker}
              onTriggerGoogleAuth={(w) => handleOpenGoogleAuth(w)}
              onUpdateWorkerReviews={handleUpdateWorkerReviews}
            />
            <button onClick={() => setActiveView('profile')} className="bg-white px-12 py-4 rounded-[1.25rem] font-black text-xs uppercase tracking-wider transition-all text-black shadow-lg cursor-pointer">Close Passport</button>
          </div>
        );
      })()}

      {selectedChat && (
        <div className="fixed inset-0 z-[100] bg-black/40 flex flex-col backdrop-blur-md">
          <div className="mt-auto h-full bg-white overflow-hidden shadow-2xl">
            <Chat 
              name={selectedChat.name} 
              initialCall={selectedChat.isCall} 
              onClose={() => setSelectedChat(null)} 
              onStartVoipCall={(callName, cType) => {
                setSelectedChat(null);
                handleStartLiveCall(callName, role === 'worker' ? 'customer' : 'promate', '+91 98201 11223', cType || 'audio');
              }}
            />
          </div>
        </div>
      )}

      {showPostModal && (
        <PostJobModal 
          onClose={() => setShowPostModal(false)}
          workers={workers}
          onSelectWorkerToBook={(targetWorker) => {
            setShowPostModal(false);
            setBookingTargetWorker(targetWorker);
            setBookingOpenBargain(false);
          }}
          onPost={(newJob) => {
            const jobWithId = { ...newJob, id: `j${Date.now()}`, customerName: userName || 'Anant S.', status: 'pending' };
            setJobs([jobWithId, ...jobs]);
            // Persist to real Firestore backend
            try {
              addDoc(collection(db, 'jobs'), {
                ...jobWithId,
                createdAt: new Date().toISOString()
              }).catch(err => console.warn('Firestore save job error:', err));
            } catch {}
            setShowPostModal(false);
            setActiveView('jobs');
            handleSendSystemNotification(
              'Custom Gig Broadcasted',
              `"${newJob.title}" posted at ₹${newJob.price}. Local pros are being notified.`
            );
          }}
        />
      )}

      {/* Global Google Identity Verification Modal */}
      <GoogleVerificationModal 
        isOpen={isGoogleModalOpen}
        onClose={() => setIsGoogleModalOpen(false)}
        onVerified={handleGoogleVerified}
        currentEmail={targetGoogleWorker?.googleEmail || userEmail || 'yourname@gmail.com'}
      />

      {/* Direct Instant Booking Modal */}
      {bookingTargetWorker && (
        <InstantBookingModal
          isOpen={!!bookingTargetWorker}
          onClose={() => {
            setBookingTargetWorker(null);
            setBookingOpenBargain(false);
          }}
          worker={bookingTargetWorker}
          customerLocation={customerLocation}
          onUpdateLocation={setCustomerLocation}
          onBookingConfirmed={handleBookingConfirmed}
          onOpenMapToCustomise={() => setActiveView('google-map')}
          onNavigateView={(view) => setActiveView(view)}
          initialOpenBargain={bookingOpenBargain}
          walletBalance={customerWallet.balanceInr}
        />
      )}

      {/* Live Worker Tracking Modal */}
      {activeBooking && isLiveTrackerOpen && (
        <LiveWorkerTrackerModal
          booking={activeBooking}
          onClose={() => setIsLiveTrackerOpen(false)}
          onCancelBooking={(id) => handleCancelActiveBooking()}
          onCallWorker={(name) => {
            setIsLiveTrackerOpen(false);
            handleStartLiveCall(name, 'promate', activeBooking.worker.googleEmail ? '+91 98201 11223' : undefined, 'audio');
          }}
          onChatWorker={(name) => {
            setIsLiveTrackerOpen(false);
            setSelectedChat({ name, isCall: false });
          }}
          onJobComplete={(b) => {
            setActiveBooking(null);
            setIsLiveTrackerOpen(false);
            handleSendSystemNotification(
              'Job Completed & Rated',
              `Service with ${b.worker.name} completed successfully. Total: ₹${b.finalPrice}`
            );
          }}
          onAddWorkReview={handleUpdateWorkerReviews}
          onNavigateView={(view) => setActiveView(view)}
          onOpenBill={(b) => {
            setIsLiveTrackerOpen(false);
            setBillModalBooking(b);
          }}
        />
      )}

      {/* Official Itemized Service Bill & Refund / Saarthi Wallet Modal */}
      <BookingBillModal
        isOpen={Boolean(billModalBooking)}
        onClose={() => setBillModalBooking(null)}
        booking={billModalBooking}
        walletBalance={customerWallet.balanceInr}
        onOpenTracker={
          billModalBooking && activeBooking && billModalBooking.id === activeBooking.id
            ? () => setIsLiveTrackerOpen(true)
            : undefined
        }
        onRefundCompleted={(updatedBooking, nextWalletState, refundRefId) => {
          setCustomerWallet(nextWalletState);
          setBillModalBooking(updatedBooking);
          setBookingHistory(upsertBookingHistory(updatedBooking));
          if (activeBooking && activeBooking.id === updatedBooking.id) {
            setActiveBooking(null);
          }
          setJobs(prev =>
            prev.map(j =>
              j.id === updatedBooking.id
                ? {
                    ...j,
                    status: 'cancelled',
                    attentionReason:
                      updatedBooking.refundMethod === 'saarthi_wallet'
                        ? `Refunded ₹${updatedBooking.refundAmountInr} to Saarthi Wallet (${refundRefId})`
                        : `Refunded ₹${updatedBooking.refundAmountInr} to Bank/UPI (${refundRefId})`
                  }
                : j
            )
          );
          handleSendSystemNotification(
            updatedBooking.refundMethod === 'saarthi_wallet'
              ? 'Saarthi Wallet Credited'
              : 'Bank / UPI Refund Initiated',
            updatedBooking.refundMethod === 'saarthi_wallet'
              ? `₹${updatedBooking.refundAmountInr} credited to your Saarthi Wallet (Ref: ${refundRefId}). Use it on your next booking!`
              : `₹${updatedBooking.refundAmountInr} refund initiated to ${updatedBooking.refundUpiId} (Ref: ${refundRefId}).`
          );
        }}
      />

      {/* Pro Skill Detector Modal */}
      <ProSkillDetectorModal
        isOpen={isProSkillDetectorOpen}
        onClose={() => setIsProSkillDetectorOpen(false)}
        promateName={role === 'worker' ? workers[0].name : userName}
        onSkillVerified={(badge) => {
          handleSendSystemNotification(
            'Pro Skill Verified!',
            `Badge awarded: ${badge.skillName} (${badge.score}% score) with GPS geotag proof.`
          );
        }}
      />

      {/* Optional National Skill Certification Certificate Modal */}
      <NationalSkillCertModal
        isOpen={isNationalSkillModalOpen}
        onClose={() => setIsNationalSkillModalOpen(false)}
        existingCert={workerSkillCert}
        onSaveCertificate={(cert) => {
          setWorkerSkillCert(cert);
          setWorkers((prev) =>
            prev.map((w, idx) => (idx === 0 ? { ...w, nationalSkillCert: cert || undefined } : w))
          );
          try {
            if (cert) {
              localStorage.setItem('saarthi_worker_skill_cert', JSON.stringify(cert));
              handleSendSystemNotification(
                'National Skill Certificate Saved (Optional)',
                `${cert.scheme}${cert.certificateNumber ? ` (${cert.certificateNumber})` : ''} linked to your Worker profile.`
              );
            } else {
              localStorage.removeItem('saarthi_worker_skill_cert');
            }
          } catch {}
        }}
      />

      {/* Edit Profile Modal for Custom Email & Phone */}
      {isEditProfileModalOpen && (
        <div className="fixed inset-0 z-[260] bg-black/75 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-sm w-full p-5 space-y-4 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="font-black text-sm uppercase text-slate-900 tracking-wider">
                Edit Your Account Details
              </h3>
              <button
                type="button"
                onClick={() => setIsEditProfileModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 font-bold text-lg"
              >
                &times;
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="space-y-1">
                <label className="font-bold text-slate-600 uppercase text-[10px]">Your Name:</label>
                <input
                  type="text"
                  value={editNameInput}
                  onChange={(e) => setEditNameInput(e.target.value)}
                  placeholder="Enter full name"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900 outline-none focus:border-teal-500"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-600 uppercase text-[10px]">Your Gmail Address:</label>
                <input
                  type="email"
                  value={editEmailInput}
                  onChange={(e) => setEditEmailInput(e.target.value)}
                  placeholder="e.g. yourname@gmail.com"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900 outline-none focus:border-teal-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-bold text-slate-600 uppercase text-[10px]">Your Mobile Number (+91):</label>
                <div className="flex gap-2">
                  <input
                    type="tel"
                    value={editPhoneInput}
                    onChange={(e) => {
                      const next = e.target.value.replace(/\D/g, '').slice(0, 10);
                      setEditPhoneInput(next);
                      setEditPhoneError(null);
                      setEditPhoneOtpSent(false);
                      setEditPhoneOtpPreview('');
                      setEditPhoneSandboxOtp(null);
                    }}
                    placeholder="10-digit mobile (6/7/8/9...)"
                    className="flex-1 p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900 outline-none focus:border-teal-500"
                  />
                  {editPhoneInput.trim() &&
                    validateIndianMobileNumber(editPhoneInput).isValid &&
                    !isPhoneVerifiedForNumber(editPhoneInput) && (
                      <button
                        type="button"
                        disabled={isEditPhoneOtpBusy}
                        onClick={async () => {
                          setEditPhoneError(null);
                          setIsEditPhoneOtpBusy(true);
                          try {
                            const resp = await requestPhoneOtp(editPhoneInput, 'sms');
                            setEditPhoneOtpSent(true);
                            setEditPhoneOtpCode('');
                            setEditPhoneSandboxOtp(resp.sandboxOtp || null);
                            setEditPhoneOtpPreview(resp.notice || `OTP sent via ${resp.mode}`);
                            handleSendSystemNotification(
                              `SMS • OTP to ${resp.formattedE164}`,
                              resp.sandboxOtp
                                ? `Your Saarthi verification OTP is ${resp.sandboxOtp}. Valid for 5 minutes.`
                                : 'A 6-digit verification code was dispatched to your mobile number.',
                              resp.sandboxOtp,
                              'sms'
                            );
                          } catch (err: any) {
                            setEditPhoneError(err?.message || 'Failed to send OTP.');
                          } finally {
                            setIsEditPhoneOtpBusy(false);
                          }
                        }}
                        className="px-3 py-2 bg-[#0B2447] text-white rounded-xl text-[10px] font-black uppercase cursor-pointer"
                      >
                        {isEditPhoneOtpBusy ? '...' : editPhoneOtpSent ? 'Resend' : 'Send OTP'}
                      </button>
                    )}
                </div>

                {editPhoneInput.trim() && !validateIndianMobileNumber(editPhoneInput).isValid && (
                  <p className="text-[11px] font-bold text-red-600">
                    {validateIndianMobileNumber(editPhoneInput).error}
                  </p>
                )}
                {editPhoneInput.trim() && isPhoneVerifiedForNumber(editPhoneInput) && (
                  <p className="text-[11px] font-bold text-emerald-700">
                    ✓ Mobile number verified via OTP
                  </p>
                )}
                {editPhoneError && (
                  <p className="text-[11px] font-bold text-red-600">{editPhoneError}</p>
                )}
                {editPhoneSandboxOtp && !isPhoneVerifiedForNumber(editPhoneInput) && (
                  <div className="bg-amber-50 border border-amber-300 rounded-xl p-2.5 flex items-center justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-wider text-amber-800 block">
                        Sandbox SMS Inbox
                      </span>
                      <span className="font-mono font-black text-base text-slate-900 tracking-widest">
                        {editPhoneSandboxOtp}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEditPhoneOtpCode(editPhoneSandboxOtp)}
                      className="px-2.5 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-black text-[10px] uppercase cursor-pointer"
                    >
                      Auto-Fill OTP
                    </button>
                  </div>
                )}
                {editPhoneOtpPreview && !isPhoneVerifiedForNumber(editPhoneInput) && (
                  <p className="text-[11px] font-bold text-blue-700 bg-blue-50 border border-blue-200 rounded-lg px-2.5 py-1.5">
                    {editPhoneOtpPreview}
                  </p>
                )}
                {editPhoneOtpSent && !isPhoneVerifiedForNumber(editPhoneInput) && (
                  <div className="flex gap-2">
                    <input
                      type="tel"
                      value={editPhoneOtpCode}
                      onChange={(e) => setEditPhoneOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="Enter 6-digit OTP"
                      className="flex-1 p-2 bg-white border border-blue-300 rounded-xl font-mono font-bold text-xs tracking-widest text-slate-900 outline-none"
                    />
                    <button
                      type="button"
                      disabled={editPhoneOtpCode.length !== 6 || isEditPhoneOtpBusy}
                      onClick={async () => {
                        setEditPhoneError(null);
                        setIsEditPhoneOtpBusy(true);
                        try {
                          const res = await verifyPhoneOtp(editPhoneInput, editPhoneOtpCode);
                          setEditPhoneInput(res.normalizedPhone);
                          setEditPhoneOtpSent(false);
                          setEditPhoneOtpPreview('');
                          setEditPhoneSandboxOtp(null);
                        } catch (err: any) {
                          setEditPhoneError(err?.message || 'Invalid OTP.');
                        } finally {
                          setIsEditPhoneOtpBusy(false);
                        }
                      }}
                      className="px-3 py-2 bg-emerald-600 text-white rounded-xl text-[10px] font-black uppercase disabled:opacity-40 cursor-pointer"
                    >
                      Verify OTP
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  const trimmedPhone = editPhoneInput.trim();
                  if (trimmedPhone) {
                    const phoneCheck = validateIndianMobileNumber(trimmedPhone);
                    if (!phoneCheck.isValid) {
                      setEditPhoneError(phoneCheck.error || 'Enter a valid 10-digit Indian mobile number.');
                      return;
                    }
                    if (!isPhoneVerifiedForNumber(phoneCheck.normalizedDigits)) {
                      setEditPhoneError('Verify your mobile number with the 6-digit OTP before saving.');
                      return;
                    }
                    localStorage.setItem('saarthi_user_phone', phoneCheck.normalizedDigits);
                    setUserPhone(phoneCheck.normalizedDigits);
                  }
                  if (editEmailInput.trim()) {
                    localStorage.setItem('saarthi_user_email', editEmailInput.trim());
                    setUserEmail(editEmailInput.trim());
                  }
                  if (editNameInput.trim()) {
                    localStorage.setItem('saarthi_user_name', editNameInput.trim());
                    setUserName(editNameInput.trim());
                  }
                  setIsEditProfileModalOpen(false);
                  handleSendSystemNotification('Profile Updated', 'Your verified mobile number and account details have been saved.');
                }}
                className="flex-1 py-2.5 bg-teal-600 hover:bg-teal-700 text-white rounded-xl font-black uppercase text-xs shadow-md transition-all cursor-pointer"
              >
                Save Details
              </button>
              <button
                type="button"
                onClick={() => setIsEditProfileModalOpen(false)}
                className="px-4 py-2.5 bg-slate-100 text-slate-700 rounded-xl font-bold text-xs cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Standalone Coupon Corner Modal */}
      <CouponCornerModal
        isOpen={isCouponCornerOpen}
        onClose={() => setIsCouponCornerOpen(false)}
        onApplyCoupon={(c) => {
          handleSendSystemNotification(
            'Coupon Copied',
            `Use code ${c.code} during checkout to save ${c.discountType === 'flat' ? '₹' + c.discountValue : c.discountValue + '%'}.`
          );
        }}
      />

      {/* Worker Subscription & Priority Listing Modal */}
      <WorkerSubscriptionModal
        isOpen={isWorkerSubModalOpen}
        onClose={() => setIsWorkerSubModalOpen(false)}
        worker={workers[0]}
        onUpdateWorkerSubscription={handleUpdateWorkerSubscription}
        onActivatePriorityListing={handleActivatePriorityListing}
      />

      {/* Platform Pricing & 0% Commission Transparency Modal */}
      <FeeTransparencyModal
        isOpen={isFeeTransparencyOpen}
        onClose={() => setIsFeeTransparencyOpen(false)}
        onOpenWorkerSubscription={() => setIsWorkerSubModalOpen(true)}
      />

      {/* Monthly Report Statement Modal */}
      <MonthlyReportStatementModal
        isOpen={isMonthlyStatementOpen}
        onClose={() => setIsMonthlyStatementOpen(false)}
        worker={workers[0]}
      />

      {/* Pro Availability Calendar & Shift Hours Modal */}
      <AvailabilityCalendarModal
        isOpen={isAvailabilityModalOpen}
        onClose={() => setIsAvailabilityModalOpen(false)}
        workerName={workers[0]?.name || 'Pro Worker'}
        initialSchedule={workers[0]?.availabilitySchedule}
        onSaveSchedule={handleSaveAvailabilitySchedule}
      />

      {/* Real WebRTC VoIP & Video Calling Modal */}
      {activeCallParams && activeCallParams.isOpen && (
        <ActiveCallModal
          isOpen={activeCallParams.isOpen}
          onClose={() => setActiveCallParams(null)}
          callerId={activeCallParams.callerId}
          callerName={activeCallParams.callerName}
          callerRole={activeCallParams.callerRole}
          receiverId={activeCallParams.receiverId}
          receiverName={activeCallParams.receiverName}
          receiverRole={activeCallParams.receiverRole}
          receiverPhone={activeCallParams.receiverPhone}
          initialCallType={activeCallParams.callType}
          onCallEnded={(durationSec) => {
            handleSendSystemNotification(
              'Call Ended',
              `Saarthi VoIP call with ${activeCallParams.receiverName} ended (${Math.floor(durationSec / 60)}m ${durationSec % 60}s). Encrypted end-to-end.`,
              undefined,
              'job'
            );
          }}
        />
      )}


      {/* Voice Command Legend Accessible Sliding Modal */}
      <VoiceCommandLegendModal
        isOpen={isVoiceLegendOpen}
        onClose={() => setIsVoiceLegendOpen(false)}
        onExecuteCommand={handleExecuteVoiceCommand}
        onStartVoiceAssistant={() => setActiveView('live-voice')}
      />

      <TrustTransparencyModal
        isOpen={isTrustTransparencyOpen}
        onClose={() => setIsTrustTransparencyOpen(false)}
        isAuthenticated={Boolean(firebaseUserUid)}
      />

      <ShareCredentialModal
        isOpen={!!profileSharePayload}
        onClose={() => setProfileSharePayload(null)}
        payload={profileSharePayload}
      />
    </Layout>
    <OfflineIndicator />
    </div>
    </ErrorBoundary>
  );
};

export default App;
