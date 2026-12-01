import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  ArrowLeft,
  Sparkles,
  Volume2,
  VolumeX,
  Smile,
  Meh,
  Frown,
  AlertTriangle,
  TrendingUp,
  RefreshCw,
  Send,
  Lightbulb,
  Power,
  CheckCircle2,
  Briefcase,
  Radio,
  MapPin,
  ShieldCheck,
  Receipt,
  Globe,
  ChevronDown,
  Keyboard,
  AudioLines,
  Tag,
  Gauge,
  BadgePercent
} from 'lucide-react';
import { geminiService } from '../services/geminiService';
import { soundService, VoiceTonerPreset } from '../services/soundService';
import { ALL_SUPPORTED_LANGUAGES } from '../services/localizationService';
import { calculateDistanceKm, getLiveGPSLocation } from '../services/locationService';
import { getMapWorkAsJobs } from '../services/mapWorkService';
import {
  useVoiceBookingIntent,
  extractVoiceDiscountsFromUtterance,
  evaluateVoiceDiscountsForWorker
} from '../hooks/useVoiceBookingIntent';
import { VOICE_COMMANDS_LIST, VoiceCommandItem } from './VoiceCommandLegendModal';
import { BookingRecord, Job, UserLocation, VoiceSentimentAnalysis, Worker } from '../types';

export interface LiveVoiceSessionProps {
  onBack: () => void;
  role?: 'worker' | 'customer';
  isWorkerOnline?: boolean;
  onToggleWorkerOnline?: (next?: boolean) => void;
  availableJobs?: Job[];
  onAcceptJob?: (job: Job) => void;
  workerName?: string;
  workerSkills?: string[];
  availableWorkers?: Worker[];
  customerLocation?: UserLocation;
  onUpdateLocation?: (loc: UserLocation) => void;
  customerName?: string;
  activeBooking?: BookingRecord | null;
  selectedLanguage?: string;
  onSelectLanguage?: (lang: string) => void;
  onVoiceBookWorker?: (params: {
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
  }) => BookingRecord;
  onGetNearbyJobs?: (opts?: { speak?: boolean; navigateToJobs?: boolean }) => {
    primaryNearest: { job: Job; distanceKm: number } | null;
    top3: Array<{ job: Job; distanceKm: number }>;
    spokenScript: string;
  };
  onExecuteVoiceCommand?: (cmd: VoiceCommandItem) => void;
  onNavigateView?: (view: string) => void;
  onOpenBillForBooking?: (booking: BookingRecord) => void;
}

interface TranscriptTurn {
  id: string;
  speaker: 'customer' | 'assistant';
  text: string;
  time: string;
}

const WAVEFORM_WEIGHTS = [
  0.16, 0.22, 0.30, 0.24, 0.42, 0.56, 0.48, 0.68, 0.84, 0.62,
  0.76, 0.96, 0.80, 0.58, 0.90, 0.72, 0.52, 0.88, 0.95, 0.66,
  0.82, 0.60, 0.92, 0.74, 0.50, 0.78, 0.64, 0.46, 0.58, 0.38,
  0.44, 0.28, 0.22, 0.16
];

const QUICK_VOICE_COUPONS = [
  { code: 'MONSOON50', label: '₹50 OFF' },
  { code: 'FIRST50', label: '₹100 OFF' },
  { code: 'FEEFREE50', label: '0 Fee' },
  { code: 'DESI20', label: '20% OFF' },
  { code: 'PROVIP150', label: '₹150 VIP' }
];

function downsampleTo16kPcmBase64(input: Float32Array, inputSampleRate: number): string {
  const targetRate = 16000;
  let samples: Float32Array;
  if (!inputSampleRate || Math.abs(inputSampleRate - targetRate) < 100) {
    samples = input;
  } else {
    const ratio = inputSampleRate / targetRate;
    const newLength = Math.max(1, Math.round(input.length / ratio));
    samples = new Float32Array(newLength);
    for (let i = 0; i < newLength; i++) {
      const srcIdx = i * ratio;
      const low = Math.floor(srcIdx);
      const high = Math.min(input.length - 1, low + 1);
      const frac = srcIdx - low;
      samples[i] = input[low] * (1 - frac) + input[high] * frac;
    }
  }

  const int16 = new Int16Array(samples.length);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    int16[i] = s < 0 ? s * 32768 : s * 32767;
  }

  const bytes = new Uint8Array(int16.buffer);
  let binary = '';
  const chunkSize = 8192;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

