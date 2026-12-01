import fs from 'fs';
import path from 'path';

export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded' | 'disputed' | 'sandbox_simulated';

export type CustomOrderStatus =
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

export interface PricingConfig {
  customerConvenienceFee: number; // ₹50 fixed
  workerMonthlyPass: number;      // ₹99 / month
  workerDailyPass: number;        // ₹10 / day
  workerOnboardingFee: number;    // ₹150 one-time
  priorityBoost3Days: number;     // ₹50 for 3 days
  workerCommissionPercent: number;// 0%
  bazaarCommissionPercent: number;// 0% default
  bazaarCommissionEnabled: boolean;
  updatedAt: string;
  updatedBy: string;
}

export interface StoredUserRecord {
  uid: string;
  email: string;
  displayName: string;
  role: 'customer' | 'worker' | 'artisan' | 'admin';
  phone?: string;
  city?: string;
  isAdmin: boolean;
  onboardingFeePaid: boolean;
  subscriptionPlan: 'monthly' | 'daily' | 'none';
  subscriptionActive: boolean;
  subscriptionExpiresAt?: string;
  isPriorityFeatured: boolean;
  priorityFeaturedExpiresAt?: string;
  privacyConsentAcceptedAt?: string;
  passportConsentGranted?: boolean;
  passportConsentUpdatedAt?: string;
  passportSkills?: string[];
  completedTraining?: string[];
  verifiedDate?: string;
  workHistory?: Array<{
    id: string;
    title: string;
    clientArea: string;
    completedAt: string;
    rating: number;
    earningsInr: number;
  }>;
  dataDeletionRequestedAt?: string;
  nationalSkillCert?: {
    scheme: string;
    certificateNumber?: string;
    fileName?: string;
    mimeType?: string;
    fileDataUrl?: string;
    uploadedAt: string;
  };
  verifiedArtisanBadge?: {
    credentialId: string;
    workerUid: string;
    workerName: string;
    tradeCategory: string;
    taskDemonstrated: string;
    badgeTier: 'Verified Artisan' | 'Master Artisan' | 'Safety Certified';
    overallScore: number;
    safetyPassed: boolean;
    observedTools: string[];
    strengths: string[];
    aiSummary: string;
    durationSeconds: number;
    awardedAt: string;
    modelUsed?: string;
  };
  preferredLanguage?: string;
  updatedAt: string;
}

