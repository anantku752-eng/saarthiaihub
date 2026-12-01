import React from 'react';
import { 
  X, 
  Mic, 
  Navigation, 
  AlertTriangle, 
  Wrench, 
  Zap, 
  Droplets, 
  Truck, 
  DollarSign, 
  Star, 
  MapPin, 
  Volume2, 
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Sparkles,
  Command
} from 'lucide-react';

export interface VoiceCommandItem {
  id: string;
  phrase: string;
  hinglishPhrase: string;
  actionLabel: string;
  category: 'navigation' | 'emergency' | 'booking' | 'civic';
  icon: React.ReactNode;
  actionView?: string;
  bookingCategory?: string;
}

export const VOICE_COMMANDS_LIST: VoiceCommandItem[] = [
  {
    id: 'cmd-nearby-jobs',
    phrase: 'Get Nearby Jobs',
    hinglishPhrase: '"Paas ke kaam dikhao" ya "5km ke andar jobs batao"',
    actionLabel: 'Filters jobs within 5km of your GPS & reads out the top 3 closest opportunities',
    category: 'navigation',
    icon: <MapPin className="w-4 h-4 text-emerald-600" />,
    actionView: 'jobs'
  },
  {
    id: 'cmd-map',
    phrase: 'Open Map',
    hinglishPhrase: '"Google Map kholo" ya "Aas-paas ke karigar dikhao"',
    actionLabel: 'Opens Live Google Map with nearby artisans & dump trucks',
    category: 'navigation',
    icon: <Navigation className="w-4 h-4 text-blue-500" />,
    actionView: 'google-map'
  },
  {
    id: 'cmd-sos',
    phrase: 'SOS Emergency',
    hinglishPhrase: '"Emergency plumber bhejo" ya "Bijli short circuit SOS"',
    actionLabel: 'Triggers instant 15-min priority broadcast without calling fee',
    category: 'emergency',
    icon: <AlertTriangle className="w-4 h-4 text-rose-500" />,
    actionView: 'sos'
  },
  {
    id: 'cmd-plumber',
    phrase: 'Book Plumber',
    hinglishPhrase: '"Plumber book karo" ya "Nal leak ho raha hai"',
    actionLabel: 'Filters verified local plumbers with 0% middleman commission',
    category: 'booking',
    icon: <Droplets className="w-4 h-4 text-cyan-500" />,
    bookingCategory: 'plumbing'
  },
  {
    id: 'cmd-electrician',
    phrase: 'Book Electrician',
    hinglishPhrase: '"Bijli wala chahiye" ya "MCB switchboard kharab hai"',
    actionLabel: 'Finds Aadhaar-verified electricians with insulated tooling',
    category: 'booking',
    icon: <Zap className="w-4 h-4 text-amber-500" />,
    bookingCategory: 'electrical'
  },
  {
    id: 'cmd-ac',
    phrase: 'Book AC Repair',
    hinglishPhrase: '"AC service karwana hai" ya "Cooling nahi ho rahi"',
    actionLabel: 'Connects HVAC technicians with manifold pressure gauges',
    category: 'booking',
    icon: <Wrench className="w-4 h-4 text-sky-500" />,
    bookingCategory: 'ac_repair'
  },
  {
    id: 'cmd-truck',
    phrase: 'Track Dump Truck',
    hinglishPhrase: '"Kachre ki gaadi kahan hai" ya "Swachhata dump truck radar"',
    actionLabel: 'Tracks municipal waste truck ETA and 500m geofence buzzer',
    category: 'civic',
    icon: <Truck className="w-4 h-4 text-emerald-500" />,
    actionView: 'google-map'
  },
  {
    id: 'cmd-jobs',
    phrase: 'Show Jobs Dashboard',
    hinglishPhrase: '"Gigs dikhao" ya "Mere active bookings status"',
    actionLabel: 'Views live gig list with Emergency filter & proximity sort',
    category: 'navigation',
    icon: <Command className="w-4 h-4 text-indigo-500" />,
    actionView: 'jobs'
  },
  {
    id: 'cmd-wallet',
    phrase: 'Open 0% Wallet',
    hinglishPhrase: '"Wallet check karo" ya "Tax certificate download"',
    actionLabel: 'Opens 0% commission payout ledger and QR collection',
    category: 'navigation',
    icon: <DollarSign className="w-4 h-4 text-emerald-600" />,
    actionView: 'worker-wallet'
  }
];

