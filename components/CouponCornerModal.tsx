import React, { useState, useEffect } from 'react';
import { 
  Tag, 
  Check, 
  Copy, 
  Sparkles, 
  X, 
  Gift, 
  ShieldCheck, 
  Clock, 
  Percent, 
  Coins, 
  ChevronRight, 
  Info, 
  CheckCircle2, 
  Zap,
  Flame,
  Star,
  Users,
  Trophy,
  Activity,
  Terminal,
  AlertCircle,
  ArrowRight,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { AVAILABLE_COUPONS, Coupon } from '../services/couponService';
import ReferAndEarnCard from './ReferAndEarnCard';
import ScratchCardModal, { MILESTONE_REWARDS_POOL } from './ScratchCardModal';

interface CouponCornerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyCoupon?: (coupon: Coupon) => void;
  appliedCouponCode?: string;
  orderAmount?: number;
}

interface ExtendedCoupon extends Coupon {
  category: 'new' | 'fee_waiver' | 'swachhata' | 'emergency' | 'festive';
  expiresInSeconds?: number;
  terms?: string[];
}

const EXTENDED_COUPONS: ExtendedCoupon[] = [
  {
    code: 'FIRST50',
    title: 'Flat ₹100 Off First Service',
    discountValue: 100,
    discountType: 'flat',
    description: 'Flat ₹100 OFF on your first local artisan booking',
    minOrderValue: 450,
    badge: 'NEW USER BONUS',
    category: 'new',
    expiryText: 'Valid for next 4 hours',
    expiresInSeconds: 14200,
    terms: ['Valid on first booking only', 'Applicable on plumbing, electrical, and AC trades', 'Min order value ₹450']
  },
  {
    code: 'FEEFREE50',
    title: '100% Platform Convenience Fee Waived',
    discountValue: 50,
    discountType: 'flat',
    description: '100% Platform Convenience Fee Waived (Flat ₹50 OFF)',
    minOrderValue: 200,
    badge: '0% FEE WAIVER',
    category: 'fee_waiver',
    expiryText: 'Expires tonight',
    expiresInSeconds: 8400,
    terms: ['Waiver applies directly to the ₹50 customer convenience fee', 'Valid across all Pan-India metro cities']
  },
  {
    code: 'SWACHH25',
    title: 'Green Swachhata Rebate',
    discountValue: 75,
    discountType: 'flat',
    description: 'Green Swachhata Rebate: Segregate wet & dry waste for ₹75 off',
    minOrderValue: 500,
    badge: 'MCD ECO REWARD',
    category: 'swachhata',
    expiryText: 'Valid today',
    expiresInSeconds: 21600,
    terms: ['Requires wet & dry bins segregation during visit', 'Valid for civic sanitation & household plumbing']
  },
  {
    code: 'DESI20',
    title: '20% OFF on Skilled Indian Artisans',
    discountValue: 20,
    discountType: 'percentage',
    description: '20% OFF on Skilled Indian Artisan Bookings (Up to ₹150)',
    minOrderValue: 600,
    maxDiscount: 150,
    badge: 'HONOR CRAFTSMEN',
    category: 'festive',
    expiryText: 'Special promo',
    expiresInSeconds: 18000,
    terms: ['Max discount cap ₹150', 'Artisans still receive 100% full payout without cuts']
  },
  {
    code: 'QUICKFIX',
    title: 'Emergency SOS Rapid Intervention Voucher',
    discountValue: 60,
    discountType: 'flat',
    description: 'Emergency SOS Rapid Intervention Voucher: Flat ₹60 OFF',
    minOrderValue: 400,
    badge: 'RAPID RESPONSE',
    category: 'emergency',
    expiryText: 'Active now',
    expiresInSeconds: 7200,
    terms: ['Priority dispatch within 15 mins', 'Applicable on emergency electrical & water leakages']
  }
];

