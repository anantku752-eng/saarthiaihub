export interface Coupon {
  code: string;
  title: string;
  description: string;
  discountType: 'flat' | 'percentage';
  discountValue: number;
  minOrderValue: number;
  maxDiscount?: number;
  badge?: string;
  categoryAllowed?: string;
  expiryText: string;
}

export const AVAILABLE_COUPONS: Coupon[] = [
  // --- Milestone Scratch Rewards ---
  {
    code: 'FREESERVICE500',
    title: '🎉 FREE 1 SERVICE (Up to ₹500)',
    description: '100% Free Labor on your next verified artisan booking (AC, Plumbing, Electrical)',
    discountType: 'flat',
    discountValue: 500,
    minOrderValue: 0, // No min order barrier for won milestone scratch rewards!
    badge: '10-BOOKING GRAND PRIZE',
    expiryText: 'Valid for 30 Days'
  },
  {
    code: 'ZEROFEE3X',
    title: '⚡ 100% ZERO CONVENIENCE FEE',
    description: 'Zero customer convenience fee (₹50 waived per order) on your bookings',
    discountType: 'flat',
    discountValue: 50,
    minOrderValue: 0,
    badge: 'FEE WAIVER PASS',
    expiryText: 'Valid for 30 Days'
  },
  {
    code: 'PROVIP150',
    title: '🎁 ₹150 INSTANT VOUCHER',
    description: 'Flat ₹150 OFF on any verified artisan service booking across Pan-India',
    discountType: 'flat',
    discountValue: 150,
    minOrderValue: 0,
    badge: 'EXCLUSIVE LOYALTY CASH',
    expiryText: 'Valid for 30 Days'
  },
  {
    code: 'CASHBACK200',
    title: '💎 ₹200 WALLET CASHBACK',
    description: 'Flat ₹200 Cashback credited directly to your UPI / Promate Wallet upon job completion',
    discountType: 'flat',
    discountValue: 200,
    minOrderValue: 0,
    badge: 'SUPER MILESTONE',
    expiryText: 'Valid for 30 Days'
  },

  // --- Platform & Promo Coupons ---
  {
    code: 'FIRST50',
    title: 'Flat ₹100 Off First Service',
    description: 'Special welcome discount for new customers on any home repair or trade.',
    discountType: 'flat',
    discountValue: 100,
    minOrderValue: 250,
    badge: 'WELCOME OFFER',
    expiryText: 'Valid for next 30 days'
  },
  {
    code: 'FEEFREE50',
    title: '100% Platform Fee Waived',
    description: '100% Platform Convenience Fee Waived (Flat ₹50 OFF)',
    discountType: 'flat',
    discountValue: 50,
    minOrderValue: 100,
    badge: '0% FEE WAIVER',
    expiryText: 'Active Today'
  },
  {
    code: 'SWACHH25',
    title: 'Green Swachhata Rebate',
    description: 'Green Swachhata Rebate: Segregate wet & dry waste for ₹75 off',
    discountType: 'flat',
    discountValue: 75,
    minOrderValue: 300,
    badge: 'MCD ECO REWARD',
    expiryText: 'Valid Today'
  },
  {
    code: 'DESI20',
    title: '20% Off on Skilled Artisans',
    description: 'Get 20% instant discount up to ₹150 on essential repair bookings.',
    discountType: 'percentage',
    discountValue: 20,
    minOrderValue: 300,
    maxDiscount: 150,
    badge: 'POPULAR',
    expiryText: 'Valid this week'
  },
  {
    code: 'QUICKFIX',
    title: 'Emergency SOS Rapid Intervention Voucher',
    description: 'Emergency SOS Rapid Intervention Voucher: Flat ₹60 OFF',
    discountType: 'flat',
    discountValue: 60,
    minOrderValue: 200,
    badge: 'RAPID RESPONSE',
    expiryText: 'Active Now'
  },
  {
    code: 'MASTERRANGE',
    title: 'Mega ₹200 Off',
    description: 'Flat ₹200 discount on major repairs, renovations, painting or carpentry over ₹999.',
    discountType: 'flat',
    discountValue: 200,
    minOrderValue: 999,
    badge: 'BIG SAVINGS',
    expiryText: 'Valid till month end'
  },
  {
    code: 'MONSOON50',
    title: 'Flat ₹50 Instant Savings',
    description: 'Quick savings with no hassle on any booking over ₹200.',
    discountType: 'flat',
    discountValue: 50,
    minOrderValue: 200,
    badge: 'QUICK SAVE',
    expiryText: 'Valid today'
  },
  {
    code: 'SUPERTECH',
    title: '15% Off Appliance & AC Repair',
    description: 'Reliable cooling & AC gas refill servicing with verified technicians.',
    discountType: 'percentage',
    discountValue: 15,
    minOrderValue: 400,
    maxDiscount: 250,
    badge: 'VERIFIED PRO',
    expiryText: 'Limited quota'
  },
  {
    code: 'COIN50',
    title: 'SuperCoins Fee Waiver',
    description: 'Redeemed 250 Saarthi SuperCoins for ₹50 fee waiver',
    discountType: 'flat',
    discountValue: 50,
    minOrderValue: 100,
    badge: 'COINS REDEEMED',
    expiryText: 'Valid on current order'
  }
];

