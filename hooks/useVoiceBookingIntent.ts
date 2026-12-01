import { useCallback } from 'react';
import { BookingRecord, Worker } from '../types';
import { AVAILABLE_COUPONS, validateCoupon } from '../services/couponService';

export interface VoiceBookingParams {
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
}

export interface AvailabilityResolution {
  available: boolean;
  worker: Worker | null;
  reason?: string;
  requestedTrade?: string;
}

export interface VoiceDiscountEvaluation {
  originalPrice: number;
  bargainedPrice?: number;
  bargainStatus: 'none' | 'accepted' | 'countered' | 'volunteer';
  bargainNote: string;
  effectiveRate: number;
  convenienceFee: number;
  couponCode?: string;
  couponValid: boolean;
  couponDiscount: number;
  couponMessage?: string;
  finalPrice: number;
}

const TRADE_KEYWORD_GROUPS: Array<{ trade: string; keywords: string[] }> = [
  { trade: 'Plumbing', keywords: ['plumb', 'pipe', 'tap', 'leak', 'faucet', 'nal', 'bathroom', 'sink', 'drain'] },
  { trade: 'Electrical', keywords: ['electr', 'wiring', 'mcb', 'switch', 'bijli', 'fan', 'light', 'short', 'circuit'] },
  { trade: 'AC Repair', keywords: ['ac', 'cool', 'air condition', 'hvac', 'fridge', 'cooling', 'compressor'] },
  { trade: 'Carpentry', keywords: ['carpen', 'wood', 'door', 'furniture', 'lock', 'lakdi', 'cupboard', 'bed'] },
  { trade: 'Cleaning', keywords: ['clean', 'sanitiz', 'safai', 'pest', 'hygiene', 'deep clean'] },
  { trade: 'Painting', keywords: ['paint', 'wall', 'putty', 'primer'] },
  { trade: 'Masonry', keywords: ['mas', 'tile', 'cement', 'brick', 'rajmistry'] }
];

export function extractVoiceDiscountsFromUtterance(
  utterance: string,
  fallbackOfferInr?: number,
  fallbackCouponCode?: string
): { offeredPriceInr?: number; couponCode?: string } {
  const clean = (utterance || '').trim();
  const upper = clean.toUpperCase();

  let offeredPriceInr: number | undefined =
    typeof fallbackOfferInr === 'number' && Number.isFinite(fallbackOfferInr) && fallbackOfferInr > 0
      ? Math.round(fallbackOfferInr)
      : undefined;

  // Check explicit spoken/typed offer patterns in English & Hinglish (both prefix and suffix)
  const prefixMatch = clean.match(
    /(?:₹|rs\.?|inr|for|at|bargain|offer|rate|price|only|budget|under|make it|karo|dedo)\s*(\d{2,5})/i
  );
  const suffixMatch = clean.match(
    /(\d{2,5})\s*(?:₹|rs\.?|inr|rupees?|rupaye|me\b|mein\b|tak\b|\/-)/i
  );
  const pickedNum = Number(prefixMatch?.[1] || suffixMatch?.[1] || 0);
  if (pickedNum >= 100 && pickedNum <= 15000) {
    offeredPriceInr = Math.round(pickedNum);
  }

  let couponCode: string | undefined = fallbackCouponCode?.trim().toUpperCase() || undefined;
  const catalogHit = AVAILABLE_COUPONS.find((c) => upper.includes(c.code));
  if (catalogHit) {
    couponCode = catalogHit.code;
  } else {
    const scratchMatch = upper.match(/\b((?:SAARTHI|FREE|PRO|VIP|ZERO|CASH)[A-Z0-9]{2,14})\b/);
    if (scratchMatch) {
      couponCode = scratchMatch[1];
    }
  }

  return { offeredPriceInr, couponCode };
}

