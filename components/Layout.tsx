import React, { useState } from 'react';
import { AccessibilityPreferences, AppView, AndroidNotification } from '../types';
import SaarthiLogo from './SaarthiLogo';
import { PWAInstallButton } from './PWAInstallButton';
import {
  Home,
  ClipboardList,
  User,
  PhoneCall,
  Mic,
  MapPin,
  Bike,
  Wallet,
  Percent,
  Wrench,
  Radio,
  Bell,
  X,
  CheckCircle2,
  Clock,
  Headphones,
  HelpCircle,
  Store,
  Hammer,
  Landmark,
  Accessibility,
  ShieldCheck,
  Volume2,
  Sparkles,
  LayoutGrid,
  Gift
} from 'lucide-react';
import {
  getAppTranslations,
  getLanguageConfig
} from '../services/localizationService';
import { GlobalLanguageSelector } from './GlobalLanguageSelector';
import { announceDashboardOption } from '../services/voiceGuideService';

interface LayoutProps {
  children: React.ReactNode;
  activeView: AppView;
  setActiveView: (view: AppView) => void;
  onVoiceTrigger: () => void;
  onOpenVoiceLegend?: () => void;
  notifications: AndroidNotification[];
  onClearNotifications: () => void;
  hasActiveBooking?: boolean;
  onOpenLiveTracker?: () => void;
  role?: 'worker' | 'customer';
  onToggleRole?: (role: 'worker' | 'customer') => void;
  onOpenFeeTransparency?: () => void;
  onOpenTrustTransparency?: () => void;
  currentLanguage?: string;
  onSelectLanguage?: (lang: string) => void;
  aiVoiceGuide?: boolean;
  onToggleAiVoiceGuide?: (enabled: boolean) => void;
  accessibility?: AccessibilityPreferences;
  onUpdateAccessibility?: (prefs: AccessibilityPreferences) => void;
}

