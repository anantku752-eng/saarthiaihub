import React, { useState, useRef, useEffect } from 'react';
import { 
  Send, 
  Sparkles, 
  User, 
  Bot, 
  Loader2, 
  ArrowLeft, 
  Trash2, 
  Brain, 
  Globe, 
  ExternalLink,
  MapPin,
  Navigation,
  Volume2,
  VolumeX,
  Languages,
  DollarSign,
  Tag,
  Compass,
  Mic,
  MicOff,
  Radio,
  Wrench,
  Zap,
  Droplets,
  Truck,
  ShieldCheck,
  Award,
  AlertTriangle,
  QrCode,
  Utensils,
  Camera,
  Layers,
  PhoneCall,
  Image as ImageIcon,
  Copy,
  Check,
  RotateCcw,
  ThumbsUp,
  ThumbsDown,
  Calculator,
  Ticket,
  Search,
  CheckCircle2,
  MessageCircle,
  PlusCircle,
  Star,
  CheckSquare,
  Square,
  ListChecks,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { geminiService, ChatMessageContext, GeminiChatRole } from '../services/geminiService';
import { UserLocation } from '../types';
import { getLiveGPSLocation } from '../services/locationService';
import { ALL_SUPPORTED_LANGUAGES } from '../services/localizationService';
import { hapticService } from '../services/hapticService';

export interface ClientReviewItem {
  id: string;
  clientName: string;
  rating: number;
  serviceCategory: string;
  locationArea: string;
  comment: string;
  date: string;
  verifiedBooking: boolean;
}

const INITIAL_CLIENT_REVIEWS: ClientReviewItem[] = [
  {
    id: 'cr-1',
    clientName: 'Pooja Sharma',
    rating: 5,
    serviceCategory: 'Electrical Safety',
    locationArea: 'Shivaji Park, Dadar',
    comment: 'Kavita solved our kitchen MCB spark within 20 mins. Very skilled electrician and completely transparent pricing under 0% commission model!',
    date: 'Yesterday',
    verifiedBooking: true
  },
  {
    id: 'cr-2',
    clientName: 'Vikram Mehta',
    rating: 5,
    serviceCategory: 'Plumbing',
    locationArea: 'Worli Sea Face, Mumbai',
    comment: 'Arjun Deshmukh repaired our main tank leakage. Tested with high pressure gauge, zero seepage. Saved us from a major ceiling leak!',
    date: '2 days ago',
    verifiedBooking: true
  },
  {
    id: 'cr-3',
    clientName: 'Sunita Rao',
    rating: 4.9,
    serviceCategory: 'AC Servicing',
    locationArea: 'Bandra West, Mumbai',
    comment: 'Sameer Sheikh deep cleaned 3 split AC units and checked refrigerant pressure. Prompt arrival, tracked him live on Google Maps.',
    date: '3 days ago',
    verifiedBooking: true
  },
  {
    id: 'cr-4',
    clientName: 'Kunal Malhotra',
    rating: 5,
    serviceCategory: 'Solar & Inverter',
    locationArea: 'Hiranandani, Powai',
    comment: 'Technician on-site tested load distribution for 3.5kVA hybrid solar inverter. Excellent trade knowledge.',
    date: '5 days ago',
    verifiedBooking: true
  }
];

interface ChatMessage {
  id: string;
  role: 'user' | 'bot';
  text: string;
  timestamp: string;
  skillTag?: string;
  botRole?: GeminiChatRole;
  imageUrl?: string;
  links?: { title: string; uri: string }[];
  feedback?: 'like' | 'dislike';
  isStreaming?: boolean;
}

const CHATBOT_ROLES: Array<{
  id: GeminiChatRole;
  label: string;
  badgeText: string;
  description: string;
}> = [
  {
    id: 'general',
    label: 'General Guide',
    badgeText: 'Balanced',
    description: 'Everyday Indian home repairs, civic queries & fair 0% commission rates'
  },
  {
    id: 'deep_reasoning',
    label: 'Deep Reasoner',
    badgeText: 'Deep Safety Audit',
    description: 'Root-cause failure diagnostics, hazard audits & multi-factor reasoning'
  },
  {
    id: 'complex_interactive',
    label: 'Interactive Planner',
    badgeText: 'BOM & Checklist',
    description: 'Step-by-step project planning, material budgets & follow-up questions'
  },
  {
    id: 'fast_quick',
    label: 'Fast Quick-Reply',
    badgeText: 'Ultra-Fast',
    description: 'Crisp, instant answers for quick rate checks and rapid troubleshooting'
  }
];

interface AIChatViewProps {
  onBack: () => void;
  customerLocation: UserLocation;
  onUpdateLocation: (newLoc: UserLocation) => void;
  onOpenMap: () => void;
  onBookWorker?: (category: string) => void;
  currentLanguage?: string;
  onSelectLanguage?: (lang: string) => void;
}

export const SUPPORTED_LANGUAGES = ALL_SUPPORTED_LANGUAGES.map((l) => ({
  id: l.id,
  name: l.native,
  bcp47: l.bcp47
}));

export const LANGUAGE_CONFIG: Record<string, { bcp47: string; name: string }> = Object.fromEntries(
  ALL_SUPPORTED_LANGUAGES.map((l) => [l.id, { bcp47: l.bcp47, name: l.native }])
);

/**
 * Accurately detects whether user text is in Devanagari (Hindi/Marathi),
 * Gujarati, Tamil, Telugu, Bengali, Punjabi, Urdu, Hinglish, or English.
 */
export function detectLanguageFromText(text: string): string | null {
  if (!text || !text.trim()) return null;
  const trimmed = text.trim();

  // 1. Script-based Unicode detection
  if (/[\u0900-\u097F]/.test(trimmed)) {
    const marathiWords = ['आहे', 'नाही', 'कसे', 'काय', 'मला', 'करा', 'होते', 'भाऊ', 'नका', 'काम', 'घ्या', 'द्या', 'पाहिजे'];
    const isMarathi = marathiWords.some(w => trimmed.includes(w));
    return isMarathi ? 'Marathi' : 'Hindi';
  }
  if (/[\u0A80-\u0AFF]/.test(trimmed)) return 'Gujarati';
  if (/[\u0B80-\u0BFF]/.test(trimmed)) return 'Tamil';
  if (/[\u0C00-\u0C7F]/.test(trimmed)) return 'Telugu';
  if (/[\u0980-\u09FF]/.test(trimmed)) return 'Bengali';
  if (/[\u0A00-\u0A7F]/.test(trimmed)) return 'Punjabi';
  if (/[\u0600-\u06FF]/.test(trimmed)) return 'Urdu';

  // 2. Hinglish markers (Hindi/Urdu written in Latin script)
  const lower = trimmed.toLowerCase();
  const hinglishMarkers = [
    'mujhe', 'mujhko', 'mera', 'meri', 'mere', 'hum', 'tum', 'aap', 'apka', 'aapka', 'aapki', 'apni',
    'karna', 'karo', 'karana', 'karke', 'kya', 'kyun', 'kyu', 'nahi', 'nahin', 'chahiye', 'kitna', 'kitne',
    'paani', 'pani', 'bijli', 'kaise', 'kaisa', 'kaisi', 'hai', 'hain', 'ho', 'hoga', 'hogi', 'honge',
    'bhai', 'yaar', 'batao', 'bata', 'bataye', 'theek', 'thik', 'accha', 'achha', 'kaha', 'kahan', 'ghar',
    'bhejo', 'rupaye', 'paisa', 'paise', 'lagao', 'aao', 'aayega', 'aaraha', 'kab', 'jaldi', 'dost',
    'mitra', 'sahab', 'sahib', 'shukriya', 'dhanyawad', 'arre', 'kaam', 'koi', 'kuch', 'rakho', 'kripya',
    'bolo', 'sunao', 'mein', 'pe', 'par', 'aur', 'toh', 'bhi', 'haan', 'ji', 'wala', 'wali', 'wale',
    'hua', 'hui', 'raha', 'rahi', 'rahe', 'sakta', 'sakti', 'hota', 'hoti', 'milega', 'milegi',
    'tapak', 'sahi', 'behtar', 'puch', 'pooch', 'samjho', 'samjhao', 'likho', 'ka', 'ki', 'ke', 'ko', 'se'
  ];
  const words = lower.split(/[\s,?.!:/()]+/).filter(Boolean);
  const matched = words.filter(w => hinglishMarkers.includes(w)).length;
  if (matched >= 1) {
    return 'Hinglish';
  }

  // 3. Pure Latin/English text (when no Hindi/regional markers are present)
  if (/[a-zA-Z]/.test(trimmed) && !/[^\x00-\x7F₹]/.test(trimmed)) {
    return 'English';
  }

  return null;
}

/**
 * Finds the highest quality native Indian regional voice from browser SpeechSynthesis
 */
export function getBestVoiceForLanguage(bcp47: string): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !window.speechSynthesis) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices || voices.length === 0) return null;

  const targetLang = bcp47.toLowerCase();
  const prefix = targetLang.split('-')[0];

  // 1. Exact BCP-47 match (e.g. 'mr-IN', 'hi-IN', 'ta-IN', 'gu-IN')
  const exact = voices.find(v => v.lang.replace('_', '-').toLowerCase() === targetLang);
  if (exact) return exact;

  // 2. Prefix match (e.g. 'mr', 'hi', 'ta', 'te', 'bn')
  const prefixMatch = voices.find(v => v.lang.toLowerCase().startsWith(prefix));
  if (prefixMatch) return prefixMatch;

  // 3. Any Indian accent voice for authentic phonology
  const indianVoice = voices.find(v => 
    v.lang.toLowerCase().includes('in') || 
    v.name.toLowerCase().includes('india') || 
    v.name.toLowerCase().includes('hindi')
  );
  if (indianVoice) return indianVoice;

  return voices[0] || null;
}

