export enum Language {
  ENGLISH = 'en',
  HINDI = 'hi',
  TAMIL = 'ta',
  TELUGU = 'te',
  BENGALI = 'bn',
  MARATHI = 'mr',
  GUJARATI = 'gu'
}

export interface Review {
  id: string;
  userName: string;
  userAvatar?: string;
  rating: number;
  comment: string;
  date: string;
  lastPlace?: string;
  workPhoto?: string;
  workTitle?: string;
  category?: string;
  completionTime?: string;
  verifiedBadge?: boolean;
  tags?: string[];
  reviewType?: 'customer_to_worker' | 'worker_to_customer';
  geotag?: {
    lat: number;
    lng: number;
    timestamp: string;
  };
}

export interface BankDetails {
  accountName: string;
  accountNumber: string;
  ifscCode: string;
  bankName: string;
}

export interface Worker {
  id: string;
  name: string;
  skills: string[];
  rating: number;
  verified: boolean;
  aadhaarVerified: boolean;
  panVerified?: boolean;
  googleVerified?: boolean;
  googleEmail?: string;
  lastWorkPlace?: string;
  lastWorkPhoto?: string;
  lastWorkDate?: string;
  lastWorkTitle?: string;
  workPhotos?: string[];
  location: { lat: number; lng: number };
  distance?: number;
  photoUrl: string;
  emergencyCertified: boolean;
  reviews?: Review[];
  matchScore?: number;
  upiId?: string;
  bankDetails?: BankDetails;
  bloodGroup?: string;
  memberSince?: string;
  idValidity?: string;
  aadhaarNumberMasked?: string;
  panNumberMasked?: string;
  digilockerVerified?: boolean;
  basePrice?: number;
  vehicleNumber?: string;
  isVolunteer?: boolean;
  // Monetization & Subscription Fields
  subscriptionPlan?: 'daily' | 'monthly' | 'annual' | 'none';
  subscriptionActive?: boolean;
  subscriptionExpiresAt?: string;
  isPriorityFeatured?: boolean;
  isPriorityListing?: boolean;
  priorityFeaturedExpiresAt?: string;
  onboardingFeePaid?: boolean;
  lifetimeEarnings?: number;
  commissionSaved?: number;
  isOnline?: boolean;
  city?: string;
  workingHours?: string;
  availabilitySchedule?: any;
  socialPortfolio?: {
    instagram?: string;
    facebook?: string;
    linkedin?: string;
  };
  nationalSkillCert?: NationalSkillCertificate;
  // Saarthi 2.0 Skill Passport fields
  passportId?: string;
  verificationStatus?: 'verified' | 'pending' | 'unverified';
  verifiedDate?: string;
  completedTraining?: string[];
  passportConsentGranted?: boolean;
  passportConsentUpdatedAt?: string;
  verifiedArtisanBadge?: VerifiedArtisanBadge;
}

export type VerifiedArtisanBadgeTier = 'Verified Artisan' | 'Master Artisan' | 'Safety Certified';

export interface VerifiedArtisanBadge {
  credentialId: string;
  workerUid: string;
  workerName: string;
  tradeCategory: string;
  taskDemonstrated: string;
  badgeTier: VerifiedArtisanBadgeTier;
  overallScore: number;
  safetyPassed: boolean;
  observedTools: string[];
  strengths: string[];
  aiSummary: string;
  durationSeconds: number;
  awardedAt: string;
  modelUsed?: string;
}

export interface ArtisanVideoAssessmentRecord {
  id: string;
  workerUid: string;
  workerName: string;
  tradeCategory: string;
  taskDemonstrated: string;
  durationSeconds: number;
  videoSizeKb: number;
  overallScore: number;
  technicalExecutionScore: number;
  toolHandlingScore: number;
  safetyComplianceScore: number;
  communicationClarityScore: number;
  badgeTier: VerifiedArtisanBadgeTier;
  credentialId: string;
  status: 'awarded' | 'needs_retry';
  safetyPassed: boolean;
  observedTools: string[];
  strengths: string[];
  improvements: string[];
  aiSummary: string;
  honestConfidence: 'High' | 'Moderate' | 'Low';
  uncertaintyNotes: string;
  modelUsed?: string;
  createdAt: string;
  updatedAt: string;
}