export function evaluateVoiceDiscountsForWorker(
  worker: Worker,
  offeredPriceInr?: number,
  couponCode?: string
): VoiceDiscountEvaluation {
  const isVolunteer = Boolean(worker.isVolunteer || worker.basePrice === 0);
  const originalPrice = isVolunteer ? 0 : Math.max(100, Number(worker.basePrice) || 600);

  let bargainedPrice: number | undefined = undefined;
  let bargainStatus: VoiceDiscountEvaluation['bargainStatus'] = isVolunteer ? 'volunteer' : 'none';
  let bargainNote = isVolunteer ? 'Community Volunteer Seva (₹0 service charge)' : 'Standard verified rate';

  if (!isVolunteer && typeof offeredPriceInr === 'number' && Number.isFinite(offeredPriceInr) && offeredPriceInr > 0) {
    const minAccepted = Math.max(150, Math.round(originalPrice * 0.55));
    const clamped = Math.min(originalPrice, Math.round(offeredPriceInr));
    if (clamped >= minAccepted) {
      bargainedPrice = clamped;
      bargainStatus = 'accepted';
      bargainNote =
        clamped < originalPrice
          ? `Bargain accepted at ₹${clamped} (saved ₹${originalPrice - clamped})`
          : `Confirmed at ₹${clamped}`;
    } else {
      bargainedPrice = minAccepted;
      bargainStatus = 'countered';
      bargainNote = `Floor bargain accepted at ₹${minAccepted} (minimum fair wage for ₹${originalPrice} job)`;
    }
  }

  const effectiveRate = isVolunteer ? 0 : bargainedPrice ?? originalPrice;
  const convenienceFee = isVolunteer ? 0 : 50;
  const subtotalBeforeCoupon = effectiveRate + convenienceFee;

  const cleanCoupon = couponCode?.trim().toUpperCase() || undefined;
  const couponEval = cleanCoupon ? validateCoupon(cleanCoupon, subtotalBeforeCoupon) : null;
  const couponValid = Boolean(couponEval?.valid);
  const couponDiscount = couponValid ? Math.max(0, Number(couponEval?.discountAmount || 0)) : 0;
  const finalPrice = Math.max(0, subtotalBeforeCoupon - couponDiscount);

  return {
    originalPrice,
    bargainedPrice,
    bargainStatus,
    bargainNote,
    effectiveRate,
    convenienceFee,
    couponCode: cleanCoupon ? (couponEval?.coupon?.code || cleanCoupon) : undefined,
    couponValid,
    couponDiscount,
    couponMessage: couponEval?.message,
    finalPrice
  };
}

