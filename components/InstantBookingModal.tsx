import React, { useState, useEffect, useRef } from 'react';
import { 
  X, 
  MapPin, 
  Navigation, 
  Star, 
  ShieldCheck, 
  BadgeCheck, 
  Tag, 
  Sparkles, 
  Check, 
  Banknote,
  Send,
  Loader2,
  CheckCircle2,
  ArrowRight,
  Gift,
  Info,
  CreditCard,
  Smartphone,
  Home,
  Calendar,
  User,
  HelpCircle,
  TrendingUp,
  TrendingDown,
  Minus,
  Camera,
  Wallet
} from 'lucide-react';
import { Worker, UserLocation, BookingRecord, SmartPriceEstimateResult, PriceNegotiationClient } from '../types';
import { validateCoupon, Coupon } from '../services/couponService';
import { getLiveGPSLocation } from '../services/locationService';
import { geminiService } from '../services/geminiService';
import { hapticService } from '../services/hapticService';
import { generateVariedWorkerOrigin } from '../services/trackingSocketService';
import CouponCornerModal from './CouponCornerModal';
import UpiPaymentModal from './UpiPaymentModal';

interface InstantBookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  worker: Worker;
  customerLocation: UserLocation;
  onUpdateLocation: (newLocation: UserLocation) => void;
  onBookingConfirmed: (booking: BookingRecord) => void;
  onOpenMapToCustomise?: () => void;
  onNavigateView?: (view: 'home' | 'jobs' | 'profile' | 'support') => void;
  initialOpenBargain?: boolean;
  walletBalance?: number;
}