export interface NationalSkillCertificate {
  scheme: string;
  certificateNumber?: string;
  fileName?: string;
  mimeType?: string;
  fileDataUrl?: string;
  uploadedAt: string;
}

export interface JobIssueReport {
  id: string;
  issueType: 'Incomplete Work' | 'Quality Dispute' | 'Pricing Discrepancy' | 'Property Damage' | 'Worker Conduct' | 'Other';
  description: string;
  photoUrl?: string;
  capturedAt: string;
  severity: 'low' | 'medium' | 'high';
  status: 'open' | 'investigating' | 'resolved';
  desiredResolution?: string;
  reportedBy?: string;
}

export interface JobTimelineStep {
  statusKey: 'pending' | 'assigned' | 'on_site' | 'completed' | 'requires_attention';
  title: string;
  subtitle: string;
  timestamp?: string;
  isCompleted: boolean;
  isCurrent: boolean;
}

export interface JobSiteVerificationReport {
  id: string;
  jobId: string;
  photoUrl: string;
  capturedAt: string;
  taskCompleted: boolean;
  completionConfidence: number;
  safetyCompliant: boolean;
  safetyScore: number;
  overallStatus: 'verified_safe' | 'action_required' | 'incomplete_work';
  verdictSummary: string;
  completedChecklist: string[];
  safetyObservations: string[];
  recommendedAction: string;
  workerName?: string;
  gpsCoordinates?: { lat: number; lng: number };
  modelUsed?: string;
}

export interface Job {
  id: string;
  title: string;
  description: string;
  category: string;
  status: 'pending' | 'assigned' | 'on_site' | 'on-site' | 'completed' | 'incomplete' | 'requires_attention';
  isEmergency: boolean;
  location: string;
  coordinates?: { lat: number; lng: number };
  price: number;
  customerName: string;
  customerPhone?: string;
  assignedWorkerId?: string;
  attentionReason?: string;
  socialShareCount?: number;
  issueReport?: JobIssueReport;
  siteVerification?: JobSiteVerificationReport;
  finalPrice?: number;
  lastCustomerReminderAt?: string;
  paymentReceived?: boolean;
  paymentMarkedByCustomer?: boolean;
  paymentMarkedByWorker?: boolean;
  customerPaidMarked?: boolean;
  workerPaymentMarked?: boolean;
  customerPaidAt?: string;
  workerPaymentAt?: string;
  promateName?: string;
  paymentMarkedByCustomerAt?: string;
  paymentMarkedByWorkerAt?: string;
  paymentConfirmationStatus?: 'pending' | 'customer_marked' | 'worker_marked' | 'mutually_verified';
  timelineHistory?: JobTimelineStep[];
  receiptDetails?: {
    receiptId: string;
    amount: number;
    date: string;
    utr?: string;
    mode: string;
  };
}

export interface DumpTruck {
  id: string;
  regNumber: string;
  driverName: string;
  driverPhone: string;
  location: { lat: number; lng: number };
  locality: string;
  nextLocality: string;
  etaMinutes: number;
  speedKmH: number;
  wasteType: 'Wet & Dry Segregated' | 'Green & Bulk Waste' | 'Swachhata Compactor';
  status: 'En Route to Your Locality' | 'Collecting in Pocket 2' | 'Heading to Transfer Station';
  routeStops: string[];
}

export type AppView = 
  | 'home' 
  | 'sos' 
  | 'register' 
  | 'jobs' 
  | 'profile' 
  | 'admin' 
  | 'community' 
  | 'id-card' 
  | 'verification' 
  | 'payments' 
  | 'support' 
  | 'bank-settings' 
  | 'logout' 
  | 'ai-chat' 
  | 'creative-hub' 
  | 'live-voice' 
  | 'otp-settings' 
  | 'android-permissions'
  | 'google-map'
  | 'coupon-corner'
  | 'my-bookings'
  | 'worker-wallet'
  | 'monthly-report'
  | 'empowerment-platform'
  | 'nutrition-screener'
  | 'worker-skills'
  | 'verified-artisan'
  | 'admin-skills'
  | 'kala-bazaar'
  | 'repair-hub'
  | 'govt-schemes';

export interface UserLocation {
  lat: number;
  lng: number;
  formattedAddress: string;
  area: string;
  city: string;
  pincode: string;
  isAutoLocated: boolean;
}

