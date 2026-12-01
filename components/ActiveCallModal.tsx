import React, { useState, useEffect, useRef } from 'react';
import { 
  PhoneOff, 
  Mic, 
  MicOff, 
  Video, 
  VideoOff, 
  Volume2, 
  ShieldCheck, 
  PhoneCall, 
  Wifi, 
  ExternalLink,
  Sparkles,
  Smile,
  Meh,
  Frown,
  AlertTriangle,
  Activity
} from 'lucide-react';
import { 
  getSafeMediaStream, 
  initiateCallSession, 
  terminateCallSession, 
  CallSession 
} from '../services/callService';
import { geminiService } from '../services/geminiService';
import { soundService, VoiceTonerPreset } from '../services/soundService';
import { VoiceSentimentAnalysis } from '../types';

interface ActiveCallModalProps {
  isOpen: boolean;
  onClose: () => void;
  callerId: string;
  callerName: string;
  callerRole: 'customer' | 'promate';
  receiverId: string;
  receiverName: string;
  receiverRole: 'customer' | 'promate';
  receiverPhone?: string;
  initialCallType?: 'audio' | 'video';
  onCallEnded?: (durationSec: number) => void;
}

const ActiveCallModal: React.FC<ActiveCallModalProps> = ({
  isOpen,
  onClose,
  callerId,
  callerName,
  callerRole,
  receiverId,
  receiverName,
  receiverRole,
  receiverPhone = '+91 98201 11223',
  initialCallType = 'audio',
  onCallEnded
}) => {
  const [callType, setCallType] = useState<'audio' | 'video'>(initialCallType);
  const [callStatus, setCallStatus] = useState<CallSession['status']>('ringing');
  const [duration, setDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoDisabled, setIsVideoDisabled] = useState(false);
  const [networkQuality, setNetworkQuality] = useState<'HD' | 'VoIP 4G'>('HD');
  const [sentiment, setSentiment] = useState<VoiceSentimentAnalysis | null>(null);
  const [isCheckingSentiment, setIsCheckingSentiment] = useState(false);
  const [callTranscript, setCallTranscript] = useState('');
  const [quickToneNote, setQuickToneNote] = useState('');
  const [tonerPreset, setTonerPreset] = useState<VoiceTonerPreset>('studio_hd');
  const [spectrumLevels, setSpectrumLevels] = useState<number[]>([28, 52, 40, 74, 58, 84, 62, 46, 70, 50, 38, 24]);

  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const cleanupRef = useRef<(() => void) | null>(null);
  const callIdRef = useRef<string | null>(null);
  const recognitionRef = useRef<any>(null);
  const prevStatusRef = useRef<CallSession['status']>('ringing');

  // Timer for duration & animated studio audio spectrum bars when active
  useEffect(() => {
    let interval: any;
    let ringInterval: any;
    let spectrumInterval: any;

    if (isOpen && callStatus === 'ringing') {
      soundService.playCallRingbackTone();
      ringInterval = setInterval(() => {
        soundService.playCallRingbackTone();
      }, 2200);
    }

    if (callStatus === 'active') {
      if (prevStatusRef.current === 'ringing') {
        soundService.playCallConnectedChime();
      }
      interval = setInterval(() => {
        setDuration(prev => prev + 1);
      }, 1000);
      spectrumInterval = setInterval(() => {
        setSpectrumLevels((prev) =>
          prev.map((_, idx) => {
            if (isMuted) return 14 + (idx % 3) * 4;
            const boost = tonerPreset === 'crisp_dispatch' ? 22 : tonerPreset === 'studio_hd' ? 16 : 10;
            return Math.min(96, Math.max(18, Math.round(24 + Math.random() * 58 + boost * 0.4)));
          })
        );
      }, 180);
    }

    prevStatusRef.current = callStatus;
    return () => {
      clearInterval(interval);
      clearInterval(ringInterval);
      clearInterval(spectrumInterval);
    };
  }, [isOpen, callStatus, isMuted, tonerPreset]);

  // Start call on open
  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;

    async function start() {
      try {
        const stream = await getSafeMediaStream(callType);
        if (!isMounted) {
          stream.getTracks().forEach(t => t.stop());
          return;
        }
        localStreamRef.current = stream;

        if (localVideoRef.current && callType === 'video') {
          localVideoRef.current.srcObject = stream;
        }

        const session = await initiateCallSession({
          callerId,
          callerName,
          callerRole,
          receiverId,
          receiverName,
          receiverRole,
          callType,
          localStream: stream,
          onRemoteStream: (remStream) => {
            remoteStreamRef.current = remStream;
            if (remoteVideoRef.current) {
              remoteVideoRef.current.srcObject = remStream;
            }
          },
          onStatusChange: (status) => {
            setCallStatus(status);
            if (status === 'ended' || status === 'declined') {
              handleEndCall();
            }
          }
        });

        callIdRef.current = session.callId;
        cleanupRef.current = session.cleanup;

        // Auto-connect after 3 seconds for smooth peer testing
        setTimeout(() => {
          if (isMounted) {
            setCallStatus(prev => prev === 'ringing' ? 'active' : prev);
          }
        }, 3200);

        const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
        if (SpeechRec) {
          try {
            const rec = new SpeechRec();
            rec.continuous = true;
            rec.interimResults = false;
            rec.lang = 'en-IN';
            rec.onresult = (ev: any) => {
              let chunk = '';
              for (let i = ev.resultIndex; i < ev.results.length; i++) {
                if (ev.results[i].isFinal) {
                  chunk += (ev.results[i][0]?.transcript || '') + ' ';
                }
              }
              if (chunk.trim()) {
                setCallTranscript((prev) => `${prev} ${chunk}`.trim().slice(-1200));
              }
            };
            rec.onerror = () => {};
            rec.start();
            recognitionRef.current = rec;
          } catch {}
        }

      } catch (err) {
        console.error('Failed to initiate call:', err);
      }
    }

    start();

    return () => {
      isMounted = false;
      try {
        recognitionRef.current?.stop();
      } catch {}
      if (cleanupRef.current) cleanupRef.current();
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach(t => t.stop());
      }
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || callTranscript.trim().length < 4) return;
    const t = setTimeout(async () => {
      setIsCheckingSentiment(true);
      try {
        const res = await geminiService.analyzeVoiceSentiment({
          transcript: callTranscript,
          callDurationSec: duration,
          audioEnergyLevel: 'normal'
        });
        setSentiment(res);
      } catch {} finally {
        setIsCheckingSentiment(false);
      }
    }, 1500);
    return () => clearTimeout(t);
  }, [isOpen, callTranscript, duration]);

  const handleToggleMute = () => {
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach(track => {
        track.enabled = !track.enabled;
      });
      setIsMuted(!isMuted);
    }
  };

  const handleToggleVideo = () => {
    if (localStreamRef.current) {
      localStreamRef.current.getVideoTracks().forEach(track => {
        track.enabled = !track.enabled;
      });
      setIsVideoDisabled(!isVideoDisabled);
    }
  };

  const handleEndCall = () => {
    soundService.playCallEndedTone();
    if (callIdRef.current) {
      terminateCallSession(callIdRef.current, 'ended');
    }
    if (cleanupRef.current) {
      cleanupRef.current();
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach(t => t.stop());
    }
    if (onCallEnded) {
      onCallEnded(duration);
    }
    onClose();
  };

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[300] bg-slate-950/90 backdrop-blur-xl flex flex-col justify-between p-6 text-white animate-in zoom-in-95 duration-300">
      {/* Top Header */}
      <div className="flex justify-between items-center pt-2">
        <div className="flex items-center gap-2 bg-white/10 px-3.5 py-1.5 rounded-full border border-white/15 backdrop-blur-md">
          <Wifi size={14} className="text-emerald-400 animate-pulse" />
          <span className="text-[11px] font-black uppercase tracking-wider text-slate-200">
            WebRTC Encrypted • {networkQuality}
          </span>
        </div>

        <div className="flex items-center gap-1.5 bg-blue-500/20 px-3 py-1 rounded-full border border-blue-400/30 text-blue-300 text-[10px] font-bold uppercase tracking-wider">
          <ShieldCheck size={13} className="text-blue-400" />
          <span>Saarthi VoIP Bridge</span>
        </div>
      </div>

      {/* Main Video or Audio Stage */}
      <div className="flex-1 flex flex-col items-center justify-center my-6 relative w-full max-w-sm mx-auto">
        {callType === 'video' ? (
          <div className="relative w-full aspect-[3/4] bg-slate-900 rounded-[2.5rem] overflow-hidden border-2 border-white/10 shadow-2xl flex items-center justify-center">
            {/* Remote Video Stream */}
            <video 
              ref={remoteVideoRef} 
              autoPlay 
              playsInline 
              className="w-full h-full object-cover"
            />

            {/* Video overlay placeholder if remote video hasn't attached yet */}
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-t from-slate-950 via-slate-900/60 to-transparent p-6 text-center">
              <div className="w-24 h-24 bg-gradient-to-tr from-teal-500 to-blue-600 rounded-full flex items-center justify-center text-3xl font-black shadow-xl ring-4 ring-white/20 mb-4 animate-bounce">
                {receiverName.charAt(0)}
              </div>
              <h3 className="text-2xl font-black tracking-tight">{receiverName}</h3>
              <p className="text-xs font-bold text-teal-300 uppercase tracking-widest mt-1">
                {receiverRole === 'promate' ? 'Promate Pro' : 'Client Customer'}
              </p>
              <div className="mt-4 px-3 py-1 bg-white/10 rounded-full text-xs font-mono font-bold tracking-wider text-white">
                {callStatus === 'ringing' ? 'Calling...' : formatTime(duration)}
              </div>
            </div>

            {/* Local Video Picture-in-Picture */}
            <div className="absolute top-4 right-4 w-24 h-32 bg-slate-800 rounded-2xl overflow-hidden border-2 border-white/30 shadow-lg">
              <video 
                ref={localVideoRef} 
                autoPlay 
                playsInline 
                muted 
                className="w-full h-full object-cover mirror"
              />
              <span className="absolute bottom-1 left-1 bg-black/60 px-1.5 py-0.5 rounded text-[8px] font-bold text-white uppercase">
                You
              </span>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center text-center space-y-6">
            {/* Avatar with Pulsing Audio Radar */}
            <div className="relative">
              {callStatus === 'active' && (
                <>
                  <div className="absolute inset-0 rounded-full bg-teal-500/20 animate-ping duration-1000" />
                  <div className="absolute -inset-4 rounded-full border-2 border-teal-400/40 animate-pulse" />
                </>
              )}
              <div className="w-32 h-32 bg-gradient-to-br from-teal-600 via-emerald-600 to-blue-700 rounded-full flex items-center justify-center text-4xl font-black shadow-2xl ring-4 ring-white/20 relative z-10">
                {receiverName.charAt(0)}
              </div>
            </div>

            <div>
              <h2 className="text-3xl font-black tracking-tight">{receiverName}</h2>
              <p className="text-xs font-black uppercase tracking-widest text-teal-300 mt-1">
                {receiverRole === 'promate' ? 'Verified Promate Technician' : 'Customer Client'}
              </p>
              
              <div className="mt-3 inline-flex items-center gap-2 px-4 py-1.5 bg-white/10 rounded-full backdrop-blur-md border border-white/15">
                <span className={`w-2 h-2 rounded-full ${callStatus === 'active' ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400 animate-ping'}`} />
                <span className="text-xs font-mono font-bold tracking-wider">
                  {callStatus === 'ringing' ? 'Ringing Securely...' : `Connected • ${formatTime(duration)}`}
                </span>
              </div>
            </div>

            {/* Studio Voice Spectrum Visualizer & Audio Toner Controls */}
            <div className="w-full bg-white/5 border border-white/15 rounded-2xl p-3 space-y-2.5">
              <div className="flex items-end justify-center gap-1 h-8 px-4">
                {spectrumLevels.map((lvl, idx) => (
                  <div
                    key={idx}
                    className={`w-1.5 rounded-full transition-all duration-150 ${
                      callStatus === 'active' && !isMuted
                        ? 'bg-gradient-to-t from-teal-500 to-emerald-300'
                        : 'bg-white/25'
                    }`}
                    style={{ height: `${Math.max(16, callStatus === 'active' ? lvl : 22 + (idx % 4) * 10)}%` }}
                  />
                ))}
              </div>
              <div className="flex items-center justify-between gap-1.5">
                {([
                  { id: 'studio_hd', label: 'HD Crystal' },
                  { id: 'warm_saarthi', label: 'Warm Studio' },
                  { id: 'crisp_dispatch', label: 'Noise Suppress' }
                ] as const).map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setTonerPreset(preset.id);
                      soundService.playVoiceCommandAckTone(preset.id);
                    }}
                    className={`flex-1 py-1 px-2 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                      tonerPreset === preset.id
                        ? 'bg-emerald-500 text-slate-950 font-black shadow'
                        : 'bg-white/10 text-slate-300 hover:bg-white/20'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Fallback Direct Telecom Carrier Button */}
            {receiverPhone && (
              <a
                href={`tel:${receiverPhone}`}
                className="inline-flex items-center gap-1.5 text-xs text-amber-300 hover:text-amber-200 underline font-bold mt-2"
              >
                <PhoneCall size={12} /> Dial Cellular Network ({receiverPhone})
              </a>
            )}
          </div>
        )}

        {/* Live Customer Satisfaction & Sentiment Strip */}
        <div className="w-full mt-4 bg-white/10 border border-white/15 rounded-2xl p-3 backdrop-blur-md space-y-2 text-left">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {sentiment && sentiment.score >= 65 ? (
                <Smile size={15} className="text-emerald-400" />
              ) : sentiment && sentiment.score < 45 ? (
                <Frown size={15} className="text-rose-400" />
              ) : (
                <Activity size={15} className="text-sky-300" />
              )}
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-200">
                Customer Sentiment
              </span>
            </div>
            <span
              className={`text-[10px] font-black px-2 py-0.5 rounded-full font-mono ${
                sentiment
                  ? sentiment.score >= 65
                    ? 'bg-emerald-500 text-slate-950'
                    : sentiment.score >= 45
                    ? 'bg-sky-400 text-slate-950'
                    : 'bg-rose-500 text-white'
                  : 'bg-white/15 text-slate-300'
              }`}
            >
              {isCheckingSentiment
                ? 'Analyzing...'
                : sentiment
                ? `${sentiment.score}% • ${sentiment.label}`
                : 'Listening'}
            </span>
          </div>

          {sentiment?.workerTip && (
            <p className="text-[11px] text-amber-200 font-medium leading-snug">
              Tip: {sentiment.workerTip}
            </p>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!quickToneNote.trim()) return;
              setCallTranscript((prev) => `${prev} Customer: ${quickToneNote.trim()}`.trim());
              setQuickToneNote('');
            }}
            className="flex gap-1.5"
          >
            <input
              type="text"
              value={quickToneNote}
              onChange={(e) => setQuickToneNote(e.target.value)}
              placeholder="Log caller remark to check tone..."
              className="flex-1 bg-black/30 border border-white/15 rounded-xl px-2.5 py-1.5 text-[11px] text-white placeholder-white/45 outline-none"
            />
            <button
              type="submit"
              disabled={!quickToneNote.trim() || isCheckingSentiment}
              className="px-2.5 py-1.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 rounded-xl text-[10px] font-bold text-white cursor-pointer"
            >
              Check
            </button>
          </form>
        </div>
      </div>

      {/* Control Bar */}
      <div className="w-full max-w-sm mx-auto bg-slate-900/80 backdrop-blur-2xl rounded-[2.5rem] p-5 border border-white/10 shadow-2xl flex items-center justify-around">
        {/* Toggle Mute */}
        <button
          onClick={handleToggleMute}
          className={`w-14 h-14 rounded-2xl flex flex-col items-center justify-center gap-1 transition-all active:scale-95 ${
            isMuted ? 'bg-red-500/20 text-red-400 border border-red-500/30' : 'bg-white/10 text-white hover:bg-white/20'
          }`}
          title={isMuted ? 'Unmute' : 'Mute'}
        >
          {isMuted ? <MicOff size={22} /> : <Mic size={22} />}
          <span className="text-[9px] font-bold uppercase">{isMuted ? 'Muted' : 'Mic'}</span>
        </button>

        {/* Toggle Video */}
        <button
          onClick={() => {
            if (callType === 'audio') {
              setCallType('video');
            } else {
              handleToggleVideo();
            }
          }}
          className={`w-14 h-14 rounded-2xl flex flex-col items-center justify-center gap-1 transition-all active:scale-95 ${
            callType === 'video' && !isVideoDisabled
              ? 'bg-blue-600 text-white shadow-lg'
              : 'bg-white/10 text-white hover:bg-white/20'
          }`}
          title="Video Call"
        >
          {callType === 'video' && !isVideoDisabled ? <Video size={22} /> : <VideoOff size={22} />}
          <span className="text-[9px] font-bold uppercase">Video</span>
        </button>

        {/* End Call Button */}
        <button
          onClick={handleEndCall}
          className="w-16 h-16 bg-red-600 hover:bg-red-700 text-white rounded-full flex items-center justify-center shadow-xl active:scale-90 transition-all ring-4 ring-red-500/30 cursor-pointer"
          title="End Call"
        >
          <PhoneOff size={28} />
        </button>
      </div>
    </div>
  );
};

export default ActiveCallModal;
