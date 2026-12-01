import React, { useRef, useState, useEffect } from 'react';
import { 
  Gift, 
  X, 
  Sparkles, 
  Trophy, 
  CheckCircle2, 
  Copy, 
  Percent, 
  RotateCcw, 
  Star,
  Zap,
  Tag,
  ShieldCheck,
  Check
} from 'lucide-react';
import { Coupon } from '../services/couponService';

export interface ScratchRewardItem {
  id: string;
  code: string;
  title: string;
  badge: string;
  description: string;
  discountValue: number;
  discountType: 'flat' | 'percentage';
  minOrderValue: number;
  color: string;
}

export const MILESTONE_REWARDS_POOL: ScratchRewardItem[] = [
  {
    id: 'free-service',
    code: 'FREESERVICE500',
    title: '🎉 FREE 1 SERVICE (Up to ₹500)',
    badge: '10-BOOKING GRAND PRIZE',
    description: '100% Free Labor on your next verified artisan booking (AC, Plumbing, Electrical)',
    discountValue: 500,
    discountType: 'flat',
    minOrderValue: 400,
    color: 'from-amber-500 via-orange-500 to-yellow-400'
  },
  {
    id: 'zero-fee',
    code: 'ZEROFEE3X',
    title: '⚡ 100% ZERO CONVENIENCE FEE',
    badge: 'FEE WAIVER PASS',
    description: 'Zero customer convenience fee (₹50 waived per order) on your next 3 bookings',
    discountValue: 50,
    discountType: 'flat',
    minOrderValue: 200,
    color: 'from-teal-600 to-emerald-500'
  },
  {
    id: 'voucher-150',
    code: 'PROVIP150',
    title: '🎁 ₹150 INSTANT VOUCHER',
    badge: 'EXCLUSIVE LOYALTY CASH',
    description: 'Flat ₹150 OFF on any verified artisan service booking across Pan-India',
    discountValue: 150,
    discountType: 'flat',
    minOrderValue: 450,
    color: 'from-indigo-600 via-purple-600 to-pink-500'
  },
  {
    id: 'voucher-200',
    code: 'CASHBACK200',
    title: '💎 ₹200 WALLET CASHBACK',
    badge: 'SUPER MILESTONE',
    description: 'Flat ₹200 Cashback credited directly to your UPI / Promate Wallet upon job completion',
    discountValue: 200,
    discountType: 'flat',
    minOrderValue: 600,
    color: 'from-blue-600 to-cyan-500'
  }
];

interface ScratchCardModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyReward?: (coupon: Coupon) => void;
  completedBookingsCount?: number;
  completedReviewsCount?: number;
}