export interface CouponItem {
  code: string;
  title: string;
  description: string;
  discountType: 'flat' | 'percentage';
  discountValue: number;
  minOrderValue: number;
  maxDiscount?: number;
  badge?: string;
  expiryText: string;
}

export type BookingStatus = 
  | 'booking_started'
  | 'bargaining'
  | 'confirmed'
  | 'worker_assigned'
  | 'heading_to_location'
  | 'arrived'
  | 'work_in_progress'
  | 'completed'
  | 'cancelled';

export interface BookingRecord {
  id: string;
  worker: Worker;
  customerName: string;
  customerPhone: string;
  customerLocation: UserLocation;
  serviceCategory: string;
  serviceTitle: string;
  originalPrice: number;
  bargainedPrice?: number;
  appliedCoupon?: CouponItem;
  couponCode?: string;
  couponDiscount: number;
  walletUsedInr?: number;
  safetyFee: number;
  tax: number;
  finalPrice: number;
  status: BookingStatus;
  paymentMethod: 'upi_gpay' | 'upi_phonepe' | 'upi_paytm' | 'upi_custom' | 'card' | 'cash' | 'saarthi_wallet';
  paymentStatus: 'pending' | 'paid' | 'pay_on_delivery';
  upiTransactionId?: string;
  billInvoiceId?: string;
  paidAt?: string;
  refundStatus?: 'none' | 'refunded_wallet' | 'refunded_bank';
  refundMethod?: 'saarthi_wallet' | 'bank_upi';
  refundAmountInr?: number;
  refundUpiId?: string;
  refundRefId?: string;
  refundedAt?: string;
  otpStartCode: string; // 4-digit PIN for worker to begin work
  workerCurrentLocation: { lat: number; lng: number };
  etaMinutes: number;
  distanceKm: number;
  createdAt: string;
  scheduledTime?: string;
}

export interface WalletTransaction {
  id: string;
  type: 'credit_refund' | 'debit_booking' | 'bonus';
  amountInr: number;
  bookingId?: string;
  description: string;
  createdAt: string;
}

export interface CustomerWalletState {
  balanceInr: number;
  transactions: WalletTransaction[];
}

export interface OtpSettings {
  phone: string;
  email?: string;
  isPhoneVerified: boolean;
  isEmailVerified: boolean;
  requireOtpForLogin: boolean;
  requireOtpForGigs: boolean;
  requireOtpForPayouts: boolean;
  requireOtpForProfileChanges: boolean;
  preferredChannel: 'sms' | 'whatsapp' | 'email' | 'voice';
  autoFillSms: boolean;
  otpExpirySeconds: number;
  twoFactorEnabled: boolean;
}

export interface OtpHistoryLog {
  id: string;
  action: string;
  recipient: string;
  channel: 'SMS' | 'WhatsApp' | 'Gmail / Email' | 'Voice Call';
  timestamp: string;
  status: 'Verified' | 'Failed' | 'Expired';
  ipAddress: string;
  location: string;
}

export interface AndroidPermission {
  id: 'location' | 'camera' | 'microphone' | 'sms' | 'notifications';
  name: string;
  description: string;
  granted: boolean;
  iconName: string;
}

export interface AndroidNotification {
  id: string;
  title: string;
  body: string;
  time: string;
  type: 'sms' | 'alert' | 'job' | 'system' | 'email';
  read: boolean;
  otpCode?: string;
}

export interface GoogleProfile {
  email: string;
  name: string;
  avatar: string;
  verifiedAt: string;
  idToken: string;
  trustScore: number;
}

export interface AadhaarKycRecord {
  fullName: string;
  gender: string;
  dob: string;
  age: number;
  maskedAadhaar: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  verifiedTimestamp: string;
  digilockerRef: string;
  photoUrl: string;
}

export interface PanKycRecord {
  panNumber: string;
  nameOnPan: string;
  fatherName: string;
  dob: string;
  status: 'OPERATIVE & ACTIVE' | 'INACTIVE';
  category: 'INDIVIDUAL' | 'BUSINESS';
  aadhaarLinked: boolean;
  jurisdiction: string;
  verifiedTimestamp: string;
}

