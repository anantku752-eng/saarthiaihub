export interface PricingConfigClient {
  customerConvenienceFeeInr: number;
  workerMonthlyPassInr: number;
  workerDailyPassInr: number;
  workerPriorityBoostInr: number;
  workerPriorityBoostDays: number;
  workerOnboardingFeeInr: number;
  workerCommissionPercent: number;
  artisanBazaarFeePercent: number;
  updatedAt?: string;
}

export interface PaymentModeStatus {
  mode: 'live_razorpay' | 'sandbox';
  razorpayConfigured: boolean;
  razorpayKeyId: string | null;
  pricing: PricingConfigClient;
  notice: string;
}

export const DEFAULT_PRICING_CONFIG: PricingConfigClient = {
  customerConvenienceFeeInr: 50,
  workerMonthlyPassInr: 99,
  workerDailyPassInr: 10,
  workerPriorityBoostInr: 50,
  workerPriorityBoostDays: 3,
  workerOnboardingFeeInr: 150,
  workerCommissionPercent: 0,
  artisanBazaarFeePercent: 0
};

let cachedPricing: PricingConfigClient = { ...DEFAULT_PRICING_CONFIG };
let cachedPaymentStatus: PaymentModeStatus | null = null;

function mapServerPricing(raw: any): PricingConfigClient {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_PRICING_CONFIG };
  return {
    customerConvenienceFeeInr: Number(raw.customerConvenienceFeeInr ?? raw.customerConvenienceFee ?? DEFAULT_PRICING_CONFIG.customerConvenienceFeeInr),
    workerMonthlyPassInr: Number(raw.workerMonthlyPassInr ?? raw.workerMonthlyPass ?? DEFAULT_PRICING_CONFIG.workerMonthlyPassInr),
    workerDailyPassInr: Number(raw.workerDailyPassInr ?? raw.workerDailyPass ?? DEFAULT_PRICING_CONFIG.workerDailyPassInr),
    workerPriorityBoostInr: Number(raw.workerPriorityBoostInr ?? raw.priorityBoost3Days ?? DEFAULT_PRICING_CONFIG.workerPriorityBoostInr),
    workerPriorityBoostDays: Number(raw.workerPriorityBoostDays ?? DEFAULT_PRICING_CONFIG.workerPriorityBoostDays),
    workerOnboardingFeeInr: Number(raw.workerOnboardingFeeInr ?? raw.workerOnboardingFee ?? DEFAULT_PRICING_CONFIG.workerOnboardingFeeInr),
    workerCommissionPercent: Number(raw.workerCommissionPercent ?? DEFAULT_PRICING_CONFIG.workerCommissionPercent),
    artisanBazaarFeePercent: Number(
      raw.artisanBazaarFeePercent ??
        (raw.bazaarCommissionEnabled ? raw.bazaarCommissionPercent : 0) ??
        DEFAULT_PRICING_CONFIG.artisanBazaarFeePercent
    ),
    updatedAt: raw.updatedAt
  };
}

export async function fetchPricingConfig(force = false): Promise<PricingConfigClient> {
  if (!force && cachedPaymentStatus?.pricing) {
    return cachedPaymentStatus.pricing;
  }
  try {
    const res = await fetch('/api/pricing');
    if (res.ok) {
      const json = await res.json();
      if (json?.pricing || json?.pricingConfig) {
        cachedPricing = mapServerPricing(json.pricing || json.pricingConfig);
        return cachedPricing;
      }
    }
  } catch {
    // fallback cleanly
  }
  return cachedPricing;
}

export async function fetchPaymentGatewayStatus(force = false): Promise<PaymentModeStatus> {
  if (!force && cachedPaymentStatus) return cachedPaymentStatus;
  try {
    const res = await fetch('/api/payments/status');
    if (res.ok) {
      const json = await res.json();
      if (json?.pricing || json?.pricingConfig) {
        cachedPricing = mapServerPricing(json.pricing || json.pricingConfig);
      }
      const isLive = json.mode === 'live' || json.mode === 'live_razorpay';
      cachedPaymentStatus = {
        mode: isLive ? 'live_razorpay' : 'sandbox',
        razorpayConfigured: Boolean(json.razorpayConfigured ?? (isLive && json.keyId)),
        razorpayKeyId: json.razorpayKeyId || json.keyId || null,
        pricing: cachedPricing,
        notice:
          json.notice ||
          json.sandboxNotice ||
          'Sandbox / Demo Mode active — Razorpay merchant keys are not configured. No real money is transferred.'
      };
      return cachedPaymentStatus;
    }
  } catch {
    // fallback
  }
  return {
    mode: 'sandbox',
    razorpayConfigured: false,
    razorpayKeyId: null,
    pricing: cachedPricing,
    notice: 'Sandbox / Demo Mode active — No live payment gateway configured. No real money is transferred.'
  };
}

export function getCachedPricing(): PricingConfigClient {
  return cachedPricing;
}

export function clearCachedPricing(): void {
  cachedPaymentStatus = null;
}