// 15+ Advanced Trade & Civic Skills for AI Mitra
const AI_MITRA_SKILLS = [
  { id: 'client_reviews', label: '⭐ Client Reviews & Ratings', query: 'Show me verified customer reviews, satisfaction scores, and feedback for plumbers and electricians.' },
  { id: 'price_estimator', label: '💰 Fair Price Quote', query: 'What is the standard market price for fixing a water pipe leak and switchboard in my area?' },
  { id: 'plumbing_emergency', label: '🚰 Plumbing Emergency', query: 'My main water pipe valve is leaking water continuously. What emergency steps should I take before the plumber arrives?' },
  { id: 'electrical_safety', label: '⚡ MCB & Wiring Safety', query: 'My kitchen MCB tripped with sparks. Is it safe to reset or should I keep the main switch off?' },
  { id: 'ac_service', label: '❄️ AC Cooling & Gas', query: 'My 1.5-ton split AC is blowing normal air instead of cool air. How can I verify gas leak vs dust filter issue?' },
  { id: 'carpentry_rates', label: '🪚 Carpentry & Locks', query: 'What are standard labor rates for wardrobe hinge alignment, door lock replacement, and modular kitchen fittings?' },
  { id: 'painting_calc', label: '🎨 Painting Sq.Ft Calc', query: 'How to calculate paint required and labor cost for a 2BHK 800 sq ft flat in Mumbai?' },
  { id: 'dump_truck_tracker', label: '🚚 Dump Truck Radar', query: 'Where is the municipal Swachhata dump truck right now and how does the 500m geofence alert work?' },
  { id: 'civic_hazard', label: '🦟 Dengue/Civic Hazard', query: 'How do I report stagnant wastewater pool near our society for the 7-day municipal escalation?' },
  { id: 'nutrition_screener', label: '🥗 Worker 2400 kcal Diet', query: 'Recommend a high-protein, budget-friendly ₹80 Indian diet for heavy trade laborers to avoid iron deficiency.' },
  { id: 'zero_commission', label: '🛡️ 0% Commission Model', query: 'Explain how Saarthi 0% commission works and why workers take home 100% of their earnings.' },
  { id: 'kyc_verification', label: '🆔 Aadhaar & PAN KYC', query: 'How does Saarthi verify technician identity using UIDAI DigiLocker and Verhoeff algorithm?' },
  { id: 'upi_payment_guide', label: '💳 Direct UPI 0% Cut', query: 'How does dual-party UPI payment marking work between customer and worker?' },
  { id: 'calculator_tool', label: '🧮 Labor & Material Calc', query: 'Calculate the total budget: 3 days of plumbing labor at ₹750/day + ₹1,420 copper pipes + ₹380 sealant.' },
  { id: 'support_ticket', label: '🎫 Raise Support Ticket', query: 'Create a formal support ticket to inspect water quality pressure test warranty in my society.' }
];

export const SAMPLE_PHOTO_PRESETS = [
  {
    name: '💧 Pipe Leak',
    url: 'https://images.unsplash.com/photo-1581244277943-fe4a9c777189?w=600&auto=format&fit=crop&q=80',
    prompt: 'Check this high-pressure pipe valve leakage. What is the fair price, immediate safety precautions, and repair steps in Hinglish?'
  },
  {
    name: '⚡ MCB Sparking',
    url: 'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?w=600&auto=format&fit=crop&q=80',
    prompt: 'Kitchen MCB switch tripped with sparking. Is it safe to touch or reset? Give detailed diagnosis and replacement cost.'
  },
  {
    name: '❄️ AC Cooling Coil',
    url: 'https://images.unsplash.com/photo-1621905252507-b35492cc74b4?w=600&auto=format&fit=crop&q=80',
    prompt: 'Split AC indoor evaporator coil has ice accumulation and blowing warm air. Explain root cause and jet service cost.'
  }
];

function parseInlineMarkdown(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.substring(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(<strong key={match.index} className="font-black text-slate-950">{token.slice(2, -2)}</strong>);
    } else if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(<code key={match.index} className="px-1 py-0.5 bg-amber-100 text-amber-900 rounded text-[11px] font-mono">{token.slice(1, -1)}</code>);
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.substring(lastIndex));
  }

  return parts;
}

export function renderGeminiContent(text: string, isBot: boolean): React.ReactNode {
  if (!isBot) {
    return <div className="text-xs sm:text-[13px] leading-relaxed whitespace-pre-wrap font-medium">{text}</div>;
  }

  const lines = text.split('\n');
  return (
    <div className="text-xs sm:text-[13px] leading-relaxed font-medium space-y-2">
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={idx} className="h-1" />;

        // Header ###
        if (trimmed.startsWith('###')) {
          const headerText = trimmed.replace(/^###\s*/, '');
          return (
            <div key={idx} className="pt-2 pb-1 border-b border-amber-200/80">
              <span className="text-[12px] font-black uppercase text-amber-950 tracking-tight flex items-center gap-1.5">
                <Sparkles size={12} className="text-amber-500 flex-shrink-0" />
                <span>{headerText}</span>
              </span>
            </div>
          );
        }

        // Safety warning alert block
        if (trimmed.includes('⚠️') || trimmed.toLowerCase().includes('safety first') || trimmed.toLowerCase().includes('suraksha')) {
          return (
            <div key={idx} className="p-2.5 bg-amber-50 border border-amber-300 rounded-xl text-amber-950 font-bold text-xs flex items-start gap-2 shadow-2xs">
              <AlertTriangle size={15} className="text-amber-600 flex-shrink-0 mt-0.5" />
              <div className="flex-1 leading-snug">{parseInlineMarkdown(trimmed)}</div>
            </div>
          );
        }

        // Bullet items
        if (trimmed.startsWith('•') || trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
          const bulletText = trimmed.replace(/^[•\-\*]\s*/, '');
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-1.5 flex-shrink-0" />
              <div className="flex-1 text-slate-800 leading-relaxed">{parseInlineMarkdown(bulletText)}</div>
            </div>
          );
        }

        // Numbered steps
        const numMatch = trimmed.match(/^(\d+)\.\s*(.*)$/);
        if (numMatch) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="text-[10px] font-black bg-slate-100 text-slate-700 w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                {numMatch[1]}
              </span>
              <div className="flex-1 text-slate-800 leading-relaxed">{parseInlineMarkdown(numMatch[2])}</div>
            </div>
          );
        }

        return (
          <div key={idx} className="text-slate-800 leading-relaxed">
            {parseInlineMarkdown(trimmed)}
          </div>
        );
      })}
    </div>
  );
}

export interface QuestionnaireOption {
  id: string;
  label: string;
  category: 'need' | 'preference';
}

export const QUESTIONNAIRE_OPTIONS: QuestionnaireOption[] = [
  { id: 'need_repair', label: '🚨 Urgent Repair (Plumber, Electrician, AC, Carpenter)', category: 'need' },
  { id: 'need_price', label: '💰 Check Fair Market Rate (0% commission benchmark)', category: 'need' },
  { id: 'need_truck', label: '🚚 Municipal Dump Truck Live Tracking & Geofence Bell', category: 'need' },
  { id: 'need_nutrition', label: '🥗 Worker 2,400 kcal Thali & Diet Screener', category: 'need' },
  { id: 'need_hazard', label: '🦟 Report Sanitation / Dengue Hazard to Municipal Auth', category: 'need' },
  { id: 'need_kyc', label: '🆔 Check Artisan Skill, DigiLocker & Aadhaar KYC', category: 'need' },
  { id: 'pref_30min', label: '⚡ Urgent: Need Promate arrival within 30 minutes', category: 'preference' },
  { id: 'pref_voice', label: '🗣️ Prefer Hindi/regional voice readout over text', category: 'preference' },
  { id: 'pref_upi', label: '💳 Direct 0% platform fee UPI settlement to worker', category: 'preference' },
  { id: 'pref_warranty', label: '🛡️ Want 30-day service warranty & official receipt', category: 'preference' }
];