export interface VerificationState {
  aadhaar: string;
  aadhaarOtp: string;
  aadhaarOtpSent: boolean;
  aadhaarVerified: boolean;
  aadhaarKycData?: AadhaarKycRecord;
  pan: string;
  panVerified: boolean;
  panKycData?: PanKycRecord;
  googleVerified: boolean;
  googleProfile?: GoogleProfile;
  livenessVerified: boolean;
  livenessConfidence?: number;
  onboardingFeePaid?: boolean;
  step: 'aadhaar' | 'aadhaar-otp' | 'pan' | 'google' | 'liveness' | 'onboarding-fee' | 'complete';
  isVerifying: boolean;
  error?: string;
}

export type ImageSize = '1K' | '2K' | '4K';
export type AspectRatio = '1:1' | '2:3' | '3:2' | '3:4' | '4:3' | '9:16' | '16:9' | '21:9';

export interface ImageGenConfig {
  prompt: string;
  size: ImageSize;
  aspectRatio: AspectRatio;
}

// ==========================================
// AI SKILL DETECTION & VERIFICATION TYPES
// ==========================================

export type VerificationStatus =
  | 'Evidence Submitted'
  | 'AI Analysed'
  | 'Additional Evidence Required'
  | 'Human Review Pending'
  | 'Verified'
  | 'Rejected';

export type EvidenceConfidenceLevel = 'Low' | 'Moderate' | 'High';

export interface WorkerSkill {
  id: string;
  workerId: string;
  category: string;
  specialisation: string;
  source: 'ai_detected' | 'worker_claimed' | 'certificate' | 'manual_admin';
  confirmationStatus: 'suggested' | 'worker_confirmed' | 'verified_by_reviewer' | 'rejected';
  createdAt: string;
}

export interface GeotagProvenance {
  lat: number;
  lng: number;
  accuracyMeters?: number;
  siteName: string;
  locality: string;
  city: string;
  capturedAt: string;
  displayTimestamp: string;
  gpsSource: 'device_gps' | 'manual_override' | 'app_location_fallback';
  proofHash: string;
}

export interface ExifMetadata {
  hasExif: boolean;
  hasExifGps: boolean;
  exifLat?: number;
  exifLng?: number;
  distanceFromDeviceMeters?: number;
  cameraMake?: string;
  cameraModel?: string;
  software?: string;
  dateTimeOriginal?: string;
  aiSoftwareSignatures: string[];
  stockOrWebSignatures: string[];
  fileNameHint?: string;
}

export type PhotoAuthenticityStatus =
  | 'SAFE_AND_VERIFIED'
  | 'REJECTED_AI_GENERATED'
  | 'REJECTED_GOOGLE_OR_WEB'
  | 'REJECTED_GEOTAG_MISMATCH'
  | 'NEEDS_LIVE_CAMERA_RECAPTURE';

export interface PhotoAuthenticityReport {
  isSafeAndVerified: boolean;
  authenticityStatus: PhotoAuthenticityStatus;
  isAiGenerated: boolean;
  aiGenerationConfidence: 'None' | 'Low' | 'Medium' | 'High';
  aiGenerationSignals: string[];
  isFromGoogleOrWeb: boolean;
  webOrGoogleConfidence: 'None' | 'Low' | 'Medium' | 'High';
  webOrGoogleSignals: string[];
  geotagConsistency:
    | 'VERIFIED_MATCH'
    | 'SUSPICIOUS_NO_EXIF_GPS'
    | 'LOCATION_MISMATCH'
    | 'GEO_VISUAL_CONTRADICTION';
  geotagForensicExplanation: string;
  safetyComplianceVerified: boolean;
  safetyNotes: string[];
  verdictSummary: string;
  recommendedAction: string;
  checkedAt: string;
}

export interface SkillEvidence {
  id: string;
  workerId: string;
  workerName?: string;
  evidenceType: 'photo' | 'camera_capture' | 'video' | 'certificate';
  captureSource?: 'live_camera' | 'file_upload';
  secureStoragePath: string; // Geotagged stamped Base64 or URL
  cleanImageDataUrl?: string; // Unstamped JPEG Base64 for forensic AI inspection
  uploadedAt: string;
  analysisStatus: 'pending' | 'analyzed' | 'failed' | 'rejected_fraud';
  consentStatus: boolean; // Explicit consent given
  fileSizeKb?: number;
  mimeType?: string;
  originalFileName?: string;
  description?: string;
  geotag?: GeotagProvenance;
  exifMetadata?: ExifMetadata;
  authenticityReport?: PhotoAuthenticityReport;
}

