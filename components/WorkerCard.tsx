import React, { useState, useRef, useEffect } from 'react';
import { Worker, Review, BookingRecord } from '../types';
import { 
  Star, 
  ShieldCheck, 
  MapPin, 
  QrCode, 
  Phone, 
  MessageCircle, 
  ChevronDown, 
  ChevronUp, 
  Zap, 
  Instagram, 
  Twitter, 
  Download,
  BadgeCheck,
  Award,
  Image as ImageIcon,
  CheckCircle,
  Plus,
  ExternalLink,
  Sparkles,
  X,
  Bike,
  Tag,
  Share2,
  BarChart2,
  TrendingUp,
  PieChart as PieIcon,
  Users2,
  Clock,
  ArrowUpRight,
  Mic,
  MicOff,
  Volume2
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend
} from 'recharts';
import AddWorkReviewModal from './AddWorkReviewModal';
import DigitalIdentityCard from './DigitalIdentityCard';
import { ShareCredentialModal } from './ShareCredentialModal';
import {
  SharePayload,
  copyToClipboardReliable,
  getSafeWorkerAvatarUrl,
  tryNativeShare
} from '../services/shareService';

export const getTradeBadgeConfig = (skill: string) => {
  const s = skill.toLowerCase();
  if (s.includes('electr') || s.includes('wiring') || s.includes('mcb') || s.includes('light')) {
    return {
      bg: 'bg-blue-50 text-blue-700 border-blue-200 ring-1 ring-blue-500/20',
      dot: 'bg-blue-500',
      label: skill,
      icon: '⚡'
    };
  }
  if (s.includes('plumb') || s.includes('pipe') || s.includes('leak') || s.includes('tap') || s.includes('water')) {
    return {
      bg: 'bg-rose-50 text-rose-700 border-rose-200 ring-1 ring-rose-500/20',
      dot: 'bg-rose-500',
      label: skill,
      icon: '🚰'
    };
  }
  if (s.includes('ac') || s.includes('hvac') || s.includes('cool') || s.includes('refrigerat')) {
    return {
      bg: 'bg-cyan-50 text-cyan-800 border-cyan-200 ring-1 ring-cyan-500/20',
      dot: 'bg-cyan-500',
      label: skill,
      icon: '❄️'
    };
  }
  if (s.includes('carpent') || s.includes('wood') || s.includes('furniture') || s.includes('door') || s.includes('lock')) {
    return {
      bg: 'bg-amber-50 text-amber-800 border-amber-200 ring-1 ring-amber-500/20',
      dot: 'bg-amber-500',
      label: skill,
      icon: '🪚'
    };
  }
  if (s.includes('paint') || s.includes('polish') || s.includes('whitewash')) {
    return {
      bg: 'bg-purple-50 text-purple-700 border-purple-200 ring-1 ring-purple-500/20',
      dot: 'bg-purple-500',
      label: skill,
      icon: '🎨'
    };
  }
  if (s.includes('clean') || s.includes('sanit') || s.includes('housekeep') || s.includes('deep clean')) {
    return {
      bg: 'bg-emerald-50 text-emerald-800 border-emerald-200 ring-1 ring-emerald-500/20',
      dot: 'bg-emerald-500',
      label: skill,
      icon: '✨'
    };
  }
  if (s.includes('mason') || s.includes('brick') || s.includes('tile') || s.includes('civil') || s.includes('cement')) {
    return {
      bg: 'bg-stone-100 text-stone-800 border-stone-300 ring-1 ring-stone-500/20',
      dot: 'bg-stone-500',
      label: skill,
      icon: '🧱'
    };
  }
  if (s.includes('solar') || s.includes('inverter') || s.includes('battery') || s.includes('ev')) {
    return {
      bg: 'bg-yellow-50 text-yellow-900 border-yellow-300 ring-1 ring-yellow-500/20',
      dot: 'bg-yellow-500',
      label: skill,
      icon: '☀️'
    };
  }
  if (s.includes('appliance') || s.includes('motor') || s.includes('ro water') || s.includes('geyser') || s.includes('washing machine')) {
    return {
      bg: 'bg-indigo-50 text-indigo-700 border-indigo-200 ring-1 ring-indigo-500/20',
      dot: 'bg-indigo-500',
      label: skill,
      icon: '⚙️'
    };
  }
  return {
    bg: 'bg-slate-100 text-slate-800 border-slate-200 ring-1 ring-slate-400/20',
    dot: 'bg-slate-500',
    label: skill,
    icon: '🛠️'
  };
};

export interface ProBadgeInfo {
  tier: string;
  badgeLabel: string;
  badgeClass: string;
  pillColor: string;
  icon: string;
  levelDesc: string;
  stars: number;
}

export const getProBadgeInfo = (rating: number): ProBadgeInfo => {
  const r = Number(rating) || 4.5;
  if (r >= 4.8) {
    return {
      tier: 'Elite Master Pro',
      badgeLabel: 'Elite Pro (Top 1%)',
      badgeClass: 'bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 text-slate-950 border-amber-300 ring-2 ring-amber-300/60 shadow-sm shadow-amber-200/50',
      pillColor: 'bg-amber-100 text-amber-900 border-amber-300',
      icon: '👑',
      levelDesc: 'Top 1% Master Artisan • 99% First-Visit Fix SLA',
      stars: 5
    };
  } else if (r >= 4.5) {
    return {
      tier: 'Senior Certified Pro',
      badgeLabel: 'Senior Pro',
      badgeClass: 'bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 text-white border-blue-400 ring-2 ring-blue-300/50 shadow-sm shadow-blue-200/50',
      pillColor: 'bg-blue-100 text-blue-900 border-blue-300',
      icon: '⭐',
      levelDesc: 'Senior Certified Specialist • High Reliability',
      stars: 4
    };
  } else if (r >= 4.0) {
    return {
      tier: 'Verified Field Pro',
      badgeLabel: 'Verified Pro',
      badgeClass: 'bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 text-white border-emerald-400 ring-1 ring-emerald-300 shadow-xs',
      pillColor: 'bg-emerald-100 text-emerald-900 border-emerald-300',
      icon: '🛡️',
      levelDesc: 'Verified Field Craftsperson • Standard Certified',
      stars: 4
    };
  } else {
    return {
      tier: 'Registered Pro',
      badgeLabel: 'Active Pro',
      badgeClass: 'bg-gradient-to-r from-slate-700 to-slate-800 text-white border-slate-600',
      pillColor: 'bg-slate-100 text-slate-800 border-slate-300',
      icon: '🔧',
      levelDesc: 'Aadhaar Verified • Onboarding Specialist',
      stars: 3
    };
  }
};