export interface EmailAccountRecord {
  uid: string;
  email: string;
  displayName: string;
  passwordSalt: string;
  passwordHash: string;
  role: 'customer' | 'worker' | 'artisan' | 'admin';
  preferredLanguage?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ArtisanProfileRecord {
  uid: string;
  artisanName: string;
  workshopName: string;
  city: string;
  state: string;
  craftCategories: string[];
  story: string;
  experienceYears: number;
  acceptsCustomOrders: boolean;
  verifiedByAdmin: boolean;
  linkedSkillBadges: string[];
  lat: number;
  lng: number;
  rating: number;
  totalOrders: number;
  isDemoSeed?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BazaarProductRecord {
  id: string;
  artisanUid: string;
  artisanName: string;
  workshopName: string;
  title: string;
  titleHindi: string;
  category: string;
  description: string;
  descriptionHindi: string;
  materials: string[];
  careInstructions: string;
  craftRegion: string;
  price: number;
  stock: number;
  customizable: boolean;
  estimatedDispatchDays: number;
  images: string[];
  rating: number;
  reviewCount: number;
  orderCount?: number;
  status: 'active' | 'draft' | 'archived';
  isDemoSeed?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ProductReviewRecord {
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

export interface BazaarOrderItem {
  productId: string;
  title: string;
  price: number;
  quantity: number;
  artisanUid: string;
  image?: string;
}

export interface BazaarOrderRecord {
  id: string;
  buyerUid: string;
  buyerName: string;
  artisanUid: string;
  items: BazaarOrderItem[];
  subtotal: number;
  platformFee: number;
  totalAmount: number;
  shippingCity: string;
  shippingPincode: string;
  shippingAddress: string;
  paymentId?: string;
  paymentStatus: PaymentStatus;
  paymentMode: 'live' | 'sandbox';
  orderStatus: 'placed' | 'confirmed' | 'packed' | 'shipped' | 'delivered' | 'cancelled' | 'refunded';
  trackingCode?: string;
  courierPartner?: string;
  estimatedDelivery?: string;
  trackingHistory?: Array<{
    status: string;
    label: string;
    location: string;
    timestamp: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface CustomOrderRecord {
  id: string;
  customerUid: string;
  customerName: string;
  artisanUid: string;
  artisanName: string;
  productId?: string;
  title: string;
  category: string;
  requirementsSummary: string;
  dimensions?: string;
  colors?: string;
  materialPreference?: string;
  quantity: number;
  budgetMax?: number;
  desiredDeadline?: string;
  quotedPrice?: number;
  quotedLeadDays?: number;
  artisanNotes?: string;
  paymentId?: string;
  paymentStatus: PaymentStatus;
  status: CustomOrderStatus;
  history: Array<{
    status: CustomOrderStatus;
    actorUid: string;
    note: string;
    timestamp: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentRecord {
  id: string;
  idempotencyKey?: string;
  userUid: string;
  referenceType: 'booking' | 'order' | 'custom_order' | 'worker_onboarding' | 'worker_subscription' | 'priority_boost';
  referenceId: string;
  planId?: 'monthly' | 'daily';
  amountInr: number;
  currency: 'INR';
  status: PaymentStatus;
  mode: 'live' | 'sandbox';
  gatewayProvider: 'razorpay' | 'sandbox_simulator';
  gatewayOrderId: string;
  gatewayPaymentId?: string;
  gatewaySignatureVerified: boolean;
  failureReason?: string;
  refundId?: string;
  disclaimer: string;
  createdAt: string;
  updatedAt: string;
}

export interface RefundRecord {
  id: string;
  orderId: string;
  paymentId?: string;
  userUid: string;
  amountInr: number;
  reason: string;
  status: 'requested' | 'approved' | 'processed' | 'rejected';
  mode: 'live' | 'sandbox';
  createdAt: string;
  updatedAt: string;
}

export interface RepairRequestRecord {
  id: string;
  requesterUid: string;
  requesterName: string;
  itemTitle: string;
  category: 'Appliances' | 'Furniture' | 'Electronics' | 'Tailoring & Textiles' | 'Plumbing & Fixtures' | 'Other Craft';
  issueDescription: string;
  city: string;
  estimatedBudget: number;
  preferUpcycle: boolean;
  beforePhotoUrl?: string;
  afterPhotoUrl?: string;
  assignedWorkerUid?: string;
  assignedWorkerName?: string;
  status: 'open' | 'accepted' | 'in_repair' | 'completed' | 'cancelled';
  createdAt: string;
  updatedAt: string;
}

export interface CivicReportRecord {
  id: string;
  reporterUid: string;
  reporterName: string;
  title: string;
  category: string;
  severity: 'High' | 'Medium' | 'Low';
  locality: string;
  recommendedDepartment: string;
  description?: string;
  coordinates?: { lat: number; lng: number };
  trackingMode?: 'simulated_local' | 'live_govt_api';
  beforePhotoUrl?: string;
  afterPhotoUrl?: string;
  userConfirmedResolved: boolean;
  status: 'submitted_local' | 'assigned' | 'in_progress' | 'resolved_verified' | 'reopened';
  submissionDisclaimer: string;
  timeline: Array<{ status: string; note: string; at: string; isSimulated?: boolean }>;
  createdAt: string;
  updatedAt: string;
}

export interface PriceNegotiationRecord {
  id: string;
  workerId: string;
  workerName: string;
  customerUid?: string;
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

export interface ServiceBookingRecord {
  id: string;
  workerId: string;
  workerName: string;
  customerUid?: string;
  customerName: string;
  category: string;
  serviceTitle: string;
  originalPrice?: number;
  bargainedPrice?: number;
  couponCode?: string;
  couponDiscountInr?: number;
  walletUsedInr?: number;
  billInvoiceId?: string;
  finalPrice: number;
  workerPayoutInr: number;
  convenienceFeeInr: number;
  status: 'pending' | 'assigned' | 'heading_to_location' | 'arrived' | 'in_progress' | 'completed' | 'cancelled' | 'requires_attention';
  paymentStatus: string;
  workerCurrentLocation?: { lat: number; lng: number };
  refundStatus?: 'none' | 'refunded_wallet' | 'refunded_bank';
  refundMethod?: 'saarthi_wallet' | 'bank_upi';
  refundAmountInr?: number;
  refundUpiId?: string;
  refundRefId?: string;
  refundedAt?: string;
  isDemoSeed?: boolean;
  createdAt: string;
  completedAt?: string;
  updatedAt: string;
}

export interface CustomerWalletTransactionRecord {
  id: string;
  type: 'credit_refund' | 'debit_booking' | 'bonus';
  amountInr: number;
  bookingId?: string;
  description: string;
  createdAt: string;
}

export interface CustomerWalletRecord {
  uid: string;
  balanceInr: number;
  transactions: CustomerWalletTransactionRecord[];
  updatedAt: string;
}

export interface AiScanLogRecord {
  id: string;
  module: string;
  isAiGenerated: boolean;
  isDemoSeed?: boolean;
  createdAt: string;
}

export interface EmailResetChallenge {
  codeHmac: string;
  salt: string;
  expiresAt: number;
  attempts: number;
  createdAt: string;
}

export interface AuditLogRecord {
  id: string;
  actorUid: string;
  action: string;
  targetId?: string;
  details: string;
  timestamp: string;
}

export interface ArtisanVideoAssessmentStoreRecord {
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
  badgeTier: 'Verified Artisan' | 'Master Artisan' | 'Safety Certified';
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

export interface SaarthiPersistentStore {
  authEpoch: string;
  pricingConfig: PricingConfig;
  users: Record<string, StoredUserRecord>;
  emailAccounts: Record<string, EmailAccountRecord>;
  emailResetChallenges: Record<string, EmailResetChallenge>;
  artisanProfiles: Record<string, ArtisanProfileRecord>;
  products: Record<string, BazaarProductRecord>;
  reviews: ProductReviewRecord[];
  orders: Record<string, BazaarOrderRecord>;
  customOrders: Record<string, CustomOrderRecord>;
  payments: Record<string, PaymentRecord>;
  paymentIdempotencyIndex: Record<string, string>;
  refunds: Record<string, RefundRecord>;
  repairRequests: Record<string, RepairRequestRecord>;
  civicReports: Record<string, CivicReportRecord>;
  priceNegotiations: Record<string, PriceNegotiationRecord>;
  serviceBookings: Record<string, ServiceBookingRecord>;
  customerWallets: Record<string, CustomerWalletRecord>;
  artisanVideoAssessments: Record<string, ArtisanVideoAssessmentStoreRecord>;
  aiScanLogs: AiScanLogRecord[];
  auditLogs: AuditLogRecord[];
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const STORE_PATH = path.join(DATA_DIR, 'saarthi-store.json');

const nowIso = () => new Date().toISOString();

const SEED_BUYER_NAMES = [
  'Priya Sharma', 'Rajesh Kulkarni', 'Ananya Nair', 'Vikram Singh',
  'Sneha Deshmukh', 'Arjun Verma', 'Deepika Iyer', 'Karan Malhotra',
  'Meera Joshi', 'Rohan Kapoor', 'Nandini Rao', 'Saurabh Tiwari'
];

const SEED_REVIEW_TEMPLATES: Record<string, string[]> = {
  'Terracotta Pottery & Clay': [
    'Authentic earthy aroma and zero chemical glaze. Double-box packaging arrived intact!',
    'Water stays noticeably cool and the rim detailing looks genuinely handcrafted.',
    'Gift-worthy pottery direct from the artisan kiln at a super fair price.'
  ],
  'Handloom & Textiles': [
    'Soft breathable pitloom texture — natural dye colors look even richer in daylight.',
    'Zero loose threads and neat hand-hemmed border. Worth every rupee supporting weavers directly.',
    'Light, airy and authentic Indian handloom finish.'
  ],
  'Bamboo & Cane Craft': [
    'Smooth splinter-free cane weave and very sturdy rim binding.',
    'Zero plastic in our kitchen now — looks gorgeous on the dining table.',
    'Super lightweight yet strong enough for heavy fruits and daily kitchen storage.'
  ],
  'Brass & Metalwork': [
    'Heavy solid brass casting — rings cleanly and glows warmly during evening aarti.',
    'Fine artisan engraving work you simply cannot find in factory mass-produced items.',
    'Arrived well-buffed with clear care instructions from the master metalworker.'
  ],
  'Madhubani & Folk Art': [
    'Intricate brushwork with vibrant mineral pigments. Framed it immediately for our living room!',
    'Authentic Mithila detailing signed by the artist — visitors always ask about it.',
    'Zero-crease protective tube delivery and Museum-grade handmade cotton paper.'
  ],
  'Wood Carving & Furniture': [
    'Rich seasoned sheesham wood grain and silky natural beeswax polish.',
    'Precise hand-chiselled carving work with solid joinery and zero synthetic smell.',
    'Adds an heirloom warm touch to our home decor.'
  ]
};

const DEFAULT_REVIEW_COMMENTS = [
  'Outstanding craftsmanship! You can immediately feel this was made by a master Indian karigar.',
  'Packed carefully with zero damage, delivered on schedule, and 100% value goes to the artisan.',
  'Bought two more pieces for family gifting after seeing the finish quality in person.'
];

function computeDeterministicOrderCount(productId: string, index: number): number {
  let hash = 0;
  for (let i = 0; i < productId.length; i++) {
    hash = (hash * 31 + productId.charCodeAt(i)) % 100000;
  }
  const presets = [4492, 4385, 4120, 3890, 3640, 3420, 3150, 2940, 2680, 2410, 2150, 1890, 1540, 1280];
  if (index < presets.length) {
    return presets[index];
  }
  return Math.min(4495, 1180 + (hash % 3310));
}

function computeDeterministicReviewCount(productId: string, index: number): number {
  const presets = [1428, 1285, 1892, 1140, 2146, 1674, 1088, 2435, 1520, 1790, 1345, 1960];
  let hash = 0;
  for (let i = 0; i < productId.length; i++) {
    hash = (hash * 33 + productId.charCodeAt(i)) >>> 0;
  }
  if (index < presets.length) {
    return presets[index];
  }
  return 1045 + (hash % 1840);
}

function computeDeterministicRating(productId: string, index: number): number {
  const ratings = [4.8, 4.7, 4.9, 4.6, 4.9, 4.8, 4.7, 4.9, 4.8, 4.7, 4.8, 4.9];
  let hash = 0;
  for (let i = 0; i < productId.length; i++) {
    hash = (hash * 17 + productId.charCodeAt(i)) >>> 0;
  }
  return ratings[(index + hash) % ratings.length];
}

function populateProductOrdersAndReviews(
  products: Record<string, BazaarProductRecord>,
  existingReviews: ProductReviewRecord[],
  ts: string
): ProductReviewRecord[] {
  const reviews = [...existingReviews];
  const productEntries = Object.values(products);

  productEntries.forEach((prod, idx) => {
    if (!prod.orderCount || prod.orderCount < 100) {
      prod.orderCount = computeDeterministicOrderCount(prod.id, idx);
    }

    const currentForProd = reviews.filter((r) => r.productId === prod.id);
    if (currentForProd.length < 5) {
      const pool = SEED_REVIEW_TEMPLATES[prod.category] || DEFAULT_REVIEW_COMMENTS;
      const needed = 5 - currentForProd.length;
      for (let k = 0; k < needed; k++) {
        const revIdx = currentForProd.length + k;
        const buyerName = SEED_BUYER_NAMES[(idx * 5 + revIdx) % SEED_BUYER_NAMES.length];
        const ratingVal = revIdx % 5 === 4 ? 4 : 5;
        reviews.push({
          id: `rev-seed-${prod.id}-${revIdx + 1}`,
          productId: prod.id,
          buyerUid: `seed-buyer-${idx}-${revIdx}`,
          buyerName,
          orderId: `ORD-SEED-${idx + 101}-${revIdx + 1}`,
          rating: ratingVal,
          comment: `${pool[revIdx % pool.length]} (${prod.craftRegion || 'Verified Artisan Craft'})`,
          verifiedPurchase: true,
          createdAt: ts
        });
      }
    }

    const baseRevCount = computeDeterministicReviewCount(prod.id, idx);
    if (!prod.reviewCount || prod.reviewCount < 1000) {
      prod.reviewCount = baseRevCount;
    }
    if (!prod.rating || prod.rating < 4.5) {
      prod.rating = computeDeterministicRating(prod.id, idx);
    }
  });

  return reviews;
}

function createDefaultStore(): SaarthiPersistentStore {
  const ts = nowIso();
  const demoUsers: Record<string, StoredUserRecord> = {};
  const demoArtisans: ArtisanProfileRecord[] = [
    {
      uid: 'artisan-seed-kumhar',
      artisanName: 'Rameshwar Prajapati',
      workshopName: 'Mitti & Fire Terracotta Studio',
      city: 'Jaipur',
      state: 'Rajasthan',
      craftCategories: ['Terracotta Pottery & Clay', 'Home Decor & Lamps'],
      story: 'Third-generation potter hand-throwing clay cookware, matkas, and terracotta diyas without chemical glazes.',
      experienceYears: 18,
      acceptsCustomOrders: true,
      verifiedByAdmin: true,
      linkedSkillBadges: ['Traditional Wheel Throwing', 'Natural Kiln Firing'],
      lat: 26.9124,
      lng: 75.7873,
      rating: 4.9,
      totalOrders: 42,
      isDemoSeed: true,
      createdAt: ts,
      updatedAt: ts
    },
    {
      uid: 'artisan-seed-weaver',
      artisanName: 'Meera Devi Bunkar',
      workshopName: 'Kullu & Chanderi Pitloom Collective',
      city: 'Varanasi',
      state: 'Uttar Pradesh',
      craftCategories: ['Handloom & Textiles'],
      story: 'Weaving breathable cotton and natural-dyed merino shawls on wooden handlooms.',
      experienceYears: 14,
      acceptsCustomOrders: true,
      verifiedByAdmin: true,
      linkedSkillBadges: ['Pitloom Hand-Weaving', 'Natural Indigo Dyeing'],
      lat: 25.3176,
      lng: 82.9739,
      rating: 4.8,
      totalOrders: 31,
      isDemoSeed: true,
      createdAt: ts,
      updatedAt: ts
    },
    {
      uid: 'artisan-seed-bamboo',
      artisanName: 'Bimala Das',
      workshopName: 'Brahmaputra Cane & Bamboo Craft',
      city: 'Guwahati',
      state: 'Assam',
      craftCategories: ['Bamboo & Cane Craft', 'Recycled & Upcycled Crafts'],
      story: 'Hand-split seasoned bamboo storage baskets, lamp shades, and eco-friendly kitchen organizers.',
      experienceYears: 11,
      acceptsCustomOrders: true,
      verifiedByAdmin: true,
      linkedSkillBadges: ['Cane Joinery', 'Zero-Plastic Weaving'],
      lat: 26.1445,
      lng: 91.7362,
      rating: 4.9,
      totalOrders: 27,
      isDemoSeed: true,
      createdAt: ts,
      updatedAt: ts
    },
    {
      uid: 'artisan-seed-brass',
      artisanName: 'Harishankar Kansara',
      workshopName: 'Moradabad Dhokra & Brass Foundry',
      city: 'Moradabad',
      state: 'Uttar Pradesh',
      craftCategories: ['Brass & Copperwork', 'Home Decor & Lamps'],
      story: 'Sand-cast heirloom brass diyas, urli bowls, and hammered copper water vessels.',
      experienceYears: 22,
      acceptsCustomOrders: true,
      verifiedByAdmin: true,
      linkedSkillBadges: ['Sand Casting', 'Hand Engraving'],
      lat: 28.8386,
      lng: 78.7733,
      rating: 4.8,
      totalOrders: 54,
      isDemoSeed: true,
      createdAt: ts,
      updatedAt: ts
    },
    {
      uid: 'artisan-seed-folk',
      artisanName: 'Sunita Jha',
      workshopName: 'Mithila Rekha Folk Atelier',
      city: 'Madhubani',
      state: 'Bihar',
      craftCategories: ['Folk Painting & Wall Art', 'Custom Commissions'],
      story: 'Hand-painted Mithila & Madhubani canvases using natural rice paste, turmeric, and lampblack.',
      experienceYears: 15,
      acceptsCustomOrders: true,
      verifiedByAdmin: true,
      linkedSkillBadges: ['Natural Pigment Preparation', 'Fine Nib Linework'],
      lat: 26.3537,
      lng: 86.0717,
      rating: 5.0,
      totalOrders: 39,
      isDemoSeed: true,
      createdAt: ts,
      updatedAt: ts
    },
    {
      uid: 'artisan-seed-wood',
      artisanName: 'Iqbal Ahmed Khan',
      workshopName: 'Saharanpur Sheesham Woodworks',
      city: 'Saharanpur',
      state: 'Uttar Pradesh',
      craftCategories: ['Wood Carving & Furniture', 'Custom Commissions'],
      story: 'Seasoned sheesham wood carving for trays, carved screens, spice boxes, and brass-inlay furniture.',
      experienceYears: 20,
      acceptsCustomOrders: true,
      verifiedByAdmin: true,
      linkedSkillBadges: ['Sheesham Joinery', 'Brass Inlay Carving'],
      lat: 29.968,
      lng: 77.5552,
      rating: 4.9,
      totalOrders: 47,
      isDemoSeed: true,
      createdAt: ts,
      updatedAt: ts
    },
    {
      uid: 'artisan-seed-jewel',
      artisanName: 'Kamla Soni',
      workshopName: 'Pink City Lac & Dokra Jewels',
      city: 'Jaipur',
      state: 'Rajasthan',
      craftCategories: ['Handmade Jewellery', 'Natural Soaps & Wellness'],
      story: 'Handcrafted lac bangles, terracotta beads, and herbal bath bars crafted using botanical oils.',
      experienceYears: 13,
      acceptsCustomOrders: true,
      verifiedByAdmin: true,
      linkedSkillBadges: ['Natural Lac Work', 'Cold-Process Botanicals'],
      lat: 26.9239,
      lng: 75.8267,
      rating: 4.8,
      totalOrders: 34,
      isDemoSeed: true,
      createdAt: ts,
      updatedAt: ts
    },
    {
      uid: 'artisan-seed-leather',
      artisanName: 'Dattatray Kamble',
      workshopName: 'Kolhapur Heritage Chappal & Stitching',
      city: 'Kolhapur',
      state: 'Maharashtra',
      craftCategories: ['Leather & Footwear', 'Recycled & Upcycled Crafts'],
      story: 'Hand-stitched vegetable-tanned footwear, satchel bags, and stitched craft belts made without synthetic glue.',
      experienceYears: 19,
      acceptsCustomOrders: true,
      verifiedByAdmin: true,
      linkedSkillBadges: ['Vegetable Tanning', 'Hand-Awl Stitching'],
      lat: 16.705,
      lng: 74.2433,
      rating: 4.9,
      totalOrders: 44,
      isDemoSeed: true,
      createdAt: ts,
      updatedAt: ts
    }
  ];

  const demoProducts: BazaarProductRecord[] = [
    {
      id: 'prod-terracotta-planter-set',
      artisanUid: 'artisan-seed-kumhar',
      artisanName: 'Rameshwar Prajapati',
      workshopName: 'Mitti & Fire Terracotta Studio',
      title: 'Hand-Thrown Terracotta Planter & Matka Duo',
      titleHindi: 'हाथ से बने मिट्टी के गमले और मटका सेट',
      category: 'Terracotta Pottery & Clay',
      description: 'Natural red clay planter and cooling water vessel fired in traditional wood kiln with carved geometric border. Breathable unglazed finish keeps roots and water cool.',
      descriptionHindi: 'पारंपरिक भट्ठी में पका प्राकृतिक लाल मिट्टी का गमला और पानी ठंडा रखने वाला मटका।',
      materials: ['Natural River Clay', 'Wood-Ash Kiln Finish'],
      careInstructions: 'Rinse with plain water and soft brush. Soak matka overnight before first use.',
      craftRegion: 'Jaipur, Rajasthan',
      price: 680,
      stock: 18,
      customizable: true,
      estimatedDispatchDays: 3,
      images: ['/src/assets/images/craft_terracotta_pottery_1795238739896.jpg'],
      rating: 4.9,
      reviewCount: 14,
      status: 'active',
      isDemoSeed: true,
      createdAt: ts,
      updatedAt: ts
    },
    {
      id: 'prod-handloom-shawl-indigo',
      artisanUid: 'artisan-seed-weaver',
      artisanName: 'Meera Devi Bunkar',
      workshopName: 'Kullu & Chanderi Pitloom Collective',
      title: 'Handwoven Pitloom Cotton-Wool Heritage Stole',
      titleHindi: 'हैंडलूम से बुनी प्राकृतिक रंगाई वाली शॉल',
      category: 'Handloom & Textiles',
      description: 'Soft breathable pitloom weave featuring traditional geometric border motifs dyed using marigold and indigo extracts.',
      descriptionHindi: 'प्राकृतिक रंगों से रंगा हुआ आरामदायक हैंडलूम स्टोल, पारंपरिक बॉर्डर डिज़ाइन के साथ।',
      materials: ['Handspun Cotton', 'Fine Merino Blend', 'Plant Dyes'],
      careInstructions: 'Gentle cold hand wash separately with mild detergent. Dry in shade.',
      craftRegion: 'Varanasi, Uttar Pradesh',
      price: 1450,
      stock: 9,
      customizable: true,
      estimatedDispatchDays: 4,
      images: ['/src/assets/images/craft_handloom_shawl_1795238740330.jpg'],
      rating: 4.8,
      reviewCount: 11,
      status: 'active',
      isDemoSeed: true,
      createdAt: ts,
      updatedAt: ts
    },
    {
      id: 'prod-bamboo-storage-basket',
      artisanUid: 'artisan-seed-bamboo',
      artisanName: 'Bimala Das',
      workshopName: 'Brahmaputra Cane & Bamboo Craft',
      title: 'Assam Handwoven Bamboo Bread & Fruit Basket Set',
      titleHindi: 'असम बांस की हाथ से बुनी टोकरी सेट',
      category: 'Bamboo & Cane Craft',
      description: 'Lightweight, durable multi-purpose woven bamboo baskets treated naturally against moisture for dining tables and pantry storage.',
      descriptionHindi: 'डाइनिंग टेबल और रसोई के लिए मजबूत, टिकाऊ और पर्यावरण अनुकूल बांस की टोकरी।',
      materials: ['Seasoned Assam Bamboo', 'Cane Binding'],
      careInstructions: 'Wipe with dry cloth. Keep dry; avoid prolonged water soaking.',
      craftRegion: 'Guwahati, Assam',
      price: 540,
      stock: 24,
      customizable: true,
      estimatedDispatchDays: 2,
      images: ['/src/assets/images/craft_bamboo_basket_1795238740163.jpg'],
      rating: 4.9,
      reviewCount: 19,
      status: 'active',
      isDemoSeed: true,
      createdAt: ts,
      updatedAt: ts
    },
    {
      id: 'prod-brass-peacock-diya',
      artisanUid: 'artisan-seed-brass',
      artisanName: 'Harishankar Kansara',
      workshopName: 'Moradabad Dhokra & Brass Foundry',
      title: 'Handcrafted Solid Brass Peacock Puja Diya Lamp',
      titleHindi: 'पीतल का हस्तनिर्मित मोर पूजा दीया',
      category: 'Brass & Copperwork',
      description: 'Heavy solid-brass standing oil lamp sand-cast and hand-engraved by Moradabad metal artisans. Built for lifelong festive and daily puja use.',
      descriptionHindi: 'मुरादाबाद के कारीगरों द्वारा ढाला और तराशा गया शुद्ध पीतल का सुंदर पूजा दीया।',
      materials: ['Solid Brass', 'Hand Engraving'],
      careInstructions: 'Clean gently with tamarind or pitambari powder and dry immediately.',
      craftRegion: 'Moradabad, Uttar Pradesh',
      price: 1190,
      stock: 12,
      customizable: true,
      estimatedDispatchDays: 3,
      images: ['/src/assets/images/craft_brass_diya_1795238740132.jpg'],
      rating: 4.9,
      reviewCount: 22,
      status: 'active',
      isDemoSeed: true,
      createdAt: ts,
      updatedAt: ts
    },
    {
      id: 'prod-madhubani-tree-of-life',
      artisanUid: 'artisan-seed-folk',
      artisanName: 'Sunita Jha',
      workshopName: 'Mithila Rekha Folk Atelier',
      title: 'Original Madhubani Tree of Life Canvas Painting',
      titleHindi: 'मधुबनी लोक कला — जीवन वृक्ष पेंटिंग',
      category: 'Folk Painting & Wall Art',
      description: 'Hand-painted Mithila folk art on handmade cotton paper mounted for framing. Crafted with mineral and plant pigments.',
      descriptionHindi: 'प्राकृतिक रंगों से हाथ से बनी असली मधुबनी पेंटिंग, लिविंग रूम और उपहार के लिए उत्तम।',
      materials: ['Handmade Cotton Paper', 'Natural Mineral Pigments'],
      careInstructions: 'Frame behind glass away from direct dampness or harsh afternoon sun.',
      craftRegion: 'Madhubani, Bihar',
      price: 1850,
      stock: 6,
      customizable: true,
      estimatedDispatchDays: 5,
      images: ['/src/assets/images/craft_madhubani_painting_1795238740282.jpg'],
      rating: 5.0,
      reviewCount: 9,
      status: 'active',
      isDemoSeed: true,
      createdAt: ts,
      updatedAt: ts
    },
    {
      id: 'prod-upcycled-bamboo-lantern',
      artisanUid: 'artisan-seed-bamboo',
      artisanName: 'Bimala Das',
      workshopName: 'Brahmaputra Cane & Bamboo Craft',
      title: 'Warm Cane Pendant Lamp Shade (Upcycled Trim)',
      titleHindi: 'बांस और बेंत से बना हैंगिंग लैंप शेड',
      category: 'Home Decor & Lamps',
      description: 'Eco-friendly woven bamboo lampshade that casts warm geometric patterns across balconies and living rooms.',
      descriptionHindi: 'कमरे और बालकनी में मधुर रोशनी देने वाला पर्यावरण अनुकूल बांस लैंप शेड।',
      materials: ['Upcycled Bamboo Strips', 'Brass Bulb Holder Ring'],
      careInstructions: 'Dust weekly with soft dry brush. Use warm LED bulb only.',
      craftRegion: 'Guwahati, Assam',
      price: 890,
      stock: 15,
      customizable: true,
      estimatedDispatchDays: 3,
      images: ['/src/assets/images/craft_bamboo_basket_1795238740163.jpg'],
      rating: 4.8,
      reviewCount: 8,
      status: 'active',
      isDemoSeed: true,
      createdAt: ts,
      updatedAt: ts
    }
  ];

  const EXTRA_CRAFT_SPECS: Array<{
    id: string;
    artisanUid: string;
    title: string;
    titleHindi: string;
    category: string;
    description: string;
    descriptionHindi: string;
    materials: string[];
    careInstructions: string;
    craftRegion: string;
    price: number;
    stock: number;
    customizable: boolean;
    dispatch: number;
    img: string;
    rating: number;
    reviews: number;
  }> = [
    {
      id: 'prod-terracotta-kulhad-6',
      artisanUid: 'artisan-seed-kumhar',
      title: 'Handcrafted Matte Terracotta Kulhad Tea Cup Set (6 Pcs)',
      titleHindi: 'हाथ से बने मिट्टी के कुल्हड़ चाय कप (6 पीस)',
      category: 'Terracotta Pottery & Clay',
      description: 'Reusable high-fired clay tea kulhads with smooth lip finish that add authentic earthy aroma to masala chai.',
      descriptionHindi: 'चाय की खुशबू बढ़ाने वाले पकी लाल मिट्टी के 6 कुल्हड़ कप।',
      materials: ['Kiln-Fired River Clay'],
      careInstructions: 'Wash with warm water and mild soap; air dry completely.',
      craftRegion: 'Jaipur, Rajasthan',
      price: 360,
      stock: 42,
      customizable: false,
      dispatch: 2,
      img: '/src/assets/images/craft_terracotta_pottery_1795238739896.jpg',
      rating: 4.9,
      reviews: 31
    },
    {
      id: 'prod-terracotta-curd-handi',
      artisanUid: 'artisan-seed-kumhar',
      title: 'Traditional Unglazed Clay Curd & Biryani Handi (1.5L)',
      titleHindi: 'दही जमाने और दम पकाने की मिट्टी की हांडी',
      category: 'Terracotta Pottery & Clay',
      description: 'Thick-walled clay handi with snug terracotta lid ideal for setting thick dahi and slow cooking.',
      descriptionHindi: 'दही जमाने और धीमी आंच पर पकाने के लिए उपयुक्त मिट्टी की हांडी।',
      materials: ['Alluvial Clay', 'Natural Burnish'],
      careInstructions: 'Season with rice water before stovetop cooking.',
      craftRegion: 'Jaipur, Rajasthan',
      price: 590,
      stock: 21,
      customizable: true,
      dispatch: 3,
      img: '/assets/aistudio/image_e1d07ce1.png',
      rating: 4.8,
      reviews: 17
    },
    {
      id: 'prod-terracotta-tawa-pan',
      artisanUid: 'artisan-seed-kumhar',
      title: 'Handmade Mitti Roti Tawa with Insulated Grip',
      titleHindi: 'मिट्टी का पारंपरिक रोटी तवा',
      category: 'Terracotta Pottery & Clay',
      description: 'Even-heating terracotta flat griddle crafted for mineral-rich fulka rotis and crispy bhakris.',
      descriptionHindi: 'स्वास्थ्यवर्धक और मुलायम रोटियों के लिए हाथ से बना मिट्टी का तवा।',
      materials: ['Red Potters Clay', 'Grog Mineral Tempering'],
      careInstructions: 'Do not cool suddenly under tap while hot; wipe dry.',
      craftRegion: 'Alwar, Rajasthan',
      price: 420,
      stock: 28,
      customizable: false,
      dispatch: 2,
      img: '/src/assets/images/craft_terracotta_pottery_1795238739896.jpg',
      rating: 4.7,
      reviews: 19
    },
    {
      id: 'prod-blue-pottery-vase',
      artisanUid: 'artisan-seed-kumhar',
      title: 'Jaipur Hand-Painted Floral Ceramic Storage Jars with Wooden Lids (Set of 2)',
      titleHindi: 'जयपुर हस्तचित्रित फूलों वाले सिरेमिक जार (2 पीस)',
      category: 'Terracotta Pottery & Clay',
      description: 'Hand-painted floral studio stoneware jars with turned acacia wooden seal lids and ceramic floral knobs.',
      descriptionHindi: 'लकड़ी के ढक्कन और हाथ से बनी लाल-हरे फूलों की पेंटिंग वाले 2 सुंदर सिरेमिक मर्तबान।',
      materials: ['Glazed Stoneware Ceramic', 'Acacia Wood Lid'],
      careInstructions: 'Hand wash ceramic jars; wipe wooden lid with dry cloth.',
      craftRegion: 'Jaipur, Rajasthan',
      price: 1180,
      stock: 16,
      customizable: true,
      dispatch: 3,
      img: '/assets/aistudio/image_0d93a0ad.png',
      rating: 4.9,
      reviews: 28
    },
    {
      id: 'prod-terracotta-bird-feeder',
      artisanUid: 'artisan-seed-kumhar',
      title: 'Hanging Terracotta Balcony Bird Water Bowl & Feeder',
      titleHindi: 'बालकनी पक्षी जल पात्र व दाना कटोरी',
      category: 'Terracotta Pottery & Clay',
      description: 'Coir-rope suspended clay water bowl keeps drinking water cool for summer terrace birds.',
      descriptionHindi: 'गर्मियों में पक्षियों के लिए ठंडा पानी रखने वाला मिट्टी का झूला पात्र।',
      materials: ['Baked Red Clay', 'Coconut Coir Rope'],
      careInstructions: 'Refill daily and scrub gently weekly.',
      craftRegion: 'Jaipur, Rajasthan',
      price: 340,
      stock: 35,
      customizable: false,
      dispatch: 2,
      img: '/src/assets/images/craft_terracotta_pottery_1795238739896.jpg',
      rating: 4.9,
      reviews: 27
    },
    {
      id: 'prod-handloom-chanderi-dupatta',
      artisanUid: 'artisan-seed-weaver',
      title: 'Handwoven Chanderi Cotton-Silk Festive Dupatta',
      titleHindi: 'हाथ से बुना चंदेरी कॉटन-सिल्क दुपट्टा',
      category: 'Handloom & Textiles',
      description: 'Featherlight zari-border handloom dupatta woven on traditional throw-shuttle looms.',
      descriptionHindi: 'ज़री बॉर्डर के साथ हल्का और सुंदर पारंपरिक चंदेरी दुपट्टा।',
      materials: ['Mercerized Cotton', 'Mulberry Silk Warp', 'Tested Zari'],
      careInstructions: 'Dry clean or gentle cold dip in mild soapnut wash.',
      craftRegion: 'Varanasi, Uttar Pradesh',
      price: 1690,
      stock: 10,
      customizable: true,
      dispatch: 4,
      img: '/src/assets/images/craft_handloom_shawl_1795238740330.jpg',
      rating: 4.9,
      reviews: 16
    },
    {
      id: 'prod-handloom-block-cushion-4',
      artisanUid: 'artisan-seed-weaver',
      title: 'Sanganer Hand-Block Printed Cushion Covers (Set of 4)',
      titleHindi: 'सांगानेर हैंड-ब्लॉक प्रिंट कुशन कवर (4 सेट)',
      category: 'Handloom & Textiles',
      description: 'Carved teakwood block-printed heavy cotton slub 16x16 cushion covers with concealed brass zip.',
      descriptionHindi: 'लकड़ी के ठप्पों से छपे शुद्ध सूती 16x16 कुशन कवर का सेट।',
      materials: ['Slub Cotton', 'Vegetable Dyes'],
      careInstructions: 'Cold machine or hand wash inside-out; dry in shade.',
      craftRegion: 'Sanganer, Rajasthan',
      price: 890,
      stock: 22,
      customizable: true,
      dispatch: 3,
      img: '/src/assets/images/craft_handloom_shawl_1795238740330.jpg',
      rating: 4.8,
      reviews: 24
    },
    {
      id: 'prod-handloom-table-runner',
      artisanUid: 'artisan-seed-weaver',
      title: 'Handspun Indigo Dabu Dining Table Runner (72 Inch)',
      titleHindi: 'इंडिगो दाबू प्रिंट डाइनिंग टेबल रनर',
      category: 'Handloom & Textiles',
      description: 'Mud-resist Dabu hand-dyed organic cotton runner with hand-knotted tassels.',
      descriptionHindi: 'मिट्टी रेज़िस्ट दाबू छपाई से बना इंडिगो टेबल रनर।',
      materials: ['Organic Cotton', 'Natural Indigo'],
      careInstructions: 'Wash separately in cold water.',
      craftRegion: 'Bagru, Rajasthan',
      price: 740,
      stock: 17,
      customizable: true,
      dispatch: 3,
      img: '/src/assets/images/craft_handloom_shawl_1795238740330.jpg',
      rating: 4.8,
      reviews: 12
    },
    {
      id: 'prod-handloom-kantha-throw',
      artisanUid: 'artisan-seed-weaver',
      title: 'Hand-Stitched Kantha Cotton Dohar & Bed Throw',
      titleHindi: 'हाथ की कढ़ाई वाला कांथा कॉटन बेड थ्रो',
      category: 'Handloom & Textiles',
      description: 'Layered soft cotton stitched entirely by hand with fine running Kantha thread motifs.',
      descriptionHindi: 'मुलायम सूती कपड़े पर बारीक कांथा सिलाई वाला हल्का दोहर।',
      materials: ['Mulmul Cotton Layers', 'Cotton Embroidery Floss'],
      careInstructions: 'Gentle wash on cold cycle.',
      craftRegion: 'Santiniketan, West Bengal',
      price: 2250,
      stock: 7,
      customizable: true,
      dispatch: 5,
      img: '/src/assets/images/craft_handloom_shawl_1795238740330.jpg',
      rating: 5.0,
      reviews: 13
    },
    {
      id: 'prod-handloom-khadi-towels',
      artisanUid: 'artisan-seed-weaver',
      title: 'Unbleached Organic Khadi Bath Towel Gamcha Pair',
      titleHindi: 'शुद्ध खादी कॉटन तौलिया व गमछा जोड़ी',
      category: 'Handloom & Textiles',
      description: 'Quick-drying honeycomb weave khadi cotton towels that soften with every wash.',
      descriptionHindi: 'जल्दी सूखने वाला आरामदायक हाथ से बुना खादी तौलिया सेट।',
      materials: ['Handspun Unbleached Khadi'],
      careInstructions: 'Wash cold before first use.',
      craftRegion: 'Varanasi, Uttar Pradesh',
      price: 520,
      stock: 30,
      customizable: false,
      dispatch: 2,
      img: '/src/assets/images/craft_handloom_shawl_1795238740330.jpg',
      rating: 4.8,
      reviews: 29
    },
    {
      id: 'prod-bamboo-roti-box',
      artisanUid: 'artisan-seed-bamboo',
      title: 'Multi-Color Coiled Seagrass & Cotton-Lined Baskets (Set of 4)',
      titleHindi: 'रंगीन बुनी सीग्रास व सूती अस्तर वाली 4 टोकरियों का सेट',
      category: 'Bamboo & Cane Craft',
      description: 'Sturdy hand-coiled natural grass storage baskets lined neatly with removable washable cotton pouches.',
      descriptionHindi: 'रसोई, रोटी व घरेलू सामान सहेजने के लिए 4 हस्तनिर्मित रंगीन टोकरियों का सेट।',
      materials: ['Woven Seagrass & Hemp', 'Washable Cotton Liners', 'Braided Rope Handles'],
      careInstructions: 'Remove cotton cloth liner to wash; dust woven exterior dry.',
      craftRegion: 'Guwahati, Assam',
      price: 1290,
      stock: 19,
      customizable: false,
      dispatch: 2,
      img: '/assets/aistudio/image_621f010f.png',
      rating: 4.9,
      reviews: 34
    },
    {
      id: 'prod-bamboo-laundry-hamper',
      artisanUid: 'artisan-seed-bamboo',
      title: 'Tall Handwoven Cane Corner Storage & Laundry Basket',
      titleHindi: 'बांस व बेंत का बड़ा स्टोरेज बास्केट',
      category: 'Bamboo & Cane Craft',
      description: 'Sturdy reinforced cane frame basket ideal for living room throws, toys, or laundry.',
      descriptionHindi: 'कपड़ों और घरेलू सामान के लिए मजबूत हस्तनिर्मित बांस बास्केट।',
      materials: ['Seasoned Cane', 'Split Bamboo Strips'],
      careInstructions: 'Keep in ventilated room; dust periodically.',
      craftRegion: 'Guwahati, Assam',
      price: 1380,
      stock: 9,
      customizable: true,
      dispatch: 4,
      img: '/src/assets/images/craft_bamboo_basket_1795238740163.jpg',
      rating: 4.8,
      reviews: 10
    },
    {
      id: 'prod-bamboo-serving-trays-2',
      artisanUid: 'artisan-seed-bamboo',
      title: 'Split-Bamboo Nested Tea Serving Trays (Set of 2)',
      titleHindi: 'चाय परोसने की बांस की दो ट्रे सेट',
      category: 'Bamboo & Cane Craft',
      description: 'Light cane-wrapped edge serving trays made without synthetic laminates.',
      descriptionHindi: 'प्राकृतिक बांस से बनी मजबूत व हल्की चाय परोसने की ट्रे।',
      materials: ['Treated Bamboo Weave', 'Rattan Trim'],
      careInstructions: 'Wipe spills promptly with slightly damp cloth.',
      craftRegion: 'Silchar, Assam',
      price: 720,
      stock: 16,
      customizable: false,
      dispatch: 2,
      img: '/src/assets/images/craft_bamboo_basket_1795238740163.jpg',
      rating: 4.7,
      reviews: 15
    },
    {
      id: 'prod-bamboo-desk-organizer',
      artisanUid: 'artisan-seed-bamboo',
      title: 'Artisan Bamboo Pen Stand & Phone Dock',
      titleHindi: 'बांस पेन स्टैंड और मोबाइल होल्डर',
      category: 'Bamboo & Cane Craft',
      description: 'Compact hollow-culm bamboo stationery desk organizer finished with natural beeswax polish.',
      descriptionHindi: 'स्टडी व ऑफिस डेस्क के लिए प्राकृतिक मोम पॉलिश बांस ऑर्गनाइज़र।',
      materials: ['Aged Bamboo Culm', 'Beeswax Coat'],
      careInstructions: 'Buff dry with soft cloth.',
      craftRegion: 'Agartala, Tripura',
      price: 390,
      stock: 34,
      customizable: true,
      dispatch: 2,
      img: '/src/assets/images/craft_bamboo_basket_1795238740163.jpg',
      rating: 4.9,
      reviews: 25
    },
    {
      id: 'prod-bamboo-winnowing-wall-set',
      artisanUid: 'artisan-seed-bamboo',
      title: 'Painted Bamboo Kula Wall Accent Set (3 Pcs)',
      titleHindi: 'चित्रित बांस सूप/कुला दीवार सजावट सेट',
      category: 'Bamboo & Cane Craft',
      description: 'Traditional handwoven bamboo winnowing trays painted with folk geometric borders for wall display.',
      descriptionHindi: 'दीवार सजावट के लिए पारंपरिक लोक चित्रकला वाले बांस सूप।',
      materials: ['Handwoven Bamboo', 'Natural Acrylic Accent'],
      careInstructions: 'Indoor dry wall mount only.',
      craftRegion: 'Guwahati, Assam',
      price: 850,
      stock: 13,
      customizable: true,
      dispatch: 3,
      img: '/src/assets/images/craft_bamboo_basket_1795238740163.jpg',
      rating: 4.8,
      reviews: 11
    },
    {
      id: 'prod-brass-urli-bowl',
      artisanUid: 'artisan-seed-brass',
      title: 'Hand-Hammered Moradabad Brass Floating Flower Urli (12 Inch)',
      titleHindi: 'मुरादाबादी पीतल की हस्तनिर्मित उरली कटोरी',
      category: 'Brass & Copperwork',
      description: 'Wide hammered brass foyer bowl designed for floating marigold petals and tealights.',
      descriptionHindi: 'घर के प्रवेश द्वार पर फूल और दीये सजाने के लिए पीतल की उरली।',
      materials: ['Heavy Gauge Brass'],
      careInstructions: 'Wipe dry after emptying water to preserve antique sheen.',
      craftRegion: 'Moradabad, Uttar Pradesh',
      price: 1790,
      stock: 10,
      customizable: false,
      dispatch: 3,
      img: '/src/assets/images/craft_brass_diya_1795238740132.jpg',
      rating: 4.9,
      reviews: 20
    },
    {
      id: 'prod-copper-water-bottle',
      artisanUid: 'artisan-seed-brass',
      title: 'Pure Hammered Tamba Copper Drinking Bottle (1 Litre)',
      titleHindi: 'शुद्ध तांबे की हथौड़े से गढ़ी पानी की बोतल',
      category: 'Brass & Copperwork',
      description: 'Seamless hand-hammered copper hydration bottle with leak-proof threaded brass cap.',
      descriptionHindi: 'स्वास्थ्य के लिए उत्तम शुद्ध तांबे की 1 लीटर पानी की बोतल।',
      materials: ['99% Pure Copper', 'Brass Cap Silicone Seal'],
      careInstructions: 'Rinse weekly with lemon and salt; do not scrub outside lacquer.',
      craftRegion: 'Moradabad, Uttar Pradesh',
      price: 890,
      stock: 27,
      customizable: true,
      dispatch: 2,
      img: '/src/assets/images/craft_brass_diya_1795238740132.jpg',
      rating: 4.8,
      reviews: 33
    },
    {
      id: 'prod-brass-kalai-tadka-pan',
      artisanUid: 'artisan-seed-brass',
      title: 'Hand-Hammered Pure Brass Kalai Handi Pot with Domed Lid',
      titleHindi: 'हाथ से गढ़ी शुद्ध कलई पीतल हांडी (ढक्कन सहित)',
      category: 'Brass & Copperwork',
      description: 'Heavy artisanal beaten-brass serving & slow-simmer Sipri handi pot fitted with heirloom dome lid.',
      descriptionHindi: 'पारंपरिक दावत और दाल-सब्ज़ी पकाने व परोसने के लिए शुद्ध पीतल की हांडी।',
      materials: ['Heavy Gauge Brass', 'Pure Food-Safe Tin Kalai Lining'],
      careInstructions: 'Clean brass exterior softly; avoid steel scrubber inside kalai lining.',
      craftRegion: 'Moradabad, Uttar Pradesh',
      price: 1850,
      stock: 15,
      customizable: false,
      dispatch: 3,
      img: '/assets/aistudio/image_6fd73d89.png',
      rating: 4.9,
      reviews: 31
    },
    {
      id: 'prod-dhokra-tribal-bull',
      artisanUid: 'artisan-seed-brass',
      title: 'Lost-Wax Dhokra Brass Tribal Bull Tabletop Sculpture',
      titleHindi: 'ढोकरा कला पीतल की पारंपरिक नंदी मूर्ति',
      category: 'Brass & Copperwork',
      description: 'One-of-a-kind Bastar lost-wax bell-metal brass figurine shaped over beeswax coils.',
      descriptionHindi: 'मोम की डोरियों से ढली असली बस्तर ढोकरा पीतल की कलाकृति।',
      materials: ['Lost-Wax Bell Metal Brass'],
      careInstructions: 'Dust with dry soft brush; no harsh polish.',
      craftRegion: 'Kondagaon, Chhattisgarh',
      price: 1320,
      stock: 8,
      customizable: true,
      dispatch: 4,
      img: '/src/assets/images/craft_brass_diya_1795238740132.jpg',
      rating: 5.0,
      reviews: 14
    },
    {
      id: 'prod-brass-ghanti-bell',
      artisanUid: 'artisan-seed-brass',
      title: 'Resonant Carved Garuda Brass Puja Bell',
      titleHindi: 'मधुर ध्वनि वाली पीतल की गरुड़ पूजा घंटी',
      category: 'Brass & Copperwork',
      description: 'Rich bell-metal alloy cast puja ghanti tuned for clear sustained temple resonance.',
      descriptionHindi: 'दैनिक पूजा के लिए भारी और मधुर नाद वाली पीतल घंटी।',
      materials: ['Kansa & Brass Bell Alloy'],
      careInstructions: 'Polish monthly with brass cream.',
      craftRegion: 'Moradabad, Uttar Pradesh',
      price: 490,
      stock: 25,
      customizable: false,
      dispatch: 2,
      img: '/src/assets/images/craft_brass_diya_1795238740132.jpg',
      rating: 4.9,
      reviews: 23
    },
    {
      id: 'prod-madhubani-fish-pair',
      artisanUid: 'artisan-seed-folk',
      title: 'Hand-Painted Mithila Matsya Oval Serving Platter',
      titleHindi: 'मधुबनी शुभ मत्स्य हस्तचित्रित अंडाकार थाल',
      category: 'Folk Painting & Wall Art',
      description: 'Vibrant food-safe glazed folk platter painted by hand in intricate Madhubani fish motifs for wall art or table display.',
      descriptionHindi: 'पारंपरिक मधुबनी मत्स्य चित्रकला से सजी हस्तनिर्मित सजावटी व परोसने की प्लेट।',
      materials: ['Kiln-Glazed Stoneware', 'Natural Mineral Pigments'],
      careInstructions: 'Hand wash softly; also fitted with rear display hook.',
      craftRegion: 'Madhubani, Bihar',
      price: 1290,
      stock: 14,
      customizable: true,
      dispatch: 3,
      img: '/assets/aistudio/image_fdaa77ef.png',
      rating: 4.9,
      reviews: 27
    },
    {
      id: 'prod-warli-village-harvest',
      artisanUid: 'artisan-seed-folk',
      title: 'Warli Mud-Tone Village Harvest Cotton Scroll',
      titleHindi: 'वारली लोक कला — ग्राम फसल उत्सव पट',
      category: 'Folk Painting & Wall Art',
      description: 'Hand-painted rice-paste geometric Warli storytelling panel on earthy terracotta canvas.',
      descriptionHindi: 'गैरू रंग और चावल के पेस्ट से बना असली महाराष्ट्र वारली चित्र।',
      materials: ['Handspun Canvas', 'Natural Terracotta Wash', 'Rice Paste'],
      careInstructions: 'Keep dry and wipe frame gently.',
      craftRegion: 'Palghar, Maharashtra',
      price: 1150,
      stock: 11,
      customizable: true,
      dispatch: 4,
      img: '/src/assets/images/craft_madhubani_painting_1795238740282.jpg',
      rating: 4.8,
      reviews: 15
    },
    {
      id: 'prod-pattachitra-palm-leaf',
      artisanUid: 'artisan-seed-folk',
      title: 'Odisha Talapatra Palm-Leaf Etched Folk Bookmark & Panel',
      titleHindi: 'ओडिशा ताड़पत्र पर उकेरी गई पट्टचित्र कला',
      category: 'Folk Painting & Wall Art',
      description: 'Iron-stylus engraved seasoned palm leaves filled with lampblack ink in Raghurajpur tradition.',
      descriptionHindi: 'सूखे ताड़ के पत्तों पर पारंपरिक सुई से उकेरी लोक कलाकृति।',
      materials: ['Seasoned Talapatra Leaf', 'Lampblack Natural Ink'],
      careInstructions: 'Avoid folding; store flat or framed.',
      craftRegion: 'Raghurajpur, Odisha',
      price: 780,
      stock: 14,
      customizable: true,
      dispatch: 3,
      img: '/src/assets/images/craft_madhubani_painting_1795238740282.jpg',
      rating: 4.9,
      reviews: 9
    },
    {
      id: 'prod-gond-peacock-canvas',
      artisanUid: 'artisan-seed-folk',
      title: 'Gond Dot & Line Peacock Wildlife Folk Artwork',
      titleHindi: 'गोंड जनजातीय कला — मोर व प्रकृति चित्र',
      category: 'Folk Painting & Wall Art',
      description: 'Vibrant rhythmic dot-pattern Gond folk painting crafted on thick handmade cotton rag board.',
      descriptionHindi: 'बारीक बिंदुओं और रेखाओं से सजी गोंड लोक चित्रकला।',
      materials: ['Cotton Rag Board', 'Natural Pigments'],
      careInstructions: 'Display behind acrylic/glass frame.',
      craftRegion: 'Dindori, Madhya Pradesh',
      price: 1490,
      stock: 6,
      customizable: true,
      dispatch: 5,
      img: '/src/assets/images/craft_madhubani_painting_1795238740282.jpg',
      rating: 5.0,
      reviews: 10
    },
    {
      id: 'prod-kalighat-folk-prints',
      artisanUid: 'artisan-seed-folk',
      title: 'Hand-Painted Mithila Bookmarks & Postcard Set (5 Pcs)',
      titleHindi: 'मधुबनी हस्तचित्रित बुकमार्क व कार्ड सेट',
      category: 'Folk Painting & Wall Art',
      description: 'Giftable five-piece original hand-inked folk art bookmark collection with cotton tassels.',
      descriptionHindi: 'उपहार देने के लिए 5 असली हाथ से बने लोक कला बुकमार्क।',
      materials: ['300GSM Cotton Paper', 'Archival Ink'],
      careInstructions: 'Keep dry inside books.',
      craftRegion: 'Madhubani, Bihar',
      price: 450,
      stock: 30,
      customizable: false,
      dispatch: 2,
      img: '/src/assets/images/craft_madhubani_painting_1795238740282.jpg',
      rating: 4.9,
      reviews: 22
    },
    {
      id: 'prod-wood-sheesham-masala-box',
      artisanUid: 'artisan-seed-wood',
      title: 'Carved Sheesham Wood Spice Box (9-Cup Masala Dani)',
      titleHindi: 'शीशम की लकड़ी का नक्काशीदार मसाला डिब्बा',
      category: 'Wood Carving & Furniture',
      description: 'Hand-joined seasoned Indian rosewood spice chest with brass latch and nine removable compartments.',
      descriptionHindi: '9 कटोरी और पीतल की कुंडी वाला शुद्ध शीशम मसाला बॉक्स।',
      materials: ['Seasoned Sheesham Wood', 'Brass Latch', 'Food-Safe Beeswax'],
      careInstructions: 'Never soak in water; wipe cups clean.',
      craftRegion: 'Saharanpur, Uttar Pradesh',
      price: 1290,
      stock: 16,
      customizable: true,
      dispatch: 3,
      img: '/src/assets/images/craft_bamboo_basket_1795238740163.jpg',
      rating: 4.9,
      reviews: 28
    },
    {
      id: 'prod-wood-chapatibox-tongs',
      artisanUid: 'artisan-seed-wood',
      title: 'Hand-Turned Mango Wood Casserole & Roti Chimta Set',
      titleHindi: 'आम की लकड़ी का हॉटकेस व चिमटा सेट',
      category: 'Wood Carving & Furniture',
      description: 'Lathe-turned sustainable mango wood chapati bowl paired with carved wooden tongs.',
      descriptionHindi: 'टिकाऊ आम की लकड़ी से बना रोटी बाउल और चिमटा।',
      materials: ['Sustainable Mango Wood', 'Cold-Pressed Flaxseed Oil Finish'],
      careInstructions: 'Rub drop of coconut oil monthly.',
      craftRegion: 'Jodhpur, Rajasthan',
      price: 960,
      stock: 14,
      customizable: false,
      dispatch: 3,
      img: '/src/assets/images/craft_bamboo_basket_1795238740163.jpg',
      rating: 4.8,
      reviews: 16
    },
    {
      id: 'prod-wood-folding-chauki',
      artisanUid: 'artisan-seed-wood',
      title: 'Hand-Carved Teak & Brass-Inlay Puja Chowki (12x12 Inch)',
      titleHindi: 'नक्काशी व पीतल जड़ाऊ लकड़ी की पूजा चौकी',
      category: 'Wood Carving & Furniture',
      description: 'Low carved wooden seat with intricate brass wire tarakashi inlay for mandir or entryway.',
      descriptionHindi: 'मंदिर व सजावट के लिए पीतल तारकशी जड़ाऊ शीशम चौकी।',
      materials: ['Seasoned Hardwood', 'Brass Wire Inlay'],
      careInstructions: 'Wipe with dry cotton cloth.',
      craftRegion: 'Saharanpur, Uttar Pradesh',
      price: 1450,
      stock: 12,
      customizable: true,
      dispatch: 4,
      img: '/src/assets/images/craft_brass_diya_1795238740132.jpg',
      rating: 4.9,
      reviews: 19
    },
    {
      id: 'prod-wood-channapatna-toys',
      artisanUid: 'artisan-seed-wood',
      title: 'Channapatna Vegetable-Dyed Wooden Stacking Toy',
      titleHindi: 'चन्नापटना प्राकृतिक रंगों वाला लकड़ी खिलौना',
      category: 'Wood Carving & Furniture',
      description: 'Safe non-toxic ivory-wood lacquered ring stacker crafted with turmeric and indigo lac.',
      descriptionHindi: 'बच्चों के लिए सुरक्षित हल्दी व प्राकृतिक रंगों से बना लकड़ी का खिलौना।',
      materials: ['Aale Mara Wood', 'Vegetable Lac Dye'],
      careInstructions: 'Wipe with lightly damp cloth; never submerge.',
      craftRegion: 'Channapatna, Karnataka',
      price: 540,
      stock: 25,
      customizable: false,
      dispatch: 2,
      img: '/src/assets/images/craft_terracotta_pottery_1795238739896.jpg',
      rating: 5.0,
      reviews: 34
    },
    {
      id: 'prod-wood-wall-keyholder',
      artisanUid: 'artisan-seed-wood',
      title: 'Carved Jharokha Arch Wall Key & Mail Holder',
      titleHindi: 'झरोखा शैली लकड़ी की चाबी व पत्र होल्डर',
      category: 'Wood Carving & Furniture',
      description: 'Compact hallway key organizer with five forged brass hooks and jali carved arch.',
      descriptionHindi: '5 पीतल हुक वाला राजस्थानी झरोखा नक्काशी चाबी स्टैंड।',
      materials: ['Sheesham Wood', 'Forged Brass Hooks'],
      careInstructions: 'Mount on two screws; dust lightly.',
      craftRegion: 'Saharanpur, Uttar Pradesh',
      price: 680,
      stock: 20,
      customizable: true,
      dispatch: 3,
      img: '/src/assets/images/craft_brass_diya_1795238740132.jpg',
      rating: 4.8,
      reviews: 17
    },
    {
      id: 'prod-jewel-jaipur-lac-bangles',
      artisanUid: 'artisan-seed-jewel',
      title: 'Jaipur Handcrafted Kundan & Glass-Set Lac Bangle Set (4 Pcs)',
      titleHindi: 'जयपुर हस्तनिर्मित लाख कंगन सेट (4 पीस)',
      category: 'Handmade Jewellery',
      description: 'Traditional fire-shaped natural resin lac bangles studded by hand with glass mirrorwork.',
      descriptionHindi: 'हाथ से जड़े शीशे और प्राकृतिक लाख के 4 सुंदर कंगन।',
      materials: ['Natural Tree Lac', 'Cut Glass Stones'],
      careInstructions: 'Keep away from direct perfume sprays and boiling water.',
      craftRegion: 'Jaipur, Rajasthan',
      price: 620,
      stock: 24,
      customizable: true,
      dispatch: 2,
      img: '/src/assets/images/craft_brass_diya_1795238740132.jpg',
      rating: 4.9,
      reviews: 26
    },
    {
      id: 'prod-jewel-terracotta-necklace',
      artisanUid: 'artisan-seed-jewel',
      title: 'Hand-Painted Terracotta Bead Statement Choker & Earrings',
      titleHindi: 'हाथ से पेंट टेराकोटा मनके हार व झुमके',
      category: 'Handmade Jewellery',
      description: 'Ultra-lightweight kiln-baked clay jewellery hand-painted in indigo and antique gold.',
      descriptionHindi: 'हल्के व त्वचा अनुकूल मिट्टी के मनकों का हस्तनिर्मित हार।',
      materials: ['Baked River Clay', 'Cotton Dori Cord'],
      careInstructions: 'Store in dry pouch; avoid soaking.',
      craftRegion: 'Bishnupur, West Bengal',
      price: 490,
      stock: 19,
      customizable: true,
      dispatch: 2,
      img: '/src/assets/images/craft_terracotta_pottery_1795238739896.jpg',
      rating: 4.8,
      reviews: 15
    },
    {
      id: 'prod-jewel-dokra-jhumkas',
      artisanUid: 'artisan-seed-jewel',
      title: 'Tribal Dhokra Brass Spiral Drop Earrings',
      titleHindi: 'आदिवासी ढोकरा पीतल झुमका बालियां',
      category: 'Handmade Jewellery',
      description: 'Hand-cast lightweight bell-metal spirals paired with hypoallergenic silver-hook clasps.',
      descriptionHindi: 'हल्के व पारंपरिक ढोकरा पीतल से बने स्टाइलिश झुमके।',
      materials: ['Cast Brass', 'Sterling Plated Hooks'],
      careInstructions: 'Wipe with dry cloth after wear.',
      craftRegion: 'Jaipur, Rajasthan',
      price: 380,
      stock: 29,
      customizable: false,
      dispatch: 2,
      img: '/src/assets/images/craft_brass_diya_1795238740132.jpg',
      rating: 4.9,
      reviews: 19
    },
    {
      id: 'prod-jewel-bluepottery-pendant',
      artisanUid: 'artisan-seed-jewel',
      title: 'Glazed Ceramic Turquoise Leaf Pendant on Handloom Cord',
      titleHindi: 'जयपुरी नीली पॉटरी पेंडेंट नेकलेस',
      category: 'Handmade Jewellery',
      description: 'Fired quartz medallion set in oxidized brass bezel on adjustable woven thread.',
      descriptionHindi: 'हाथ से बुनी डोरी पर नीली पॉटरी का अनोखा लॉकेट।',
      materials: ['Quartz Blue Pottery', 'Oxidized Brass'],
      careInstructions: 'Avoid dropping on hard tile.',
      craftRegion: 'Jaipur, Rajasthan',
      price: 550,
      stock: 15,
      customizable: true,
      dispatch: 3,
      img: '/src/assets/images/craft_terracotta_pottery_1795238739896.jpg',
      rating: 4.8,
      reviews: 11
    },
    {
      id: 'prod-jewel-cotton-thread-bangles',
      artisanUid: 'artisan-seed-jewel',
      title: 'Hand-Wrapped Silk Thread Festive Ghungroo Kadas (Pair)',
      titleHindi: 'रेशम धागे व घुंघरू जड़े उत्सव कड़े',
      category: 'Handmade Jewellery',
      description: 'Artisan-wound raw silk thread bangles trimmed with tiny brass ghungroo bells.',
      descriptionHindi: 'चमकीले रेशम धागे और छोटे घुंघरू लगे हस्तनिर्मित कड़े।',
      materials: ['Art Silk Thread', 'Brass Ghungroos'],
      careInstructions: 'Keep in closed box.',
      craftRegion: 'Jaipur, Rajasthan',
      price: 440,
      stock: 22,
      customizable: true,
      dispatch: 2,
      img: '/src/assets/images/craft_handloom_shawl_1795238740330.jpg',
      rating: 4.7,
      reviews: 13
    },
    {
      id: 'prod-decor-clay-lantern',
      artisanUid: 'artisan-seed-kumhar',
      title: 'Pierced Terracotta Starlight Candle & Tealight Lantern',
      titleHindi: 'जालीदार मिट्टी का लालटेन लैंप',
      category: 'Home Decor & Lamps',
      description: 'Hand-carved perforated clay lantern projecting warm dotted patterns at dusk.',
      descriptionHindi: 'शाम के समय सुनहरी रोशनी बिखेरने वाला जालीदार मिट्टी लालटेन।',
      materials: ['Kiln-Baked Clay', 'Iron Hanging Handle'],
      careInstructions: 'Place on stable flat surface or sturdy hook.',
      craftRegion: 'Jaipur, Rajasthan',
      price: 520,
      stock: 20,
      customizable: false,
      dispatch: 2,
      img: '/src/assets/images/craft_terracotta_pottery_1795238739896.jpg',
      rating: 4.9,
      reviews: 21
    },
    {
      id: 'prod-decor-brass-akhand-jyoti',
      artisanUid: 'artisan-seed-brass',
      title: 'Borosilicate-Glass Brass Akhand Jyoti Oil Lamp',
      titleHindi: 'कांच कवर वाला पीतल अखंड ज्योति दीया',
      category: 'Home Decor & Lamps',
      description: 'Wind-shielded thick glass chimney mounted over heavy brass oil reservoir.',
      descriptionHindi: 'हवा से बचाने वाले कांच और पीतल का टिकाऊ अखंड दीपक।',
      materials: ['Solid Brass', 'Heat-Resistant Glass'],
      careInstructions: 'Trim wick cleanly and refill ghee/sesame oil.',
      craftRegion: 'Moradabad, Uttar Pradesh',
      price: 790,
      stock: 18,
      customizable: false,
      dispatch: 2,
      img: '/src/assets/images/craft_brass_diya_1795238740132.jpg',
      rating: 4.9,
      reviews: 30
    },
    {
      id: 'prod-decor-handloom-toran',
      artisanUid: 'artisan-seed-weaver',
      title: 'Kutchi Mirrorwork & Pom-Pom Doorway Toran (40 Inch)',
      titleHindi: 'कच्छी शीशा व सूती कढ़ाई बंदनवार तोरण',
      category: 'Home Decor & Lamps',
      description: 'Hand-embroidered cotton entrance toran finished with bell tassels and fabric-framed mirrors.',
      descriptionHindi: 'मुख्य द्वार की शोभा बढ़ाने वाला कच्छी कढ़ाई तोरण।',
      materials: ['Cotton Backing', 'Craft Mirrors', 'Woollen Pom-Poms'],
      careInstructions: 'Spot clean dry.',
      craftRegion: 'Bhuj, Gujarat',
      price: 690,
      stock: 14,
      customizable: true,
      dispatch: 3,
      img: '/src/assets/images/craft_handloom_shawl_1795238740330.jpg',
      rating: 4.8,
      reviews: 16
    },
    {
      id: 'prod-decor-macrame-planter',
      artisanUid: 'artisan-seed-weaver',
      title: 'Hand-Knotted Unbleached Cotton Macrame Wall Planter Hanger',
      titleHindi: 'हाथ से बुना मैक्रैमे पौधा हैंगर',
      category: 'Home Decor & Lamps',
      description: 'Sturdy braided 4mm Indian cotton cord plant hanger fitted with wooden ring.',
      descriptionHindi: 'बालकनी में गमले लटकाने के लिए मजबूत सूती मैक्रैमे झूला।',
      materials: ['Braided Cotton Cord', 'Seasoned Beech Ring'],
      careInstructions: 'Fits 6 to 9 inch clay pots cleanly.',
      craftRegion: 'Varanasi, Uttar Pradesh',
      price: 460,
      stock: 23,
      customizable: true,
      dispatch: 2,
      img: '/src/assets/images/craft_handloom_shawl_1795238740330.jpg',
      rating: 4.8,
      reviews: 14
    },
    {
      id: 'prod-wellness-neem-tulsi-soaps',
      artisanUid: 'artisan-seed-jewel',
      title: 'Cold-Pressed Neem, Tulsi & Multani Handmade Bath Bars (3 Pcs)',
      titleHindi: 'नीम, तुलसी व मुल्तानी मिट्टी प्राकृतिक साबुन (3 पीस)',
      category: 'Natural Soaps & Wellness',
      description: 'Small-batch herbal bathing bars cured 4 weeks using coconut, sesame oil, and dried tulsi leaf.',
      descriptionHindi: 'बिना रसायन, नीम व तुलसी अर्क से बने हाथ के साबुन।',
      materials: ['Cold-Pressed Coconut Oil', 'Neem Leaf Powder', 'Multani Mitti'],
      careInstructions: 'Use drained wooden soap dish between washes.',
      craftRegion: 'Jaipur, Rajasthan',
      price: 420,
      stock: 36,
      customizable: false,
      dispatch: 2,
      img: '/src/assets/images/craft_terracotta_pottery_1795238739896.jpg',
      rating: 4.9,
      reviews: 27
    },
    {
      id: 'prod-wellness-cowdung-loban',
      artisanUid: 'artisan-seed-jewel',
      title: 'Hand-Rolled Loban, Guggal & Temple Flower Dhoop Cups (24 Pcs)',
      titleHindi: 'देसी गोबर व लोबान-गुग्गल हवन कप (24 पीस)',
      category: 'Natural Soaps & Wellness',
      description: 'Charcoal-free aromatic Sambrani dhoop cups crafted from recycled temple marigold petals and natural resin.',
      descriptionHindi: 'मंदिर के सूखे फूलों व लोबान से बने शुद्ध धुआँ हवन कप।',
      materials: ['Recycled Temple Marigold', 'Natural Guggal Resin', 'Cowdung Base'],
      careInstructions: 'Light rim on included clay plate safely away from curtains.',
      craftRegion: 'Pushkar, Rajasthan',
      price: 310,
      stock: 45,
      customizable: false,
      dispatch: 2,
      img: '/src/assets/images/craft_brass_diya_1795238740132.jpg',
      rating: 4.9,
      reviews: 39
    },
    {
      id: 'prod-wellness-sandal-ubtan',
      artisanUid: 'artisan-seed-jewel',
      title: 'Artisan Rose, Sandalwood & Besan Festive Ubtan Jar (150g)',
      titleHindi: 'गुलाब, चंदन व बेसन हस्तनिर्मित उबटन',
      category: 'Natural Soaps & Wellness',
      description: 'Stone-ground traditional skin cleanser blended with sun-dried Kannauj rose petals and kasturi haldi.',
      descriptionHindi: 'चक्की में पिसा शुद्ध गुलाब व हल्दी पारंपरिक उबटन।',
      materials: ['Kannauj Rose Petals', 'Chandan', 'Kasturi Turmeric'],
      careInstructions: 'Keep jar lid tight and scoop with dry spoon.',
      craftRegion: 'Kannauj, Uttar Pradesh',
      price: 380,
      stock: 22,
      customizable: false,
      dispatch: 2,
      img: '/src/assets/images/craft_terracotta_pottery_1795238739896.jpg',
      rating: 4.8,
      reviews: 18
    },
    {
      id: 'prod-wellness-khus-vetiver-scrubber',
      artisanUid: 'artisan-seed-jewel',
      title: 'Woven Vetiver (Khus Root) Natural Bath Loofah & Coaster Set',
      titleHindi: 'प्राकृतिक खस जड़ स्नान स्क्रबर व कोस्टर सेट',
      category: 'Natural Soaps & Wellness',
      description: 'Aromatic cooling wild-harvested khus root scrubber braided gently for plastic-free bathing.',
      descriptionHindi: 'प्लास्टिक-मुक्त ताज़गी देने वाला प्राकृतिक खस जड़ स्क्रबर।',
      materials: ['Natural Vetiver Root', 'Cotton Binding'],
      careInstructions: 'Hang to dry after each bath.',
      craftRegion: 'Bharatpur, Rajasthan',
      price: 290,
      stock: 31,
      customizable: false,
      dispatch: 2,
      img: '/src/assets/images/craft_bamboo_basket_1795238740163.jpg',
      rating: 4.8,
      reviews: 14
    },
    {
      id: 'prod-leather-kolhapuri-chappal',
      artisanUid: 'artisan-seed-leather',
      title: 'Classic Hand-Braided Kolhapuri Vegetable-Tanned Chappal',
      titleHindi: 'असली कोल्हापुरी हस्तनिर्मित चमड़े की चप्पल',
      category: 'Leather & Footwear',
      description: '100% hand-stitched with leather cords (no nails or synthetic adhesives) for breathable all-day comfort.',
      descriptionHindi: 'बिना कील या गोंद के हाथ से सिली असली कोल्हापुरी चप्पल।',
      materials: ['Vegetable-Tanned Buffalo & Bag Leather', 'Raw Leather Thread'],
      careInstructions: 'Apply thin coat of sesame oil periodically; avoid standing water.',
      craftRegion: 'Kolhapur, Maharashtra',
      price: 1180,
      stock: 14,
      customizable: true,
      dispatch: 4,
      img: '/src/assets/images/craft_handloom_shawl_1795238740330.jpg',
      rating: 4.9,
      reviews: 27
    },
    {
      id: 'prod-leather-jaipuri-mojari',
      artisanUid: 'artisan-seed-leather',
      title: 'Hand-Embroidered Ethnic Jutti & Festive Mojari Pair',
      titleHindi: 'रेशम कढ़ाई वाली हस्तनिर्मित जयपुरी जूती',
      category: 'Leather & Footwear',
      description: 'Cushioned double-sole artisanal jutti embroidered with golden zari and cotton resham motifs.',
      descriptionHindi: 'आरामदायक कुशन तलवे व सुंदर कढ़ाई वाली मोजड़ी जूती।',
      materials: ['Tanned Hide Sole', 'Hand-Embroidered Upper'],
      careInstructions: 'Brush dust dry; store wrapped in muslin cloth.',
      craftRegion: 'Jodhpur, Rajasthan',
      price: 1090,
      stock: 16,
      customizable: true,
      dispatch: 4,
      img: '/src/assets/images/craft_handloom_shawl_1795238740330.jpg',
      rating: 4.8,
      reviews: 20
    },
    {
      id: 'prod-leather-shantiniketan-bag',
      artisanUid: 'artisan-seed-leather',
      title: 'Hand-Tooled Shantiniketan Embossed Crossbody Satchel',
      titleHindi: 'शांतिनिकेतन उभरी चित्रकारी चमड़ा बैग',
      category: 'Leather & Footwear',
      description: 'Batik-dyed hand-embossed leather sling bag featuring lotus motifs and brass buckles.',
      descriptionHindi: 'कमल आकृति उभरी कलाकारी वाला सुंदर चमड़े का स्लिंग बैग।',
      materials: ['Embossed Veg Leather', 'Solid Brass Buckle'],
      careInstructions: 'Keep out of heavy rain; buff softly with wax cream.',
      craftRegion: 'Kolhapur, Maharashtra',
      price: 1590,
      stock: 9,
      customizable: true,
      dispatch: 4,
      img: '/src/assets/images/craft_madhubani_painting_1795238740282.jpg',
      rating: 4.9,
      reviews: 15
    },
    {
      id: 'prod-leather-journal-cover',
      artisanUid: 'artisan-seed-leather',
      title: 'Handmade Cotton Paper Deckle Diary with Leather Tie Cover',
      titleHindi: 'हस्तनिर्मित कागज़ व चमड़े के कवर वाली डायरी',
      category: 'Leather & Footwear',
      description: 'Refillable soft leather-wrapped travel sketchbook filled with 160 recycled cotton-rag pages.',
      descriptionHindi: 'स्केच और लेखन के लिए हाथ से बने कागज़ वाली विंटेज डायरी।',
      materials: ['Vegetable Leather', 'Sanganer Handmade Cotton Paper'],
      careInstructions: 'Fountain-pen and light watercolor friendly.',
      craftRegion: 'Sanganer, Rajasthan',
      price: 650,
      stock: 21,
      customizable: true,
      dispatch: 2,
      img: '/src/assets/images/craft_madhubani_painting_1795238740282.jpg',
      rating: 4.9,
      reviews: 23
    },
    {
      id: 'prod-upcycled-chindi-rug',
      artisanUid: 'artisan-seed-leather',
      title: 'Handwoven Upcycled Sari Cotton Chindi Floor Rug (3x5 Ft)',
      titleHindi: 'पुरानी साड़ियों व सूती कतरन से बनी हाथ की दरी',
      category: 'Recycled & Upcycled Crafts',
      description: 'Zero-waste pitloom rag dhurrie braided from surplus tailor cotton trims into a vibrant hallway mat.',
      descriptionHindi: 'दर्ज़ी की बची सूती कतरन से हाथ से बुनी मजबूत व रंगीन दरी।',
      materials: ['Reclaimed Tailor Cotton Trims', 'Jute Warp Thread'],
      careInstructions: 'Shake dust weekly or gentle cold hand wash.',
      craftRegion: 'Panipat, Haryana',
      price: 920,
      stock: 15,
      customizable: true,
      dispatch: 3,
      img: '/src/assets/images/craft_handloom_shawl_1795238740330.jpg',
      rating: 4.8,
      reviews: 19
    },
    {
      id: 'prod-upcycled-denim-tote',
      artisanUid: 'artisan-seed-leather',
      title: 'Patchwork Reclaimed Denim & Indigo Tote Shopping Bag',
      titleHindi: 'पुनर्चक्रित डेनिम व इंडिगो पैचवर्क टोट बैग',
      category: 'Recycled & Upcycled Crafts',
      description: 'Reinforced heavy cotton & salvaged denim market tote holding up to 12 kg groceries comfortably.',
      descriptionHindi: 'दैनिक बाजार व लैपटॉप के लिए मजबूत पैचवर्क डेनिम थैला।',
      materials: ['Salvaged Denim', 'Block-Printed Cotton Pocket'],
      careInstructions: 'Cold wash separately.',
      craftRegion: 'Jaipur, Rajasthan',
      price: 580,
      stock: 24,
      customizable: true,
      dispatch: 2,
      img: '/src/assets/images/craft_handloom_shawl_1795238740330.jpg',
      rating: 4.9,
      reviews: 25
    },
    {
      id: 'prod-upcycled-coconut-bowls-2',
      artisanUid: 'artisan-seed-bamboo',
      title: 'Polished Reclaimed Coconut Shell Serving Bowls & Spoons (Pair)',
      titleHindi: 'नारियल खोल से बने हस्तनिर्मित कटोरे व चम्मच',
      category: 'Recycled & Upcycled Crafts',
      description: 'Discarded Kerala coconut shells sanded silky smooth and buffed with virgin coconut oil.',
      descriptionHindi: 'बचे हुए नारियल खोल को तराश कर बने पर्यावरण अनुकूल कटोरे।',
      materials: ['Reclaimed Coconut Shells', 'Coconut Oil Finish'],
      careInstructions: 'Hand wash in lukewarm water; never use in microwave/dishwasher.',
      craftRegion: 'Thrissur, Kerala',
      price: 490,
      stock: 20,
      customizable: false,
      dispatch: 2,
      img: '/src/assets/images/craft_bamboo_basket_1795238740163.jpg',
      rating: 4.9,
      reviews: 21
    },
    {
      id: 'prod-upcycled-glass-lantern',
      artisanUid: 'artisan-seed-brass',
      title: 'Upcycled Hand-Cut Glass Bottle Patio Fairy Lantern',
      titleHindi: 'पुनर्चक्रित कांच बोतल से बना पैटियो लालटेन',
      category: 'Recycled & Upcycled Crafts',
      description: 'Reclaimed amber bottle trimmed cleanly with fire-polished edges and hand-bent brass wire handle.',
      descriptionHindi: 'पुरानी कांच बोतल और पीतल तार से बना सुंदर गार्डन लैंप।',
      materials: ['Reclaimed Glass Bottle', 'Brass Hanging Wire'],
      careInstructions: 'Use LED string or tealight candle.',
      craftRegion: 'Firozabad, Uttar Pradesh',
      price: 540,
      stock: 17,
      customizable: true,
      dispatch: 3,
      img: '/src/assets/images/craft_brass_diya_1795238740132.jpg',
      rating: 4.8,
      reviews: 12
    },
    {
      id: 'prod-custom-nameplate-carved',
      artisanUid: 'artisan-seed-wood',
      title: 'Custom Hand-Carved Wooden & Brass Home Nameplate',
      titleHindi: 'कस्टम नक्काशीदार लकड़ी व पीतल नेमप्लेट',
      category: 'Custom Commissions',
      description: 'Personalized family home entrance nameplate crafted to your exact dimensions in sheesham & cast brass letters.',
      descriptionHindi: 'आपके घर के नाम के अनुसार हाथ से तराशी शीशम व पीतल नेमप्लेट।',
      materials: ['Seasoned Sheesham', 'Cast Brass Letters', 'Weatherproof Oil'],
      careInstructions: 'Wipe with dry cloth annually; reapply wood oil.',
      craftRegion: 'Saharanpur, Uttar Pradesh',
      price: 1650,
      stock: 10,
      customizable: true,
      dispatch: 6,
      img: '/src/assets/images/craft_brass_diya_1795238740132.jpg',
      rating: 5.0,
      reviews: 18
    },
    {
      id: 'prod-custom-portrait-madhubani',
      artisanUid: 'artisan-seed-folk',
      title: 'Personalized Family Wedding / Housewarming Madhubani Scroll',
      titleHindi: 'कस्टम शादी या गृहप्रवेश मधुबनी स्मृति चित्र',
      category: 'Custom Commissions',
      description: 'Commission Sunita Jha to paint custom names, wedding date motifs, and traditional blessings on handmade paper.',
      descriptionHindi: 'परिवार के नाम व विशेष तिथि के साथ कस्टम मधुबनी उपहार चित्र।',
      materials: ['Cotton Handmade Sheet', 'Natural Mineral Colors'],
      careInstructions: 'Delivered rolled in protective tube ready for framing.',
      craftRegion: 'Madhubani, Bihar',
      price: 2450,
      stock: 5,
      customizable: true,
      dispatch: 7,
      img: '/src/assets/images/craft_madhubani_painting_1795238740282.jpg',
      rating: 5.0,
      reviews: 14
    },
    {
      id: 'prod-custom-terracotta-diyas-pack',
      artisanUid: 'artisan-seed-kumhar',
      title: 'Festive Custom-Engraved Terracotta Gift Hamper (12 Diyas + Urlis)',
      titleHindi: 'त्योहारी कस्टम मिट्टी दीया व उरली गिफ्ट पैक',
      category: 'Custom Commissions',
      description: 'Bespoke bulk corporate or wedding return-gift clay diyas packed with eco-friendly husk cushioning.',
      descriptionHindi: 'शादी व त्योहार उपहार के लिए कस्टम नाम/डिज़ाइन मिट्टी दीये सेट।',
      materials: ['Natural River Clay', 'Terracotta Natural Slip'],
      careInstructions: 'Soak diyas 1 hour in water before pouring oil to prevent excess absorption.',
      craftRegion: 'Jaipur, Rajasthan',
      price: 890,
      stock: 25,
      customizable: true,
      dispatch: 5,
      img: '/src/assets/images/craft_terracotta_pottery_1795238739896.jpg',
      rating: 4.9,
      reviews: 21
    },
    {
      id: 'prod-custom-handloom-shawl-monogram',
      artisanUid: 'artisan-seed-weaver',
      title: 'Custom Woven Color-Border Pitloom Merino Gift Shawl',
      titleHindi: 'कस्टम रंग बॉर्डर हैंडलूम उपहार शॉल',
      category: 'Custom Commissions',
      description: 'Select custom border color combinations woven on pitloom for elders, weddings, or winter gifting.',
      descriptionHindi: 'पसंदीदा रंग के बॉर्डर के साथ हाथ से बुनी विशेष उपहार शॉल।',
      materials: ['Merino Wool & Fine Cotton'],
      careInstructions: 'Gentle wool wash or dry clean.',
      craftRegion: 'Varanasi, Uttar Pradesh',
      price: 2100,
      stock: 8,
      customizable: true,
      dispatch: 7,
      img: '/src/assets/images/craft_handloom_shawl_1795238740330.jpg',
      rating: 4.9,
      reviews: 9
    },
    {
      id: 'prod-custom-bamboo-hamper-gift',
      artisanUid: 'artisan-seed-bamboo',
      title: 'Custom Sized Woven Bamboo Pantry & Wardrobe Organizers (Set of 3)',
      titleHindi: 'कस्टम साइज बांस रसोई व अलमारी ऑर्गनाइज़र सेट',
      category: 'Custom Commissions',
      description: 'Hand-woven to match your exact kitchen shelf or wardrobe cube measurements.',
      descriptionHindi: 'आपकी अलमारी व रसोई के माप अनुसार हाथ से बुनी 3 बांस टोकरियां।',
      materials: ['Treated Assam Bamboo', 'Cane Rim'],
      careInstructions: 'Wipe with dry cloth.',
      craftRegion: 'Guwahati, Assam',
      price: 1120,
      stock: 14,
      customizable: true,
      dispatch: 5,
      img: '/src/assets/images/craft_bamboo_basket_1795238740163.jpg',
      rating: 4.9,
      reviews: 12
    },
    {
      id: 'prod-wood-carved-whisk-mug',
      artisanUid: 'artisan-seed-wood',
      title: 'Hand-Carved Rosewood Mathani Whisk & Terracotta Mug Set',
      titleHindi: 'हाथ से तराशी शीशम मथनी व मिट्टी का मग सेट',
      category: 'Wood Carving & Furniture',
      description: 'Lathe-turned hardwood frothy spice/lassi whisk (mathani) paired with rustic kiln-fired clay mug.',
      descriptionHindi: 'लस्सी, मसाला दूध व कहवा फेंटने के लिए पारंपरिक लकड़ी की मथनी व टेराकोटा मग।',
      materials: ['Turned Indian Rosewood', 'Glazed Interior Clay Mug'],
      careInstructions: 'Rinse wooden whisk immediately after use; dry naturally.',
      craftRegion: 'Saharanpur, Uttar Pradesh',
      price: 680,
      stock: 22,
      customizable: true,
      dispatch: 2,
      img: '/assets/aistudio/image_0192e8fb.png',
      rating: 4.9,
      reviews: 24
    },
    {
      id: 'prod-stone-granite-mortar-pestle',
      artisanUid: 'artisan-seed-kumhar',
      title: 'Carved Black Granite Kharal (Heavy Stone Mortar & Pestle)',
      titleHindi: 'हाथ से तराशा काले ग्रेनाइट पत्थर का खरल-मूसल',
      category: 'Terracotta Pottery & Clay',
      description: 'Solid chiseled South Indian black granite Okhli/Kharal for grinding fresh chutneys, whole spices, and herbal pastes.',
      descriptionHindi: 'ताज़ा चटनी, अदरक-लहसुन व मसाले कूटने के लिए ठोस काले पत्थर का खरल सेट।',
      materials: ['Natural Hard Black Granite'],
      careInstructions: 'Season before first grind by crushing raw rice + pinch of salt.',
      craftRegion: 'Mahabalipuram, Tamil Nadu',
      price: 1150,
      stock: 15,
      customizable: false,
      dispatch: 3,
      img: '/assets/aistudio/image_190d715c.png',
      rating: 5.0,
      reviews: 36
    },
    {
      id: 'prod-glazed-clay-pitcher-churner',
      artisanUid: 'artisan-seed-kumhar',
      title: 'Hand-Glazed Terracotta Beverage Pitcher & Wooden Frother',
      titleHindi: 'ग्लेज़्ड मिट्टी की सुराही व लकड़ी मथनी सेट',
      category: 'Terracotta Pottery & Clay',
      description: 'Lead-free cream-glazed terracotta pouring pitcher paired with turned wooden churner for spiced buttermilk or hot cocoa.',
      descriptionHindi: 'छाछ, ठंडाई या काढ़ा बनाने व परोसने के लिए सुंदर चमकदार मिट्टी का जग सेट।',
      materials: ['Potters Red Clay', 'Food-Safe Ceramic Glaze', 'Mango Wood'],
      careInstructions: 'Wash softly with sponge and warm water.',
      craftRegion: 'Khurja, Uttar Pradesh',
      price: 890,
      stock: 18,
      customizable: true,
      dispatch: 3,
      img: '/assets/aistudio/image_e1d07ce1.png',
      rating: 4.9,
      reviews: 19
    }
  ];

  for (const spec of EXTRA_CRAFT_SPECS) {
    const art = demoArtisans.find((a) => a.uid === spec.artisanUid) || demoArtisans[0];
    demoProducts.push({
      id: spec.id,
      artisanUid: art.uid,
      artisanName: art.artisanName,
      workshopName: art.workshopName,
      title: spec.title,
      titleHindi: spec.titleHindi,
      category: spec.category,
      description: spec.description,
      descriptionHindi: spec.descriptionHindi,
      materials: spec.materials,
      careInstructions: spec.careInstructions,
      craftRegion: spec.craftRegion,
      price: spec.price,
      stock: spec.stock,
      customizable: spec.customizable,
      estimatedDispatchDays: spec.dispatch,
      images: [spec.img],
      rating: spec.rating,
      reviewCount: spec.reviews,
      status: 'active',
      isDemoSeed: true,
      createdAt: ts,
      updatedAt: ts
    });
  }

  const artisanProfiles: Record<string, ArtisanProfileRecord> = {};
  for (const a of demoArtisans) artisanProfiles[a.uid] = a;

  const products: Record<string, BazaarProductRecord> = {};
  for (const p of demoProducts) products[p.id] = p;

  const seededReviews = populateProductOrdersAndReviews(
    products,
    [
      {
        id: 'rev-seed-1',
        productId: 'prod-terracotta-planter-set',
        buyerUid: 'seed-buyer-1',
        buyerName: 'Kavita N.',
        orderId: 'ord-seed-1',
        rating: 5,
        comment: 'Earthy smell and sturdy rim packaging. Zero cracks on delivery!',
        verifiedPurchase: true,
        createdAt: ts
      },
      {
        id: 'rev-seed-2',
        productId: 'prod-brass-peacock-diya',
        buyerUid: 'seed-buyer-2',
        buyerName: 'Sandeep V.',
        orderId: 'ord-seed-2',
        rating: 5,
        comment: 'Heavy solid brass finish, looks genuine and traditional in our home mandir.',
        verifiedPurchase: true,
        createdAt: ts
      }
    ],
    ts
  );

  return {
    pricingConfig: {
      customerConvenienceFee: 50,
      workerMonthlyPass: 99,
      workerDailyPass: 10,
      workerOnboardingFee: 150,
      priorityBoost3Days: 50,
      workerCommissionPercent: 0,
      bazaarCommissionPercent: 0,
      bazaarCommissionEnabled: false,
      updatedAt: ts,
      updatedBy: 'system-default'
    },
    users: {},
    artisanProfiles,
    products,
    reviews: seededReviews,
    orders: {},
    customOrders: {},
    payments: {},
    paymentIdempotencyIndex: {},
    refunds: {},
    repairRequests: {
      'rep-seed-1': {
        id: 'rep-seed-1',
        requesterUid: 'seed-user-rep',
        requesterName: 'Asha Verma',
        itemTitle: 'Wooden Dining Chair Loose Mortise Joint',
        category: 'Furniture',
        issueDescription: 'Two legs wobbling on teakwood chair — looking for carpenter re-gluing & dowel reinforcement instead of discarding.',
        city: 'New Delhi',
        estimatedBudget: 350,
        preferUpcycle: false,
        status: 'open',
        createdAt: ts,
        updatedAt: ts
      },
      'rep-seed-2': {
        id: 'rep-seed-2',
        requesterUid: 'seed-user-rep2',
        requesterName: 'Manoj Tiwari',
        itemTitle: 'Mixer Grinder Motor Sparking & Coupler Replacement',
        category: 'Appliances',
        issueDescription: '750W kitchen mixer making grinding noise; needs carbon brush check & plastic coupler swap.',
        city: 'Mayur Vihar, Delhi',
        estimatedBudget: 280,
        preferUpcycle: false,
        status: 'open',
        createdAt: ts,
        updatedAt: ts
      },
      'rep-seed-3': {
        id: 'rep-seed-3',
        requesterUid: 'seed-user-rep3',
        requesterName: 'Suresh Vishwakarma (Karigar)',
        itemTitle: 'Heavy-Duty Hammer Drill Chuck Jam & Cord Strain Relief',
        category: 'Electronics',
        issueDescription: '13mm hammer drill keyless chuck jammed mid-site work and power cable sheath frayed near handle.',
        city: 'Lajpat Nagar, Delhi',
        estimatedBudget: 390,
        preferUpcycle: false,
        status: 'open',
        createdAt: ts,
        updatedAt: ts
      },
      'rep-seed-4': {
        id: 'rep-seed-4',
        requesterUid: 'seed-user-rep4',
        requesterName: 'Farida Begum',
        itemTitle: 'Overlock Sewing Machine Tension & Timing Calibration',
        category: 'Tailoring & Textiles',
        issueDescription: 'Workshop overlock machine skipping stitches on cotton denim hem; needs looper alignment.',
        city: 'Jaipur, Rajasthan',
        estimatedBudget: 450,
        preferUpcycle: false,
        status: 'open',
        createdAt: ts,
        updatedAt: ts
      },
      'rep-seed-5': {
        id: 'rep-seed-5',
        requesterUid: 'seed-user-rep5',
        requesterName: 'Kavita Nair',
        itemTitle: 'Brass Kitchen Sink Mixer Tap Cartridge Leak',
        category: 'Plumbing & Fixtures',
        issueDescription: 'Single-lever brass sink tap dripping continuously; ceramic cartridge & washer seal replacement needed.',
        city: 'Indirapuram, Ghaziabad',
        estimatedBudget: 320,
        preferUpcycle: false,
        status: 'open',
        createdAt: ts,
        updatedAt: ts
      },
      'rep-seed-6': {
        id: 'rep-seed-6',
        requesterUid: 'seed-user-rep6',
        requesterName: 'Harpreet Singh',
        itemTitle: 'Vintage Wooden Almirah Door Hinge & Lock Restoration',
        category: 'Furniture',
        issueDescription: 'Solid sheesham cupboard door sagging 1cm; need brass piano hinge refitting & lock oiling.',
        city: 'Chandigarh',
        estimatedBudget: 600,
        preferUpcycle: false,
        status: 'open',
        createdAt: ts,
        updatedAt: ts
      },
      'rep-seed-7': {
        id: 'rep-seed-7',
        requesterUid: 'seed-user-rep7',
        requesterName: 'Meena Kulkarni',
        itemTitle: 'Old Brass Pressure Stove & Kerosene Lamp Upcycle to LED',
        category: 'Other Craft',
        issueDescription: 'Heirloom tarnished brass stove tank intact — polish & upcycle cleanly into an indoor warm Edison table lamp.',
        city: 'Pune, Maharashtra',
        estimatedBudget: 750,
        preferUpcycle: true,
        status: 'open',
        createdAt: ts,
        updatedAt: ts
      },
      'rep-seed-8': {
        id: 'rep-seed-8',
        requesterUid: 'seed-user-rep8',
        requesterName: 'Deepak Joshi',
        itemTitle: 'Inverter UPS Fan Noisy Bearing & Terminal Descaling',
        category: 'Electronics',
        issueDescription: '900VA home inverter cooling fan rattling loudly and DC battery lug corroded.',
        city: 'Noida Sector 62',
        estimatedBudget: 350,
        preferUpcycle: false,
        status: 'open',
        createdAt: ts,
        updatedAt: ts
      },
      'rep-seed-9': {
        id: 'rep-seed-9',
        requesterUid: 'seed-user-rep9',
        requesterName: 'Sunita Devi',
        itemTitle: 'Steam Iron Thermostat Cut-Off & Teflon Soleplate Clean',
        category: 'Appliances',
        issueDescription: '1200W dry/steam iron overheating without auto shut-off; needs thermostat spring calibration.',
        city: 'Dwarka, New Delhi',
        estimatedBudget: 240,
        preferUpcycle: false,
        status: 'open',
        createdAt: ts,
        updatedAt: ts
      },
      'rep-seed-10': {
        id: 'rep-seed-10',
        requesterUid: 'seed-user-rep10',
        requesterName: 'Rohan Malhotra',
        itemTitle: 'Split Cane Rattan Balcony Chair Seat Re-Weaving',
        category: 'Furniture',
        issueDescription: 'Center cane webbing torn on 2 veranda armchairs; looking for traditional rattan weaving restore.',
        city: 'Gurugram, Haryana',
        estimatedBudget: 850,
        preferUpcycle: true,
        status: 'open',
        createdAt: ts,
        updatedAt: ts
      },
      'rep-seed-11': {
        id: 'rep-seed-11',
        requesterUid: 'seed-user-rep11',
        requesterName: 'Ananya Chatterjee',
        itemTitle: 'Banarasi Silk Saree Zari Border & Tear Darning (Rafoo)',
        category: 'Tailoring & Textiles',
        issueDescription: '2-inch snag near pallu edge on heirloom silk saree — seeking skilled invisible hand rafoo.',
        city: 'Kolkata, West Bengal',
        estimatedBudget: 500,
        preferUpcycle: false,
        status: 'open',
        createdAt: ts,
        updatedAt: ts
      },
      'rep-seed-12': {
        id: 'rep-seed-12',
        requesterUid: 'seed-user-rep12',
        requesterName: 'Imran Ansari (Mechanic)',
        itemTitle: 'Copper Welding Machine Earth Clamp & Cable Crimping',
        category: 'Electronics',
        issueDescription: 'Portable arc-welding earth clamp spring broken; need heavy brass clamp swap & 35sqmm lug crimp.',
        city: 'Okhla, New Delhi',
        estimatedBudget: 420,
        preferUpcycle: false,
        status: 'open',
        createdAt: ts,
        updatedAt: ts
      },
      'rep-seed-13': {
        id: 'rep-seed-13',
        requesterUid: 'seed-user-rep13',
        requesterName: 'Gita Sharma',
        itemTitle: 'Terracotta Water Filter Stand Weld & Rust Coating',
        category: 'Plumbing & Fixtures',
        issueDescription: 'Wrought-iron 20L matka stand leg weld snapped and brass tap washer needs tightening.',
        city: 'Varanasi, UP',
        estimatedBudget: 260,
        preferUpcycle: true,
        status: 'open',
        createdAt: ts,
        updatedAt: ts
      },
      'rep-seed-14': {
        id: 'rep-seed-14',
        requesterUid: 'seed-user-rep14',
        requesterName: 'Nilesh Patel',
        itemTitle: 'Old Cracked Copper Degchi Pot Tin Kalai & Upcycle Planter',
        category: 'Other Craft',
        issueDescription: 'Two small pinholes in old copper handi — either braze-patch & re-kalai for cooking or polish as planter.',
        city: 'Ahmedabad, Gujarat',
        estimatedBudget: 550,
        preferUpcycle: true,
        status: 'open',
        createdAt: ts,
        updatedAt: ts
      },
      'rep-seed-15': {
        id: 'rep-seed-15',
        requesterUid: 'seed-user-rep15',
        requesterName: 'Prakash Nair',
        itemTitle: 'Semi-Automatic Washing Machine Spin Motor & Drain Valve Service',
        category: 'Appliances',
        issueDescription: 'Spin dryer tub vibrating heavily and drain knob wire snapped — needs washing machine technician repair.',
        city: 'Kochi, Kerala',
        estimatedBudget: 480,
        preferUpcycle: false,
        status: 'open',
        createdAt: ts,
        updatedAt: ts
      },
      'rep-seed-16': {
        id: 'rep-seed-16',
        requesterUid: 'seed-user-rep16',
        requesterName: 'Shalini Deshpande',
        itemTitle: 'Solid Mango Wood Coffee Table Leg Refinishing & Polish',
        category: 'Furniture',
        issueDescription: 'Pet-scratched tabletop corners and loose apron screw on 4ft wooden center table; needs sanding & matte beeswax polish.',
        city: 'Pune, Maharashtra',
        estimatedBudget: 620,
        preferUpcycle: true,
        status: 'open',
        createdAt: ts,
        updatedAt: ts
      }
    },
    civicReports: {
      'civ-seed-1': {
        id: 'civ-seed-1',
        reporterUid: 'seed-citizen-1',
        reporterName: 'Ritu Sharma',
        title: 'Overflowing Ward Dustbin near Pocket 2 Market',
        category: 'Solid Waste Spill',
        severity: 'Medium',
        locality: 'Mayur Vihar Phase 1, Delhi',
        recommendedDepartment: 'MCD Ward Sanitation Inspector (Local Community Record)',
        trackingMode: 'simulated_local',
        userConfirmedResolved: false,
        status: 'submitted_local',
        submissionDisclaimer: 'Demo Civic Record — Logged in Saarthi community tracker; not an official municipal API ticket unless municipality integration is connected.',
        timeline: [
          { status: 'submitted_local', note: 'Logged with geotagged snapshot (Demo Civic Record)', at: ts, isSimulated: true }
        ],
        createdAt: ts,
        updatedAt: ts
      }
    },
    priceNegotiations: {},
    serviceBookings: {},
    customerWallets: {},
    artisanVideoAssessments: {},
    aiScanLogs: [],
    auditLogs: [],
    authEpoch: '2026-11-27-reset-1',
    emailAccounts: {},
    emailResetChallenges: {}
  };
}

function loadStore(): SaarthiPersistentStore {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw);
      const def = createDefaultStore();
      const mergedProducts: Record<string, BazaarProductRecord> = {
        ...def.products,
        ...(parsed.products || {})
      };
      // Refresh demo-seed product artwork & metadata while keeping user-created listings intact
      for (const [id, seedProd] of Object.entries(def.products)) {
        if (mergedProducts[id]?.isDemoSeed) {
          mergedProducts[id] = {
            ...mergedProducts[id],
            title: seedProd.title,
            titleHindi: seedProd.titleHindi,
            description: seedProd.description,
            descriptionHindi: seedProd.descriptionHindi,
            images: seedProd.images,
            orderCount: mergedProducts[id].orderCount && mergedProducts[id].orderCount! >= 100
              ? mergedProducts[id].orderCount
              : seedProd.orderCount,
            reviewCount: mergedProducts[id].reviewCount && mergedProducts[id].reviewCount! >= 1000
              ? mergedProducts[id].reviewCount
              : seedProd.reviewCount,
            rating: mergedProducts[id].rating && mergedProducts[id].rating! >= 4.5
              ? mergedProducts[id].rating
              : seedProd.rating
          };
        }
      }
      const existingRevs = Array.isArray(parsed.reviews) ? parsed.reviews : def.reviews;
      const populatedReviews = populateProductOrdersAndReviews(mergedProducts, existingRevs, nowIso());
      const hydrated: SaarthiPersistentStore = {
        ...def,
        ...parsed,
        authEpoch: typeof parsed.authEpoch === 'string' && parsed.authEpoch ? parsed.authEpoch : def.authEpoch,
        pricingConfig: { ...def.pricingConfig, ...(parsed.pricingConfig || {}) },
        emailAccounts: { ...(parsed.emailAccounts || {}) },
        emailResetChallenges: { ...(parsed.emailResetChallenges || {}) },
        artisanProfiles: { ...def.artisanProfiles, ...(parsed.artisanProfiles || {}) },
        products: mergedProducts,
        reviews: populatedReviews,
        repairRequests: { ...def.repairRequests, ...(parsed.repairRequests || {}) },
        civicReports: { ...def.civicReports, ...(parsed.civicReports || {}) },
        priceNegotiations: { ...(parsed.priceNegotiations || {}) },
        serviceBookings: { ...(parsed.serviceBookings || {}) },
        customerWallets: { ...(parsed.customerWallets || {}) },
        artisanVideoAssessments: { ...(parsed.artisanVideoAssessments || {}) },
        aiScanLogs: Array.isArray(parsed.aiScanLogs) ? parsed.aiScanLogs : []
      };
      persistStoreSync(hydrated);
      return hydrated;
    }
  } catch (err) {
    console.warn('[SaarthiStore] Initializing fresh store due to read error:', err);
  }
  const initial = createDefaultStore();
  persistStoreSync(initial);
  return initial;
}

function persistStoreSync(data: SaarthiPersistentStore): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpPath = `${STORE_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tmpPath, STORE_PATH);
  } catch (err) {
    console.warn('[SaarthiStore] Persist failed:', err);
  }
}

export const saarthiStore: SaarthiPersistentStore = loadStore();

export function flushStore(): void {
  persistStoreSync(saarthiStore);
}

export function appendAuditLog(actorUid: string, action: string, details: string, targetId?: string): void {
  saarthiStore.auditLogs.unshift({
    id: `AUD-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    actorUid,
    action,
    targetId,
    details,
    timestamp: nowIso()
  });
  if (saarthiStore.auditLogs.length > 500) {
    saarthiStore.auditLogs.length = 500;
  }
  flushStore();
}

export function recordAiScanLog(moduleName: string, isAiGenerated = true): void {
  saarthiStore.aiScanLogs.unshift({
    id: `SCN-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    module: moduleName,
    isAiGenerated,
    isDemoSeed: false,
    createdAt: nowIso()
  });
  if (saarthiStore.aiScanLogs.length > 2000) {
    saarthiStore.aiScanLogs.length = 2000;
  }
  flushStore();
}

export function resetAllUserAccountsInStore(actorUid = 'system'): { authEpoch: string; clearedUsers: number; clearedEmailAccounts: number } {
  const clearedUsers = Object.keys(saarthiStore.users || {}).length;
  const clearedEmailAccounts = Object.keys(saarthiStore.emailAccounts || {}).length;
  saarthiStore.users = {};
  saarthiStore.emailAccounts = {};
  saarthiStore.emailResetChallenges = {};
  saarthiStore.serviceBookings = {};
  saarthiStore.customerWallets = {};
  saarthiStore.orders = {};
  saarthiStore.customOrders = {};
  saarthiStore.payments = {};
  saarthiStore.paymentIdempotencyIndex = {};
  saarthiStore.refunds = {};
  saarthiStore.priceNegotiations = {};
  saarthiStore.authEpoch = `reset-${Date.now()}`;
  appendAuditLog(actorUid, 'RESET_ALL_USERS', `Cleared ${clearedUsers} user profiles and ${clearedEmailAccounts} email accounts.`);
  flushStore();
  return {
    authEpoch: saarthiStore.authEpoch,
    clearedUsers,
    clearedEmailAccounts
  };
}
