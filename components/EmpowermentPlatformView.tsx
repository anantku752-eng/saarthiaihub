import React, { useState, useEffect, useRef } from 'react';
import { 
  ShieldCheck, 
  MapPin, 
  Search, 
  Star, 
  AlertTriangle, 
  Activity, 
  Utensils, 
  Heart, 
  Navigation, 
  CheckCircle2, 
  Clock, 
  Zap, 
  Crown, 
  Tag, 
  Smartphone, 
  Bell, 
  Phone, 
  PhoneCall,
  Camera, 
  Eye, 
  Upload, 
  Calendar, 
  Users, 
  ArrowRight, 
  ArrowLeft,
  Home,
  ChevronRight, 
  X, 
  Filter, 
  Send, 
  RefreshCw, 
  FileText, 
  Sparkles,
  QrCode,
  IndianRupee,
  SlidersHorizontal,
  Flame,
  Building2,
  Stethoscope,
  Pill,
  Award,
  Droplets,
  Bug,
  AlertCircle,
  Check,
  Briefcase,
  User,
  Plus,
  Globe,
  Volume2,
  VolumeX,
  Mic,
  MicOff,
  MessageSquare,
  Languages,
  Share2,
  Instagram,
  Twitter,
  MessageCircle,
  Facebook,
  Linkedin,
  Edit3,
  ExternalLink,
  Truck,
  Radio,
  Play,
  Pause,
  RotateCcw,
  GraduationCap,
  Recycle,
  LayoutGrid,
  Store
} from 'lucide-react';
import { Worker, Job, DumpTruck, NationalSkillCertificate, UserLocation } from '../types';
import JobCard from './JobCard';
import SvgUpiQrCode from './SvgUpiQrCode';
import WorkerNutritionScreener from './WorkerNutritionScreener';
import CivicHazardMiniMap, { CivicHazardLocation, DEFAULT_HAZARDS } from './CivicHazardMiniMap';
import GoogleWorkspaceLiveMap from './GoogleWorkspaceLiveMap';
import { geminiService, ChatMessageContext } from '../services/geminiService';
import { soundService } from '../services/soundService';
import { hapticService } from '../services/hapticService';
import { PAN_INDIA_HYGIENE_WORKERS, PAN_INDIA_DUMP_TRUCKS } from '../services/indiaWorkersData';
import MultilingualAIAssistantModal from './MultilingualAIAssistantModal';
import GovtSwachhataReceiptModal from './GovtSwachhataReceiptModal';
import SwachhataSocialEscalationModal from './SwachhataSocialEscalationModal';
import LiveCameraModal from './LiveCameraModal';
import CivicHazardScannerModal from './CivicHazardScannerModal';
import CivicHazardTrendChart from './CivicHazardTrendChart';
import CivicHazardD3Heatmap from './CivicHazardD3Heatmap';
import SaarthiLogo from './SaarthiLogo';
import PersonalSkillCoachModule from './PersonalSkillCoachModule';
import WasteSegregationScannerModule from './WasteSegregationScannerModule';
import NationalSkillCertModal from './NationalSkillCertModal';
import { ShareCredentialModal } from './ShareCredentialModal';
import { apiFetch } from '../lib/firebase';
import { compressImageFile } from '../services/imageCompression';
import { getLiveGPSLocation, getSavedRealLocation, saveRealLocation } from '../services/locationService';
import { SharePayload, copyToClipboardReliable, tryNativeShare } from '../services/shareService';
import { getAppTranslations } from '../services/localizationService';
import { validateCoupon } from '../services/couponService';
import { GlobalLanguageSelector } from './GlobalLanguageSelector';

interface EmpowermentPlatformViewProps {
  onBackToMainApp?: () => void;
  initialMode?: 'customer' | 'worker';
  currentLanguage?: string;
  onSelectLanguage?: (lang: string) => void;
  aiVoiceGuide?: boolean;
  onToggleAiVoiceGuide?: (enabled: boolean) => void;
  customerLocation?: UserLocation;
  onUpdateLocation?: (loc: UserLocation) => void;
  onSendSystemNotification?: (title: string, body: string, otpCode?: string, type?: 'sms' | 'email' | 'job' | 'system' | 'alert') => void;
  onBookWorker?: (worker: Worker, options?: { openBargain?: boolean }) => void;
  onOpenKalaBazaar?: () => void;
  onOpenAccount?: () => void;
}

// Preset Hazard Images & Data for Column 2 (Civic Hygiene)
const PRESET_HAZARDS = [
  {
    id: 'hazard-power-grid',
    title: 'High-Voltage Power Transmission Arc & Insulator Breakdown',
    category: 'Electrical Power Grid & Transmission Hazard',
    riskLevel: 'High' as const,
    riskColor: 'bg-red-100 text-red-700 border-red-300',
    location: 'Mayur Vihar 400kV Grid Transmission Corridor, Delhi',
    pincode: '110091',
    gps: '28.6145° N, 77.2995° E',
    imageUrl: '/assets/aistudio/image_a615dfd7.png',
    description: 'High-voltage transmission tower dielectric insulator arcing and fire, posing acute electrocution and grid shutdown danger.'
  },
  {
    id: 'hazard-1',
    title: 'Stagnant Dirty Water & Mosquito Breeding Pool',
    category: 'Vector Disease Breeding Site / Stagnant Water',
    riskLevel: 'High' as const,
    riskColor: 'bg-red-100 text-red-700 border-red-300',
    location: 'Mayur Vihar Phase 1, Pocket 4, Drain Junction',
    pincode: '110091',
    gps: '28.6139° N, 77.2985° E',
    imageUrl: 'https://images.unsplash.com/photo-1541888946425-d0fbb186f5f8?w=500&auto=format&fit=crop&q=80',
    description: 'Deep puddle of dirty stagnant rainwater accumulating near local residential market, emitting foul odor and breeding vector mosquitoes.'
  },
  {
    id: 'hazard-2',
    title: 'Overflowing Municipal Garbage Dump',
    category: 'Solid Waste Decomposition & Biohazard',
    riskLevel: 'High' as const,
    riskColor: 'bg-red-100 text-red-700 border-red-300',
    location: 'Trilokpuri Block 18 Roadside Bin, Delhi',
    pincode: '110091',
    gps: '28.6085° N, 77.3042° E',
    imageUrl: 'https://images.unsplash.com/photo-1605600659908-0ef719419d41?w=500&auto=format&fit=crop&q=80',
    description: 'Overfilled municipal vat spilling plastic, rotting food waste onto sidewalk, blocking pedestrian path and attracting stray animals.'
  },
  {
    id: 'hazard-3',
    title: 'Blocked Drainage & Sludge Overflow',
    category: 'Stormwater Clogging & Sanitation Failure',
    riskLevel: 'Medium' as const,
    riskColor: 'bg-amber-100 text-amber-800 border-amber-300',
    location: 'Patparganj Industrial Area Road #2',
    pincode: '110092',
    gps: '28.6291° N, 77.3114° E',
    imageUrl: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=500&auto=format&fit=crop&q=80',
    description: 'Subterranean street drain choked with solid construction debris and silt, backing water into street side shops.'
  }
];

// Preset Worker Meals for Column 3 (Nutrition Screener)
const PRESET_MEALS = [
  {
    id: 'meal-1',
    name: 'Classic Standard Thali (Dal, Rice, 3 Roti, Aloo Sabzi)',
    calories: 680,
    calTarget: 2400,
    protein: 19,
    proteinTarget: 65,
    ironMg: 3.8,
    ironTarget: 17,
    imageUrl: 'https://images.unsplash.com/photo-1610057099443-fde8c4d50f91?w=500&auto=format&fit=crop&q=80',
    items: ['Boiled Rice (1 bowl)', 'Toor Dal (1 katori)', 'Whole Wheat Roti (3 pcs)', 'Spiced Aloo Gobhi'],
    recommendations: [
      { text: 'Add ₹5 Jaggery (Gur) for Iron boost & natural digestion', cost: '₹5', nutrient: 'Iron' },
      { text: 'Add ₹10 Sprouted Green Moong for +8g raw protein', cost: '₹10', nutrient: 'Protein' },
      { text: 'Squeeze half a fresh Lemon (Nimbu) for Vitamin C & Iron absorption', cost: '₹3', nutrient: 'Vitamin C' }
    ]
  },
  {
    id: 'meal-2',
    name: 'Egg Curry & Rice Meal (2 Boiled Eggs + Rice + Salad)',
    calories: 740,
    calTarget: 2400,
    protein: 29,
    proteinTarget: 65,
    ironMg: 5.2,
    ironTarget: 17,
    imageUrl: 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=500&auto=format&fit=crop&q=80',
    items: ['2 Whole Eggs in Onion-Tomato Gravy', 'Steamed White Rice (1.5 bowl)', 'Onion-Cucumber Kachumber'],
    recommendations: [
      { text: 'Add 1 glass of Buttermilk / Chaas for gut hydration & calcium', cost: '₹10', nutrient: 'Calcium' },
      { text: 'Include roasted chana (gram) for evening fiber intake', cost: '₹10', nutrient: 'Fiber' }
    ]
  },
  {
    id: 'meal-3',
    name: 'Khichdi & Roasted Papad Quick Lunch',
    calories: 520,
    calTarget: 2400,
    protein: 15,
    proteinTarget: 65,
    ironMg: 2.9,
    ironTarget: 17,
    imageUrl: 'https://images.unsplash.com/photo-1626777552726-4a6b54c97e46?w=500&auto=format&fit=crop&q=80',
    items: ['Moong Dal & Rice Khichdi', 'Ghee (1 tsp)', 'Roasted Urad Papad'],
    recommendations: [
      { text: 'Add 1 boiled egg or 50g roasted peanuts to reach daily protein', cost: '₹8', nutrient: 'Protein' },
      { text: 'Include drumstick / moringa leaves in khichdi for multivitamin supply', cost: '₹5', nutrient: 'Iron & Vit A' }
    ]
  }
];

// Healthcare Facilities in 110091 (Mayur Vihar / Trilokpuri)
const NEARBY_HEALTHCARE = [
  {
    id: 'phc-1',
    name: 'Jan Aushadhi Kendra #1084 (Generic Medicine)',
    type: 'Generic Pharmacy (PMBJP)',
    distance: '0.4 km',
    address: 'Near Metro Pillar 42, Mayur Vihar Phase 1, Delhi',
    savings: 'Save up to 85% on Essential Medicines',
    phone: '+91 11 2275 8891',
    timing: '8:00 AM - 9:00 PM'
  },
  {
    id: 'phc-2',
    name: 'Arogyadham',
    type: 'Primary Health Center (Free Consult & 212 Tests)',
    distance: '0.7 km',
    address: 'Pocket 1 DDA Community Center, Mayur Vihar',
    savings: '100% Free Blood Tests & Anemia Screening',
    phone: '+91 11 2271 0044',
    timing: '8:00 AM - 2:00 PM (Mon-Sat)'
  },
  {
    id: 'phc-3',
    name: 'Lal Bahadur Shastri Hospital (Govt)',
    type: 'District Civil Hospital',
    distance: '1.8 km',
    address: 'Khichripur, Near Kalyanpuri, Delhi 110091',
    savings: '24x7 Emergency & Specialized Trauma Care',
    phone: '+91 11 2277 4145',
    timing: 'Open 24 Hours'
  }
];