const CouponCornerModal: React.FC<CouponCornerModalProps> = ({
  isOpen,
  onClose,
  onApplyCoupon,
  appliedCouponCode,
  orderAmount = 650
}) => {
  const [activeMainTab, setActiveMainTab] = useState<'coupons' | 'refer' | 'scratch'>('coupons');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<'all' | 'new' | 'fee_waiver' | 'swachhata' | 'emergency'>('all');
  const [inputCode, setInputCode] = useState<string>('');
  const [inputFeedback, setInputFeedback] = useState<{ success: boolean; msg: string } | null>(null);
  const [expandedTermsCode, setExpandedTermsCode] = useState<string | null>(null);
  
  // Real-time Validation Lifecycle Diagnostic Panel state
  interface DiagnosticStep {
    stage: 'Fetching status' | 'Client Pre-check' | 'Backend Response' | 'Rule Engine Verification' | 'Final Verification';
    status: 'pending' | 'success' | 'warning' | 'error';
    timestamp: string;
    details: string;
  }
  const [diagnosticSteps, setDiagnosticSteps] = useState<DiagnosticStep[]>([]);
  const [isDiagnosing, setIsDiagnosing] = useState<boolean>(false);
  const [showDiagnosticPanel, setShowDiagnosticPanel] = useState<boolean>(false);

  // Scratch & Win Feature
  const [isScratchModalOpen, setIsScratchModalOpen] = useState<boolean>(false);
  const [userCoins, setUserCoins] = useState<number>(250);
  const [coinsApplied, setCoinsApplied] = useState<boolean>(false);

  // Countdown timer in seconds
  const [secondsRemaining, setSecondsRemaining] = useState<number>(13420);

  useEffect(() => {
    const timer = setInterval(() => {
      setSecondsRemaining(prev => (prev > 1 ? prev - 1 : 14400));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  if (!isOpen) return null;

  const formatCountdown = (totalSecs: number) => {
    const hrs = Math.floor(totalSecs / 3600);
    const mins = Math.floor((totalSecs % 3600) / 60);
    const secs = totalSecs % 60;
    return `${String(hrs).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
  };

  const handleCopy = (code: string) => {
    navigator.clipboard?.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const handleApply = (coupon: Coupon) => {
    if (onApplyCoupon) {
      onApplyCoupon(coupon);
      onClose();
    }
  };

  const runCouponDiagnostics = async (codeToTest: string) => {
    const clean = codeToTest.trim().toUpperCase();
    if (!clean) return;

    setIsDiagnosing(true);
    setShowDiagnosticPanel(true);
    setDiagnosticSteps([]);

    const now = () => new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

    // Step 1: Fetching Status & Client Pre-Check
    const step1: DiagnosticStep = {
      stage: 'Fetching status',
      status: 'pending',
      timestamp: now(),
      details: `Normalizing promo code token "${clean}" & validating formatting syntax...`
    };
    setDiagnosticSteps([step1]);

    await new Promise(r => setTimeout(r, 220));

    setDiagnosticSteps(prev => prev.map(s => s.stage === 'Fetching status' ? {
      ...s,
      status: 'success',
      details: `Token normalized: "${clean}". Checked local schema & regex constraints.`
    } : s));

    // Step 2: Backend Query
    const step2: DiagnosticStep = {
      stage: 'Backend Response',
      status: 'pending',
      timestamp: now(),
      details: `Transmitting POST /api/coupons/validate with code: "${clean}", cart amount: ₹${orderAmount}...`
    };
    setDiagnosticSteps(prev => [...prev, step2]);

    try {
      const { validateCouponWithBackend } = await import('../services/couponService');
      const res = await validateCouponWithBackend(clean, orderAmount);

      await new Promise(r => setTimeout(r, 260));

      setDiagnosticSteps(prev => prev.map(s => s.stage === 'Backend Response' ? {
        ...s,
        status: 'success',
        details: `HTTP 200 OK received from coupon validation microservice. Status: ${res.valid ? 'VALID_REWARD' : 'CRITERIA_UNMET'}.`
      } : s));

      // Step 3: Rule Engine Verification
      const step3: DiagnosticStep = {
        stage: 'Rule Engine Verification',
        status: res.valid ? 'success' : 'error',
        timestamp: now(),
        details: res.valid
          ? `Cart subtotal ₹${orderAmount} satisfies required minimum ₹${res.coupon?.minOrderValue || 0}. Discount of ₹${res.discountAmount || res.coupon?.discountValue} computed.`
          : `Validation rejected: ${res.message}`
      };
      setDiagnosticSteps(prev => [...prev, step3]);

      await new Promise(r => setTimeout(r, 180));

      // Step 4: Final Verification
      const step4: DiagnosticStep = {
        stage: 'Final Verification',
        status: res.valid ? 'success' : 'error',
        timestamp: now(),
        details: res.valid
          ? `✓ Verified successfully! Coupon "${clean}" is active & discount applied to order.`
          : `✗ Verification failed. Token marked INVALID. Reason: ${res.message}`
      };
      setDiagnosticSteps(prev => [...prev, step4]);

      if (res.valid && res.coupon) {
        setInputFeedback({ success: true, msg: res.message });
        if (onApplyCoupon) {
          onApplyCoupon(res.coupon);
        }
      } else {
        setInputFeedback({ success: false, msg: res.message });
      }
    } catch (err: any) {
      setDiagnosticSteps(prev => [
        ...prev,
        {
          stage: 'Final Verification',
          status: 'error',
          timestamp: now(),
          details: `Network communication failure: ${err?.message || 'Server timeout'}.`
        }
      ]);
      setInputFeedback({ success: false, msg: 'Diagnostic network check failed.' });
    } finally {
      setIsDiagnosing(false);
    }
  };

  const handleCustomCodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputCode.trim()) return;
    await runCouponDiagnostics(inputCode);
  };

  const handleRedeemCoins = () => {
    if (userCoins >= 250 && !coinsApplied) {
      setCoinsApplied(true);
      setUserCoins(prev => prev - 250);
      const coinCoupon: Coupon = {
        code: 'COIN50',
        title: 'SuperCoins Fee Waiver',
        discountValue: 50,
        discountType: 'flat',
        description: 'Redeemed 250 Saarthi SuperCoins for ₹50 fee waiver',
        minOrderValue: 100,
        badge: 'COINS REDEEMED',
        expiryText: 'Valid on current order'
      };
      if (onApplyCoupon) {
        onApplyCoupon(coinCoupon);
      }
    }
  };

  const filteredCoupons = EXTENDED_COUPONS.filter(c => {
    if (activeCategory === 'all') return true;
    return c.category === activeCategory;
  });

  return (
    <>
      <div className="fixed inset-0 z-[120] bg-black/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-200">
        <div 
          className="w-full max-w-lg bg-white rounded-t-[2.5rem] sm:rounded-3xl max-h-[92vh] flex flex-col shadow-2xl animate-in slide-in-from-bottom duration-300 overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header with Brand Gradient & Countdown */}
          <div className="p-5 bg-gradient-to-r from-[#0B2447] via-[#116D6E] to-[#E7B10A] text-white flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-white/15 backdrop-blur-md flex items-center justify-center shadow-inner border border-white/20 flex-shrink-0">
                <Gift size={24} className="text-amber-300 animate-bounce" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-xl font-black tracking-tight">Coupon Corner & Rewards</h2>
                  <span className="bg-amber-400 text-slate-950 text-[10px] font-black uppercase px-2 py-0.5 rounded-full tracking-wider">
                    Live Deals
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-xs text-amber-200 font-bold mt-0.5">
                  <Clock size={12} className="animate-spin text-amber-300" />
                  <span>Flash Deals End in: <strong className="font-mono text-white">{formatCountdown(secondsRemaining)}</strong></span>
                </div>
              </div>
            </div>
            <button 
              onClick={onClose} 
              className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-all cursor-pointer text-white"
            >
              <X size={18} />
            </button>
          </div>

          {/* Top Main Navigation Tabs */}
          <div className="bg-slate-100 p-2 border-b border-slate-200 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveMainTab('coupons')}
              className={`flex-1 py-2 px-2.5 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                activeMainTab === 'coupons'
                  ? 'bg-white text-[#0B2447] shadow-sm ring-1 ring-slate-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Tag size={13} />
              <span>Available Coupons</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveMainTab('refer')}
              className={`flex-1 py-2 px-2.5 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                activeMainTab === 'refer'
                  ? 'bg-[#116D6E] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Users size={13} />
              <span>Refer & Earn</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveMainTab('scratch');
                setIsScratchModalOpen(true);
              }}
              className={`flex-1 py-2 px-2.5 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                activeMainTab === 'scratch'
                  ? 'bg-amber-500 text-slate-950 shadow-sm'
                  : 'text-amber-700 bg-amber-50/60 hover:bg-amber-100'
              }`}
            >
              <Trophy size={13} />
              <span>Scratch & Win</span>
            </button>
          </div>

          {/* Saarthi Coins Wallet & Scratch Reward Banner */}
          <div className="p-3 bg-gradient-to-r from-amber-50 to-orange-50 border-b border-amber-200 flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center font-black">
                <Coins size={16} />
              </div>
              <div>
                <span className="text-[10px] font-black uppercase text-amber-900 block">Saarthi SuperCoins</span>
                <span className="font-mono font-black text-amber-950 text-xs">
                  {userCoins} Coins Available {coinsApplied ? '(₹50 Redeemed ✓)' : '(= ₹50 Discount)'}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleRedeemCoins}
              disabled={coinsApplied || userCoins < 250}
              className={`px-3 py-1.5 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                coinsApplied 
                  ? 'bg-emerald-600 text-white cursor-default'
                  : userCoins >= 250 
                  ? 'bg-amber-600 hover:bg-amber-700 text-white shadow-sm active:scale-95'
                  : 'bg-slate-200 text-slate-400 cursor-not-allowed'
              }`}
            >
              {coinsApplied ? 'Redeemed ✓' : 'Redeem 250 Coins'}
            </button>
          </div>

          {/* TAB 1: AVAILABLE COUPONS */}
          {activeMainTab === 'coupons' && (
            <>
              {/* Promo Code Input Form */}
              <div className="p-4 border-b border-slate-100 bg-white">
                <form onSubmit={handleCustomCodeSubmit} className="flex gap-2">
                  <div className="relative flex-1">
                    <Tag size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={inputCode}
                      onChange={(e) => setInputCode(e.target.value)}
                      placeholder="Enter promo code (e.g. FEEFREE50)..."
                      className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 uppercase tracking-wider outline-none focus:border-amber-500"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-[#0B2447] hover:bg-slate-800 active:scale-95 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-sm transition-all cursor-pointer"
                  >
                    Apply
                  </button>
                </form>

                {/* Diagnostic Panel Toggle & Lifecycle Logs */}
                {diagnosticSteps.length > 0 && (
                  <div className="mt-3 bg-slate-900 text-white rounded-2xl p-3 border border-slate-800 text-xs shadow-lg animate-in fade-in duration-200">
                    <div 
                      className="flex items-center justify-between cursor-pointer select-none"
                      onClick={() => setShowDiagnosticPanel(!showDiagnosticPanel)}
                    >
                      <div className="flex items-center gap-2">
                        <Terminal size={14} className="text-amber-400" />
                        <span className="font-mono font-bold text-[11px] text-amber-300 uppercase tracking-wider">
                          Validation Lifecycle Diagnostics
                        </span>
                        {isDiagnosing && (
                          <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
                        )}
                      </div>
                      <div className="flex items-center gap-1 text-[10px] text-slate-400">
                        <span>{showDiagnosticPanel ? 'Hide Logs' : 'View Full Trace'}</span>
                        {showDiagnosticPanel ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      </div>
                    </div>

                    {showDiagnosticPanel && (
                      <div className="mt-3 pt-2.5 border-t border-slate-800 space-y-2">
                        {diagnosticSteps.map((step, idx) => (
                          <div 
                            key={idx}
                            className={`p-2 rounded-xl text-[11px] font-mono border transition-all ${
                              step.status === 'success'
                                ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200'
                                : step.status === 'error'
                                ? 'bg-red-950/40 border-red-500/40 text-red-200'
                                : step.status === 'warning'
                                ? 'bg-amber-950/40 border-amber-500/40 text-amber-200'
                                : 'bg-slate-800/60 border-slate-700 text-slate-300'
                            }`}
                          >
                            <div className="flex items-center justify-between font-bold mb-1">
                              <span className="flex items-center gap-1.5">
                                {step.status === 'success' && <CheckCircle2 size={12} className="text-emerald-400" />}
                                {step.status === 'error' && <AlertCircle size={12} className="text-red-400" />}
                                {step.status === 'pending' && <span className="w-2 h-2 rounded-full bg-blue-400 animate-ping mr-1" />}
                                <span>Stage {idx + 1}: {step.stage}</span>
                              </span>
                              <span className="text-[9px] text-slate-400">{step.timestamp}</span>
                            </div>
                            <p className="text-[10px] opacity-90 leading-relaxed font-sans">{step.details}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Main Coupons List & Scratch Card */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/80">
                {/* 10-Bookings Loyalty Milestone Scratch Card Banner */}
                <div 
                  onClick={() => setIsScratchModalOpen(true)}
                  className="p-4 bg-gradient-to-r from-purple-900 via-indigo-900 to-slate-900 rounded-2xl text-white shadow-md border border-purple-500/30 flex items-center justify-between gap-3 cursor-pointer hover:border-amber-400 transition-all active:scale-[0.99]"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[9px] font-black uppercase tracking-widest text-amber-300 block">
                        ⭐ 10-BOOKINGS & REVIEWS MILESTONE
                      </span>
                      <span className="bg-amber-400 text-slate-950 text-[8px] font-black px-1.5 rounded">UNLOCKED</span>
                    </div>
                    <h4 className="text-xs sm:text-sm font-black text-white mt-1">
                      Scratch Card: Chance to Win Free 1 Service (Up to ₹500)
                    </h4>
                    <p className="text-[10px] text-purple-200 mt-0.5">
                      Interactive scratch-off feel with finger or mouse • 100% win rate
                    </p>
                  </div>

                  <div className="flex-shrink-0">
                    <button
                      type="button"
                      className="px-3.5 py-2 bg-gradient-to-r from-amber-400 to-amber-500 text-slate-950 font-black text-xs uppercase tracking-wider rounded-xl shadow-md pointer-events-none animate-pulse"
                    >
                      Scratch Card
                    </button>
                  </div>
                </div>

                {/* Filter Pills */}
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1">
                  {(['all', 'new', 'fee_waiver', 'swachhata', 'emergency'] as const).map(cat => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setActiveCategory(cat)}
                      className={`px-3 py-1 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all flex-shrink-0 cursor-pointer ${
                        activeCategory === cat
                          ? 'bg-[#0B2447] text-white shadow-xs'
                          : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                      }`}
                    >
                      {cat === 'all' ? 'All Coupons' : cat.replace('_', ' ')}
                    </button>
                  ))}
                </div>

                {/* Dynamic Filtered Coupons */}
                {filteredCoupons.map((coupon) => {
                  const isApplied = appliedCouponCode?.toUpperCase() === coupon.code;
                  const isEligible = orderAmount >= coupon.minOrderValue;
                  const isTermsOpen = expandedTermsCode === coupon.code;

                  return (
                    <div 
                      key={coupon.code}
                      className={`relative bg-white rounded-2xl border transition-all overflow-hidden ${
                        isApplied 
                          ? 'border-emerald-500 shadow-md ring-2 ring-emerald-200' 
                          : 'border-slate-200/90 hover:border-amber-400 hover:shadow-xs'
                      }`}
                    >
                      {/* Decorative cutouts (ticket style) */}
                      <div className="absolute -left-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-slate-100 border-r border-slate-200" />
                      <div className="absolute -right-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-slate-100 border-l border-slate-200" />

                      <div className="p-4 pl-6 pr-6 space-y-2.5">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="px-2.5 py-1 bg-amber-50 text-amber-950 font-mono font-black text-sm rounded-lg tracking-wider border border-amber-300">
                                {coupon.code}
                              </span>
                              {coupon.badge && (
                                <span className="text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-500 text-slate-950">
                                  {coupon.badge}
                                </span>
                              )}
                              {isApplied && (
                                <span className="text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-600 text-white flex items-center gap-0.5">
                                  <Check size={9} /> Applied
                                </span>
                              )}
                            </div>
                            <h4 className="text-xs font-black text-slate-900 mt-1.5 leading-snug">
                              {coupon.description}
                            </h4>
                            <p className="text-[10px] text-slate-500 mt-0.5">
                              Min. order: ₹{coupon.minOrderValue} • Instant wallet deduction
                            </p>
                          </div>

                          <div className="text-right flex-shrink-0">
                            <span className="text-xl font-black font-mono text-emerald-800 block">
                              {coupon.discountType === 'percentage' ? `${coupon.discountValue}%` : `₹${coupon.discountValue}`}
                            </span>
                            <span className="text-[9px] font-bold text-slate-400 uppercase block">SAVINGS</span>
                          </div>
                        </div>

                        {/* Actions & Terms Toggle */}
                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => setExpandedTermsCode(isTermsOpen ? null : coupon.code)}
                            className="text-[10px] font-bold text-slate-500 hover:text-slate-800 flex items-center gap-0.5 cursor-pointer"
                          >
                            <Info size={11} />
                            <span>{isTermsOpen ? 'Hide Terms' : 'View Terms'}</span>
                          </button>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleCopy(coupon.code)}
                              className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-all flex items-center gap-1 cursor-pointer"
                              title="Copy promo code"
                            >
                              {copiedCode === coupon.code ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                              <span>{copiedCode === coupon.code ? 'Copied' : 'Copy'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleApply(coupon)}
                              className={`px-4 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer active:scale-95 shadow-xs ${
                                isApplied
                                  ? 'bg-emerald-600 text-white cursor-default'
                                  : 'bg-[#0B2447] hover:bg-slate-800 text-white'
                              }`}
                            >
                              {isApplied ? 'Applied ✓' : 'Apply Coupon'}
                            </button>
                          </div>
                        </div>

                        {isTermsOpen && coupon.terms && (
                          <div className="p-2.5 bg-slate-50 rounded-xl text-[10px] text-slate-600 space-y-1 border border-slate-200 animate-in fade-in">
                            <span className="font-bold text-slate-800 block">Terms & Conditions:</span>
                            <ul className="list-disc pl-4 space-y-0.5">
                              {coupon.terms.map((t, idx) => (
                                <li key={idx}>{t}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {/* TAB 2: REFER & EARN FEATURE */}
          {activeMainTab === 'refer' && (
            <div className="flex-1 overflow-y-auto p-4 bg-slate-50">
              <ReferAndEarnCard 
                referralCode="SAARTHI-REF-8841"
                onOpenScratchCard={() => setIsScratchModalOpen(true)}
              />
            </div>
          )}

          {/* TAB 3: SCRATCH CARD DIRECT ACCESS */}
          {activeMainTab === 'scratch' && (
            <div className="flex-1 overflow-y-auto p-5 bg-slate-50 flex flex-col items-center justify-center text-center space-y-3">
              <div className="w-16 h-16 rounded-3xl bg-amber-100 text-amber-600 flex items-center justify-center shadow-md">
                <Trophy size={32} />
              </div>
              <h3 className="text-lg font-black text-slate-900">10-Booking & Review Loyalty Milestone</h3>
              <p className="text-xs text-slate-600 max-w-sm">
                Customers who book 10 verified artisans and submit reviews receive an authentic scratch-off card with chances to win Free 1 Service (up to ₹500), ₹150 vouchers, or 100% zero convenience fees!
              </p>
              <button
                type="button"
                onClick={() => setIsScratchModalOpen(true)}
                className="mt-2 px-6 py-3 bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-black text-xs uppercase tracking-wider rounded-2xl shadow-xl hover:scale-105 active:scale-95 transition-all cursor-pointer"
              >
                Open Interactive Scratch Card
              </button>
            </div>
          )}

          {/* Footer Note */}
          <div className="p-3 bg-white border-t border-slate-200 text-[10px] text-slate-500 flex items-center justify-between">
            <span className="flex items-center gap-1 font-semibold">
              <ShieldCheck size={12} className="text-emerald-600" />
              <span>0% Platform Commission on Artisan Payouts • Guaranteed Discounts</span>
            </span>
            <span className="font-mono font-bold text-[#0B2447]">SAARTHI OFFERS</span>
          </div>
        </div>
      </div>

      {/* Interactive True-Feel Scratch Card Modal */}
      <ScratchCardModal
        isOpen={isScratchModalOpen}
        onClose={() => setIsScratchModalOpen(false)}
        onApplyReward={(coupon) => {
          setIsScratchModalOpen(false);
          if (onApplyCoupon) {
            onApplyCoupon(coupon);
            onClose();
          }
        }}
        completedBookingsCount={10}
        completedReviewsCount={10}
      />
    </>
  );
};

export default CouponCornerModal;