export function useVoiceBookingIntent(params: {
  availableWorkers: Worker[];
  onVoiceBookWorker?: (bookingParams: VoiceBookingParams) => BookingRecord;
}) {
  const { availableWorkers, onVoiceBookWorker } = params;

  const detectBookWorkerIntent = useCallback(
    (utterance: string): boolean => {
      const lower = (utterance || '').toLowerCase();
      const hasActionVerb = /(\bbook\b|\bhire\b|\bconfirm\b|karo|kar\s*do|bhejo|bhej|assign)/i.test(lower);
      if (!hasActionVerb) return false;
      const hasTarget =
        /(worker|technician|helper|karigar|plumb|electr|ac\b|carpen|clean|paint|mason|mistry|service|seva|wala)/i.test(
          lower
        );
      if (hasTarget) return true;
      return availableWorkers.some((w) =>
        w.name
          .toLowerCase()
          .split(/\s+/)
          .some((part) => part.length > 2 && lower.includes(part))
      );
    },
    [availableWorkers]
  );

  const validateAndResolveAvailableWorker = useCallback(
    (query: { workerId?: string; workerName?: string; skill?: string; utterance?: string }): AvailabilityResolution => {
      if (!availableWorkers || availableWorkers.length === 0) {
        return { available: false, worker: null, reason: 'No workers are loaded in your area right now.' };
      }

      const onlineWorkers = availableWorkers.filter((w) => w.isOnline !== false);
      if (onlineWorkers.length === 0) {
        return {
          available: false,
          worker: null,
          reason: 'All nearby verified workers are currently offline. Please check again shortly or adjust your service location.'
        };
      }

      if (query.workerId) {
        const matchedOnline = onlineWorkers.find(
          (w) => w.id.toLowerCase() === query.workerId!.trim().toLowerCase()
        );
        if (matchedOnline) return { available: true, worker: matchedOnline };
        const matchedOffline = availableWorkers.find(
          (w) => w.id.toLowerCase() === query.workerId!.trim().toLowerCase()
        );
        if (matchedOffline && matchedOffline.isOnline === false) {
          // Try finding an online worker with matching primary skill
          const primarySkill = matchedOffline.skills[0]?.toLowerCase() || '';
          const alt = onlineWorkers.find((w) =>
            w.skills.some((sk) => sk.toLowerCase().includes(primarySkill))
          );
          if (alt) return { available: true, worker: alt };
          return {
            available: false,
            worker: null,
            reason: `${matchedOffline.name} is currently offline right now.`
          };
        }
      }

      const nameNeedle = (query.workerName || '').trim().toLowerCase();
      if (nameNeedle) {
        const byNameOnline = onlineWorkers.find((w) => w.name.toLowerCase().includes(nameNeedle));
        if (byNameOnline) return { available: true, worker: byNameOnline };
        const byNameOffline = availableWorkers.find((w) => w.name.toLowerCase().includes(nameNeedle));
        if (byNameOffline && byNameOffline.isOnline === false) {
          return {
            available: false,
            worker: null,
            reason: `${byNameOffline.name} is currently offline and unavailable for booking right now.`
          };
        }
      }

      const combinedText = `${query.skill || ''} ${query.utterance || ''}`.toLowerCase();
      if (combinedText.trim()) {
        const byMentionedNameOnline = onlineWorkers.find((w) =>
          w.name
            .toLowerCase()
            .split(/\s+/)
            .some((part) => part.length > 2 && combinedText.includes(part))
        );
        if (byMentionedNameOnline) return { available: true, worker: byMentionedNameOnline };

        for (const group of TRADE_KEYWORD_GROUPS) {
          if (group.keywords.some((kw) => combinedText.includes(kw))) {
            const bySkillOnline = onlineWorkers.find((w) =>
              w.skills.some((sk) => group.keywords.some((kw) => sk.toLowerCase().includes(kw)))
            );
            if (bySkillOnline) {
              return { available: true, worker: bySkillOnline, requestedTrade: group.trade };
            }
            return {
              available: false,
              worker: null,
              requestedTrade: group.trade,
              reason: `No verified online ${group.trade} worker is available near you right now.`
            };
          }
        }
      }

      const fallbackOnline = onlineWorkers.find((w) => !w.isVolunteer) || onlineWorkers[0];
      return fallbackOnline
        ? { available: true, worker: fallbackOnline }
        : { available: false, worker: null, reason: 'No verified online worker is currently available.' };
    },
    [availableWorkers]
  );

  const createVoiceBooking = useCallback(
    (input: {
      worker: Worker;
      serviceTitle: string;
      offeredPriceInr?: number;
      couponCode?: string;
      couponDiscount?: number;
      overrideIds?: VoiceBookingParams['overrideIds'];
      openBillModal?: boolean;
      skipServerPost?: boolean;
    }): BookingRecord | null => {
      if (!onVoiceBookWorker) return null;
      if (input.worker.isOnline === false) return null;

      const evalResult = evaluateVoiceDiscountsForWorker(
        input.worker,
        input.offeredPriceInr,
        input.couponCode
      );

      const finalBargained = input.overrideIds?.bargainedPrice ?? evalResult.bargainedPrice;
      const finalCouponCode = input.overrideIds?.couponCode || (evalResult.couponValid ? evalResult.couponCode : undefined);
      const finalCouponDiscount =
        input.overrideIds?.couponDiscount && input.overrideIds.couponDiscount > 0
          ? input.overrideIds.couponDiscount
          : input.couponDiscount && input.couponDiscount > 0
          ? input.couponDiscount
          : evalResult.couponDiscount;

      const effectiveRate =
        input.worker.isVolunteer || input.worker.basePrice === 0
          ? 0
          : finalBargained ?? evalResult.originalPrice;
      const convenienceFee = input.overrideIds?.convenienceFee ?? evalResult.convenienceFee;
      const computedFinal = Math.max(0, effectiveRate + convenienceFee - finalCouponDiscount);

      return onVoiceBookWorker({
        worker: input.worker,
        serviceTitle: input.serviceTitle,
        bargainedPrice: finalBargained,
        couponCode: finalCouponCode,
        couponDiscount: finalCouponDiscount,
        overrideIds: input.overrideIds
          ? {
              ...input.overrideIds,
              originalPrice: input.overrideIds.originalPrice ?? evalResult.originalPrice,
              bargainedPrice: finalBargained,
              couponCode: finalCouponCode,
              couponDiscount: finalCouponDiscount,
              convenienceFee,
              finalPrice: computedFinal
            }
          : undefined,
        openBillModal: input.openBillModal ?? false,
        skipServerPost: input.skipServerPost
      });
    },
    [onVoiceBookWorker]
  );

  return {
    detectBookWorkerIntent,
    validateAndResolveAvailableWorker,
    extractVoiceDiscountsFromUtterance,
    evaluateVoiceDiscountsForWorker,
    createVoiceBooking
  };
}