const AIChatView: React.FC<AIChatViewProps> = ({ 
  onBack, 
  customerLocation, 
  onUpdateLocation,
  onOpenMap,
  currentLanguage = 'Hinglish',
  onSelectLanguage
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    try {
      const saved = localStorage.getItem('saarthi_ai_mitra_msgs');
      if (saved) return JSON.parse(saved);
    } catch {}
    return [
      {
        id: 'init-1',
        role: 'bot',
        text: `Namaste! Main Saarthi Mitra hoon — aapka multimodal AI assistant. Aapke area (${customerLocation.area}, ${customerLocation.city}) mein verified technicians live hain. Kisi bhi repair ka fair quote, live dump truck status, calculation, ya image upload karke problem check kijiye!`,
        timestamp: 'Just now'
      }
    ];
  });

  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [selectedLanguage, setSelectedLanguage] = useState<string>(currentLanguage || 'Hinglish');
  const [selectedBotRole, setSelectedBotRole] = useState<GeminiChatRole>('general');
  const [isLocating, setIsLocating] = useState(false);

  // Synchronize language when app-wide language changes
  useEffect(() => {
    if (currentLanguage && currentLanguage !== selectedLanguage) {
      setSelectedLanguage(currentLanguage);
    }
  }, [currentLanguage]);

  // AI Mitra Check-In Questionnaire State
  const [showQuestionnaire, setShowQuestionnaire] = useState<boolean>(true);
  const [selectedCheckboxIds, setSelectedCheckboxIds] = useState<string[]>(['need_repair', 'need_price']);
  const [questionnaireSubmitted, setQuestionnaireSubmitted] = useState<boolean>(false);
  
  // Voice Speech & Talking Assistant states
  const [isAutoVoiceActive, setIsAutoVoiceActive] = useState(false);
  const [isListeningMic, setIsListeningMic] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  
  // Multimodal Image Attachment
  const [attachedImage, setAttachedImage] = useState<{ base64: string; preview: string; name: string } | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const scrollRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);

  // Persist conversation
  useEffect(() => {
    try {
      localStorage.setItem('saarthi_ai_mitra_msgs', JSON.stringify(messages.slice(-20)));
    } catch {}
  }, [messages]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isLoading]);

  // Voice initialization warmup on mount
  useEffect(() => {
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.getVoices();
      const updateVoices = () => {
        window.speechSynthesis?.getVoices();
      };
      window.speechSynthesis.onvoiceschanged = updateVoices;
      return () => {
        if (window.speechSynthesis) {
          window.speechSynthesis.onvoiceschanged = null;
          window.speechSynthesis.cancel();
        }
      };
    }
  }, []);

  // Speech Recognition (Mic Voice Input to Listen to User)
  const handleToggleSpeechRecognition = () => {
    setMicError(null);
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setMicError('Voice microphone recognition is unavailable in this browser. Type your message manually below.');
      return;
    }

    if (isListeningMic) {
      recognitionRef.current?.stop();
      setIsListeningMic(false);
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = true;

      if (selectedLanguage === 'Hindi' || selectedLanguage === 'Hinglish') {
        recognition.lang = 'hi-IN';
      } else if (selectedLanguage === 'Bengali') {
        recognition.lang = 'bn-IN';
      } else if (selectedLanguage === 'Tamil') {
        recognition.lang = 'ta-IN';
      } else if (selectedLanguage === 'Telugu') {
        recognition.lang = 'te-IN';
      } else if (selectedLanguage === 'Marathi') {
        recognition.lang = 'mr-IN';
      } else if (selectedLanguage === 'Gujarati') {
        recognition.lang = 'gu-IN';
      } else if (selectedLanguage === 'Punjabi') {
        recognition.lang = 'pa-IN';
      } else if (selectedLanguage === 'Urdu') {
        recognition.lang = 'ur-IN';
      } else {
        recognition.lang = 'en-IN';
      }

      recognition.onstart = () => {
        setIsListeningMic(true);
        setMicError(null);
      };

      recognition.onresult = (event: any) => {
        const transcript = Array.from(event.results)
          .map((r: any) => r[0].transcript)
          .join('');
        if (transcript) {
          setInput(transcript);
          if (event.results[0].isFinal) {
            handleSendMessageWithPrompt(transcript);
          }
        }
      };

      recognition.onerror = (err: any) => {
        const errCode = err?.error || 'unknown';
        setMicError(
          errCode === 'not-allowed' || errCode === 'service-not-allowed'
            ? 'Microphone permission blocked. Allow mic access or type your message below.'
            : `Voice recognition paused (${errCode}). You can continue typing below.`
        );
        setIsListeningMic(false);
      };

      recognition.onend = () => {
        setIsListeningMic(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (e: any) {
      setMicError(e?.message || 'Unable to start voice recognition. Use manual typing below.');
      setIsListeningMic(false);
    }
  };

  // Real GPS Auto-Locate triggered from AI Chat
  const handleAutoLocate = async () => {
    setIsLocating(true);
    try {
      const live = await getLiveGPSLocation();
      onUpdateLocation(live);
      const locText = `Location updated: ${live.formattedAddress}. Show nearby available pros and fair quotes for plumbing & electrical work.`;
      handleSendMessageWithPrompt(locText);
    } catch (err) {
      console.warn("GPS error in chat:", err);
    } finally {
      setIsLocating(false);
    }
  };

  // Handle Image Selection
  const handleImageFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      setFileError("File size exceeds 10MB. Please choose a smaller photo.");
      setTimeout(() => setFileError(null), 5000);
      return;
    }

    setFileError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      setAttachedImage({
        base64: result,
        preview: result,
        name: file.name
      });
    };
    reader.readAsDataURL(file);
  };

  // Client Reviews Drawer & State
  const [clientReviews, setClientReviews] = useState<ClientReviewItem[]>(() => {
    try {
      const saved = localStorage.getItem('saarthi_client_reviews');
      if (saved) return JSON.parse(saved);
    } catch {}
    return INITIAL_CLIENT_REVIEWS;
  });
  const [isReviewsDrawerOpen, setIsReviewsDrawerOpen] = useState(false);
  const [isAddingNewReview, setIsAddingNewReview] = useState(false);
  const [newReviewName, setNewReviewName] = useState('');
  const [newReviewRating, setNewReviewRating] = useState(5);
  const [newReviewCategory, setNewReviewCategory] = useState('Plumbing');
  const [newReviewComment, setNewReviewComment] = useState('');

  const handleAddClientReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newReviewName.trim() || !newReviewComment.trim()) return;

    const reviewObj: ClientReviewItem = {
      id: `cr-${Date.now()}`,
      clientName: newReviewName.trim(),
      rating: newReviewRating,
      serviceCategory: newReviewCategory,
      locationArea: customerLocation.area || 'Mumbai Central',
      comment: newReviewComment.trim(),
      date: 'Just now',
      verifiedBooking: true
    };

    const updated = [reviewObj, ...clientReviews];
    setClientReviews(updated);
    try {
      localStorage.setItem('saarthi_client_reviews', JSON.stringify(updated));
    } catch {}

    setNewReviewName('');
    setNewReviewComment('');
    setIsAddingNewReview(false);

    // Also inject confirmation into chat
    const confirmMsg: ChatMessage = {
      id: `b-${Date.now()}`,
      role: 'bot',
      text: `🎉 Thank you ${reviewObj.clientName}! Your verified client review (${reviewObj.rating}★ for ${reviewObj.serviceCategory}) has been published to the Saarthi Trust Network with 0% commission verified badge.`,
      timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
      skillTag: '⭐ Client Review Published'
    };
    setMessages(prev => [...prev, confirmMsg]);
    hapticService.bookingSuccess();
  };

  const toggleCheckboxOption = (id: string) => {
    setSelectedCheckboxIds(prev => 
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const handleApplyQuestionnaire = () => {
    if (selectedCheckboxIds.length === 0) return;
    const selectedLabels = QUESTIONNAIRE_OPTIONS
      .filter(opt => selectedCheckboxIds.includes(opt.id))
      .map(opt => opt.label);

    setQuestionnaireSubmitted(true);
    setShowQuestionnaire(false);

    const query = `Here are my verified requirements for ${customerLocation.area}, ${customerLocation.city}:\n${selectedLabels.map(l => `• ${l}`).join('\n')}\n\nPlease give me an immediate personalized plan, nearest verified Promates, fair 0% commission price quote, and 1-tap next steps!`;
    handleSendMessageWithPrompt(query, '📋 AI Mitra Check-In');
  };

  const handleSendMessageWithPrompt = async (textToSend: string, skillTag?: string) => {
    const userMsg = textToSend.trim();
    if ((!userMsg && !attachedImage) || isLoading) return;

    // Special trigger for client reviews
    if (skillTag === '⭐ Client Reviews & Ratings' || userMsg.toLowerCase().includes('client review') || userMsg.toLowerCase().includes('customer review')) {
      setIsReviewsDrawerOpen(true);
    }

    const currentImg = attachedImage;
    setAttachedImage(null);

    const userMessageObj: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: userMsg || (currentImg ? 'Uploaded photo for repair defect diagnosis' : ''),
      timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
      imageUrl: currentImg?.preview,
      skillTag
    };

    setMessages(prev => [...prev, userMessageObj]);
    setInput("");
    setIsLoading(true);

    const activeRole = selectedBotRole;
    const newBotMsgId = `b-${Date.now()}`;
    const initialBotMessageObj: ChatMessage = {
      id: newBotMsgId,
      role: 'bot',
      text: '',
      timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
      skillTag,
      botRole: activeRole,
      isStreaming: true
    };
    setMessages(prev => [...prev, initialBotMessageObj]);

    let accumulatedText = '';

    // Auto-detect language from user input (keep explicit regional script selection unless user wrote in another script or Hinglish)
    const detectedLang = detectLanguageFromText(userMsg);
    const effectiveLanguage =
      detectedLang === 'English' && selectedLanguage !== 'Hinglish' && selectedLanguage !== 'English'
        ? selectedLanguage
        : (detectedLang || selectedLanguage);
    if (detectedLang && detectedLang !== selectedLanguage && !(detectedLang === 'English' && selectedLanguage !== 'Hinglish')) {
      setSelectedLanguage(detectedLang);
    }

    // If an image was attached, send to multimodal image analysis endpoint
    if (currentImg) {
      try {
        const imgRes = await fetch('/api/gemini/analyze-image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageBase64: currentImg.base64,
            prompt: userMsg || 'Analyze what is visible in this photo and provide clear actionable details.',
            language: effectiveLanguage
          })
        });

        if (imgRes.ok) {
          const imgData = await imgRes.json();
          accumulatedText = imgData.analysis || 'Analysis completed.';
          setMessages(prev => prev.map(m => m.id === newBotMsgId ? { ...m, text: accumulatedText, isStreaming: false } : m));
          setIsLoading(false);
          if (isAutoVoiceActive) handleSpeak(newBotMsgId, accumulatedText);
          return;
        }
      } catch (e) {
        console.warn('Multimodal error, falling back to chat stream:', e);
      }
    }

    // Multi-turn conversation history for context preservation
    const history: ChatMessageContext[] = messages
      .filter(m => !m.isStreaming && m.text.trim().length > 0)
      .slice(-8)
      .map(m => ({
        role: m.role === 'user' ? 'user' : 'model',
        text: m.text
      }));

    try {
      let isFirstChunk = true;
      for await (const chunk of geminiService.streamChatWithHistory(
        history,
        userMsg,
        effectiveLanguage,
        customerLocation.formattedAddress,
        activeRole
      )) {
        if (isFirstChunk) {
          setIsLoading(false);
          isFirstChunk = false;
        }
        accumulatedText += chunk;
        setMessages(prev => prev.map(m => m.id === newBotMsgId ? { ...m, text: accumulatedText, isStreaming: true } : m));
      }

      if (!accumulatedText.trim()) {
        const fallbackText = await geminiService.chatWithHistory(
          history,
          userMsg,
          effectiveLanguage,
          customerLocation.formattedAddress,
          activeRole
        );
        accumulatedText = fallbackText;
        setMessages(prev => prev.map(m => m.id === newBotMsgId ? { ...m, text: accumulatedText, isStreaming: false } : m));
      }
    } catch (err) {
      console.warn('Streaming error in chat view:', err);
      if (!accumulatedText.trim()) {
        const fallbackText = await geminiService.chatWithHistory(
          history,
          userMsg,
          effectiveLanguage,
          customerLocation.formattedAddress,
          activeRole
        );
        accumulatedText = fallbackText;
        setMessages(prev => prev.map(m => m.id === newBotMsgId ? { ...m, text: accumulatedText, isStreaming: false } : m));
      }
    } finally {
      setIsLoading(false);
      setMessages(prev => prev.map(m => m.id === newBotMsgId ? { ...m, text: m.text || accumulatedText, isStreaming: false } : m));
    }

    // Auto-Voice Readout in the matching spoken language
    if (isAutoVoiceActive && accumulatedText) {
      handleSpeak(newBotMsgId, accumulatedText);
    }
  };

  // Text to speech (TTS) authentic multilingual voice readout for speaker button
  const handleSpeak = (msgId: string, text: string) => {
    if (typeof window === 'undefined' || !window.speechSynthesis) return;

    if (speakingMsgId === msgId) {
      window.speechSynthesis.cancel();
      setSpeakingMsgId(null);
      return;
    }

    try {
      window.speechSynthesis.cancel();
      window.speechSynthesis.resume();

      // Clean text of all markdown, hashtags, URLs, and emojis for crystal clear speech
      const cleanText = text
        .replace(/#{1,6}\s+/g, '')
        .replace(/[*_`~]/g, '')
        .replace(/\[([^\]]+)\]\([^\)]+\)/g, '$1')
        .replace(/https?:\/\/\S+/g, '')
        .replace(/[\u{1F600}-\u{1F64F}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}\u{1F1E0}-\u{1F1FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu, '')
        .replace(/\n+/g, '. ')
        .replace(/\s+/g, ' ')
        .trim();

      if (!cleanText) return;

      // Speak key initial sentences so audio plays instantly without browser timeout
      const sentences = cleanText.split(/(?<=[.?!।])\s+/);
      const speechChunk = sentences.slice(0, 4).join(' ');

      const utterance = new SpeechSynthesisUtterance(speechChunk || cleanText);
      
      // Auto-detect script of the reply or use selected language
      const detectedReplyLang = detectLanguageFromText(cleanText);
      const targetLang = detectedReplyLang || selectedLanguage;
      const config = LANGUAGE_CONFIG[targetLang] || { bcp47: 'hi-IN', name: targetLang };
      
      utterance.lang = config.bcp47;

      // Actively select best native regional voice from browser SpeechSynthesis
      const bestVoice = getBestVoiceForLanguage(config.bcp47);
      if (bestVoice) {
        utterance.voice = bestVoice;
      }

      utterance.rate = 1.05;
      utterance.pitch = 1.0;

      utterance.onstart = () => {
        setSpeakingMsgId(msgId);
      };
      utterance.onend = () => setSpeakingMsgId(null);
      utterance.onerror = (e) => {
        console.warn('TTS playback error:', e);
        setSpeakingMsgId(null);
      };

      setSpeakingMsgId(msgId);
      window.speechSynthesis.speak(utterance);
    } catch (e) {
      console.warn('SpeechSynthesis error:', e);
      setSpeakingMsgId(null);
    }
  };

  const handleCopyText = (msgId: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedMsgId(msgId);
    setTimeout(() => setCopiedMsgId(null), 2000);
  };

  const handleFeedback = (msgId: string, type: 'like' | 'dislike') => {
    setMessages(prev => prev.map(m => m.id === msgId ? { ...m, feedback: type } : m));
  };

  const handleRegenerate = (msgId: string) => {
    const idx = messages.findIndex(m => m.id === msgId);
    if (idx > 0) {
      const prevUserMsg = messages[idx - 1];
      if (prevUserMsg && prevUserMsg.role === 'user') {
        setMessages(prev => prev.filter(m => m.id !== msgId));
        handleSendMessageWithPrompt(prevUserMsg.text);
      }
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] bg-[#F4F7FC] bg-[radial-gradient(circle_at_top_left,rgba(56,189,248,0.16),transparent_42%),radial-gradient(circle_at_bottom_right,rgba(251,146,60,0.12),transparent_42%)] relative overflow-hidden font-sans">
      
      {/* Frosted Header with Multilingual Selector & Controls */}
      <div className="px-4 py-3 border-b border-slate-200/80 flex flex-col gap-2.5 bg-white/90 backdrop-blur-md shadow-[0_6px_24px_-14px_rgba(15,23,42,0.08)] flex-shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <button 
              type="button"
              onClick={onBack} 
              className="w-9 h-9 rounded-full bg-slate-50 hover:bg-slate-100 border border-slate-200 flex items-center justify-center transition-all text-slate-700 cursor-pointer active:scale-95 shrink-0"
              aria-label="Go back"
            >
              <ArrowLeft size={16} />
            </button>
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-sky-50 to-orange-50 border border-sky-200/80 flex items-center justify-center shrink-0">
              <Sparkles size={18} className="text-[#FF7028]" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm sm:text-base font-extrabold tracking-tight leading-none text-slate-900">
                  AI Mitra Assistant
                </h2>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  <span>{CHATBOT_ROLES.find(r => r.id === selectedBotRole)?.badgeText || 'Saarthi Mitra'}</span>
                </span>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                {CHATBOT_ROLES.find(r => r.id === selectedBotRole)?.description || 'Indian Trade & Support Assistant • Text, Voice & Vision'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Client Reviews Button */}
            <button
              type="button"
              onClick={() => setIsReviewsDrawerOpen(true)}
              className="px-3 py-1.5 rounded-full text-[11px] font-bold transition-all flex items-center gap-1.5 cursor-pointer bg-amber-50 border border-amber-200 text-amber-800 hover:bg-amber-100 active:scale-95 whitespace-nowrap"
              title="View & Submit Verified Client Reviews"
            >
              <Star size={12} fill="currentColor" className="text-amber-500" />
              <span className="tabular-nums">Reviews ({clientReviews.length})</span>
            </button>

            {/* Auto-Voice Mode Toggle */}
            <button
              type="button"
              onClick={() => {
                const next = !isAutoVoiceActive;
                setIsAutoVoiceActive(next);
                if (!next && window.speechSynthesis) {
                  window.speechSynthesis.cancel();
                  setSpeakingMsgId(null);
                }
              }}
              className={`px-3 py-1.5 rounded-full text-[11px] font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap border ${
                isAutoVoiceActive 
                  ? 'bg-gradient-to-r from-[#FF8A3D] to-[#EA580C] text-white border-orange-500 shadow-[0_6px_16px_-6px_rgba(234,88,12,0.45)]' 
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
              title="Toggle Auto-Voice Talking Mode"
            >
              {isAutoVoiceActive ? <Volume2 size={13} /> : <VolumeX size={13} />}
              <span>{isAutoVoiceActive ? 'Voice ON' : 'Voice OFF'}</span>
            </button>

            <button 
              type="button"
              onClick={() => {
                setMessages([]);
                try { localStorage.removeItem('saarthi_ai_mitra_msgs'); } catch {}
              }} 
              className="w-8 h-8 rounded-full bg-slate-50 hover:bg-rose-50 border border-slate-200 hover:border-rose-200 text-slate-500 hover:text-rose-600 flex items-center justify-center transition-all cursor-pointer"
              title="Clear Conversation"
            >
              <Trash2 size={14} />
            </button>
          </div>
        </div>

        {/* Location & Map Jump Bar */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200/80 px-3 py-1 rounded-full text-[11px] font-semibold text-slate-700 max-w-[220px] truncate">
            <MapPin size={12} className="text-[#FF7028] shrink-0" />
            <span className="truncate">{customerLocation.area || 'Current Area'}</span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleAutoLocate}
              disabled={isLocating}
              className="flex items-center gap-1.5 px-3 py-1 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-full text-[11px] font-bold transition-all shrink-0 cursor-pointer active:scale-95 whitespace-nowrap"
            >
              {isLocating ? <Loader2 size={11} className="animate-spin text-sky-600" /> : <Navigation size={11} className="text-sky-600" />}
              <span>Auto-GPS</span>
            </button>

            <button
              type="button"
              onClick={onOpenMap}
              className="flex items-center gap-1.5 px-3 py-1 bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-800 rounded-full text-[11px] font-bold transition-all shrink-0 cursor-pointer active:scale-95 whitespace-nowrap"
            >
              <Compass size={11} className="text-sky-600" />
              <span>Map Radar</span>
            </button>
          </div>
        </div>

        {/* Pan-India & Global Languages Bar */}
        <div data-no-translate="true" className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5">
          <Languages size={13} className="text-sky-600 shrink-0 mr-0.5" />
          {SUPPORTED_LANGUAGES.map((lang) => (
            <button
              key={lang.id}
              type="button"
              onClick={() => {
                setSelectedLanguage(lang.id);
                onSelectLanguage?.(lang.id);
              }}
              className={`px-2.5 py-1 rounded-full text-[10px] font-bold whitespace-nowrap transition-all cursor-pointer border ${
                selectedLanguage === lang.id
                  ? 'bg-gradient-to-r from-sky-500 to-blue-600 text-white border-sky-500 shadow-xs'
                  : 'bg-slate-50 text-slate-600 border-slate-200/80 hover:bg-slate-100'
              }`}
            >
              {lang.name}
            </button>
          ))}
        </div>

        {/* AI Chatbot Role & Reasoning Mode Selector */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1.5 border-t border-slate-100">
          <Brain size={13} className="text-[#FF7028] shrink-0 mr-0.5" />
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 shrink-0 mr-1">
            Role:
          </span>
          {CHATBOT_ROLES.map((roleOpt) => {
            const isSelected = selectedBotRole === roleOpt.id;
            return (
              <button
                key={roleOpt.id}
                type="button"
                onClick={() => setSelectedBotRole(roleOpt.id)}
                title={roleOpt.description}
                className={`px-2.5 py-1 rounded-full text-[10px] font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1 border ${
                  isSelected
                    ? 'bg-orange-50 text-orange-800 border-orange-300 shadow-2xs'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <span>{roleOpt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Saarthi Voice Mode Bar (Hindi & English STT + TTS) */}
      <div className="px-4 py-2 bg-white/75 backdrop-blur-sm border-b border-slate-200/70 flex-shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-sky-50 border border-sky-200 text-sky-800 text-[10px] font-extrabold uppercase tracking-wider">
              <Volume2 size={11} className="text-sky-600" />
              Saarthi Voice Mode
            </span>
            <div className="inline-flex items-center rounded-full border border-slate-200 bg-white p-0.5">
              {[
                { id: 'Hindi', label: 'हिन्दी (Hindi)' },
                { id: 'English', label: 'English' }
              ].map((vLang) => (
                <button
                  key={vLang.id}
                  type="button"
                  onClick={() => {
                    setSelectedLanguage(vLang.id);
                    onSelectLanguage?.(vLang.id);
                    try {
                      localStorage.setItem('saarthi_app_language', vLang.id);
                    } catch {}
                  }}
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold transition-all cursor-pointer ${
                    selectedLanguage === vLang.id
                      ? 'bg-gradient-to-r from-[#FF8A3D] to-[#EA580C] text-white shadow-2xs'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {vLang.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={handleToggleSpeechRecognition}
              className={`px-3 py-1 rounded-full text-[10px] font-bold flex items-center gap-1.5 border transition-all cursor-pointer whitespace-nowrap ${
                isListeningMic
                  ? 'bg-rose-600 text-white border-rose-600 animate-pulse'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-sky-300 hover:bg-sky-50/50'
              }`}
            >
              {isListeningMic ? <MicOff size={11} /> : <Mic size={11} className="text-sky-600" />}
              <span>{isListeningMic ? 'Listening... Tap to Stop' : `Speak (${selectedLanguage === 'Hindi' || selectedLanguage === 'Hinglish' ? 'हिन्दी' : 'EN'})`}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const next = !isAutoVoiceActive;
                setIsAutoVoiceActive(next);
                if (!next && typeof window !== 'undefined' && window.speechSynthesis) {
                  window.speechSynthesis.cancel();
                  setSpeakingMsgId(null);
                }
              }}
              className={`px-3 py-1 rounded-full text-[10px] font-bold flex items-center gap-1.5 border transition-all cursor-pointer whitespace-nowrap ${
                isAutoVoiceActive
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {isAutoVoiceActive ? <Volume2 size={11} className="text-emerald-600" /> : <VolumeX size={11} />}
              <span>{isAutoVoiceActive ? 'Auto-Speak ON' : 'Auto-Speak OFF'}</span>
            </button>

            {speakingMsgId && (
              <button
                type="button"
                onClick={() => {
                  window.speechSynthesis?.cancel();
                  setSpeakingMsgId(null);
                }}
                className="px-2.5 py-1 rounded-full bg-orange-500 text-white text-[10px] font-bold cursor-pointer whitespace-nowrap"
              >
                Stop Speaking
              </button>
            )}
          </div>
        </div>

        {micError ? (
          <div className="mt-1.5 px-3 py-1 rounded-xl bg-rose-50 border border-rose-200 text-[10px] font-bold text-rose-700 flex items-center justify-between gap-2">
            <span>{micError}</span>
            <button type="button" onClick={() => setMicError(null)} className="text-rose-500 font-black cursor-pointer">✕</button>
          </div>
        ) : (
          <p className="mt-1 text-[10px] text-slate-500">
            Voice STT/TTS active in <strong className="text-slate-700">{selectedLanguage}</strong> — or type below anytime.
          </p>
        )}
      </div>

      {/* 15+ Trade & Civic Skills Interactive Launcher Ribbon */}
      <div className="px-4 py-2 bg-white/85 backdrop-blur-sm border-b border-slate-200/70 flex-shrink-0">
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
            <Sparkles size={11} className="text-[#FF7028]" />
            AI Mitra Tools &amp; Trade Skills
          </span>
          <span className="text-[10px] font-semibold text-sky-700 bg-sky-50 border border-sky-200/80 px-2 py-0.5 rounded-full">
            Multimodal Voice &amp; Vision
          </span>
        </div>

        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {AI_MITRA_SKILLS.map((skill) => (
            <button
              key={skill.id}
              type="button"
              onClick={() => handleSendMessageWithPrompt(skill.query, skill.label)}
              className="px-3 py-1 bg-white hover:bg-sky-50 hover:border-sky-300 border border-slate-200 text-slate-700 rounded-full text-[10px] font-bold whitespace-nowrap transition-all cursor-pointer active:scale-95 flex items-center gap-1"
            >
              <span>{skill.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Messages Scroll Area */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-4">

        {/* AI Mitra Interactive Checkbox Questionnaire */}
        {showQuestionnaire ? (
          <div className="bg-white/95 backdrop-blur-md border border-slate-200/80 rounded-[1.5rem] p-4 shadow-[0_10px_30px_-14px_rgba(15,23,42,0.10)] space-y-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-sky-50 to-orange-50 border border-sky-200/80 text-[#FF7028] flex items-center justify-center shrink-0">
                  <ListChecks size={18} />
                </div>
                <div>
                  <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
                    <span>AI Mitra Check-In: Tell Us What You Need</span>
                    <span className="bg-sky-50 border border-sky-200 text-sky-700 text-[10px] px-2 py-0.5 rounded-full font-bold">Quick Match</span>
                  </h3>
                  <p className="text-[11px] text-slate-500 font-medium">
                    Tick options below to customize instant answers &amp; verified recommendations
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowQuestionnaire(false)}
                className="w-8 h-8 rounded-full bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-500 flex items-center justify-center cursor-pointer"
                title="Minimize Questionnaire"
              >
                <ChevronUp size={15} />
              </button>
            </div>

            {/* Section 1: Immediate Need */}
            <div className="space-y-1.5">
              <span className="text-[10px] font-extrabold uppercase text-slate-600 tracking-wider flex items-center gap-1">
                <span>1. What help do you need today?</span>
                <span className="text-[10px] text-slate-400 font-normal normal-case">(Select all that apply)</span>
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {QUESTIONNAIRE_OPTIONS.filter(o => o.category === 'need').map(opt => {
                  const isChecked = selectedCheckboxIds.includes(opt.id);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => toggleCheckboxOption(opt.id)}
                      className={`p-2.5 rounded-2xl text-left text-xs font-bold border transition-all flex items-start gap-2.5 cursor-pointer ${
                        isChecked
                          ? 'bg-orange-50/90 border-orange-300 text-orange-950 shadow-2xs'
                          : 'bg-slate-50/70 hover:bg-white border-slate-200/80 text-slate-700'
                      }`}
                    >
                      <div className="mt-0.5 shrink-0">
                        {isChecked ? (
                          <CheckSquare size={16} className="text-[#FF7028]" />
                        ) : (
                          <Square size={16} className="text-slate-400" />
                        )}
                      </div>
                      <span className="leading-snug text-[11px]">{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Section 2: Preferences */}
            <div className="space-y-1.5 pt-1">
              <span className="text-[10px] font-extrabold uppercase text-slate-600 tracking-wider flex items-center gap-1">
                <span>2. Your Preferences &amp; Timelines</span>
                <span className="text-[10px] text-slate-400 font-normal normal-case">(Optional)</span>
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {QUESTIONNAIRE_OPTIONS.filter(o => o.category === 'preference').map(opt => {
                  const isChecked = selectedCheckboxIds.includes(opt.id);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => toggleCheckboxOption(opt.id)}
                      className={`p-2.5 rounded-2xl text-left text-xs font-bold border transition-all flex items-start gap-2.5 cursor-pointer ${
                        isChecked
                          ? 'bg-sky-50/90 border-sky-300 text-sky-950 shadow-2xs'
                          : 'bg-slate-50/70 hover:bg-white border-slate-200/80 text-slate-700'
                      }`}
                    >
                      <div className="mt-0.5 shrink-0">
                        {isChecked ? (
                          <CheckSquare size={16} className="text-sky-600" />
                        ) : (
                          <Square size={16} className="text-slate-400" />
                        )}
                      </div>
                      <span className="leading-snug text-[11px]">{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center justify-between pt-2.5 border-t border-slate-100">
              <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                {selectedCheckboxIds.length} item{selectedCheckboxIds.length === 1 ? '' : 's'} selected
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedCheckboxIds([])}
                  className="text-[11px] font-bold text-slate-500 hover:text-slate-800 px-3 py-1.5 rounded-full cursor-pointer"
                >
                  Clear
                </button>
                <button
                  type="button"
                  onClick={handleApplyQuestionnaire}
                  disabled={selectedCheckboxIds.length === 0}
                  className="px-4 py-2 bg-gradient-to-r from-[#FF8A3D] via-[#FF7028] to-[#EA580C] hover:brightness-105 disabled:opacity-40 text-white rounded-full text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5 shadow-[0_8px_20px_-6px_rgba(234,88,12,0.45)] active:scale-95 transition-all cursor-pointer whitespace-nowrap"
                >
                  <Sparkles size={13} />
                  <span>Submit &amp; Ask AI Mitra ({selectedCheckboxIds.length})</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between px-3.5 py-2.5 bg-white/95 backdrop-blur-md border border-slate-200/80 rounded-2xl text-xs shadow-[0_6px_20px_-12px_rgba(15,23,42,0.10)]">
            <div className="flex items-center gap-2">
              <ListChecks size={15} className="text-[#FF7028]" />
              <span className="font-bold text-slate-800 text-[11px]">
                AI Mitra Check-In: {selectedCheckboxIds.length} requirement{selectedCheckboxIds.length === 1 ? '' : 's'} active
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowQuestionnaire(true)}
              className="text-[10px] font-extrabold uppercase tracking-wider text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 px-3 py-1 rounded-full transition-all cursor-pointer whitespace-nowrap"
            >
              Open Questionnaire
            </button>
          </div>
        )}

        {messages.map((m) => (
          <div key={m.id} className={`flex gap-3 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            {m.role === 'bot' && (
              <div className="w-8 h-8 rounded-2xl bg-gradient-to-br from-sky-50 to-orange-50 border border-sky-200/80 text-sky-600 flex items-center justify-center shrink-0 shadow-2xs mt-1">
                <Bot size={16} />
              </div>
            )}

            <div className={`max-w-[85%] sm:max-w-[75%] rounded-[1.35rem] p-4 space-y-2 ${
              m.role === 'user'
                ? 'bg-gradient-to-br from-[#0284C7] to-[#1D4ED8] text-white rounded-tr-xs shadow-[0_10px_24px_-12px_rgba(29,78,216,0.45)]'
                : 'bg-white/95 backdrop-blur-md text-slate-900 border border-slate-200/80 rounded-tl-xs shadow-[0_8px_24px_-14px_rgba(15,23,42,0.10)]'
            }`}>
              {/* Skill Tag & Role Mode Badges */}
              {(m.skillTag || (m.role === 'bot' && m.botRole)) && (
                <div className="flex items-center gap-1.5 flex-wrap">
                  {m.skillTag && (
                    <span className={`inline-block text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full ${
                      m.role === 'user' ? 'bg-white/20 text-white' : 'bg-orange-50 text-orange-800 border border-orange-200'
                    }`}>
                      {m.skillTag}
                    </span>
                  )}
                  {m.role === 'bot' && m.botRole && (
                    <span className="inline-block text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-sky-50 text-sky-800 border border-sky-200">
                      {CHATBOT_ROLES.find(r => r.id === m.botRole)?.label || 'General Guide'}
                    </span>
                  )}
                </div>
              )}

              {/* Uploaded Image Preview */}
              {m.imageUrl && (
                <div className="rounded-2xl overflow-hidden border border-slate-200/50 max-w-xs shadow-xs">
                  <img src={m.imageUrl} alt="Uploaded diagnostic photo" className="w-full max-h-48 object-cover" />
                </div>
              )}

              {/* Message Text with Gemini Talking Style Formatting and live streaming cursor */}
              <div className="text-xs sm:text-[13px] leading-relaxed font-medium">
                {renderGeminiContent(m.text, m.role === 'bot')}
                {m.isStreaming && (
                  <span className="inline-block w-1.5 h-3.5 bg-[#FF7028] animate-pulse ml-1 align-middle rounded-xs" />
                )}
              </div>

              {/* Bot Quick Action Chips */}
              {m.role === 'bot' && !m.isStreaming && m.text.length > 30 && (
                <div className="pt-2 flex flex-wrap gap-1.5 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={onOpenMap}
                    className="px-2.5 py-1 bg-orange-50 hover:bg-orange-100 text-orange-900 border border-orange-200 rounded-full text-[10px] font-bold flex items-center gap-1 active:scale-95 transition-all cursor-pointer"
                  >
                    <Compass size={11} className="text-[#FF7028]" />
                    <span>View Pros on Map</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSendMessageWithPrompt("What is the fair price and guarantee for this?")}
                    className="px-2.5 py-1 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 rounded-full text-[10px] font-bold flex items-center gap-1 active:scale-95 transition-all cursor-pointer"
                  >
                    <span>Check Rate 💰</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSendMessageWithPrompt("Where is the municipal dump truck right now?")}
                    className="px-2.5 py-1 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 rounded-full text-[10px] font-bold flex items-center gap-1 active:scale-95 transition-all cursor-pointer"
                  >
                    <span>Truck Radar 🚚</span>
                  </button>
                </div>
              )}

              {/* Links if grounded */}
              {m.links && m.links.length > 0 && (
                <div className="pt-2 border-t border-slate-100 space-y-1">
                  <span className="text-[10px] font-bold text-slate-500 block">Verified References:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {m.links.map((link, idx) => (
                      <a
                        key={idx}
                        href={link.uri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[10px] font-bold text-sky-700 bg-sky-50 border border-sky-200 px-2.5 py-0.5 rounded-full hover:underline flex items-center gap-1"
                      >
                        <span>{link.title}</span>
                        <ExternalLink size={9} />
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {/* Timestamp & Bot Action Controls */}
              <div className={`flex items-center justify-between pt-1 text-[10px] tabular-nums ${
                m.role === 'user' ? 'text-white/75' : 'text-slate-400'
              }`}>
                <span>{m.timestamp}</span>

                {m.role === 'bot' && (
                  <div className="flex items-center gap-1 ml-2">
                    <button
                      type="button"
                      onClick={() => handleSpeak(m.id, m.text)}
                      className={`p-1 rounded-full hover:bg-slate-100 transition-all cursor-pointer ${
                        speakingMsgId === m.id ? 'text-[#FF7028] font-bold' : 'text-slate-500'
                      }`}
                      title="Read aloud"
                    >
                      <Volume2 size={12} />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCopyText(m.id, m.text)}
                      className="p-1 rounded-full hover:bg-slate-100 text-slate-500 transition-all cursor-pointer"
                      title="Copy response"
                    >
                      {copiedMsgId === m.id ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleRegenerate(m.id)}
                      className="p-1 rounded-full hover:bg-slate-100 text-slate-500 transition-all cursor-pointer"
                      title="Regenerate answer"
                    >
                      <RotateCcw size={12} />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleFeedback(m.id, 'like')}
                      className={`p-1 rounded-full hover:bg-slate-100 transition-all cursor-pointer ${
                        m.feedback === 'like' ? 'text-emerald-600' : 'text-slate-400'
                      }`}
                      title="Helpful"
                    >
                      <ThumbsUp size={12} />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleFeedback(m.id, 'dislike')}
                      className={`p-1 rounded-full hover:bg-slate-100 transition-all cursor-pointer ${
                        m.feedback === 'dislike' ? 'text-rose-600' : 'text-slate-400'
                      }`}
                      title="Not helpful"
                    >
                      <ThumbsDown size={12} />
                    </button>
                  </div>
                )}
              </div>
            </div>

            {m.role === 'user' && (
              <div className="w-8 h-8 rounded-2xl bg-gradient-to-br from-[#FF8A3D] to-[#EA580C] text-white flex items-center justify-center shrink-0 shadow-xs mt-1">
                <User size={15} />
              </div>
            )}
          </div>
        ))}

        {isLoading && (
          <div className="flex gap-3">
            <div className="w-8 h-8 bg-gradient-to-br from-sky-50 to-orange-50 border border-sky-200/80 text-sky-600 rounded-2xl flex items-center justify-center shrink-0 animate-pulse">
              <Bot size={15} />
            </div>
            <div className="bg-white/95 backdrop-blur-md border border-slate-200/80 p-3.5 rounded-[1.35rem] rounded-tl-xs shadow-xs flex items-center gap-2">
              <Loader2 className="animate-spin text-[#FF7028]" size={15} />
              <span className="text-xs font-bold text-slate-700">AI Mitra is researching trade rates &amp; diagnostics...</span>
            </div>
          </div>
        )}
      </div>

      {/* Voice Talking Indicator Banner when speaking */}
      {speakingMsgId && (
        <div className="px-4 py-2 bg-gradient-to-r from-[#FF8A3D] via-[#FF7028] to-[#EA580C] text-white text-xs font-extrabold flex items-center justify-between shadow-sm flex-shrink-0">
          <div className="flex items-center gap-2">
            <div className="flex items-end gap-0.5 h-3">
              <span className="w-1 bg-white rounded-full animate-bounce h-2" />
              <span className="w-1 bg-white rounded-full animate-bounce h-3 delay-75" />
              <span className="w-1 bg-white rounded-full animate-bounce h-1.5 delay-150" />
            </div>
            <span>AI Mitra Talking Out Loud in {selectedLanguage}...</span>
          </div>
          <button
            type="button"
            onClick={() => {
              window.speechSynthesis?.cancel();
              setSpeakingMsgId(null);
            }}
            className="px-2.5 py-0.5 rounded-full bg-white/20 hover:bg-white/30 text-white text-[11px] font-bold cursor-pointer"
          >
            Mute Voice
          </button>
        </div>
      )}

      {fileError && (
        <div className="px-4 py-1.5 bg-rose-50 border-t border-rose-200 text-rose-700 text-xs font-bold flex items-center justify-between flex-shrink-0">
          <span>{fileError}</span>
          <button type="button" onClick={() => setFileError(null)} className="text-rose-500 hover:text-rose-800 font-black cursor-pointer">✕</button>
        </div>
      )}

      {/* Image Preview Pill if attached */}
      {attachedImage && (
        <div className="px-4 py-2 bg-white/95 border-t border-slate-200/80 flex items-center justify-between text-xs flex-shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg overflow-hidden border border-slate-200">
              <img src={attachedImage.preview} alt="Attached thumbnail" className="w-full h-full object-cover" />
            </div>
            <span className="font-bold text-slate-800 truncate max-w-xs">{attachedImage.name} (Photo attached)</span>
          </div>
          <button
            type="button"
            onClick={() => setAttachedImage(null)}
            className="text-slate-500 hover:text-slate-800 font-bold cursor-pointer"
          >
            ✕ Remove
          </button>
        </div>
      )}

      {/* Quick Diagnostic Photo Presets Bar */}
      <div className="px-4 py-1.5 bg-white/80 backdrop-blur-sm border-t border-slate-200/70 flex items-center gap-1.5 overflow-x-auto no-scrollbar flex-shrink-0">
        <span className="text-[10px] font-extrabold uppercase text-slate-600 tracking-wider flex items-center gap-1 shrink-0">
          <Camera size={11} className="text-[#FF7028]" />
          <span>Quick Photo Test:</span>
        </span>
        {SAMPLE_PHOTO_PRESETS.map((p, pIdx) => (
          <button
            key={pIdx}
            type="button"
            onClick={() => {
              setAttachedImage({
                base64: p.url,
                preview: p.url,
                name: p.name
              });
              setInput(p.prompt);
            }}
            className="px-2.5 py-0.5 bg-white hover:bg-orange-50 hover:border-orange-300 border border-slate-200 text-slate-700 rounded-full text-[10px] font-bold whitespace-nowrap active:scale-95 transition-all cursor-pointer shrink-0 flex items-center gap-1"
          >
            <span>{p.name}</span>
          </button>
        ))}
      </div>

      {/* Frosted Input Dock with Microphone, Camera & Sunset-Orange Send */}
      <div className="p-3 bg-white/95 backdrop-blur-md border-t border-slate-200/80 safe-bottom flex-shrink-0">
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleImageFileSelect}
          accept="image/*"
          className="hidden"
        />

        <div className="flex items-center gap-2">
          {/* Camera / Photo Attachment Button */}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-10 h-10 rounded-full bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center transition-all cursor-pointer shrink-0"
            title="Attach work photo or defect screenshot"
          >
            <Camera size={17} className="text-[#FF7028]" />
          </button>

          {/* Microphone Voice Button */}
          <button
            type="button"
            onClick={handleToggleSpeechRecognition}
            className={`w-10 h-10 rounded-full flex items-center justify-center active:scale-95 transition-all cursor-pointer shrink-0 border ${
              isListeningMic 
                ? 'bg-rose-600 text-white border-rose-600 animate-pulse ring-4 ring-rose-200' 
                : 'bg-sky-50 hover:bg-sky-100 border-sky-200 text-sky-700'
            }`}
            title={isListeningMic ? "Listening... Speak now" : "Tap to Speak Voice Input"}
          >
            {isListeningMic ? <MicOff size={17} /> : <Mic size={17} />}
          </button>

          <input 
            type="text" 
            placeholder={`Talk or ask in ${selectedLanguage} (e.g. "What is plumber rate in Dadar?")...`} 
            className="flex-1 bg-slate-50/90 border border-slate-200 rounded-full px-4 py-2.5 outline-none transition-all font-medium text-xs text-slate-900 focus:ring-2 focus:ring-sky-400 focus:border-sky-400 focus:bg-white"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSendMessageWithPrompt(input)}
          />

          <button 
            type="button"
            onClick={() => handleSendMessageWithPrompt(input)}
            disabled={(!input.trim() && !attachedImage) || isLoading}
            className="h-10 px-4 rounded-full flex items-center justify-center gap-1.5 shadow-[0_8px_20px_-6px_rgba(234,88,12,0.45)] active:scale-95 transition-all disabled:opacity-40 bg-gradient-to-r from-[#FF8A3D] via-[#FF7028] to-[#EA580C] hover:brightness-105 text-white shrink-0 cursor-pointer font-bold text-xs whitespace-nowrap"
          >
            <Send size={14} />
            <span className="hidden sm:inline">Send</span>
          </button>
        </div>
      </div>

      {/* Verified Client Reviews Drawer / Modal */}
      {isReviewsDrawerOpen && (
        <div className="fixed inset-0 z-[150] bg-slate-900/45 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-200">
          <div className="w-full sm:max-w-lg bg-[#F4F7FC] rounded-t-[1.75rem] sm:rounded-[1.75rem] shadow-2xl border border-slate-200/80 overflow-hidden flex flex-col max-h-[88vh] animate-in slide-in-from-bottom-6 duration-300">
            {/* Drawer Header */}
            <div className="p-4 bg-white/95 backdrop-blur-md border-b border-slate-200/80 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-amber-50 to-orange-50 border border-amber-200 text-amber-500 flex items-center justify-center shrink-0">
                  <Star size={18} fill="currentColor" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-extrabold text-slate-900 tracking-tight">Verified Client Reviews</h3>
                    <span className="text-[10px] bg-emerald-50 border border-emerald-200 text-emerald-700 font-extrabold px-2 py-0.5 rounded-full tabular-nums">
                      4.95 ★
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 font-medium">
                    Real household feedback • 0% Commission Certified
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setIsAddingNewReview(!isAddingNewReview)}
                  className="px-3 py-1.5 bg-gradient-to-r from-[#FF8A3D] to-[#EA580C] hover:brightness-105 text-white text-[11px] font-bold rounded-full transition-all shadow-xs active:scale-95 cursor-pointer flex items-center gap-1 whitespace-nowrap"
                >
                  <PlusCircle size={12} />
                  <span>{isAddingNewReview ? 'View Reviews' : 'Write Review'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsReviewsDrawerOpen(false)}
                  className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition-all cursor-pointer text-xs"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Drawer Content */}
            <div className="p-4 overflow-y-auto space-y-3.5 flex-1">
              {isAddingNewReview ? (
                /* Write New Review Form */
                <form onSubmit={handleAddClientReview} className="bg-white/95 p-4 rounded-[1.5rem] border border-slate-200/80 space-y-3 shadow-[0_10px_30px_-14px_rgba(15,23,42,0.10)]">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                      <MessageCircle size={14} className="text-sky-600" />
                      Add Your Client Review
                    </span>
                    <span className="text-[10px] text-slate-400 font-mono">Instant Verification</span>
                  </div>

                  <div>
                    <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 block mb-1">
                      Your Name / Household
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Ramesh Patel, Bandra"
                      value={newReviewName}
                      onChange={(e) => setNewReviewName(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 outline-none focus:border-sky-400 focus:bg-white"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 block mb-1">
                        Service Category
                      </label>
                      <select
                        value={newReviewCategory}
                        onChange={(e) => setNewReviewCategory(e.target.value)}
                        className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 outline-none focus:border-sky-400"
                      >
                        <option value="Plumbing">Plumbing</option>
                        <option value="Electrical Safety">Electrical Safety</option>
                        <option value="AC Servicing">AC Servicing</option>
                        <option value="Carpentry">Carpentry</option>
                        <option value="Deep Cleaning">Deep Cleaning</option>
                        <option value="Solar & Inverter">Solar &amp; Inverter</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 block mb-1">
                        Star Rating (1-5)
                      </label>
                      <div className="flex items-center gap-1 py-1">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            onClick={() => setNewReviewRating(star)}
                            className="p-1 hover:scale-110 transition-transform cursor-pointer"
                          >
                            <Star
                              size={18}
                              className={star <= newReviewRating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}
                            />
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 block mb-1">
                      Your Client Experience &amp; Feedback
                    </label>
                    <textarea
                      required
                      rows={3}
                      placeholder="Describe the technician's craftsmanship, punctuality, fair 0% cut rates, and work outcome..."
                      value={newReviewComment}
                      onChange={(e) => setNewReviewComment(e.target.value)}
                      className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 outline-none focus:border-sky-400 focus:bg-white"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2.5 bg-gradient-to-r from-[#FF8A3D] via-[#FF7028] to-[#EA580C] hover:brightness-105 active:scale-95 text-white font-extrabold text-xs uppercase tracking-wider rounded-full shadow-[0_8px_20px_-6px_rgba(234,88,12,0.45)] transition-all cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <CheckCircle2 size={14} />
                    <span>Publish Verified Client Review</span>
                  </button>
                </form>
              ) : (
                /* Reviews List */
                <div className="space-y-2.5">
                  <div className="bg-white/95 p-3.5 rounded-2xl border border-slate-200/80 flex items-center justify-between shadow-2xs">
                    <div>
                      <span className="text-xs font-extrabold text-slate-900 tabular-nums">4.95 Rating from 180+ Homes</span>
                      <p className="text-[10px] text-slate-500 mt-0.5">Verified after on-site completion and UPI settlement</p>
                    </div>
                    <div className="flex items-center gap-1 bg-amber-50 border border-amber-200 text-amber-800 font-extrabold text-xs px-2.5 py-1 rounded-full tabular-nums">
                      <Star size={13} fill="currentColor" className="text-amber-500" />
                      <span>4.95</span>
                    </div>
                  </div>

                  {clientReviews.map((rev) => (
                    <div key={rev.id} className="bg-white/95 p-3.5 rounded-2xl border border-slate-200/80 shadow-2xs space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-extrabold text-xs text-slate-900">{rev.clientName}</span>
                            {rev.verifiedBooking && (
                              <span className="text-[10px] bg-emerald-50 text-emerald-700 font-bold px-2 py-0.5 rounded-full border border-emerald-200">
                                ✓ Verified Booking
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] text-slate-400 font-medium">{rev.locationArea} • {rev.serviceCategory}</span>
                        </div>

                        <div className="flex items-center gap-0.5 text-amber-500 text-xs font-extrabold tabular-nums">
                          <Star size={11} fill="currentColor" />
                          <span>{rev.rating}</span>
                        </div>
                      </div>

                      <p className="text-xs text-slate-700 leading-relaxed font-medium">
                        &ldquo;{rev.comment}&rdquo;
                      </p>

                      <div className="flex items-center justify-between pt-1 border-t border-slate-100 text-[10px] text-slate-400">
                        <span>{rev.date}</span>
                        <span className="text-sky-700 font-bold">0% Cut Confirmed</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AIChatView;