export const ScratchCardModal: React.FC<ScratchCardModalProps> = ({
  isOpen,
  onClose,
  onApplyReward,
  completedBookingsCount = 10,
  completedReviewsCount = 10
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isScratching, setIsScratching] = useState(false);
  const [scratchPercent, setScratchPercent] = useState(0);
  const [isFullyRevealed, setIsFullyRevealed] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [rewardIndex, setRewardIndex] = useState(0);
  const [customMilestone, setCustomMilestone] = useState({
    bookings: completedBookingsCount,
    reviews: completedReviewsCount
  });

  const selectedReward = MILESTONE_REWARDS_POOL[rewardIndex];

  // Initialize Canvas Surface with Realistic Metallic Shimmer & Pattern
  const initCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;

    // Reset composite operation
    ctx.globalCompositeOperation = 'source-over';

    // Rich metallic silver-gold foil gradient
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, '#C0C0C0');
    grad.addColorStop(0.2, '#E5E7EB');
    grad.addColorStop(0.4, '#D1D5DB');
    grad.addColorStop(0.6, '#F3F4F6');
    grad.addColorStop(0.8, '#CBD5E1');
    grad.addColorStop(1, '#94A3B8');

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Crosshatch security micro-texture
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
    ctx.lineWidth = 1;
    for (let i = -width; i < width * 2; i += 16) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + height, height);
      ctx.stroke();
    }

    // Border inner glow
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, width - 6, height - 6);

    // Center Emblem & Call to Action text
    ctx.fillStyle = '#0B2447';
    ctx.font = '900 18px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✨ SCRATCH WITH FINGER OR MOUSE ✨', width / 2, height / 2 - 16);

    ctx.fillStyle = '#E65100';
    ctx.font = 'bold 12px Inter, system-ui, sans-serif';
    ctx.fillText('🏆 10 BOOKINGS & REVIEWS MILESTONE PRIZE', width / 2, height / 2 + 10);

    ctx.fillStyle = '#64748B';
    ctx.font = '600 11px Inter, system-ui, sans-serif';
    ctx.fillText('Scratch over 40% to reveal guaranteed reward', width / 2, height / 2 + 30);

    setScratchPercent(0);
    setIsFullyRevealed(false);
  };

  useEffect(() => {
    if (isOpen) {
      // Pick random reward from pool
      const randIdx = Math.floor(Math.random() * MILESTONE_REWARDS_POOL.length);
      setRewardIndex(randIdx);
      setTimeout(() => initCanvas(), 50);
    }
  }, [isOpen]);

  // Scratch Action Handler
  const handleScratch = (clientX: number, clientY: number) => {
    if (isFullyRevealed) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const x = (clientX - rect.left) * (canvas.width / rect.width);
    const y = (clientY - rect.top) * (canvas.height / rect.height);

    // Erase circular foil area with soft feathered edges
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(x, y, 26, 0, Math.PI * 2);
    ctx.fill();

    // Check scratched percentage every ~5 moves to save CPU
    checkScratchPercentage(ctx, canvas.width, canvas.height);
  };

  const checkScratchPercentage = (ctx: CanvasRenderingContext2D, width: number, height: number) => {
    try {
      const imgData = ctx.getImageData(0, 0, width, height);
      const pixels = imgData.data;
      let transparentCount = 0;
      const totalSampled = pixels.length / 16; // sample every 4th pixel for 60fps performance

      for (let i = 3; i < pixels.length; i += 16) {
        if (pixels[i] < 128) {
          transparentCount++;
        }
      }

      const percent = Math.round((transparentCount / totalSampled) * 100);
      setScratchPercent(percent);

      if (percent >= 38 && !isFullyRevealed) {
        setIsFullyRevealed(true);
        // Clear canvas completely once threshold is reached
        ctx.clearRect(0, 0, width, height);

        // Vibrate device if supported
        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          navigator.vibrate?.([150, 80, 250]);
        }
      }
    } catch {
      // ignore security origin in tests
    }
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    setIsScratching(true);
    handleScratch(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isScratching) return;
    handleScratch(e.clientX, e.clientY);
  };

  const handlePointerUp = () => {
    setIsScratching(false);
  };

  const handleCopy = (code: string) => {
    navigator.clipboard?.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2500);
  };

  const handleClaimReward = () => {
    if (onApplyReward && selectedReward) {
      onApplyReward({
        code: selectedReward.code,
        title: selectedReward.title,
        description: selectedReward.description,
        discountValue: selectedReward.discountValue,
        discountType: selectedReward.discountType,
        minOrderValue: selectedReward.minOrderValue,
        badge: selectedReward.badge,
        expiryText: 'Valid for 30 Days'
      });
      onClose();
    }
  };

  const handleResetCard = () => {
    const nextIdx = (rewardIndex + 1) % MILESTONE_REWARDS_POOL.length;
    setRewardIndex(nextIdx);
    initCanvas();
  };

  if (!isOpen) return null;

  const isEligible = customMilestone.bookings >= 10 && customMilestone.reviews >= 10;

  return (
    <div className="fixed inset-0 z-[150] bg-black/75 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div 
        className="w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden border border-slate-200 animate-in zoom-in-95 duration-200 flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 bg-gradient-to-r from-[#0B2447] via-[#116D6E] to-[#E7B10A] text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-md flex items-center justify-center shadow-inner">
              <Trophy size={20} className="text-amber-300 animate-bounce" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h3 className="font-black text-base tracking-tight">Customer Loyalty Milestone</h3>
                <span className="bg-amber-400 text-slate-950 text-[9px] font-black px-1.5 py-0.2 rounded-full uppercase">
                  VIP Club
                </span>
              </div>
              <p className="text-xs text-amber-100 font-semibold mt-0.5">
                10 Bookings + 10 Reviews = Real Scratch Card!
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-all cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Milestone Tracker Progress Bar */}
        <div className="p-4 bg-slate-50 border-b border-slate-200 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-extrabold text-slate-700 flex items-center gap-1.5">
              <Star size={13} className="text-amber-500 fill-amber-500" />
              <span>Milestone Progress</span>
            </span>
            <span className="font-black font-mono text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 text-[11px]">
              {customMilestone.bookings}/10 Bookings • {customMilestone.reviews}/10 Reviews
            </span>
          </div>

          {/* Dual Segment Progress Bars */}
          <div className="grid grid-cols-2 gap-2 text-[10px] font-bold text-slate-600">
            <div>
              <div className="flex justify-between mb-1">
                <span>Bookings ({customMilestone.bookings}/10)</span>
                <span className="text-emerald-700">{Math.min(100, customMilestone.bookings * 10)}%</span>
              </div>
              <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                <div 
                  className="bg-[#116D6E] h-full transition-all duration-300"
                  style={{ width: `${Math.min(100, customMilestone.bookings * 10)}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <span>Reviews ({customMilestone.reviews}/10)</span>
                <span className="text-amber-700">{Math.min(100, customMilestone.reviews * 10)}%</span>
              </div>
              <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                <div 
                  className="bg-amber-500 h-full transition-all duration-300"
                  style={{ width: `${Math.min(100, customMilestone.reviews * 10)}%` }}
                />
              </div>
            </div>
          </div>

          {/* Milestone Quick Toggle for Instant Testing */}
          <div className="flex items-center justify-between pt-1">
            <span className="text-[10px] text-slate-500 font-semibold">
              {isEligible ? '🏆 Milestone Unlocked! Scratch card is ready to play.' : 'Complete 10 bookings and reviews to scratch.'}
            </span>
            <button
              type="button"
              onClick={() => {
                setCustomMilestone(prev => ({
                  bookings: prev.bookings >= 10 ? 8 : 10,
                  reviews: prev.reviews >= 10 ? 8 : 10
                }));
              }}
              className="text-[10px] font-bold text-[#116D6E] hover:underline cursor-pointer"
            >
              [Toggle: {customMilestone.bookings >= 10 ? 'Set 8/10' : 'Set 10/10 Ready'}]
            </button>
          </div>
        </div>

        {/* Scratch Card Interactive Canvas Surface */}
        <div className="p-5 flex-1 flex flex-col items-center justify-center overflow-y-auto">
          <div className="relative w-full max-w-[340px] aspect-[16/10] rounded-2xl overflow-hidden shadow-2xl border-4 border-amber-400 select-none">
            
            {/* UNDERNEATH: The Hidden Prize Card */}
            <div className={`absolute inset-0 bg-gradient-to-br ${selectedReward.color} p-4 text-white flex flex-col justify-between`}>
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-[9px] font-black uppercase tracking-wider bg-black/25 px-2 py-0.5 rounded-full inline-block backdrop-blur-xs">
                    {selectedReward.badge}
                  </span>
                  <h4 className="text-base font-black tracking-tight mt-1 leading-snug drop-shadow-sm">
                    {selectedReward.title}
                  </h4>
                </div>
                <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-md flex items-center justify-center flex-shrink-0">
                  <Gift size={22} className="text-white" />
                </div>
              </div>

              <div className="space-y-1.5 my-1">
                <p className="text-[11px] font-medium text-white/90 leading-tight">
                  {selectedReward.description}
                </p>
                <div className="bg-black/30 backdrop-blur-md px-3 py-1.5 rounded-xl flex items-center justify-between border border-white/20">
                  <span className="font-mono font-black text-sm text-amber-300 tracking-wider">
                    {selectedReward.code}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy(selectedReward.code)}
                    className="text-[10px] font-black bg-white text-slate-900 px-2 py-0.5 rounded-md flex items-center gap-1 active:scale-95 transition-all cursor-pointer"
                  >
                    {copiedCode === selectedReward.code ? <Check size={11} className="text-emerald-600" /> : <Copy size={11} />}
                    <span>{copiedCode === selectedReward.code ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between text-[10px] text-white/80 font-bold border-t border-white/20 pt-1">
                <span>Min Order: ₹{selectedReward.minOrderValue}</span>
                <span>Direct 0% Cut Benefit</span>
              </div>
            </div>

            {/* OVERLAY: Interactive HTML5 Scratch Canvas (True Drag/Touch Feel) */}
            <canvas
              ref={canvasRef}
              width={340}
              height={212}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={handlePointerUp}
              className={`absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing transition-opacity ${
                isFullyRevealed ? 'pointer-events-none opacity-0' : 'opacity-100'
              }`}
              style={{ touchAction: 'none' }}
            />
          </div>

          {/* Scratch Progress Pill */}
          <div className="mt-3 flex items-center gap-2 text-xs font-bold text-slate-600">
            <Sparkles size={14} className="text-amber-500 animate-spin" />
            <span>
              {isFullyRevealed 
                ? '🎉 Revealed 100%! Claim your reward below.'
                : `Scratched: ${scratchPercent}% (Keep scratching...)`}
            </span>
          </div>

          {/* Action Buttons */}
          <div className="mt-4 w-full max-w-[340px] space-y-2">
            <button
              type="button"
              onClick={handleClaimReward}
              disabled={!isFullyRevealed}
              className={`w-full py-3 rounded-2xl font-black text-xs uppercase tracking-wider shadow-lg flex items-center justify-center gap-2 transition-all active:scale-95 cursor-pointer ${
                isFullyRevealed
                  ? 'bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-500 hover:to-teal-600 text-white shadow-emerald-600/30 ring-2 ring-emerald-300'
                  : 'bg-slate-200 text-slate-400 cursor-not-allowed'
              }`}
            >
              <CheckCircle2 size={16} />
              <span>{isFullyRevealed ? 'Claim & Apply to Next Order' : 'Scratch to Unlock'}</span>
            </button>

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleResetCard}
                className="flex-1 py-2 text-[11px] font-bold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer"
              >
                <RotateCcw size={12} />
                <span>Try Another Card</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="py-2 px-3 text-[11px] font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>

        {/* Footer Rules Note */}
        <div className="p-3 bg-amber-50/70 border-t border-amber-200/80 text-[10px] text-amber-950 flex items-center justify-between">
          <span className="flex items-center gap-1 font-semibold">
            <ShieldCheck size={12} className="text-emerald-700" />
            <span>Guaranteed win for 10 verified reviews • 0% Worker cut intact</span>
          </span>
          <span className="font-mono font-bold text-amber-800">VIP LOYALTY</span>
        </div>
      </div>
    </div>
  );
};

export default ScratchCardModal;