export interface CouponValidationResult {
  valid: boolean;
  coupon?: Coupon;
  discountAmount: number;
  message: string;
}

/**
 * Synchronous local coupon validation with fallback
 */
export function validateCoupon(code: string, currentTotal: number = 500): CouponValidationResult {
  const cleanCode = (code || '').trim().toUpperCase();
  if (!cleanCode) {
    return {
      valid: false,
      discountAmount: 0,
      message: 'Please enter a valid coupon or scratch card code.'
    };
  }

  // Find in master list
  let coupon = AVAILABLE_COUPONS.find(c => c.code === cleanCode);

  // If not explicitly defined, check if it's a dynamic Scratch / VIP milestone code
  if (!coupon) {
    if (
      cleanCode.startsWith('FREE') || 
      cleanCode.startsWith('PRO') || 
      cleanCode.startsWith('VIP') || 
      cleanCode.startsWith('ZERO') || 
      cleanCode.startsWith('CASH') ||
      cleanCode.startsWith('SAARTHI')
    ) {
      coupon = {
        code: cleanCode,
        title: `🎁 Special Scratch Reward (${cleanCode})`,
        description: 'Verified customer loyalty reward unlocked via scratch card.',
        discountType: 'flat',
        discountValue: 100,
        minOrderValue: 0,
        badge: 'SCRATCH REWARD',
        expiryText: 'Valid for 30 Days'
      };
    }
  }

  if (!coupon) {
    return {
      valid: false,
      discountAmount: 0,
      message: `Coupon "${cleanCode}" was not found. Try scratch card codes like FREESERVICE500, PROVIP150, or promo code FIRST50.`
    };
  }

  // Check minimum order value (scratch cards have 0 min order)
  if (coupon.minOrderValue > 0 && currentTotal > 0 && currentTotal < coupon.minOrderValue) {
    return {
      valid: false,
      coupon,
      discountAmount: 0,
      message: `Coupon "${coupon.code}" requires a minimum booking amount of ₹${coupon.minOrderValue}. (Current order: ₹${currentTotal})`
    };
  }

  let discount = 0;
  if (coupon.discountType === 'flat') {
    discount = coupon.discountValue;
  } else {
    discount = Math.round((currentTotal * coupon.discountValue) / 100);
    if (coupon.maxDiscount && discount > coupon.maxDiscount) {
      discount = coupon.maxDiscount;
    }
  }

  // Ensure discount does not exceed current total if total > 0
  if (currentTotal > 0) {
    discount = Math.min(discount, currentTotal);
  }

  return {
    valid: true,
    coupon,
    discountAmount: discount,
    message: `🎉 Coupon "${coupon.code}" applied successfully! Saved ₹${discount}. ${coupon.description}`
  };
}

/**
 * Backend asynchronous coupon validation
 * Calls /api/coupons/validate with resilient local fallback
 */
export async function validateCouponWithBackend(
  code: string, 
  orderAmount: number = 500
): Promise<CouponValidationResult> {
  const cleanCode = (code || '').trim().toUpperCase();
  if (!cleanCode) {
    return {
      valid: false,
      discountAmount: 0,
      message: 'Please enter a coupon code.'
    };
  }

  try {
    const res = await fetch('/api/coupons/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: cleanCode, orderAmount })
    });

    if (res.ok) {
      const data = await res.json();
      if (typeof data.valid === 'boolean') {
        return data;
      }
    }
  } catch (err) {
    console.warn('Backend coupon validation error, using local validator:', err);
  }

  // Fallback to local synchronous validation
  return validateCoupon(cleanCode, orderAmount);
}