interface VoiceCommandLegendModalProps {
  isOpen: boolean;
  onClose: () => void;
  onExecuteCommand: (cmd: VoiceCommandItem) => void;
  onStartVoiceAssistant: () => void;
}

export const VoiceCommandLegendModal: React.FC<VoiceCommandLegendModalProps> = ({
  isOpen,
  onClose,
  onExecuteCommand,
  onStartVoiceAssistant
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/70 backdrop-blur-sm p-0 sm:p-4 animate-in fade-in duration-200">
      {/* Sliding Drawer Container */}
      <div 
        className="bg-white w-full max-w-xl rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh] animate-in slide-in-from-bottom-8 duration-300"
        role="dialog"
        aria-labelledby="voice-legend-title"
      >
        {/* Top Header */}
        <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-slate-900 text-white p-5 relative">
          {/* Drag Handle on mobile */}
          <div className="w-12 h-1 bg-white/40 rounded-full mx-auto mb-3 sm:hidden" />
          
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center text-amber-300 shadow-inner">
                <Mic size={22} className="animate-pulse" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 id="voice-legend-title" className="text-lg font-black text-white">
                    Voice Command Legend
                  </h3>
                  <span className="bg-amber-400 text-slate-950 text-[10px] font-black uppercase px-2 py-0.5 rounded-full">
                    Hands-Free
                  </span>
                </div>
                <p className="text-xs text-blue-100 font-medium mt-0.5">
                  Speak naturally in English, Hindi, or Hinglish to navigate Saarthi
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition-all cursor-pointer"
              aria-label="Close Voice Legend"
            >
              <X size={18} />
            </button>
          </div>

          {/* Quick Voice Launch Banner */}
          <div className="mt-4 bg-white/10 rounded-2xl p-3 border border-white/15 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping flex-shrink-0" />
              <p className="text-xs text-white/90 truncate">
                Tap microphone anywhere or click below to speak directly
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onStartVoiceAssistant();
              }}
              className="px-3.5 py-1.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs uppercase tracking-wider rounded-xl shadow-md flex items-center gap-1.5 cursor-pointer flex-shrink-0 active:scale-95 transition-all"
            >
              <Mic size={13} />
              <span>Speak Now</span>
            </button>
          </div>
        </div>

        {/* Command List Scrollable Area */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-3 divide-y divide-slate-100 flex-1">
          <div className="text-[11px] font-black text-slate-400 uppercase tracking-widest px-1 pb-1 flex items-center justify-between">
            <span>Primary Voice Navigation Commands</span>
            <span className="text-blue-600 font-bold">{VOICE_COMMANDS_LIST.length} Available</span>
          </div>

          {VOICE_COMMANDS_LIST.map((cmd) => (
            <div 
              key={cmd.id} 
              className="pt-3 first:pt-0 group flex items-start justify-between gap-3 hover:bg-slate-50/80 p-2.5 rounded-2xl transition-colors"
            >
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-slate-100 border border-slate-200/80 flex items-center justify-center flex-shrink-0 mt-0.5 group-hover:scale-105 transition-transform">
                  {cmd.icon}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-extrabold text-sm text-slate-900 group-hover:text-blue-600 transition-colors">
                      "{cmd.phrase}"
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 border border-slate-200">
                      {cmd.category.toUpperCase()}
                    </span>
                  </div>
                  <p className="text-xs text-amber-700 font-medium mt-0.5">
                    Hinglish: <span className="italic">{cmd.hinglishPhrase}</span>
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                    {cmd.actionLabel}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onExecuteCommand(cmd);
                }}
                className="px-3 py-1.5 bg-slate-100 hover:bg-blue-600 hover:text-white text-slate-700 text-xs font-bold rounded-xl transition-all flex items-center gap-1 cursor-pointer flex-shrink-0 active:scale-95 shadow-xs"
                title={`Test command: ${cmd.phrase}`}
              >
                <span>Try</span>
                <ArrowRight size={12} />
              </button>
            </div>
          ))}
        </div>

        {/* Footer info for accessibility */}
        <div className="bg-slate-50 p-4 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <ShieldCheck size={16} className="text-emerald-600" />
            <span className="font-medium">100% Client-Side Voice Processing & Screen Reader Friendly</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold rounded-xl text-xs cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
export default VoiceCommandLegendModal;
