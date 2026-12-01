import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Globe,
  Languages,
  Search,
  Sparkles,
  Volume2,
  VolumeX
} from 'lucide-react';
import SaarthiLogo from './SaarthiLogo';
import {
  ALL_SUPPORTED_LANGUAGES,
  getAppTranslations,
  getLanguageConfig,
  LanguageOption
} from '../services/localizationService';
import {
  announceLanguageOption,
  announceVoiceGuideToggle
} from '../services/voiceGuideService';

interface LanguagePreferenceGateProps {
  currentLanguage: string;
  onSelectLanguage: (lang: string) => void;
  onConfirmLanguage: (lang: string) => void;
  aiVoiceGuide?: boolean;
  onToggleAiVoiceGuide?: (enabled: boolean) => void;
}

const POPULAR_IDS = [
  'English',
  'Hindi',
  'Hinglish',
  'Marathi',
  'Gujarati',
  'Tamil',
  'Telugu',
  'Bengali',
  'Kannada',
  'Punjabi',
  'Urdu',
  'Spanish',
  'Arabic'
];

export const LanguagePreferenceGate: React.FC<LanguagePreferenceGateProps> = ({
  currentLanguage,
  onSelectLanguage,
  onConfirmLanguage,
  aiVoiceGuide = false,
  onToggleAiVoiceGuide
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [regionFilter, setRegionFilter] = useState<'all' | 'India' | 'Global'>('all');

  const selectedCfg = getLanguageConfig(currentLanguage || 'English');
  const t = getAppTranslations(selectedCfg.id);

  const indiaCount = ALL_SUPPORTED_LANGUAGES.filter((l) => l.region === 'India').length;
  const globalCount = ALL_SUPPORTED_LANGUAGES.filter((l) => l.region === 'Global').length;

  const popularLanguages = useMemo(
    () =>
      POPULAR_IDS.map((id) => ALL_SUPPORTED_LANGUAGES.find((l) => l.id === id)).filter(
        (l): l is LanguageOption => Boolean(l)
      ),
    []
  );

  const filteredLanguages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ALL_SUPPORTED_LANGUAGES.filter((l) => {
      if (regionFilter !== 'all' && l.region !== regionFilter) return false;
      if (!q) return true;
      return (
        l.id.toLowerCase().includes(q) ||
        l.label.toLowerCase().includes(q) ||
        l.native.toLowerCase().includes(q) ||
        l.region.toLowerCase().includes(q)
      );
    });
  }, [searchQuery, regionFilter]);

  const handlePick = (langId: string) => {
    onSelectLanguage(langId);
    if (aiVoiceGuide) {
      announceLanguageOption(langId);
    }
  };

  const handleToggleVoice = () => {
    const next = !aiVoiceGuide;
    onToggleAiVoiceGuide?.(next);
    announceVoiceGuideToggle(next, selectedCfg.id);
  };

  return (
    <div
      dir={selectedCfg.rtl ? 'rtl' : 'ltr'}
      className="min-h-screen bg-slate-50 flex flex-col relative overflow-x-hidden font-sans"
    >
      <div
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(circle at 12% 10%, rgba(37, 99, 235, 0.10) 0%, transparent 45%), radial-gradient(circle at 90% 92%, rgba(239, 68, 35, 0.12) 0%, transparent 48%)'
        }}
      />

      <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 py-6 sm:py-10">
        <div className="w-full max-w-2xl bg-white rounded-3xl border border-slate-200/90 shadow-xl overflow-hidden">
          {/* Top Brand + Voice Toggle Strip */}
          <div className="px-5 py-4 border-b border-slate-100 bg-white flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2.5">
              <SaarthiLogo size="lg" showTagline={false} />
              <span className="px-2.5 py-0.5 rounded-lg bg-blue-50 border border-blue-200 text-blue-800 text-[10px] font-black uppercase tracking-wider">
                {ALL_SUPPORTED_LANGUAGES.length} Languages
              </span>
            </div>

            {onToggleAiVoiceGuide && (
              <button
                type="button"
                onClick={handleToggleVoice}
                className={`px-3 py-1.5 rounded-xl border text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                  aiVoiceGuide
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {aiVoiceGuide ? <Volume2 size={14} className="text-emerald-600" /> : <VolumeX size={14} />}
                <span>{t.aiVoiceGuide}</span>
              </button>
            )}
          </div>

          <div className="p-5 sm:p-6 space-y-5">
            {/* Prompt Headline */}
            <div className="space-y-1.5 text-center sm:text-left">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-widest text-blue-700 bg-blue-50 px-2.5 py-1 rounded-lg border border-blue-100">
                <Languages size={13} />
                <span>{t.selectLanguage}</span>
              </div>
              <h1 className="text-xl sm:text-2xl font-black text-slate-950 tracking-tight leading-snug">
                {t.whichLanguagePrefer}
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {t.choosePreferredLanguageDesc}
              </p>
            </div>

            {/* Popular Quick Picks */}
            <div className="space-y-2" data-no-translate="true">
              <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 block">
                {t.popularLanguages}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {popularLanguages.map((lang) => {
                  const isSelected = lang.id.toLowerCase() === selectedCfg.id.toLowerCase();
                  return (
                    <button
                      key={`pop-${lang.id}`}
                      type="button"
                      onClick={() => handlePick(lang.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center gap-1.5 ${
                        isSelected
                          ? 'bg-[#0F172A] text-white border-[#0F172A] shadow-sm'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-blue-400 hover:bg-blue-50/50'
                      }`}
                    >
                      <span>{lang.native}</span>
                      {isSelected && <CheckCircle2 size={13} className="text-amber-400 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Search + Region Filter */}
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.searchLanguagesPlaceholder}
                  className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-500 rounded-xl text-xs font-semibold text-slate-900 outline-none"
                />
              </div>

              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200 text-[11px] font-bold shrink-0" data-no-translate="true">
                {(
                  [
                    { id: 'all', label: `All (${ALL_SUPPORTED_LANGUAGES.length})` },
                    { id: 'India', label: `India (${indiaCount})` },
                    { id: 'Global', label: `Global (${globalCount})` }
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setRegionFilter(tab.id)}
                    className={`px-2.5 py-1.5 rounded-lg cursor-pointer transition-all ${
                      regionFilter === tab.id
                        ? 'bg-white text-slate-950 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Complete Language Grid */}
            <div
              role="listbox"
              aria-label={t.selectLanguage}
              data-no-translate="true"
              className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-60 overflow-y-auto pr-1"
            >
              {filteredLanguages.map((lang) => {
                const isSelected = lang.id.toLowerCase() === selectedCfg.id.toLowerCase();
                return (
                  <button
                    key={lang.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => handlePick(lang.id)}
                    className={`p-2.5 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
                      isSelected
                        ? 'bg-blue-50 border-blue-500 ring-2 ring-blue-500/20 text-blue-950'
                        : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-slate-800'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-black truncate">{lang.native}</div>
                      <div className="text-[10px] font-medium text-slate-500 truncate flex items-center gap-1">
                        <Globe size={10} className="shrink-0 text-slate-400" />
                        <span>{lang.label}</span>
                      </div>
                    </div>
                    {isSelected && <CheckCircle2 size={15} className="text-blue-600 shrink-0" />}
                  </button>
                );
              })}

              {filteredLanguages.length === 0 && (
                <div className="col-span-full py-6 text-center text-xs font-semibold text-slate-500">
                  {t.noLanguageFound}
                </div>
              )}
            </div>

            {/* Live Localized Preview Strip */}
            <div className="p-3.5 rounded-2xl bg-slate-900 text-white space-y-2">
              <div className="flex items-center justify-between gap-2 text-[10px] font-black uppercase tracking-wider text-amber-300">
                <span className="flex items-center gap-1.5">
                  <Sparkles size={12} />
                  <span>{selectedCfg.native}</span>
                </span>
                <span className="text-slate-400">{selectedCfg.label}</span>
              </div>
              <p className="text-xs font-bold text-slate-100 leading-snug">
                {t.heroTitle}
              </p>
              <div className="flex flex-wrap gap-1.5 text-[10px] font-bold">
                <span className="px-2 py-0.5 rounded bg-white/10 text-slate-200">{t.signIn}</span>
                <span className="px-2 py-0.5 rounded bg-white/10 text-slate-200">{t.createAccount}</span>
                <span className="px-2 py-0.5 rounded bg-white/10 text-slate-200">{t.bookNow}</span>
                <span className="px-2 py-0.5 rounded bg-white/10 text-slate-200">{t.zeroCommissionTag}</span>
              </div>
            </div>

            {/* Primary Confirm Button */}
            <button
              type="button"
              onClick={() => onConfirmLanguage(selectedCfg.id)}
              className="w-full py-3.5 px-5 bg-[#EF4423] hover:bg-[#DC3A1B] text-white rounded-2xl font-black text-xs sm:text-sm uppercase tracking-wider shadow-lg shadow-orange-500/25 flex items-center justify-center gap-2 transition-all active:scale-[0.99] cursor-pointer"
            >
              <span>
                {t.continueInLanguage} {selectedCfg.native}
              </span>
              <ArrowRight size={16} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LanguagePreferenceGate;
