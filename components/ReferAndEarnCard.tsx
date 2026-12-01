import React, { useState } from 'react';
import { 
  Users, 
  Copy, 
  Check, 
  Share2, 
  MessageCircle, 
  Gift, 
  Sparkles, 
  Coins, 
  Trophy, 
  CheckCircle2, 
  ArrowRight,
  ShieldCheck,
  Zap
} from 'lucide-react';

interface ReferAndEarnCardProps {
  referralCode?: string;
  userName?: string;
  onOpenScratchCard?: () => void;
  className?: string;
}

export const ReferAndEarnCard: React.FC<ReferAndEarnCardProps> = ({
  referralCode = 'SAARTHI-REF-8841',
  userName = 'Customer',
  onOpenScratchCard,
  className = ''
}) => {
  const [copied, setCopied] = useState(false);
  const [stats, setStats] = useState({
    friendsInvited: 5,
    successfulBookings: 3,
    coinsEarned: 750,
    scratchCardsUnlocked: 3
  });

  const shareText = `Hey! I use Saarthi to book verified local electricians, plumbers, and AC repair pros directly with 0% commission. Use my invite code ${referralCode} to get flat ₹100 OFF your first service! ${window.location.origin}/#invite=${referralCode}`;

  const handleCopyCode = () => {
    navigator.clipboard?.writeText(referralCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleWhatsAppShare = () => {
    const waUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(shareText)}`;
    window.open(waUrl, '_blank');
  };

  const handleNativeShare = async () => {
    if (navigator.share && navigator.canShare) {
      try {
        await navigator.share({
          title: 'Join Saarthi - Verified Local Artisans with 0% Commission',
          text: shareText,
          url: `${window.location.origin}/#invite=${referralCode}`
        });
        return;
      } catch (err: any) {
        if (err.name === 'AbortError') return;
      }
    }
    handleCopyCode();
  };

  return (
    <div className={`bg-gradient-to-br from-[#0B2447] via-[#0F355C] to-[#116D6E] text-white rounded-3xl p-5 shadow-xl border border-teal-500/30 space-y-4 ${className}`}>
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center font-black shadow-lg flex-shrink-0">
            <Users size={24} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-black text-base sm:text-lg tracking-tight">Refer & Earn Real Rewards</h3>
              <span className="bg-amber-400 text-slate-950 text-[9px] font-black uppercase px-2 py-0.5 rounded-full">
                Win Scratch Cards
              </span>
            </div>
            <p className="text-xs text-teal-200 mt-0.5">
              Friend gets flat ₹100 OFF • You get 250 SuperCoins + a Free Scratch Card!
            </p>
          </div>
        </div>

        {onOpenScratchCard && (
          <button
            type="button"
            onClick={onOpenScratchCard}
            className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 text-slate-950 font-black text-xs uppercase tracking-wider rounded-xl shadow-md cursor-pointer transition-all active:scale-95 flex-shrink-0"
          >
            <Sparkles size={14} />
            <span>Scratch Card ({stats.scratchCardsUnlocked})</span>
          </button>
        )}
      </div>

      {/* Referral Code Box */}
      <div className="bg-white/10 backdrop-blur-md p-3.5 rounded-2xl border border-white/20 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="text-center sm:text-left">
          <span className="text-[10px] font-black uppercase text-amber-300 tracking-widest block">
            Your Exclusive Referral Code
          </span>
          <span className="font-mono font-black text-xl text-white tracking-wider block mt-0.5">
            {referralCode}
          </span>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <button
            type="button"
            onClick={handleCopyCode}
            className="flex-1 sm:flex-none px-3.5 py-2 bg-white/20 hover:bg-white/30 text-white rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 active:scale-95 cursor-pointer"
          >
            {copied ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
            <span>{copied ? 'Code Copied!' : 'Copy Code'}</span>
          </button>

          <button
            type="button"
            onClick={handleWhatsAppShare}
            className="flex-1 sm:flex-none px-3.5 py-2 bg-emerald-500 hover:bg-emerald-400 text-white rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 active:scale-95 cursor-pointer shadow-md"
          >
            <MessageCircle size={14} />
            <span>WhatsApp</span>
          </button>

          <button
            type="button"
            onClick={handleNativeShare}
            className="p-2 bg-white/20 hover:bg-white/30 text-white rounded-xl transition-all cursor-pointer"
            title="Share with Apps"
          >
            <Share2 size={16} />
          </button>
        </div>
      </div>

      {/* Live Earnings Stats */}
      <div className="grid grid-cols-3 gap-2 bg-black/25 backdrop-blur-sm p-3 rounded-2xl border border-white/10 text-center">
        <div>
          <span className="text-[10px] font-bold text-slate-300 block">Invited</span>
          <span className="font-mono font-black text-sm text-white">{stats.friendsInvited} Friends</span>
        </div>
        <div className="border-x border-white/10">
          <span className="text-[10px] font-bold text-slate-300 block">Completed</span>
          <span className="font-mono font-black text-sm text-emerald-300">{stats.successfulBookings} Bookings</span>
        </div>
        <div>
          <span className="text-[10px] font-bold text-slate-300 block">Rewards Won</span>
          <span className="font-mono font-black text-sm text-amber-300">₹{stats.successfulBookings * 100} / 750 Coins</span>
        </div>
      </div>

      {/* 3 Step Flow */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
        <div className="bg-white/5 p-2.5 rounded-xl border border-white/10 flex items-start gap-2">
          <span className="w-5 h-5 rounded-full bg-amber-400 text-slate-950 font-black text-[10px] flex items-center justify-center flex-shrink-0">1</span>
          <div>
            <h5 className="font-black text-[11px] text-white">Share Code</h5>
            <p className="text-[10px] text-slate-300">Share with neighbors & family via WhatsApp or SMS.</p>
          </div>
        </div>

        <div className="bg-white/5 p-2.5 rounded-xl border border-white/10 flex items-start gap-2">
          <span className="w-5 h-5 rounded-full bg-amber-400 text-slate-950 font-black text-[10px] flex items-center justify-center flex-shrink-0">2</span>
          <div>
            <h5 className="font-black text-[11px] text-white">Friend Gets ₹100</h5>
            <p className="text-[10px] text-slate-300">Flat ₹100 discount applied instantly on their first booking.</p>
          </div>
        </div>

        <div className="bg-white/5 p-2.5 rounded-xl border border-white/10 flex items-start gap-2">
          <span className="w-5 h-5 rounded-full bg-amber-400 text-slate-950 font-black text-[10px] flex items-center justify-center flex-shrink-0">3</span>
          <div>
            <h5 className="font-black text-[11px] text-white">You Win Scratch Card</h5>
            <p className="text-[10px] text-slate-300">Win Free 1 Service (up to ₹500), ₹150 vouchers, or 0% fees!</p>
          </div>
        </div>
      </div>

      {onOpenScratchCard && (
        <div className="pt-1 sm:hidden">
          <button
            type="button"
            onClick={onOpenScratchCard}
            className="w-full py-2.5 bg-gradient-to-r from-amber-400 to-amber-500 text-slate-950 font-black text-xs uppercase tracking-wider rounded-xl shadow-md flex items-center justify-center gap-2 cursor-pointer active:scale-95"
          >
            <Sparkles size={15} />
            <span>Open Milestone Scratch Card ({stats.scratchCardsUnlocked} Available)</span>
          </button>
        </div>
      )}
    </div>
  );
};

export default ReferAndEarnCard;