const LiveVoiceSession: React.FC<LiveVoiceSessionProps> = ({
  onBack,
  role = 'worker',
  isWorkerOnline = true,
  onToggleWorkerOnline,
  availableJobs = [],
  onAcceptJob,
  workerName = 'Saarthi Pro',
  workerSkills = [],
  availableWorkers = [],
  customerLocation,
  onUpdateLocation,
  customerName = 'Anant Sharma',
  activeBooking = null,
  selectedLanguage = 'Hinglish',
  onSelectLanguage,
  onVoiceBookWorker,
  onGetNearbyJobs,
  onExecuteVoiceCommand,
  onNavigateView,
  onOpenBillForBooking
}) => {
  const [isRefreshingLocation, setIsRefreshingLocation] = useState(false);
  const [isActive, setIsActive] = useState(false);
  const [isCommandOnlyMode, setIsCommandOnlyMode] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isSpeakerMuted, setIsSpeakerMuted] = useState(false);
  const [callSeconds, setCallSeconds] = useState(0);
  const [voiceRms, setVoiceRms] = useState(0);
  const [waveTick, setWaveTick] = useState(0);
  const [turns, setTurns] = useState<TranscriptTurn[]>([]);
  const [liveDraftText, setLiveDraftText] = useState('');
  const [manualUtterance, setManualUtterance] = useState('');
  const [localLanguage, setLocalLanguage] = useState<string>(selectedLanguage || 'Hinglish');

  // Customer bargain + coupon state (spoken OR quick-entered)
  const [bargainOfferInput, setBargainOfferInput] = useState<string>('');
  const [couponInput, setCouponInput] = useState<string>('');
  const [latestQuote, setLatestQuote] = useState<{
    workerName: string;
    originalPrice: number;
    bargainedPrice?: number;
    bargainNote?: string;
    couponCode?: string;
    couponValid?: boolean;
    couponDiscount: number;
    couponMessage?: string;
    convenienceFee: number;
    finalPrice: number;
  } | null>(null);

  // Worker matched profession jobs from voice search
  const [voiceMatchedJobs, setVoiceMatchedJobs] = useState<Job[]>([]);

  const [sentimentData, setSentimentData] = useState<VoiceSentimentAnalysis | null>(null);
  const [sentimentHistory, setSentimentHistory] = useState<
    Array<{ score: number; sentiment: VoiceSentimentAnalysis['sentiment']; time: string }>
  >([]);
  const [isAnalyzingSentiment, setIsAnalyzingSentiment] = useState(false);
  const [isAiResponding, setIsAiResponding] = useState(false);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);
  const [sentimentError, setSentimentError] = useState<string | null>(null);
  const [tonerPreset, setTonerPreset] = useState<VoiceTonerPreset>('warm_saarthi');
  const [lastExecutedCommand, setLastExecutedCommand] = useState<{
    phrase: string;
    result: string;
    time: string;
  } | null>(null);
  const [voiceBookedRecord, setVoiceBookedRecord] = useState<BookingRecord | null>(activeBooking || null);

  const audioContextRef = useRef<AudioContext | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const outputGainRef = useRef<GainNode | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const sessionRef = useRef<any>(null);
  const recognitionRef = useRef<any>(null);
  const nextStartTimeRef = useRef(0);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const lastAnalyzedTranscriptRef = useRef<string>('');
  const latestEnergyRef = useRef<'quiet' | 'normal' | 'loud' | 'intense'>('normal');
  const isMutedRef = useRef(false);
  const isActiveRef = useRef(false);
  const isCommandOnlyModeRef = useRef(false);
  const lastBookedTimestampRef = useRef<number>(0);
  const lastCallerUtteranceRef = useRef<string>('');
  const intentionalCloseRef = useRef<boolean>(false);
  const wsFallbackTriggeredRef = useRef<boolean>(false);
  const wsReplyTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wsConnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inputTranscriptBufferRef = useRef<string>('');
  const inputTranscriptTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastDispatchedCommandRef = useRef<{ key: string; ts: number }>({ key: '', ts: 0 });
  const speechRecRetryCountRef = useRef<number>(0);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    isActiveRef.current = isActive;
  }, [isActive]);

  useEffect(() => {
    isCommandOnlyModeRef.current = isCommandOnlyMode;
  }, [isCommandOnlyMode]);

  const workersSortedByDistance = useMemo(() => {
    const hasCoords =
      typeof customerLocation?.lat === 'number' && typeof customerLocation?.lng === 'number';
    return [...availableWorkers]
      .map((w) => {
        const computedDist =
          hasCoords &&
          w.location &&
          typeof w.location.lat === 'number' &&
          typeof w.location.lng === 'number'
            ? calculateDistanceKm(
                customerLocation!.lat,
                customerLocation!.lng,
                w.location.lat,
                w.location.lng
              )
            : typeof w.distance === 'number'
            ? w.distance
            : 999;
        return { ...w, distance: computedDist };
      })
      .sort((a, b) => {
        const aOnline = a.isOnline !== false ? 0 : 1;
        const bOnline = b.isOnline !== false ? 0 : 1;
        if (aOnline !== bOnline) return aOnline - bOnline;
        const distDiff = (a.distance ?? 999) - (b.distance ?? 999);
        if (Math.abs(distDiff) > 0.2) return distDiff;
        return (b.rating || 4.8) - (a.rating || 4.8);
      });
  }, [availableWorkers, customerLocation?.lat, customerLocation?.lng]);

  const combinedAvailableJobs = useMemo(
    () => getMapWorkAsJobs(customerLocation, availableJobs),
    [customerLocation, availableJobs]
  );

  const jobsSortedByDistance = useMemo(() => {
    const hasCoords =
      typeof customerLocation?.lat === 'number' && typeof customerLocation?.lng === 'number';
    return combinedAvailableJobs
      .filter((j) => j.status === 'pending' || j.status === 'incomplete')
      .map((j) => {
        const computedDist =
          hasCoords &&
          j.coordinates &&
          typeof j.coordinates.lat === 'number' &&
          typeof j.coordinates.lng === 'number'
            ? calculateDistanceKm(
                customerLocation!.lat,
                customerLocation!.lng,
                j.coordinates.lat,
                j.coordinates.lng
              )
            : undefined;
        return { job: j, distanceKm: computedDist };
      })
      .sort((a, b) => {
        const da = a.distanceKm ?? 999;
        const db = b.distanceKm ?? 999;
        if (Math.abs(da - db) > 0.5) return da - db;
        if (a.job.isEmergency !== b.job.isEmergency) return a.job.isEmergency ? -1 : 1;
        return (b.job.price || 0) - (a.job.price || 0);
      });
  }, [combinedAvailableJobs, customerLocation?.lat, customerLocation?.lng]);

  const {
    detectBookWorkerIntent,
    validateAndResolveAvailableWorker,
    createVoiceBooking
  } = useVoiceBookingIntent({
    availableWorkers: workersSortedByDistance,
    onVoiceBookWorker
  });

  useEffect(() => {
    if (selectedLanguage) {
      setLocalLanguage(selectedLanguage);
    }
  }, [selectedLanguage]);

  const buildWsContextPayload = useCallback(() => {
    const offerNum = Number(bargainOfferInput);
    const locationLabel =
      customerLocation?.formattedAddress ||
      [customerLocation?.area, customerLocation?.city].filter(Boolean).join(', ') ||
      'India';
    return {
      role,
      customerName,
      customerLocation: locationLabel,
      customerArea: customerLocation?.area || '',
      customerCity: customerLocation?.city || '',
      customerLat: customerLocation?.lat,
      customerLng: customerLocation?.lng,
      workerName,
      workerSkills,
      workerCity: customerLocation?.city || customerLocation?.area || 'India',
      isWorkerOnline,
      language: localLanguage,
      preAppliedOfferInr: Number.isFinite(offerNum) && offerNum > 0 ? Math.round(offerNum) : 0,
      preAppliedCouponCode: couponInput.trim().toUpperCase(),
      pendingJobs: jobsSortedByDistance.slice(0, 15).map(({ job: j, distanceKm }) => ({
        id: j.id,
        title: j.title,
        category: j.category,
        description: j.description,
        location: j.location,
        price: j.price,
        isEmergency: j.isEmergency,
        distanceKm,
        lat: j.coordinates?.lat,
        lng: j.coordinates?.lng
      })),
      workers: workersSortedByDistance.slice(0, 30).map((w) => ({
        id: w.id,
        name: w.name,
        skills: w.skills,
        basePrice: w.basePrice ?? 600,
        rating: w.rating,
        distance: w.distance,
        city: w.city,
        verified: Boolean(w.verified),
        isPriorityFeatured: Boolean(w.isPriorityFeatured),
        isOnline: w.isOnline !== false,
        isVolunteer: Boolean(w.isVolunteer)
      }))
    };
  }, [
    bargainOfferInput,
    couponInput,
    role,
    customerName,
    customerLocation,
    workerName,
    workerSkills,
    isWorkerOnline,
    localLanguage,
    jobsSortedByDistance,
    workersSortedByDistance
  ]);

  // Keep live WebSocket context synced with customer location, role, nearby workers/jobs, and bargain/coupon state
  useEffect(() => {
    if (!sessionRef.current?.sendContext) return;
    sessionRef.current.sendContext(buildWsContextPayload());
  }, [buildWsContextPayload]);

  const handleRefreshVoiceLocation = async () => {
    if (isRefreshingLocation) return;
    setIsRefreshingLocation(true);
    try {
      const liveLoc = await getLiveGPSLocation();
      onUpdateLocation?.(liveLoc);
      setSessionNotice(`Live location synced: ${liveLoc.area}, ${liveLoc.city}`);
    } catch {
      setSessionNotice('Could not refresh GPS right now — using active selected location.');
    } finally {
      setIsRefreshingLocation(false);
    }
  };

  const currentLangMeta =
    ALL_SUPPORTED_LANGUAGES.find((l) => l.id === localLanguage) || ALL_SUPPORTED_LANGUAGES[2];
  const speechBcp47 = currentLangMeta?.bcp47 || 'en-IN';

  // Gentle idle/active waveform animation clock
  useEffect(() => {
    if (!isActive && !isAiResponding && !isConnecting) return;
    const iv = setInterval(() => setWaveTick((t) => (t + 1) % 1000), 110);
    return () => clearInterval(iv);
  }, [isActive, isAiResponding, isConnecting]);

  const decodeAudioData = async (data: Uint8Array, ctx: AudioContext) => {
    const dataInt16 = new Int16Array(data.buffer);
    const frameCount = dataInt16.length;
    const buffer = ctx.createBuffer(1, frameCount, 24000);
    const channelData = buffer.getChannelData(0);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i] / 32768.0;
    }
    return buffer;
  };

  useEffect(() => {
    if (turns.length === 0 && !liveDraftText && !isAiResponding) return;
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [turns, liveDraftText, isAiResponding]);

  const appendTurn = useCallback(
    (speaker: 'customer' | 'assistant', rawText: string, isChunk = false) => {
      if (!rawText || !rawText.trim()) return;
      const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      setTurns((prev) => {
        const last = prev[prev.length - 1];
        if (isChunk && last && last.speaker === speaker && last.text.length < 360) {
          const merged = `${last.text}${rawText}`
            .replace(/\s{2,}/g, ' ')
            .replace(/\s+([?.!,;:])/g, '$1')
            .trim();
          return [...prev.slice(0, -1), { ...last, text: merged, time }];
        }
        const text = rawText.replace(/\s+/g, ' ').trim();
        return [
          ...prev.slice(-11),
          { id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, speaker, text, time }
        ];
      });
    },
    []
  );

  const speakCommandFeedback = useCallback(
    (msg: string) => {
      if (!isSpeakerMuted) {
        soundService.playVoiceCommandAckTone(tonerPreset);
      }
      if (isSpeakerMuted || typeof window === 'undefined' || !window.speechSynthesis) return;
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(msg);
        utter.lang = speechBcp47;
        if (tonerPreset === 'warm_saarthi') {
          utter.pitch = 0.96;
          utter.rate = 0.98;
        } else if (tonerPreset === 'crisp_dispatch') {
          utter.pitch = 1.08;
          utter.rate = 1.12;
        } else {
          utter.pitch = 1.02;
          utter.rate = 1.03;
        }
        window.speechSynthesis.speak(utter);
      } catch {}
    },
    [isSpeakerMuted, tonerPreset, speechBcp47]
  );

  const pendingJobs = useMemo(
    () => jobsSortedByDistance.map((item) => item.job),
    [jobsSortedByDistance]
  );

  const handleLanguageChange = (nextLang: string) => {
    setLocalLanguage(nextLang);
    onSelectLanguage?.(nextLang);
    if (sessionRef.current?.sendContext) {
      sessionRef.current.sendContext({ language: nextLang });
    }
  };

  const cleanupSession = useCallback(() => {
    if (wsConnectTimeoutRef.current) {
      clearTimeout(wsConnectTimeoutRef.current);
      wsConnectTimeoutRef.current = null;
    }
    if (wsReplyTimeoutRef.current) {
      clearTimeout(wsReplyTimeoutRef.current);
      wsReplyTimeoutRef.current = null;
    }
    if (inputTranscriptTimerRef.current) {
      clearTimeout(inputTranscriptTimerRef.current);
      inputTranscriptTimerRef.current = null;
    }
    inputTranscriptBufferRef.current = '';
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    try {
      recognitionRef.current?.stop();
    } catch {}
    recognitionRef.current = null;

    try {
      scriptProcessorRef.current?.disconnect();
    } catch {}
    scriptProcessorRef.current = null;

    try {
      sessionRef.current?.close();
    } catch {}
    sessionRef.current = null;

    sourcesRef.current.forEach((s) => {
      try {
        s.stop();
      } catch {}
    });
    sourcesRef.current.clear();

    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }

    try {
      if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
        audioContextRef.current.close();
      }
    } catch {}
    audioContextRef.current = null;

    try {
      if (outputAudioContextRef.current && outputAudioContextRef.current.state !== 'closed') {
        outputAudioContextRef.current.close();
      }
    } catch {}
    outputAudioContextRef.current = null;
    outputGainRef.current = null;

    isActiveRef.current = false;
    isCommandOnlyModeRef.current = false;
    setIsActive(false);
    setIsConnecting(false);
    setVoiceRms(0);
  }, []);

  const executeVoiceCommand = useCallback(
    (rawText: string) => {
      const normalized = rawText.trim().toLowerCase();
      if (!normalized) return false;
      const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

      const guardDedupe = (key: string) => {
        const now = Date.now();
        if (lastDispatchedCommandRef.current.key === key && now - lastDispatchedCommandRef.current.ts < 2800) {
          return false;
        }
        lastDispatchedCommandRef.current = { key, ts: now };
        return true;
      };

      // "Get Nearby Jobs" (5km radius filter + top 3 AI voice readout + nearest primary job suggestion)
      if (
        normalized === 'get nearby jobs' ||
        normalized.includes('get nearby jobs') ||
        normalized.includes('nearby jobs') ||
        normalized.includes('5km') ||
        normalized.includes('5 km') ||
        normalized.includes('paas ke kaam') ||
        normalized.includes('nearest job')
      ) {
        if (!guardDedupe('cmd-nearby-jobs')) return true;
        if (onGetNearbyJobs) {
          const res = onGetNearbyJobs({ speak: true, navigateToJobs: false });
          const displayJobs = res.top3.length > 0
            ? res.top3.map((item) => item.job)
            : res.primaryNearest
            ? [res.primaryNearest.job]
            : [];
          if (displayJobs.length > 0) {
            setVoiceMatchedJobs(displayJobs);
          }
          setLastExecutedCommand({
            phrase: rawText.trim(),
            result: res.primaryNearest
              ? `Primary: ${res.primaryNearest.job.title} (${res.primaryNearest.distanceKm.toFixed(1)} km) · ${res.top3.length} within 5km`
              : res.spokenScript,
            time: nowStr
          });
          appendTurn('assistant', res.spokenScript);
          return true;
        }

        const within5KmTop3 = jobsSortedByDistance
          .filter((item) => (item.distanceKm ?? 999) <= 5)
          .slice(0, 3);
        const primary = within5KmTop3[0] || jobsSortedByDistance[0] || null;
        if (primary) {
          const targets = within5KmTop3.length > 0 ? within5KmTop3 : [primary];
          setVoiceMatchedJobs(targets.map((t) => t.job));
          const summary =
            within5KmTop3.length > 0
              ? `Found ${within5KmTop3.length} closest jobs within 5km. Primary nearest task: ${primary.job.title} (${(primary.distanceKm ?? 1.2).toFixed(1)} km, ₹${primary.job.price}). ` +
                within5KmTop3
                  .map(
                    (t, idx) =>
                      `#${idx + 1}: ${t.job.title} at ${t.job.location} (${(t.distanceKm ?? 1.2).toFixed(1)} km, ₹${t.job.price})`
                  )
                  .join('; ')
              : `Primary nearest available task: ${primary.job.title} at ${primary.job.location} (${(primary.distanceKm ?? 1.2).toFixed(1)} km, ₹${primary.job.price}).`;
          setLastExecutedCommand({ phrase: rawText.trim(), result: summary, time: nowStr });
          appendTurn('assistant', summary);
          speakCommandFeedback(summary);
          return true;
        }
      }

      // App-level Navigation, Civic Radar, SOS & Quick Booking commands (bridged to App.tsx handleExecuteVoiceCommand)
      const findLegendCmd = (id: string): VoiceCommandItem | undefined =>
        VOICE_COMMANDS_LIST.find((c) => c.id === id);

      let matchedLegendCmd: VoiceCommandItem | undefined;
      if (
        normalized.includes('sos emergency') ||
        normalized.includes('trigger sos') ||
        normalized.includes('emergency sos') ||
        normalized.includes('emergency plumber') ||
        normalized.includes('short circuit sos')
      ) {
        matchedLegendCmd = findLegendCmd('cmd-sos');
      } else if (
        normalized.includes('dump truck') ||
        normalized.includes('track truck') ||
        normalized.includes('kachre ki gaadi') ||
        normalized.includes('garbage truck') ||
        normalized.includes('swachhata radar')
      ) {
        matchedLegendCmd = findLegendCmd('cmd-truck');
      } else if (
        normalized.includes('open map') ||
        normalized.includes('google map') ||
        normalized.includes('map kholo') ||
        normalized.includes('aas paas ke karigar') ||
        normalized.includes('aas-paas ke karigar')
      ) {
        matchedLegendCmd = findLegendCmd('cmd-map');
      } else if (
        normalized.includes('show jobs dashboard') ||
        normalized.includes('jobs dashboard') ||
        normalized.includes('gigs dikhao') ||
        normalized.includes('open jobs')
      ) {
        matchedLegendCmd = findLegendCmd('cmd-jobs');
      } else if (
        normalized.includes('open 0% wallet') ||
        normalized.includes('open wallet') ||
        normalized.includes('wallet check karo') ||
        normalized.includes('tax certificate')
      ) {
        matchedLegendCmd = findLegendCmd('cmd-wallet');
      } else if (
        role === 'customer' &&
        !/(for\s*\d+|rupees|rs\b|₹|coupon|monsoon|first50|feefree|desi20|provip)/i.test(normalized)
      ) {
        // Simple legend-style booking navigation phrases (bargained/coupon utterances route to conversational AI booking)
        if (normalized === 'book plumber' || normalized.includes('plumber book karo') || normalized.includes('nal leak')) {
          matchedLegendCmd = findLegendCmd('cmd-plumber');
        } else if (
          normalized === 'book electrician' ||
          normalized.includes('bijli wala chahiye') ||
          normalized.includes('mcb switchboard')
        ) {
          matchedLegendCmd = findLegendCmd('cmd-electrician');
        } else if (
          normalized === 'book ac repair' ||
          normalized.includes('ac service karwana') ||
          normalized.includes('cooling nahi ho rahi')
        ) {
          matchedLegendCmd = findLegendCmd('cmd-ac');
        }
      }

      if (matchedLegendCmd && (onExecuteVoiceCommand || onNavigateView)) {
        if (!guardDedupe(matchedLegendCmd.id)) return true;
        const resultLabel = `Executing "${matchedLegendCmd.phrase}"`;
        setLastExecutedCommand({ phrase: rawText.trim(), result: resultLabel, time: nowStr });
        appendTurn('assistant', `${matchedLegendCmd.phrase}: ${matchedLegendCmd.actionLabel}`);
        intentionalCloseRef.current = true;
        cleanupSession();
        if (onExecuteVoiceCommand) {
          onExecuteVoiceCommand(matchedLegendCmd);
        } else if (matchedLegendCmd.actionView) {
          onNavigateView?.(matchedLegendCmd.actionView);
        }
        return true;
      }

      if (role !== 'worker') return false;

      // Skip direct local interception for discovery/questions about profession or nearby jobs
      if (
        /(profession|related|kaun|kya|available|dikhao|batao|bata|list|show|any job|hai kya|\?)/i.test(normalized) &&
        !/(accept|go online|go offline|online ho|offline ho)/i.test(normalized)
      ) {
        return false;
      }

      if (
        normalized.includes('go offline') ||
        normalized.includes('set offline') ||
        normalized.includes('offline ho jao') ||
        normalized.includes('offline karo')
      ) {
        if (!guardDedupe('worker-offline')) return true;
        onToggleWorkerOnline?.(false);
        const result = `${workerName} status switched to OFFLINE on live map.`;
        setLastExecutedCommand({ phrase: rawText.trim(), result, time: nowStr });
        appendTurn('assistant', result);
        speakCommandFeedback('Status set to offline. You are now invisible to new bookings.');
        return true;
      }

      if (
        normalized.includes('go online') ||
        normalized.includes('set online') ||
        normalized.includes('online ho jao') ||
        normalized.includes('online karo')
      ) {
        if (!guardDedupe('worker-online')) return true;
        onToggleWorkerOnline?.(true);
        const result = `${workerName} status switched to ONLINE & Live on Map.`;
        setLastExecutedCommand({ phrase: rawText.trim(), result, time: nowStr });
        appendTurn('assistant', result);
        speakCommandFeedback('You are now online and visible to nearby customers.');
        return true;
      }

      if (
        normalized.includes('accept emergency') ||
        normalized.includes('emergency job accept') ||
        normalized.includes('accept urgent') ||
        normalized.includes('emergency kaam lo')
      ) {
        const nearestItem =
          jobsSortedByDistance.find((item) => item.job.isEmergency) || jobsSortedByDistance[0];
        const target = pendingJobs.find((j) => j.isEmergency) || pendingJobs[0] || nearestItem?.job;
        if (!target) {
          return false;
        }
        if (!guardDedupe(`accept-emergency-${target.id}`)) return true;
        onAcceptJob?.(target);
        const result = `Accepted job: ${target.title} (₹${target.price})`;
        setLastExecutedCommand({ phrase: rawText.trim(), result, time: nowStr });
        appendTurn('assistant', result);
        speakCommandFeedback(`Accepted ${target.title} for ${target.price} rupees.`);
        return true;
      }

      if (
        normalized.includes('accept first job') ||
        normalized.includes('accept next job') ||
        normalized.includes('kaam accept karo') ||
        normalized.includes('accept job')
      ) {
        const target = pendingJobs[0] || jobsSortedByDistance[0]?.job;
        if (!target) {
          return false;
        }
        if (!guardDedupe(`accept-first-${target.id}`)) return true;
        onAcceptJob?.(target);
        const result = `Accepted job: ${target.title} (₹${target.price})`;
        setLastExecutedCommand({ phrase: rawText.trim(), result, time: nowStr });
        appendTurn('assistant', result);
        speakCommandFeedback(`Accepted ${target.title} for ${target.price} rupees.`);
        return true;
      }

      return false;
    },
    [
      role,
      onToggleWorkerOnline,
      onAcceptJob,
      onGetNearbyJobs,
      onExecuteVoiceCommand,
      onNavigateView,
      cleanupSession,
      pendingJobs,
      jobsSortedByDistance,
      workerName,
      appendTurn,
      speakCommandFeedback
    ]
  );

  const performRealVoiceBooking = useCallback(
    (params: {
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
      skipServerPost?: boolean;
    }): BookingRecord | null => {
      if (!onVoiceBookWorker) return null;
      const now = Date.now();
      if (now - lastBookedTimestampRef.current < 2000 && voiceBookedRecord?.worker.id === params.worker.id) {
        return voiceBookedRecord;
      }
      lastBookedTimestampRef.current = now;
      const created = createVoiceBooking({
        worker: params.worker,
        serviceTitle: params.serviceTitle,
        offeredPriceInr: params.overrideIds?.bargainedPrice ?? params.bargainedPrice,
        couponCode: params.overrideIds?.couponCode ?? params.couponCode,
        couponDiscount: params.overrideIds?.couponDiscount ?? params.couponDiscount,
        overrideIds: params.overrideIds,
        openBillModal: false,
        skipServerPost: params.skipServerPost
      });
      if (created) {
        setVoiceBookedRecord(created);
      }
      return created;
    },
    [onVoiceBookWorker, voiceBookedRecord, createVoiceBooking]
  );

  const runHttpAiTurn = useCallback(
    async (clean: string, activeOfferInr?: number, activeCouponCode?: string) => {
      setIsAiResponding(true);
      setSessionError(null);
      setSentimentError(null);
      try {
        const locationLabel =
          customerLocation?.formattedAddress ||
          [customerLocation?.area, customerLocation?.city].filter(Boolean).join(', ') ||
          'India';
        const workersPayload = workersSortedByDistance.slice(0, 24).map((w) => ({
          id: w.id,
          name: w.name,
          skills: w.skills,
          basePrice: w.basePrice ?? 600,
          rating: w.rating,
          distance: w.distance,
          city: w.city,
          verified: Boolean(w.verified),
          isPriorityFeatured: Boolean(w.isPriorityFeatured),
          isOnline: w.isOnline !== false,
          isVolunteer: Boolean(w.isVolunteer)
        }));

        const aiRes = await geminiService.processLiveCallTurn({
          userMessage: clean,
          history: turns.slice(-6).map((t) => ({ speaker: t.speaker, text: t.text })),
          role: role === 'customer' ? 'customer' : 'worker',
          workerName,
          workerSkills,
          workerCity: customerLocation?.city || customerLocation?.area || 'India',
          isWorkerOnline,
          pendingJobs: jobsSortedByDistance.slice(0, 15).map(({ job: j, distanceKm }) => ({
            id: j.id,
            title: j.title,
            category: j.category,
            description: j.description,
            location: j.location,
            price: j.price,
            isEmergency: j.isEmergency,
            distanceKm
          })),
          availableWorkers: workersPayload,
          customerLocation: locationLabel,
          customerArea: customerLocation?.area || '',
          customerCity: customerLocation?.city || '',
          customerLat: customerLocation?.lat,
          customerLng: customerLocation?.lng,
          offeredPriceInr: activeOfferInr,
          couponCode: activeCouponCode,
          audioEnergyLevel: latestEnergyRef.current,
          callDurationSec: callSeconds,
          language: localLanguage || 'Hinglish'
        });

        const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

        if (Array.isArray(aiRes.matchedJobs) && aiRes.matchedJobs.length > 0) {
          const matchedFull = aiRes.matchedJobs
            .map(
              (mj) =>
                combinedAvailableJobs.find((aj) => aj.id === mj.id) ||
                availableJobs.find((aj) => aj.id === mj.id)
            )
            .filter(Boolean) as Job[];
          setVoiceMatchedJobs(matchedFull);
        }

        const effectiveOfferInr =
          activeOfferInr ??
          (Number(aiRes.offeredPriceInr) > 0 ? Math.round(Number(aiRes.offeredPriceInr)) : undefined) ??
          aiRes.bookingQuote?.bargainedPrice;
        const effectiveCouponCode =
          activeCouponCode ||
          aiRes.couponCode?.trim().toUpperCase() ||
          aiRes.bookingQuote?.couponCode?.trim().toUpperCase();

        if (role === 'customer' && aiRes.bookingQuote) {
          setLatestQuote(aiRes.bookingQuote);
          if (aiRes.bookingQuote.couponValid && aiRes.bookingQuote.couponCode) {
            setCouponInput(aiRes.bookingQuote.couponCode);
          }
          if (aiRes.bookingQuote.bargainedPrice) {
            setBargainOfferInput(String(aiRes.bookingQuote.bargainedPrice));
          }
        }

        const wantsBooking =
          role === 'customer' && (aiRes.action === 'book_worker' || detectBookWorkerIntent(clean));

        let spokenReply = aiRes.reply;

        if (wantsBooking) {
          const availability = validateAndResolveAvailableWorker({
            workerId: aiRes.bookingQuote?.workerId || aiRes.selectedWorkerId,
            workerName: aiRes.bookingQuote?.workerName || aiRes.selectedWorkerName,
            skill: aiRes.bookingCategory,
            utterance: clean
          });

          if (!availability.available || !availability.worker) {
            spokenReply =
              availability.reason ||
              'No verified online worker matched that request right now. Please select an available worker on the dashboard.';
          } else if (onVoiceBookWorker) {
            const matched = availability.worker;
            const title =
              aiRes.serviceTitle?.trim() ||
              `${aiRes.bookingCategory || matched.skills[0] || 'Home'} Service Visit`;

            // Re-evaluate bargain + coupon directly against the validated online worker so discounts never drop
            const evaluated = evaluateVoiceDiscountsForWorker(
              matched,
              effectiveOfferInr,
              effectiveCouponCode
            );

            setLatestQuote({
              workerId: matched.id,
              workerName: matched.name,
              originalPrice: evaluated.originalPrice,
              bargainedPrice: evaluated.bargainedPrice,
              bargainStatus: evaluated.bargainStatus,
              bargainNote: evaluated.bargainNote,
              couponCode: evaluated.couponCode,
              couponValid: evaluated.couponValid,
              couponDiscount: evaluated.couponDiscount,
              couponMessage: evaluated.couponMessage,
              convenienceFee: evaluated.convenienceFee,
              finalPrice: evaluated.finalPrice
            });

            const created = performRealVoiceBooking({
              worker: matched,
              serviceTitle: title,
              bargainedPrice: evaluated.bargainedPrice,
              couponCode: evaluated.couponValid ? evaluated.couponCode : undefined,
              couponDiscount: evaluated.couponValid ? evaluated.couponDiscount : 0
            });
            if (created) {
              const parts: string[] = [
                `Booked ${created.worker.name} for ${created.serviceCategory}.`
              ];
              if (created.bargainedPrice && created.bargainedPrice < created.originalPrice) {
                parts.push(`Bargain rate ₹${created.bargainedPrice} (down from ₹${created.originalPrice}).`);
              }
              if (created.couponDiscount > 0 && created.couponCode) {
                parts.push(`Coupon ${created.couponCode} saved ₹${created.couponDiscount}.`);
              }
              parts.push(
                created.finalPrice === 0
                  ? `Total ₹0 (Community Volunteer). Booking ID ${created.id}, Start OTP ${created.otpStartCode}.`
                  : `Final Payable ₹${created.finalPrice}. Booking ID ${created.id}, Start OTP ${created.otpStartCode}.`
              );
              spokenReply = parts.join(' ');
              setLastExecutedCommand({
                phrase: clean,
                result: `Booked ${created.worker.name} (#${created.id}) · ₹${created.finalPrice} · OTP ${created.otpStartCode}`,
                time: nowStr
              });
            }
          }
        }

        appendTurn('assistant', spokenReply);
        speakCommandFeedback(spokenReply);

        if (role === 'worker') {
          if (aiRes.action === 'go_online') {
            onToggleWorkerOnline?.(true);
            setLastExecutedCommand({
              phrase: clean,
              result: `${workerName} status switched to ONLINE & Live on Map.`,
              time: nowStr
            });
          } else if (aiRes.action === 'go_offline') {
            onToggleWorkerOnline?.(false);
            setLastExecutedCommand({
              phrase: clean,
              result: `${workerName} status switched to OFFLINE on live map.`,
              time: nowStr
            });
          } else if (aiRes.action === 'accept_matching_job') {
            const target =
              (aiRes.selectedJobId && pendingJobs.find((j) => j.id === aiRes.selectedJobId)) ||
              voiceMatchedJobs[0] ||
              pendingJobs[0];
            if (target) {
              onAcceptJob?.(target);
              setLastExecutedCommand({
                phrase: clean,
                result: `Accepted profession-matched job: ${target.title} (₹${target.price})`,
                time: nowStr
              });
            }
          } else if (aiRes.action === 'accept_emergency_job') {
            const target = pendingJobs.find((j) => j.isEmergency) || pendingJobs[0];
            if (target) {
              onAcceptJob?.(target);
              setLastExecutedCommand({
                phrase: clean,
                result: `Accepted emergency job: ${target.title} (₹${target.price})`,
                time: nowStr
              });
            }
          } else if (aiRes.action === 'accept_first_job') {
            const target =
              (aiRes.selectedJobId && pendingJobs.find((j) => j.id === aiRes.selectedJobId)) || pendingJobs[0];
            if (target) {
              onAcceptJob?.(target);
              setLastExecutedCommand({
                phrase: clean,
                result: `Accepted job: ${target.title} (₹${target.price})`,
                time: nowStr
              });
            }
          }
        }

        if (aiRes.sentiment) {
          setSentimentData(aiRes.sentiment);
          setSentimentHistory((prev) => [
            ...prev.slice(-9),
            { score: aiRes.sentiment.score, sentiment: aiRes.sentiment.sentiment, time: aiRes.sentiment.analyzedAt }
          ]);
          const upcomingSnippet = [
            ...turns.map((t) => `${t.speaker === 'customer' ? 'Customer' : 'Saarthi'}: ${t.text}`),
            `Customer: ${clean}`,
            `Saarthi: ${spokenReply}`
          ]
            .join('\n')
            .trim();
          lastAnalyzedTranscriptRef.current = upcomingSnippet;
        }
      } catch (err: any) {
        if (role === 'customer' && detectBookWorkerIntent(clean) && onVoiceBookWorker) {
          const availability = validateAndResolveAvailableWorker({ utterance: clean });
          if (!availability.available || !availability.worker) {
            const msg =
              availability.reason ||
              'No verified online worker matched that request right now. Please select an available worker on the dashboard.';
            appendTurn('assistant', msg);
            speakCommandFeedback(msg);
          } else {
            const matched = availability.worker;
            const evaluated = evaluateVoiceDiscountsForWorker(
              matched,
              activeOfferInr,
              activeCouponCode
            );
            setLatestQuote({
              workerId: matched.id,
              workerName: matched.name,
              originalPrice: evaluated.originalPrice,
              bargainedPrice: evaluated.bargainedPrice,
              bargainStatus: evaluated.bargainStatus,
              bargainNote: evaluated.bargainNote,
              couponCode: evaluated.couponCode,
              couponValid: evaluated.couponValid,
              couponDiscount: evaluated.couponDiscount,
              couponMessage: evaluated.couponMessage,
              convenienceFee: evaluated.convenienceFee,
              finalPrice: evaluated.finalPrice
            });
            const created = performRealVoiceBooking({
              worker: matched,
              serviceTitle: `${availability.requestedTrade || matched.skills[0] || 'Home'} Service Visit`,
              bargainedPrice: evaluated.bargainedPrice,
              couponCode: evaluated.couponValid ? evaluated.couponCode : undefined,
              couponDiscount: evaluated.couponValid ? evaluated.couponDiscount : 0
            });
            if (created) {
              const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
              const parts: string[] = [`Booked ${created.worker.name} for ${created.serviceCategory}.`];
              if (created.bargainedPrice && created.bargainedPrice < created.originalPrice) {
                parts.push(`Bargain rate ₹${created.bargainedPrice} (down from ₹${created.originalPrice}).`);
              }
              if (created.couponDiscount > 0 && created.couponCode) {
                parts.push(`Coupon ${created.couponCode} saved ₹${created.couponDiscount}.`);
              }
              parts.push(
                created.finalPrice === 0
                  ? `Total ₹0 (Community Volunteer). Booking ID ${created.id}, Start OTP ${created.otpStartCode}.`
                  : `Final Payable ₹${created.finalPrice}. Booking ID ${created.id}, Start OTP ${created.otpStartCode}.`
              );
              const spokenReply = parts.join(' ');
              appendTurn('assistant', spokenReply);
              speakCommandFeedback(spokenReply);
              setLastExecutedCommand({
                phrase: clean,
                result: `Booked ${created.worker.name} (#${created.id}) · ₹${created.finalPrice} · OTP ${created.otpStartCode}`,
                time: nowStr
              });
            }
          }
        } else {
          const errMsg = err?.message || 'AI voice assistant could not respond right now.';
          setSessionError(errMsg);
          setSentimentError(errMsg);
          appendTurn('assistant', `Unable to reach Saarthi Voice AI right now (${errMsg}). Please try again.`);
          speakCommandFeedback('Sorry, I could not reach the voice service right now. Please try again.');
        }
      } finally {
        setIsAiResponding(false);
      }
    },
    [
      turns,
      role,
      workerName,
      workerSkills,
      isWorkerOnline,
      pendingJobs,
      jobsSortedByDistance,
      combinedAvailableJobs,
      availableJobs,
      workersSortedByDistance,
      customerLocation,
      callSeconds,
      localLanguage,
      voiceMatchedJobs,
      appendTurn,
      speakCommandFeedback,
      onToggleWorkerOnline,
      onAcceptJob,
      detectBookWorkerIntent,
      validateAndResolveAvailableWorker,
      onVoiceBookWorker,
      performRealVoiceBooking
    ]
  );

  const askAiVoiceAssistant = useCallback(
    async (utterance: string) => {
      const clean = utterance.trim();
      if (!clean) return;
      lastCallerUtteranceRef.current = `${lastCallerUtteranceRef.current} ${clean}`.trim().slice(-500);

      const parsedOfferNum = Number(bargainOfferInput);
      const fallbackOfferInr = Number.isFinite(parsedOfferNum) && parsedOfferNum > 0 ? parsedOfferNum : undefined;
      const fallbackCouponCode = couponInput.trim().toUpperCase() || undefined;
      const { offeredPriceInr: activeOfferInr, couponCode: activeCouponCode } =
        role === 'customer'
          ? extractVoiceDiscountsFromUtterance(clean, fallbackOfferInr, fallbackCouponCode)
          : { offeredPriceInr: undefined, couponCode: undefined };

      if (role === 'customer') {
        if (activeOfferInr && String(activeOfferInr) !== bargainOfferInput) {
          setBargainOfferInput(String(activeOfferInr));
        }
        if (activeCouponCode && activeCouponCode !== couponInput.trim().toUpperCase()) {
          setCouponInput(activeCouponCode);
        }
      }

      if (sessionRef.current?.sendClientText) {
        if (role === 'customer') {
          sessionRef.current.sendContext?.({
            preAppliedOfferInr: activeOfferInr || 0,
            preAppliedCouponCode: activeCouponCode || ''
          });
        }
        const prefixHints: string[] = [];
        if (role === 'customer' && activeOfferInr) prefixHints.push(`bargain offer ₹${activeOfferInr}`);
        if (role === 'customer' && activeCouponCode) prefixHints.push(`apply coupon ${activeCouponCode}`);
        const messageForWs = prefixHints.length > 0 ? `${clean} [${prefixHints.join(', ')}]` : clean;
        if (sessionRef.current.sendClientText(messageForWs)) {
          setIsAiResponding(true);
          setSessionError(null);
          if (wsReplyTimeoutRef.current) {
            clearTimeout(wsReplyTimeoutRef.current);
          }
          wsReplyTimeoutRef.current = setTimeout(() => {
            wsReplyTimeoutRef.current = null;
            runHttpAiTurn(clean, activeOfferInr, activeCouponCode);
          }, 6500);
          return;
        }
      }

      await runHttpAiTurn(clean, activeOfferInr, activeCouponCode);
    },
    [role, bargainOfferInput, couponInput, runHttpAiTurn]
  );

  const handleCallerUtterance = useCallback(
    (rawText: string) => {
      const clean = rawText.trim();
      if (!clean) return;
      appendTurn('customer', clean);
      const handledCommand = executeVoiceCommand(clean);
      if (!handledCommand) {
        askAiVoiceAssistant(clean);
      }
    },
    [appendTurn, executeVoiceCommand, askAiVoiceAssistant]
  );

  const startCommandOnlyVoiceSession = useCallback(
    (opts?: unknown) => {
      const parsedOpts =
        opts && typeof opts === 'object' && ('silentFallback' in opts || 'notice' in opts)
          ? (opts as { silentFallback?: boolean; notice?: string })
          : {};
      const silentFallback = Boolean(parsedOpts.silentFallback);

      setSessionError(null);
      setSessionNotice(parsedOpts.notice || null);
      setSentimentError(null);
      setIsConnecting(false);
      setIsCommandOnlyMode(true);
      isCommandOnlyModeRef.current = true;
      setIsActive(true);
      isActiveRef.current = true;
      intentionalCloseRef.current = false;
      speechRecRetryCountRef.current = 0;
      if (!silentFallback) {
        setCallSeconds(0);
      }

      if (!silentFallback) {
        const greeting =
          role === 'worker'
            ? `Namaste ${workerName}! Main Saarthi AI Voice Co-Pilot hoon. Poochiye "Mere profession ka paas me koi kaam hai?" ya "Go online" boliye.`
            : `Namaste! Main Saarthi Customer Voice Assistant hoon. Aap bargain price ya coupon code bol kar worker book kar sakte hain.`;
        appendTurn('assistant', greeting);
        speakCommandFeedback(greeting);
      }

      const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRec) {
        try {
          recognitionRef.current?.stop();
        } catch {}
        const startRecognitionInstance = () => {
          if (intentionalCloseRef.current || !isActiveRef.current || !isCommandOnlyModeRef.current) return;
          try {
            const rec = new SpeechRec();
            rec.continuous = true;
            rec.interimResults = true;
            rec.lang = speechBcp47;
            rec.onresult = (event: any) => {
              speechRecRetryCountRef.current = 0;
              let interim = '';
              let finalChunk = '';
              for (let i = event.resultIndex; i < event.results.length; i++) {
                const txt = event.results[i][0]?.transcript || '';
                if (event.results[i].isFinal) {
                  finalChunk += txt + ' ';
                } else {
                  interim += txt;
                }
              }
              setLiveDraftText(interim.trim());
              if (finalChunk.trim()) {
                handleCallerUtterance(finalChunk);
                setLiveDraftText('');
              }
            };
            rec.onerror = (ev: any) => {
              const code = ev?.error || 'unknown';
              if (code === 'not-allowed' || code === 'service-not-allowed') {
                setSessionError('Microphone access was denied. Enable mic permission or type your command below.');
                isCommandOnlyModeRef.current = false;
              } else if (code === 'audio-capture') {
                setSessionError('No active microphone found. Check mic device or type below.');
                isCommandOnlyModeRef.current = false;
              } else if (code === 'no-speech') {
                setSessionNotice('Listening in Hands-Free mode — speak clearly or type below.');
              }
            };
            rec.onend = () => {
              if (
                intentionalCloseRef.current ||
                !isActiveRef.current ||
                !isCommandOnlyModeRef.current ||
                isMutedRef.current
              ) {
                return;
              }
              if (speechRecRetryCountRef.current < 4) {
                speechRecRetryCountRef.current += 1;
                setTimeout(() => {
                  startRecognitionInstance();
                }, 300);
              }
            };
            rec.start();
            recognitionRef.current = rec;
          } catch (err: any) {
            setSessionNotice(
              err?.message || 'Voice mic unavailable — type your command below to talk to Saarthi AI.'
            );
          }
        };
        startRecognitionInstance();
      } else {
        setSessionNotice('Browser speech recognition unavailable — type your message below to talk to Saarthi AI.');
      }
    },
    [role, workerName, speechBcp47, appendTurn, speakCommandFeedback, handleCallerUtterance]
  );

  const runSentimentAnalysis = useCallback(
    async (transcriptText: string) => {
      const clean = transcriptText.trim();
      if (clean.length < 3) return;
      if (clean === lastAnalyzedTranscriptRef.current) return;

      lastAnalyzedTranscriptRef.current = clean;
      setIsAnalyzingSentiment(true);
      setSentimentError(null);
      try {
        const analysis = await geminiService.analyzeVoiceSentiment({
          transcript: clean,
          audioEnergyLevel: latestEnergyRef.current,
          callDurationSec: callSeconds,
          language: localLanguage || 'Hinglish'
        });
        setSentimentData(analysis);
        setSentimentHistory((prev) => [
          ...prev.slice(-9),
          { score: analysis.score, sentiment: analysis.sentiment, time: analysis.analyzedAt }
        ]);
      } catch (err: any) {
        setSentimentError(err?.message || 'Unable to analyze call sentiment right now.');
      } finally {
        setIsAnalyzingSentiment(false);
      }
    },
    [callSeconds, localLanguage]
  );

  useEffect(() => {
    const customerOnly = turns
      .map((t) => `${t.speaker === 'customer' ? 'Customer' : 'Saarthi'}: ${t.text}`)
      .join('\n')
      .trim();
    const combined = liveDraftText.trim()
      ? `${customerOnly}\nCustomer (live): ${liveDraftText.trim()}`.trim()
      : customerOnly;

    if (combined.length < 4) return;

    const timer = setTimeout(() => {
      runSentimentAnalysis(combined);
    }, 1800);

    return () => clearTimeout(timer);
  }, [turns, liveDraftText, runSentimentAnalysis]);

  useEffect(() => {
    if (!isActive) return;
    const iv = setInterval(() => setCallSeconds((s) => s + 1), 1000);
    return () => clearInterval(iv);
  }, [isActive]);

  useEffect(() => {
    return () => {
      intentionalCloseRef.current = true;
      cleanupSession();
    };
  }, [cleanupSession]);

  const startSession = async () => {
    cleanupSession();
    intentionalCloseRef.current = false;
    wsFallbackTriggeredRef.current = false;
    setSessionError(null);
    setSessionNotice(null);
    setSentimentError(null);
    setIsConnecting(true);
    setIsCommandOnlyMode(false);
    setCallSeconds(0);

    const triggerSeamlessFallback = (reason?: string) => {
      if (intentionalCloseRef.current || wsFallbackTriggeredRef.current) return;
      wsFallbackTriggeredRef.current = true;
      const friendlyReason = reason || 'Switched seamlessly to Hands-Free AI Co-Pilot mode — speak or type normally.';
      console.warn('[LiveVoiceSession] Using Hands-Free AI Co-Pilot:', friendlyReason);
      cleanupSession();
      startCommandOnlyVoiceSession({
        silentFallback: true,
        notice: 'Switched to Hands-Free AI Co-Pilot mode — speak into mic or type below to talk to Saarthi AI.'
      });
    };
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      audioContextRef.current = new AudioCtx({ sampleRate: 16000 });
      outputAudioContextRef.current = new AudioCtx({ sampleRate: 24000 });
      await audioContextRef.current.resume().catch(() => {});
      await outputAudioContextRef.current.resume().catch(() => {});

      const outputGain = outputAudioContextRef.current.createGain();
      outputGain.gain.value = isSpeakerMuted ? 0 : 1;
      outputGain.connect(outputAudioContextRef.current.destination);
      outputGainRef.current = outputGain;

      const analyser = audioContextRef.current.createAnalyser();
      analyser.fftSize = 256;
      analyserRef.current = analyser;

      const dataArr = new Uint8Array(analyser.frequencyBinCount);
      const updateMeter = () => {
        if (!analyserRef.current) return;
        analyserRef.current.getByteTimeDomainData(dataArr);
        let sumSq = 0;
        for (let i = 0; i < dataArr.length; i++) {
          const norm = (dataArr[i] - 128) / 128;
          sumSq += norm * norm;
        }
        const rms = Math.sqrt(sumSq / dataArr.length);
        const pct = Math.min(100, Math.round(rms * 320));
        setVoiceRms(isMutedRef.current ? 0 : pct);
        latestEnergyRef.current = pct > 72 ? 'intense' : pct > 42 ? 'loud' : pct > 12 ? 'normal' : 'quiet';
        rafRef.current = requestAnimationFrame(updateMeter);
      };
      rafRef.current = requestAnimationFrame(updateMeter);

      // Watchdog prevents isConnecting from hanging if Live Voice WS handshake stalls
      wsConnectTimeoutRef.current = setTimeout(() => {
        wsConnectTimeoutRef.current = null;
        if (!isActiveRef.current && !intentionalCloseRef.current) {
          triggerSeamlessFallback('Live voice connection timed out — switched to Hands-Free AI Co-Pilot mode.');
        }
      }, 8000);

      const sessionPromise = geminiService.connectLiveVoice({
        onopen: () => {
          if (wsConnectTimeoutRef.current) {
            clearTimeout(wsConnectTimeoutRef.current);
            wsConnectTimeoutRef.current = null;
          }
          setIsConnecting(false);
          setIsActive(true);
          isActiveRef.current = true;
          sessionPromise.then((session) => {
            session.sendContext?.(buildWsContextPayload());
          });
          if (!audioContextRef.current || !mediaStreamRef.current) return;

          const source = audioContextRef.current.createMediaStreamSource(mediaStreamRef.current);
          source.connect(analyser);

          const scriptProcessor = audioContextRef.current.createScriptProcessor(4096, 1, 1);
          scriptProcessorRef.current = scriptProcessor;
          const actualSampleRate = audioContextRef.current.sampleRate || 16000;

          scriptProcessor.onaudioprocess = (e) => {
            if (isMutedRef.current) return;
            const inputData = e.inputBuffer.getChannelData(0);
            const base64 = downsampleTo16kPcmBase64(inputData, actualSampleRate);

            sessionPromise.then((session) => {
              session.sendRealtimeInput({ audio: { data: base64, mimeType: 'audio/pcm;rate=16000' } });
            });
          };
          source.connect(scriptProcessor);
          scriptProcessor.connect(audioContextRef.current.destination);
        },
        onmessage: async (msg) => {
          if (msg.toolAction?.action === 'accept_job' && msg.toolAction.job) {
            const tj = msg.toolAction.job;
            const fullJob =
              combinedAvailableJobs.find((j) => j.id === tj.id) ||
              availableJobs.find((j) => j.id === tj.id) ||
              tj;
            onAcceptJob?.(fullJob);
            const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            setLastExecutedCommand({
              phrase: 'Voice job acceptance',
              result: `Accepted ${fullJob.title} (₹${fullJob.price})`,
              time: nowStr
            });
            return;
          }

          if (msg.toolAction?.action === 'book_worker' && msg.toolAction.booking) {
            const tb = msg.toolAction.booking;
            const availability = validateAndResolveAvailableWorker({
              workerId: tb.workerId,
              workerName: tb.workerName,
              skill: tb.skill,
              utterance: lastCallerUtteranceRef.current
            });
            const matchedWorker = availability.worker;
            if (matchedWorker) {
              const fallbackOffer = Number(bargainOfferInput);
              const extracted = extractVoiceDiscountsFromUtterance(
                lastCallerUtteranceRef.current,
                tb.bargainedPrice !== undefined
                  ? Number(tb.bargainedPrice)
                  : Number.isFinite(fallbackOffer) && fallbackOffer > 0
                  ? fallbackOffer
                  : undefined,
                tb.couponCode || couponInput.trim() || undefined
              );
              const evalDiscounts = evaluateVoiceDiscountsForWorker(
                matchedWorker,
                extracted.offeredPriceInr,
                extracted.couponCode
              );
              const created = performRealVoiceBooking({
                worker: matchedWorker,
                serviceTitle: tb.serviceTitle || `${tb.skill || matchedWorker.skills[0] || 'Home'} Service Visit`,
                bargainedPrice: evalDiscounts.bargainedPrice,
                couponCode: evalDiscounts.couponValid ? evalDiscounts.couponCode : undefined,
                couponDiscount: evalDiscounts.couponValid ? evalDiscounts.couponDiscount : 0,
                overrideIds: {
                  bookingId: tb.bookingId,
                  billInvoiceId: tb.billInvoiceId,
                  otpStartCode: tb.otpStartCode,
                  originalPrice: evalDiscounts.originalPrice,
                  bargainedPrice: evalDiscounts.bargainedPrice,
                  couponCode: evalDiscounts.couponValid ? evalDiscounts.couponCode : undefined,
                  couponDiscount: evalDiscounts.couponValid ? evalDiscounts.couponDiscount : 0,
                  convenienceFee: evalDiscounts.convenienceFee,
                  finalPrice: evalDiscounts.finalPrice,
                  etaMinutes: Number(tb.etaMinutes ?? 12)
                },
                skipServerPost: true
              });
              if (created) {
                const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                setLastExecutedCommand({
                  phrase: 'Voice booking confirmed',
                  result: `Booked ${created.worker.name} (#${created.id}) · ₹${created.finalPrice} · OTP ${created.otpStartCode}`,
                  time: nowStr
                });
              }
            }
            return;
          }

          if (msg.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data && outputAudioContextRef.current) {
            if (wsReplyTimeoutRef.current) {
              clearTimeout(wsReplyTimeoutRef.current);
              wsReplyTimeoutRef.current = null;
            }
            if (outputAudioContextRef.current.state === 'suspended') {
              await outputAudioContextRef.current.resume().catch(() => {});
            }
            const base64 = msg.serverContent.modelTurn.parts[0].inlineData.data;
            const binary = atob(base64);
            const bytes = new Uint8Array(binary.length);
            for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);

            const buffer = await decodeAudioData(bytes, outputAudioContextRef.current);
            const source = outputAudioContextRef.current.createBufferSource();
            source.buffer = buffer;
            source.connect(outputGainRef.current || outputAudioContextRef.current.destination);

            const start = Math.max(nextStartTimeRef.current, outputAudioContextRef.current.currentTime);
            source.start(start);
            nextStartTimeRef.current = start + buffer.duration;
            sourcesRef.current.add(source);
            source.onended = () => sourcesRef.current.delete(source);
          }

          if (msg.serverContent?.interrupted) {
            sourcesRef.current.forEach((s) => {
              try {
                s.stop();
              } catch {}
            });
            sourcesRef.current.clear();
            nextStartTimeRef.current = 0;
            setIsAiResponding(false);
          }

          if (msg.serverContent?.inputTranscription?.text) {
            const spokenText = msg.serverContent.inputTranscription.text;
            lastCallerUtteranceRef.current = `${lastCallerUtteranceRef.current} ${spokenText}`.trim().slice(-500);
            appendTurn('customer', spokenText, true);

            // Accumulate partial Live API inputTranscription chunks before running local command matching
            inputTranscriptBufferRef.current = `${inputTranscriptBufferRef.current} ${spokenText}`
              .replace(/\s+/g, ' ')
              .trim();
            if (inputTranscriptTimerRef.current) {
              clearTimeout(inputTranscriptTimerRef.current);
            }
            inputTranscriptTimerRef.current = setTimeout(() => {
              const phrase = inputTranscriptBufferRef.current.trim();
              inputTranscriptBufferRef.current = '';
              inputTranscriptTimerRef.current = null;
              if (phrase) {
                executeVoiceCommand(phrase);
              }
            }, 650);
          }
          if (msg.serverContent?.outputTranscription?.text) {
            if (wsReplyTimeoutRef.current) {
              clearTimeout(wsReplyTimeoutRef.current);
              wsReplyTimeoutRef.current = null;
            }
            if (inputTranscriptTimerRef.current) {
              clearTimeout(inputTranscriptTimerRef.current);
              inputTranscriptTimerRef.current = null;
            }
            if (inputTranscriptBufferRef.current.trim()) {
              const phrase = inputTranscriptBufferRef.current.trim();
              inputTranscriptBufferRef.current = '';
              executeVoiceCommand(phrase);
            }
            appendTurn('assistant', msg.serverContent.outputTranscription.text, true);
          }
          if (msg.serverContent?.turnComplete) {
            if (wsReplyTimeoutRef.current) {
              clearTimeout(wsReplyTimeoutRef.current);
              wsReplyTimeoutRef.current = null;
            }
            if (inputTranscriptTimerRef.current) {
              clearTimeout(inputTranscriptTimerRef.current);
              inputTranscriptTimerRef.current = null;
            }
            if (inputTranscriptBufferRef.current.trim()) {
              const phrase = inputTranscriptBufferRef.current.trim();
              inputTranscriptBufferRef.current = '';
              executeVoiceCommand(phrase);
            }
            setIsAiResponding(false);
          }
        },
        onerror: (e) => {
          const msg = e instanceof Error ? e.message : 'Live voice WebSocket unavailable.';
          triggerSeamlessFallback(msg);
        },
        onclose: (ev: any) => {
          if (intentionalCloseRef.current || wsFallbackTriggeredRef.current) {
            return;
          }
          if (ev?.code && ev.code !== 1000) {
            triggerSeamlessFallback(`WebSocket closed (code ${ev.code})`);
            return;
          }
          cleanupSession();
        }
      });

      sessionRef.current = await sessionPromise;
    } catch (e: any) {
      const msg = e?.message || 'Microphone access is required for Live Voice.';
      setSessionError(msg);
      setIsConnecting(false);
      intentionalCloseRef.current = true;
      cleanupSession();
    }
  };

  const handleToggleMic = () => {
    if (!isActive && !isConnecting) {
      startCommandOnlyVoiceSession();
      return;
    }
    const nextMuted = !isMuted;
    isMutedRef.current = nextMuted;
    setIsMuted(nextMuted);
    mediaStreamRef.current?.getAudioTracks().forEach((track) => {
      track.enabled = !nextMuted;
    });
  };

  const handleToggleSpeaker = () => {
    const nextSpeakerMuted = !isSpeakerMuted;
    setIsSpeakerMuted(nextSpeakerMuted);
    if (outputGainRef.current) {
      outputGainRef.current.gain.value = nextSpeakerMuted ? 0 : 1;
    }
    if (nextSpeakerMuted && typeof window !== 'undefined' && window.speechSynthesis) {
      try {
        window.speechSynthesis.cancel();
      } catch {}
    }
  };

  const handleEndAndExit = () => {
    intentionalCloseRef.current = true;
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      try {
        window.speechSynthesis.cancel();
      } catch {}
    }
    cleanupSession();
    onBack();
  };

  const handleManualCheckSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = manualUtterance.trim();
    if (!clean) return;
    if (!isActive && !isConnecting) {
      setIsCommandOnlyMode(true);
      isCommandOnlyModeRef.current = true;
      setIsActive(true);
      isActiveRef.current = true;
    }
    setManualUtterance('');
    handleCallerUtterance(clean);
  };

  const formattedClock = `${String(Math.floor(callSeconds / 60)).padStart(2, '0')}:${String(callSeconds % 60).padStart(2, '0')}`;
  const activeInitial = ((role === 'worker' ? workerName : customerName) || 'S').trim().charAt(0).toUpperCase();
  const sentimentScore = sentimentData ? sentimentData.score : null;
  const thumbLeftPct = sentimentScore !== null ? Math.max(2, Math.min(98, sentimentScore)) : 50;

  const statusChipLabel = isConnecting
    ? 'Connecting...'
    : isAiResponding
    ? 'Speaking...'
    : isActive && !isMuted
    ? 'Listening...'
    : isMuted
    ? 'Mic Muted'
    : 'Ready · Tap Mic or Call';

  return (
    <div className="fixed inset-0 z-[150] bg-[#F4F7FC] text-slate-900 overflow-y-auto animate-in fade-in duration-300">
      {/* Subtle Frost Ambient Glows */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-28 -left-24 w-96 h-96 rounded-full bg-sky-200/45 blur-3xl" />
        <div className="absolute -bottom-32 -right-24 w-[28rem] h-[28rem] rounded-full bg-orange-200/40 blur-3xl" />
      </div>

      <div className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 py-4 sm:py-6 min-h-full flex flex-col justify-between gap-4">
        {/* Top Header matching Live Voice Assistant design */}
        <header className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleEndAndExit}
              className="p-2 rounded-full bg-white/90 hover:bg-white border border-slate-200/80 text-slate-700 shadow-xs transition-all cursor-pointer"
              title="Go Back"
              aria-label="Go Back"
            >
              <ArrowLeft size={17} />
            </button>

            <div className="flex items-center gap-2.5">
              {/* Custom Audio Waveform Equalizer Glyph */}
              <div className="w-9 h-9 rounded-2xl bg-sky-50 border border-sky-200/80 flex items-center justify-center shadow-2xs">
                <AudioLines size={20} className="text-blue-600" />
              </div>
              <div>
                <h1 className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-900 leading-none">
                  Live Voice Assistant
                </h1>
                <p className="text-xs font-medium text-slate-500 mt-1">
                  Talk. Understand. Support.
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 flex-wrap">
            {/* Active GPS Location Chip */}
            <button
              type="button"
              onClick={handleRefreshVoiceLocation}
              disabled={isRefreshingLocation}
              title={customerLocation?.formattedAddress || 'Tap to refresh live GPS location'}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-slate-200/90 hover:border-blue-300 text-slate-700 text-xs font-semibold shadow-2xs transition-all cursor-pointer max-w-[200px]"
            >
              <MapPin size={13} className={`text-blue-600 shrink-0 ${isRefreshingLocation ? 'animate-pulse' : ''}`} />
              <span className="truncate">
                {isRefreshingLocation
                  ? 'Locating...'
                  : [customerLocation?.area, customerLocation?.city].filter(Boolean).join(', ') || 'Set GPS'}
              </span>
              <RefreshCw size={11} className={`text-slate-400 shrink-0 ${isRefreshingLocation ? 'animate-spin' : ''}`} />
            </button>

            {/* 30+ Languages Dropdown Selector */}
            <div className="relative flex items-center bg-white border border-slate-200/90 rounded-full px-3 py-1.5 shadow-2xs">
              <Globe size={14} className="text-slate-600 mr-1.5 shrink-0" />
              <select
                value={localLanguage}
                onChange={(e) => handleLanguageChange(e.target.value)}
                aria-label="Select Voice Language"
                className="appearance-none bg-transparent pr-5 text-xs font-semibold text-slate-800 outline-none cursor-pointer"
              >
                <option value={localLanguage}>
                  30+ Languages ({currentLangMeta?.label || localLanguage})
                </option>
                {ALL_SUPPORTED_LANGUAGES.map((lang) => (
                  <option key={lang.id} value={lang.id}>
                    {lang.native}
                  </option>
                ))}
              </select>
              <ChevronDown size={13} className="text-slate-500 pointer-events-none absolute right-2.5" />
            </div>

            {/* Online Status Pill */}
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200/90 text-emerald-700 text-xs font-bold shadow-2xs">
              <span className={`w-2 h-2 rounded-full bg-emerald-500 ${isActive ? 'animate-pulse' : ''}`} />
              <span>{isActive ? `Online · ${formattedClock}` : 'Online'}</span>
            </div>

            {/* Monogram Circle */}
            <div
              className="w-8 h-8 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 text-white font-extrabold text-xs flex items-center justify-center shadow-sm select-none"
              title={role === 'worker' ? `${workerName} (Karigar Mode)` : `${customerName} (Customer Mode)`}
            >
              {activeInitial}
            </div>
          </div>
        </header>

        {/* Main Stage */}
        <main className="flex-1 flex flex-col gap-4 justify-center">
          {/* CARD 1: Real-time Sentiment */}
          <section className="bg-white/95 backdrop-blur-md rounded-[1.5rem] border border-slate-200/80 shadow-[0_10px_30px_-14px_rgba(15,23,42,0.12)] p-4 sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-full bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shrink-0">
                  {sentimentData?.sentiment === 'frustrated' ? (
                    <Frown size={22} className="text-rose-500" />
                  ) : sentimentData?.sentiment === 'concerned' ? (
                    <AlertTriangle size={22} className="text-amber-500" />
                  ) : sentimentData?.sentiment === 'neutral' ? (
                    <Meh size={22} className="text-slate-500" />
                  ) : (
                    <Smile size={22} className="text-blue-600" />
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-sm sm:text-base font-bold text-slate-900 leading-tight">
                      Real-time Sentiment
                    </h2>
                    {isAnalyzingSentiment && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600">
                        <RefreshCw size={11} className="animate-spin" />
                        <span>Analyzing</span>
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Live customer emotion analysis
                  </p>
                </div>
              </div>

              <div className="text-right">
                <span className="text-[11px] font-semibold text-slate-600 block">
                  Satisfaction Score
                </span>
                <span className="text-2xl sm:text-[26px] font-extrabold text-slate-900 tabular-nums leading-tight">
                  {sentimentScore !== null ? `${sentimentScore}%` : '--%'}
                </span>
              </div>
            </div>

            {/* Gradient Bar + Thumb Indicator */}
            <div className="mt-4">
              <div className="relative h-2.5 w-full rounded-full bg-gradient-to-r from-[#FF6B35] via-[#FACC15] via-[#A7F3D0] to-[#10B981] shadow-inner">
                {sentimentScore !== null && (
                  <span
                    className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-white border-2 border-slate-900 shadow-md transition-all duration-500"
                    style={{ left: `${thumbLeftPct}%` }}
                  />
                )}
              </div>
              <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 mt-2">
                <span className="inline-flex items-center gap-1 text-rose-600">
                  <Frown size={13} />
                  <span>Frustrated</span>
                </span>
                <span className="inline-flex items-center gap-1 text-slate-500">
                  <Meh size={13} />
                  <span>Neutral</span>
                </span>
                <span className="inline-flex items-center gap-1 text-emerald-600">
                  <Smile size={13} />
                  <span>Satisfied</span>
                </span>
              </div>
            </div>

            {sentimentData && (
              <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1.5 text-slate-700">
                  <Lightbulb size={14} className="text-amber-500 shrink-0" />
                  <span className="font-medium">{sentimentData.workerTip}</span>
                </div>
                {sentimentHistory.length > 1 && (
                  <div className="flex items-center gap-1">
                    {sentimentHistory.slice(-5).map((item, idx) => (
                      <span
                        key={idx}
                        className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[10px] font-bold tabular-nums"
                      >
                        {item.score}%
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {sentimentError && (
              <p className="mt-2.5 text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                {sentimentError}
              </p>
            )}
          </section>

          {/* CARD 2: Split Voice Radar + Live Insights */}
          <section className="bg-white/95 backdrop-blur-md rounded-[1.5rem] border border-slate-200/80 shadow-[0_10px_30px_-14px_rgba(15,23,42,0.12)] overflow-hidden grid grid-cols-1 md:grid-cols-[1.65fr_1fr]">
            {/* Left: Voice Orb & Dual-Tone Waveform */}
            <div className="p-5 sm:p-6 flex items-center gap-4 sm:gap-5">
              {/* Circular Glowing Mic Orb */}
              <button
                type="button"
                onClick={handleToggleMic}
                className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-gradient-to-b from-blue-50 to-sky-100/80 flex items-center justify-center shrink-0 shadow-[0_0_28px_rgba(59,130,246,0.18)] ring-4 ring-blue-50/80 hover:scale-105 active:scale-95 transition-all cursor-pointer"
                title={isActive ? (isMuted ? 'Unmute Mic' : 'Mute Mic') : 'Tap to activate voice listening'}
              >
                <div
                  className={`w-14 h-14 sm:w-16 sm:h-16 rounded-full flex items-center justify-center transition-all ${
                    isMuted
                      ? 'bg-rose-100 text-rose-600'
                      : isActive
                      ? 'bg-blue-500 text-white shadow-md shadow-blue-500/30'
                      : 'bg-blue-100 text-blue-600'
                  }`}
                >
                  {isMuted ? <MicOff size={26} /> : <Mic size={26} />}
                </div>
              </button>

              {/* Radar Title + Dual-Tone Waveform Bars + Status Chip */}
              <div className="flex-1 min-w-0">
                <h2 className="text-sm sm:text-base font-extrabold text-slate-900 tracking-tight truncate">
                  Saarthi Native Voice &amp; Tone Radar
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Real-time voice insights
                </p>

                {/* Animated Dual-Tone Blue-to-Orange Equalizer */}
                <div className="mt-3.5 h-12 flex items-center justify-between gap-[3px]">
                  {WAVEFORM_WEIGHTS.map((weight, idx) => {
                    const isBlueHalf = idx < 15;
                    const energyBoost = isActive
                      ? Math.max(0.25, voiceRms / 95) *
                        (0.65 + 0.35 * Math.sin((waveTick + idx) * 0.65))
                      : isAiResponding
                      ? 0.5 + 0.45 * Math.sin((waveTick + idx) * 0.8)
                      : 0.55;
                    const heightPct = Math.round(Math.max(12, Math.min(100, weight * 100 * energyBoost)));
                    return (
                      <span
                        key={idx}
                        className={`w-[3px] rounded-full transition-all duration-150 ${
                          isBlueHalf
                            ? 'bg-gradient-to-b from-sky-400 to-blue-600'
                            : 'bg-gradient-to-b from-amber-400 to-orange-500'
                        }`}
                        style={{ height: `${heightPct}%` }}
                      />
                    );
                  })}
                </div>

                <div className="mt-3 flex justify-center">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 border border-blue-100 text-blue-600 text-[11px] font-semibold">
                    <span className={`w-1.5 h-1.5 rounded-full bg-blue-500 ${isActive || isAiResponding ? 'animate-ping' : ''}`} />
                    <span>{statusChipLabel}</span>
                  </span>
                </div>
              </div>
            </div>

            {/* Right: Live Insights Panel */}
            <div className="p-5 sm:p-6 border-t md:border-t-0 md:border-l border-slate-100 flex flex-col justify-center gap-2.5 bg-slate-50/40">
              <div className="flex items-center gap-2 mb-0.5">
                <span className="w-7 h-7 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center">
                  <Lightbulb size={15} />
                </span>
                <h3 className="text-sm font-extrabold text-slate-900">Live Insights</h3>
              </div>

              <div className="bg-white rounded-xl border border-slate-100 px-3 py-2 flex items-center justify-between text-xs shadow-2xs">
                <span className="inline-flex items-center gap-2 font-medium text-slate-600">
                  <Smile size={14} className="text-emerald-500" />
                  <span>Sentiment</span>
                </span>
                <span className="font-bold text-slate-800 truncate max-w-[120px]">
                  {sentimentData ? sentimentData.label : '--'}
                </span>
              </div>

              <div className="bg-white rounded-xl border border-slate-100 px-3 py-2 flex items-center justify-between text-xs shadow-2xs">
                <span className="inline-flex items-center gap-2 font-medium text-slate-600">
                  <AudioLines size={14} className="text-blue-500" />
                  <span>Tone</span>
                </span>
                <span className="font-bold text-slate-800 truncate max-w-[120px]">
                  {sentimentData ? sentimentData.toneLabel || sentimentData.emotionTag : '--'}
                </span>
              </div>

              <div className="bg-white rounded-xl border border-slate-100 px-3 py-2 flex items-center justify-between text-xs shadow-2xs">
                <span className="inline-flex items-center gap-2 font-medium text-slate-600">
                  <Gauge size={14} className="text-indigo-500" />
                  <span>Speaking Pace</span>
                </span>
                <span className="font-bold text-slate-800 truncate max-w-[120px]">
                  {sentimentData
                    ? sentimentData.speakingPace ||
                      (latestEnergyRef.current === 'intense' ? 'Brisk' : 'Balanced')
                    : '--'}
                </span>
              </div>
            </div>
          </section>

          {sessionNotice && !sessionError && (
            <div className="p-3 bg-sky-50 border border-sky-200 rounded-2xl text-xs text-sky-800 font-semibold">
              {sessionNotice}
            </div>
          )}

          {sessionError && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-700 font-semibold">
              {sessionError}
            </div>
          )}

          {/* Prompt Bar */}
          <form
            onSubmit={handleManualCheckSubmit}
            className="bg-white/95 rounded-2xl border border-slate-200/90 shadow-sm p-1.5 pl-3.5 flex items-center gap-2"
          >
            <Keyboard size={18} className="text-slate-400 shrink-0" />
            <input
              type="text"
              value={manualUtterance}
              onChange={(e) => setManualUtterance(e.target.value)}
              placeholder={
                role === 'customer'
                  ? 'Talk or type to Saarthi AI (e.g., "Book electrician for 500 with MONSOON50")...'
                  : 'Talk or type to Saarthi AI (e.g., "Koi paas me mere profession se related kaam hai?")...'
              }
              className="flex-1 bg-transparent py-2 text-xs sm:text-sm text-slate-900 placeholder-slate-400 outline-none"
            />
            <button
              type="submit"
              disabled={!manualUtterance.trim() || isAiResponding}
              className="px-4 sm:px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#FF7E29] to-[#EA580C] hover:from-[#F97316] hover:to-[#C2410C] disabled:opacity-50 text-white text-xs sm:text-sm font-bold flex items-center gap-1.5 shadow-sm cursor-pointer transition-all"
            >
              {isAiResponding ? <RefreshCw size={14} className="animate-spin" /> : <Send size={14} />}
              <span>{isAiResponding ? 'Replying' : 'Send / Talk'}</span>
            </button>
          </form>

          {/* Live Conversation Transcripts (positioned directly beneath the prompt bar) */}
          {(turns.length > 0 || liveDraftText || isAiResponding) && (
            <section className="bg-white/95 rounded-2xl border border-slate-200/90 p-3.5 max-h-56 overflow-y-auto space-y-2 text-xs shadow-sm">
              {turns.map((turn) => (
                <div key={turn.id} className="flex items-start gap-2.5">
                  <span
                    className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-md shrink-0 mt-0.5 ${
                      turn.speaker === 'customer'
                        ? 'bg-orange-100 text-orange-800'
                        : 'bg-blue-100 text-blue-800'
                    }`}
                  >
                    {turn.speaker === 'customer' ? 'You' : 'Saarthi'}
                  </span>
                  <span className="text-slate-800 leading-relaxed flex-1">{turn.text}</span>
                </div>
              ))}
              {liveDraftText && (
                <p className="text-orange-600 italic">Listening: {liveDraftText}...</p>
              )}
              {isAiResponding && (
                <div className="flex items-center gap-1.5 text-blue-600 font-semibold">
                  <RefreshCw size={12} className="animate-spin" />
                  <span>Saarthi AI is replying...</span>
                </div>
              )}
              <div ref={transcriptEndRef} />
            </section>
          )}

          {/* Customer Bargain & Coupon Bar (so customers can bargain + apply coupons seamlessly in Voice) */}
          {role === 'customer' && (
            <div className="bg-white/90 rounded-2xl border border-slate-200/80 p-3 space-y-2.5 shadow-2xs">
              <div className="flex flex-wrap items-center gap-2 justify-between">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                  <BadgePercent size={15} className="text-orange-600" />
                  <span>Voice Bargain &amp; Coupon Pre-Apply</span>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {QUICK_VOICE_COUPONS.map((cp) => (
                    <button
                      key={cp.code}
                      type="button"
                      onClick={() => setCouponInput(couponInput === cp.code ? '' : cp.code)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition-all cursor-pointer ${
                        couponInput.toUpperCase() === cp.code
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {cp.code} · {cp.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5">
                  <span className="text-[11px] font-bold text-slate-600 shrink-0">Bargain Offer ₹</span>
                  <input
                    type="number"
                    min={100}
                    max={15000}
                    value={bargainOfferInput}
                    onChange={(e) => setBargainOfferInput(e.target.value)}
                    placeholder="e.g. 500"
                    className="w-full bg-transparent text-xs font-bold text-slate-900 outline-none tabular-nums"
                  />
                </div>
                <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5">
                  <Tag size={13} className="text-emerald-600 shrink-0" />
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="Coupon code (e.g. MONSOON50)"
                    className="w-full bg-transparent text-xs font-bold text-slate-900 uppercase outline-none"
                  />
                </div>
              </div>

              {latestQuote && (
                <div className="px-3 py-2 rounded-xl bg-amber-50/80 border border-amber-200/80 text-[11px] flex flex-wrap items-center justify-between gap-2 text-slate-800">
                  <div>
                    <span className="font-bold text-amber-900">{latestQuote.workerName} Quote:</span>{' '}
                    <span className="font-mono font-bold tabular-nums">₹{latestQuote.finalPrice}</span>
                    {latestQuote.bargainedPrice && latestQuote.bargainedPrice < latestQuote.originalPrice && (
                      <span className="ml-1.5 text-emerald-700 font-semibold">
                        (Bargained from ₹{latestQuote.originalPrice} → ₹{latestQuote.bargainedPrice})
                      </span>
                    )}
                    {latestQuote.couponValid && latestQuote.couponDiscount > 0 && (
                      <span className="ml-1.5 text-emerald-700 font-semibold">
                        · Coupon {latestQuote.couponCode} -₹{latestQuote.couponDiscount}
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] text-slate-500">Say &ldquo;Book now&rdquo; to confirm</span>
                </div>
              )}
            </div>
          )}

          {/* Primary Action Buttons */}
          <div className="flex flex-col items-center gap-2.5 pt-1">
            {!isActive && !isConnecting ? (
              <div className="w-full max-w-md flex flex-col gap-2">
                <button
                  type="button"
                  onClick={startSession}
                  className="w-full py-3.5 px-6 rounded-full bg-gradient-to-r from-[#FBBF24] via-[#F97316] to-[#EA580C] hover:brightness-105 text-white font-bold text-sm shadow-lg shadow-orange-500/25 flex items-center justify-center gap-2 active:scale-[0.98] transition-all cursor-pointer"
                >
                  <PhoneCall size={17} />
                  <span>Start Live Voice Call</span>
                </button>
                <button
                  type="button"
                  onClick={startCommandOnlyVoiceSession}
                  className="w-full py-3 px-6 rounded-full bg-white hover:bg-slate-50 border border-slate-200/90 text-slate-800 font-bold text-xs sm:text-sm shadow-xs flex items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  <AudioLines size={16} className="text-slate-700" />
                  <span>Enable Hands-Free Commands</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={handleToggleSpeaker}
                  className={`w-14 h-14 rounded-2xl flex flex-col items-center justify-center gap-0.5 border cursor-pointer transition-all ${
                    isSpeakerMuted
                      ? 'bg-amber-50 border-amber-300 text-amber-700'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                  title={isSpeakerMuted ? 'Unmute Speaker' : 'Mute Speaker'}
                >
                  {isSpeakerMuted ? <VolumeX size={20} /> : <Volume2 size={20} />}
                  <span className="text-[9px] font-bold uppercase">{isSpeakerMuted ? 'Muted' : 'Audio'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleEndAndExit}
                  className="w-16 h-16 bg-rose-600 hover:bg-rose-700 text-white rounded-full flex items-center justify-center shadow-xl shadow-rose-500/30 active:scale-95 transition-all cursor-pointer"
                  title="End Call"
                >
                  <PhoneOff size={26} />
                </button>

                <button
                  type="button"
                  onClick={handleToggleMic}
                  className={`w-14 h-14 rounded-2xl flex flex-col items-center justify-center gap-0.5 border cursor-pointer transition-all ${
                    isMuted
                      ? 'bg-rose-50 border-rose-300 text-rose-700'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                  title={isMuted ? 'Unmute Mic' : 'Mute Mic'}
                >
                  {isMuted ? <MicOff size={20} /> : <Mic size={20} />}
                  <span className="text-[9px] font-bold uppercase">{isMuted ? 'Muted' : 'Mic'}</span>
                </button>
              </div>
            )}
          </div>

          {/* WORKER PROFESSION VOICE DISPATCH PANEL (Shown in Worker mode) */}
          {role === 'worker' && (
            <section className="bg-white/95 rounded-[1.5rem] border border-slate-200/80 shadow-sm p-4 sm:p-5 space-y-3.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
                    <Radio size={18} />
                  </div>
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-900">
                      {workerName} · Profession Voice Radar
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Skills: {workerSkills.length > 0 ? workerSkills.join(', ') : 'General Trade'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold flex items-center gap-1 border ${
                      isWorkerOnline
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-slate-100 text-slate-600 border-slate-200'
                    }`}
                  >
                    <Power size={11} />
                    <span>{isWorkerOnline ? 'Worker Online' : 'Offline'}</span>
                  </span>
                  {isCommandOnlyMode && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                      Hands-Free Active
                    </span>
                  )}
                </div>
              </div>

              {lastExecutedCommand && (
                <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-2 text-xs">
                  <CheckCircle2 size={15} className="text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-emerald-900">
                      &ldquo;{lastExecutedCommand.phrase}&rdquo;
                    </span>{' '}
                    <span className="text-emerald-800">— {lastExecutedCommand.result}</span>
                  </div>
                </div>
              )}

              {/* Voice Toner Studio Presets */}
              <div className="flex items-center justify-between gap-2 flex-wrap bg-slate-50 border border-slate-200/80 rounded-xl px-3 py-2">
                <span className="text-[11px] font-bold text-slate-700 flex items-center gap-1.5">
                  <Volume2 size={13} className="text-blue-600" />
                  <span>Voice Toner Studio</span>
                </span>
                <div className="flex items-center gap-1.5">
                  {([
                    { id: 'warm_saarthi', label: 'Warm Saarthi' },
                    { id: 'studio_hd', label: 'Studio HD' },
                    { id: 'crisp_dispatch', label: 'Crisp Dispatch' }
                  ] as const).map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setTonerPreset(preset.id);
                        soundService.playVoiceCommandAckTone(preset.id);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                        tonerPreset === preset.id
                          ? 'bg-slate-900 text-white shadow-2xs'
                          : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Quick Test Commands + Profession Job Query */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                <button
                  type="button"
                  onClick={() => executeVoiceCommand('Get Nearby Jobs')}
                  className="p-2.5 rounded-xl bg-teal-50 hover:bg-teal-100/80 border border-teal-200 text-left transition-all cursor-pointer"
                >
                  <span className="text-[11px] font-extrabold text-teal-900 block">
                    &ldquo;Get Nearby Jobs&rdquo;
                  </span>
                  <span className="text-[10px] text-teal-700">Top 3 within 5km</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleCallerUtterance('Koi paas me mere profession se related kaam hai?')
                  }
                  className="p-2.5 rounded-xl bg-blue-50 hover:bg-blue-100/80 border border-blue-200 text-left transition-all cursor-pointer"
                >
                  <span className="text-[11px] font-extrabold text-blue-900 block">
                    &ldquo;Mere profession ka kaam?&rdquo;
                  </span>
                  <span className="text-[10px] text-blue-700">Check matching jobs</span>
                </button>
                <button
                  type="button"
                  onClick={() => executeVoiceCommand('Go online')}
                  className="p-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100/80 border border-emerald-200 text-left transition-all cursor-pointer"
                >
                  <span className="text-[11px] font-extrabold text-emerald-900 block">&ldquo;Go online&rdquo;</span>
                  <span className="text-[10px] text-emerald-700">Or &ldquo;Online ho jao&rdquo;</span>
                </button>
                <button
                  type="button"
                  onClick={() => executeVoiceCommand('Accept first job')}
                  className="p-2.5 rounded-xl bg-amber-50 hover:bg-amber-100/80 border border-amber-200 text-left transition-all cursor-pointer"
                >
                  <span className="text-[11px] font-extrabold text-amber-900 block">&ldquo;Accept first job&rdquo;</span>
                  <span className="text-[10px] text-amber-700">Or &ldquo;Kaam accept karo&rdquo;</span>
                </button>
                <button
                  type="button"
                  onClick={() => executeVoiceCommand('Accept emergency job')}
                  className="p-2.5 rounded-xl bg-rose-50 hover:bg-rose-100/80 border border-rose-200 text-left transition-all cursor-pointer"
                >
                  <span className="text-[11px] font-extrabold text-rose-900 block">&ldquo;Emergency job&rdquo;</span>
                  <span className="text-[10px] text-rose-700">Urgent SOS gig</span>
                </button>
              </div>

              {/* Matched / Pending Jobs Queue */}
              {(voiceMatchedJobs.length > 0 || pendingJobs.length > 0) && (
                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                    <Briefcase size={13} className="text-orange-500" />
                    <span>
                      {voiceMatchedJobs.length > 0
                        ? `Matched For Your Profession (${voiceMatchedJobs.length})`
                        : `Nearby Pending Jobs (${pendingJobs.length})`}
                    </span>
                  </span>
                  <div className="grid sm:grid-cols-2 gap-2">
                    {(voiceMatchedJobs.length > 0 ? voiceMatchedJobs : pendingJobs).slice(0, 4).map((job) => (
                      <div
                        key={job.id}
                        className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            {job.isEmergency && (
                              <span className="text-[9px] font-black uppercase bg-rose-600 text-white px-1.5 py-0.5 rounded">
                                SOS
                              </span>
                            )}
                            <span className="font-bold text-slate-900 truncate">{job.title}</span>
                          </div>
                          <span className="text-[10px] text-slate-500 block truncate">
                            {job.category} · {job.location} · ₹{job.price}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            onAcceptJob?.(job);
                            const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                            setLastExecutedCommand({
                              phrase: `Accept ${job.title}`,
                              result: `Accepted job: ${job.title} (₹${job.price})`,
                              time: nowStr
                            });
                          }}
                          className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[10px] font-bold uppercase cursor-pointer shrink-0"
                        >
                          Accept
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}

          {/* Verified Voice Booking Confirmation Card (Customer Role) */}
          {role === 'customer' && voiceMatchedJobs.length > 0 && (
            <section className="bg-white/95 rounded-[1.5rem] p-4 border border-amber-200/90 shadow-sm space-y-2.5 animate-in fade-in duration-300">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-800 flex items-center gap-1.5">
                  <Briefcase size={13} className="text-amber-600" />
                  <span>Live Map Work Available Around You ({voiceMatchedJobs.length})</span>
                </span>
                <span className="text-[10px] font-semibold text-slate-500">Tap to accept &amp; route</span>
              </div>
              <div className="grid sm:grid-cols-2 gap-2">
                {voiceMatchedJobs.slice(0, 4).map((job) => (
                  <div
                    key={job.id}
                    className="p-2.5 rounded-xl bg-amber-50/60 border border-amber-200/80 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        {job.isEmergency && (
                          <span className="text-[9px] font-black uppercase bg-rose-600 text-white px-1.5 py-0.5 rounded">
                            SOS
                          </span>
                        )}
                        <span className="font-bold text-slate-900 truncate">{job.title}</span>
                      </div>
                      <span className="text-[10px] text-slate-600 block truncate">
                        {job.category} · {job.location} · ₹{job.price}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onAcceptJob?.(job);
                        const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                        setLastExecutedCommand({
                          phrase: `Go to job: ${job.title}`,
                          result: `Accepted map job: ${job.title} (₹${job.price})`,
                          time: nowStr
                        });
                      }}
                      className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[10px] font-bold uppercase cursor-pointer shrink-0"
                    >
                      Go &amp; Work
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {role === 'customer' && voiceBookedRecord && (
            <section className="bg-white/95 rounded-[1.5rem] p-4 border border-emerald-300 shadow-sm space-y-3 animate-in fade-in slide-in-from-bottom-2 duration-300">
              <div className="flex items-start justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-widest text-emerald-700 block">
                      Booking Confirmed on Dashboard
                    </span>
                    <h4 className="text-sm font-extrabold text-slate-900">
                      {voiceBookedRecord.worker.name} · {voiceBookedRecord.serviceCategory}
                    </h4>
                  </div>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 text-[11px] font-bold font-mono">
                  #{voiceBookedRecord.id}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs bg-slate-50 rounded-xl p-2.5 border border-slate-200/80">
                <div>
                  <span className="text-slate-500 block text-[10px] font-semibold">Service Rate</span>
                  <span className="font-bold text-slate-900 font-mono tabular-nums">
                    {voiceBookedRecord.bargainedPrice && voiceBookedRecord.bargainedPrice < voiceBookedRecord.originalPrice ? (
                      <>
                        <span className="line-through text-slate-400 mr-1">₹{voiceBookedRecord.originalPrice}</span>
                        <span className="text-emerald-700">₹{voiceBookedRecord.bargainedPrice}</span>
                      </>
                    ) : (
                      `₹${voiceBookedRecord.originalPrice}`
                    )}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px] font-semibold">Coupon</span>
                  <span className="font-bold text-emerald-700 font-mono tabular-nums">
                    {voiceBookedRecord.couponDiscount > 0
                      ? `${voiceBookedRecord.couponCode || 'OFF'} (-₹${voiceBookedRecord.couponDiscount})`
                      : 'None'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px] font-semibold">Final Payable</span>
                  <span className="font-extrabold text-slate-900 font-mono tabular-nums">
                    {voiceBookedRecord.finalPrice === 0 ? '₹0 (Free)' : `₹${voiceBookedRecord.finalPrice}`}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px] font-semibold">Start OTP · ETA</span>
                  <span className="font-extrabold font-mono text-amber-700 inline-flex items-center gap-1 tabular-nums">
                    <ShieldCheck size={12} /> {voiceBookedRecord.otpStartCode} · ~{voiceBookedRecord.etaMinutes}m
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleEndAndExit}
                  className="flex-1 min-w-[140px] py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer transition-all"
                >
                  View on Dashboard
                </button>
                {onOpenBillForBooking && (
                  <button
                    type="button"
                    onClick={() => {
                      cleanupSession();
                      onOpenBillForBooking(voiceBookedRecord);
                    }}
                    className="py-2 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all"
                  >
                    <Receipt size={13} />
                    <span>Open Itemized Bill</span>
                  </button>
                )}
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
};

export default LiveVoiceSession;