const Layout: React.FC<LayoutProps> = ({
  children,
  activeView,
  setActiveView,
  onVoiceTrigger,
  onOpenVoiceLegend,
  notifications,
  onClearNotifications,
  hasActiveBooking,
  onOpenLiveTracker,
  role = 'customer',
  onToggleRole,
  onOpenFeeTransparency,
  onOpenTrustTransparency,
  currentLanguage = 'Hinglish',
  onSelectLanguage,
  aiVoiceGuide = false,
  onToggleAiVoiceGuide,
  accessibility = { largeText: false, highContrast: false, reducedMotion: false, voiceLang: 'en-IN' },
  onUpdateAccessibility
}) => {
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isA11yOpen, setIsA11yOpen] = useState(false);
  const t = getAppTranslations(currentLanguage);

  const activeLangCfg = getLanguageConfig(currentLanguage);

  const customerNavItems: { view: AppView; icon: React.ReactNode; label: string }[] = [
    { view: 'home', icon: <Home className="w-3.5 h-3.5 shrink-0" />, label: t.home },
    { view: 'google-map', icon: <MapPin className="w-3.5 h-3.5 shrink-0" />, label: t.mapRadar },
    { view: 'coupon-corner', icon: <Gift className="w-3.5 h-3.5 shrink-0" />, label: t.offers },
    { view: 'kala-bazaar', icon: <Store className="w-3.5 h-3.5 shrink-0" />, label: t.kalaaBazaar },
    { view: 'jobs', icon: <ClipboardList className="w-3.5 h-3.5 shrink-0" />, label: t.bookings },
    { view: 'ai-chat', icon: <Sparkles className="w-3.5 h-3.5 shrink-0" />, label: t.aiMitra },
    { view: 'profile', icon: <User className="w-3.5 h-3.5 shrink-0" />, label: t.account }
  ];

  const workerNavItems: { view: AppView; icon: React.ReactNode; label: string }[] = [
    { view: 'home', icon: <Wrench className="w-3.5 h-3.5 shrink-0" />, label: t.home },
    { view: 'jobs', icon: <Radio className="w-3.5 h-3.5 shrink-0" />, label: t.gigs },
    { view: 'empowerment-platform', icon: <LayoutGrid className="w-3.5 h-3.5 shrink-0" />, label: t.hub3Col },
    { view: 'kala-bazaar', icon: <Store className="w-3.5 h-3.5 shrink-0" />, label: t.kalaaBazaar },
    { view: 'repair-hub', icon: <Hammer className="w-3.5 h-3.5 shrink-0" />, label: t.repairHub },
    { view: 'google-map', icon: <MapPin className="w-3.5 h-3.5 shrink-0" />, label: t.mapDay },
    { view: 'worker-wallet', icon: <Wallet className="w-3.5 h-3.5 shrink-0" />, label: t.wallet },
    { view: 'ai-chat', icon: <Sparkles className="w-3.5 h-3.5 shrink-0" />, label: t.aiMitra },
    { view: 'profile', icon: <User className="w-3.5 h-3.5 shrink-0" />, label: t.profile }
  ];

  const navItems = role === 'worker' ? workerNavItems : customerNavItems;
  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleNavigateWithVoice = (view: AppView, label: string) => {
    setActiveView(view);
    if (aiVoiceGuide) {
      announceDashboardOption(label, currentLanguage);
    }
  };

  const speakPageSummary = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const isHi = accessibility.voiceLang === 'hi-IN' || activeLangCfg.id === 'Hindi';
    const text = isHi
      ? `सारथी प्लेटफ़ॉर्म पर आपका स्वागत है। अभी आप ${activeView} सेक्शन में हैं। कारीगर कला बाज़ार, रिपेयर हब और सरकारी योजनाएं होम स्क्रीन पर उपलब्ध हैं।`
      : `Welcome to Saarthi. You are currently viewing the ${activeView.replace(/-/g, ' ')} workspace in ${activeLangCfg.label}. ${t.kalaaBazaar}, ${t.repairHub}, and ${t.govtSchemes} are available on your dashboard.`;
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = currentLanguage !== 'English' && currentLanguage !== 'Hinglish' ? activeLangCfg.bcp47 : accessibility.voiceLang;
    window.speechSynthesis.speak(utter);
  };

  return (
    <div
      className={`min-h-screen w-full flex flex-col font-sans antialiased ${
        accessibility.highContrast ? 'bg-white text-black contrast-125' : 'bg-[#F8FAFC] text-slate-900'
      } ${accessibility.largeText ? 'text-[17px]' : ''} ${accessibility.reducedMotion ? '[&_*]:!transition-none [&_*]:!animate-none' : ''}`}
    >
      <a
        href="#saarthi-main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:p-3 focus:bg-slate-900 focus:text-white"
      >
        Skip to main content
      </a>

      <header className="sticky top-0 z-40 w-full bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-2xs">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-5 h-16 flex items-center justify-between gap-2 min-w-0">
          <button
            type="button"
            className="flex items-center gap-2 cursor-pointer shrink-0 text-left"
            onClick={() => setActiveView('home')}
          >
            <SaarthiLogo size="md" showTagline={false} />
            <div className="hidden sm:flex flex-col">
              <div className="flex items-center gap-1.5">
                <span className="font-black text-[17px] tracking-tight text-[#0F172A] whitespace-nowrap leading-none">
                  Saarthi
                </span>
                <span className="px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[9px] font-black tracking-wide leading-none">
                  0% CUT
                </span>
              </div>
              <span data-i18n-dict="true" className="text-[10px] text-slate-500 font-medium mt-0.5 whitespace-nowrap hidden xl:inline">
                {t.tagline}
              </span>
            </div>
          </button>

          <nav className="hidden lg:flex items-center gap-0.5 bg-slate-100/90 p-1 rounded-full border border-slate-200/75 min-w-0 overflow-x-auto">
            {navItems.map((item) => {
              const isActive = activeView === item.view;
              return (
                <button
                  key={item.view}
                  type="button"
                  onClick={() => handleNavigateWithVoice(item.view, item.label)}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                    isActive
                      ? role === 'worker'
                        ? 'bg-orange-600 text-white shadow-xs'
                        : 'bg-[#0F172A] text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/80'
                  }`}
                >
                  {item.icon}
                  <span data-i18n-dict="true">{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-1.5 flex-shrink-0">
            <button
              type="button"
              onClick={() => handleNavigateWithVoice('ai-chat', t.aiMitra)}
              className={`h-8 px-2.5 rounded-full text-[11px] font-bold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-all shadow-2xs ${
                activeView === 'ai-chat'
                  ? 'bg-amber-500 text-slate-950 ring-2 ring-amber-300'
                  : 'bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950'
              }`}
              title="Open AI Mitra Multilingual Assistant"
            >
              <Sparkles size={13} className="shrink-0" />
              <span data-i18n-dict="true">{t.aiMitra}</span>
            </button>

            {onToggleRole && (
              <div className="flex bg-slate-100 p-0.5 rounded-full border border-slate-200/80">
                <button
                  type="button"
                  onClick={() => {
                    onToggleRole('customer');
                    if (aiVoiceGuide) announceDashboardOption(t.customerView, currentLanguage);
                  }}
                  className={`px-2.5 sm:px-3 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap cursor-pointer transition-all ${
                    role === 'customer' ? 'bg-[#2563EB] text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span data-i18n-dict="true">{t.customerView}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onToggleRole('worker');
                    if (aiVoiceGuide) announceDashboardOption(t.karigarView, currentLanguage);
                  }}
                  className={`px-2.5 sm:px-3 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap cursor-pointer transition-all ${
                    role === 'worker' ? 'bg-orange-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span data-i18n-dict="true">{t.karigarView}</span>
                </button>
              </div>
            )}

            {hasActiveBooking && (
              <button
                type="button"
                onClick={onOpenLiveTracker}
                className="bg-amber-400 hover:bg-amber-300 text-slate-950 px-2.5 py-1.5 rounded-full text-xs font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                title="Booking Status"
              >
                <Bike size={14} />
                <span data-i18n-dict="true" className="hidden xl:inline">{t.bookings}</span>
              </button>
            )}

            {onOpenFeeTransparency && role === 'worker' && (
              <button
                type="button"
                onClick={onOpenFeeTransparency}
                className="h-8 px-2.5 text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded-full border border-emerald-200 flex items-center gap-1 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
                title="Platform Pricing"
              >
                <Percent size={12} />
                <span data-i18n-dict="true" className="hidden xl:inline">{t.plans}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => handleNavigateWithVoice('support', t.support)}
              className="hidden 2xl:flex h-8 px-2.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200/90 rounded-full items-center gap-1 text-xs font-bold cursor-pointer transition-colors whitespace-nowrap shrink-0"
              title="Saarthi Support Center"
            >
              <Headphones size={13} />
              <span data-i18n-dict="true">{t.support}</span>
            </button>

            <GlobalLanguageSelector
              currentLanguage={currentLanguage}
              onSelectLanguage={onSelectLanguage}
              aiVoiceGuide={aiVoiceGuide}
              onToggleAiVoiceGuide={onToggleAiVoiceGuide}
              variant="light"
              activeSectionLabel={navItems.find((n) => n.view === activeView)?.label || t.home}
            />

            {onOpenVoiceLegend && (
              <button
                type="button"
                onClick={onOpenVoiceLegend}
                className="h-8 w-8 rounded-full bg-slate-100 hover:bg-slate-200 border border-slate-200/80 text-slate-600 flex items-center justify-center cursor-pointer"
                title="Voice Command Help"
                aria-label="Voice Command Legend"
              >
                <HelpCircle size={14} />
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsNotificationsOpen(true)}
              className="relative h-8 w-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center border border-slate-200/80 cursor-pointer shrink-0 mr-0.5"
              title="Alerts & Notifications"
              aria-label="Open notifications"
            >
              <Bell size={14} />
              {unreadCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[17px] h-[17px] px-1 bg-rose-600 text-white text-[9px] font-black rounded-full flex items-center justify-center ring-2 ring-white leading-none pointer-events-none tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setIsA11yOpen(true)}
              className="hidden sm:flex h-8 w-8 rounded-full bg-slate-100 hover:bg-slate-200 border border-slate-200/80 text-slate-600 items-center justify-center cursor-pointer"
              title="Accessibility & Voice Options"
              aria-label="Accessibility settings"
            >
              <Accessibility size={14} />
            </button>

            {onOpenTrustTransparency && (
              <button
                type="button"
                onClick={onOpenTrustTransparency}
                className="hidden md:flex h-8 w-8 rounded-full bg-slate-100 hover:bg-slate-200 border border-slate-200/80 text-slate-600 items-center justify-center cursor-pointer"
                title="Trust, Safety & Transparency"
                aria-label="Trust and Transparency"
              >
                <ShieldCheck size={14} />
              </button>
            )}

            <PWAInstallButton variant="header" />

            <button
              type="button"
              onClick={() => setActiveView('sos')}
              className="h-8 px-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-full text-[11px] font-black flex items-center gap-1 cursor-pointer shadow-2xs whitespace-nowrap shrink-0"
              title="Emergency 112"
            >
              <PhoneCall size={12} />
              <span className="hidden xl:inline">SOS</span>
            </button>
          </div>
        </div>

        {/* Responsive Scrollable Top Nav Strip for Tablet & Mobile (< lg) */}
        <div className="lg:hidden border-t border-slate-200/80 bg-slate-50/95 px-3 py-1.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {navItems.map((item) => {
            const isActive = activeView === item.view;
            return (
              <button
                key={item.view}
                type="button"
                onClick={() => handleNavigateWithVoice(item.view, item.label)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                  isActive
                    ? role === 'worker'
                      ? 'bg-orange-600 text-white shadow-xs'
                      : 'bg-[#0F172A] text-white shadow-xs'
                    : 'bg-white text-slate-700 border border-slate-200/80 hover:text-slate-950'
                }`}
              >
                {item.icon}
                <span data-i18n-dict="true">{item.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      <main id="saarthi-main-content" className="flex-1 w-full max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 pb-28 lg:pb-12 relative">
        {children}
      </main>

      <button
        type="button"
        onClick={onVoiceTrigger}
        className="fixed bottom-20 lg:bottom-6 right-5 w-11 h-11 bg-white hover:bg-blue-50 text-[#2563EB] border border-blue-200 rounded-full shadow-lg flex items-center justify-center z-30 cursor-pointer transition-all active:scale-95"
        title="Voice AI Assistant"
        aria-label="Open Voice Assistant"
      >
        <Mic className="w-5 h-5" />
      </button>

      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 flex justify-around items-center h-16 px-1">
        {[
          navItems.find((i) => i.view === 'home'),
          navItems.find((i) => i.view === (role === 'worker' ? 'empowerment-platform' : 'coupon-corner')),
          navItems.find((i) => i.view === 'kala-bazaar'),
          navItems.find((i) => i.view === 'jobs'),
          navItems.find((i) => i.view === 'profile')
        ]
          .filter((item): item is { view: AppView; icon: React.ReactNode; label: string } => Boolean(item))
          .map((item) => {
            const isActive = activeView === item.view;
            return (
              <button
                key={item.view}
                type="button"
                onClick={() => handleNavigateWithVoice(item.view, item.label)}
                className={`flex flex-col items-center justify-center w-full h-full min-h-[44px] cursor-pointer ${
                  isActive ? (role === 'worker' ? 'text-orange-600 font-bold' : 'text-[#2563EB] font-bold') : 'text-slate-500'
                }`}
              >
                {item.icon}
                <span data-i18n-dict="true" className="text-[10px] mt-1 font-semibold truncate max-w-[68px]">{item.label}</span>
              </button>
            );
          })}
      </nav>

      {/* Notifications Modal — NEVER displays raw OTP codes or auto-fill bypass buttons */}
      {isNotificationsOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bell size={18} className="text-amber-400" />
                <h3 className="font-bold text-sm">Notification Center</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsNotificationsOpen(false)}
                className="text-slate-400 hover:text-white p-1 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-4 max-h-[380px] overflow-y-auto space-y-2.5">
              {notifications.length === 0 ? (
                <div className="text-center py-8 text-slate-400">
                  <CheckCircle2 size={28} className="mx-auto text-emerald-500 mb-2" />
                  <p className="text-sm font-bold">No notifications</p>
                </div>
              ) : (
                notifications.map((n) => (
                  <div key={n.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-900">{n.title}</span>
                      <span className="text-[11px] text-slate-400 flex items-center gap-1">
                        <Clock size={10} /> {n.time}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">{n.body}</p>
                  </div>
                ))
              )}
            </div>

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
              <button
                type="button"
                onClick={onClearNotifications}
                className="text-xs text-slate-600 font-bold cursor-pointer"
              >
                Clear all
              </button>
              <button
                type="button"
                onClick={() => setIsNotificationsOpen(false)}
                className="px-4 py-1.5 bg-[#0B2447] text-white rounded-lg text-xs font-bold cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Accessibility & Voice-First Controls Modal */}
      {isA11yOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 bg-[#0B2447] text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Accessibility size={18} />
                <h3 className="font-bold text-sm">Accessibility & Voice-First Controls</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsA11yOpen(false)}
                className="text-slate-300 hover:text-white p-1 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 space-y-3 text-xs">
              <label className="flex items-center justify-between p-3 bg-slate-50 border border-slate-200 rounded-xl cursor-pointer">
                <div>
                  <span className="font-bold text-slate-900 block">Large Readable Text</span>
                  <span className="text-slate-500">Increases base font size across workspaces</span>
                </div>
                <input
                  type="checkbox"
                  checked={accessibility.largeText}
                  onChange={(e) =>
                    onUpdateAccessibility?.({ ...accessibility, largeText: e.target.checked })
                  }
                  className="w-4 h-4 accent-teal-700"
                />
              </label>

              <label className="flex items-center justify-between p-3 bg-slate-50 border border-slate-200 rounded-xl cursor-pointer">
                <div>
                  <span className="font-bold text-slate-900 block">High Contrast Surfaces</span>
                  <span className="text-slate-500">Boosts border & text contrast for outdoor sunlight</span>
                </div>
                <input
                  type="checkbox"
                  checked={accessibility.highContrast}
                  onChange={(e) =>
                    onUpdateAccessibility?.({ ...accessibility, highContrast: e.target.checked })
                  }
                  className="w-4 h-4 accent-teal-700"
                />
              </label>

              <label className="flex items-center justify-between p-3 bg-slate-50 border border-slate-200 rounded-xl cursor-pointer">
                <div>
                  <span className="font-bold text-slate-900 block">Reduced Motion</span>
                  <span className="text-slate-500">Disables transitions and animated effects</span>
                </div>
                <input
                  type="checkbox"
                  checked={accessibility.reducedMotion}
                  onChange={(e) =>
                    onUpdateAccessibility?.({ ...accessibility, reducedMotion: e.target.checked })
                  }
                  className="w-4 h-4 accent-teal-700"
                />
              </label>

              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <span className="font-bold text-slate-900 block">Spoken Readout Language</span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => onUpdateAccessibility?.({ ...accessibility, voiceLang: 'en-IN' })}
                    className={`flex-1 py-2 rounded-lg font-bold border cursor-pointer ${
                      accessibility.voiceLang === 'en-IN'
                        ? 'bg-[#0B2447] text-white border-[#0B2447]'
                        : 'bg-white text-slate-700 border-slate-300'
                    }`}
                  >
                    English (India)
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateAccessibility?.({ ...accessibility, voiceLang: 'hi-IN' })}
                    className={`flex-1 py-2 rounded-lg font-bold border cursor-pointer ${
                      accessibility.voiceLang === 'hi-IN'
                        ? 'bg-[#0B2447] text-white border-[#0B2447]'
                        : 'bg-white text-slate-700 border-slate-300'
                    }`}
                  >
                    हिंदी (Hindi)
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={speakPageSummary}
                  className="py-2.5 bg-teal-700 hover:bg-teal-800 text-white rounded-xl font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Volume2 size={15} />
                  <span>Read Screen Aloud</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsA11yOpen(false);
                    setActiveView('govt-schemes');
                  }}
                  className="py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-900 rounded-xl font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Landmark size={15} />
                  <span>Govt Schemes</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Layout;
