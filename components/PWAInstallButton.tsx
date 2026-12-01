import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Smartphone,
  Download,
  CheckCircle2,
  X,
  Copy,
  Check,
  ExternalLink,
  Share,
  MoreVertical,
  WifiOff,
  ShieldCheck,
  QrCode
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

interface PWAInstallButtonProps {
  variant?: 'header' | 'banner' | 'menu';
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'header',
  className = ''
}) => {
  const { isInstallable, isInstalled, isNativeApp, isIOS, isInIframe, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [apiStatus, setApiStatus] = useState<'checking' | 'online' | 'offline'>('checking');

  const appUrl = typeof window !== 'undefined' ? window.location.origin : '';

  useEffect(() => {
    if (!showGuide || !appUrl) return;
    let cancelled = false;

    QRCode.toDataURL(appUrl, {
      width: 180,
      margin: 1,
      color: { dark: '#0F172A', light: '#FFFFFF' }
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {});

    setApiStatus('checking');
    fetch('/api/health', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('offline'))))
      .then(() => {
        if (!cancelled) setApiStatus('online');
      })
      .catch(() => {
        if (!cancelled) setApiStatus('offline');
      });

    return () => {
      cancelled = true;
    };
  }, [showGuide, appUrl]);

  // Hide install prompts once running inside the installed standalone app or Capacitor Android app
  if (isInstalled || isNativeApp) {
    return null;
  }

  const handleAction = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
    }
    setShowGuide(true);
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(appUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2500);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <>
      {variant === 'header' && (
        <button
          type="button"
          onClick={handleAction}
          className={`h-8 px-2.5 bg-[#0F172A] hover:bg-slate-800 text-white rounded-full text-[11px] font-bold flex items-center gap-1.5 cursor-pointer shadow-2xs whitespace-nowrap shrink-0 transition-all active:scale-95 ${className}`}
          title="Install Saarthi App on Android / iPhone"
        >
          <Download size={12} className="text-emerald-400 shrink-0" />
          <span>{isInstallable ? 'Install App' : 'Install'}</span>
        </button>
      )}

      {variant === 'banner' && (
        <button
          type="button"
          onClick={handleAction}
          className={`w-full max-w-[400px] mx-auto px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-2xl text-xs font-bold flex items-center justify-between gap-3 cursor-pointer shadow-md border border-slate-700/80 transition-all active:scale-[0.99] ${className}`}
        >
          <div className="flex items-center gap-2.5 min-w-0 text-left">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center shrink-0">
              <Smartphone size={16} className="text-emerald-400" />
            </div>
            <div className="min-w-0">
              <span className="block font-black text-xs text-white leading-tight">
                {isInstallable ? 'Install Saarthi on Your Phone' : 'Install Saarthi Android / Mobile App'}
              </span>
              <span className="block text-[10px] text-slate-300 truncate">
                Native install • Live APIs • Home screen icon
              </span>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-emerald-500 text-slate-950 text-[10px] font-black uppercase tracking-wide shrink-0">
            Install
          </span>
        </button>
      )}

      {variant === 'menu' && (
        <button
          type="button"
          onClick={handleAction}
          className={`w-full p-4 flex items-center justify-between hover:bg-emerald-50/50 text-left bg-gradient-to-r from-slate-900 to-slate-800 text-white rounded-2xl shadow-sm cursor-pointer transition-all active:scale-[0.99] ${className}`}
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-500 text-slate-950 flex items-center justify-center shrink-0">
              <Smartphone size={18} />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-black text-xs block text-white">Install Saarthi App on Phone</span>
                <span className="text-[9px] font-black uppercase bg-emerald-400/20 text-emerald-300 px-1.5 py-0.5 rounded">
                  Android &amp; iOS
                </span>
              </div>
              <span className="text-[10px] text-slate-300">
                Add to home screen for fullscreen native app &amp; live API sync
              </span>
            </div>
          </div>
          <Download size={16} className="text-emerald-400 shrink-0" />
        </button>
      )}

      {showGuide && (
        <div
          className="fixed inset-0 z-[220] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="bg-white w-full max-w-md rounded-3xl p-6 shadow-2xl border border-slate-200 space-y-4 text-slate-900 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src="/pwa-192x192.png"
                  alt="Saarthi App Icon"
                  className="w-12 h-12 rounded-2xl border border-slate-200 shadow-xs"
                />
                <div>
                  <h3 className="text-base font-black text-slate-950">Install Saarthi on Your Phone</h3>
                  <p className="text-[11px] text-emerald-700 font-bold flex items-center gap-1">
                    <ShieldCheck size={12} />
                    <span>
                      Standalone Android App •{' '}
                      {apiStatus === 'online'
                        ? 'Live APIs Connected'
                        : apiStatus === 'checking'
                        ? 'Checking APIs...'
                        : 'Offline Cache Ready'}
                    </span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
                aria-label="Close install guide"
              >
                <X size={16} />
              </button>
            </div>

            {isInstallable && (
              <button
                type="button"
                onClick={async () => {
                  const ok = await install();
                  if (ok) setShowGuide(false);
                }}
                className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 shadow-md cursor-pointer"
              >
                <Download size={16} />
                <span>Install Now (1-Tap Android Prompt)</span>
              </button>
            )}

            {isInIframe && (
              <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 space-y-2">
                <p className="text-xs font-bold text-amber-950">
                  Open outside the AI Studio preview frame so Android / Chrome shows its built-in 1-tap Install button:
                </p>
                <div className="flex items-center gap-2">
                  <a
                    href={appUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 py-2 px-3 bg-amber-500 hover:bg-amber-600 text-slate-950 rounded-xl text-[11px] font-black flex items-center justify-center gap-1.5"
                  >
                    <ExternalLink size={13} />
                    <span>Open &amp; Install App</span>
                  </a>
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="py-2 px-3 bg-white border border-amber-300 hover:bg-amber-100 text-amber-950 rounded-xl text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    {copiedUrl ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                    <span>{copiedUrl ? 'Copied' : 'Copy Link'}</span>
                  </button>
                </div>
              </div>
            )}

            {qrDataUrl && (
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center gap-3.5">
                <img
                  src={qrDataUrl}
                  alt="Scan with phone camera to install Saarthi"
                  className="w-24 h-24 rounded-xl border border-slate-200 bg-white p-1 shrink-0"
                />
                <div className="space-y-1 text-xs">
                  <p className="font-black text-slate-900 flex items-center gap-1.5">
                    <QrCode size={14} className="text-blue-600" />
                    <span>Scan to Install on Phone</span>
                  </p>
                  <p className="text-[11px] text-slate-600 leading-snug">
                    Point your Android phone camera at this QR code (or open your Shared App URL in Chrome) to install with all live APIs active.
                  </p>
                </div>
              </div>
            )}

            {isIOS ? (
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5 text-xs text-slate-700">
                <p className="font-black text-slate-900 uppercase text-[11px] tracking-wide">
                  iPhone / iPad (Safari) Steps
                </p>
                <ol className="space-y-2 list-decimal list-inside font-medium">
                  <li>
                    Tap the <span className="inline-flex items-center gap-1 font-bold text-blue-700"><Share size={13} /> Share</span> button in Safari&apos;s toolbar.
                  </li>
                  <li>
                    Scroll down and tap <strong className="text-slate-950">Add to Home Screen</strong>.
                  </li>
                  <li>
                    Tap <strong className="text-slate-950">Add</strong> — Saarthi launches fullscreen just like a native app.
                  </li>
                </ol>
              </div>
            ) : (
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5 text-xs text-slate-700">
                <p className="font-black text-slate-900 uppercase text-[11px] tracking-wide">
                  Android Phone (Google Chrome) Steps
                </p>
                <ol className="space-y-2 list-decimal list-inside font-medium">
                  <li>
                    Open this app URL in <strong className="text-slate-950">Chrome</strong> on your Android phone.
                  </li>
                  <li>
                    Tap <strong className="text-slate-950">Install app</strong> when prompted, or open the <span className="inline-flex items-center gap-0.5 font-bold text-slate-900"><MoreVertical size={13} /> Menu</span> icon.
                  </li>
                  <li>
                    Tap <strong className="text-slate-950">Install app</strong> / <strong className="text-slate-950">Add to Home screen</strong>.
                  </li>
                </ol>
              </div>
            )}

            {!isInIframe && (
              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-[10px] text-slate-500 truncate font-mono">{appUrl}</span>
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  {copiedUrl ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                  <span>{copiedUrl ? 'Copied!' : 'Copy App Link'}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 left-4 z-[190] flex items-center gap-2 rounded-full bg-amber-600 px-3.5 py-1.5 text-[11px] font-bold text-white shadow-lg border border-amber-400">
      <WifiOff size={13} className="shrink-0" />
      <span>Offline Mode — Cached app &amp; map data active</span>
    </div>
  );
};

export default PWAInstallButton;