interface Props {
  worker: Worker;
  compact?: boolean;
  isFullCard?: boolean;
  onCall?: (name: string) => void;
  onChat?: (name: string) => void;
  onBook?: (worker: Worker, options?: { openBargain?: boolean }) => void;
  onQuickBook?: (worker: Worker) => BookingRecord | void;
  onTriggerGoogleAuth?: (worker: Worker) => void;
  onUpdateWorkerReviews?: (workerId: string, review: Review, lastPlace: string, lastPhoto: string) => void;
}

const WorkerCard: React.FC<Props> = ({ 
  worker, 
  compact, 
  isFullCard, 
  onCall, 
  onChat,
  onBook,
  onQuickBook,
  onTriggerGoogleAuth,
  onUpdateWorkerReviews
}) => {
  const [showReviews, setShowReviews] = useState(false);
  const [showAnalytics, setShowAnalytics] = useState(false);
  const [isAddReviewOpen, setIsAddReviewOpen] = useState(false);
  const [showIdentityCard, setShowIdentityCard] = useState(false);
  const [previewPhoto, setPreviewPhoto] = useState<{ url: string; title: string; location: string } | null>(null);
  const [visibleReviewCount, setVisibleReviewCount] = useState<number>(6);
  const [reviewFilter, setReviewFilter] = useState<'all' | '5star' | 'photos'>('all');
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [shareModalPayload, setShareModalPayload] = useState<SharePayload | null>(null);

  const [quickBookPhase, setQuickBookPhase] = useState<'idle' | 'listening' | 'booked' | 'error'>('idle');
  const [quickBookTranscript, setQuickBookTranscript] = useState<string>('');
  const [quickBookStatusMsg, setQuickBookStatusMsg] = useState<string>('');
  const [quickBookRecord, setQuickBookRecord] = useState<BookingRecord | null>(null);
  const quickBookRecRef = useRef<any>(null);

  useEffect(() => {
    return () => {
      try {
        quickBookRecRef.current?.stop();
      } catch {}
    };
  }, []);

  const proBadge = getProBadgeInfo(worker.rating);

  const price = worker.basePrice || (worker.skills.includes('AC Repair') ? 850 : worker.skills.includes('Electrical') ? 600 : 550);
  const isVolunteerWorker = Boolean(worker.isVolunteer || worker.basePrice === 0 || worker.id.startsWith('hygiene-'));

  const stopQuickBookSpeech = () => {
    try {
      quickBookRecRef.current?.stop();
    } catch {}
    quickBookRecRef.current = null;
  };

  const confirmQuickBookingNow = () => {
    stopQuickBookSpeech();
    if (!onQuickBook) return;
    const result = onQuickBook(worker);
    if (result && typeof result === 'object') {
      setQuickBookRecord(result);
    }
    setQuickBookPhase('booked');
    setQuickBookStatusMsg(`Confirmed ${worker.name} directly!`);
    try {
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
        const doneUtter = new SpeechSynthesisUtterance(
          `Booking confirmed with ${worker.name}. Check your dashboard bill.`
        );
        doneUtter.lang = 'en-IN';
        window.speechSynthesis.speak(doneUtter);
      }
    } catch {}
  };

  const cancelQuickBook = () => {
    stopQuickBookSpeech();
    try {
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    } catch {}
    setQuickBookPhase('idle');
    setQuickBookTranscript('');
    setQuickBookStatusMsg('');
  };

  const startQuickBookVoice = () => {
    if (!onQuickBook) return;
    stopQuickBookSpeech();
    setQuickBookTranscript('');
    setQuickBookPhase('listening');
    setQuickBookStatusMsg('Say "Yes", "Confirm", or "Haan book karo"...');

    const promptText = isVolunteerWorker
      ? `Confirm free volunteer request with ${worker.name}? Say Yes or Confirm.`
      : `Quick book ${worker.name} for ${price} rupees? Say Yes or Confirm.`;

    try {
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(promptText);
        utter.lang = 'en-IN';
        utter.rate = 1.02;
        window.speechSynthesis.speak(utter);
      }
    } catch {}

    const SpeechRec =
      typeof window !== 'undefined'
        ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
        : null;

    if (!SpeechRec) {
      setQuickBookPhase('error');
      setQuickBookStatusMsg('Voice recognition unavailable in this browser — tap Confirm Now below.');
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.continuous = false;
      rec.interimResults = true;
      rec.lang = 'en-IN';
      let settled = false;

      rec.onresult = (event: any) => {
        let combined = '';
        let hasFinal = false;
        for (let i = event.resultIndex; i < event.results.length; i++) {
          combined += event.results[i][0]?.transcript || '';
          if (event.results[i].isFinal) hasFinal = true;
        }
        const clean = combined.trim();
        setQuickBookTranscript(clean);
        const lower = clean.toLowerCase();

        if (/\b(yes|yeah|yep|confirm|book|ok|okay|sure|done|haan|han|ji|theek|thik|karo|kar do)\b/i.test(lower)) {
          settled = true;
          confirmQuickBookingNow();
          return;
        }
        if (/\b(no|nope|cancel|stop|nahi|mat|ruko)\b/i.test(lower)) {
          settled = true;
          cancelQuickBook();
          return;
        }
        if (hasFinal && clean) {
          setQuickBookStatusMsg(`Heard "${clean}". Say "Confirm" or tap Confirm Now.`);
        }
      };

      rec.onerror = (ev: any) => {
        if (settled) return;
        setQuickBookPhase('error');
        setQuickBookStatusMsg(
          ev?.error === 'not-allowed'
            ? 'Microphone permission denied — tap Confirm Now to complete Quick Book.'
            : 'Could not hear clearly — tap Retry Mic or Confirm Now.'
        );
      };

      rec.onend = () => {
        if (!settled) {
          quickBookRecRef.current = null;
        }
      };

      quickBookRecRef.current = rec;
      rec.start();
    } catch {
      setQuickBookPhase('error');
      setQuickBookStatusMsg('Microphone unavailable — tap Confirm Now below.');
    }
  };

  const allReviews = worker.reviews || [];
  const fiveStarReviewsCount = allReviews.filter(r => r.rating === 5).length;
  const photoReviewsCount = allReviews.filter(r => !!r.workPhoto).length;

  const isElectrician = worker.skills.some(s => s.toLowerCase().includes('electr'));
  const isPlumber = worker.skills.some(s => s.toLowerCase().includes('plumb'));
  const isAc = worker.skills.some(s => s.toLowerCase().includes('ac'));

  const monthlyEarningsData = [
    { month: 'Oct', gross: 38400, takeHome: 38400, saved: 9600 },
    { month: 'Nov', gross: 42600, takeHome: 42600, saved: 10650 },
    { month: 'Dec', gross: 46900, takeHome: 46900, saved: 11725 },
    { month: 'Jan', gross: 50200, takeHome: 50200, saved: 12550 },
    { month: 'Feb', gross: 53800, takeHome: 53800, saved: 13450 },
    { month: 'Mar', gross: 58500, takeHome: 58500, saved: 14625 },
  ];

  const categoryPopularityData = isElectrician
    ? [
        { name: 'Short Circuit & MCB', value: 42, color: '#2563eb' },
        { name: 'Concealed Wiring', value: 28, color: '#3b82f6' },
        { name: 'Appliance Fitting', value: 18, color: '#60a5fa' },
        { name: 'Safety Earthing', value: 12, color: '#93c5fd' },
      ]
    : isPlumber
    ? [
        { name: 'Pipe Leakage & Valves', value: 44, color: '#e11d48' },
        { name: 'Sanitary Fixtures', value: 26, color: '#f43f5e' },
        { name: 'Tank & Drainage Unclog', value: 18, color: '#fb7185' },
        { name: 'Seepage Treatment', value: 12, color: '#fda4af' },
      ]
    : isAc
    ? [
        { name: 'Gas Refill & Compressor', value: 46, color: '#0891b2' },
        { name: 'Jet Pump Deep Clean', value: 27, color: '#06b6d4' },
        { name: 'PCB & Capacitor', value: 16, color: '#22d3ee' },
        { name: 'Installation / Shift', value: 11, color: '#67e8f9' },
      ]
    : [
        { name: 'Core Repairs', value: 45, color: '#d97706' },
        { name: 'New Installations', value: 30, color: '#f59e0b' },
        { name: 'Emergency Callouts', value: 15, color: '#fbbf24' },
        { name: 'Maintenance', value: 10, color: '#fde68a' },
      ];

  const customerRetentionData = [
    { month: 'Nov', newClients: 22, repeatClients: 14 },
    { month: 'Dec', newClients: 20, repeatClients: 22 },
    { month: 'Jan', newClients: 24, repeatClients: 31 },
    { month: 'Feb', newClients: 19, repeatClients: 38 },
    { month: 'Mar', newClients: 23, repeatClients: 46 },
  ];

  const filteredReviews = allReviews.filter(r => {
    if (reviewFilter === '5star') return r.rating === 5;
    if (reviewFilter === 'photos') return !!r.workPhoto;
    return true;
  });

  const displayedReviews = filteredReviews.slice(0, visibleReviewCount);

  const buildWorkerSharePayload = (): SharePayload => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://saarthi.in';
    const shareUrl = `${origin}/?passport=${encodeURIComponent(worker.id)}#profile/${encodeURIComponent(worker.id)}`;
    return {
      title: `${worker.name} • Verified ${worker.skills[0] || 'Trade'} Specialist`,
      text: `Hire ${worker.name} (${worker.skills.join(', ')}) on Saarthi with 0% platform fee and verified Aadhaar KYC credentials!`,
      url: shareUrl
    };
  };

  const handleNativeShareProfile = async () => {
    const payload = buildWorkerSharePayload();
    const nativeStatus = await tryNativeShare(payload);
    if (nativeStatus === 'shared' || nativeStatus === 'aborted') {
      if (nativeStatus === 'shared') {
        setShareFeedback(`✓ Shared profile of ${worker.name}!`);
        setTimeout(() => setShareFeedback(null), 3500);
      }
      return;
    }

    // Open interactive multi-platform Share Sheet (WhatsApp, X, Telegram, LinkedIn, Email, Instagram, Copy)
    setShareModalPayload(payload);
    const copied = await copyToClipboardReliable(payload.url);
    if (copied) {
      setShareFeedback(`✓ Link copied! Choose any platform below to share ${worker.name}.`);
      setTimeout(() => setShareFeedback(null), 3500);
    }
  };

  const handleCopyInstagramShare = async () => {
    const payload = buildWorkerSharePayload();
    await copyToClipboardReliable(
      `${payload.text}\n\n${payload.url}\n#Saarthi #VerifiedPro #ZeroCommission`
    );
    setShareFeedback('✓ Caption & link copied! Paste directly in your Instagram bio or story.');
    setTimeout(() => setShareFeedback(null), 3500);
  };

  const handleReviewAdded = (review: Review, lastPlace: string, lastPhoto: string) => {
    if (onUpdateWorkerReviews) {
      onUpdateWorkerReviews(worker.id, review, lastPlace, lastPhoto);
    }
  };

  if (isFullCard) {
    return (
      <div className="bg-white rounded-[2.5rem] border-2 border-gray-100 shadow-2xl overflow-hidden relative animate-in zoom-in duration-500 max-w-sm mx-auto">
        {/* Holographic Header */}
        <div className="h-48 bg-gradient-to-br from-blue-700 via-indigo-600 to-purple-800 relative p-8">
          <div className="flex justify-between items-start">
            <div className="text-white">
              <div className="flex items-center gap-2 mb-1">
                <div className="w-6 h-6 bg-white/20 rounded flex items-center justify-center backdrop-blur-sm">
                  <Award size={14} className="text-white" />
                </div>
                <h3 className="font-black text-lg tracking-tighter leading-none">Saarthi</h3>
              </div>
              <p className="text-[7px] font-black uppercase tracking-[0.4em] text-blue-200">National Skills Registry</p>
            </div>
            <div className="bg-white/10 p-2.5 rounded-2xl backdrop-blur-xl border border-white/20 shadow-inner">
               <ShieldCheck size={28} className="text-white" />
            </div>
          </div>

          <div className="absolute bottom-6 left-8 flex items-center gap-2">
             <span className="text-[12px] font-black text-black uppercase tracking-widest bg-white px-4 py-2 rounded-full border border-white shadow-2xl">
               LT-{worker.id}-PRO
             </span>
             <span className="w-2.5 h-2.5 bg-green-400 rounded-full animate-pulse shadow-[0_0_12px_rgba(74,222,128,0.8)]" />
          </div>
        </div>
        
        <div className="px-8 pb-10 -mt-20 text-center relative z-10">
          <div className="relative inline-block">
            <img
              src={worker.photoUrl || getSafeWorkerAvatarUrl(worker.name)}
              onError={(e) => {
                e.currentTarget.src = getSafeWorkerAvatarUrl(worker.name);
              }}
              className="w-36 h-36 rounded-[2.5rem] object-cover mx-auto border-4 border-white shadow-2xl bg-slate-100"
              alt={worker.name}
            />
            <div className="absolute -bottom-2 -right-2 bg-blue-600 text-white p-2 rounded-2xl border-4 border-white shadow-lg">
              <BadgeCheck size={20} />
            </div>
          </div>

          <div className="flex items-center justify-center gap-2 mt-4 flex-wrap">
            <h2 className="text-2xl font-black text-gray-900 tracking-tight">{worker.name}</h2>
            <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider border shadow-sm ${proBadge.badgeClass}`}>
              <span>{proBadge.icon}</span>
              <span>{proBadge.badgeLabel}</span>
            </span>
            {worker.verifiedArtisanBadge && (
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-slate-900 text-amber-300 border border-amber-400/50 shadow-sm">
                <Award size={12} className="text-amber-400" />
                <span>{worker.verifiedArtisanBadge.badgeTier}</span>
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 font-semibold mt-1">
            {proBadge.tier} • {worker.rating}★ Rating ({worker.reviews?.length || 50} Verified Reviews)
          </p>
          <div className="flex items-center justify-center gap-1.5 mt-2 flex-wrap">
            {worker.skills.map((skill, idx) => {
              const badge = getTradeBadgeConfig(skill);
              return (
                <span 
                  key={idx}
                  className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider border shadow-xs ${badge.bg}`}
                >
                  <span className="text-xs">{badge.icon}</span>
                  <span>{badge.label}</span>
                </span>
              );
            })}
          </div>

          {/* Booking Triggers on Full Card */}
          {(onBook || onQuickBook) && (
            <div className="mt-4 space-y-2">
              <div className="flex gap-2">
                {onQuickBook && (
                  <button
                    type="button"
                    onClick={startQuickBookVoice}
                    className="flex-1 py-3.5 bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white rounded-2xl font-black uppercase tracking-wider text-xs shadow-lg transition-all cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <Mic size={14} />
                    <span>Quick Book</span>
                  </button>
                )}
                {onBook && (
                  <button
                    type="button"
                    onClick={() => onBook(worker)}
                    className="flex-1 py-3.5 bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-700 hover:to-teal-800 text-white rounded-2xl font-black uppercase tracking-wider text-xs shadow-lg transition-all cursor-pointer"
                  >
                    Book {worker.name.split(' ')[0]} • ₹{price}
                  </button>
                )}
              </div>
              {quickBookPhase !== 'idle' && (
                <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-left text-xs space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-black text-amber-900 flex items-center gap-1.5">
                      <Volume2 size={13} className="text-orange-600" />
                      <span>{quickBookPhase === 'booked' ? 'Quick Book Confirmed' : 'Voice Quick Book'}</span>
                    </span>
                    <button type="button" onClick={cancelQuickBook} className="text-slate-500 hover:text-slate-800 cursor-pointer">
                      <X size={13} />
                    </button>
                  </div>
                  <p className="text-slate-700 font-medium">{quickBookStatusMsg}</p>
                  {quickBookTranscript && (
                    <p className="text-[11px] font-mono bg-white px-2 py-1 rounded border border-amber-200 text-slate-800">
                      Heard: &ldquo;{quickBookTranscript}&rdquo;
                    </p>
                  )}
                  {quickBookPhase !== 'booked' ? (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={confirmQuickBookingNow}
                        className="flex-1 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-[11px] cursor-pointer"
                      >
                        Confirm Now
                      </button>
                      <button
                        type="button"
                        onClick={startQuickBookVoice}
                        className="px-3 py-1.5 bg-white border border-amber-300 text-amber-900 rounded-xl font-bold text-[11px] cursor-pointer"
                      >
                        Retry Mic
                      </button>
                    </div>
                  ) : quickBookRecord ? (
                    <p className="text-[11px] font-bold text-emerald-700 font-mono">
                      #{quickBookRecord.id} • OTP {quickBookRecord.otpStartCode}
                    </p>
                  ) : null}
                </div>
              )}
            </div>
          )}

          {/* Share */}
          <div className="mt-8 space-y-3">
            <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest">Share Official Credential</p>
            <div className="flex justify-center items-center gap-2.5 flex-wrap">
              <button
                type="button"
                onClick={handleNativeShareProfile}
                className="px-3.5 h-10 bg-blue-600 hover:bg-blue-700 text-white rounded-xl flex items-center justify-center gap-1.5 shadow-md text-xs font-bold active:scale-95 cursor-pointer"
                title="Share Public Profile across WhatsApp, X, Telegram, LinkedIn & More"
              >
                <Share2 size={15} />
                <span>Share Profile</span>
              </button>
              <a
                href={`https://api.whatsapp.com/send?text=${encodeURIComponent(`${buildWorkerSharePayload().text} ${buildWorkerSharePayload().url}`)}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  void copyToClipboardReliable(buildWorkerSharePayload().url);
                  setShareFeedback('Opening WhatsApp share & copied link to clipboard!');
                  setTimeout(() => setShareFeedback(null), 3500);
                }}
                className="w-10 h-10 bg-green-500 hover:bg-green-600 text-white rounded-xl flex items-center justify-center shadow-md active:scale-95"
                title="Share on WhatsApp"
                aria-label="Share on WhatsApp"
              >
                <MessageCircle size={18} />
              </a>
              <button
                type="button"
                onClick={handleCopyInstagramShare}
                className="w-10 h-10 bg-pink-500 hover:bg-pink-600 text-white rounded-xl flex items-center justify-center shadow-md active:scale-95 cursor-pointer"
                title="Copy caption & link for Instagram"
                aria-label="Copy for Instagram"
              >
                <Instagram size={18} />
              </button>
              <a
                href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(buildWorkerSharePayload().text)}&url=${encodeURIComponent(buildWorkerSharePayload().url)}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  void copyToClipboardReliable(buildWorkerSharePayload().url);
                  setShareFeedback('Opening X / Twitter post composer & copied link!');
                  setTimeout(() => setShareFeedback(null), 3500);
                }}
                className="w-10 h-10 bg-black hover:bg-slate-800 text-white rounded-xl flex items-center justify-center shadow-md active:scale-95"
                title="Share on X / Twitter"
                aria-label="Share on X"
              >
                <Twitter size={18} />
              </a>
            </div>
            {shareFeedback && (
              <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-between gap-2 text-left">
                <span>{shareFeedback}</span>
                <button
                  type="button"
                  onClick={() => setShareFeedback(null)}
                  className="text-emerald-700 font-black cursor-pointer shrink-0"
                >
                  ✕
                </button>
              </div>
            )}
          </div>
        </div>
        <ShareCredentialModal
          isOpen={!!shareModalPayload}
          onClose={() => setShareModalPayload(null)}
          payload={shareModalPayload}
        />
      </div>
    );
  }

  return (
    <div className={`bg-white p-4 rounded-2xl border transition-all ${
      worker.isPriorityListing 
        ? 'border-amber-300 ring-2 ring-amber-100 shadow-sm' 
        : 'border-slate-200/90 shadow-xs hover:border-slate-300 hover:shadow-sm'
    }`}>
      {/* Priority Featured Header Ribbon */}
      {worker.isPriorityListing && (
        <div className="mb-3 px-2.5 py-1 bg-amber-50 rounded-xl border border-amber-200/80 flex items-center justify-between text-xs font-bold text-amber-950">
          <div className="flex items-center gap-1.5">
            <Sparkles size={13} className="text-amber-600" />
            <span>Priority Featured Pro</span>
          </div>
          <span className="text-[10px] text-amber-700 font-semibold">Top Local Match</span>
        </div>
      )}

      {/* Worker Header & Profile */}
      <div className="flex items-start gap-3.5">
        <div className="relative flex-shrink-0">
          <img 
            src={worker.photoUrl} 
            className="w-14 h-14 rounded-2xl object-cover border border-slate-100 shadow-xs" 
            alt={worker.name} 
            onError={(e) => {
              e.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(worker.name)}&background=0B2447&color=fff&bold=true`;
            }}
          />
          {/* Dynamic Pro Badge Skill Rating Overlay on Avatar */}
          <div 
            className="absolute -top-1.5 -left-1.5 px-1.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-tight bg-slate-950/90 text-amber-300 border border-amber-400/80 shadow-md backdrop-blur-xs flex items-center gap-0.5 z-10"
            title={`${proBadge.tier} based on verified ${worker.rating}★ rating`}
          >
            <span>{proBadge.icon}</span>
            <span>{worker.rating}★</span>
          </div>
          {worker.verified && (
            <div className="absolute -bottom-1 -right-1 bg-blue-600 text-white p-1 rounded-full border-2 border-white shadow-xs">
              <ShieldCheck size={11} />
            </div>
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-1 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap min-w-0">
              <h4 className="font-extrabold text-slate-900 truncate text-base leading-tight">
                {worker.name}
              </h4>
              {/* Dynamic Pro Badge UI Element based on rating */}
              <span 
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border shadow-xs transition-all ${proBadge.badgeClass}`}
                title={`Verified Skill Level: ${proBadge.tier} (${worker.rating}★ rating)`}
              >
                <span>{proBadge.icon}</span>
                <span>{proBadge.badgeLabel}</span>
              </span>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              <button
                type="button"
                onClick={handleNativeShareProfile}
                className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-all cursor-pointer"
                title="Share Profile (Web Share API)"
              >
                <Share2 size={13} />
              </button>
              <div className="flex items-center gap-1 text-xs font-bold text-slate-800">
                <Star size={13} className="fill-amber-400 text-amber-400" />
                <span className="font-mono">{worker.rating}</span>
                <span className="text-slate-600 text-[11px] font-normal">({worker.reviews ? worker.reviews.length : 12})</span>
              </div>
            </div>
          </div>

          {/* Dynamic Pro Skill Level & Verification Highlights */}
          <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] font-medium bg-slate-50/90 px-2.5 py-1 rounded-xl border border-slate-200/90">
            <div className="flex items-center gap-1.5 truncate">
              <span className="font-black text-slate-900 flex items-center gap-1">
                <span>{proBadge.icon}</span>
                <span>{proBadge.tier}:</span>
              </span>
              <span className="text-slate-600 truncate">{proBadge.levelDesc}</span>
            </div>
            <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-md flex-shrink-0 border ${proBadge.pillColor}`}>
              {worker.rating >= 4.8 ? 'Top 1% Rated' : worker.rating >= 4.5 ? 'Senior Tier' : 'Certified Pro'}
            </span>
          </div>

          {/* Individual Trade Badges with Specific Color Coding */}
          <div className="flex items-center gap-1.5 flex-wrap mt-1.5">
            {worker.skills.map((skill, idx) => {
              const badge = getTradeBadgeConfig(skill);
              return (
                <span
                  key={idx}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold border shadow-2xs ${badge.bg}`}
                >
                  <span className="text-[11px]">{badge.icon}</span>
                  <span>{badge.label}</span>
                </span>
              );
            })}
          </div>

          {/* Clean Unboxed Metadata with Typographic Separators */}
          <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium mt-1.5 truncate">
            <span className="flex items-center gap-0.5"><MapPin size={11} className="text-slate-400" />{worker.distance || 0.8} km</span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span>~{Math.max(4, Math.round((worker.distance || 1) * 5))} min ETA</span>
            {worker.city && (
              <>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <span className="text-slate-600 font-semibold">{worker.city}</span>
              </>
            )}
          </div>

          {/* Trust Verification Indicators */}
          <div className="flex items-center gap-2 mt-2 text-[11px] text-slate-500 flex-wrap">
            {/* Stylized Trade Passport Badge */}
            <button
              type="button"
              onClick={() => setShowIdentityCard(true)}
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 transition-all cursor-pointer shadow-2xs active:scale-95"
              title="Click to view Official Digital Trade Passport & Aadhaar QR Code"
            >
              <Award size={11} className="text-amber-600" />
              <span>Trade Passport</span>
            </button>

            {worker.verifiedArtisanBadge && (
              <span
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider bg-slate-900 text-amber-300 border border-amber-400/50"
                title={`Video Verified (${worker.verifiedArtisanBadge.overallScore}%) · ${worker.verifiedArtisanBadge.credentialId}`}
              >
                <BadgeCheck size={11} className="text-amber-400" />
                <span>{worker.verifiedArtisanBadge.badgeTier}</span>
              </span>
            )}

            {worker.aadhaarVerified && (
              <span className="text-emerald-700 font-semibold flex items-center gap-0.5">
                <CheckCircle size={12} className="text-emerald-600" /> Aadhaar KYC
              </span>
            )}
            {worker.aadhaarVerified && worker.panVerified && (
              <span aria-hidden="true" className="text-slate-300">·</span>
            )}
            {worker.panVerified && (
              <span className="text-blue-700 font-semibold flex items-center gap-0.5">
                <BadgeCheck size={12} className="text-blue-600" /> PAN
              </span>
            )}
            <button 
              onClick={() => onTriggerGoogleAuth?.(worker)}
              className="text-slate-500 hover:text-blue-600 font-medium underline-offset-2 hover:underline ml-auto flex items-center gap-0.5 transition-colors"
              title="Verified with Google Identity Services"
            >
              <span>Identity Verified</span>
            </button>
          </div>
        </div>

        {/* Quick Communication Actions */}
        <div className="flex flex-col gap-1.5 flex-shrink-0">
          <button 
            onClick={() => onCall?.(worker.name)}
            className="w-8 h-8 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl flex items-center justify-center transition-all active:scale-95"
            title="Direct Call"
          >
            <Phone size={14} />
          </button>
          <button 
            onClick={() => onChat?.(worker.name)}
            className="w-8 h-8 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl flex items-center justify-center transition-all active:scale-95"
            title="Live Chat"
          >
            <MessageCircle size={14} />
          </button>
        </div>
      </div>

      {/* Prominent Proof of Work Card */}
      {worker.lastWorkPlace && (
        <div className="mt-3 p-2.5 bg-slate-50/80 rounded-xl border border-slate-200/70 flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <span className="text-[10px] text-slate-600 font-bold flex items-center gap-1">
              <MapPin size={11} className="text-red-500" />
              <span>Recent Client Site:</span>
              <span className="text-slate-700 font-medium truncate">{worker.lastWorkPlace}</span>
            </span>
            {worker.lastWorkTitle && (
              <p className="text-xs text-slate-800 font-semibold truncate mt-0.5">
                {worker.lastWorkTitle}
              </p>
            )}
          </div>

          {worker.lastWorkPhoto && (
            <div 
              onClick={() => setPreviewPhoto({
                url: worker.lastWorkPhoto!,
                title: worker.lastWorkTitle || 'Completed Work',
                location: worker.lastWorkPlace || 'Mumbai'
              })}
              className="relative w-11 h-11 rounded-lg overflow-hidden flex-shrink-0 cursor-pointer border border-slate-200 shadow-xs hover:opacity-90 transition-opacity"
              title="Click to view work photo"
            >
              <img src={worker.lastWorkPhoto} alt="Work Done" className="w-full h-full object-cover" />
              <div className="absolute inset-0 bg-slate-900/20 flex items-center justify-center">
                <ImageIcon size={12} className="text-white drop-shadow" />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Pricing & Booking Row */}
      {(onBook || onQuickBook) && (() => {
        const isVolunteer = Boolean(worker.isVolunteer || worker.basePrice === 0 || worker.id.startsWith('hygiene-'));
        return (
          <div className="mt-3 pt-3 border-t border-slate-100 space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              {isVolunteer ? (
                <div>
                  <div className="flex items-baseline gap-1">
                    <span className="text-sm font-extrabold text-emerald-800">Community Volunteer</span>
                  </div>
                  <span className="text-[10px] text-emerald-700 font-bold block">Free Volunteering · Civic Service</span>
                </div>
              ) : (
                <div>
                  <div className="flex items-baseline gap-1">
                    <span className="text-lg font-extrabold text-slate-900 font-mono tabular-nums">₹{price}</span>
                    <span className="text-xs text-slate-600">/ job</span>
                  </div>
                  <span className="text-[10px] text-emerald-700 font-bold block">0% platform cut · Keeps 100%</span>
                </div>
              )}

              <div className="flex items-center gap-1.5 flex-wrap">
                {!isVolunteer && onBook && (
                  <button
                    type="button"
                    onClick={() => onBook(worker, { openBargain: true })}
                    className="px-2.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-xs transition-all active:scale-95 cursor-pointer"
                  >
                    Negotiate
                  </button>
                )}
                {onQuickBook && (
                  <button
                    type="button"
                    onClick={startQuickBookVoice}
                    className={`px-3 py-2 rounded-xl font-bold text-xs shadow-xs transition-all active:scale-95 flex items-center gap-1.5 cursor-pointer ${
                      quickBookPhase === 'listening'
                        ? 'bg-orange-600 text-white ring-2 ring-orange-300'
                        : 'bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white'
                    }`}
                    title="Book instantly using your voice (Web Speech API)"
                  >
                    <Mic size={13} className={quickBookPhase === 'listening' ? 'animate-pulse' : ''} />
                    <span>Quick Book</span>
                  </button>
                )}
                {onBook && (
                  <button
                    type="button"
                    onClick={() => onBook(worker, { openBargain: false })}
                    className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold text-xs shadow-sm transition-all active:scale-95 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Bike size={13} />
                    <span>{isVolunteer ? 'Request Volunteer' : 'Book Pro'}</span>
                  </button>
                )}
              </div>
            </div>

            {quickBookPhase !== 'idle' && (
              <div className="p-3 rounded-2xl bg-gradient-to-r from-amber-50 to-orange-50/70 border border-amber-200 text-xs space-y-2 animate-in fade-in duration-200">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className={`w-6 h-6 rounded-full flex items-center justify-center ${
                      quickBookPhase === 'booked'
                        ? 'bg-emerald-600 text-white'
                        : quickBookPhase === 'listening'
                        ? 'bg-orange-500 text-white animate-pulse'
                        : 'bg-amber-200 text-amber-900'
                    }`}>
                      {quickBookPhase === 'booked' ? <CheckCircle size={13} /> : <Mic size={13} />}
                    </span>
                    <div>
                      <span className="font-extrabold text-slate-900 block leading-tight">
                        {quickBookPhase === 'booked'
                          ? 'Voice Quick Book Confirmed'
                          : quickBookPhase === 'listening'
                          ? 'Listening for Voice Confirmation...'
                          : 'Confirm Quick Book'}
                      </span>
                      <span className="text-[11px] text-slate-600">{quickBookStatusMsg}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={cancelQuickBook}
                    className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                    aria-label="Close Quick Book"
                  >
                    <X size={14} />
                  </button>
                </div>

                {quickBookTranscript && (
                  <div className="px-2.5 py-1.5 bg-white/90 rounded-xl border border-amber-200/80 text-[11px] text-slate-800 font-medium">
                    Heard: <span className="font-bold">&ldquo;{quickBookTranscript}&rdquo;</span>
                  </div>
                )}

                {quickBookPhase !== 'booked' ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={confirmQuickBookingNow}
                      className="flex-1 py-1.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-[11px] cursor-pointer transition-colors"
                    >
                      Confirm Now ({isVolunteer ? 'Free' : `₹${price}`})
                    </button>
                    <button
                      type="button"
                      onClick={startQuickBookVoice}
                      className="py-1.5 px-3 bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 rounded-xl font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                    >
                      <Mic size={11} />
                      <span>Retry</span>
                    </button>
                    <button
                      type="button"
                      onClick={cancelQuickBook}
                      className="py-1.5 px-3 bg-white hover:bg-slate-50 border border-slate-200 text-slate-600 rounded-xl font-bold text-[11px] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                ) : quickBookRecord ? (
                  <div className="flex items-center justify-between text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 rounded-xl font-mono tabular-nums">
                    <span>Booking #{quickBookRecord.id}</span>
                    <span>Start OTP: {quickBookRecord.otpStartCode}</span>
                  </div>
                ) : null}
              </div>
            )}
          </div>
        );
      })()}

      {shareFeedback && (
        <div className="mt-2 px-3 py-2 bg-emerald-50 border border-emerald-200 rounded-xl text-[11px] font-bold text-emerald-900 flex items-center justify-between">
          <span>{shareFeedback}</span>
          <button type="button" onClick={() => setShareFeedback(null)} className="text-emerald-700 ml-2 cursor-pointer">
            <X size={12} />
          </button>
        </div>
      )}

      {/* Dual Tabs: Client Reviews vs Analytics Dashboard */}
      <div className="mt-2.5 pt-2 border-t border-slate-100">
        <div className="flex items-center justify-between text-xs gap-2 flex-wrap">
          <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-xl border border-slate-200/80">
            <button 
              type="button"
              onClick={(e) => { 
                e.stopPropagation(); 
                if (showReviews && !showAnalytics) {
                  setShowReviews(false);
                } else {
                  setShowReviews(true); 
                  setShowAnalytics(false); 
                }
              }}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                showReviews && !showAnalytics
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Star size={11} className="fill-amber-400 text-amber-500" />
              <span>Reviews ({allReviews.length})</span>
              {showReviews && !showAnalytics ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
            </button>

            <button 
              type="button"
              onClick={(e) => { 
                e.stopPropagation(); 
                if (showAnalytics) {
                  setShowAnalytics(false);
                } else {
                  setShowAnalytics(true); 
                  setShowReviews(false); 
                }
              }}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                showAnalytics
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <TrendingUp size={11} />
              <span>Analytics Dashboard</span>
              {showAnalytics ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
            </button>
          </div>

          <button 
            type="button"
            onClick={() => setIsAddReviewOpen(true)}
            className="text-[11px] font-semibold text-blue-600 hover:text-blue-800 flex items-center gap-1 transition-colors cursor-pointer ml-auto"
          >
            <Plus size={11} />
            <span>Add Review</span>
          </button>
        </div>

        {/* Analytics Dashboard Visualizer using Recharts */}
        {showAnalytics && (
          <div className="mt-3 p-3.5 bg-slate-50/90 rounded-2xl border border-slate-200/80 space-y-4 animate-in fade-in slide-in-from-top-2">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <div>
                <h5 className="font-extrabold text-slate-900 text-xs flex items-center gap-1.5">
                  <BarChart2 size={13} className="text-blue-600" />
                  <span>Pro Artisan Performance Analytics</span>
                </h5>
                <p className="text-[10px] text-slate-500">Verified trade metrics powered by Saarthi Trust Network</p>
              </div>
              <span className="text-[10px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full border border-emerald-300">
                0% Platform Cut
              </span>
            </div>

            {/* 1. Monthly Earnings Trends (AreaChart) */}
            <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-2xs space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                    1. Monthly Earnings Trend (Last 6 Months)
                  </span>
                  <div className="flex items-baseline gap-2 mt-0.5">
                    <span className="text-base font-extrabold text-slate-900 font-mono">₹58,500</span>
                    <span className="text-[10px] text-emerald-600 font-bold flex items-center gap-0.5">
                      <ArrowUpRight size={11} /> +12.4% vs last month
                    </span>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-[9px] text-slate-400 uppercase font-semibold block">Total Commission Saved</span>
                  <span className="text-xs font-mono font-bold text-amber-600">₹71,450 Saved</span>
                </div>
              </div>

              <div className="h-36 w-full pt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={monthlyEarningsData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id={`earningsGrad-${worker.id}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#2563eb" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#2563eb" stopOpacity={0.0} />
                      </linearGradient>
                      <linearGradient id={`savedGrad-${worker.id}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.25} />
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="month" tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 9, fill: '#64748b' }} axisLine={false} tickLine={false} tickFormatter={(v) => `₹${v/1000}k`} />
                    <Tooltip 
                      formatter={(val: any, name: any) => [`₹${Number(val).toLocaleString('en-IN')}`, name === 'takeHome' ? 'Take-Home (100%)' : 'Aggregator Cut Saved']} 
                      contentStyle={{ fontSize: '11px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
                    />
                    <Area type="monotone" dataKey="takeHome" stroke="#2563eb" strokeWidth={2} fillOpacity={1} fill={`url(#earningsGrad-${worker.id})`} name="takeHome" />
                    <Area type="monotone" dataKey="saved" stroke="#10b981" strokeWidth={1.5} strokeDasharray="3 3" fillOpacity={1} fill={`url(#savedGrad-${worker.id})`} name="saved" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              <div className="flex items-center justify-between text-[10px] text-slate-500 pt-1 border-t border-slate-100">
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-blue-600 inline-block" />
                  <span>100% Take-home Earnings</span>
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" />
                  <span>0% Cut Saved (vs 25% Urban Company)</span>
                </span>
              </div>
            </div>

            {/* 2. Service Category Popularity (PieChart) & 3. Customer Retention (BarChart) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {/* Category Popularity Donut */}
              <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-2xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                    <PieIcon size={11} className="text-purple-600" />
                    <span>2. Service Popularity</span>
                  </span>
                  <span className="text-[9px] font-semibold text-slate-500">By Job Volume</span>
                </div>

                <div className="h-28 w-full flex items-center justify-center">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={categoryPopularityData}
                        cx="50%"
                        cy="50%"
                        innerRadius={32}
                        outerRadius={50}
                        paddingAngle={3}
                        dataKey="value"
                      >
                        {categoryPopularityData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip 
                        formatter={(val: any, name: any) => [`${val}%`, name]}
                        contentStyle={{ fontSize: '11px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <div className="space-y-1">
                  {categoryPopularityData.slice(0, 3).map((item, idx) => (
                    <div key={idx} className="flex items-center justify-between text-[10px]">
                      <span className="flex items-center gap-1 text-slate-600 truncate max-w-[130px]">
                        <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: item.color }} />
                        <span className="truncate">{item.name}</span>
                      </span>
                      <span className="font-mono font-bold text-slate-800">{item.value}%</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Customer Retention Metrics & BarChart */}
              <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-2xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                    <Users2 size={11} className="text-emerald-600" />
                    <span>3. Client Retention</span>
                  </span>
                  <span className="text-[10px] font-mono font-black text-emerald-700 bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200">
                    88.4% Repeat
                  </span>
                </div>

                <div className="h-28 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={customerRetentionData} margin={{ top: 5, right: 0, left: -25, bottom: 0 }}>
                      <XAxis dataKey="month" tick={{ fontSize: 9, fill: '#64748b' }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 8, fill: '#64748b' }} axisLine={false} tickLine={false} />
                      <Tooltip 
                        contentStyle={{ fontSize: '11px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
                      />
                      <Bar dataKey="repeatClients" fill="#10b981" radius={[3, 3, 0, 0]} name="Repeat Clients" />
                      <Bar dataKey="newClients" fill="#94a3b8" radius={[3, 3, 0, 0]} name="New Clients" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="grid grid-cols-2 gap-1 pt-1 text-[9px] text-center">
                  <div className="bg-slate-50 p-1 rounded-md border border-slate-100">
                    <span className="text-slate-400 block font-semibold">ETA Punctuality</span>
                    <span className="font-mono font-black text-slate-800 text-[10px]">99.2%</span>
                  </div>
                  <div className="bg-slate-50 p-1 rounded-md border border-slate-100">
                    <span className="text-slate-400 block font-semibold">1st Visit Fix</span>
                    <span className="font-mono font-black text-slate-800 text-[10px]">96.8%</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
        
        {showReviews && (
          <div className="mt-3 space-y-3 animate-in fade-in slide-in-from-top-2">
            {/* Quick Star & Photo Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 text-[10px] font-bold">
              <button
                type="button"
                onClick={() => { setReviewFilter('all'); setVisibleReviewCount(6); }}
                className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer flex-shrink-0 ${
                  reviewFilter === 'all'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                All ({allReviews.length})
              </button>
              <button
                type="button"
                onClick={() => { setReviewFilter('5star'); setVisibleReviewCount(6); }}
                className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer flex items-center gap-1 flex-shrink-0 ${
                  reviewFilter === '5star'
                    ? 'bg-amber-500 text-slate-950 shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <Star size={10} className="fill-current text-amber-500" />
                <span>5★ Only ({fiveStarReviewsCount})</span>
              </button>
              {photoReviewsCount > 0 && (
                <button
                  type="button"
                  onClick={() => { setReviewFilter('photos'); setVisibleReviewCount(6); }}
                  className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer flex items-center gap-1 flex-shrink-0 ${
                    reviewFilter === 'photos'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  <ImageIcon size={10} />
                  <span>With Work Photos ({photoReviewsCount})</span>
                </button>
              )}
            </div>

            {displayedReviews.length > 0 ? (
              <>
                {displayedReviews.map(review => (
                  <div key={review.id} className="bg-slate-50 p-3 rounded-xl border border-slate-200/80 space-y-1.5">
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <p className="text-xs font-bold text-slate-900">{review.userName}</p>
                          <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full" />
                          <span className="text-[10px] text-emerald-700 font-semibold">Verified Client</span>
                        </div>
                        {review.lastPlace && (
                          <p className="text-[10px] text-slate-500 flex items-center gap-1 mt-0.5">
                            <MapPin size={10} className="text-rose-500 flex-shrink-0" />
                            <span className="truncate">{review.lastPlace}</span>
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-0.5 flex-shrink-0">
                        {[...Array(5)].map((_, i) => (
                          <Star key={i} size={11} className={i < review.rating ? "text-amber-400 fill-amber-400" : "text-slate-200"} />
                        ))}
                      </div>
                    </div>

                    {review.workTitle && (
                      <span className="inline-block bg-white text-slate-700 text-[10px] font-semibold px-2 py-0.5 rounded border border-slate-200">
                        Task: {review.workTitle}
                      </span>
                    )}

                    <p className="text-xs text-slate-700 leading-relaxed font-normal">"{review.comment}"</p>

                    {/* Review Tags Badges */}
                    {review.tags && review.tags.length > 0 && (
                      <div className="flex items-center gap-1 flex-wrap pt-0.5">
                        {review.tags.map((tag, tIdx) => (
                          <span key={tIdx} className="text-[9px] bg-slate-200/80 text-slate-700 px-1.5 py-0.5 rounded font-semibold">
                            ✓ {tag}
                          </span>
                        ))}
                      </div>
                    )}

                    {review.workPhoto && (
                      <div className="pt-1">
                        <div 
                          onClick={() => setPreviewPhoto({
                            url: review.workPhoto!,
                            title: review.workTitle || 'Completed Work',
                            location: review.lastPlace || 'Client Site'
                          })}
                          className="relative rounded-xl overflow-hidden border border-slate-200 max-h-36 cursor-pointer group/rev"
                        >
                          <img src={review.workPhoto} alt="Review Work" className="w-full h-32 object-cover group-hover/rev:scale-105 transition-transform" />
                          <div className="absolute bottom-2 left-2 bg-slate-950/70 backdrop-blur-xs text-white text-[9px] font-semibold px-2 py-0.5 rounded flex items-center gap-1">
                            <ImageIcon size={10} /> Photo of Work Done
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="flex justify-between items-center text-[10px] text-slate-400 pt-1">
                      <span>{review.completionTime || 'Service Complete'}</span>
                      <span>{review.date}</span>
                    </div>
                  </div>
                ))}

                {/* Pagination Controls */}
                {visibleReviewCount < filteredReviews.length && (
                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setVisibleReviewCount(prev => Math.min(filteredReviews.length, prev + 10))}
                      className="flex-1 py-2 px-3 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold transition-all cursor-pointer active:scale-98"
                    >
                      Load More Reviews (+10)
                    </button>
                    <button
                      type="button"
                      onClick={() => setVisibleReviewCount(filteredReviews.length)}
                      className="py-2 px-3 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-xl text-xs font-bold transition-all cursor-pointer active:scale-98"
                    >
                      Show All {filteredReviews.length}
                    </button>
                  </div>
                )}
              </>
            ) : (
              <p className="text-xs text-slate-400 italic text-center py-2">
                No reviews found matching the selected filter.
              </p>
            )}
          </div>
        )}
      </div>

      {/* Add Review & Work Photo Modal */}
      <AddWorkReviewModal 
        isOpen={isAddReviewOpen}
        onClose={() => setIsAddReviewOpen(false)}
        worker={worker}
        onAddReview={handleReviewAdded}
      />

      {/* Full Size Work Photo Preview Modal */}
      {previewPhoto && (
        <div className="fixed inset-0 z-[300] bg-black/85 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-[2rem] max-w-sm w-full overflow-hidden shadow-2xl relative border border-gray-200">
            <button 
              onClick={() => setPreviewPhoto(null)}
              className="absolute top-4 right-4 z-10 w-8 h-8 bg-black/60 hover:bg-black text-white rounded-full flex items-center justify-center transition-all"
            >
              <X size={16} />
            </button>

            <img src={previewPhoto.url} alt="Proof of Work" className="w-full h-64 object-cover" />

            <div className="p-5 space-y-2">
              <span className="text-[9px] font-black uppercase text-blue-600 tracking-widest bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200">
                Verified Work Proof Photo
              </span>
              <h4 className="text-base font-black text-gray-900 leading-snug">{previewPhoto.title}</h4>
              <p className="text-xs text-gray-600 flex items-center gap-1 font-medium">
                <MapPin size={12} className="text-red-500" /> Location: {previewPhoto.location}
              </p>
              <p className="text-[10px] text-emerald-600 font-bold pt-1">
                ✓ Geo-tagged & Authenticated via Saarthi
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Official Digital Trade Passport & Aadhaar QR Modal */}
      {showIdentityCard && (
        <DigitalIdentityCard
          worker={worker}
          isOpen={showIdentityCard}
          isModal={true}
          onClose={() => setShowIdentityCard(false)}
        />
      )}

      <ShareCredentialModal
        isOpen={!!shareModalPayload}
        onClose={() => setShareModalPayload(null)}
        payload={shareModalPayload}
      />
    </div>
  );
};

export default WorkerCard;