export const EmpowermentPlatformView: React.FC<EmpowermentPlatformViewProps> = ({
  onBackToMainApp,
  initialMode = 'customer',
  currentLanguage = 'English',
  onSelectLanguage,
  aiVoiceGuide = false,
  onToggleAiVoiceGuide,
  customerLocation,
  onUpdateLocation,
  onSendSystemNotification,
  onBookWorker,
  onOpenKalaBazaar,
  onOpenAccount
}) => {
  const t = getAppTranslations(currentLanguage);
  // Authentication Portal Landing state (default straight to 3-column dashboard when launched from authenticated app)
  const [isAuthenticatedView, setIsAuthenticatedView] = useState<boolean>(true);
  const [portalMode, setPortalMode] = useState<'customer' | 'worker'>(initialMode);
  const [shareModalPayload, setShareModalPayload] = useState<SharePayload | null>(null);

  useEffect(() => {
    setPortalMode(initialMode);
  }, [initialMode]);

  const toFullWorker = (w: any): Worker => {
    const rawSkills = Array.isArray(w?.skills) && w.skills.length > 0
      ? w.skills
      : [w?.trade || w?.category || 'General Service'];
    return {
      id: String(w?.id || `emp-w-${Date.now()}`),
      name: String(w?.name || 'Verified Artisan'),
      skills: rawSkills,
      rating: Number(w?.rating) || 4.8,
      basePrice: Number(w?.basePrice) || 450,
      city: String(w?.city || activeLocation.split(',')[0] || 'Delhi'),
      distance: Number(w?.distance) || 0.9,
      verified: true,
      isOnline: true,
      aadhaarVerified: true,
      panVerified: true,
      digilockerVerified: true,
      emergencyCertified: true,
      photoUrl: String(w?.photoUrl || 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=400&h=400&fit=crop'),
      reviews: Array.isArray(w?.reviews) ? w.reviews : [],
      upiId: w?.upiId || 'saarthi.pro@okhdfcbank',
      googleVerified: true,
      lastWorkTitle: w?.lastWork || w?.lastWorkTitle,
      lastWorkPlace: activeLocation,
      location: w?.location || w?.coordinates || { lat: userCoords.lat, lng: userCoords.lng },
      isPriorityListing: Boolean(w?.isPriority)
    };
  };
  const [activeEmpowermentTab, setActiveEmpowermentTab] = useState<'dashboard' | 'skill-coach' | 'waste-scanner'>('dashboard');
  const [activeLocation, setActiveLocation] = useState<string>(
    customerLocation?.area
      ? `${customerLocation.area}, ${customerLocation.city || 'India'}`
      : 'Mayur Vihar, Delhi 110091'
  );
  const [isEditingLocation, setIsEditingLocation] = useState<boolean>(false);
  const [tempLocationInput, setTempLocationInput] = useState<string>(activeLocation);

  // Emergency SOS state
  const [sosActive, setSosActive] = useState<boolean>(false);
  const [sosCountdown, setSosCountdown] = useState<number>(5);
  const [sosDispatched, setSosDispatched] = useState<boolean>(false);
  const [sosType, setSosType] = useState<'artisan' | 'hygiene'>('artisan');
  const [sosTicketId, setSosTicketId] = useState<string>('SWACHH-SOS-88219');

  // Worker-Specific States
  const [workerJobStartOtpInput, setWorkerJobStartOtpInput] = useState<string>('');
  const [workerJobOtpVerified, setWorkerJobOtpVerified] = useState<boolean>(false);
  const [acceptedSanitationGigId, setAcceptedSanitationGigId] = useState<string | null>(null);
  const [sanitationCompletionPhoto, setSanitationCompletionPhoto] = useState<string | null>(null);
  const [sanitationPayoutReceived, setSanitationPayoutReceived] = useState<boolean>(false);
  const [sanitationPayoutAmount, setSanitationPayoutAmount] = useState<number>(650);
  const [workerSubModalOpen, setWorkerSubModalOpen] = useState<boolean>(false);
  const [isNationalSkillModalOpen, setIsNationalSkillModalOpen] = useState<boolean>(false);
  const [workerSkillCert, setWorkerSkillCert] = useState<NationalSkillCertificate | null>(() => {
    try {
      const saved = localStorage.getItem('saarthi_worker_skill_cert');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  // Customer Mode Column 3 States
  const [customerWaterTestResult, setCustomerWaterTestResult] = useState<'safe' | 'turbid' | 'chlorinated'>('safe');
  const [customerShowNutritionScreener, setCustomerShowNutritionScreener] = useState<boolean>(false);

  // ==========================================
  // MODULE 1 (COLUMN 1): MARKETPLACE STATE
  // ==========================================
  const [pincodeSearch, setPincodeSearch] = useState<string>('110091');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [subscriptionTier, setSubscriptionTier] = useState<'monthly' | 'daily'>('monthly');
  const [priorityBoostActive, setPriorityBoostActive] = useState<boolean>(true);
  const [couponCode, setCouponCode] = useState<string>('');
  const [appliedDiscount, setAppliedDiscount] = useState<number>(0);
  const [couponSuccessMsg, setCouponSuccessMsg] = useState<string | null>(null);

  // Bargaining & Booking Modal
  const [bargainModalOpen, setBargainModalOpen] = useState<boolean>(false);
  const [selectedWorkerForBargain, setSelectedWorkerForBargain] = useState<any>(null);
  const [customerOfferAmount, setCustomerOfferAmount] = useState<string>('400');
  const [agreedBargainPrice, setAgreedBargainPrice] = useState<number | null>(null);
  const [negotiationChat, setNegotiationChat] = useState<Array<{ sender: 'customer' | 'worker'; text: string; time: string }>>([]);
  const [isWorkerResponding, setIsWorkerResponding] = useState<boolean>(false);
  const [bookingConfirmed, setBookingConfirmed] = useState<boolean>(false);
  const [bookingOtp, setBookingOtp] = useState<string>('2693');
  const [showUpiQrModal, setShowUpiQrModal] = useState<boolean>(false);
  const [workProofPreview, setWorkProofPreview] = useState<boolean>(false);
  const [selectedReviewTags, setSelectedReviewTags] = useState<string[]>(['Punctual', 'High Quality']);
  const [ratingStars, setRatingStars] = useState<number>(5);
  const [reviewSubmitted, setReviewSubmitted] = useState<boolean>(false);

  // Workers list in Column 1 (Mayur Vihar 110091 Local Artisans)
  const [workersList, setWorkersList] = useState([
    {
      id: 'w-101',
      name: 'Arjun Deshmukh',
      trade: 'Plumbing & Water Systems',
      category: 'plumbing',
      distance: 0.8,
      rating: 4.8,
      reviewsCount: 64,
      basePrice: 450,
      photoUrl: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=400&h=400&fit=crop',
      upiId: 'arjun.pro@okhdfcbank',
      badges: ['Verified Govt ID', 'Safety Gear Certified', 'Aadhaar KYC'],
      isPriority: true,
      lastWork: 'Geyser line pressure fitting at Pocket 2',
      coordinates: { lat: 28.6129, lng: 77.2985 }
    },
    {
      id: 'w-102',
      name: 'Ramesh Verma',
      trade: 'Electrical & MCB Wiring',
      category: 'electrical',
      distance: 1.1,
      rating: 4.9,
      reviewsCount: 82,
      basePrice: 500,
      photoUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&h=400&fit=crop',
      upiId: 'ramesh.electric@okaxis',
      badges: ['Verified Govt ID', 'High Voltage Certified'],
      isPriority: false,
      lastWork: 'Short-circuit resolution at Phase 1 Market',
      coordinates: { lat: 28.6145, lng: 77.3012 }
    },
    {
      id: 'w-103',
      name: 'Sunil Kumar',
      trade: 'Sanitation & Drain Cleaning',
      category: 'sanitation',
      distance: 0.6,
      rating: 4.7,
      reviewsCount: 45,
      basePrice: 350,
      photoUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=400&h=400&fit=crop',
      upiId: 'sunil.clean@paytm',
      badges: ['Verified Govt ID', 'Protective Mask Certified'],
      isPriority: true,
      lastWork: 'Storm drain unclogging & silt clearance',
      coordinates: { lat: 28.6111, lng: 77.2954 }
    },
    {
      id: 'w-104',
      name: 'Deepak Sharma',
      trade: 'Carpentry & Woodwork',
      category: 'carpentry',
      distance: 0.9,
      rating: 4.8,
      reviewsCount: 57,
      basePrice: 450,
      photoUrl: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=400&h=400&fit=crop',
      upiId: 'deepak.carpenter@okicici',
      badges: ['Verified Govt ID', 'Furniture Expert', 'Aadhaar KYC'],
      isPriority: false,
      lastWork: 'Modular wardrobe hinge alignment at Pocket 1',
      coordinates: { lat: 28.6135, lng: 77.2970 }
    },
    {
      id: 'w-105',
      name: 'Rajesh Nair',
      trade: 'AC Deep Jet Servicing & Gas',
      category: 'ac',
      distance: 1.3,
      rating: 4.9,
      reviewsCount: 94,
      basePrice: 650,
      photoUrl: 'https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?w=400&h=400&fit=crop',
      upiId: 'rajesh.hvac@okhdfcbank',
      badges: ['Verified Govt ID', 'HVAC Certified', 'Gas Leak Safety'],
      isPriority: true,
      lastWork: 'Foam jet condenser servicing at Pocket 4 DDA Flats',
      coordinates: { lat: 28.6150, lng: 77.3030 }
    },
    {
      id: 'w-106',
      name: 'Mohammad Imran',
      trade: 'Painting & Seepage Waterproofing',
      category: 'painting',
      distance: 1.0,
      rating: 4.7,
      reviewsCount: 41,
      basePrice: 500,
      photoUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&h=400&fit=crop',
      upiId: 'imran.paint@paytm',
      badges: ['Verified Govt ID', 'Waterproof Tested'],
      isPriority: false,
      lastWork: 'Dampness anti-fungal primer coating',
      coordinates: { lat: 28.6120, lng: 77.2960 }
    },
    {
      id: 'w-107',
      name: 'Vikram Rathore',
      trade: 'Masonry & Tile Flooring Fix',
      category: 'masonry',
      distance: 1.4,
      rating: 4.8,
      reviewsCount: 68,
      basePrice: 550,
      photoUrl: 'https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?w=400&h=400&fit=crop',
      upiId: 'vikram.mason@sbi',
      badges: ['Verified Govt ID', 'Tile Leveling Certified'],
      isPriority: true,
      lastWork: 'Bathroom floor slope regrouting & tile fix',
      coordinates: { lat: 28.6160, lng: 77.3045 }
    },
    {
      id: 'w-108',
      name: 'Suresh Yadav',
      trade: 'Appliance & RO Water Repair',
      category: 'appliance',
      distance: 0.7,
      rating: 4.9,
      reviewsCount: 88,
      basePrice: 400,
      photoUrl: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=400&h=400&fit=crop',
      upiId: 'suresh.repair@okaxis',
      badges: ['Verified Govt ID', 'Circuit Board Tester', 'Aadhaar KYC'],
      isPriority: false,
      lastWork: 'Washing machine drain pump repair',
      coordinates: { lat: 28.6125, lng: 77.2990 }
    },
    {
      id: 'w-109',
      name: 'Anil Solanki',
      trade: 'Solar Inverter & Power Backup',
      category: 'electrical',
      distance: 1.5,
      rating: 4.8,
      reviewsCount: 52,
      basePrice: 600,
      photoUrl: 'https://images.unsplash.com/photo-1501196354995-cbb51c65aaea?w=400&h=400&fit=crop',
      upiId: 'anil.solar@okicici',
      badges: ['Verified Govt ID', 'Pure Sine Wave Specialist'],
      isPriority: false,
      lastWork: 'Tubular battery gravity test & inverter bypass',
      coordinates: { lat: 28.6140, lng: 77.3050 }
    },
    {
      id: 'w-110',
      name: 'Ravi Shankar',
      trade: 'Deep Sanitation & Sewer Jetting',
      category: 'sanitation',
      distance: 1.1,
      rating: 4.7,
      reviewsCount: 39,
      basePrice: 400,
      photoUrl: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=400&h=400&fit=crop',
      upiId: 'ravi.swachh@paytm',
      badges: ['Verified Govt ID', 'Super-Sucker Operator'],
      isPriority: true,
      lastWork: 'Chamber desilting & bleaching slurry spray',
      coordinates: { lat: 28.6115, lng: 77.3005 }
    },
    {
      id: 'w-111',
      name: 'Santosh Vishwakarma',
      trade: 'Modular Kitchen & Door Locks',
      category: 'carpentry',
      distance: 0.8,
      rating: 4.9,
      reviewsCount: 76,
      basePrice: 450,
      photoUrl: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?w=400&h=400&fit=crop',
      upiId: 'santosh.lock@okaxis',
      badges: ['Verified Govt ID', 'Godrej Certified', 'Aadhaar KYC'],
      isPriority: false,
      lastWork: 'High-security multi-lock cylinder installation',
      coordinates: { lat: 28.6132, lng: 77.2978 }
    },
    {
      id: 'w-112',
      name: 'Manoj Tiwari',
      trade: 'Emergency Pipe Leak & Overflows',
      category: 'plumbing',
      distance: 0.5,
      rating: 4.8,
      reviewsCount: 83,
      basePrice: 400,
      photoUrl: 'https://images.unsplash.com/photo-1566492031773-4f4e44671857?w=400&h=400&fit=crop',
      upiId: 'manoj.tiwari@okhdfcbank',
      badges: ['Verified Govt ID', 'Rapid 15-Min Response', 'Aadhaar KYC'],
      isPriority: true,
      lastWork: 'Stopcock valve burst emergency arrest',
      coordinates: { lat: 28.6127, lng: 77.2995 }
    }
  ]);

  // Scheduled Jobs in Column 1 (Demonstrating JobCard with automated 30-min reminder)
  const [scheduledJobs, setScheduledJobs] = useState<Job[]>([
    {
      id: 'job-rem-1',
      title: 'Main Pipeline Valve & Tap Fitting',
      description: 'Scheduled residential plumbing inspection and replacement of leaking control valve.',
      category: 'plumbing',
      status: 'assigned',
      isEmergency: false,
      location: 'Flat 304, Pocket 4, Mayur Vihar Phase 1, Delhi 110091',
      price: 450,
      customerName: 'Rohan Sharma',
      customerPhone: '+91 98112 44512'
    }
  ]);

  // ==========================================
  // MODULE 2 (COLUMN 2): CIVIC HYGIENE STATE
  // ==========================================
  const [hazardsList, setHazardsList] = useState<CivicHazardLocation[]>(DEFAULT_HAZARDS);
  const [selectedHazardId, setSelectedHazardId] = useState<string>(DEFAULT_HAZARDS[0].id);
  const [ticketId, setTicketId] = useState<string>(DEFAULT_HAZARDS[0].ticketId);
  const [currentEscalationDay, setCurrentEscalationDay] = useState<number>(DEFAULT_HAZARDS[0].escalationDay); // 0, 3, or 7
  const [isSanitationDispatched, setIsSanitationDispatched] = useState<boolean>(false);
  const [hazardDrawerOpen, setHazardDrawerOpen] = useState<boolean>(true);
  const [uploadedHazardPhoto, setUploadedHazardPhoto] = useState<string | null>(null);
  const [civicReports, setCivicReports] = useState<any[]>([]);
  const [civicBusyId, setCivicBusyId] = useState<string | null>(null);

  const loadCivicReports = async () => {
    try {
      const res = await fetch('/api/civic/reports');
      const data = await res.json();
      if (res.ok && Array.isArray(data.reports)) {
        setCivicReports(data.reports);
      }
    } catch {
      // non-fatal
    }
  };

  useEffect(() => {
    loadCivicReports();
  }, []);
  
  // Custom Hazard Creation / Pin Drop State
  const [isReportingNewHazard, setIsReportingNewHazard] = useState<boolean>(false);
  const [newHazardTitle, setNewHazardTitle] = useState<string>('');
  const [newHazardCategory, setNewHazardCategory] = useState<string>('Vector Disease Breeding Site / Stagnant Water');
  const [newHazardRisk, setNewHazardRisk] = useState<'High' | 'Medium' | 'Low'>('High');
  const [newHazardCustomLocation, setNewHazardCustomLocation] = useState<string>('Mayur Vihar Phase 1, Pocket 4, Drain Junction');
  const [newHazardDescription, setNewHazardDescription] = useState<string>('');

  // AI-Driven Image Analysis & User-Verified Re-Classification State
  const [reportPhoto, setReportPhoto] = useState<string | null>(null);
  const [isAiAnalyzingReportImage, setIsAiAnalyzingReportImage] = useState<boolean>(false);
  const [reportAiDiagnosis, setReportAiDiagnosis] = useState<{
    title: string;
    category: string;
    severity: 'High' | 'Medium' | 'Low';
    description: string;
    publicHealthRisk: string;
    recommendedDepartment: string;
    correctedByCitizen?: boolean;
  } | null>(null);
  const [showReportCorrectionDrawer, setShowReportCorrectionDrawer] = useState<boolean>(false);

  // Civic Hazard AI Scanner Modal & High Severity Alert State
  const [isHazardAiScannerOpen, setIsHazardAiScannerOpen] = useState<boolean>(false);
  const [recentHighSeverityAlert, setRecentHighSeverityAlert] = useState<{
    title: string;
    location: string;
    timestamp: string;
  } | null>(null);

  // Monitor incoming civic hazard data and trigger local browser push notification when marked as 'High Severity'
  const triggerHighSeverityPushNotification = (hazard: {
    title: string;
    category: string;
    location: string;
    severity?: string;
  }) => {
    // 1. Play alert sound
    soundService.playAlert?.();

    // 2. Trigger native local browser push Notification
    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'granted') {
        try {
          new Notification('🚨 HIGH SEVERITY CIVIC HAZARD DETECTED', {
            body: `${hazard.title} at ${hazard.location}. Nearby residents alerted within 1.5km radius!`,
            icon: '/assets/aistudio/image_64835a11.png',
            tag: `civic-hazard-alert-${Date.now()}`
          });
        } catch (err) {
          console.warn('Browser push notification error:', err);
        }
      } else if (Notification.permission !== 'denied') {
        Notification.requestPermission().then((perm) => {
          if (perm === 'granted') {
            try {
              new Notification('🚨 HIGH SEVERITY CIVIC HAZARD DETECTED', {
                body: `${hazard.title} at ${hazard.location}. Nearby residents alerted within 1.5km radius!`,
                icon: '/assets/aistudio/image_64835a11.png'
              });
            } catch (e) {}
          }
        });
      }
    }

    // 3. Trigger in-app system notification infrastructure
    onSendSystemNotification?.(
      `🚨 High Severity Civic Hazard: ${hazard.title}`,
      `Hazard flagged by AI Scanner at ${hazard.location}. Automated alert broadcast to nearby citizens & MCD Ward #44 Sanitation Division.`,
      undefined,
      'alert'
    );

    // 4. Update banner alert state
    setRecentHighSeverityAlert({
      title: hazard.title,
      location: hazard.location,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    });
  };

  // Monitor incoming civic hazard data changes
  const prevHazardCountRef = useRef<number>(DEFAULT_HAZARDS.length);
  useEffect(() => {
    if (hazardsList.length > prevHazardCountRef.current) {
      const newestHazard = hazardsList[0];
      if (newestHazard && (newestHazard.riskLevel === 'High' || (newestHazard as any).severity === 'High')) {
        triggerHighSeverityPushNotification({
          title: newestHazard.title,
          category: newestHazard.category,
          location: newestHazard.location,
          severity: 'High'
        });
      }
      prevHazardCountRef.current = hazardsList.length;
    }
  }, [hazardsList]);

  // Handler when Civic Hazard AI Scanner detects & auto-logs hazard
  const handleHazardDetectedFromScanner = (scanned: {
    title: string;
    category: string;
    severity: 'High' | 'Medium' | 'Low';
    description: string;
    publicHealthRisk: string;
    recommendedDepartment: string;
    photoUrl: string;
    payoutRupees: number;
    recommendedAction: string;
  }) => {
    const newTicket = `DEL-AI-${Math.floor(10000 + Math.random() * 90000)}`;
    const newId = `hazard-ai-${Date.now()}`;
    const offsetLat = (Math.random() - 0.5) * 0.012;
    const offsetLng = (Math.random() - 0.5) * 0.012;

    const newHazard: CivicHazardLocation = {
      id: newId,
      title: scanned.title,
      category: scanned.category,
      riskLevel: scanned.severity,
      lat: userCoords.lat + offsetLat,
      lng: userCoords.lng + offsetLng,
      location: activeLocation,
      pincode: customerLocation?.pincode || '110091',
      ticketId: newTicket,
      escalationDay: 0,
      imageUrl: scanned.photoUrl,
      payoutRupees: scanned.payoutRupees || 750,
      status: 'reported',
      reportedAt: 'Just Scanned by AI',
      vectorDiseaseRisk: scanned.publicHealthRisk
    };

    setHazardsList(prev => [newHazard, ...prev]);
    setSelectedHazardId(newId);
    setTicketId(newTicket);
    setCurrentEscalationDay(0);

    // If marked as High Severity, alert nearby users immediately
    if (scanned.severity === 'High') {
      triggerHighSeverityPushNotification({
        title: scanned.title,
        category: scanned.category,
        location: activeLocation,
        severity: scanned.severity
      });
    }

    setSwachhataGovtReceipt({
      ticketId: newTicket,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ', Today',
      title: scanned.title,
      location: activeLocation,
      gps: `${(userCoords.lat + offsetLat).toFixed(4)}° N, ${(userCoords.lng + offsetLng).toFixed(4)}° E`,
      ward: `${scanned.recommendedDepartment}, Municipal Ward`,
      photoUrl: scanned.photoUrl
    });
  };

  // Swachhata Citizen App & Government Dispatch State
  const [customerCivicTab, setCustomerCivicTab] = useState<'report_dispatch' | 'leaflet_map' | 'vector_radar' | 'water_quality'>('report_dispatch');
  const [swachhataGovtReceipt, setSwachhataGovtReceipt] = useState<{
    ticketId: string;
    timestamp: string;
    title: string;
    location: string;
    gps: string;
    ward: string;
    photoUrl: string;
  } | null>(null);

  // Multilingual AI Voice & Chat Assistant State
  const [showAiAssistantModal, setShowAiAssistantModal] = useState<boolean>(false);
  const [assistantLanguage, setAssistantLanguage] = useState<string>('Hinglish');
  const [assistantInput, setAssistantInput] = useState<string>('');
  const [assistantMessages, setAssistantMessages] = useState<Array<{ role: 'user' | 'model'; text: string; time: string }>>([
    {
      role: 'model',
      text: 'Namaste! Main aapka Swachhata aur Nutrition AI Mitra hoon. Aap mujhse kisi bhi Indian language (Hindi, Hinglish, Bengali, Marathi, Tamil, Telugu, Gujarati etc.) mein pooch sakte hain - kachre/gandagi ki photo khinch kar government ko complaint kaise bhejein, ya apni thali ka calorie count aur daily diet chart kaise banayein!',
      time: 'Just now'
    }
  ]);
  const [isAssistantThinking, setIsAssistantThinking] = useState<boolean>(false);
  const [isSpeakingAloud, setIsSpeakingAloud] = useState<boolean>(false);
  const [isListeningVoice, setIsListeningVoice] = useState<boolean>(false);

  // Send Photo & Location to Municipal Government (MCD / Ward Inspector)
  const handleSendToGovernment = (
    title: string,
    category: string,
    risk: 'High' | 'Medium' | 'Low',
    locationStr: string,
    photoUrl?: string
  ) => {
    const newTicket = `DEL-2026-${Math.floor(10000 + Math.random() * 90000)}`;
    const newId = `hazard-${Date.now()}`;
    const offsetLat = (Math.random() - 0.5) * 0.015;
    const offsetLng = (Math.random() - 0.5) * 0.015;
    const photo = photoUrl || uploadedHazardPhoto || 'https://images.unsplash.com/photo-1541888946425-d0fbb186f5f8?w=500&auto=format&fit=crop&q=80';
    const loc = locationStr || activeLocation;

    const newHazard: CivicHazardLocation = {
      id: newId,
      title: title || 'Reported Local Civic Hazard',
      category: category || 'Solid Waste & Sanitation Failure',
      riskLevel: risk,
      lat: userCoords.lat + offsetLat,
      lng: userCoords.lng + offsetLng,
      location: loc,
      pincode: customerLocation?.pincode || '110091',
      ticketId: newTicket,
      escalationDay: 0,
      imageUrl: photo,
      payoutRupees: risk === 'High' ? 750 : 550,
      status: 'reported',
      reportedAt: 'Just Filed to Govt',
      vectorDiseaseRisk: `${risk} Risk Biohazard`
    };

    setHazardsList(prev => [newHazard, ...prev]);
    setSelectedHazardId(newId);
    setTicketId(newTicket);
    setCurrentEscalationDay(0);
    setIsReportingNewHazard(false);

    setSwachhataGovtReceipt({
      ticketId: newTicket,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ', Today',
      title: title || 'Reported Local Civic Hazard',
      location: loc,
      gps: `28.${Math.floor(6000 + Math.random()*200)}° N, 77.${Math.floor(2900 + Math.random()*200)}° E`,
      ward: 'Ward #44 Sanitation Division, MCD East Delhi',
      photoUrl: photo
    });
  };

  // Assistant Messaging
  const handleSendAssistantMessage = async (customMessage?: string) => {
    const textToSend = customMessage || assistantInput.trim();
    if (!textToSend || isAssistantThinking) return;

    const userEntry = {
      role: 'user' as const,
      text: textToSend,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setAssistantMessages(prev => [...prev, userEntry]);
    setAssistantInput('');
    setIsAssistantThinking(true);

    try {
      const historyContext: ChatMessageContext[] = assistantMessages.map(m => ({
        role: m.role,
        text: m.text
      }));

      const reply = await geminiService.chatMultilingualAssistant(
        textToSend,
        historyContext,
        assistantLanguage,
        portalMode
      );

      const botEntry = {
        role: 'model' as const,
        text: reply,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };

      setAssistantMessages(prev => [...prev, botEntry]);
    } catch (e) {
      console.error(e);
      setAssistantMessages(prev => [
        ...prev,
        {
          role: 'model',
          text: 'Namaste! Swachhata complaint filed karne ke liye photo aur location add karke Send dabayein. Diet chart ke liye Column 3 mein Generate Diet Chart click karein!',
          time: 'Just now'
        }
      ]);
    } finally {
      setIsAssistantThinking(false);
    }
  };

  // Voice Read-Aloud
  const speakText = (text: string) => {
    if (!('speechSynthesis' in window)) {
      setShareToast('Speech synthesis is not available in this browser.');
      setTimeout(() => setShareToast(null), 3500);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    if (assistantLanguage === 'Hindi' || assistantLanguage.includes('हिंदी')) {
      utterance.lang = 'hi-IN';
    } else if (assistantLanguage === 'Bengali') {
      utterance.lang = 'bn-IN';
    } else if (assistantLanguage === 'Tamil') {
      utterance.lang = 'ta-IN';
    } else if (assistantLanguage === 'Marathi') {
      utterance.lang = 'mr-IN';
    } else {
      utterance.lang = 'en-IN';
    }
    utterance.onstart = () => setIsSpeakingAloud(true);
    utterance.onend = () => setIsSpeakingAloud(false);
    utterance.onerror = () => setIsSpeakingAloud(false);
    window.speechSynthesis.speak(utterance);
  };

  // Voice Speech-to-Text
  const startVoiceRecognition = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setShareToast('Speech recognition is not supported in this browser. Please type your query in the box.');
      setTimeout(() => setShareToast(null), 3500);
      return;
    }
    try {
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = assistantLanguage === 'Hindi' ? 'hi-IN' : 'en-IN';
      setIsListeningVoice(true);
      recognition.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setIsListeningVoice(false);
        setAssistantInput(transcript);
        handleSendAssistantMessage(transcript);
      };
      recognition.onerror = () => setIsListeningVoice(false);
      recognition.onend = () => setIsListeningVoice(false);
      recognition.start();
    } catch (e) {
      setIsListeningVoice(false);
    }
  };

  // ==========================================
  // MODULE 3 (COLUMN 3): HEALTH & NUTRITION STATE
  // ==========================================
  const [selectedMealIndex, setSelectedMealIndex] = useState<number>(0);
  const [customerNutritionTab, setCustomerNutritionTab] = useState<'vector' | 'water' | 'family-thali' | 'pharmacies'>('vector');
  // Anemia Eyelid / Nail Screener State
  const [anemiaScanActive, setAnemiaScanActive] = useState<boolean>(false);
  const [anemiaPallorScore, setAnemiaPallorScore] = useState<number>(28);
  const [anemiaRiskLabel, setAnemiaRiskLabel] = useState<string>('Mild Anemia (Hb ~10.4 g/dL)');
  const [anemiaScanComplete, setAnemiaScanComplete] = useState<boolean>(true);

  // =========================================================================
  // REAL-TIME DAILY HEALTH & CALORIE GOALS PROGRESS TRACKER (MODULE 3)
  // =========================================================================
  const [dailyHealthIntake, setDailyHealthIntake] = useState({
    calories: 1940,
    calTarget: 2400,
    protein: 48,
    proteinTarget: 65,
    ironMg: 12.8,
    ironTarget: 17,
    waterLiters: 3.2,
    waterTarget: 4.0,
    recentLog: 'Afternoon Classic Thali'
  });
  const [healthGoalToast, setHealthGoalToast] = useState<string | null>(null);

  // Quick Booster Add Handler
  const handleAddNutrientBooster = (name: string, cal: number, protein: number, iron: number, water = 0) => {
    setDailyHealthIntake(prev => {
      const newCal = Math.min(prev.calTarget + 500, prev.calories + cal);
      const newProtein = Math.min(prev.proteinTarget + 20, prev.protein + protein);
      const newIron = parseFloat(Math.min(prev.ironTarget + 5, prev.ironMg + iron).toFixed(1));
      const newWater = parseFloat(Math.min(prev.waterTarget + 2, prev.waterLiters + water).toFixed(1));
      return {
        ...prev,
        calories: newCal,
        protein: newProtein,
        ironMg: newIron,
        waterLiters: newWater,
        recentLog: name
      };
    });
    setHealthGoalToast(`Logged ${name}! +${cal} kcal • +${protein}g Protein • +${iron}mg Iron`);
    setTimeout(() => setHealthGoalToast(null), 4000);
  };

  // Sync Daily Intake with active meal from screener
  const handleSyncWithNutritionScreenerMeal = (mealIndex: number) => {
    const meal = PRESET_MEALS[mealIndex] || PRESET_MEALS[0];
    setDailyHealthIntake(prev => ({
      ...prev,
      calories: Math.min(prev.calTarget + 400, prev.calories + Math.round(meal.calories * 0.4)),
      protein: Math.min(prev.proteinTarget + 15, prev.protein + Math.round(meal.protein * 0.4)),
      ironMg: parseFloat(Math.min(prev.ironTarget + 4, prev.ironMg + (meal.ironMg * 0.4)).toFixed(1)),
      recentLog: meal.name
    }));
    setHealthGoalToast(`✓ Synced with ${meal.name}: +${Math.round(meal.calories * 0.4)} kcal added to Daily Goal!`);
    setTimeout(() => setHealthGoalToast(null), 4000);
  };

  // =========================================================================
  // COLUMN 3: CHARTR-STYLE DUMP TRUCK GPS TRACKER & 500m GEOFENCING ENGINE
  // =========================================================================
  const [column3Tab, setColumn3Tab] = useState<'dump_truck' | 'sanitation_team' | 'nutrition'>('dump_truck');
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number }>(() => {
    if (customerLocation?.lat && customerLocation?.lng) {
      return { lat: customerLocation.lat, lng: customerLocation.lng };
    }
    const saved = getSavedRealLocation();
    if (saved?.lat && saved?.lng) {
      return { lat: saved.lat, lng: saved.lng };
    }
    return { lat: 28.6139, lng: 77.2985 };
  });

  useEffect(() => {
    if (customerLocation?.lat && customerLocation?.lng) {
      setUserCoords({ lat: customerLocation.lat, lng: customerLocation.lng });
      if (customerLocation.area) {
        const label = `${customerLocation.area}${customerLocation.city ? `, ${customerLocation.city}` : ''}`;
        setActiveLocation(label);
        setTempLocationInput(label);
      }
    }
  }, [customerLocation?.lat, customerLocation?.lng, customerLocation?.area, customerLocation?.city]);

  const [dumpTrucks, setDumpTrucks] = useState<DumpTruck[]>(() => {
    const baseLat = customerLocation?.lat || getSavedRealLocation()?.lat || 28.6139;
    const baseLng = customerLocation?.lng || getSavedRealLocation()?.lng || 77.2985;
    const baseArea = customerLocation?.area || getSavedRealLocation()?.area || 'Mayur Vihar Pocket 1';
    const baseTrucks: DumpTruck[] = [
      {
        id: 'dt-101',
        regNumber: 'DL-01-MCD-402',
        driverName: 'Satish Kumar',
        driverPhone: '+91 98110 44219',
        location: { lat: baseLat - 0.0027, lng: baseLng - 0.0027 }, // ~400m away (Inside 500m Geofence!)
        locality: `${baseArea} Market`,
        nextLocality: `${baseArea} (Your Society Gate)`,
        etaMinutes: 3,
        speedKmH: 22,
        wasteType: 'Wet & Dry Segregated',
        status: 'En Route to Your Locality',
        routeStops: [
          'Sector 15 Waste Center',
          `${baseArea} Market Junction`,
          `${baseArea} Main Gate (Your Society)`,
          'Metro Link Road',
          'Municipal Waste Energy Plant'
        ]
      },
      {
        id: 'dt-102',
        regNumber: 'DL-03-EDMC-811',
        driverName: 'Rameshwar Lal',
        driverPhone: '+91 98712 33490',
        location: { lat: baseLat - 0.011, lng: baseLng + 0.0075 }, // ~1.4km away
        locality: `${baseArea} Extension Zone`,
        nextLocality: `${baseArea} Ring Road`,
        etaMinutes: 12,
        speedKmH: 18,
        wasteType: 'Green & Bulk Waste',
        status: 'Collecting in Pocket 2',
        routeStops: [
          'Sector East',
          `${baseArea} Clean Zone`,
          `${baseArea} Block C`,
          'Extension Ring Road'
        ]
      }
    ];
    return [...baseTrucks, ...PAN_INDIA_DUMP_TRUCKS];
  });

  // Re-anchor local fleet dt-101 & dt-102 smoothly when live GPS updates
  useEffect(() => {
    setDumpTrucks((prev) =>
      prev.map((t) => {
        if (t.id === 'dt-101') {
          return {
            ...t,
            location: { lat: userCoords.lat - 0.0027, lng: userCoords.lng - 0.0027 },
            locality: `${activeLocation.split(',')[0]} Market`,
            nextLocality: `${activeLocation.split(',')[0]} (Your Society Gate)`
          };
        }
        if (t.id === 'dt-102') {
          return {
            ...t,
            location: { lat: userCoords.lat - 0.011, lng: userCoords.lng + 0.0075 }
          };
        }
        return t;
      })
    );
  }, [userCoords.lat, userCoords.lng, activeLocation]);

  const handleLocateUserGps = async () => {
    try {
      const liveLoc = await getLiveGPSLocation();
      saveRealLocation(liveLoc);
      setUserCoords({ lat: liveLoc.lat, lng: liveLoc.lng });
      const label = `${liveLoc.area || liveLoc.city}, ${liveLoc.city || 'India'}`;
      setActiveLocation(label);
      setTempLocationInput(label);
      onUpdateLocation?.(liveLoc);
      setShareToast(`✓ GPS locked to ${label}!`);
      setTimeout(() => setShareToast(null), 3500);
    } catch {
      setShareToast('Enable browser/phone location permission to snap GPS.');
      setTimeout(() => setShareToast(null), 3500);
    }
  };

  const [bookedHygieneWorker, setBookedHygieneWorker] = useState<Worker | null>(null);
  const [hygieneBookingToast, setHygieneBookingToast] = useState<string | null>(null);

  const [selectedTruckId, setSelectedTruckId] = useState<string>('dt-101');
  const [isSimulatingTruckMovement, setIsSimulatingTruckMovement] = useState<boolean>(true);
  const [truckSoundMuted, setTruckSoundMuted] = useState<boolean>(false);
  const [geofenceRadiusMeters] = useState<number>(500); // 500m geofence radius requirement
  const [geofenceToast, setGeofenceToast] = useState<{
    truckReg: string;
    distanceM: number;
    etaMin: number;
    locality: string;
  } | null>(null);
  const [hasAlertedForTruck, setHasAlertedForTruck] = useState<{ [id: string]: boolean }>({});

  // Haversine formula to compute exact distance in meters
  const calculateDistanceMeters = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371e3; // meters
    const φ1 = (lat1 * Math.PI) / 180;
    const φ2 = (lat2 * Math.PI) / 180;
    const Δφ = ((lat2 - lat1) * Math.PI) / 180;
    const Δλ = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
      Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return Math.round(R * c);
  };

  // Two-tone Municipal Bell Audio Chime via Web Audio API
  const playGeofenceArrivalBell = () => {
    if (truckSoundMuted) return;
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;

      // Bell chime tone 1: 659.25Hz (E5)
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(659.25, now);
      gain1.gain.setValueAtTime(0.3, now);
      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start(now);
      osc1.stop(now + 0.4);

      // Bell chime tone 2: 880Hz (A5)
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(880, now + 0.15);
      gain2.gain.setValueAtTime(0.35, now + 0.15);
      gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start(now + 0.15);
      osc2.stop(now + 0.6);
    } catch {
      // Audio playback fails gracefully if browser tab is suspended
    }
  };

  // Trigger Geofence Alert
  const triggerGeofenceAlert = (truck: DumpTruck, distM: number) => {
    playGeofenceArrivalBell();
    setGeofenceToast({
      truckReg: truck.regNumber,
      distanceM: distM,
      etaMin: truck.etaMinutes,
      locality: truck.locality
    });

    // Native Browser Notification API
    try {
      if (typeof window !== 'undefined' && 'Notification' in window) {
        if (Notification.permission === 'granted') {
          new Notification(`🚨 Swachhata Dump Truck in Your Area!`, {
            body: `Municipal Truck ${truck.regNumber} has entered within ${distM}m (< 500m) of your area! ETA ~${truck.etaMinutes} mins. Keep segregated bins ready!`,
            icon: '/assets/aistudio/image_dcdf1efd.png'
          });
        } else if (Notification.permission !== 'denied') {
          Notification.requestPermission();
        }
      }
    } catch {}
  };

  // Automatic Check of 500m Geofencing radius on trucks
  useEffect(() => {
    dumpTrucks.forEach((truck) => {
      if (!truck?.location || typeof truck.location.lat !== 'number' || typeof truck.location.lng !== 'number') return;
      const dist = calculateDistanceMeters(
        userCoords.lat,
        userCoords.lng,
        truck.location.lat,
        truck.location.lng
      );
      if (dist <= geofenceRadiusMeters && !hasAlertedForTruck[truck.id]) {
        setHasAlertedForTruck(prev => ({ ...prev, [truck.id]: true }));
        triggerGeofenceAlert(truck, dist);
      }
    });
  }, [dumpTrucks, geofenceRadiusMeters, hasAlertedForTruck]);

  // Periodic Route Movement Simulator (like Chartr Live Bus GPS)
  useEffect(() => {
    if (!isSimulatingTruckMovement) return;
    const interval = setInterval(() => {
      setDumpTrucks(prevTrucks =>
        prevTrucks.map(truck => {
          if (truck && truck.id === 'dt-101' && truck.location && typeof truck.location.lat === 'number') {
            // Move slightly closer to user location
            const latStep = (userCoords.lat - truck.location.lat) * 0.08;
            const lngStep = (userCoords.lng - truck.location.lng) * 0.08;
            const newLat = truck.location.lat + latStep;
            const newLng = truck.location.lng + lngStep;
            const newEta = Math.max(1, (truck.etaMinutes || 3) - ((truck.etaMinutes || 3) > 1 ? 0.2 : 0));
            return {
              ...truck,
              location: { lat: newLat, lng: newLng },
              etaMinutes: Math.round(newEta * 10) / 10,
              speedKmH: Math.floor(18 + Math.random() * 8)
            };
          }
          return truck;
        })
      );
    }, 4000);
    return () => clearInterval(interval);
  }, [isSimulatingTruckMovement, userCoords]);

  // SOS Countdown Timer
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (sosActive && sosCountdown > 0) {
      timer = setTimeout(() => {
        setSosCountdown(prev => prev - 1);
      }, 1000);
    } else if (sosActive && sosCountdown === 0) {
      setSosDispatched(true);
    }
    return () => clearTimeout(timer);
  }, [sosActive, sosCountdown]);

  const playSirenChime = () => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const audioCtx = new AudioCtx();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(880, audioCtx.currentTime);
      osc.frequency.linearRampToValueAtTime(440, audioCtx.currentTime + 0.35);
      osc.frequency.linearRampToValueAtTime(880, audioCtx.currentTime + 0.7);
      gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
      gain.gain.linearRampToValueAtTime(0.01, audioCtx.currentTime + 0.7);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.7);
    } catch {}
  };

  const handleTriggerSos = () => {
    setSosType('artisan');
    setSosActive(true);
    setSosCountdown(5);
    setSosDispatched(false);
    hapticService.sosAlert();
    playSirenChime();
  };

  const handleTriggerHygieneSos = () => {
    setSosType('hygiene');
    setSosTicketId(`SWACHH-SOS-${Math.floor(100000 + Math.random() * 900000)}`);
    setSosActive(true);
    setSosCountdown(5);
    setSosDispatched(false);
    hapticService.sosAlert();
    playSirenChime();
  };

  const handleCancelSos = () => {
    setSosActive(false);
    setSosDispatched(false);
    setSosCountdown(5);
  };

  // Multilingual AI Assistant State
  const [isAIAssistantOpen, setIsAIAssistantOpen] = useState<boolean>(false);
  const [aiAssistantTopic, setAiAssistantTopic] = useState<'hygiene' | 'nutrition' | 'general'>('general');

  // Government Swachhata Submission Receipt State
  const [isGovtReceiptOpen, setIsGovtReceiptOpen] = useState<boolean>(false);
  const [isSubmittingToGovt, setIsSubmittingToGovt] = useState<boolean>(false);
  const [govtSubmissionStep, setGovtSubmissionStep] = useState<string>('');

  // Social Media Escalation Modal State (Instagram, Twitter, WhatsApp)
  const [isSocialEscalationOpen, setIsSocialEscalationOpen] = useState<boolean>(false);
  const [shareToast, setShareToast] = useState<string | null>(null);

  // Device Camera Modal State for Direct In-App Snapping
  const [isCleaningCameraOpen, setIsCleaningCameraOpen] = useState<boolean>(false);
  const [cleaningCameraConfig, setCleaningCameraConfig] = useState<{
    title: string;
    subtitle: string;
    watermarkText: string;
    target: 'dirty_spot' | 'worker_cleanup' | 'new_hazard';
  }>({
    title: 'Click Location Photo Directly',
    subtitle: 'Position camera over the target area and tap Snap',
    watermarkText: 'SWACHHATA GEO-RADAR',
    target: 'dirty_spot'
  });

  // Social Media Portfolio Showcase State (Instagram, Facebook, LinkedIn)
  const [socialProfiles, setSocialProfiles] = useState({
    instagram: '@arjun_trades_mumbai',
    facebook: 'arjun.artisan.trades',
    linkedin: 'arjun-deshmukh-craftsman'
  });
  const [isEditingSocialProfiles, setIsEditingSocialProfiles] = useState<boolean>(false);
  const [tempSocialProfiles, setTempSocialProfiles] = useState(socialProfiles);
  const [showSocialPortfolioBar, setShowSocialPortfolioBar] = useState<boolean>(false);

  // Cross-Platform Profile Sharing Handler (Native Web Share + Multi-Platform Modal Fallback)
  const handleShareProfile = async (target?: { name: string; trade?: string; id?: string }) => {
    const artisanName = target?.name || (portalMode === 'worker' ? 'Arjun Deshmukh (Master Artisan)' : 'Saarthi Member Profile');
    const artisanTrade = target?.trade || (portalMode === 'worker' ? 'Plumbing & Electrical Pro' : 'Citizen Watchdog');
    const idSlug = target?.id ? encodeURIComponent(target.id) : encodeURIComponent(artisanName.toLowerCase().replace(/\s+/g, '-'));
    const shareUrl = `${window.location.origin}/?passport=${idSlug}#profile/${idSlug}`;

    const payload: SharePayload = {
      title: `${artisanName} - Verified Trade Artisan on Saarthi`,
      text: `Hire ${artisanName} (${artisanTrade}) directly with 0% platform commission, Aadhaar KYC verification, and live turn-by-turn tracking on Saarthi!`,
      url: shareUrl
    };

    const res = await tryNativeShare(payload);
    if (res === 'shared') {
      setShareToast(`✓ Shared profile of ${artisanName}!`);
      setTimeout(() => setShareToast(null), 3000);
      return;
    }
    if (res === 'aborted') return;

    setShareModalPayload(payload);
    const copied = await copyToClipboardReliable(shareUrl);
    setShareToast(
      copied
        ? `✓ Link copied for ${artisanName}! Pick WhatsApp, X, Telegram, or Instagram below.`
        : `Ready to share profile of ${artisanName}`
    );
    setTimeout(() => setShareToast(null), 4000);
  };

  const handleSendReportToGovernment = async () => {
    setIsSubmittingToGovt(true);
    setGovtSubmissionStep('Saving geotagged photographic evidence in Saarthi Civic Tracker...');
    try {
      const res = await apiFetch('/api/civic/reports', {
        method: 'POST',
        body: JSON.stringify({
          title: activeHazard.title,
          category: activeHazard.category,
          severity: activeHazard.riskLevel,
          locality: activeHazard.location,
          description: `${activeHazard.category} • Risk: ${activeHazard.riskLevel}`,
          coordinates: { lat: activeHazard.lat, lng: activeHazard.lng },
          recommendedDepartment: 'Local Municipal Ward Desk (Citizen Follow-Up Tracker)',
          beforePhotoUrl: uploadedHazardPhoto || activeHazard.imageUrl
        })
      });
      const data = await res.json();
      if (res.ok && data.report) {
        setCivicReports((prev) => [data.report, ...prev]);
      }
    } catch {
      // keep local receipt working cleanly
    } finally {
      setIsSubmittingToGovt(false);
      setGovtSubmissionStep('');
      setIsGovtReceiptOpen(true);
    }
  };

  const handleCivicSimulateStep = async (reportId: string) => {
    setCivicBusyId(reportId);
    try {
      const res = await fetch(`/api/civic/reports/${encodeURIComponent(reportId)}/simulate-step`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      const data = await res.json();
      if (res.ok && data.report) {
        setCivicReports((prev) => prev.map((r) => (r.id === reportId ? data.report : r)));
      }
    } finally {
      setCivicBusyId(null);
    }
  };

  const handleCivicAfterPhoto = async (reportId: string, file: File) => {
    setCivicBusyId(reportId);
    try {
      const compressed = await compressImageFile(file, { maxDim: 900, quality: 0.72 });
      const res = await apiFetch(`/api/civic/reports/${reportId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          afterPhotoUrl: compressed.dataUrl,
          status: 'in_progress',
          note: 'After-cleanup photo uploaded for citizen verification'
        })
      });
      const data = await res.json();
      if (res.ok && data.report) {
        setCivicReports((prev) => prev.map((r) => (r.id === reportId ? data.report : r)));
      }
    } finally {
      setCivicBusyId(null);
    }
  };

  const handleCivicConfirm = async (reportId: string, confirmed: boolean) => {
    setCivicBusyId(reportId);
    try {
      const res = await apiFetch(`/api/civic/reports/${reportId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          userConfirmedResolved: confirmed,
          status: confirmed ? 'resolved_verified' : 'reopened',
          note: confirmed ? 'Citizen confirmed area is clean' : 'Citizen reopened unresolved issue'
        })
      });
      const data = await res.json();
      if (res.ok && data.report) {
        setCivicReports((prev) => prev.map((r) => (r.id === reportId ? data.report : r)));
      }
    } finally {
      setCivicBusyId(null);
    }
  };

  // Add new civic hazard with live pin on Leaflet map
  const handleAddNewHazard = (
    title: string, 
    category: string, 
    riskLevel: 'High' | 'Medium' | 'Low', 
    locationStr: string, 
    photoUrl?: string
  ) => {
    const newId = `hazard-${Date.now()}`;
    const newTicket = `DEL-2026-${Math.floor(10000 + Math.random() * 90000)}`;
    const offsetLat = (Math.random() - 0.5) * 0.015;
    const offsetLng = (Math.random() - 0.5) * 0.015;
    
    const newHazard: CivicHazardLocation = {
      id: newId,
      title: title || 'Reported Local Civic Hazard',
      category: category || 'Solid Waste & Sanitation Failure',
      riskLevel: riskLevel || 'High',
      lat: 28.6125 + offsetLat,
      lng: 77.3015 + offsetLng,
      location: locationStr || activeLocation,
      pincode: '110091',
      ticketId: newTicket,
      escalationDay: 0,
      imageUrl: photoUrl || uploadedHazardPhoto || 'https://images.unsplash.com/photo-1541888946425-d0fbb186f5f8?w=500&auto=format&fit=crop&q=80',
      payoutRupees: riskLevel === 'High' ? 750 : 550,
      status: 'reported',
      reportedAt: 'Just reported by You',
      vectorDiseaseRisk: `${riskLevel} Risk Vector Spot`
    };

    setHazardsList(prev => [newHazard, ...prev]);
    setSelectedHazardId(newId);
    setTicketId(newTicket);
    setCurrentEscalationDay(0);
    setIsReportingNewHazard(false);
    setNewHazardTitle('');
    setNewHazardDescription('');
    setReportPhoto(null);
    setReportAiDiagnosis(null);
  };

  // AI-driven image analysis for report system
  const handleReportImageUpload = async (fileOrDataUrl: File | string) => {
    let dataUrl = '';
    if (typeof fileOrDataUrl === 'string') {
      dataUrl = fileOrDataUrl;
    } else {
      dataUrl = await new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = (e) => resolve(e.target?.result as string);
        reader.readAsDataURL(fileOrDataUrl);
      });
    }
    setReportPhoto(dataUrl);
    setUploadedHazardPhoto(dataUrl);
    setIsAiAnalyzingReportImage(true);
    setShowReportCorrectionDrawer(false);

    try {
      const response = await fetch('/api/gemini/analyze-hazard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: dataUrl,
          location: newHazardCustomLocation || 'Mayur Vihar, Delhi 110091',
          language: currentLanguage
        })
      });

      if (response.ok) {
        const data = await response.json();
        if (data.hazard) {
          setReportAiDiagnosis(data.hazard);
          setNewHazardTitle(data.hazard.title || '');
          setNewHazardCategory(data.hazard.category || 'Solid Waste Decomposition & Biohazard');
          setNewHazardRisk(data.hazard.severity || 'High');
          setNewHazardDescription(data.hazard.description || '');
          soundService.playSuccess?.();
          return;
        }
      }
      throw new Error('Fallback to local diagnosis');
    } catch {
      const lower = dataUrl.toLowerCase();
      const isElec = lower.includes('a615dfd7') || lower.includes('spark') || lower.includes('fire') || lower.includes('tower');
      const isWater = lower.includes('water') || lower.includes('pipe');
      
      const fallback = isElec ? {
        title: 'High-Voltage Power Transmission Arc & Insulator Breakdown',
        category: 'Electrical Power Grid & Transmission Hazard',
        severity: 'High' as const,
        description: 'High-voltage electrical transmission tower insulator undergoing catastrophic dielectric breakdown and electrical arc fire, posing immediate danger of conductor collapse.',
        publicHealthRisk: 'Arc Flash, Fatal Electrocution, Radiant Thermal Heat & Grid Wildfire Threat',
        recommendedDepartment: 'State Electricity Distribution Utility / Discom Rapid Grid Response'
      } : isWater ? {
        title: 'High-Pressure Municipal Water Main Pipeline Rupture',
        category: 'Water Pipeline Burst & Urban Flooding',
        severity: 'High' as const,
        description: 'Municipal pressurized water main burst flooding carriageway and eroding road subgrade.',
        publicHealthRisk: 'Drinking Water Contamination & Foundation Soil Erosion',
        recommendedDepartment: 'Delhi Jal Board / Municipal Water Supply & Sewerage Board'
      } : {
        title: 'Municipal Solid Waste Spill & Pedestrian Biohazard',
        category: 'Solid Waste Decomposition & Biohazard',
        severity: 'High' as const,
        description: 'Decomposing garbage accumulation spilling onto sidewalk, attracting stray animals and blocking stormwater drainage.',
        publicHealthRisk: 'Vector Disease & Bacterial Decomposition',
        recommendedDepartment: 'MCD Ward Sanitation Inspector'
      };

      setReportAiDiagnosis(fallback);
      setNewHazardTitle(fallback.title);
      setNewHazardCategory(fallback.category);
      setNewHazardRisk(fallback.severity);
      setNewHazardDescription(fallback.description);
      soundService.playSuccess?.();
    } finally {
      setIsAiAnalyzingReportImage(false);
    }
  };

  // User-verified re-classification handler (This is wrong? Correct it)
  const handleCorrectReportClassification = (
    categoryName: string, 
    customTitle?: string,
    deptName?: string
  ) => {
    const updatedTitle = customTitle || categoryName;
    setNewHazardCategory(categoryName);
    setNewHazardTitle(updatedTitle);
    setReportAiDiagnosis(prev => prev ? {
      ...prev,
      category: categoryName,
      title: updatedTitle,
      recommendedDepartment: deptName || prev.recommendedDepartment,
      correctedByCitizen: true
    } : {
      title: updatedTitle,
      category: categoryName,
      severity: 'High',
      description: `User-verified hazard reported at ${newHazardCustomLocation}: ${updatedTitle}.`,
      publicHealthRisk: 'Public Safety & Infrastructure Threat',
      recommendedDepartment: deptName || 'Municipal Emergency Division',
      correctedByCitizen: true
    });
    setShowReportCorrectionDrawer(false);
    soundService.playSuccess?.();
  };

  // Mark sanitation gig as completed by worker
  const handleCompleteSanitationGig = (gigId: string) => {
    setHazardsList(prev => prev.map(h => {
      if (h.id === gigId) {
        return {
          ...h,
          status: 'resolved',
          reportedAt: 'Cleaned up by You (Verified)',
          vectorDiseaseRisk: 'Sanitized & Disinfected ✓'
        };
      }
      return h;
    }));
    setSanitationPayoutReceived(true);
  };

  // Bargain workflow simulation
  const handleOpenBargain = (worker: any) => {
    setSelectedWorkerForBargain(worker);
    setCustomerOfferAmount(String(Math.max(100, (worker.basePrice || 450) - 50)));
    setAgreedBargainPrice(null);
    setCouponCode('');
    setAppliedDiscount(0);
    setCouponSuccessMsg(null);
    setNegotiationChat([
      {
        sender: 'worker',
        text: `Namaste! My standard charge for ${worker.trade} is ₹${worker.basePrice}. What is your counter-offer?`,
        time: 'Just now'
      }
    ]);
    setBookingConfirmed(false);
    setReviewSubmitted(false);
    setBargainModalOpen(true);
  };

  const handleSendBargainOffer = () => {
    const offerNum = Math.max(50, Number(customerOfferAmount) || 350);
    const workerBase = Number(selectedWorkerForBargain?.basePrice) || 450;
    const newChat = [
      ...negotiationChat,
      {
        sender: 'customer' as const,
        text: `Can you do this service for ₹${offerNum}? I am at ${activeLocation}.`,
        time: 'Just now'
      }
    ];
    setNegotiationChat(newChat);
    setIsWorkerResponding(true);

    setTimeout(() => {
      setIsWorkerResponding(false);
      const agreedFinal = offerNum >= Math.max(100, workerBase - 120) ? offerNum : Math.max(100, workerBase - 80);
      setAgreedBargainPrice(agreedFinal);
      setCustomerOfferAmount(String(agreedFinal));
      if (couponCode.trim()) {
        const recheck = validateCoupon(couponCode, agreedFinal);
        if (recheck.valid) {
          setAppliedDiscount(recheck.discountAmount);
          setCouponSuccessMsg(`✓ ${recheck.coupon?.code} Applied: ₹${recheck.discountAmount} Off on agreed ₹${agreedFinal}`);
        }
      }
      setNegotiationChat(prev => [
        ...prev,
        {
          sender: 'worker',
          text: `Agreed at ₹${agreedFinal}! 0% middleman cut means I keep 100%. Rate locked at ₹${agreedFinal}.`,
          time: 'Just now'
        }
      ]);
      setBookingConfirmed(true);
    }, 650);
  };

  const handleApplyCoupon = (overrideCode?: string) => {
    const codeToTest = (overrideCode ?? couponCode).trim().toUpperCase();
    const effectiveRate = agreedBargainPrice || Number(customerOfferAmount) || selectedWorkerForBargain?.basePrice || 450;
    const res = validateCoupon(codeToTest, effectiveRate);
    if (res.valid && res.coupon) {
      setCouponCode(res.coupon.code);
      setAppliedDiscount(res.discountAmount);
      setCouponSuccessMsg(`✓ Promo ${res.coupon.code} Applied: ₹${res.discountAmount} Instant Discount!`);
    } else {
      setAppliedDiscount(0);
      setCouponSuccessMsg(res.message);
    }
  };

  const activeHazard = hazardsList.find(h => h.id === selectedHazardId) || hazardsList[0];
  const activeMeal = PRESET_MEALS[selectedMealIndex];

  // =========================================================================
  // VIEW 1: INITIAL AUTHENTICATION LANDING VIEW (Matches Brand Specs & Mockup)
  // =========================================================================
  if (!isAuthenticatedView) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center p-4 sm:p-6 text-slate-900 animate-in fade-in duration-300 relative">
        <div className="w-full max-w-xl mx-auto flex items-center justify-between gap-2 mb-2">
          {onBackToMainApp ? (
            <button
              type="button"
              onClick={onBackToMainApp}
              className="px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 rounded-2xl text-xs font-black uppercase tracking-wider flex items-center gap-2 shadow-xs transition-all active:scale-95 cursor-pointer"
            >
              <ArrowLeft size={16} className="text-amber-600 stroke-[3]" />
              <span>Back to Main Window (Hire Workers)</span>
            </button>
          ) : (
            <span className="text-[11px] font-bold text-slate-400">Saarthi 3-Column Hub</span>
          )}
          <GlobalLanguageSelector
            currentLanguage={currentLanguage}
            onSelectLanguage={onSelectLanguage}
            aiVoiceGuide={aiVoiceGuide}
            onToggleAiVoiceGuide={onToggleAiVoiceGuide}
            variant="light"
            activeSectionLabel={t.hub3Col}
          />
        </div>
        <div className="w-full max-w-xl mx-auto flex flex-col items-center text-center space-y-6">
          
          {/* App Official Logo */}
          <div className="relative flex items-center justify-center">
            <SaarthiLogo size="xl" />
          </div>

          {/* Brand Titles */}
          <div className="space-y-1">
            <h1 className="text-3xl sm:text-4xl font-black text-[#1E293B] tracking-tight">
              Saarthi <span className="text-[#F97316]">India</span>
            </h1>
            <p className="text-[10px] sm:text-[11px] font-black uppercase tracking-widest text-slate-500 mt-0.5">
              CONNECTING VERIFIED WORKERS DIRECTLY TO PEOPLE
            </p>
          </div>

          {/* Authentication Subhead */}
          <div className="pt-2 space-y-1">
            <h2 className="text-2xl sm:text-3xl font-black uppercase text-[#0F172A] tracking-tight">
              IDENTITY AUTHENTICATED
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 font-semibold">
              Select your portal mode for Saarthi
            </p>
          </div>

          {/* Two Selectable Persona Action Cards (Faithful to Mockup) */}
          <div className="w-full space-y-4 pt-1">
            {/* Card 1: Worker / Pro */}
            <button
              type="button"
              onClick={() => {
                setPortalMode('worker');
                setIsAuthenticatedView(true);
              }}
              className="w-full p-6 sm:p-7 rounded-3xl bg-[#EFF6FF] hover:bg-[#E0F2FE] border-2 border-[#BFDBFE] hover:border-blue-400 shadow-xs hover:shadow-md transition-all flex flex-col items-center justify-center text-center space-y-3 group cursor-pointer active:scale-[0.99]"
            >
              <div className="w-14 h-14 rounded-2xl bg-[#2563EB] text-white flex items-center justify-center shadow-md group-hover:scale-110 transition-transform">
                <Briefcase size={26} />
              </div>
              <div className="space-y-1">
                <h3 className="text-base sm:text-lg font-black text-[#1E3A8A] tracking-wide">
                  ENTER AS WORKER / PRO
                </h3>
                <p className="text-[11px] font-extrabold uppercase text-[#2563EB] tracking-wider">
                  ACCEPT GIGS, VERIFY KYC & BUILD PORTFOLIO
                </p>
              </div>
            </button>

            {/* Card 2: Customer / Client */}
            <button
              type="button"
              onClick={() => {
                setPortalMode('customer');
                setIsAuthenticatedView(true);
              }}
              className="w-full p-6 sm:p-7 rounded-3xl bg-[#FFF7ED] hover:bg-[#FFEDD5] border-2 border-[#FED7AA] hover:border-orange-400 shadow-xs hover:shadow-md transition-all flex flex-col items-center justify-center text-center space-y-3 group cursor-pointer active:scale-[0.99]"
            >
              <div className="w-14 h-14 rounded-2xl bg-[#F97316] text-white flex items-center justify-center shadow-md group-hover:scale-110 transition-transform">
                <User size={26} />
              </div>
              <div className="space-y-1">
                <h3 className="text-base sm:text-lg font-black text-[#7C2D12] tracking-wide">
                  ENTER AS CUSTOMER / CLIENT
                </h3>
                <p className="text-[11px] font-extrabold uppercase text-[#EA580C] tracking-wider">
                  HIRE VERIFIED PROS & POST TASKS
                </p>
              </div>
            </button>
          </div>

          {/* Trust Guarantees Footer */}
          <div className="pt-3 flex items-center justify-center gap-4 text-xs text-slate-500 font-medium">
            <span className="flex items-center gap-1.5">
              <CheckCircle2 size={13} className="text-emerald-600" /> 0% Platform Commission
            </span>
            <span>•</span>
            <span className="flex items-center gap-1.5">
              <ShieldCheck size={13} className="text-amber-600" /> Aadhaar KYC Verified Artisans
            </span>
          </div>

          {onBackToMainApp && (
            <button
              type="button"
              onClick={onBackToMainApp}
              className="pt-2 text-xs font-bold text-slate-500 hover:text-amber-700 flex items-center justify-center gap-1.5 transition-all cursor-pointer"
            >
              <ArrowLeft size={13} className="stroke-[2.5]" />
              <span>Or click here to return to Main Window (Hire Workers)</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: MAIN 3-COLUMN EXECUTION DASHBOARD (Persistent 3-Column Layout Grid)
  // =========================================================================
  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col font-sans">
      {/* -------------------------------------------------------------
          GLOBAL HEADER & SAFETY CONTROL
         ------------------------------------------------------------- */}
      <header className="sticky top-0 z-50 bg-[#0F172A] text-white px-3 py-2.5 sm:px-6 sm:py-3 shadow-xl border-b border-slate-800">
        <div className="max-w-7xl mx-auto space-y-2 sm:space-y-0 sm:flex sm:items-center sm:justify-between sm:gap-3">
          {/* Top Row on Mobile / Left Column on Desktop */}
          <div className="flex items-center justify-between sm:justify-start gap-2.5 sm:gap-3">
            {/* Direct Back to Worker Hiring Main Window Button */}
            {onBackToMainApp && (
              <button
                type="button"
                onClick={onBackToMainApp}
                className="px-2.5 py-1.5 sm:px-3 sm:py-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black rounded-xl text-xs flex items-center gap-1.5 shadow-md hover:shadow-lg transition-all active:scale-95 cursor-pointer flex-shrink-0"
                title="Return to Main Window (Hire Workers)"
              >
                <ArrowLeft size={16} className="text-slate-950 stroke-[3]" />
                <span className="font-extrabold uppercase tracking-wide hidden sm:inline">Back to Worker Hiring</span>
                <span className="font-extrabold uppercase tracking-wide sm:hidden">Back</span>
              </button>
            )}

            <div className="flex items-center gap-2.5">
              <SaarthiLogo size="md" theme="dark" />
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-black text-base sm:text-lg tracking-tight text-white">
                    Saar<span className="text-[#F97316]">thi</span>
                  </span>
                  <span className="bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-[9px] font-black px-2 py-0.5 rounded-full">
                    0% CUT
                  </span>
                </div>
                <p className="text-[10px] text-slate-400 hidden md:block">
                  AI Health, Hygiene & Worker Empowerment Platform
                </p>
              </div>
            </div>

            {/* Mobile-only right pill: Location & Portal View */}
            <div className="flex items-center gap-1.5 sm:hidden">
              {onBackToMainApp && (
                <button
                  type="button"
                  onClick={onBackToMainApp}
                  className="px-2 py-1 bg-amber-500 text-slate-950 rounded-xl text-[10px] font-black uppercase flex items-center gap-1 shadow-xs"
                  title="Back to Worker Hiring"
                >
                  <ArrowLeft size={12} className="stroke-[3]" />
                  <span>Hiring</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsEditingLocation(true)}
                className="px-2.5 py-1 bg-slate-800/90 text-slate-200 border border-slate-700/80 rounded-xl text-[11px] font-bold flex items-center gap-1 max-w-[130px]"
                title="Click to edit location"
              >
                <MapPin size={11} className="text-red-400 flex-shrink-0" />
                <span className="truncate">{activeLocation.split(',')[0]}</span>
              </button>
              <button
                type="button"
                onClick={() => setIsAuthenticatedView(false)}
                className="text-[10px] text-slate-400 hover:text-white p-1"
                title="Switch Mode Landing"
              >
                Portal
              </button>
            </div>
          </div>

          {/* Controls Bar: Mode Switcher, Location, AI Mitra & SOS */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-2.5">
            {/* Desktop Location Pill */}
            <div className="hidden sm:block relative">
              {isEditingLocation ? (
                <div className="flex items-center gap-1 bg-slate-800 px-2 py-1 rounded-xl border border-slate-700">
                  <MapPin size={12} className="text-red-400" />
                  <input
                    type="text"
                    value={tempLocationInput}
                    onChange={(e) => setTempLocationInput(e.target.value)}
                    className="bg-transparent text-xs text-white outline-none w-44 font-medium"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setActiveLocation(tempLocationInput);
                      setIsEditingLocation(false);
                    }}
                    className="text-[10px] bg-emerald-600 text-white px-2 py-0.5 rounded font-bold"
                  >
                    Save
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsEditingLocation(true)}
                  className="px-3 py-1.5 bg-slate-800/90 hover:bg-slate-800 text-slate-200 border border-slate-700/80 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all shadow-xs"
                  title="Click to edit location"
                >
                  <MapPin size={13} className="text-red-400 flex-shrink-0" />
                  <span className="truncate max-w-[170px] sm:max-w-[220px]">{activeLocation}</span>
                  <span className="text-[9px] text-slate-400 underline ml-1">Edit</span>
                </button>
              )}
            </div>

            {/* Mode Switcher Toggle (Worker Mode vs Customer Mode) */}
            <div className="grid grid-cols-2 sm:flex bg-slate-800/95 p-0.5 rounded-xl border border-slate-700 text-xs font-bold text-center">
              <button
                type="button"
                onClick={() => setPortalMode('customer')}
                className={`py-1.5 px-3 rounded-lg transition-all ${
                  portalMode === 'customer'
                    ? 'bg-amber-500 text-slate-950 font-black shadow-xs'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Customer Mode
              </button>
              <button
                type="button"
                onClick={() => setPortalMode('worker')}
                className={`py-1.5 px-3 rounded-lg transition-all ${
                  portalMode === 'worker'
                    ? 'bg-emerald-600 text-white font-black shadow-xs'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Worker / Pro Mode
              </button>
            </div>

            {/* Action Buttons Row */}
            <div className="flex items-center gap-2 flex-wrap">
              <GlobalLanguageSelector
                currentLanguage={currentLanguage}
                onSelectLanguage={onSelectLanguage}
                aiVoiceGuide={aiVoiceGuide}
                onToggleAiVoiceGuide={onToggleAiVoiceGuide}
                variant="dark"
                activeSectionLabel={t.hub3Col}
              />

              {/* Kala Bazaar Quick Shortcut */}
              {onOpenKalaBazaar && (
                <button
                  type="button"
                  onClick={onOpenKalaBazaar}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-sm active:scale-95 transition-all cursor-pointer whitespace-nowrap"
                  title="Open Saarthi Kalaa Bazaar Crafts Marketplace"
                >
                  <Store size={13} />
                  <span data-i18n-dict="true">{t.kalaaBazaar}</span>
                </button>
              )}

              {/* Account Quick Shortcut */}
              {onOpenAccount && (
                <button
                  type="button"
                  onClick={onOpenAccount}
                  className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer whitespace-nowrap"
                  title="Open My Account & Profile"
                >
                  <User size={13} />
                  <span data-i18n-dict="true" className="hidden md:inline">{t.account}</span>
                </button>
              )}

              {/* Multilingual AI Mitra Assistant Button */}
              <button
                type="button"
                onClick={() => {
                  setAiAssistantTopic('general');
                  setIsAIAssistantOpen(true);
                }}
                className="flex-1 sm:flex-initial px-3 py-1.5 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-md active:scale-95 transition-all cursor-pointer whitespace-nowrap"
                title="Multilingual AI Assistant (Talk in Any Language)"
              >
                <Languages size={14} />
                <span data-i18n-dict="true">{t.aiMitra}</span>
              </button>

              {/* Emergency SOS Button */}
              <button
                type="button"
                onClick={handleTriggerSos}
                className="px-3.5 py-1.5 bg-red-600 hover:bg-red-500 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-lg shadow-red-900/40 animate-pulse active:scale-95 transition-all"
                title="1.5 km Zone Emergency Broadcast"
              >
                <AlertTriangle size={14} />
                <span>SOS</span>
              </button>

              {/* Desktop Landing Switcher */}
              <button
                type="button"
                onClick={() => setIsAuthenticatedView(false)}
                className="hidden sm:block p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-all text-xs"
                title="Switch Mode Landing"
              >
                Portal View
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Emergency SOS Alert Drawer (When Activated) */}
      {sosActive && (
        <div className="bg-gradient-to-r from-red-600 via-rose-700 to-red-800 text-white p-4 sm:p-5 shadow-2xl relative z-40 animate-in slide-in-from-top-4 duration-300 border-b-2 border-red-300">
          <div className="max-w-7xl mx-auto space-y-3">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-white text-red-600 flex items-center justify-center font-black animate-ping shadow-lg flex-shrink-0">
                  <AlertTriangle size={24} />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="font-black text-sm sm:text-base uppercase tracking-wide flex items-center gap-2">
                      <span>{sosType === 'hygiene' ? '🚨 SWACHHATA BIOHAZARD & HYGIENE SOS' : '🚨 EMERGENCY ARTISAN RAPID DISPATCH'}</span>
                    </h4>
                    <span className="bg-white/20 text-white text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border border-white/20">
                      GPS: {activeLocation}
                    </span>
                    {sosType === 'hygiene' && (
                      <span className="bg-amber-400 text-slate-950 text-[10px] font-mono font-black px-2 py-0.5 rounded-full">
                        Ticket #{sosTicketId}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-red-100 mt-1 font-medium leading-relaxed">
                    {sosType === 'hygiene' ? (
                      sosDispatched
                        ? '✅ Municipal Sanitation Rapid Squad & Ward Disinfection Crew Dispatched! ETA: ~6 mins with chemical neutralizing kit.'
                        : `Transmitting red-alert to MCD Sanitation Division & nearest 3 Promate Cleaners in ${sosCountdown}s...`
                    ) : (
                      sosDispatched
                        ? 'Nearest 3 Emergency Artisans (Electrician & Plumber) dispatched! Responding in ~4 minutes.'
                        : `Broadcasting emergency distress alert to verified workers within 1.5 km in ${sosCountdown}s...`
                    )}
                  </p>
                </div>
              </div>

              {/* Action Buttons: Helplines & Cancel */}
              <div className="flex items-center gap-2 flex-wrap ml-auto">
                {sosType === 'hygiene' && (
                  <>
                    <a
                      href="tel:1969"
                      className="px-3 py-1.5 bg-white text-red-700 hover:bg-red-50 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1 shadow-md transition-all active:scale-95"
                    >
                      <PhoneCall size={12} />
                      <span>Call 1969 Swachhata</span>
                    </a>
                    <a
                      href="tel:112"
                      className="px-2.5 py-1.5 bg-black/40 hover:bg-black/60 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1"
                    >
                      <PhoneCall size={12} />
                      <span>112</span>
                    </a>
                  </>
                )}
                {sosDispatched && (
                  <span className="px-3 py-1.5 bg-emerald-500 text-white rounded-xl text-xs font-black flex items-center gap-1 shadow-sm">
                    <CheckCircle2 size={13} /> SQUAD EN ROUTE
                  </span>
                )}
                <button
                  type="button"
                  onClick={handleCancelSos}
                  className="px-3 py-1.5 bg-black/50 hover:bg-black/70 text-white rounded-xl text-xs font-bold transition-all cursor-pointer border border-white/20"
                >
                  Dismiss / Cancel
                </button>
              </div>
            </div>

            {/* If Dispatched: Show Live Responders Card */}
            {sosDispatched && sosType === 'hygiene' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 border-t border-red-500/50 text-xs">
                <div className="bg-black/30 p-2 rounded-xl flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping flex-shrink-0" />
                  <div>
                    <span className="font-bold text-white block text-[11px]">Ramesh Kumar (MCD Supervisor)</span>
                    <span className="text-[10px] text-red-200">Van: DL-01-MCD-402 • 450m away</span>
                  </div>
                </div>
                <div className="bg-black/30 p-2 rounded-xl flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping flex-shrink-0" />
                  <div>
                    <span className="font-bold text-white block text-[11px]">Arun Balmiki (Sanitation Lead)</span>
                    <span className="text-[10px] text-red-200">Biohazard containment kit ready</span>
                  </div>
                </div>
                <div className="bg-black/30 p-2 rounded-xl flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping flex-shrink-0" />
                  <div>
                    <span className="font-bold text-white block text-[11px]">Chemical Disinfection</span>
                    <span className="text-[10px] text-red-200">Anti-larval spray squad dispatched</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* -------------------------------------------------------------
          MULTI-COLUMN WORKSPACE ARCHITECTURE (3-COLUMN LAYOUT GRID)
         ------------------------------------------------------------- */}
      <main className="flex-1 max-w-7xl mx-auto w-full p-4 sm:p-6 pb-36 sm:pb-24">
        {/* Profile Context Banner (Separate Profile for Customer vs Worker) */}
        <div className={`p-4 rounded-3xl border mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm transition-all ${
          portalMode === 'worker'
            ? 'bg-gradient-to-r from-[#064E3B] via-[#0F172A] to-[#1E293B] text-white border-emerald-500/40'
            : 'bg-gradient-to-r from-[#7C2D12] via-[#0F172A] to-[#1E293B] text-white border-orange-500/40'
        }`}>
          <div className="flex items-center gap-3.5">
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center font-black shadow-md flex-shrink-0 ${
              portalMode === 'worker' ? 'bg-emerald-600 text-white' : 'bg-orange-500 text-white'
            }`}>
              {portalMode === 'worker' ? <Briefcase size={22} /> : <User size={22} />}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base font-black tracking-tight text-white">
                  {portalMode === 'worker'
                    ? 'Worker Pro Profile: Civic Sanitation Gigs & Heavy Labor Nutrition'
                    : 'Customer Profile: Civic Hazard Reporting & Family Health Radar'}
                </h3>
                <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full border ${
                  portalMode === 'worker'
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                    : 'bg-orange-500/20 text-orange-300 border-orange-500/30'
                }`}>
                  {portalMode === 'worker' ? '0% Commission Active' : 'Citizen Watchdog Active'}
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                {portalMode === 'worker'
                  ? 'Sanitation bounties on Google Maps radar • 2,400 kcal & heavy labor protein tracking • ₹5 pocket-friendly boosters'
                  : 'Report local biohazards with Google Maps pins • 7-Day Swachhata Govt SLA • Drinking water & dengue outbreak diagnostics'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start md:self-auto flex-shrink-0 flex-wrap">
            {onBackToMainApp && (
              <button
                type="button"
                onClick={onBackToMainApp}
                className="px-3.5 py-2 rounded-xl text-xs font-black uppercase tracking-wider bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-md transition-all flex items-center gap-1.5 active:scale-95 cursor-pointer"
                title="Return to Main Window (Hire Workers)"
              >
                <ArrowLeft size={14} className="text-slate-950 stroke-[3]" />
                <span>Hire Workers (Main Window)</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => handleShareProfile()}
              className="px-3.5 py-2 rounded-xl text-xs font-black uppercase tracking-wider bg-white/10 hover:bg-white/20 text-white border border-white/25 shadow-sm transition-all flex items-center gap-1.5 active:scale-95 cursor-pointer"
              title="Share public artisan profile link using native Web Share API"
            >
              <Share2 size={13} className="text-amber-300" />
              <span>Share Profile</span>
            </button>

            <button
              type="button"
              onClick={() => setShowSocialPortfolioBar(!showSocialPortfolioBar)}
              className="px-3.5 py-2 rounded-xl text-xs font-black uppercase tracking-wider bg-white/10 hover:bg-white/20 text-white border border-white/25 shadow-sm transition-all flex items-center gap-1.5 active:scale-95 cursor-pointer"
              title="Link & Showcase Instagram, Facebook & LinkedIn Profiles"
            >
              <Globe size={13} className="text-pink-300" />
              <span>Social Profiles</span>
            </button>

            <button
              type="button"
              onClick={() => setPortalMode(portalMode === 'worker' ? 'customer' : 'worker')}
              className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider shadow-sm transition-all flex items-center gap-1.5 active:scale-95 cursor-pointer ${
                portalMode === 'worker'
                  ? 'bg-orange-500 hover:bg-orange-400 text-slate-950 font-bold'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white font-bold'
              }`}
            >
              <span>Switch to {portalMode === 'worker' ? 'Customer Profile' : 'Worker Profile'}</span>
              <ArrowRight size={13} />
            </button>
          </div>
        </div>

        {/* Social Media Integration & Portfolio Showcase Section */}
        {showSocialPortfolioBar && (
          <div className="mb-6 p-4 bg-white rounded-3xl border border-slate-200 shadow-sm space-y-3 animate-in fade-in duration-200">
            <div className="flex items-center justify-between flex-wrap gap-2">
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

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setTempSocialProfiles(socialProfiles);
                    setIsEditingSocialProfiles(!isEditingSocialProfiles);
                  }}
                  className="text-[10px] font-black uppercase text-blue-600 bg-blue-50 hover:bg-blue-100 px-3 py-1.5 rounded-xl border border-blue-200 transition-all active:scale-95 cursor-pointer flex items-center gap-1"
                >
                  <Edit3 size={11} />
                  <span>{isEditingSocialProfiles ? 'Cancel' : 'Edit Profiles'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowSocialPortfolioBar(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X size={14} />
                </button>
              </div>
            </div>

            {/* Badges or Edit Form */}
            {!isEditingSocialProfiles ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <a
                  href={socialProfiles.instagram.startsWith('http') ? socialProfiles.instagram : `https://instagram.com/${socialProfiles.instagram.replace('@', '')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-2.5 rounded-xl bg-gradient-to-r from-pink-50 to-purple-50 hover:from-pink-100 border border-pink-200 flex items-center justify-between transition-all"
                  title="View Instagram Portfolio"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-6 h-6 rounded-lg bg-gradient-to-tr from-amber-500 via-rose-500 to-purple-600 text-white flex items-center justify-center flex-shrink-0">
                      <Instagram size={13} />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[9px] font-bold text-pink-900 block uppercase">Instagram</span>
                      <span className="text-xs font-black text-pink-950 truncate block">{socialProfiles.instagram}</span>
                    </div>
                  </div>
                  <ExternalLink size={12} className="text-pink-400" />
                </a>

                <a
                  href={socialProfiles.facebook.startsWith('http') ? socialProfiles.facebook : `https://facebook.com/${socialProfiles.facebook}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-2.5 rounded-xl bg-gradient-to-r from-blue-50 to-sky-50 hover:from-blue-100 border border-blue-200 flex items-center justify-between transition-all"
                  title="View Facebook Profile"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-6 h-6 rounded-lg bg-[#1877F2] text-white flex items-center justify-center flex-shrink-0">
                      <Facebook size={13} />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[9px] font-bold text-blue-900 block uppercase">Facebook</span>
                      <span className="text-xs font-black text-blue-950 truncate block">{socialProfiles.facebook}</span>
                    </div>
                  </div>
                  <ExternalLink size={12} className="text-blue-400" />
                </a>

                <a
                  href={socialProfiles.linkedin.startsWith('http') ? socialProfiles.linkedin : `https://linkedin.com/in/${socialProfiles.linkedin}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-2.5 rounded-xl bg-gradient-to-r from-sky-50 to-indigo-50 hover:from-sky-100 border border-indigo-200 flex items-center justify-between transition-all"
                  title="View LinkedIn Profile"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-6 h-6 rounded-lg bg-[#0A66C2] text-white flex items-center justify-center flex-shrink-0">
                      <Linkedin size={13} />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[9px] font-bold text-indigo-900 block uppercase">LinkedIn</span>
                      <span className="text-xs font-black text-indigo-950 truncate block">{socialProfiles.linkedin}</span>
                    </div>
                  </div>
                  <ExternalLink size={12} className="text-indigo-400" />
                </a>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setSocialProfiles(tempSocialProfiles);
                  setIsEditingSocialProfiles(false);
                  setShareToast('✓ Social portfolio profiles saved & linked to public profile!');
                  setTimeout(() => setShareToast(null), 3500);
                }}
                className="space-y-2 pt-1"
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div>
                    <label className="text-[10px] font-bold text-slate-600 block mb-0.5 flex items-center gap-1">
                      <Instagram size={11} className="text-pink-600" /> Instagram Handle
                    </label>
                    <input
                      type="text"
                      value={tempSocialProfiles.instagram}
                      onChange={(e) => setTempSocialProfiles({ ...tempSocialProfiles, instagram: e.target.value })}
                      placeholder="@handle"
                      className="w-full px-2.5 py-1.5 bg-slate-50 border rounded-xl text-xs font-medium text-slate-900 outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-600 block mb-0.5 flex items-center gap-1">
                      <Facebook size={11} className="text-blue-600" /> Facebook Profile
                    </label>
                    <input
                      type="text"
                      value={tempSocialProfiles.facebook}
                      onChange={(e) => setTempSocialProfiles({ ...tempSocialProfiles, facebook: e.target.value })}
                      placeholder="profile.url"
                      className="w-full px-2.5 py-1.5 bg-slate-50 border rounded-xl text-xs font-medium text-slate-900 outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-600 block mb-0.5 flex items-center gap-1">
                      <Linkedin size={11} className="text-indigo-600" /> LinkedIn Profile
                    </label>
                    <input
                      type="text"
                      value={tempSocialProfiles.linkedin}
                      onChange={(e) => setTempSocialProfiles({ ...tempSocialProfiles, linkedin: e.target.value })}
                      placeholder="linkedin-handle"
                      className="w-full px-2.5 py-1.5 bg-slate-50 border rounded-xl text-xs font-medium text-slate-900 outline-none focus:border-blue-500"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="submit"
                    className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-xs active:scale-95 cursor-pointer"
                  >
                    Save Profiles
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* Global Profile Share Toast */}
        {shareToast && (
          <div className="mb-4 p-3 bg-emerald-900/90 text-white border border-emerald-400 rounded-2xl flex items-center justify-between text-xs font-bold shadow-lg animate-in fade-in duration-200">
            <div className="flex items-center gap-2">
              <CheckCircle2 size={16} className="text-emerald-400 flex-shrink-0" />
              <span>{shareToast}</span>
            </div>
            <button
              type="button"
              onClick={() => setShareToast(null)}
              className="text-white/60 hover:text-white ml-2"
            >
              <X size={14} />
            </button>
          </div>
        )}

        {/* Real-time 500m Geofence Arrival Alert Toast (Dump Truck in User Area) */}
        {geofenceToast && (
          <div className="mb-4 p-4 bg-gradient-to-r from-emerald-600 via-teal-700 to-slate-900 text-white rounded-3xl shadow-xl border-2 border-emerald-300 flex items-center justify-between gap-3 animate-in slide-in-from-top-3 duration-300">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-white text-emerald-800 flex items-center justify-center font-black shadow-md flex-shrink-0 animate-bounce">
                <Truck size={22} />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="bg-red-500 text-white text-[10px] font-black uppercase px-2 py-0.5 rounded-full animate-pulse">
                    🚨 500m Geofence Alert
                  </span>
                  <span className="font-mono text-emerald-200 text-xs font-black">
                    {geofenceToast.truckReg}
                  </span>
                  <span className="text-[11px] text-white/90 font-bold bg-white/20 px-2 py-0.2 rounded">
                    ~{geofenceToast.distanceM}m away (&lt; 500m radius)
                  </span>
                </div>
                <h4 className="text-xs sm:text-sm font-black text-white mt-1">
                  MCD Swachhata Dump Truck entered your society perimeter!
                </h4>
                <p className="text-[11px] text-emerald-100 mt-0.5">
                  Arriving at your gate in ~{geofenceToast.etaMin} mins. Please bring out segregated Wet (Green) & Dry (Blue) waste bins!
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-shrink-0">
              <button
                type="button"
                onClick={playGeofenceArrivalBell}
                className="px-3 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1 shadow transition-all active:scale-95"
                title="Re-play municipal arrival bell"
              >
                <Volume2 size={13} />
                <span className="hidden sm:inline">Ring Bell</span>
              </button>
              <button
                type="button"
                onClick={() => setGeofenceToast(null)}
                className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-all cursor-pointer"
                title="Dismiss alert"
              >
                <X size={15} />
              </button>
            </div>
          </div>
        )}

        {/* =========================================================================
            EMPOWERMENT PLATFORM AI MODULE SWITCHER
            Preserves default 3-Column Hub while integrating AI Skill Coach & Waste Scanner
           ========================================================================= */}
        <div className="mb-6 bg-white p-2 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-2 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setActiveEmpowermentTab('dashboard')}
            className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-2 whitespace-nowrap transition-all cursor-pointer ${
              activeEmpowermentTab === 'dashboard'
                ? 'bg-[#0F172A] text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <LayoutGrid size={14} className={activeEmpowermentTab === 'dashboard' ? 'text-amber-400' : 'text-slate-500'} />
            <span>3-Column Empowerment Hub</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveEmpowermentTab('skill-coach')}
            className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-2 whitespace-nowrap transition-all cursor-pointer ${
              activeEmpowermentTab === 'skill-coach'
                ? 'bg-purple-600 text-white shadow-sm'
                : 'text-purple-900 bg-purple-50/70 hover:bg-purple-100 border border-purple-200/80'
            }`}
          >
            <GraduationCap size={15} className={activeEmpowermentTab === 'skill-coach' ? 'text-amber-300' : 'text-purple-600'} />
            <span>AI Skill Coach (Trade Roadmaps)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveEmpowermentTab('waste-scanner')}
            className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-2 whitespace-nowrap transition-all cursor-pointer ${
              activeEmpowermentTab === 'waste-scanner'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-emerald-900 bg-emerald-50/70 hover:bg-emerald-100 border border-emerald-200/80'
            }`}
          >
            <Recycle size={15} className={activeEmpowermentTab === 'waste-scanner' ? 'text-amber-300' : 'text-emerald-600'} />
            <span>AI Waste Segregation Scanner</span>
          </button>
        </div>

        {activeEmpowermentTab === 'skill-coach' && (
          <div className="mb-8">
            <PersonalSkillCoachModule
              initialTrade={selectedCategory !== 'all' ? selectedCategory : 'plumbing'}
              workerName={portalMode === 'worker' ? 'Arjun Deshmukh' : 'Artisan Learner'}
              onNavigateToBooking={() => setActiveEmpowermentTab('dashboard')}
            />
          </div>
        )}

        {activeEmpowermentTab === 'waste-scanner' && (
          <div className="mb-8">
            <WasteSegregationScannerModule
              onEscalateToCivicReport={(reportData) => {
                handleSendToGovernment(
                  reportData.title,
                  'Solid Waste Decomposition & Biohazard',
                  'Medium',
                  activeLocation,
                  reportData.photoUrl
                );
                setActiveEmpowermentTab('dashboard');
              }}
            />
          </div>
        )}

        {activeEmpowermentTab === 'dashboard' && (
        <>
        {/* =========================================================================
            REAL-TIME WORKER DAILY HEALTH & CALORIE GOALS VISUAL PROGRESS DASHBOARD
            Pulling live data from Nutrition Screener & Pocket Boosters (Module 3)
           ========================================================================= */}
        <div className="mb-6 bg-gradient-to-br from-slate-900 via-[#0B2447] to-slate-950 text-white rounded-3xl p-5 border border-slate-700/80 shadow-xl space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-amber-400 to-orange-500 text-slate-950 flex items-center justify-center font-black shadow-md flex-shrink-0">
                <Flame size={20} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm sm:text-base font-black tracking-tight text-white uppercase">
                    Daily Health & Calories Goal
                  </h3>
                  <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 text-[10px] font-black px-2 py-0.5 rounded-full">
                    Real-time Sync
                  </span>
                </div>
                <p className="text-xs text-slate-300 font-medium mt-0.5">
                  Physical Artisan Labor Standard: <strong>2,400 kcal</strong> • <strong>65g Protein</strong> • <strong>17mg Iron</strong> • <strong>4.0L Water</strong>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
              <button
                type="button"
                onClick={() => handleSyncWithNutritionScreenerMeal(selectedMealIndex)}
                className="px-3 py-1.5 bg-teal-600 hover:bg-teal-500 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 shadow-sm active:scale-95 transition-all cursor-pointer"
                title="Sync calories from the meal currently selected in Column 3 Nutrition Screener"
              >
                <Utensils size={13} />
                <span>Sync Screener Meal</span>
              </button>

              <div className="text-right pl-2 border-l border-white/10">
                <span className="text-[10px] uppercase font-mono text-amber-300 block">Overall Target</span>
                <span className="text-sm font-black font-mono text-emerald-400">
                  {Math.round((dailyHealthIntake.calories / dailyHealthIntake.calTarget) * 100)}% Met
                </span>
              </div>
            </div>
          </div>

          {/* Quick Health Feedback Toast */}
          {healthGoalToast && (
            <div className="p-2.5 bg-emerald-500/20 border border-emerald-400/50 rounded-2xl text-xs font-bold text-emerald-200 flex items-center justify-between animate-in fade-in duration-200">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 size={14} className="text-emerald-400" />
                <span>{healthGoalToast}</span>
              </span>
              <button onClick={() => setHealthGoalToast(null)} className="text-emerald-400 hover:text-white">
                <X size={13} />
              </button>
            </div>
          )}

          {/* 4 Interactive Visual Progress Bars */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {/* 1. Daily Calorie Goal (2,400 kcal) */}
            <div className="p-3.5 bg-white/5 rounded-2xl border border-white/10 space-y-2 hover:bg-white/[0.08] transition-all">
              <div className="flex items-center justify-between text-xs">
                <span className="font-extrabold text-amber-300 flex items-center gap-1">
                  <Flame size={14} /> Calories
                </span>
                <span className="font-mono font-black text-white">
                  {dailyHealthIntake.calories} / {dailyHealthIntake.calTarget} kcal
                </span>
              </div>
              {/* Visual Progress Bar */}
              <div className="w-full h-3 bg-white/10 rounded-full overflow-hidden p-0.5">
                <div
                  className="h-full bg-gradient-to-r from-amber-400 to-orange-500 rounded-full transition-all duration-500 shadow-sm"
                  style={{
                    width: `${Math.min(100, Math.round((dailyHealthIntake.calories / dailyHealthIntake.calTarget) * 100))}%`
                  }}
                />
              </div>
              <div className="flex items-center justify-between text-[10px] text-slate-400">
                <span>{Math.round((dailyHealthIntake.calories / dailyHealthIntake.calTarget) * 100)}% achieved</span>
                <span className="text-amber-200 font-bold">
                  {Math.max(0, dailyHealthIntake.calTarget - dailyHealthIntake.calories)} kcal left
                </span>
              </div>
            </div>

            {/* 2. Protein Muscle Repair Goal (65g) */}
            <div className="p-3.5 bg-white/5 rounded-2xl border border-white/10 space-y-2 hover:bg-white/[0.08] transition-all">
              <div className="flex items-center justify-between text-xs">
                <span className="font-extrabold text-blue-300 flex items-center gap-1">
                  <Activity size={14} /> Muscle Protein
                </span>
                <span className="font-mono font-black text-white">
                  {dailyHealthIntake.protein} / {dailyHealthIntake.proteinTarget} g
                </span>
              </div>
              {/* Visual Progress Bar */}
              <div className="w-full h-3 bg-white/10 rounded-full overflow-hidden p-0.5">
                <div
                  className="h-full bg-gradient-to-r from-blue-400 to-indigo-500 rounded-full transition-all duration-500 shadow-sm"
                  style={{
                    width: `${Math.min(100, Math.round((dailyHealthIntake.protein / dailyHealthIntake.proteinTarget) * 100))}%`
                  }}
                />
              </div>
              <div className="flex items-center justify-between text-[10px] text-slate-400">
                <span>{Math.round((dailyHealthIntake.protein / dailyHealthIntake.proteinTarget) * 100)}% achieved</span>
                <span className="text-blue-200 font-bold">
                  {Math.max(0, dailyHealthIntake.proteinTarget - dailyHealthIntake.protein)}g left
                </span>
              </div>
            </div>

            {/* 3. Anemia Defense Iron Goal (17mg) */}
            <div className="p-3.5 bg-white/5 rounded-2xl border border-white/10 space-y-2 hover:bg-white/[0.08] transition-all">
              <div className="flex items-center justify-between text-xs">
                <span className="font-extrabold text-rose-300 flex items-center gap-1">
                  <Heart size={14} /> Blood Iron (Hb)
                </span>
                <span className="font-mono font-black text-white">
                  {dailyHealthIntake.ironMg} / {dailyHealthIntake.ironTarget} mg
                </span>
              </div>
              {/* Visual Progress Bar */}
              <div className="w-full h-3 bg-white/10 rounded-full overflow-hidden p-0.5">
                <div
                  className="h-full bg-gradient-to-r from-rose-400 to-red-500 rounded-full transition-all duration-500 shadow-sm"
                  style={{
                    width: `${Math.min(100, Math.round((dailyHealthIntake.ironMg / dailyHealthIntake.ironTarget) * 100))}%`
                  }}
                />
              </div>
              <div className="flex items-center justify-between text-[10px] text-slate-400">
                <span>{Math.round((dailyHealthIntake.ironMg / dailyHealthIntake.ironTarget) * 100)}% achieved</span>
                <span className="text-rose-200 font-bold">
                  {(dailyHealthIntake.ironTarget - dailyHealthIntake.ironMg > 0) ? (dailyHealthIntake.ironTarget - dailyHealthIntake.ironMg).toFixed(1) : 0}mg left
                </span>
              </div>
            </div>

            {/* 4. Hydration Goal (4.0L) */}
            <div className="p-3.5 bg-white/5 rounded-2xl border border-white/10 space-y-2 hover:bg-white/[0.08] transition-all">
              <div className="flex items-center justify-between text-xs">
                <span className="font-extrabold text-teal-300 flex items-center gap-1">
                  <Droplets size={14} /> Hydration
                </span>
                <span className="font-mono font-black text-white">
                  {dailyHealthIntake.waterLiters} / {dailyHealthIntake.waterTarget} L
                </span>
              </div>
              {/* Visual Progress Bar */}
              <div className="w-full h-3 bg-white/10 rounded-full overflow-hidden p-0.5">
                <div
                  className="h-full bg-gradient-to-r from-teal-400 to-cyan-500 rounded-full transition-all duration-500 shadow-sm"
                  style={{
                    width: `${Math.min(100, Math.round((dailyHealthIntake.waterLiters / dailyHealthIntake.waterTarget) * 100))}%`
                  }}
                />
              </div>
              <div className="flex items-center justify-between text-[10px] text-slate-400">
                <span>{Math.round((dailyHealthIntake.waterLiters / dailyHealthIntake.waterTarget) * 100)}% achieved</span>
                <span className="text-cyan-200 font-bold">
                  {(dailyHealthIntake.waterTarget - dailyHealthIntake.waterLiters > 0) ? (dailyHealthIntake.waterTarget - dailyHealthIntake.waterLiters).toFixed(1) : 0}L left
                </span>
              </div>
            </div>
          </div>

          {/* Quick-Log Pocket Nutrition Boosters Bar */}
          <div className="pt-2 border-t border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5">
            <span className="text-[11px] font-extrabold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
              <span>⚡ Quick Micro-Boosters:</span>
              <span className="text-[10px] text-slate-400 font-normal">Tap to log real food intake</span>
            </span>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar w-full sm:w-auto pb-0.5">
              <button
                type="button"
                onClick={() => handleAddNutrientBooster('₹5 Jaggery (Gur)', 140, 0.5, 3.5)}
                className="px-2.5 py-1 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-400/30 rounded-xl text-[10px] font-black uppercase whitespace-nowrap active:scale-95 transition-all"
              >
                + ₹5 Gur (+3.5mg Fe)
              </button>

              <button
                type="button"
                onClick={() => handleAddNutrientBooster('2 Boiled Eggs', 155, 13, 1.2)}
                className="px-2.5 py-1 bg-blue-500/20 hover:bg-blue-500/30 text-blue-300 border border-blue-400/30 rounded-xl text-[10px] font-black uppercase whitespace-nowrap active:scale-95 transition-all"
              >
                + 2 Eggs (+13g Protein)
              </button>

              <button
                type="button"
                onClick={() => handleAddNutrientBooster('Roasted Chana / Sattu', 180, 9, 2.2)}
                className="px-2.5 py-1 bg-orange-500/20 hover:bg-orange-500/30 text-orange-300 border border-orange-400/30 rounded-xl text-[10px] font-black uppercase whitespace-nowrap active:scale-95 transition-all"
              >
                + Roasted Chana (+9g Pro)
              </button>

              <button
                type="button"
                onClick={() => handleAddNutrientBooster('Buttermilk / Chaas (500ml)', 90, 4, 0.4, 0.5)}
                className="px-2.5 py-1 bg-teal-500/20 hover:bg-teal-500/30 text-teal-300 border border-teal-400/30 rounded-xl text-[10px] font-black uppercase whitespace-nowrap active:scale-95 transition-all"
              >
                + Chaas (+0.5L Water)
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

          {/* =========================================================
              COLUMN 1: HYPER-LOCAL MARKETPLACE & WORKER HUB (MODULE 1)
             ========================================================= */}
          <section className="min-w-0 bg-white rounded-3xl p-5 border border-slate-200/90 shadow-sm flex flex-col space-y-4">
            {/* Column Header */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-[#0F172A] text-emerald-400 flex items-center justify-center font-bold shadow-xs">
                  <Users size={18} />
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <h2 className="text-sm font-black uppercase text-slate-900 tracking-tight">
                      Column 1: Marketplace Hub
                    </h2>
                    <span className="bg-emerald-100 text-emerald-800 text-[9px] font-black px-1.5 py-0.2 rounded">
                      MODULE 1
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 font-medium">
                    Hyper-local worker matching & direct zero-commission booking
                  </p>
                </div>
              </div>
              {onBackToMainApp && (
                <button
                  type="button"
                  onClick={onBackToMainApp}
                  className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded-xl text-[11px] font-black flex items-center gap-1 shadow-2xs transition-all active:scale-95 cursor-pointer"
                  title="Return to Main Window (Hire Workers)"
                >
                  <ArrowLeft size={12} className="stroke-[3]" />
                  <span className="hidden sm:inline">Main Window</span>
                  <span className="sm:hidden">Exit</span>
                </button>
              )}
            </div>

            {/* Zero-Commission & Subscription Pricing Model Banner (Promates Only - Never Customer/Column 3) */}
            {portalMode === 'worker' && (
            <div className="p-3 bg-gradient-to-r from-emerald-600 to-teal-700 text-white rounded-2xl shadow-sm space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-wider text-emerald-200">
                  0% PLATFORM CUT GUARANTEE
                </span>
                <span className="bg-white/20 text-white text-[9px] font-bold px-2 py-0.5 rounded-full">
                  Workers Keep 100%
                </span>
              </div>
              <p className="text-xs font-extrabold leading-snug">
                Workers keep 100% of their earnings. Platform runs solely on flat micro-subscriptions.
              </p>

              {/* Worker Subscription Tier Selector */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setSubscriptionTier('monthly')}
                  className={`p-2 rounded-xl text-left border transition-all ${
                    subscriptionTier === 'monthly'
                      ? 'bg-white text-slate-900 border-white shadow-xs'
                      : 'bg-white/10 text-white border-white/20 hover:bg-white/15'
                  }`}
                >
                  <div className="flex items-center gap-1">
                    <Crown size={12} className="text-amber-400" />
                    <span className="text-[10px] font-black">Pro Monthly Pass</span>
                  </div>
                  <span className="text-xs font-mono font-black mt-0.5 block">₹99 / month</span>
                  <span className="text-[9px] opacity-80">Unlimited zero-fee leads</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSubscriptionTier('daily')}
                  className={`p-2 rounded-xl text-left border transition-all ${
                    subscriptionTier === 'daily'
                      ? 'bg-white text-slate-900 border-white shadow-xs'
                      : 'bg-white/10 text-white border-white/20 hover:bg-white/15'
                  }`}
                >
                  <div className="flex items-center gap-1">
                    <Zap size={12} className="text-amber-400" />
                    <span className="text-[10px] font-black">Daily Flex Pass</span>
                  </div>
                  <span className="text-xs font-mono font-black mt-0.5 block">₹10 / day</span>
                  <span className="text-[9px] opacity-80">Pay-as-you-work flex</span>
                </button>
              </div>

              {/* Priority Boost Toggle */}
              <div className="flex items-center justify-between bg-black/20 p-2 rounded-xl text-[10px] font-bold text-white">
                <span className="flex items-center gap-1">
                  <Sparkles size={11} className="text-amber-300" />
                  <span>Priority Map Boost (₹50/3 days)</span>
                </span>
                <button
                  type="button"
                  onClick={() => setPriorityBoostActive(!priorityBoostActive)}
                  className={`px-2 py-0.5 rounded text-[9px] font-black uppercase ${
                    priorityBoostActive ? 'bg-amber-400 text-slate-950' : 'bg-white/20 text-white'
                  }`}
                >
                  {priorityBoostActive ? 'Active (★ Top)' : 'Enable ₹50'}
                </button>
              </div>

              {/* AI Skill Coach Launch Strip */}
              <button
                type="button"
                onClick={() => setActiveEmpowermentTab('skill-coach')}
                className="w-full py-2 px-3 bg-white/15 hover:bg-white/25 text-white border border-white/25 rounded-xl text-[11px] font-black uppercase tracking-wider flex items-center justify-between transition-all cursor-pointer"
              >
                <span className="flex items-center gap-1.5">
                  <GraduationCap size={14} className="text-amber-300" />
                  <span>Open AI Skill Coach & Roadmaps</span>
                </span>
                <ArrowRight size={13} />
              </button>

              {/* Optional National Skill Certification Certificate Strip */}
              <button
                type="button"
                onClick={() => setIsNationalSkillModalOpen(true)}
                className="w-full py-2 px-3 bg-black/20 hover:bg-black/30 text-white border border-amber-300/40 rounded-xl text-[11px] font-black uppercase tracking-wider flex items-center justify-between transition-all cursor-pointer"
              >
                <span className="flex items-center gap-1.5 min-w-0">
                  <Award size={14} className="text-amber-300 flex-shrink-0" />
                  <span className="truncate">
                    {workerSkillCert
                      ? `National Skill Cert: ${workerSkillCert.scheme}`
                      : 'National Skill Certificate (Optional)'}
                  </span>
                </span>
                <span className={`px-1.5 py-0.5 rounded text-[9px] font-black flex-shrink-0 ${
                  workerSkillCert ? 'bg-emerald-400 text-slate-950' : 'bg-amber-400/20 text-amber-200 border border-amber-300/40'
                }`}>
                  {workerSkillCert ? '✓ Added' : 'Optional'}
                </span>
              </button>
            </div>
            )}

            {/* Hyper-Local Pincode Search & Filters */}
            <div className="space-y-2">
              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={pincodeSearch}
                  onChange={(e) => setPincodeSearch(e.target.value)}
                  placeholder="Enter Pincode (e.g., 110091) or Area..."
                  className="w-full pl-9 pr-20 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-bold text-slate-800 outline-none focus:border-emerald-500"
                />
                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-mono bg-slate-200 text-slate-700 px-2 py-0.5 rounded-lg">
                  Mayur Vihar
                </span>
              </div>

              {/* Category Pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-[11px] font-bold">
                {[
                  { id: 'all', label: 'All Services' },
                  { id: 'plumbing', label: 'Plumbing' },
                  { id: 'electrical', label: 'Electrical' },
                  { id: 'sanitation', label: 'Sanitation' },
                  { id: 'carpentry', label: 'Carpentry' },
                  { id: 'medical', label: 'Medical Aid' }
                ].map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`px-2.5 py-1 rounded-xl whitespace-nowrap transition-all ${
                      selectedCategory === cat.id
                        ? 'bg-[#0F172A] text-white shadow-xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Live Interactive Map Preview Banner */}
            <div className="p-3 bg-slate-100 rounded-2xl border border-slate-200 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <Navigation size={15} className="text-emerald-600 animate-pulse" />
                <div>
                  <span className="font-extrabold text-slate-900 block text-xs">
                    Live GPS Radar: 110091
                  </span>
                  <span className="text-[10px] text-slate-500">
                    3 Verified Workers Active within 1.2 km radius
                  </span>
                </div>
              </div>
              <span className="text-[10px] font-black uppercase bg-emerald-600 text-white px-2 py-1 rounded-lg">
                ETA: 6-8 MINS
              </span>
            </div>

            {/* Scheduled Booking with Automated 30-Min Notification (JobCard Component) */}
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 block">
                  Scheduled Booking (Automated 30m Push Alert System)
                </span>
                <span className="text-[9px] font-bold text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded">
                  30m Auto-Reminder
                </span>
              </div>
              {scheduledJobs.map((job) => (
                <JobCard
                  key={job.id}
                  job={job}
                  onSelect={() => {
                    if (onBookWorker) {
                      onBookWorker(toFullWorker(workersList[0]), { openBargain: true });
                    } else {
                      handleOpenBargain(workersList[0]);
                    }
                  }}
                  onNavigateWorkSite={(j) => {
                    setShareToast(`Routing to work site: ${j.location}`);
                    setTimeout(() => setShareToast(null), 3500);
                  }}
                  onOpenWalletQr={() => setShowUpiQrModal(true)}
                  isWorker={portalMode === 'worker'}
                />
              ))}
            </div>

            {/* Verified Worker Cards Feed */}
            <div className="space-y-3 pt-1">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 block">
                Nearby Verified Artisans (Govt ID Checked)
              </span>

              {workersList
                .filter(w => selectedCategory === 'all' || w.category === selectedCategory)
                .map((worker) => (
                  <div
                    key={worker.id}
                    className="p-3.5 rounded-2xl border border-slate-200 hover:border-emerald-500/80 bg-white transition-all shadow-xs space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <img
                          src={worker.photoUrl}
                          alt={worker.name}
                          className="w-12 h-12 rounded-2xl object-cover border border-slate-200"
                        />
                        <div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <h4 className="font-extrabold text-sm text-slate-900">{worker.name}</h4>
                            {/* Dynamic Pro Badge based on rating */}
                            {worker.rating >= 4.8 ? (
                              <span className="text-[9px] font-black uppercase tracking-wider bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-300 text-slate-950 px-2 py-0.5 rounded-full shadow-xs flex items-center gap-0.5 border border-amber-300/80">
                                <Sparkles size={10} className="fill-amber-950 text-amber-950" />
                                <span>Pro Elite (4.8+ ★)</span>
                              </span>
                            ) : worker.rating >= 4.5 ? (
                              <span className="text-[9px] font-black uppercase tracking-wider bg-emerald-600 text-white px-2 py-0.5 rounded-full shadow-xs flex items-center gap-0.5">
                                <ShieldCheck size={10} className="text-white" />
                                <span>Pro Verified</span>
                              </span>
                            ) : (
                              <span className="text-[9px] font-bold uppercase tracking-wider bg-slate-200 text-slate-700 px-1.5 py-0.5 rounded-md">
                                <span>Certified</span>
                              </span>
                            )}
                            {worker.isPriority && (
                              <span className="text-[9px] bg-amber-100 text-amber-900 font-black px-1.5 py-0.2 rounded flex items-center gap-0.5">
                                <Sparkles size={9} /> Boost
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 font-medium">{worker.trade}</p>
                          <div className="flex items-center gap-2 mt-0.5 text-[11px]">
                            <span className="font-bold text-amber-600 flex items-center gap-0.5">
                              <Star size={11} className="fill-amber-400 text-amber-400" />
                              {worker.rating} ({worker.reviewsCount})
                            </span>
                            <span className="text-slate-300">•</span>
                            <span className="text-slate-600 font-medium">{worker.distance} km away</span>
                          </div>
                        </div>
                      </div>

                      <div className="text-right">
                        <span className="text-base font-black font-mono text-[#0B2447] block">
                          ₹{worker.basePrice}
                        </span>
                        <span className="text-[9px] text-emerald-700 font-bold bg-emerald-50 px-1.5 py-0.2 rounded">
                          0% Cut
                        </span>
                      </div>
                    </div>

                    {/* Trust Badges */}
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {worker.badges.map((badge, idx) => (
                        <span
                          key={idx}
                          className="text-[9px] font-black uppercase tracking-wider bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md flex items-center gap-1"
                        >
                          <ShieldCheck size={10} className="text-emerald-600" />
                          {badge}
                        </span>
                      ))}
                    </div>

                    {/* Action Buttons: Negotiate / Bargain vs Book Direct */}
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          if (onBookWorker) {
                            onBookWorker(toFullWorker(worker), { openBargain: true });
                          } else {
                            handleOpenBargain(worker);
                          }
                        }}
                        className="flex-1 py-2 px-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1 transition-all active:scale-95 shadow-xs cursor-pointer"
                      >
                        <Tag size={13} />
                        <span>Negotiate</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (onBookWorker) {
                            onBookWorker(toFullWorker(worker), { openBargain: false });
                          } else {
                            setSelectedWorkerForBargain(worker);
                            setShowUpiQrModal(true);
                          }
                        }}
                        className="flex-1 py-2 px-2.5 bg-[#0F172A] hover:bg-slate-800 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1 transition-all active:scale-95 shadow-xs cursor-pointer"
                      >
                        <Zap size={13} className="text-emerald-400" />
                        <span>Book Pro</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setSelectedWorkerForBargain(worker);
                          setShowUpiQrModal(true);
                        }}
                        className="p-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-xl transition-all active:scale-95 cursor-pointer flex-shrink-0"
                        title="Open Direct 0%-Fee UPI QR"
                      >
                        <QrCode size={15} />
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          </section>

          {/* =========================================================
              COLUMN 2: CIVIC HYGIENE MODULE (SEPARATE PROFILES: WORKER VS CUSTOMER)
             ========================================================= */}
          <section className="min-w-0 bg-white rounded-3xl p-5 border border-slate-200/90 shadow-sm flex flex-col space-y-4">
            {portalMode === 'worker' ? (
              /* =======================================================
                 WORKER CIVIC HYGIENE PROFILE: PAID SANITATION BOUNTIES
                 ======================================================= */
              <div className="space-y-4">
                {/* Column Header */}
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-2xl bg-emerald-600 text-white flex items-center justify-center font-bold shadow-xs">
                      <IndianRupee size={18} />
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <h2 className="text-sm font-black uppercase text-slate-900 tracking-tight">
                          Column 2: Civic Sanitation Gigs
                        </h2>
                        <span className="bg-emerald-100 text-emerald-800 text-[9px] font-black px-1.5 py-0.2 rounded">
                          WORKER PROFILE
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 font-medium">
                        Claim civic cleanups • Geotagged proof • Instant direct UPI payout
                      </p>
                    </div>
                  </div>
                  <span className="text-[10px] font-black font-mono bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-1 rounded-xl">
                    0% Platform Cut
                  </span>
                </div>

                {/* Interactive Google Mini-Map for Worker */}
                <CivicHazardMiniMap
                  portalMode="worker"
                  hazards={hazardsList}
                  activeHazardId={activeHazard.id}
                  userLocation={{ lat: userCoords.lat, lng: userCoords.lng, area: activeLocation }}
                  onRequestGpsLocation={handleLocateUserGps}
                  onSelectHazard={(hz) => {
                    setSelectedHazardId(hz.id);
                  }}
                  onClaimTask={(hz) => {
                    setSelectedHazardId(hz.id);
                    setAcceptedSanitationGigId(hz.id);
                    setSanitationPayoutAmount(hz.payoutRupees || 650);
                    setSanitationPayoutReceived(false);
                    setSanitationCompletionPhoto(null);
                  }}
                  height="265px"
                />

                {/* Active Sanitation Gig Action Card */}
                <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <img
                        src={activeHazard.imageUrl}
                        alt={activeHazard.title}
                        className="w-12 h-12 rounded-xl object-cover border border-white shadow-xs flex-shrink-0"
                      />
                      <div>
                        <span className="text-[9px] font-black uppercase text-red-600 block">
                          {activeHazard.riskLevel} Risk Biohazard • {activeHazard.category}
                        </span>
                        <h4 className="text-xs font-black text-slate-900 leading-tight">
                          {activeHazard.title}
                        </h4>
                        <span className="text-[10px] text-slate-500 font-mono">
                          📍 {activeHazard.location} ({activeHazard.ticketId})
                        </span>
                      </div>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <span className="text-sm font-black font-mono text-emerald-800 block">
                        ₹{activeHazard.payoutRupees || 650}
                      </span>
                      <span className="text-[9px] text-emerald-700 font-bold bg-emerald-100 px-1.5 py-0.2 rounded">
                        100% Direct Cash
                      </span>
                    </div>
                  </div>

                  {/* Gig Acceptance & Verification Flow */}
                  {acceptedSanitationGigId === activeHazard.id ? (
                    <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 space-y-2.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-extrabold text-emerald-950 flex items-center gap-1">
                          <CheckCircle2 size={13} className="text-emerald-600" />
                          Gig Claimed • Ready for Completion Proof
                        </span>
                        <span className="text-[10px] font-mono bg-white px-2 py-0.5 rounded border border-emerald-200 text-emerald-800">
                          ID: {activeHazard.ticketId}
                        </span>
                      </div>

                      {/* Work Proof Photo Upload Area */}
                      {!sanitationCompletionPhoto ? (
                        <div className="space-y-2">
                          <div className="p-2.5 bg-white rounded-xl border border-dashed border-emerald-300 text-center space-y-1.5">
                            <Camera size={18} className="mx-auto text-emerald-600" />
                            <p className="text-[11px] font-bold text-slate-700">
                              Submit Geotagged Cleanup Completion Photo
                            </p>
                            <span className="text-[9px] text-slate-400 block font-mono">
                              Timestamp: 02-Oct-2026, 16:45 IST • GPS: {activeHazard.lat.toFixed(4)}° N, {activeHazard.lng.toFixed(4)}° E
                            </span>
                            <div className="flex items-center justify-center gap-2 pt-1 flex-wrap">
                              <button
                                type="button"
                                onClick={() => {
                                  setCleaningCameraConfig({
                                    title: 'Click Cleanup Completion Proof',
                                    subtitle: `Take photo of cleaned location at ${activeHazard.location}`,
                                    watermarkText: `SWACHHATA CLEAN VERIFIED • ${activeHazard.ticketId} • ${activeHazard.lat.toFixed(4)}°N, ${activeHazard.lng.toFixed(4)}°E • ${new Date().toLocaleTimeString('en-IN')}`,
                                    target: 'worker_cleanup'
                                  });
                                  setIsCleaningCameraOpen(true);
                                }}
                                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 shadow-sm active:scale-95 transition-all cursor-pointer"
                                title="Click photo directly through device camera"
                              >
                                <Camera size={13} />
                                <span>Click Camera</span>
                              </button>

                              <label className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 cursor-pointer active:scale-95 transition-all">
                                <Upload size={13} />
                                <span>Upload Photo</span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  capture="environment"
                                  className="hidden"
                                  onChange={(e) => {
                                    if (e.target.files && e.target.files[0]) {
                                      const file = e.target.files[0];
                                      const reader = new FileReader();
                                      reader.onload = (ev) => {
                                        if (ev.target?.result) {
                                          setSanitationCompletionPhoto(ev.target.result as string);
                                        }
                                      };
                                      reader.readAsDataURL(file);
                                    }
                                  }}
                                />
                              </label>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <div className="flex items-center gap-2 p-2 bg-white rounded-xl border border-emerald-200">
                            <img
                              src={sanitationCompletionPhoto}
                              alt="Work Proof"
                              className="w-14 h-14 rounded-lg object-cover border"
                            />
                            <div className="text-xs">
                              <span className="text-[9px] font-black uppercase text-emerald-700 block">
                                Verified Cleaned Site
                              </span>
                              <span className="font-mono text-[10px] text-slate-600 block">
                                Lat: {activeHazard.lat.toFixed(4)}° N • Lng: {activeHazard.lng.toFixed(4)}° E
                              </span>
                              <span className="text-[9px] text-slate-400 font-mono">
                                02-Oct-2026 16:45 IST (Aadhaar Verified)
                              </span>
                            </div>
                          </div>

                          {!sanitationPayoutReceived ? (
                            <button
                              type="button"
                              onClick={() => handleCompleteSanitationGig(activeHazard.id)}
                              className="w-full py-2.5 bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-500 hover:to-teal-600 text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-md flex items-center justify-center gap-1.5 active:scale-95 transition-all"
                            >
                              <IndianRupee size={13} />
                              <span>Verify & Claim Instant Payout (₹{sanitationPayoutAmount})</span>
                            </button>
                          ) : (
                            <div className="p-2.5 bg-emerald-100 border border-emerald-300 rounded-xl text-center space-y-1">
                              <span className="text-xs font-black text-emerald-900 flex items-center justify-center gap-1">
                                <CheckCircle2 size={14} className="text-emerald-700" />
                                Instant Payout Transferred: ₹{sanitationPayoutAmount}
                              </span>
                              <p className="text-[10px] text-emerald-800 font-mono">
                                Transferred to Worker UPI (0% platform cut) • Ref: UPI/MCD-{activeHazard.ticketId} • Map Pin Updated to Resolved ✓
                              </p>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setAcceptedSanitationGigId(activeHazard.id);
                        setSanitationPayoutAmount(activeHazard.payoutRupees || 650);
                        setSanitationPayoutReceived(false);
                        setSanitationCompletionPhoto(null);
                      }}
                      className="w-full py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-xs flex items-center justify-center gap-1.5 active:scale-95 transition-all"
                    >
                      <CheckCircle2 size={13} />
                      <span>Accept Civic Cleanup Task (+₹{activeHazard.payoutRupees || 650})</span>
                    </button>
                  )}
                </div>

                {/* Other Available Community Sanitation Gigs */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 block">
                      Local Civic Hazard Spots (Google Maps Interactive Pins):
                    </span>
                    <span className="text-[9px] font-mono text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded">
                      {hazardsList.filter(h => h.status !== 'resolved').length} Active Bounties
                    </span>
                  </div>
                  <div className="space-y-1.5 max-h-56 overflow-y-auto pr-0.5">
                    {hazardsList.map((hz) => (
                      <div
                        key={hz.id}
                        onClick={() => {
                          setSelectedHazardId(hz.id);
                          setUploadedHazardPhoto(null);
                        }}
                        className={`p-2.5 rounded-xl border text-xs flex items-center justify-between cursor-pointer transition-all ${
                          selectedHazardId === hz.id 
                            ? 'border-emerald-600 bg-emerald-50/60 ring-1 ring-emerald-500 shadow-2xs' 
                            : 'border-slate-200 bg-white hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <img
                            src={hz.imageUrl}
                            alt={hz.title}
                            className="w-9 h-9 rounded-lg object-cover border flex-shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1">
                              <h5 className="font-extrabold text-slate-900 text-xs truncate">
                                {hz.title}
                              </h5>
                              {hz.status === 'resolved' && (
                                <span className="text-[9px] font-bold text-emerald-700 bg-emerald-100 px-1 py-0.2 rounded">
                                  ✓ Cleared
                                </span>
                              )}
                            </div>
                            <span className="text-[10px] text-slate-500 truncate block">
                              📍 {hz.location}
                            </span>
                          </div>
                        </div>

                        <span className="font-mono font-black text-xs text-emerald-800 flex-shrink-0 bg-emerald-100 px-2 py-0.5 rounded-lg">
                          ₹{hz.payoutRupees || 650}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              /* =======================================================
                 CUSTOMER CIVIC HYGIENE PROFILE: SNAP HAZARD & 7-DAY GOVT ESCALATION ENGINE
                 ======================================================= */
              <div className="space-y-4">
                {/* Column Header */}
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-2xl bg-red-600 text-white flex items-center justify-center font-bold shadow-xs">
                      <AlertTriangle size={18} />
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <h2 className="text-sm font-black uppercase text-slate-900 tracking-tight">
                          Column 2: Civic Hygiene
                        </h2>
                        <span className="bg-red-100 text-red-800 text-[9px] font-black px-1.5 py-0.2 rounded">
                          CUSTOMER PROFILE
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 font-medium">
                        Photo hazard reporting & 7-Day Govt escalation engine
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleTriggerHygieneSos}
                      className="px-2.5 py-1 bg-red-600 hover:bg-red-500 text-white rounded-xl text-[10px] font-black uppercase tracking-wider flex items-center gap-1 shadow-sm animate-pulse active:scale-95 transition-all cursor-pointer"
                      title="Trigger Immediate Civic Biohazard & Sanitation SOS"
                    >
                      <AlertTriangle size={12} />
                      <span>Hygiene SOS</span>
                    </button>
                    <span className="text-[10px] font-black font-mono bg-red-50 text-red-700 border border-red-200 px-2 py-1 rounded-xl">
                      Citizen Watchdog
                    </span>
                  </div>
                </div>

                {/* Interactive Google Mini-Map for Customer */}
                <CivicHazardMiniMap
                  portalMode="customer"
                  hazards={hazardsList}
                  activeHazardId={activeHazard.id}
                  userLocation={{ lat: userCoords.lat, lng: userCoords.lng, area: activeLocation }}
                  onRequestGpsLocation={handleLocateUserGps}
                  onSelectHazard={(hz) => {
                    setSelectedHazardId(hz.id);
                  }}
                  height="265px"
                />

                {/* Real-Time High Severity Local Push Alert Banner */}
                {recentHighSeverityAlert && (
                  <div className="p-3.5 bg-gradient-to-r from-red-600 to-rose-600 text-white rounded-2xl shadow-lg flex items-center justify-between gap-2 border-2 border-white/40 animate-pulse">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center flex-shrink-0">
                        <AlertTriangle size={18} className="text-amber-300" />
                      </div>
                      <div className="truncate">
                        <span className="text-[10px] font-black uppercase tracking-widest text-amber-200 block">
                          🚨 High Severity Hazard Alert Triggered ({recentHighSeverityAlert.timestamp})
                        </span>
                        <span className="text-xs font-bold truncate block">
                          {recentHighSeverityAlert.title} • {recentHighSeverityAlert.location}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setRecentHighSeverityAlert(null)}
                      className="px-2 py-1 bg-black/30 hover:bg-black/50 text-white rounded-lg text-[10px] font-bold flex-shrink-0 cursor-pointer"
                    >
                      Dismiss
                    </button>
                  </div>
                )}

                {/* Prominent Civic Hazard AI Scanner Button with Camera & Severity Diagnostics */}
                <button
                  type="button"
                  onClick={() => setIsHazardAiScannerOpen(true)}
                  className="w-full py-4 px-4 bg-gradient-to-r from-red-600 via-rose-600 to-amber-600 hover:from-red-500 hover:to-amber-500 text-white rounded-2xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2.5 shadow-xl shadow-red-900/30 active:scale-95 transition-all cursor-pointer border-2 border-white/40 ring-4 ring-red-400/30"
                  title="Open Civic Hazard AI Scanner with camera tool to analyze severity and auto-log to dashboard"
                >
                  <div className="w-6 h-6 rounded-lg bg-white/20 flex items-center justify-center flex-shrink-0 animate-bounce">
                    <Camera size={14} className="text-amber-300" />
                  </div>
                  <span>📸 Open Civic Hazard AI Scanner (Camera / Severity Assessment)</span>
                </button>

                {/* SAARTHI AI Waste Segregation Scanner Quick Launch */}
                <button
                  type="button"
                  onClick={() => setActiveEmpowermentTab('waste-scanner')}
                  className="w-full py-3 px-4 bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-500 hover:to-teal-600 text-white rounded-2xl font-black text-xs uppercase tracking-wider flex items-center justify-between gap-2 shadow-md active:scale-95 transition-all cursor-pointer border border-emerald-400/40"
                  title="Open SAARTHI AI Waste Segregation Scanner with live camera and bin disposal guidance"
                >
                  <span className="flex items-center gap-2">
                    <Recycle size={15} className="text-amber-300" />
                    <span>♻️ SAARTHI AI Waste Segregation Scanner (Live Camera)</span>
                  </span>
                  <ArrowRight size={14} />
                </button>

                {/* Recharts Data Visualization: 7-Day Trend of Logged Civic Hazards */}
                <CivicHazardTrendChart />

                {/* Quick Report Sanitation Hazard to Municipal Authorities with 7-Day Tracking */}
                <button
                  type="button"
                  onClick={() => setIsGovtReceiptOpen(true)}
                  className="w-full py-3 px-3 bg-gradient-to-r from-red-600 via-rose-600 to-amber-600 hover:from-red-700 hover:to-amber-700 text-white rounded-2xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg shadow-red-900/30 active:scale-95 transition-all cursor-pointer border-2 border-white/30"
                  title="Instant 1-Tap Municipal Ticket with Automated 7-Day Tracking Updates"
                >
                  <Zap size={15} className="fill-current text-amber-300 animate-bounce" />
                  <span>⚡ Quick Report Sanitation Hazard to Municipal Authorities (Automated 7-Day Tracking Updates)</span>
                </button>

                {/* Quick Toggle: Report New Local Hazard with Live Pin */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 block">
                      Snap Civic Hazard (Report Issue)
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsReportingNewHazard(!isReportingNewHazard)}
                      className="text-[10px] text-emerald-700 font-bold bg-emerald-50 hover:bg-emerald-100 px-2 py-0.5 rounded-lg border border-emerald-200 flex items-center gap-1 transition-all"
                    >
                      <Plus size={11} />
                      <span>{isReportingNewHazard ? 'Close Report Form' : 'Drop New Hazard Pin'}</span>
                    </button>
                  </div>

                  {/* Expandable New Hazard Form with AI Image Analysis */}
                  {isReportingNewHazard && (
                    <div className="p-3.5 bg-gradient-to-b from-red-50/90 to-amber-50/70 border-2 border-red-300 rounded-2xl space-y-3 animate-in slide-in-from-top-2 duration-200 shadow-sm">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-black uppercase tracking-wider text-red-900 flex items-center gap-1">
                          <MapPin size={12} className="text-red-600" />
                          Drop Live Pin on Google Map
                        </span>
                        <span className="text-[9px] font-mono text-slate-600 bg-white px-2 py-0.5 rounded border border-slate-200">
                          GPS: 110091 Local Zone
                        </span>
                      </div>

                      {/* AI-Driven Hazard Photo Upload Section */}
                      <div className="p-2.5 bg-white border border-red-200 rounded-xl space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-black uppercase tracking-wider text-slate-800 flex items-center gap-1">
                            <Camera size={12} className="text-red-600" />
                            AI-Driven Image Analysis & Auto-Fill
                          </span>
                          <span className="text-[9px] font-bold text-amber-700 bg-amber-100 px-1.5 py-0.2 rounded">
                            Auto-Detects Hazard
                          </span>
                        </div>

                        {/* File Upload Dropzone */}
                        <div className="grid grid-cols-2 gap-2">
                          <label className="py-2.5 px-3 bg-red-600 hover:bg-red-700 text-white rounded-xl text-[11px] font-black uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition-all shadow-xs text-center">
                            <Upload size={13} />
                            <span>Upload Photo</span>
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) handleReportImageUpload(file);
                              }}
                            />
                          </label>

                          <button
                            type="button"
                            onClick={() => {
                              setCleaningCameraConfig({
                                title: 'Capture Civic Hazard Photo',
                                subtitle: `Capture dirty location at ${newHazardCustomLocation}`,
                                watermarkText: `CIVIC HAZARD • ${newHazardCustomLocation} • ${new Date().toLocaleTimeString('en-IN')}`,
                                target: 'new_hazard'
                              });
                              setIsCleaningCameraOpen(true);
                            }}
                            className="py-2.5 px-3 bg-slate-900 hover:bg-slate-800 text-amber-300 rounded-xl text-[11px] font-black uppercase tracking-wider flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer border border-slate-700 text-center"
                          >
                            <Camera size={13} />
                            <span>Snap Camera</span>
                          </button>
                        </div>

                        {/* AI Analysis Loading State */}
                        {isAiAnalyzingReportImage && (
                          <div className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-center gap-2.5 animate-pulse">
                            <RefreshCw size={14} className="text-red-600 animate-spin" />
                            <div className="space-y-0.5">
                              <span className="text-[10px] font-black uppercase text-red-900 block">
                                AI Multimodal Vision Inspecting Photo...
                              </span>
                              <span className="text-[9px] text-slate-600">
                                Identifying hazard type, severity level & pre-filling report form...
                              </span>
                            </div>
                          </div>
                        )}

                        {/* Uploaded Photo Preview & Diagnosis */}
                        {reportPhoto && !isAiAnalyzingReportImage && (
                          <div className="space-y-2 pt-1 border-t border-slate-100">
                            <div className="flex gap-2.5 items-center">
                              <img
                                src={reportPhoto}
                                alt="Hazard preview"
                                className="w-16 h-16 rounded-xl object-cover border border-slate-300 shadow-xs flex-shrink-0"
                              />
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-1 flex-wrap">
                                  <span className={`text-[9px] font-black uppercase px-1.5 py-0.2 rounded-full ${
                                    newHazardRisk === 'High' ? 'bg-red-600 text-white' : 'bg-amber-500 text-white'
                                  }`}>
                                    {newHazardRisk} Risk
                                  </span>
                                  {reportAiDiagnosis?.correctedByCitizen && (
                                    <span className="text-[9px] font-black bg-emerald-100 text-emerald-800 px-1.5 py-0.2 rounded flex items-center gap-0.5">
                                      <CheckCircle2 size={10} className="text-emerald-700" />
                                      User-Verified
                                    </span>
                                  )}
                                </div>
                                <h5 className="text-[11px] font-black text-slate-900 truncate mt-0.5">
                                  {newHazardTitle || 'Identified Civic Hazard'}
                                </h5>
                                <p className="text-[10px] text-slate-500 truncate">{newHazardCategory}</p>
                              </div>
                            </div>

                            {/* 'This is wrong? Correct it' Button */}
                            <button
                              type="button"
                              onClick={() => setShowReportCorrectionDrawer(!showReportCorrectionDrawer)}
                              className="w-full py-1.5 px-2.5 bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-950 rounded-lg text-[10px] font-black flex items-center justify-between transition-all cursor-pointer shadow-2xs"
                            >
                              <span className="flex items-center gap-1">
                                <AlertTriangle size={12} className="text-amber-600" />
                                <span>This is wrong? Correct it</span>
                              </span>
                              <span className="font-bold text-[9px] text-amber-800 bg-amber-200 px-1.5 py-0.2 rounded">
                                {showReportCorrectionDrawer ? 'Hide ▲' : 'Re-Classify ▼'}
                              </span>
                            </button>

                            {/* User-Verified Re-Classification Drawer */}
                            {showReportCorrectionDrawer && (
                              <div className="p-2.5 bg-white border-2 border-amber-400 rounded-xl space-y-2 animate-in slide-in-from-top-1 duration-150">
                                <span className="text-[10px] font-black text-slate-900 block">
                                  Select Ground-Truth Classification (1-Tap Re-Classify):
                                </span>
                                <div className="grid grid-cols-2 gap-1.5">
                                  {[
                                    { 
                                      cat: 'Electrical Power Grid & Transmission Hazard',
                                      label: '⚡ Power Grid Arc / Line Fire', 
                                      dept: 'Discom Electricity Utility' 
                                    },
                                    { 
                                      cat: 'Water Pipeline Burst & Urban Flooding',
                                      label: '🚰 Water Main Pipe Burst', 
                                      dept: 'Delhi Jal Board' 
                                    },
                                    { 
                                      cat: 'Road Infrastructure & Traffic Safety Hazard',
                                      label: '🕳️ Road Crater / Pothole', 
                                      dept: 'PWD / NHAI' 
                                    },
                                    { 
                                      cat: 'Open Sewer / Drain Overflow & Sanitation Failure',
                                      label: '☣️ Open Sewer / Manhole', 
                                      dept: 'Drainage Board' 
                                    },
                                    { 
                                      cat: 'Solid Waste Decomposition & Biohazard',
                                      label: '🗑️ Solid Waste Dump Overflow', 
                                      dept: 'MCD Swachhata' 
                                    },
                                    { 
                                      cat: 'Hazardous Materials & Gas Leak Emergency',
                                      label: '🏭 Gas Leak / Chemical Hazard', 
                                      dept: 'Hazmat Emergency' 
                                    },
                                  ].map(item => (
                                    <button
                                      key={item.label}
                                      type="button"
                                      onClick={() => handleCorrectReportClassification(item.cat, item.label.replace(/^.+?\s/, ''), item.dept)}
                                      className="p-1.5 rounded-lg text-left border border-slate-200 hover:border-amber-400 bg-slate-50 hover:bg-amber-50 text-[10px] font-bold text-slate-800 transition-all cursor-pointer"
                                    >
                                      <span className="block leading-tight">{item.label}</span>
                                      <span className="text-[8px] text-slate-500 block">{item.dept}</span>
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Pre-filled / Editable Inputs */}
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-slate-700 block">Hazard Title (AI Pre-Filled):</label>
                        <input
                          type="text"
                          value={newHazardTitle}
                          onChange={(e) => setNewHazardTitle(e.target.value)}
                          placeholder="e.g., High-Voltage Transmission Arc or Stagnant Water"
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-xl text-xs font-semibold text-slate-900 outline-none focus:border-red-500"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10px] font-bold text-slate-700 block">Category:</label>
                          <select
                            value={newHazardCategory}
                            onChange={(e) => setNewHazardCategory(e.target.value)}
                            className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded-xl text-xs font-medium text-slate-800 outline-none"
                          >
                            <option value="Electrical Power Grid & Transmission Hazard">⚡ Electrical Grid / Arc Fire</option>
                            <option value="Water Pipeline Burst & Urban Flooding">🚰 Water Pipeline Rupture</option>
                            <option value="Road Infrastructure & Traffic Safety Hazard">🕳️ Road Crater / Cave-In</option>
                            <option value="Vector Disease Breeding Site / Stagnant Water">Stagnant Water / Mosquito</option>
                            <option value="Solid Waste Decomposition & Biohazard">Overflowing Garbage Dump</option>
                            <option value="Stormwater Clogging & Sanitation Failure">Blocked Drain / Sludge</option>
                            <option value="Open Sewer / Drain Overflow & Sanitation Failure">Open Sewer / Manhole</option>
                          </select>
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-slate-700 block">Risk Priority:</label>
                          <select
                            value={newHazardRisk}
                            onChange={(e) => setNewHazardRisk(e.target.value as any)}
                            className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded-xl text-xs font-bold text-slate-800 outline-none"
                          >
                            <option value="High">🔴 High Priority Emergency</option>
                            <option value="Medium">🟡 Medium Sanitation Hazard</option>
                            <option value="Low">🟢 Low Civic Issue</option>
                          </select>
                        </div>
                      </div>

                      {/* Description (Pre-filled by AI) */}
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-700 block">Hazard Description & Safety Impact:</label>
                        <textarea
                          rows={2}
                          value={newHazardDescription}
                          onChange={(e) => setNewHazardDescription(e.target.value)}
                          placeholder="AI automatically details the civic danger here..."
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-xl text-xs font-medium text-slate-800 outline-none focus:border-red-500 resize-none"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-slate-700 block">Street Location / Landmark:</label>
                        <input
                          type="text"
                          value={newHazardCustomLocation}
                          onChange={(e) => setNewHazardCustomLocation(e.target.value)}
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-xl text-xs font-medium text-slate-900 outline-none focus:border-red-500 font-mono"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          handleAddNewHazard(
                            newHazardTitle || 'Reported Local Civic Hazard',
                            newHazardCategory,
                            newHazardRisk,
                            newHazardCustomLocation,
                            reportPhoto || undefined
                          );
                        }}
                        className="w-full py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-md flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer"
                      >
                        <MapPin size={14} />
                        <span>Drop Live Pin & File Swachhata Ticket</span>
                      </button>
                    </div>
                  )}

                  {/* Hazard Presets Selector */}
                  <div className="grid grid-cols-3 gap-1.5">
                    {hazardsList.slice(0, 3).map((hz) => (
                      <button
                        key={hz.id}
                        type="button"
                        onClick={() => {
                          setSelectedHazardId(hz.id);
                          setUploadedHazardPhoto(null);
                        }}
                        className={`p-2 rounded-xl text-left border text-xs transition-all ${
                          selectedHazardId === hz.id && !uploadedHazardPhoto
                            ? 'border-red-600 bg-red-50 text-red-950 font-black ring-1 ring-red-500'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <span className="text-[9px] font-black uppercase text-red-700 block">
                          Spot #{hz.id.replace('hazard-', '')}
                        </span>
                        <span className="text-[10px] line-clamp-1 mt-0.5 font-bold">{hz.title}</span>
                      </button>
                    ))}
                  </div>

                  {/* Selected Hazard Image & Camera Simulation */}
                  <div className="relative rounded-2xl overflow-hidden border border-slate-200 aspect-video bg-slate-900">
                    <img
                      src={uploadedHazardPhoto || activeHazard.imageUrl}
                      alt={activeHazard.title}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/50 to-transparent p-3 text-white">
                      <div className="flex items-center justify-between">
                        <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full border ${
                          activeHazard.riskLevel === 'High' ? 'bg-red-100 text-red-700 border-red-300' : 'bg-amber-100 text-amber-800 border-amber-300'
                        }`}>
                          {activeHazard.riskLevel} RISK HAZARD
                        </span>
                        <span className="text-[10px] font-mono bg-black/60 px-2 py-0.5 rounded text-amber-300">
                          {activeHazard.lat.toFixed(4)}° N, {activeHazard.lng.toFixed(4)}° E
                        </span>
                      </div>
                      <h4 className="font-extrabold text-xs mt-1 text-white truncate">
                        {activeHazard.title}
                      </h4>
                    </div>
                  </div>

                  {/* Snap / Upload Photo Input Buttons */}
                  <div className="flex items-center gap-2 pt-1 flex-wrap">
                    <button
                      type="button"
                      onClick={() => {
                        setCleaningCameraConfig({
                          title: 'Click Dirty Spot Photo Directly',
                          subtitle: `Capture live condition at ${activeHazard.location}`,
                          watermarkText: `SWACHHATA RADAR • ${activeHazard.location} • ${activeHazard.lat.toFixed(4)}°N, ${activeHazard.lng.toFixed(4)}°E • ${new Date().toLocaleTimeString('en-IN')}`,
                          target: 'dirty_spot'
                        });
                        setIsCleaningCameraOpen(true);
                      }}
                      className="flex-1 min-w-[125px] py-2 px-3 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer shadow-xs transition-all active:scale-95"
                      title="Click photo directly through device camera"
                    >
                      <Camera size={14} />
                      <span>Click Camera</span>
                    </button>

                    <label className="py-2 px-3 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer shadow-xs transition-all active:scale-95">
                      <Upload size={14} />
                      <span>Upload</span>
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        className="hidden"
                        onChange={(e) => {
                          if (e.target.files && e.target.files[0]) {
                            const file = e.target.files[0];
                            const reader = new FileReader();
                            reader.onload = (ev) => {
                              if (ev.target?.result) {
                                setUploadedHazardPhoto(ev.target.result as string);
                              }
                            };
                            reader.readAsDataURL(file);
                          }
                        }}
                      />
                    </label>

                    <button
                      type="button"
                      onClick={() => {
                        setAiAssistantTopic('hygiene');
                        setIsAIAssistantOpen(true);
                      }}
                      className="py-2 px-3 bg-slate-800 hover:bg-slate-700 text-amber-300 rounded-xl text-xs font-black uppercase flex items-center gap-1 transition-all active:scale-95 border border-slate-700 shadow-xs cursor-pointer"
                      title="Ask AI Swachhata Mitra"
                    >
                      <Sparkles size={12} />
                      <span>AI Help</span>
                    </button>
                  </div>
                </div>

                {/* AI Hazard Classification Drawer */}
                <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-xs font-black text-slate-900">
                      <Sparkles size={14} className="text-amber-500" />
                      <span>AI Hazard Classification</span>
                    </div>
                    <span className="text-[9px] font-bold text-slate-500">Engine: Ultra-Fast AI Engine</span>
                  </div>

                  <div className="space-y-1.5 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-slate-500 text-[11px]">Identified Category:</span>
                      <span className="font-bold text-slate-900 text-right">{activeHazard.category}</span>
                    </div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-slate-500 text-[11px]">Assessed Risk Level:</span>
                      <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${
                        activeHazard.riskLevel === 'High' ? 'bg-red-100 text-red-700 border-red-300' : 'bg-amber-100 text-amber-800 border-amber-300'
                      }`}>
                        {activeHazard.riskLevel} Priority Biohazard
                      </span>
                    </div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-slate-500 text-[11px]">Extracted Location:</span>
                      <span className="font-mono text-slate-700 text-right text-[11px]">{activeHazard.location} ({activeHazard.pincode})</span>
                    </div>
                  </div>
                </div>

                {/* Official Send Details, Photo & Location to Government Action Box */}
                <div className="p-4 bg-gradient-to-r from-red-50 to-orange-50 rounded-2xl border-2 border-red-300 space-y-2.5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-xl bg-red-600 text-white flex items-center justify-center font-bold flex-shrink-0">
                        <Building2 size={16} />
                      </div>
                      <div>
                        <h4 className="text-xs font-black uppercase text-red-950 tracking-tight">
                          Send Report to Government (MCD)
                        </h4>
                        <span className="text-[10px] text-slate-600">
                          Ward #44 Sanitary Inspector • Central Swachhata Mission
                        </span>
                      </div>
                    </div>
                    <span className="text-[10px] font-mono text-emerald-800 bg-emerald-100 font-bold px-2 py-0.5 rounded-full border border-emerald-300">
                      7-Day SLA
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-700 leading-snug">
                    Transmits this geotagged photograph, GPS coordinates ({activeHazard.lat.toFixed(4)}° N, {activeHazard.lng.toFixed(4)}° E), and category directly to the Delhi Municipal Corporation with official receipt & tracking.
                  </p>

                  <button
                    type="button"
                    onClick={handleSendReportToGovernment}
                    disabled={isSubmittingToGovt}
                    className="w-full py-3 bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-md hover:shadow-lg flex items-center justify-center gap-2 transition-all active:scale-95 cursor-pointer"
                  >
                    {isSubmittingToGovt ? (
                      <>
                        <RefreshCw size={14} className="animate-spin text-white" />
                        <span>{govtSubmissionStep || 'Transmitting to Government...'}</span>
                      </>
                    ) : (
                      <>
                        <Send size={15} />
                        <span>Send Details, Photo & Location to Government</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Automated Government Routing & Escalation Timeline */}
                <div className="p-4 bg-[#0F172A] text-white rounded-2xl space-y-3 shadow-inner">
                  <div className="flex items-center justify-between text-xs border-b border-white/10 pb-2">
                    <div>
                      <span className="text-[9px] font-mono text-emerald-400 uppercase tracking-widest block">
                        SWACHHATA MUNICIPAL TICKET
                      </span>
                      <span className="font-mono font-black text-white text-sm">{activeHazard.ticketId}</span>
                    </div>
                    <span className="text-[10px] bg-white/10 text-slate-300 px-2 py-1 rounded-lg">
                      Ward #44, East Delhi
                    </span>
                  </div>

                  {/* 7-Day Interactive Escalation Stepper */}
                  <div className="space-y-2">
                    <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                      7-Day Government Escalation Engine:
                    </span>

                    <div className="grid grid-cols-3 gap-1.5 text-center text-xs">
                      {/* Day 0 */}
                      <button
                        type="button"
                        onClick={() => setCurrentEscalationDay(0)}
                        className={`p-2 rounded-xl border transition-all ${
                          currentEscalationDay === 0
                            ? 'bg-emerald-600 text-white border-emerald-400 font-black'
                            : 'bg-white/5 text-slate-400 border-white/10'
                        }`}
                      >
                        <span className="text-[9px] block uppercase font-mono">Day 0</span>
                        <span className="text-[10px] font-bold">Filed & Dispatched</span>
                      </button>

                      {/* Day 3 */}
                      <button
                        type="button"
                        onClick={() => setCurrentEscalationDay(3)}
                        className={`p-2 rounded-xl border transition-all ${
                          currentEscalationDay === 3
                            ? 'bg-amber-500 text-slate-950 border-amber-300 font-black'
                            : 'bg-white/5 text-slate-400 border-white/10'
                        }`}
                      >
                        <span className="text-[9px] block uppercase font-mono">Day 3</span>
                        <span className="text-[10px] font-bold">Supervisory Alert</span>
                      </button>

                      {/* Day 7 */}
                      <button
                        type="button"
                        onClick={() => setCurrentEscalationDay(7)}
                        className={`p-2 rounded-xl border transition-all ${
                          currentEscalationDay === 7
                            ? 'bg-red-600 text-white border-red-400 font-black'
                            : 'bg-white/5 text-slate-400 border-white/10'
                        }`}
                      >
                        <span className="text-[9px] block uppercase font-mono">Day 7</span>
                        <span className="text-[10px] font-bold">District Collector</span>
                      </button>
                    </div>

                    {/* Escalation Stage Details */}
                    <div className="p-2.5 bg-white/10 rounded-xl text-xs space-y-1">
                      {currentEscalationDay === 0 && (
                        <p className="text-[11px] text-slate-300 leading-snug">
                          ✓ Ticket transmitted to local MCD Sanitation Inspector. Assigned resolution window: 72 hours.
                        </p>
                      )}
                      {currentEscalationDay === 3 && (
                        <p className="text-[11px] text-amber-300 leading-snug">
                          ⚠ Automated Supervisory Alert: SLA breached by Ward Inspector. Escalated to Zonal Deputy Commissioner.
                        </p>
                      )}
                      {currentEscalationDay === 7 && (
                        <p className="text-[11px] text-red-300 leading-snug">
                          🚨 Critical Escalation: 7 days unaddressed! Formal memo dispatched to District Magistrate / Municipal Commissioner.
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Hybrid Platform Fallback Trigger: Day 7 Expiration Simulator Button */}
                  <div className="pt-1 border-t border-white/10 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-black uppercase text-amber-300">
                        Hybrid Platform Fallback Engine:
                      </span>
                      <button
                        type="button"
                        onClick={() => setCurrentEscalationDay(7)}
                        className="text-[10px] text-slate-300 hover:text-white underline font-mono"
                      >
                        Simulate Day 7 Expiration
                      </button>
                    </div>

                    {currentEscalationDay >= 7 ? (
                      <button
                        type="button"
                        onClick={() => {
                          setIsSanitationDispatched(true);
                        }}
                        className="w-full py-2.5 px-3 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-slate-950 font-black text-xs uppercase tracking-wider rounded-xl shadow-lg flex items-center justify-center gap-1.5 transition-all active:scale-95"
                      >
                        <Users size={14} />
                        <span>
                          {isSanitationDispatched
                            ? '✓ Local Sanitation Request Logged'
                            : 'Dispatch Platform Sanitation Team (Column 1 Workers)'}
                        </span>
                      </button>
                    ) : (
                      <div className="p-2 bg-white/5 rounded-xl text-[10px] text-slate-400 flex items-center justify-between">
                        <span>Platform Fallback unlocks if unresolved within 7 days.</span>
                        <button
                          type="button"
                          onClick={() => setCurrentEscalationDay(7)}
                          className="px-2 py-0.5 bg-amber-500/20 text-amber-300 rounded font-bold"
                        >
                          Fast-Forward 7d
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Persistent Civic Complaint Tracking (Simulated vs Real Government Disclosure) */}
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="text-xs font-black uppercase text-slate-900">
                        Civic Complaint Tracker & Resolution Proof ({civicReports.length})
                      </h4>
                      <p className="text-[10px] text-amber-800 font-semibold mt-0.5">
                        Simulated Local Workflow — No Live Municipal / Govt Portal API Connected
                      </p>
                    </div>
                  </div>

                  {civicReports.length === 0 ? (
                    <p className="text-[11px] text-slate-500">
                      Submit a hazard report above to track complaint ID, evidence photos, timeline history, and citizen resolution proof.
                    </p>
                  ) : (
                    <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
                      {civicReports.slice(0, 6).map((rep) => (
                        <div key={rep.id} className="bg-white border border-slate-200 rounded-xl p-3 text-xs space-y-2.5 shadow-2xs">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-mono font-black text-[10px] text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded">
                                  {rep.id}
                                </span>
                                <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full ${
                                  rep.status === 'resolved_verified'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : rep.status === 'reopened'
                                    ? 'bg-rose-100 text-rose-800'
                                    : 'bg-amber-100 text-amber-900'
                                }`}>
                                  {String(rep.status || 'submitted_local').replace(/_/g, ' ')}
                                </span>
                                <span className="text-[9px] font-bold bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded">
                                  Simulated Local Tracker
                                </span>
                              </div>
                              <strong className="text-slate-900 block mt-1">{rep.title}</strong>
                              <span className="text-[10px] text-slate-500 block">
                                📍 {rep.locality}
                                {rep.coordinates?.lat ? ` (${Number(rep.coordinates.lat).toFixed(4)}, ${Number(rep.coordinates.lng).toFixed(4)})` : ''}
                              </span>
                              <span className="text-[10px] text-slate-400 block">
                                Submitted: {rep.createdAt ? new Date(rep.createdAt).toLocaleString('en-IN') : 'Today'}
                              </span>
                            </div>
                            {rep.userConfirmedResolved && (
                              <span className="text-[10px] font-bold text-emerald-700 shrink-0">✓ Confirmed Clean</span>
                            )}
                          </div>

                          {/* Evidence & Resolution Proof Photos */}
                          {(rep.beforePhotoUrl || rep.afterPhotoUrl) && (
                            <div className="grid grid-cols-2 gap-2">
                              {rep.beforePhotoUrl && (
                                <div className="bg-slate-50 p-1.5 rounded-lg border border-slate-200">
                                  <span className="text-[9px] font-bold uppercase text-slate-500 block mb-1">Before Evidence</span>
                                  <img src={rep.beforePhotoUrl} alt="Before hazard" className="w-full h-16 object-cover rounded" />
                                </div>
                              )}
                              {rep.afterPhotoUrl && (
                                <div className="bg-emerald-50 p-1.5 rounded-lg border border-emerald-200">
                                  <span className="text-[9px] font-bold uppercase text-emerald-700 block mb-1">Resolution Proof</span>
                                  <img src={rep.afterPhotoUrl} alt="After resolution" className="w-full h-16 object-cover rounded" />
                                </div>
                              )}
                            </div>
                          )}

                          {/* Chronological Status History */}
                          {Array.isArray(rep.timeline) && rep.timeline.length > 0 && (
                            <div className="bg-slate-50 rounded-lg border border-slate-200 p-2 space-y-1">
                              <span className="text-[9px] font-black uppercase tracking-wider text-slate-500 block">
                                Status History ({rep.timeline.length})
                              </span>
                              {rep.timeline.slice(-3).map((ev: any, idx: number) => (
                                <div key={idx} className="text-[10px] flex items-start justify-between gap-2 text-slate-700">
                                  <span>
                                    {ev.isSimulated ? (
                                      <span className="font-bold text-amber-800 bg-amber-100 px-1 rounded mr-1">SIMULATED</span>
                                    ) : (
                                      <span className="font-bold text-blue-800 bg-blue-100 px-1 rounded mr-1">LOGGED</span>
                                    )}
                                    {ev.note}
                                  </span>
                                  <span className="text-[9px] text-slate-400 shrink-0 font-mono">
                                    {ev.at ? new Date(ev.at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : ''}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}

                          <div className="flex flex-wrap items-center gap-1.5 pt-1">
                            <button
                              type="button"
                              disabled={civicBusyId === rep.id}
                              onClick={() => handleCivicSimulateStep(rep.id)}
                              className="px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 border border-amber-300 text-amber-950 text-[10px] font-bold disabled:opacity-50 cursor-pointer"
                              title="Advance simulated local workflow status without govt portal connection"
                            >
                              Simulate Status Step (Demo)
                            </button>

                            <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[10px] font-semibold cursor-pointer">
                              <Camera size={11} />
                              <span>{rep.afterPhotoUrl ? 'Update Proof' : 'Resolution Proof'}</span>
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  if (f) handleCivicAfterPhoto(rep.id, f);
                                }}
                              />
                            </label>

                            <button
                              type="button"
                              disabled={civicBusyId === rep.id}
                              onClick={() => handleCivicConfirm(rep.id, true)}
                              className="px-2.5 py-1 rounded-lg bg-emerald-700 text-white text-[10px] font-semibold hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
                            >
                              Confirm Clean
                            </button>

                            {rep.status !== 'reopened' && (
                              <button
                                type="button"
                                disabled={civicBusyId === rep.id}
                                onClick={() => handleCivicConfirm(rep.id, false)}
                                className="px-2.5 py-1 rounded-lg border border-rose-200 text-rose-700 text-[10px] font-semibold hover:bg-rose-50 disabled:opacity-50 cursor-pointer"
                              >
                                Reopen
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Cleanliness Verification & Social Media Direct Escalation (Instagram, 𝕏, WhatsApp) */}
                <div className="p-4 bg-gradient-to-br from-rose-50 via-amber-50 to-pink-50 rounded-2xl border-2 border-rose-300 space-y-3 shadow-xs">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-rose-600 to-amber-600 text-white flex items-center justify-center font-bold shadow-xs">
                        <Flame size={16} />
                      </div>
                      <div>
                        <h4 className="text-xs font-black uppercase text-rose-950 tracking-tight flex items-center gap-1.5">
                          <span>Spot Not Cleaned? Social Media Connect</span>
                          <span className="text-[9px] bg-rose-200 text-rose-900 font-bold px-1.5 py-0.5 rounded-full">
                            Public Watchdog
                          </span>
                        </h4>
                        <span className="text-[10px] text-slate-600">
                          Directly amplify to Instagram, 𝕏 & WhatsApp to shame ward inaction
                        </span>
                      </div>
                    </div>
                  </div>

                  <p className="text-[11px] text-slate-700 leading-snug">
                    If municipal sanitation has ignored this hazard ({currentEscalationDay >= 3 ? `${currentEscalationDay} days overdue` : 'action pending'}), mobilize public accountability directly on social media!
                  </p>

                  <div className="grid grid-cols-2 gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => setIsSocialEscalationOpen(true)}
                      className="py-2.5 px-3 bg-gradient-to-r from-pink-600 via-rose-600 to-amber-600 hover:from-pink-500 hover:to-amber-500 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-sm active:scale-95 cursor-pointer transition-all"
                    >
                      <Instagram size={14} />
                      <span>Post to Instagram</span>
                    </button>

                    <a
                      href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(
                        `🚨 URGENT: Cleanliness NOT DONE at ${activeHazard.location} (${activeHazard.category})! Ticket #${activeHazard.ticketId || 'DEL-2026-88412'} is overdue. Pls intervene @MCD_Delhi @SwachhBharatGov @MoHUA_India! #FixMyWard #SwachhBharat`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="py-2.5 px-3 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm active:scale-95 cursor-pointer transition-all border border-slate-700"
                    >
                      <Twitter size={14} className="text-sky-400" />
                      <span>Tweet MCD on 𝕏</span>
                    </a>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setCleaningCameraConfig({
                        title: 'Snap Incomplete Cleanliness Proof',
                        subtitle: `Capture current dirty condition at ${activeHazard.location}`,
                        watermarkText: `UNRESOLVED SWACHHATA HAZARD • ${activeHazard.ticketId} • ${activeHazard.location} • ${new Date().toLocaleTimeString('en-IN')}`,
                        target: 'dirty_spot'
                      });
                      setIsCleaningCameraOpen(true);
                    }}
                    className="w-full py-2 bg-rose-100 hover:bg-rose-200 text-rose-900 border border-rose-300 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-2xs active:scale-95"
                    title="Click fresh photo directly with device camera to prove cleanliness has not been done"
                  >
                    <Camera size={13} className="text-rose-700" />
                    <span>📸 Re-Snap Current Dirty Proof with Device Camera</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsSocialEscalationOpen(true)}
                    className="w-full py-2 bg-white hover:bg-rose-100 text-rose-900 border border-rose-300 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-2xs active:scale-95"
                  >
                    <Share2 size={13} className="text-rose-600" />
                    <span>Open Full Social Media Escalation & Download Story Card</span>
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* =========================================================
              COLUMN 3: CHARTR-STYLE DUMP TRUCK GPS TRACKER & NUTRITION STUDIO
             ========================================================= */}
          <section className="min-w-0 bg-white rounded-3xl p-5 border border-slate-200/90 shadow-sm flex flex-col space-y-4">
            {/* Column Header & Module Switcher */}
            <div className="flex flex-col space-y-2 border-b border-slate-100 pb-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-9 h-9 rounded-2xl bg-emerald-700 text-white flex items-center justify-center font-bold shadow-xs">
                    <Truck size={18} />
                  </div>
                  <div>
                    <h2 className="text-sm font-black uppercase text-slate-900 tracking-tight flex items-center gap-1.5">
                      <span>Column 3: Civic & Health Hub</span>
                      <span className="bg-emerald-100 text-emerald-800 text-[9px] font-black px-1.5 py-0.2 rounded">
                        MODULE 3
                      </span>
                    </h2>
                    <p className="text-[11px] text-slate-500 font-medium">
                      Chartr-style dump truck tracking • 500m geofencing alert • Worker nutrition
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {/* Dedicated Hygiene & Biohazard Emergency SOS Button */}
                  <button
                    type="button"
                    onClick={handleTriggerHygieneSos}
                    className="px-3 py-1.5 bg-red-600 hover:bg-red-500 text-white rounded-xl text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 shadow-md shadow-red-900/30 animate-pulse active:scale-95 transition-all cursor-pointer"
                    title="1.5 km Zone Urgent Civic Biohazard / Hygiene SOS"
                  >
                    <AlertTriangle size={13} />
                    <span>Hygiene SOS</span>
                  </button>

                  {/* Sound Chime Toggle */}
                  <button
                    type="button"
                    onClick={() => setTruckSoundMuted(!truckSoundMuted)}
                    className={`p-1.5 rounded-xl border text-xs flex items-center gap-1 transition-all cursor-pointer ${
                      truckSoundMuted ? 'bg-slate-100 text-slate-400 border-slate-200' : 'bg-emerald-50 text-emerald-800 border-emerald-300'
                    }`}
                    title={truckSoundMuted ? 'Audio Chime Muted' : '500m Alert Bell Chime Active'}
                  >
                    {truckSoundMuted ? <VolumeX size={13} /> : <Volume2 size={13} className="text-emerald-700" />}
                  </button>
                </div>
              </div>

              {/* Sub-Module Tab Selector: Dump Truck Tracker vs Hygiene Team vs Nutrition Studio */}
              <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-2xl text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setColumn3Tab('dump_truck')}
                  className={`py-2 px-1.5 rounded-xl flex items-center justify-center gap-1 transition-all cursor-pointer text-[11px] ${
                    column3Tab === 'dump_truck'
                      ? 'bg-emerald-700 text-white shadow-sm font-black'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                  }`}
                >
                  <Truck size={13} />
                  <span>Dump Truck</span>
                </button>

                <button
                  type="button"
                  onClick={() => setColumn3Tab('sanitation_team')}
                  className={`py-2 px-1.5 rounded-xl flex items-center justify-center gap-1 transition-all cursor-pointer text-[11px] ${
                    column3Tab === 'sanitation_team'
                      ? 'bg-blue-700 text-white shadow-sm font-black'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                  }`}
                >
                  <ShieldCheck size={13} />
                  <span>Volunteer Worker ({PAN_INDIA_HYGIENE_WORKERS.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setColumn3Tab('nutrition')}
                  className={`py-2 px-1.5 rounded-xl flex items-center justify-center gap-1 transition-all cursor-pointer text-[11px] ${
                    column3Tab === 'nutrition'
                      ? 'bg-teal-700 text-white shadow-sm font-black'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                  }`}
                >
                  <Utensils size={13} />
                  <span>Diet Studio</span>
                </button>
              </div>
            </div>

            {/* TAB 1: CHARTR-STYLE DUMP TRUCK GPS TRACKER */}
            {column3Tab === 'dump_truck' ? (
              <div className="space-y-4">
                {/* Explicit Simulated Telemetry Disclosure */}
                <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px] flex items-start gap-2">
                  <AlertTriangle size={14} className="shrink-0 mt-0.5 text-amber-700" />
                  <span>
                    <strong>Simulated Demo Telemetry:</strong> Municipal vehicle positions & 500m geofence alerts below demonstrate route simulation only; live municipal fleet GPS feeds are not connected.
                  </span>
                </div>
                {/* Active Truck Telemetry Card */}
                {(() => {
                  const fallbackTruck: DumpTruck = {
                    id: 'dt-101',
                    regNumber: 'DL-01-MCD-402',
                    driverName: 'Satish Kumar',
                    driverPhone: '+91 98110 44219',
                    location: { lat: 28.6112, lng: 77.2958 },
                    locality: 'Mayur Vihar Pocket 2 Market',
                    nextLocality: 'Mayur Vihar Pocket 1 (Your Society Gate)',
                    etaMinutes: 3,
                    speedKmH: 22,
                    wasteType: 'Wet & Dry Segregated',
                    status: 'En Route to Your Locality',
                    routeStops: [
                      'Trilokpuri Sector 15 Waste Center',
                      'Pocket 2 DDA Market Junction',
                      'Pocket 1 Main Gate (Your Society)',
                      'Mayur Vihar Phase 1 Metro',
                      'Ghazipur Waste Energy Plant'
                    ]
                  };

                  const activeTruck: DumpTruck = (dumpTrucks && dumpTrucks.length > 0)
                    ? (dumpTrucks.find(t => t && t.id === selectedTruckId) || dumpTrucks[0] || fallbackTruck)
                    : fallbackTruck;

                  const truckLat = typeof activeTruck?.location?.lat === 'number' ? activeTruck.location.lat : 28.6112;
                  const truckLng = typeof activeTruck?.location?.lng === 'number' ? activeTruck.location.lng : 77.2958;
                  const distMeters = calculateDistanceMeters(
                    userCoords.lat,
                    userCoords.lng,
                    truckLat,
                    truckLng
                  );
                  const isWithin500m = distMeters <= geofenceRadiusMeters;

                  return (
                    <div className="space-y-3">
                      {/* Truck Selector Chips */}
                      <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-thin">
                        {(dumpTrucks || [fallbackTruck]).map((truck) => {
                          if (!truck) return null;
                          const isSel = truck.id === activeTruck.id;
                          const tDist = (truck.location && typeof truck.location.lat === 'number')
                            ? calculateDistanceMeters(
                                userCoords.lat,
                                userCoords.lng,
                                truck.location.lat,
                                truck.location.lng
                              )
                            : 450;
                          return (
                            <button
                              key={truck.id}
                              type="button"
                              onClick={() => setSelectedTruckId(truck.id)}
                              className={`min-w-[155px] shrink-0 p-2.5 rounded-2xl border text-left transition-all cursor-pointer ${
                                isSel
                                  ? 'bg-[#0B2447] text-white border-[#0B2447] shadow-md'
                                  : 'bg-slate-50 hover:bg-slate-100 text-slate-800 border-slate-200'
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-mono text-xs font-black">{truck.regNumber || 'MCD-TRUCK'}</span>
                                <span className={`text-[9px] font-bold px-1.5 py-0.2 rounded-full ${
                                  tDist <= 500 ? 'bg-red-500 text-white animate-pulse' : isSel ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
                                }`}>
                                  {tDist <= 500 ? `🚨 ${tDist}m` : `${(tDist / 1000).toFixed(1)}km`}
                                </span>
                              </div>
                              <span className="text-[10px] block truncate opacity-80 mt-0.5">
                                {(truck.wasteType || 'Segregated').split(' ')[0]} • {truck.driverName || 'Driver'}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      {/* LIVE INTERACTIVE GOOGLE MAP FOR COLUMN 3 DUMP TRUCK & 500M GEOFENCE RADAR */}
                      <GoogleWorkspaceLiveMap
                        center={{ lat: userCoords.lat, lng: userCoords.lng }}
                        zoom={14}
                        height="265px"
                        customerLocation={{ lat: userCoords.lat, lng: userCoords.lng, area: activeLocation, label: 'Your Society' }}
                        dumpTrucks={dumpTrucks}
                        activeTruckId={activeTruck.id}
                        showGeofenceCircle={true}
                        geofenceRadiusMeters={geofenceRadiusMeters}
                        onSelectDumpTruck={(t) => setSelectedTruckId(t.id)}
                        onRequestGpsLocation={handleLocateUserGps}
                        topLeftBadge={
                          <div className="bg-white/95 backdrop-blur-xs border border-slate-200 px-2.5 py-1 rounded-xl shadow-xs flex items-center gap-1.5 text-[10px] font-black text-slate-800">
                            <Truck size={12} className="text-emerald-600" />
                            <span>Live Swachhata GPS • {activeTruck.regNumber}</span>
                          </div>
                        }
                      />

                      {/* Real-time Geofence Radar Status Box */}
                      <div className={`p-4 rounded-3xl border-2 transition-all space-y-3 ${
                        isWithin500m
                          ? 'bg-gradient-to-br from-emerald-50 via-teal-50 to-slate-50 border-emerald-500 shadow-md ring-4 ring-emerald-200/50'
                          : 'bg-slate-50 border-slate-200'
                      }`}>
                        <div className="flex items-start justify-between">
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className={`w-2.5 h-2.5 rounded-full ${isWithin500m ? 'bg-emerald-500 animate-ping' : 'bg-slate-400'}`} />
                              <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                                {isWithin500m ? '🚨 GEOFENCE ACTIVE: TRUCK WITHIN 500M' : 'MUNICIPAL RADAR (CHILL ZONE)'}
                              </span>
                            </div>
                            <h3 className="text-base font-black text-slate-900 mt-0.5">
                              {activeTruck.regNumber}
                            </h3>
                            <p className="text-xs text-slate-600 font-semibold">
                              Driver: {activeTruck.driverName} ({activeTruck.driverPhone})
                            </p>
                          </div>

                          <div className="text-right">
                            <span className="text-2xl font-black font-mono text-emerald-800 block">
                              ~{activeTruck.etaMinutes} <span className="text-xs font-normal">min</span>
                            </span>
                            <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full inline-block ${
                              isWithin500m ? 'bg-red-100 text-red-700 border border-red-300' : 'bg-slate-200 text-slate-700'
                            }`}>
                              {distMeters}m away
                            </span>
                          </div>
                        </div>

                        {/* Telemetry Stats: Speed, Waste Type, Capacity */}
                        <div className="grid grid-cols-3 gap-2 bg-white p-2.5 rounded-2xl border border-slate-200 text-center text-xs">
                          <div>
                            <span className="text-[9px] uppercase font-bold text-slate-400 block">Speed</span>
                            <span className="font-mono font-black text-slate-800">{activeTruck.speedKmH} km/h</span>
                          </div>
                          <div>
                            <span className="text-[9px] uppercase font-bold text-slate-400 block">Waste Type</span>
                            <span className="font-bold text-slate-800 truncate block text-[11px]">{activeTruck.wasteType.split(' ')[0]}</span>
                          </div>
                          <div>
                            <span className="text-[9px] uppercase font-bold text-slate-400 block">Capacity</span>
                            <span className="font-mono font-black text-emerald-700">68% Load</span>
                          </div>
                        </div>

                        {/* Interactive Geofence Simulator Buttons & Horn Audio */}
                        <div className="grid grid-cols-3 gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => soundService.playSwachhataTruckHorn()}
                            className="py-2 px-2 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-500 text-slate-950 rounded-xl text-[11px] font-black uppercase tracking-wider flex items-center justify-center gap-1 shadow-sm active:scale-95 cursor-pointer transition-all"
                            title="Play iconic Swachhata Garbage Van melodic horn chime"
                          >
                            <Volume2 size={13} className="text-slate-950 flex-shrink-0" />
                            <span>Horn 🎵</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              soundService.play500mAlertBell();
                              triggerGeofenceAlert(activeTruck, distMeters);
                            }}
                            className="py-2 px-2 bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 text-white rounded-xl text-[11px] font-black uppercase tracking-wider flex items-center justify-center gap-1 shadow-sm active:scale-95 cursor-pointer transition-all"
                            title="Simulate truck entering 500m geofence radius and play municipal alert chime"
                          >
                            <Bell size={13} className="animate-bounce flex-shrink-0" />
                            <span>Bell 🔔</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setIsSimulatingTruckMovement(!isSimulatingTruckMovement)}
                            className={`py-2 px-2 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 border transition-all ${
                              isSimulatingTruckMovement
                                ? 'bg-slate-800 text-white border-slate-900'
                                : 'bg-white text-slate-700 border-slate-300'
                            }`}
                            title="Toggle automatic route simulation"
                          >
                            {isSimulatingTruckMovement ? <Pause size={12} /> : <Play size={12} />}
                            <span>{isSimulatingTruckMovement ? 'Live' : 'Paused'}</span>
                          </button>
                        </div>
                      </div>

                      {/* CHARTR-STYLE VERTICAL ROUTE STOPS STEPPER */}
                      <div className="bg-slate-50 p-4 rounded-3xl border border-slate-200 space-y-3">
                        <div className="flex items-center justify-between border-b border-slate-200/80 pb-2">
                          <span className="text-[10px] font-black uppercase tracking-widest text-slate-500 flex items-center gap-1.5">
                            <Radio size={13} className="text-emerald-600 animate-pulse" />
                            <span>Chartr Route Tracker • Route #MCD-44</span>
                          </span>
                          <span className="text-[10px] font-bold text-slate-600 bg-white px-2 py-0.5 rounded-full border">
                            5 Sector Stops
                          </span>
                        </div>

                        <div className="relative pl-6 space-y-4">
                          {/* Route connecting line */}
                          <div className="absolute left-2.5 top-2 bottom-2 w-0.5 bg-slate-300" />

                          {(activeTruck.routeStops || []).map((stop, idx) => {
                            const isUserStop = stop.includes('Your') || idx === 2;
                            const isCurrent = idx === 2;
                            const isPast = idx < 2;

                            return (
                              <div key={idx} className="relative flex items-start gap-2.5">
                                {/* Stop Dot */}
                                <div className={`absolute -left-6 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${
                                  isCurrent
                                    ? 'bg-emerald-600 text-white ring-4 ring-emerald-200 animate-pulse'
                                    : isPast
                                    ? 'bg-slate-400 text-white'
                                    : 'bg-white border-2 border-slate-300 text-slate-500'
                                }`}>
                                  {isPast ? '✓' : idx + 1}
                                </div>

                                <div className={`flex-1 p-2 rounded-xl transition-all ${
                                  isCurrent
                                    ? 'bg-emerald-100/80 border border-emerald-300 shadow-xs'
                                    : 'bg-white border border-slate-200/80'
                                }`}>
                                  <div className="flex items-center justify-between">
                                    <span className={`text-xs font-black ${isCurrent ? 'text-emerald-950 font-black' : 'text-slate-800'}`}>
                                      {stop}
                                    </span>
                                    {isCurrent && (
                                      <span className="text-[9px] font-black uppercase bg-emerald-700 text-white px-2 py-0.5 rounded-full">
                                        Next Stop
                                      </span>
                                    )}
                                  </div>
                                  <span className="text-[10px] text-slate-500 block mt-0.5">
                                    {isPast
                                      ? 'Collected & departed'
                                      : isCurrent
                                      ? `Arrival ~${activeTruck.etaMinutes} mins • Distance: ${distMeters}m (Under 500m Geofence)`
                                      : `Upcoming in ~${activeTruck.etaMinutes + (idx - 1) * 6} mins`}
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Waste Segregation Checklist & Driver Call Button */}
                      <div className="p-3 bg-emerald-50 rounded-2xl border border-emerald-200 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xl">♻️</span>
                          <span className="text-[11px] font-bold text-emerald-950 leading-tight">
                            Green Bin: Wet Organic • Blue Bin: Dry Plastic & Paper
                          </span>
                        </div>
                        <a
                          href={`tel:${activeTruck.driverPhone}`}
                          className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1 shadow flex-shrink-0"
                        >
                          <Phone size={12} />
                          <span>Call</span>
                        </a>
                      </div>
                    </div>
                  );
                })()}
              </div>
            ) : column3Tab === 'sanitation_team' ? (
              /* TAB 2: PAN-INDIA HYGIENE & SANITATION WORKERS */
              <div className="space-y-3.5">
                <div className="bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 p-3.5 rounded-3xl text-white shadow-md flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-2xl bg-blue-500 text-white flex items-center justify-center font-bold shadow">
                      <ShieldCheck size={20} />
                    </div>
                    <div>
                      <h3 className="text-xs font-black uppercase tracking-tight flex items-center gap-1.5">
                        <span>Pan-India Community Volunteer Workers</span>
                        <span className="bg-emerald-400 text-slate-950 text-[9px] px-1.5 py-0.2 rounded-full font-bold">Free Volunteering</span>
                      </h3>
                      <p className="text-[11px] text-blue-200 font-medium">
                        Volunteers serving drain desilting, dengue fogging & community cleanups for free
                      </p>
                    </div>
                  </div>
                  <span className="text-[10px] bg-white/10 text-white font-mono font-bold px-2 py-1 rounded-xl">
                    {PAN_INDIA_HYGIENE_WORKERS.length} Volunteers
                  </span>
                </div>

                {/* Volunteer Request Toast */}
                {hygieneBookingToast && (
                  <div className="p-3 bg-emerald-50 border-2 border-emerald-400 rounded-2xl text-xs font-bold text-emerald-950 flex items-center justify-between animate-in slide-in-from-top-2">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 size={16} className="text-emerald-600 flex-shrink-0" />
                      <span>{hygieneBookingToast}</span>
                    </div>
                    <button type="button" onClick={() => setHygieneBookingToast(null)} className="text-slate-400 hover:text-slate-700 ml-2">✕</button>
                  </div>
                )}

                {/* Interactive Live Google Map for Verified Volunteer Workers */}
                <GoogleWorkspaceLiveMap
                  center={PAN_INDIA_HYGIENE_WORKERS[0]?.location || userCoords}
                  zoom={12}
                  height="220px"
                  customerLocation={{ lat: userCoords.lat, lng: userCoords.lng, area: activeLocation, label: 'Your Area' }}
                  workers={PAN_INDIA_HYGIENE_WORKERS}
                  showGeofenceCircle={false}
                  onRequestGpsLocation={handleLocateUserGps}
                  topLeftBadge={
                    <div className="bg-white/95 backdrop-blur-xs border border-slate-200 px-2.5 py-1 rounded-xl shadow-xs flex items-center gap-1.5 text-[10px] font-black text-slate-800">
                      <ShieldCheck size={12} className="text-blue-600" />
                      <span>Pan-India Volunteer Workers Live</span>
                    </div>
                  }
                  onSelectWorker={(w) => {
                    if (onBookWorker) {
                      onBookWorker(w, { openBargain: false });
                    } else {
                      setBookedHygieneWorker(w);
                      setHygieneBookingToast(`Selected ${w.name} (${w.city}) — Free Volunteer`);
                    }
                  }}
                />

                {/* Volunteer Workers List */}
                <div className="space-y-3">
                  {PAN_INDIA_HYGIENE_WORKERS.map((worker) => (
                    <div
                      key={worker.id}
                      className="p-3.5 bg-white border border-slate-200 rounded-2xl shadow-xs hover:border-blue-300 transition-all space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="flex items-center gap-2.5">
                          <img
                            src={worker.photoUrl}
                            alt={worker.name}
                            className="w-11 h-11 rounded-2xl object-cover border border-slate-200 shadow-xs flex-shrink-0"
                          />
                          <div>
                            <div className="flex items-center gap-1.5">
                              <h4 className="text-xs font-black text-slate-900">{worker.name}</h4>
                              <span className="text-[9px] font-black bg-blue-100 text-blue-800 px-1.5 py-0.2 rounded uppercase">
                                {worker.city}
                              </span>
                            </div>
                            <div className="flex items-center gap-1 mt-0.5">
                              <Star size={11} className="text-amber-500 fill-amber-400" />
                              <span className="text-xs font-black text-slate-800">{worker.rating}</span>
                              <span className="text-[10px] text-slate-400">• Digilocker Verified</span>
                              {worker.isOnline && (
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 ml-1 inline-block" />
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="text-right">
                          <span className="text-[11px] font-black text-emerald-700 block bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-lg">Community Volunteer</span>
                          <span className="text-[9px] text-blue-700 uppercase font-bold">Free Service</span>
                        </div>
                      </div>

                      {/* Skills Badges */}
                      <div className="flex flex-wrap gap-1">
                        {worker.skills.map((skill, sIdx) => (
                          <span
                            key={sIdx}
                            className="text-[9px] font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-lg border border-slate-200"
                          >
                            {skill}
                          </span>
                        ))}
                      </div>

                      {/* Recent Work Details */}
                      {worker.lastWorkTitle && (
                        <div className="p-2 bg-slate-50 rounded-xl text-[10px] text-slate-600 flex items-center justify-between">
                          <span className="truncate max-w-[200px] font-medium">Recent: {worker.lastWorkTitle}</span>
                          <span className="text-emerald-700 font-bold ml-1">{worker.lastWorkDate}</span>
                        </div>
                      )}

                      {/* Action Buttons */}
                      <div className="flex items-center gap-2 pt-1 border-t border-slate-100">
                        <button
                          type="button"
                          onClick={() => {
                            if (onBookWorker) {
                              onBookWorker(worker, { openBargain: false });
                            } else {
                              setBookedHygieneWorker(worker);
                              setHygieneBookingToast(`Dispatched Volunteer ${worker.name} for ${worker.city}! Free community service.`);
                              setTimeout(() => setHygieneBookingToast(null), 5000);
                            }
                          }}
                          className="flex-1 py-2 px-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-sm active:scale-95 transition-all cursor-pointer"
                        >
                          <Zap size={12} className="fill-current text-amber-300" />
                          <span>1-Tap Request Volunteer</span>
                        </button>

                        <a
                          href={`tel:+919811044219`}
                          className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-all cursor-pointer flex-shrink-0"
                          title="Direct Call"
                        >
                          <Phone size={14} className="text-blue-600" />
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              /* TAB 3: WORKER NUTRITION SCREENER & DIET STUDIO */
              <div className="space-y-4">
                <WorkerNutritionScreener 
                  userMode={portalMode} 
                  compactMode={portalMode === 'customer'}
                  onOpenAIAssistant={() => {
                    setAiAssistantTopic('nutrition');
                    setIsAIAssistantOpen(true);
                  }}
                />

                {/* Subsidized Generic Pharmacy Support Banner (Jan Aushadhi) */}
                <div className="p-3 bg-teal-50/90 rounded-2xl border border-teal-200/90 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-teal-700 text-white flex items-center justify-center font-bold flex-shrink-0">
                      <Building2 size={16} />
                    </div>
                    <div>
                      <span className="font-extrabold text-teal-950 block text-xs">
                        PM Jan Aushadhi Kendra (0.4 km away)
                      </span>
                      <span className="text-[10px] text-teal-700">
                        Govt generic Iron-Folic acid tablets @ ₹2.50 / strip • Free Blood tests at Arogyadham
                      </span>
                    </div>
                  </div>
                  <a
                    href="tel:+911122758890"
                    className="px-2.5 py-1.5 bg-teal-800 hover:bg-teal-900 text-white rounded-xl text-[10px] font-black uppercase whitespace-nowrap flex items-center gap-1 shadow-xs"
                  >
                    <Phone size={10} /> Call Clinic
                  </a>
                </div>
              </div>
            )}
          </section>

        </div>
        </>
        )}
      </main>

      {/* =========================================================
          DYNAMIC BARGAINING & BOOKING WORKFLOW POPUP MODAL
         ========================================================= */}
      {bargainModalOpen && selectedWorkerForBargain && (
        <div
          className="fixed inset-0 z-[200] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200"
          onClick={() => setBargainModalOpen(false)}
        >
          <div
            className="w-full max-w-lg bg-white rounded-[2.5rem] shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="bg-[#0F172A] text-white p-5 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-black uppercase tracking-widest text-amber-400 block">
                  INTERACTIVE BARGAINING & DIRECT BOOKING
                </span>
                <h3 className="text-base font-black mt-0.5">
                  Negotiate with {selectedWorkerForBargain.name}
                </h3>
                <p className="text-xs text-slate-300">
                  {selectedWorkerForBargain.trade} • Base: ₹{selectedWorkerForBargain.basePrice}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBargainModalOpen(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white"
              >
                <X size={16} />
              </button>
            </div>

            {/* Negotiation Chat Stream */}
            <div className="p-4 flex-1 overflow-y-auto space-y-2.5 bg-slate-50 text-xs">
              {negotiationChat.map((msg, i) => (
                <div
                  key={i}
                  className={`flex ${msg.sender === 'customer' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[80%] p-3 rounded-2xl ${
                      msg.sender === 'customer'
                        ? 'bg-[#0F172A] text-white rounded-br-xs'
                        : 'bg-white border border-slate-200 text-slate-900 rounded-bl-xs shadow-xs'
                    }`}
                  >
                    <span className="text-[9px] font-bold block opacity-70 mb-0.5">
                      {msg.sender === 'customer' ? 'You' : selectedWorkerForBargain.name}
                    </span>
                    <p className="text-xs font-medium leading-relaxed">{msg.text}</p>
                  </div>
                </div>
              ))}

              {isWorkerResponding && (
                <div className="flex justify-start">
                  <div className="p-2.5 bg-white border border-slate-200 rounded-2xl text-[11px] text-slate-500 font-bold flex items-center gap-1.5 animate-pulse">
                    <RefreshCw size={12} className="animate-spin text-emerald-600" />
                    <span>Worker is considering offer...</span>
                  </div>
                </div>
              )}
            </div>

            {/* Bargain Actions & Coupon Input */}
            <div className="p-4 bg-white border-t border-slate-200 space-y-3">
              {/* Quick Amount Offer Chips */}
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-black uppercase text-slate-400">Quick Offers:</span>
                {[300, 350, 400, 450].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setCustomerOfferAmount(String(amt))}
                    className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold border transition-all ${
                      customerOfferAmount === String(amt)
                        ? 'bg-[#0F172A] text-white border-[#0F172A]'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    ₹{amt}
                  </button>
                ))}
              </div>

              {/* Offer Input & Counter-Offer Button */}
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">₹</span>
                  <input
                    type="number"
                    value={customerOfferAmount}
                    onChange={(e) => setCustomerOfferAmount(e.target.value)}
                    placeholder="Offer price..."
                    className="w-full pl-7 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold font-mono outline-none focus:border-amber-500"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleSendBargainOffer}
                  disabled={isWorkerResponding}
                  className="py-2 px-4 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl text-xs font-black uppercase tracking-wider shadow-md active:scale-95 transition-all"
                >
                  Send Offer
                </button>
              </div>

              {/* Coupon Code Entry (All Coupons + Quick Pills) */}
              <div className="space-y-1.5 pt-1 border-t border-slate-100">
                <div className="flex items-center gap-1 flex-wrap">
                  <span className="text-[9px] font-black uppercase text-slate-400">Quick Promos:</span>
                  {['DESI20', 'FIRST50', 'FEEFREE50', 'MONSOON50'].map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => handleApplyCoupon(c)}
                      className="px-2 py-0.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded text-[9px] font-mono font-bold cursor-pointer"
                    >
                      {c}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                    placeholder="Promo Code (FIRST50, DESI20...)"
                    className="flex-1 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold uppercase tracking-wider outline-none focus:border-emerald-500"
                  />
                  <button
                    type="button"
                    onClick={() => handleApplyCoupon()}
                    className="py-1.5 px-3 bg-[#0F172A] text-white rounded-xl text-xs font-bold cursor-pointer"
                  >
                    Apply
                  </button>
                </div>
              </div>
              {couponSuccessMsg && (
                <p className={`text-[10px] font-bold ${appliedDiscount > 0 ? 'text-emerald-700' : 'text-rose-600'}`}>{couponSuccessMsg}</p>
              )}

              {/* Live Price Summary inside Bargain Modal */}
              <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs space-y-1 font-mono">
                <div className="flex justify-between">
                  <span className="text-slate-500">Agreed Service Rate:</span>
                  <span className="font-bold text-slate-900">₹{agreedBargainPrice ?? (Number(customerOfferAmount) || selectedWorkerForBargain?.basePrice || 450)}</span>
                </div>
                {appliedDiscount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Coupon ({couponCode}):</span>
                    <span className="font-bold">-₹{appliedDiscount}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-slate-200 pt-1 font-black text-slate-900">
                  <span>Final Payable:</span>
                  <span>₹{Math.max(1, (agreedBargainPrice ?? (Number(customerOfferAmount) || selectedWorkerForBargain?.basePrice || 450)) - appliedDiscount)}</span>
                </div>
              </div>

              {/* Booking Confirmation Box & Start OTP */}
              {bookingConfirmed && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-2xl space-y-2 animate-in zoom-in-95 duration-200">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-emerald-950 flex items-center gap-1">
                      <CheckCircle2 size={15} className="text-emerald-600" />
                      Deal Locked at ₹{agreedBargainPrice ?? customerOfferAmount}!
                    </span>
                    <span className="text-[10px] bg-emerald-600 text-white font-black px-2 py-0.5 rounded">
                      0% Commission
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                    <span>Job Start Security OTP:</span>
                    <span className="font-mono text-base font-black bg-white px-2.5 py-1 rounded-lg border border-emerald-300 tracking-widest text-emerald-800">
                      {bookingOtp}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setShowUpiQrModal(true);
                      }}
                      className="py-2 bg-[#0F172A] text-white rounded-xl text-xs font-black uppercase flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <QrCode size={13} className="text-emerald-400" />
                      <span>Open UPI QR</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setWorkProofPreview(true)}
                      className="py-2 bg-emerald-600 text-white rounded-xl text-xs font-black uppercase flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Camera size={13} />
                      <span>Geotag Work Proof</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* =========================================================
          DIRECT DYNAMIC UPI QR PAYMENT MODAL (100% Direct Payout)
         ========================================================= */}
      {showUpiQrModal && (
        <div
          className="fixed inset-0 z-[220] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200"
          onClick={() => setShowUpiQrModal(false)}
        >
          <div
            className="w-full max-w-sm bg-white rounded-[2.5rem] overflow-hidden shadow-2xl border border-white/20 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#0F172A] text-white p-5 relative">
              <button
                type="button"
                onClick={() => setShowUpiQrModal(false)}
                className="absolute right-4 top-4 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white"
              >
                <X size={18} />
              </button>
              <span className="text-[10px] font-black uppercase tracking-widest text-emerald-400 block">
                LOCAL TRADES INDIA • DIRECT UPI QR
              </span>
              <h3 className="text-lg font-black mt-1">
                {selectedWorkerForBargain?.name || 'Arjun Deshmukh'}
              </h3>
              <p className="text-xs text-slate-300">
                100% Direct to Worker • 0% Platform Deduction
              </p>
            </div>

            <div className="p-6 space-y-4">
              {(() => {
                const agreedAmt = agreedBargainPrice ?? (Number(customerOfferAmount) || selectedWorkerForBargain?.basePrice || 450);
                const payableAmt = Math.max(1, agreedAmt - appliedDiscount);
                return (
                  <>
                    <div className="p-3 bg-white rounded-3xl border-4 border-[#10B981] shadow-xl inline-block">
                      <SvgUpiQrCode
                        upiUri={`upi://pay?pa=${encodeURIComponent(selectedWorkerForBargain?.upiId || 'arjun.pro@okhdfcbank')}&pn=${encodeURIComponent(selectedWorkerForBargain?.name || 'Arjun')}&am=${payableAmt}&cu=INR&tn=SaarthiIndia`}
                        size={190}
                      />
                    </div>

                    <div>
                      <span className="text-xs font-bold text-slate-400 uppercase block">Total Agreed Payout</span>
                      <span className="text-3xl font-black font-mono text-slate-900">
                        ₹{payableAmt}
                      </span>
                      {appliedDiscount > 0 && (
                        <span className="text-[10px] text-emerald-700 font-bold block">
                          (₹{appliedDiscount} Discount Applied via {couponCode || 'PROMO'} on ₹{agreedAmt})
                        </span>
                      )}
                      <p className="text-xs text-emerald-700 font-bold mt-1">
                        ✓ VPA: {selectedWorkerForBargain?.upiId || 'arjun.pro@okhdfcbank'}
                      </p>
                    </div>
                  </>
                );
              })()}

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShareToast('✓ GPay Payment Confirmed! 100% credited directly to worker.');
                    setTimeout(() => setShareToast(null), 4000);
                    setShowUpiQrModal(false);
                  }}
                  className="py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[11px] font-black uppercase shadow-md cursor-pointer"
                >
                  GPay
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShareToast('✓ PhonePe Payment Confirmed! 100% credited directly to worker.');
                    setTimeout(() => setShareToast(null), 4000);
                    setShowUpiQrModal(false);
                  }}
                  className="py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-[11px] font-black uppercase shadow-md cursor-pointer"
                >
                  PhonePe
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShareToast('✓ Marked as Direct Cash Pay! Worker receives cash with 0% fee.');
                    setTimeout(() => setShareToast(null), 4000);
                    setShowUpiQrModal(false);
                  }}
                  className="py-2.5 bg-amber-500 hover:bg-amber-600 text-slate-950 rounded-xl text-[11px] font-black uppercase shadow-md cursor-pointer"
                >
                  Cash
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================
          GEOTAGGED WORK PROOF & DUAL RATING MODAL
         ========================================================= */}
      {workProofPreview && (
        <div
          className="fixed inset-0 z-[220] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200"
          onClick={() => setWorkProofPreview(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-3xl p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b pb-2">
              <div>
                <h4 className="font-black text-sm text-slate-900">Geotagged Work Proof & Dual Rating</h4>
                <p className="text-[11px] text-slate-500">Embedded GPS coordinates + verified feedback</p>
              </div>
              <button
                type="button"
                onClick={() => setWorkProofPreview(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X size={18} />
              </button>
            </div>

            {/* Geotagged Photo Preview */}
            <div className="relative rounded-2xl overflow-hidden aspect-video bg-slate-900">
              <img
                src="https://images.unsplash.com/photo-1581244277943-fe4a9c777189?w=600&auto=format&fit=crop&q=80"
                alt="Work Proof"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 bg-black/80 p-2.5 text-white text-[10px] font-mono flex items-center justify-between">
                <span>GPS: 28.6139° N, 77.2985° E</span>
                <span>{new Date().toLocaleDateString('en-IN')}</span>
              </div>
            </div>

            {/* Rating Stars & Multi-Tag Feedback */}
            <div className="space-y-2">
              <div className="flex items-center justify-center gap-1.5">
                {[1, 2, 3, 4, 5].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setRatingStars(st)}
                    className="p-1 text-amber-400 hover:scale-110 transition-transform"
                  >
                    <Star size={24} className={st <= ratingStars ? 'fill-amber-400' : 'text-slate-300'} />
                  </button>
                ))}
              </div>

              {/* Tag Pills */}
              <div className="flex items-center gap-1.5 flex-wrap justify-center text-xs">
                {['Punctual', 'High Quality', 'Fair Price', 'Polite Behavior'].map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => {
                      setSelectedReviewTags(prev =>
                        prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]
                      );
                    }}
                    className={`px-2.5 py-1 rounded-xl font-bold transition-all ${
                      selectedReviewTags.includes(tag)
                        ? 'bg-[#0F172A] text-white shadow-xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setReviewSubmitted(true);
                setShareToast('✓ Geotagged Review Submitted! Added to verified public profile.');
                setTimeout(() => setShareToast(null), 4000);
                setWorkProofPreview(false);
              }}
              className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black uppercase tracking-wider cursor-pointer"
            >
              Submit Geotagged Review
            </button>
          </div>
        </div>
      )}

      {/* =========================================================
          OFFICIAL SWACHHATA GOVERNMENT RECEIPT MODAL
         ========================================================= */}
      <GovtSwachhataReceiptModal
        isOpen={isGovtReceiptOpen}
        onClose={() => setIsGovtReceiptOpen(false)}
        ticketId={activeHazard.ticketId || 'SBM-DEL-2026-88412'}
        category={activeHazard.category}
        riskLevel={activeHazard.riskLevel}
        locationAddress={activeHazard.location}
        pincode={activeHazard.pincode}
        gpsCoordinates={`${activeHazard.lat.toFixed(4)}° N, ${activeHazard.lng.toFixed(4)}° E`}
        photoUrl={uploadedHazardPhoto || activeHazard.imageUrl}
        wardNumber="Ward #44, East Delhi MCD"
        onTrackTimeline={() => {
          setCurrentEscalationDay(0);
        }}
        onOpenSocialEscalation={() => {
          setIsSocialEscalationOpen(true);
        }}
      />

      {/* =========================================================
          SWACHHATA CITIZEN WATCHDOG: SOCIAL MEDIA ESCALATION MODAL
         ========================================================= */}
      <SwachhataSocialEscalationModal
        isOpen={isSocialEscalationOpen}
        onClose={() => setIsSocialEscalationOpen(false)}
        ticketId={activeHazard.ticketId || 'SBM-DEL-2026-88412'}
        category={activeHazard.category}
        riskLevel={activeHazard.riskLevel}
        locationAddress={activeHazard.location}
        pincode={activeHazard.pincode}
        gpsCoordinates={`${activeHazard.lat.toFixed(4)}° N, ${activeHazard.lng.toFixed(4)}° E`}
        photoUrl={uploadedHazardPhoto || activeHazard.imageUrl}
        wardNumber="Ward #44, East Delhi MCD"
        daysOverdue={currentEscalationDay >= 7 ? 7 : currentEscalationDay >= 3 ? 3 : 4}
      />

      {/* =========================================================
          MULTILINGUAL AI MITRA ASSISTANT MODAL (ALL LANGUAGES)
         ========================================================= */}
      <MultilingualAIAssistantModal
        isOpen={isAIAssistantOpen}
        onClose={() => setIsAIAssistantOpen(false)}
        initialTopic={aiAssistantTopic}
        userMode={portalMode}
        userLocation={activeLocation}
      />

      {/* =========================================================
          LIVE DEVICE CAMERA MODAL FOR LOCATION CLEANING & SWACHHATA
         ========================================================= */}
      <LiveCameraModal
        isOpen={isCleaningCameraOpen}
        onClose={() => setIsCleaningCameraOpen(false)}
        onCapture={(photoDataUrl) => {
          if (cleaningCameraConfig.target === 'worker_cleanup') {
            setSanitationCompletionPhoto(photoDataUrl);
            setShareToast('✓ Cleanup completion photo captured directly via device camera!');
          } else {
            setUploadedHazardPhoto(photoDataUrl);
            setShareToast('✓ Dirty location photo captured directly via device camera!');
          }
          setTimeout(() => setShareToast(null), 3500);
        }}
        title={cleaningCameraConfig.title}
        subtitle={cleaningCameraConfig.subtitle}
        watermarkText={cleaningCameraConfig.watermarkText}
      />

      {/* =========================================================
          CIVIC HAZARD AI SCANNER MODAL (CAMERA & SEVERITY ASSESSMENT)
         ========================================================= */}
      <CivicHazardScannerModal
        isOpen={isHazardAiScannerOpen}
        onClose={() => setIsHazardAiScannerOpen(false)}
        activeLocation={activeLocation}
        currentLanguage={currentLanguage}
        onHazardDetected={handleHazardDetectedFromScanner}
      />

      {/* =========================================================
          PERSISTENT FLOATING MULTILINGUAL AI MITRA BUTTON
         ========================================================= */}
      <aside aria-label="AI Assistant Quick Access" className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-40 flex flex-col items-end gap-2">
        {/* Mobile: Compact Floating Action Button */}
        <button
          type="button"
          onClick={() => {
            setAiAssistantTopic('general');
            setIsAIAssistantOpen(true);
          }}
          className="sm:hidden w-14 h-14 rounded-2xl bg-gradient-to-tr from-amber-500 via-orange-500 to-emerald-600 text-slate-950 font-black shadow-2xl flex flex-col items-center justify-center gap-0.5 border-2 border-white active:scale-95 transition-transform"
          title="Talk with AI Mitra (All Languages)"
        >
          <div className="relative">
            <Languages size={18} />
            <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
          </div>
          <span className="text-[8px] font-black uppercase tracking-tight leading-none">AI Mitra</span>
        </button>

        {/* Tablet & Desktop: Expanded Pill */}
        <button
          type="button"
          onClick={() => {
            setAiAssistantTopic('general');
            setIsAIAssistantOpen(true);
          }}
          className="hidden sm:flex px-4 py-3 bg-gradient-to-r from-amber-500 via-orange-500 to-emerald-600 hover:from-amber-400 hover:to-emerald-500 text-slate-950 font-black text-xs uppercase tracking-wider rounded-2xl shadow-xl items-center gap-2 transition-all hover:scale-105 active:scale-95 cursor-pointer border-2 border-white/40"
          title="Open Multilingual AI Assistant (Talk with Voice in Any Language)"
        >
          <div className="w-6 h-6 rounded-xl bg-slate-950 text-amber-400 flex items-center justify-center">
            <Languages size={13} />
          </div>
          <span>Talk with AI Mitra (All Languages)</span>
        </button>
      </aside>

      <NationalSkillCertModal
        isOpen={isNationalSkillModalOpen}
        onClose={() => setIsNationalSkillModalOpen(false)}
        existingCert={workerSkillCert}
        onSaveCertificate={(cert) => {
          setWorkerSkillCert(cert);
          try {
            if (cert) {
              localStorage.setItem('saarthi_worker_skill_cert', JSON.stringify(cert));
              onSendSystemNotification?.(
                'National Skill Certificate Saved (Optional)',
                `${cert.scheme}${cert.certificateNumber ? ` (${cert.certificateNumber})` : ''} linked to your Worker profile.`
              );
            } else {
              localStorage.removeItem('saarthi_worker_skill_cert');
            }
          } catch {}
        }}
      />
      <ShareCredentialModal
        isOpen={!!shareModalPayload}
        onClose={() => setShareModalPayload(null)}
        payload={shareModalPayload}
      />
    </div>
  );
};

export default EmpowermentPlatformView;