export interface SkillAnalysis {
  id: string;
  evidenceId: string;
  modelVersion: string;
  detectedCategories: string[];
  suggestedPrimaryCategory: string;
  suggestedSpecialisations: string[];
  visibleEvidence: string;
  visibleTools: string[];
  visibleMaterials: string[];
  uncertaintyNotes: string;
  suggestedSkills: string[];
  suggestedAboutMeDraft: string;
  evidenceConfidence: EvidenceConfidenceLevel;
  missingEvidence: string[];
  recommendedNextStep: string;
  isRelevantToClaimedSkill: boolean;
  analysedAt: string;
  isSafeAndVerified?: boolean;
  authenticityReport?: PhotoAuthenticityReport;
}

export interface PracticalAssessmentQuestion {
  id: string;
  question: string;
  options: string[];
  correctOptionIndex: number;
  explanation: string;
  category: string;
}

export interface PracticalAssessmentResult {
  category: string;
  totalQuestions: number;
  correctAnswers: number;
  passed: boolean;
  scorePercentage: number;
  completedAt: string;
}

export interface VerificationReview {
  id: string;
  workerId: string;
  workerName: string;
  reviewerId: string;
  reviewerName: string;
  status: VerificationStatus;
  reviewNotes: string;
  requestedDocuments?: string[];
  reviewedAt: string;
  evidenceItems: SkillEvidence[];
  aiAnalysis?: SkillAnalysis;
  claimedCategory: string;
  confirmedSkills: string[];
  assessmentResult?: PracticalAssessmentResult;
}

export interface WorkerCategoryConfig {
  id: string;
  name: string;
  labelHindi: string;
  description: string;
  iconName: string;
  enabled: boolean;
  suggestedSpecialisations: string[];
}

// ==========================================
// SAARTHI KALA BAZAAR & ECOSYSTEM TYPES
// ==========================================

export type CraftCategorySlug =
  | 'pottery-terracotta'
  | 'handloom-textiles'
  | 'woodcraft-bamboo'
  | 'metalcraft-brass'
  | 'embroidery-needlework'
  | 'handmade-jewelry'
  | 'folk-painting'
  | 'leather-footwear'
  | 'natural-soaps-candles'
  | 'paper-festive-decor'
  | 'recycled-upcycled'
  | 'custom-artisan-orders';

export interface CraftCategoryMeta {
  slug: CraftCategorySlug;
  name: string;
  nameHindi: string;
}

export interface ArtisanProfileClient {
  uid: string;
  displayName: string;
  workshopName: string;
  city: string;
  state: string;
  craftSpecialties: CraftCategorySlug[];
  bio: string;
  yearsExperience: number;
  verifiedByAdmin: boolean;
  verificationBadge: 'pending_review' | 'verified_artisan';
  skillSubmissionId?: string;
  rating: number;
  reviewCount: number;
  lat: number;
  lng: number;
  createdAt: string;
}

export interface CraftProduct {
  id: string;
  artisanUid: string;
  artisanName: string;
  artisanCity: string;
  artisanVerified: boolean;
  category: CraftCategorySlug;
  title: string;
  titleHindi?: string;
  description: string;
  descriptionHindi?: string;
  materialsUsed: string[];
  dimensions?: string;
  originStory?: string;
  craftingHours: number;
  priceInr: number;
  stockQty: number;
  customizable: boolean;
  images: string[];
  tags: string[];
  rating: number;
  reviewCount: number;
  ordersCount: number;
  status: 'active' | 'draft' | 'archived';
  createdAt: string;
  updatedAt: string;
}

export interface ProductReviewClient {
  id: string;
  productId: string;
  buyerUid: string;
  buyerName: string;
  orderId: string;
  rating: number;
  comment: string;
  verifiedPurchase: boolean;
  createdAt: string;
}

export type CustomOrderStatusClient =
  | 'requested'
  | 'quoted'
  | 'accepted'
  | 'awaiting_payment'
  | 'in_production'
  | 'ready'
  | 'dispatched'
  | 'delivered'
  | 'completed'
  | 'cancelled'
  | 'disputed';

export interface CustomOrderClient {
  id: string;
  buyerUid: string;
  buyerName: string;
  artisanUid: string;
  artisanName: string;
  category: CraftCategorySlug;
  title: string;
  specifications: string;
  referenceImage?: string;
  budgetInr?: number;
  quotedPriceInr?: number;
  estimatedDays?: number;
  milestoneNotes?: string;
  status: CustomOrderStatusClient;
  history: { status: CustomOrderStatusClient; note: string; at: string; byUid: string }[];
  createdAt: string;
  updatedAt: string;
}