const InstantBookingModal: React.FC<InstantBookingModalProps> = ({
  isOpen,
  onClose,
  worker,
  customerLocation,
  onUpdateLocation,
  onBookingConfirmed,
  onOpenMapToCustomise,
  onNavigateView,
  initialOpenBargain = false,
  walletBalance = 0
}) => {
  const isVolunteerWorker = Boolean(
    worker.isVolunteer || worker.basePrice === 0 || worker.id.startsWith('hygiene-')
  );
  const baseServicePrice = isVolunteerWorker
    ? 0
    : worker.basePrice ||
      (worker.skills.includes('Plumbing')
        ? 1500
        : worker.skills.includes('AC Repair')
        ? 850
        : 600);
  const defaultTaskTitle = isVolunteerWorker
    ? 'Community Hygiene & Civic Support'
    : worker.skills.includes('Plumbing')
    ? 'Faucet & Main Line Repair'
    : worker.skills.includes('Electrical')
    ? 'MCB & Switchboard Wiring'
    : worker.skills.includes('AC Repair')
    ? 'Split AC Jet Servicing & Gas Check'
    : `${worker.skills[0] || 'Trade'} Specialist Visit`;

  const [serviceSubtitle, setServiceSubtitle] = useState<string>(defaultTaskTitle);

  // Bargain & persisted negotiation states
  const [currentQuotedPrice, setCurrentQuotedPrice] = useState<number>(baseServicePrice);
  const [bargainedPrice, setBargainedPrice] = useState<number | undefined>(undefined);
  const [isBargainingOpen, setIsBargainingOpen] = useState(false);
  const [counterOfferInput, setCounterOfferInput] = useState<string>('');
  const [bargainStatus, setBargainStatus] = useState<'idle' | 'evaluating' | 'accepted' | 'countered' | 'rejected'>('idle');
  const [workerCounterProposal, setWorkerCounterProposal] = useState<number | null>(null);
  const [workerMessage, setWorkerMessage] = useState<string>('');
  const [activeNegotiation, setActiveNegotiation] = useState<PriceNegotiationClient | null>(null);
  const [isSmartEstimateOpen, setIsSmartEstimateOpen] = useState(false);
  const [smartEstimate, setSmartEstimate] = useState<SmartPriceEstimateResult | null>(null);
  const [isEstimatingPrice, setIsEstimatingPrice] = useState(false);
  const [estimatePhoto, setEstimatePhoto] = useState<string | null>(null);

  // Coupon states
  const [couponCode, setCouponCode] = useState<string>('');
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [couponDiscount, setCouponDiscount] = useState<number>(0);
  const [couponFeedback, setCouponFeedback] = useState<{ success: boolean; message: string } | null>(null);
  const [isCouponCornerOpen, setIsCouponCornerOpen] = useState(false);
  const [showCouponInput, setShowCouponInput] = useState(false);

  // Customer Convenience Fee: Fixed ₹50 platform fee (₹0 for Volunteers)
  const [convenienceFee] = useState<number>(50);
  const effectiveConvenienceFee = isVolunteerWorker ? 0 : convenienceFee;
  const [showFeeDetails, setShowFeeDetails] = useState(false);

  // Saarthi Wallet redemption toggle
  const [useWallet, setUseWallet] = useState(false);

  // Payment states matching the 3 visual cards in the reference UI: UPI, Credit Card, Cash on Delivery
  const [paymentMethod, setPaymentMethod] = useState<'upi' | 'card' | 'cash'>('upi');
  const [isUpiModalOpen, setIsUpiModalOpen] = useState(false);
  const [isLocating, setIsLocating] = useState(false);

  const lastInitKeyRef = useRef<string>('');

  // Active service fee respects bargainedPrice cleanly (even when 0 for volunteers)
  const activeRate = isVolunteerWorker
    ? 0
    : typeof bargainedPrice === 'number'
    ? bargainedPrice
    : currentQuotedPrice;
  const rawTotalBeforeWallet = isVolunteerWorker
    ? 0
    : Math.max(0, activeRate + effectiveConvenienceFee - couponDiscount);
  const walletUsedInr =
    !isVolunteerWorker && useWallet && walletBalance > 0
      ? Math.min(walletBalance, rawTotalBeforeWallet)
      : 0;
  const finalPrice = isVolunteerWorker
    ? 0
    : Math.max(0, rawTotalBeforeWallet - walletUsedInr);

  // Initialize modal state ONLY when a new worker/modal session opens so parent re-renders don't wipe bargain/coupon state
  useEffect(() => {
    if (!isOpen) {
      lastInitKeyRef.current = '';
      return;
    }
    const initKey = `${worker.id}__${Boolean(initialOpenBargain)}`;
    if (lastInitKeyRef.current === initKey) {
      return;
    }
    lastInitKeyRef.current = initKey;

    setCurrentQuotedPrice(baseServicePrice);
    setServiceSubtitle(defaultTaskTitle);
    setBargainedPrice(undefined);
    setBargainStatus('idle');
    setCounterOfferInput('');
    setWorkerMessage('');
    setWorkerCounterProposal(null);
    setActiveNegotiation(null);
    setSmartEstimate(null);
    setIsSmartEstimateOpen(false);
    setIsBargainingOpen(!isVolunteerWorker && Boolean(initialOpenBargain));
    setAppliedCoupon(null);
    setCouponCode('');
    setCouponDiscount(0);
    setCouponFeedback(null);
    setShowCouponInput(false);
    setUseWallet(false);
    setIsUpiModalOpen(false);
  }, [worker.id, baseServicePrice, defaultTaskTitle, isOpen, initialOpenBargain, isVolunteerWorker]);

  // Automatically keep coupon discount in sync if user negotiates a new price
  useEffect(() => {
    if (!appliedCoupon || isVolunteerWorker) return;
    const recalc = validateCoupon(appliedCoupon.code, activeRate);
    if (recalc.valid) {
      setCouponDiscount(recalc.discountAmount);
      setCouponFeedback({
        success: true,
        message: `Coupon "${appliedCoupon.code}" applied on ₹${activeRate}: saved ₹${recalc.discountAmount}.`
      });
    } else {
      setCouponDiscount(0);
      setCouponFeedback({ success: false, message: recalc.message });
    }
  }, [activeRate, appliedCoupon, isVolunteerWorker]);

  if (!isOpen) return null;

  // Run AI Smart Price Estimator on demand
  const handleLoadSmartEstimate = async (photoOverride?: string) => {
    setIsSmartEstimateOpen(true);
    setIsEstimatingPrice(true);
    try {
      const result = await geminiService.estimateJobFairPrice(
        worker.skills[0] || 'Plumbing',
        serviceSubtitle,
        customerLocation.formattedAddress || customerLocation.area,
        photoOverride ?? estimatePhoto ?? undefined
      );
      setSmartEstimate(result);
    } finally {
      setIsEstimatingPrice(false);
    }
  };

  // Auto-locate GPS handler
  const handleAutoLocate = async () => {
    setIsLocating(true);
    try {
      const live = await getLiveGPSLocation();
      onUpdateLocation(live);
    } catch (e) {
      console.error(e);
    } finally {
      setIsLocating(false);
    }
  };

  // Bargain negotiation logic persisted via /api/price-negotiations
  const handleSendBargainOffer = async (offered: number) => {
    const cleanOffered = Math.round(offered);
    if (!Number.isFinite(cleanOffered) || cleanOffered <= 0) {
      setWorkerMessage('Enter a valid amount in ₹ to send an offer.');
      return;
    }

    setCounterOfferInput('');
    setBargainStatus('evaluating');
    setWorkerCounterProposal(null);
    setWorkerMessage(`Submitting ₹${cleanOffered} offer to ${worker.name.split(' ')[0]}...`);

    const minBound = smartEstimate?.min || Math.round(baseServicePrice * 0.78);
    const maxBound = smartEstimate?.max || Math.round(baseServicePrice * 1.25);
    const autoAcceptFloor = Math.round(baseServicePrice * 0.85);
    const anchorRate =
      typeof bargainedPrice === 'number'
        ? Math.max(cleanOffered + 35, Math.min(baseServicePrice, bargainedPrice))
        : baseServicePrice;

    try {
      let neg: PriceNegotiationClient | null = activeNegotiation;
      if (!neg) {
        const createRes = await fetch('/api/price-negotiations', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            workerId: worker.id,
            workerName: worker.name,
            category: worker.skills[0] || 'Plumbing',
            location: customerLocation.formattedAddress || customerLocation.area,
            description: serviceSubtitle,
            estimatedMin: minBound,
            estimatedMax: maxBound,
            recommendedPrice: smartEstimate?.fairPrice || baseServicePrice,
            initialOffer: cleanOffered
          })
        });
        const createdData = await createRes.json();
        if (createRes.ok && createdData.negotiation) {
          neg = createdData.negotiation;
        }
      } else {
        const offerRes = await fetch(`/api/price-negotiations/${encodeURIComponent(neg.id)}/respond`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'customer_offer',
            amount: cleanOffered,
            actor: 'customer',
            note: `Customer offered ₹${cleanOffered}`
          })
        });
        const offerData = await offerRes.json();
        if (offerRes.ok && offerData.negotiation) {
          neg = offerData.negotiation;
        }
      }

      if (neg) {
        if (cleanOffered >= autoAcceptFloor) {
          const acceptRes = await fetch(`/api/price-negotiations/${encodeURIComponent(neg.id)}/respond`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'accept',
              amount: cleanOffered,
              actor: 'worker',
              note: `${worker.name.split(' ')[0]} accepted ₹${cleanOffered}`
            })
          });
          const acceptData = await acceptRes.json();
          const finalNeg = acceptData.negotiation || { ...neg, status: 'accepted' as const, agreedPrice: cleanOffered };
          setActiveNegotiation(finalNeg);
          setBargainedPrice(cleanOffered);
          setWorkerCounterProposal(null);
          setBargainStatus('accepted');
          setWorkerMessage(`Deal Accepted & Saved! ₹${cleanOffered} locked with ${worker.name.split(' ')[0]}.`);
          return;
        }

        const compromise = Math.min(
          baseServicePrice,
          Math.max(cleanOffered + 25, Math.round(cleanOffered + (anchorRate - cleanOffered) * 0.5))
        );
        const counterRes = await fetch(`/api/price-negotiations/${encodeURIComponent(neg.id)}/respond`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'worker_counter',
            amount: compromise,
            actor: 'worker',
            note: `${worker.name.split(' ')[0]} proposed ₹${compromise} covering spares & travel`
          })
        });
        const counterData = await counterRes.json();
        const updatedNeg = counterData.negotiation || { ...neg, status: 'countered' as const, workerCounterOffer: compromise };
        setActiveNegotiation(updatedNeg);
        setWorkerCounterProposal(compromise);
        setBargainStatus('countered');
        setWorkerMessage(`${worker.name.split(' ')[0]} countered at ₹${compromise} (your offer ₹${cleanOffered} was below ₹${autoAcceptFloor}). Tap Accept ₹${compromise} to lock this rate.`);
        return;
      }
    } catch {
      // Fallback below
    }

    if (cleanOffered >= autoAcceptFloor) {
      setBargainedPrice(cleanOffered);
      setWorkerCounterProposal(null);
      setBargainStatus('accepted');
      setWorkerMessage(`Deal Accepted! ₹${cleanOffered} locked with ${worker.name.split(' ')[0]}.`);
    } else {
      const compromise = Math.min(
        baseServicePrice,
        Math.max(cleanOffered + 25, Math.round(cleanOffered + (anchorRate - cleanOffered) * 0.45))
      );
      setWorkerCounterProposal(compromise);
      setBargainStatus('countered');
      setWorkerMessage(`Counter offer: ₹${compromise} covering travel & tools. Tap Accept ₹${compromise} to apply.`);
    }
  };

  const handleAcceptWorkerCounter = async () => {
    if (!workerCounterProposal) return;
    const agreed = workerCounterProposal;
    if (activeNegotiation) {
      try {
        const res = await fetch(`/api/price-negotiations/${encodeURIComponent(activeNegotiation.id)}/respond`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'accept',
            amount: agreed,
            actor: 'customer',
            note: `Customer accepted worker counter offer of ₹${agreed}`
          })
        });
        const data = await res.json();
        if (res.ok && data.negotiation) {
          setActiveNegotiation(data.negotiation);
        }
      } catch {}
    }
    setBargainedPrice(agreed);
    setWorkerCounterProposal(null);
    setBargainStatus('accepted');
    setWorkerMessage(`Agreed on ₹${agreed}! Rate updated and ready to book.`);
  };

  // Coupon Apply via Backend Validator with local fallback
  const handleApplyCoupon = async (couponToApply?: Coupon | string) => {
    const rawCode =
      typeof couponToApply === 'string'
        ? couponToApply
        : couponToApply
        ? couponToApply.code
        : couponCode;
    const cleanCode = (rawCode || '').trim().toUpperCase();
    if (!cleanCode) {
      setCouponFeedback({ success: false, message: 'Enter a coupon code like FIRST50 or DESI20.' });
      return;
    }

    const { validateCouponWithBackend } = await import('../services/couponService');
    let res = await validateCouponWithBackend(cleanCode, activeRate);
    // Double-check against synchronous frontend catalog in case backend lacks a newly added code
    if (!res.valid) {
      const localRes = validateCoupon(cleanCode, activeRate);
      if (localRes.valid) res = localRes;
    }

    if (res.valid && res.coupon) {
      setAppliedCoupon(res.coupon);
      setCouponDiscount(res.discountAmount);
      setCouponFeedback({ success: true, message: res.message });
      setCouponCode(res.coupon.code);
    } else {
      setAppliedCoupon(null);
      setCouponDiscount(0);
      setCouponFeedback({ success: false, message: res.message });
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponDiscount(0);
    setCouponFeedback(null);
    setCouponCode('');
  };

  // Final confirmation — handles Volunteers, 100% Coupon/Wallet covered, and UPI/Card/Cash flows
  const handleConfirmAndProceed = () => {
    if (isVolunteerWorker) {
      finalizeBooking('cash', 'paid', 'VOLUNTEER-FREE');
      return;
    }
    if (finalPrice === 0) {
      finalizeBooking(
        walletUsedInr > 0 ? 'saarthi_wallet' : 'cash',
        'paid',
        walletUsedInr > 0 ? `WLT-${Date.now().toString().slice(-6)}` : 'PROMO-100'
      );
      return;
    }
    if (paymentMethod === 'upi' || paymentMethod === 'card') {
      setIsUpiModalOpen(true);
    } else {
      finalizeBooking('cash', 'pay_on_delivery');
    }
  };

  const finalizeBooking = (
    method: 'upi_gpay' | 'upi_phonepe' | 'upi_paytm' | 'upi_custom' | 'card' | 'cash' | 'saarthi_wallet',
    status: 'paid' | 'pay_on_delivery',
    txId?: string
  ) => {
    const generatedStartOtp = String(Math.floor(1000 + Math.random() * 9000));
    const bookingId = `BK-${Date.now().toString().slice(-6)}`;
    const nowDisplay = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

    const storedName = typeof window !== 'undefined' ? localStorage.getItem('saarthi_user_name') : null;
    const storedPhone = typeof window !== 'undefined' ? localStorage.getItem('saarthi_user_phone') : null;
    const booking: BookingRecord = {
      id: bookingId,
      billInvoiceId: `INV-${bookingId}`,
      worker,
      customerName: storedName || 'Saarthi Customer',
      customerPhone: storedPhone ? `+91 ${storedPhone}` : '+91 98110 44219',
      customerLocation,
      serviceCategory: worker.skills[0] || 'Plumbing',
      serviceTitle: serviceSubtitle,
      originalPrice: baseServicePrice,
      bargainedPrice: isVolunteerWorker ? 0 : bargainedPrice,
      appliedCoupon: appliedCoupon || undefined,
      couponCode: appliedCoupon?.code,
      couponDiscount: isVolunteerWorker ? 0 : couponDiscount,
      walletUsedInr: isVolunteerWorker ? 0 : walletUsedInr,
      safetyFee: effectiveConvenienceFee,
      tax: 0,
      finalPrice,
      status: 'heading_to_location',
      paymentMethod: method,
      paymentStatus: status,
      upiTransactionId: txId,
      paidAt: nowDisplay,
      otpStartCode: generatedStartOtp,
      workerCurrentLocation: generateVariedWorkerOrigin(customerLocation, `${bookingId}-${worker.id}-${Date.now()}`),
      etaMinutes: Math.max(5, Math.round((worker.distance || 1.5) * 5)),
      distanceKm: worker.distance || 2.0,
      createdAt: nowDisplay
    };

    hapticService.bookingSuccess();
    onBookingConfirmed(booking);
    onClose();
  };

  return (
    <>
      <div 
        className="fixed inset-0 z-[110] bg-slate-950/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-200"
        onClick={onClose}
      >
        <div 
          className="w-full max-w-md bg-[#F4F6F9] rounded-t-[2.5rem] sm:rounded-[2.5rem] max-h-[94vh] flex flex-col shadow-2xl animate-in slide-in-from-bottom duration-300 overflow-hidden border border-slate-200"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Deep Navy Curved Header matching Screenshot 1 (BOOKING CHECKOUT) */}
          <div className="bg-[#0B2447] text-white px-6 pt-5 pb-12 rounded-b-[2.5rem] relative">
            <button 
              onClick={onClose} 
              className="absolute right-5 top-5 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-all text-white"
              title="Close Checkout"
            >
              <X size={18} />
            </button>

            {/* 3-Step Stepper: Confirmation -> Payment -> Track */}
            <div className="max-w-xs mx-auto mb-5 pt-1">
              <div className="flex items-center justify-between relative">
                {/* Connecting Line */}
                <div className="absolute left-6 right-6 top-3 h-0.5 bg-slate-600 z-0" />
                <div className="absolute left-6 w-1/2 top-3 h-0.5 bg-[#116D6E] z-0" />

                {/* Step 1: Confirmation */}
                <div className="flex flex-col items-center gap-1.5 z-10">
                  <div className="w-6 h-6 rounded-full bg-[#116D6E] text-white flex items-center justify-center shadow-md border border-teal-300/40">
                    <Check size={13} strokeWidth={3} />
                  </div>
                  <span className="text-[11px] font-semibold text-slate-200">Confirmation</span>
                </div>

                {/* Step 2: Payment */}
                <div className="flex flex-col items-center gap-1.5 z-10">
                  <div className="w-6 h-6 rounded-full bg-[#116D6E] text-white flex items-center justify-center shadow-md ring-4 ring-teal-500/20">
                    <div className="w-2.5 h-2.5 rounded-full bg-teal-300" />
                  </div>
                  <span className="text-[11px] font-bold text-white">Payment</span>
                </div>

                {/* Step 3: Track */}
                <div className="flex flex-col items-center gap-1.5 z-10">
                  <div className="w-6 h-6 rounded-full bg-slate-600 text-slate-300 flex items-center justify-center">
                    <div className="w-2 h-2 rounded-full bg-slate-400" />
                  </div>
                  <span className="text-[11px] font-medium text-slate-400">Track</span>
                </div>
              </div>
            </div>

            {/* Heading: CONFIRM BOOKING OR VOLUNTEER REQUEST */}
            <h3 className="text-base font-extrabold tracking-wide uppercase text-white text-left">
              {isVolunteerWorker
                ? `CONFIRM VOLUNTEER REQUEST`
                : `CONFIRM BOOKING: ${(worker.skills[0] || 'PLUMBING').toUpperCase()}`}
            </h3>
          </div>

          {/* Scrollable Body with Overlapping White Card */}
          <div className="flex-1 overflow-y-auto px-5 pb-5 -mt-7 space-y-4 relative z-10">
            {/* Main Worker & Fare Summary White Card */}
            <div className="bg-white rounded-2xl p-5 shadow-md border border-slate-200/80 space-y-4">
              {/* Worker Avatar + Name + Subtitle */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3.5">
                  <div className="relative">
                    <img 
                      src={worker.photoUrl} 
                      alt={worker.name} 
                      className="w-14 h-14 rounded-full object-cover border-2 border-slate-100 shadow-sm"
                    />
                    <div className="absolute -bottom-0.5 -right-0.5 bg-emerald-500 w-4 h-4 rounded-full border-2 border-white" />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h4 className="font-extrabold text-slate-900 text-base">
                        {worker.name.split(' ')[0]} - {isVolunteerWorker ? 'Community Volunteer' : (worker.skills[0] || 'Plumber')}
                      </h4>
                      {worker.verified && <BadgeCheck size={16} className="text-[#116D6E]" />}
                    </div>
                    <p className="text-xs text-slate-500 font-medium mt-0.5">{serviceSubtitle}</p>
                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full inline-block mt-1">
                      {isVolunteerWorker
                        ? 'Community Volunteer • Free Civic Service'
                        : `0% Commission • 100% Goes to ${worker.name.split(' ')[0]}`}
                    </span>
                  </div>
                </div>
              </div>

              {isVolunteerWorker ? (
                <div className="border-t border-slate-100 pt-3.5 space-y-2 text-sm">
                  <div className="flex justify-between items-center text-emerald-800 font-bold">
                    <span>Volunteering Service:</span>
                    <span className="font-mono">₹0 (Free Community Service)</span>
                  </div>
                  <div className="border-t border-slate-200 pt-3 flex justify-between items-baseline">
                    <span className="text-base font-extrabold text-slate-900">Total Charge</span>
                    <span className="text-xl font-black font-mono text-emerald-700">₹0</span>
                  </div>
                </div>
              ) : (
                <>
                  {/* Itemized Price Breakdown */}
                  <div
                    data-no-translate="true"
                    className="notranslate border-t border-slate-100 pt-3.5 space-y-2 text-sm"
                  >
                    <div className="flex justify-between items-center text-slate-700 font-medium">
                      <span className="flex items-center gap-1.5">
                        <span>Service Fee:</span>
                        {typeof bargainedPrice === 'number' && (
                          <span className="text-[10px] font-black uppercase bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded">
                            Agreed Rate
                          </span>
                        )}
                      </span>
                      <span key={`rate-${activeRate}`} className="font-mono font-bold text-slate-900 flex items-center gap-2">
                        {typeof bargainedPrice === 'number' && bargainedPrice !== baseServicePrice && (
                          <span className="line-through text-slate-400 text-xs">
                            ₹{baseServicePrice.toLocaleString('en-IN')}
                          </span>
                        )}
                        <span>₹{activeRate.toLocaleString('en-IN')}</span>
                      </span>
                    </div>

                    {typeof bargainedPrice === 'number' && bargainedPrice < baseServicePrice && (
                      <div className="flex justify-between items-center text-amber-800 font-bold text-xs">
                        <span>Bargain Savings (First ₹{baseServicePrice} → ₹{bargainedPrice}):</span>
                        <span className="font-mono">-₹{(baseServicePrice - bargainedPrice).toLocaleString('en-IN')}</span>
                      </div>
                    )}

                    <div className="flex justify-between items-center text-slate-700 font-medium">
                      <div className="flex items-center gap-1.5">
                        <span>Convenience Fee:</span>
                        <button 
                          type="button"
                          onClick={() => setShowFeeDetails(!showFeeDetails)}
                          className="text-slate-400 hover:text-slate-600"
                          title="Platform Convenience Fee Details (₹50 Flat)"
                        >
                          <Info size={13} />
                        </button>
                      </div>
                      <span className="font-mono font-bold text-slate-900">₹{effectiveConvenienceFee}</span>
                    </div>

                    {showFeeDetails && (
                      <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 text-[11px] text-slate-600 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-800">Customer Platform Convenience Fee:</span>
                          <span className="font-bold text-[#0B2447] font-mono">₹50 (Flat)</span>
                        </div>
                        <p>Covers live GPS worker tracking, OTP job security, and 0% worker commission operations so your technician keeps 100% of their earnings.</p>
                      </div>
                    )}

                    {couponDiscount > 0 && (
                      <div className="flex justify-between items-center text-emerald-700 font-bold text-xs">
                        <span>Coupon Discount ({appliedCoupon?.code}):</span>
                        <span key={`cpn-${couponDiscount}`} className="font-mono">-₹{couponDiscount}</span>
                      </div>
                    )}

                    {walletBalance > 0 && (
                      <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-teal-50/80 border border-teal-200 text-xs">
                        <label className="flex items-center gap-2 cursor-pointer font-bold text-teal-950">
                          <input
                            type="checkbox"
                            checked={useWallet}
                            onChange={(e) => setUseWallet(e.target.checked)}
                            className="w-4 h-4 accent-[#116D6E] rounded cursor-pointer"
                          />
                          <Wallet size={14} className="text-[#116D6E]" />
                          <span>Use Saarthi Wallet (Avail: ₹{walletBalance.toLocaleString('en-IN')})</span>
                        </label>
                        {walletUsedInr > 0 && (
                          <span className="font-mono font-black text-[#116D6E]">-₹{walletUsedInr}</span>
                        )}
                      </div>
                    )}

                    <div className="border-t border-slate-200 pt-3 flex justify-between items-baseline">
                      <div>
                        <span className="text-base font-extrabold text-slate-900 block">Total Payable</span>
                        {((typeof bargainedPrice === 'number' && bargainedPrice < baseServicePrice) || couponDiscount > 0) && (
                          <span className="text-[11px] font-bold text-emerald-700">
                            Total Savings: ₹{(Math.max(0, baseServicePrice - activeRate) + couponDiscount).toLocaleString('en-IN')}
                          </span>
                        )}
                      </div>
                      <span key={`total-${finalPrice}`} className="text-xl font-black font-mono text-slate-900">
                        ₹{finalPrice.toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>

                  {/* Quick Actions: AI Smart Estimate, Bargain & Coupon */}
                  <div data-no-translate="true" className="notranslate flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleLoadSmartEstimate()}
                      className="py-2 px-3 bg-blue-50 hover:bg-blue-100 text-blue-900 border border-blue-200 rounded-xl text-[11px] font-bold transition-all flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Sparkles size={12} className="text-blue-600" />
                      <span>AI Price Range</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsBargainingOpen(!isBargainingOpen)}
                      className="flex-1 py-2 px-3 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 rounded-xl text-[11px] font-bold transition-all flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Sparkles size={12} className="text-amber-600" />
                      <span>{typeof bargainedPrice === 'number' ? `Agreed: ₹${bargainedPrice}` : 'Negotiate / Bargain'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowCouponInput(!showCouponInput)}
                      className="py-2 px-3 bg-teal-50 hover:bg-teal-100 text-[#116D6E] border border-teal-200 rounded-xl text-[11px] font-bold transition-all flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Tag size={12} />
                      <span>{appliedCoupon ? `${appliedCoupon.code} (-₹${couponDiscount})` : 'Coupon'}</span>
                    </button>
                  </div>
                </>
              )}

              {/* AI Smart Price Estimator Panel */}
              {isSmartEstimateOpen && (
                <div className="p-3 bg-blue-50/80 rounded-xl border border-blue-200 space-y-2 text-xs animate-in fade-in">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-black text-blue-950 uppercase tracking-wider text-[10px]">
                      AI Smart Price Breakdown
                    </span>
                    <div className="flex items-center gap-1.5">
                      <label className="inline-flex items-center gap-1 px-2 py-0.5 bg-white rounded-lg border border-blue-200 text-[10px] font-bold text-blue-800 cursor-pointer">
                        <Camera size={11} />
                        <span>{estimatePhoto ? 'Photo Added' : '+ Photo'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            const r = new FileReader();
                            r.onload = (ev) => {
                              const url = ev.target?.result as string;
                              if (url) {
                                setEstimatePhoto(url);
                                handleLoadSmartEstimate(url);
                              }
                            };
                            r.readAsDataURL(f);
                          }}
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => setIsSmartEstimateOpen(false)}
                        className="text-slate-500 hover:text-slate-800 text-[10px] font-bold cursor-pointer"
                      >
                        Hide
                      </button>
                    </div>
                  </div>

                  {isEstimatingPrice ? (
                    <div className="flex items-center gap-2 text-blue-800 py-2 font-semibold">
                      <Loader2 size={14} className="animate-spin" />
                      <span>Calculating range & pricing factors...</span>
                    </div>
                  ) : smartEstimate ? (
                    <div className="space-y-2">
                      <div className="flex items-baseline justify-between">
                        <span className="font-mono font-black text-base text-slate-900">
                          {smartEstimate.priceRange}
                        </span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white border border-blue-200 text-blue-800">
                          {smartEstimate.isAiGenerated ? 'AI Estimate' : 'Local Rate Engine'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-700 leading-snug">{smartEstimate.explanation}</p>
                      {smartEstimate.factors.length > 0 && (
                        <div className="space-y-1">
                          {smartEstimate.factors.map((f, i) => (
                            <div key={i} className="flex items-start gap-1.5 bg-white/90 px-2 py-1 rounded-lg border border-blue-100 text-[10px]">
                              {f.impact === 'increases' ? (
                                <TrendingUp size={11} className="text-rose-600 shrink-0 mt-0.5" />
                              ) : f.impact === 'decreases' ? (
                                <TrendingDown size={11} className="text-emerald-600 shrink-0 mt-0.5" />
                              ) : (
                                <Minus size={11} className="text-blue-600 shrink-0 mt-0.5" />
                              )}
                              <span>
                                <strong className="text-slate-900">{f.label}:</strong> {f.detail}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : null}
                </div>
              )}

              {/* Expandable Bargain Box */}
              {isBargainingOpen && (
                <div
                  data-no-translate="true"
                  className="notranslate p-3 bg-amber-50/70 rounded-xl border border-amber-200 space-y-2.5 animate-in fade-in"
                >
                  <div className="flex items-center gap-1.5 flex-wrap text-xs">
                    <span className="font-bold text-amber-950">Counter-Offer:</span>
                    {[-100, -200, -300].map((diff) => {
                      const candidate = Math.max(250, baseServicePrice + diff);
                      return (
                        <button
                          key={diff}
                          type="button"
                          onClick={() => handleSendBargainOffer(candidate)}
                          className="px-2.5 py-1 bg-white hover:bg-amber-100 rounded-lg border border-amber-300 font-mono font-bold text-amber-900 text-xs cursor-pointer"
                        >
                          ₹{candidate}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      value={counterOfferInput}
                      onChange={(e) => setCounterOfferInput(e.target.value)}
                      placeholder="Custom offer ₹..."
                      className="flex-1 bg-white border border-amber-300 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-900 outline-none"
                    />
                    <button
                      type="button"
                      disabled={bargainStatus === 'evaluating'}
                      onClick={() => handleSendBargainOffer(Number(counterOfferInput))}
                      className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold disabled:opacity-50 cursor-pointer"
                    >
                      {bargainStatus === 'evaluating' ? '...' : 'Send'}
                    </button>
                  </div>
                  {workerMessage && (
                    <div
                      key={`${bargainStatus}-${bargainedPrice ?? 'none'}-${workerCounterProposal ?? 'none'}`}
                      className="p-2.5 bg-white rounded-lg border border-amber-200 text-xs font-semibold text-slate-800 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="leading-snug">{workerMessage}</span>
                        {bargainStatus === 'countered' && workerCounterProposal && (
                          <button
                            type="button"
                            onClick={handleAcceptWorkerCounter}
                            className="px-3 py-1.5 bg-[#116D6E] hover:bg-[#0d5657] text-white rounded-lg text-[11px] font-black flex-shrink-0 cursor-pointer shadow-xs"
                          >
                            Accept ₹{workerCounterProposal}
                          </button>
                        )}
                      </div>
                      {activeNegotiation && (
                        <div className="text-[10px] font-mono text-slate-500 border-t border-slate-100 pt-1">
                          Ticket: {activeNegotiation.id} • Status: {activeNegotiation.status.toUpperCase()}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Expandable Coupon Box */}
              {!isVolunteerWorker && showCouponInput && (
                <div
                  data-no-translate="true"
                  className="notranslate p-3 bg-teal-50/60 rounded-xl border border-teal-200 space-y-2.5 animate-in fade-in"
                >
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                      placeholder="Enter FIRST50, DESI20 or FEEFREE50"
                      className="flex-1 bg-white border border-teal-300 rounded-xl px-3 py-1.5 text-xs font-mono font-bold uppercase outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => handleApplyCoupon()}
                      className="px-3 py-1.5 bg-[#0B2447] text-white rounded-xl text-xs font-bold cursor-pointer"
                    >
                      Apply
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsCouponCornerOpen(true)}
                      className="px-2.5 py-1.5 bg-amber-500 text-slate-950 rounded-xl text-xs font-bold cursor-pointer"
                      title="Browse All Coupons"
                    >
                      <Gift size={14} />
                    </button>
                  </div>

                  {/* 1-Tap Promo Pills */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {['FIRST50', 'FEEFREE50', 'DESI20', 'MONSOON50', 'SWACHH25'].map((promo) => (
                      <button
                        key={promo}
                        type="button"
                        onClick={() => {
                          setCouponCode(promo);
                          handleApplyCoupon(promo);
                        }}
                        className={`px-2 py-0.5 rounded-lg text-[10px] font-mono font-black border cursor-pointer transition-all ${
                          appliedCoupon?.code === promo
                            ? 'bg-[#116D6E] text-white border-[#116D6E]'
                            : 'bg-white text-teal-900 border-teal-200 hover:bg-teal-100'
                        }`}
                      >
                        {promo}
                      </button>
                    ))}
                  </div>

                  {couponFeedback && (
                    <div className={`flex items-center justify-between text-[11px] font-bold ${couponFeedback.success ? 'text-teal-900' : 'text-rose-700'}`}>
                      <span>{couponFeedback.message}</span>
                      {appliedCoupon && (
                        <button type="button" onClick={handleRemoveCoupon} className="text-red-600 underline ml-2 cursor-pointer">
                          Remove
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Work Destination / Where Worker Has to Go Card */}
            <div className="bg-white rounded-2xl p-3.5 shadow-sm border border-slate-200/80 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-teal-50 text-[#116D6E] flex items-center justify-center flex-shrink-0">
                  <MapPin size={18} />
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                    Work Location (Where Worker Will Go)
                  </span>
                  <p className="text-xs font-bold text-slate-900 truncate">{customerLocation.formattedAddress}</p>
                  <span className="text-[10px] font-mono text-slate-500">
                    GPS: {customerLocation.lat.toFixed(4)}, {customerLocation.lng.toFixed(4)}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-1.5 flex-shrink-0">
                <button
                  type="button"
                  onClick={handleAutoLocate}
                  disabled={isLocating}
                  className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl"
                  title="Detect GPS"
                >
                  {isLocating ? <Loader2 size={14} className="animate-spin" /> : <Navigation size={14} />}
                </button>
                {onOpenMapToCustomise && (
                  <button
                    type="button"
                    onClick={() => {
                      onOpenMapToCustomise();
                      onClose();
                    }}
                    className="px-2.5 py-1.5 bg-[#0B2447] text-white rounded-xl text-[10px] font-bold"
                  >
                    Pin Map
                  </button>
                )}
              </div>
            </div>

            {/* Payment Options Section (Hidden for Community Volunteers) */}
            {!isVolunteerWorker && (
              <div className="space-y-3 pt-1">
                <h4 className="text-sm font-extrabold text-slate-900 px-0.5">
                  Payment options
                </h4>

                <div className="grid grid-cols-3 gap-3">
                  {/* Option 1: UPI */}
                  <div className="flex flex-col items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('upi')}
                      className={`w-full h-24 bg-white rounded-2xl border-2 flex flex-col items-center justify-center gap-1.5 p-2 shadow-sm transition-all ${
                        paymentMethod === 'upi'
                          ? 'border-[#116D6E] ring-2 ring-teal-500/20'
                          : 'border-slate-200/90 hover:border-slate-300'
                      }`}
                    >
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-500 via-white to-emerald-600 p-0.5 shadow-xs flex items-center justify-center border border-slate-200">
                        <div className="w-full h-full bg-white rounded-[10px] flex items-center justify-center font-black text-[11px] text-slate-900 tracking-tighter">
                          UPI
                        </div>
                      </div>
                      <span className="text-xs font-bold text-slate-900">UPI</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('upi')}
                      className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all ${
                        paymentMethod === 'upi' ? 'border-[#116D6E]' : 'border-slate-400'
                      }`}
                    >
                      {paymentMethod === 'upi' && <div className="w-2.5 h-2.5 rounded-full bg-[#116D6E]" />}
                    </button>
                  </div>

                  {/* Option 2: Credit Card */}
                  <div className="flex flex-col items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('card')}
                      className={`w-full h-24 bg-white rounded-2xl border-2 flex flex-col items-center justify-center gap-1.5 p-2 shadow-sm transition-all ${
                        paymentMethod === 'card'
                          ? 'border-[#116D6E] ring-2 ring-teal-500/20'
                          : 'border-slate-200/90 hover:border-slate-300'
                      }`}
                    >
                      <div className="w-10 h-10 rounded-xl bg-slate-100 text-[#0B2447] flex items-center justify-center">
                        <CreditCard size={22} />
                      </div>
                      <span className="text-xs font-bold text-slate-900 text-center leading-tight">Credit Card</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('card')}
                      className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all ${
                        paymentMethod === 'card' ? 'border-[#116D6E]' : 'border-slate-400'
                      }`}
                    >
                      {paymentMethod === 'card' && <div className="w-2.5 h-2.5 rounded-full bg-[#116D6E]" />}
                    </button>
                  </div>

                  {/* Option 3: Cash on Delivery */}
                  <div className="flex flex-col items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('cash')}
                      className={`w-full h-24 bg-white rounded-2xl border-2 flex flex-col items-center justify-center gap-1.5 p-2 shadow-sm transition-all ${
                        paymentMethod === 'cash'
                          ? 'border-[#116D6E] ring-2 ring-teal-500/20'
                          : 'border-slate-200/90 hover:border-slate-300'
                      }`}
                    >
                      <div className="w-10 h-10 rounded-xl bg-emerald-50 text-[#116D6E] flex items-center justify-center">
                        <Banknote size={22} />
                      </div>
                      <span className="text-[11px] font-bold text-slate-900 text-center leading-tight">
                        Cash on Delivery
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('cash')}
                      className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all ${
                        paymentMethod === 'cash' ? 'border-[#116D6E]' : 'border-slate-400'
                      }`}
                    >
                      {paymentMethod === 'cash' && <div className="w-2.5 h-2.5 rounded-full bg-[#116D6E]" />}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Confirm & Pay Pill CTA Button */}
            <div data-no-translate="true" className="notranslate pt-2">
              <button
                type="button"
                onClick={handleConfirmAndProceed}
                className="w-full py-4 bg-[#116D6E] hover:bg-[#0d5657] text-white rounded-full font-bold text-base shadow-lg shadow-teal-900/20 active:scale-[0.99] transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <span key={`cta-${finalPrice}-${paymentMethod}`}>
                  {isVolunteerWorker
                    ? 'Confirm Volunteer Request (Free)'
                    : finalPrice === 0
                    ? 'Confirm Booking (₹0 Payable)'
                    : paymentMethod === 'cash'
                    ? `Confirm Booking (Pay ₹${finalPrice.toLocaleString('en-IN')} Later)`
                    : `Confirm & Pay ₹${finalPrice.toLocaleString('en-IN')}`}
                </span>
              </button>
            </div>
          </div>

          {/* Bottom Navigation Bar matching Screenshot 1 */}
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
              className="flex flex-col items-center gap-1 hover:text-slate-800 cursor-pointer"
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
      </div>

      {/* Coupon Corner Modal */}
      <CouponCornerModal
        isOpen={isCouponCornerOpen}
        onClose={() => setIsCouponCornerOpen(false)}
        onApplyCoupon={(c) => {
          setIsCouponCornerOpen(false);
          setShowCouponInput(true);
          handleApplyCoupon(c);
        }}
        appliedCouponCode={appliedCoupon?.code}
        orderAmount={activeRate}
      />

      {/* Server-Verified / Sandbox Gateway Modal */}
      <UpiPaymentModal
        isOpen={isUpiModalOpen}
        onClose={() => setIsUpiModalOpen(false)}
        amount={finalPrice}
        serviceTitle={serviceSubtitle}
        workerName={worker.name}
        paymentPurpose="booking_fee"
        convenienceFeeInr={effectiveConvenienceFee}
        allowCashOnDelivery={true}
        initialPaymentType={paymentMethod}
        onPaymentSuccess={(details) => {
          finalizeBooking(details.method, details.status, details.transactionId);
        }}
      />
    </>
  );
};

export default InstantBookingModal;
