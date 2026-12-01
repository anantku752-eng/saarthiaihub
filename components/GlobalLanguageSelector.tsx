import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  Languages,
  Search,
  Volume2,
  VolumeX,
  X
} from 'lucide-react';
import {
  ALL_SUPPORTED_LANGUAGES,
  getAppTranslations,
  getLanguageConfig
} from '../services/localizationService';
import {
  announceLanguageOption,
  announceVoiceGuideToggle
} from '../services/voiceGuideService';

interface GlobalLanguageSelectorProps {
  currentLanguage: string;
  onSelectLanguage?: (lang: string) => void;
  aiVoiceGuide: boolean;
  onToggleAiVoiceGuide?: (enabled: boolean) => void;
  variant?: 'light' | 'dark';
  activeSectionLabel?: string;
}

export const GlobalLanguageSelector: React.FC<GlobalLanguageSelectorProps> = ({
  currentLanguage,
  onSelectLanguage,
  aiVoiceGuide,
  onToggleAiVoiceGuide,
  variant = 'light',
  activeSectionLabel
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [regionFilter, setRegionFilter] = useState<'all' | 'India' | 'Global'>('all');
  const containerRef = useRef<HTMLDivElement>(null);

  const activeLangCfg = getLanguageConfig(currentLanguage);
  const t = getAppTranslations(currentLanguage);

  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const filteredLanguages = ALL_SUPPORTED_LANGUAGES.filter((l) => {
    if (regionFilter !== 'all' && l.region !== regionFilter) return false;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      l.id.toLowerCase().includes(q) ||
      l.label.toLowerCase().includes(q) ||
      l.native.toLowerCase().includes(q) ||
      l.region.toLowerCase().includes(q)
    );
  });

  const handleToggleVoiceGuide = () => {
    const next = !aiVoiceGuide;
    onToggleAiVoiceGuide?.(next);
    announceVoiceGuideToggle(next, activeLangCfg.id);
  };

  const handleSelectOption = (langId: string) => {
    onSelectLanguage?.(langId);
    if (aiVoiceGuide) {
      announceLanguageOption(langId, { activeSection: activeSectionLabel });
    }
    setIsOpen(false);
    setSearchQuery('');
  };

  const indiaCount = ALL_SUPPORTED_LANGUAGES.filter((l) => l.region === 'India').length;
  const globalCount = ALL_SUPPORTED_LANGUAGES.filter((l) => l.region === 'Global').length;

  return (
    <div ref={containerRef} className="relative shrink-0" data-no-translate="true">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        aria-label={`${t.selectLanguage}: ${activeLangCfg.label}`}
        title={`${t.selectLanguage} (${ALL_SUPPORTED_LANGUAGES.length}+)${aiVoiceGuide ? ` • ${t.voiceGuideOn}` : ''}`}
        className={`h-8 px-2.5 sm:px-3 rounded-full border flex items-center gap-1.5 text-xs font-semibold cursor-pointer transition-all shadow-2xs ${
          variant === 'dark'
            ? 'bg-slate-800 hover:bg-slate-700 text-slate-100 border-slate-600'
            : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
        }`}
      >
        <Languages
          size={13}
          className={variant === 'dark' ? 'text-cyan-400 shrink-0' : 'text-blue-600 shrink-0'}
        />
        <span className="hidden md:inline max-w-[96px] truncate">{activeLangCfg.label}</span>
        {aiVoiceGuide && (
          <Volume2
            size={12}
            className={variant === 'dark' ? 'text-emerald-400 shrink-0' : 'text-emerald-600 shrink-0'}
            aria-label={t.voiceGuideOn}
          />
        )}
        <ChevronDown
          size={12}
          className={`${variant === 'dark' ? 'text-slate-400' : 'text-slate-400'} shrink-0 transition-transform ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div
          className="fixed sm:absolute right-2 sm:right-0 top-16 sm:top-auto sm:mt-1.5 w-[min(94vw,360px)] bg-white text-slate-900 rounded-2xl shadow-2xl border border-slate-200 z-[90] overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="p-2.5 border-b border-slate-100 bg-slate-50/95 space-y-2">
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-1.5">
                <Languages size={13} className="text-blue-600" />
                <span className="text-[11px] font-black uppercase tracking-wider text-slate-800">
                  {t.selectLanguage} ({ALL_SUPPORTED_LANGUAGES.length})
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-md cursor-pointer"
                aria-label="Close language selector"
              >
                <X size={13} />
              </button>
            </div>

            {/* AI Voice Guide Accessibility Toggle */}
            <div
              className={`p-2 rounded-xl border flex items-center justify-between gap-2 transition-colors ${
                aiVoiceGuide
                  ? 'bg-emerald-50 border-emerald-300'
                  : 'bg-white border-slate-200'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <div
                  className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                    aiVoiceGuide ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {aiVoiceGuide ? <Volume2 size={14} /> : <VolumeX size={14} />}
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-black text-slate-900 leading-tight truncate">
                    AI Voice Guide
                  </div>
                  <div className="text-[10px] text-slate-500 leading-tight truncate">
                    {t.aiVoiceGuideDesc}
                  </div>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={aiVoiceGuide}
                aria-label="AI Voice Guide"
                onClick={handleToggleVoiceGuide}
                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-500/40 ${
                  aiVoiceGuide ? 'bg-emerald-600' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
                    aiVoiceGuide ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Search Input */}
            <div className="relative">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.searchLanguagesPlaceholder}
                className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                autoFocus
              />
            </div>

            {/* Region Filter Chips */}
            <div className="flex items-center gap-1 text-[10px] font-bold">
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
                  className={`px-2 py-0.5 rounded-lg cursor-pointer transition-colors ${
                    regionFilter === tab.id
                      ? 'bg-[#0F172A] text-white'
                      : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* 34 Supported Languages List */}
          <div
            role="listbox"
            aria-label={t.selectLanguage}
            className="max-h-72 overflow-y-auto p-1.5 grid grid-cols-1 sm:grid-cols-2 gap-1"
          >
            {filteredLanguages.map((lang) => {
              const isSelected = lang.id.toLowerCase() === activeLangCfg.id.toLowerCase();
              return (
                <div
                  key={lang.id}
                  className={`group rounded-xl flex items-center justify-between transition-colors ${
                    isSelected
                      ? 'bg-blue-50 text-blue-700 ring-1 ring-blue-200'
                      : 'hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <button
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => handleSelectOption(lang.id)}
                    onFocus={() => {
                      if (aiVoiceGuide) {
                        announceLanguageOption(lang.id, { isPreview: true });
                      }
                    }}
                    className={`flex-1 min-w-0 px-2.5 py-2 text-left text-xs cursor-pointer ${
                      isSelected ? 'font-bold' : 'font-semibold'
                    }`}
                  >
                    <div className="truncate leading-tight">{lang.native}</div>
                    <div className="text-[10px] text-slate-400 font-medium truncate">
                      {lang.label} • {lang.region}
                    </div>
                  </button>
                  <div className="flex items-center gap-1 pr-2 shrink-0">
                    {aiVoiceGuide && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          announceLanguageOption(lang.id, { isPreview: true });
                        }}
                        title={`Read ${lang.label} aloud`}
                        aria-label={`Read ${lang.label} aloud`}
                        className="p-1 rounded-lg text-emerald-600 hover:bg-emerald-100 cursor-pointer"
                      >
                        <Volume2 size={12} />
                      </button>
                    )}
                    {isSelected && <CheckCircle2 size={13} className="text-blue-600 shrink-0" />}
                  </div>
                </div>
              );
            })}
            {filteredLanguages.length === 0 && (
              <div className="col-span-full py-6 text-center text-xs text-slate-400">
                {t.noLanguageFound}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default GlobalLanguageSelector;