export interface BazaarOrderItemClient {
  productId: string;
  artisanUid: string;
  artisanName: string;
  title: string;
  priceInr: number;
  quantity: number;
  image?: string;
}

export interface BazaarOrderClient {
  id: string;
  buyerUid: string;
  buyerName: string;
  buyerPhone: string;
  shippingAddress: string;
  items: BazaarOrderItemClient[];
  subtotalInr: number;
  platformFeeInr: number;
  totalInr: number;
  paymentId: string;
  paymentMode: 'live_razorpay' | 'sandbox';
  status: 'pending_payment' | 'paid' | 'dispatched' | 'delivered' | 'cancelled' | 'refund_requested' | 'refunded';
  createdAt: string;
  updatedAt: string;
}

export interface RepairRequestClient {
  id: string;
  requesterUid: string;
  requesterName: string;
  title: string;
  description: string;
  suggestedTrade: string;
  city: string;
  area: string;
  estimatedBudgetInr: number;
  beforePhoto?: string;
  afterPhoto?: string;
  assignedWorkerUid?: string;
  assignedWorkerName?: string;
  status: 'open' | 'accepted' | 'in_progress' | 'completed' | 'cancelled';
  createdAt: string;
  updatedAt: string;
}

export interface CivicReportClient {
  id: string;
  reporterUid: string;
  reporterName: string;
  ticketId: string;
  category: string;
  riskLevel: 'High' | 'Medium' | 'Low';
  locationAddress: string;
  pincode: string;
  lat: number;
  lng: number;
  beforePhoto?: string;
  afterPhoto?: string;
  status: 'open' | 'in_review' | 'resolved' | 'reopened';
  citizenConfirmed: boolean;
  submissionNotice: string;
  createdAt: string;
  updatedAt: string;
}

export interface AccessibilityPreferences {
  largeText: boolean;
  highContrast: boolean;
  reducedMotion: boolean;
  voiceLang: 'en-IN' | 'hi-IN';
}

export interface VoiceSentimentAnalysis {
  sentiment: 'very_satisfied' | 'satisfied' | 'neutral' | 'concerned' | 'frustrated';
  score: number;
  label: string;
  emotionTag: string;
  toneLabel?: string;
  speakingPace?: string;
  cues: string[];
  workerTip: string;
  urgency: 'low' | 'medium' | 'high';
  confidence: number;
  analyzedAt: string;
}

export interface PriceEstimateFactor {
  label: string;
  impact: 'increases' | 'decreases' | 'baseline';
  detail: string;
}

export interface SmartPriceEstimateResult {
  fairPrice: number;
  min: number;
  max: number;
  priceRange: string;
  advice: string;
  explanation: string;
  factors: PriceEstimateFactor[];
  isAiGenerated: boolean;
  isFallback?: boolean;
  locationUsed?: string;
}

export interface PriceNegotiationClient {
  id: string;
  workerId: string;
  workerName: string;
  customerName: string;
  category: string;
  location: string;
  description?: string;
  estimatedMin: number;
  estimatedMax: number;
  recommendedPrice: number;
  currentOffer: number;
  workerCounterOffer?: number;
  agreedPrice?: number;
  status: 'open' | 'countered' | 'accepted' | 'rejected';
  history: Array<{
    actor: 'customer' | 'worker' | 'ai_estimator';
    amount: number;
    note: string;
    timestamp: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface ImpactDashboardResponse {
  success: boolean;
  range: string;
  dateFilter: { from?: string; to?: string };
  actualDatabaseMetrics: {
    registeredWorkers: number;
    completedBookings: number;
    totalBookings: number;
    workerEarningsInr: number;
    civicReports: number;
    resolvedReports: number;
    aiScans: number;
  };
  demoBaselineReference: {
    isDemo: true;
    disclaimer: string;
    seedArtisans: number;
    seedCivicRecords: number;
    seedOrdersOrBookings: number;
  };
  timeSeries: Array<{
    date: string;
    bookings: number;
    earningsInr: number;
    civicReports: number;
    resolvedReports: number;
    aiScans: number;
  }>;
}



