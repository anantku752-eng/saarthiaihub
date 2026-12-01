import React, { useState } from 'react';
import {
  Smartphone,
  Download,
  CheckCircle,
  ShieldCheck,
  X,
  ExternalLink,
  Copy,
  Check,
  MoreVertical,
  Share
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface AndroidAppInfoModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenPermissions: () => void;
}

const AndroidAppInfoModal: React.FC<AndroidAppInfoModalProps> = ({ isOpen, onClose, onOpenPermissions }) => {
  const { isInstallable, isInstalled, isIOS, isInIframe, install } = usePWAInstall();
  const [copiedLink, setCopiedLink] = useState(false);

  if (!isOpen) return null;

  const appUrl = typeof window !== 'undefined' ? window.location.origin : '';

  const handleInstallClick = async () => {
    if (isInstallable) {
      const ok = await install();
      if (ok) return;
    }
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(appUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {}
  };

  return (
    <div className="fixed inset-0 z-[200] bg-black/70 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-sm rounded-[2.5rem] p-6 shadow-2xl space-y-5 relative border border-gray-100">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 p-2 bg-gray-100 hover:bg-gray-200 text-gray-500 rounded-full transition-all cursor-pointer"
        >
          <X size={16} />
        </button>

        {/* App Banner */}
        <div className="text-center space-y-3 pt-2">
          <div className="w-20 h-20 rounded-[1.75rem] mx-auto overflow-hidden shadow-xl shadow-blue-200 border-4 border-white bg-[#0F172A]">
            <img src="/pwa-192x192.png" alt="Saarthi App Icon" className="w-full h-full object-cover" />
          </div>
          <div>
            <h3 className="text-xl font-black text-gray-900 tracking-tight">Saarthi</h3>
            <p className="text-xs text-blue-600 font-bold uppercase tracking-widest mt-0.5">
              Installable Android &amp; iOS Mobile App
            </p>
          </div>
        </div>

        {/* App Technical Details */}
        <div className="bg-gray-50 p-4 rounded-2xl border border-gray-100 space-y-2 text-xs font-medium">
          <div className="flex justify-between items-center">
            <span className="text-gray-400">App Mode</span>
            <span className="font-bold text-gray-800">Standalone Fullscreen PWA</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-gray-400">Offline Support</span>
            <span className="font-bold text-emerald-700">Service Worker + Cache Active</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-gray-400">Security</span>
            <span className="text-[10px] font-mono text-emerald-600 font-bold bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
              HTTPS Verified
            </span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenPermissions();
            }}
            className="w-full py-3 bg-blue-50 text-blue-700 hover:bg-blue-100 rounded-2xl font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            <ShieldCheck size={16} /> Manage App Permissions
          </button>

          {isInstalled ? (
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-center space-y-1">
              <div className="flex items-center justify-center gap-2 text-emerald-700 font-black text-xs uppercase tracking-wider">
                <CheckCircle size={16} /> Installed on This Device
              </div>
              <p className="text-[10px] text-emerald-600">
                Saarthi is running in standalone mobile app mode.
              </p>
            </div>
          ) : isInstallable ? (
            <button
              type="button"
              onClick={handleInstallClick}
              className="w-full py-4 bg-[#0F172A] hover:bg-slate-800 text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl flex items-center justify-center gap-2 active:scale-95 transition-all cursor-pointer"
            >
              <Download size={16} className="text-emerald-400" /> Install Saarthi on Phone
            </button>
          ) : (
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl space-y-2.5 text-xs text-slate-700">
              {isInIframe && (
                <a
                  href={appUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-black text-[11px] uppercase tracking-wider flex items-center justify-center gap-1.5"
                >
                  <ExternalLink size={14} /> Open Standalone URL in Chrome
                </a>
              )}
              {isIOS ? (
                <p className="text-[11px] leading-relaxed">
                  In Safari, tap <Share size={12} className="inline text-blue-600" /> <strong>Share</strong> → <strong>Add to Home Screen</strong> to install Saarthi on your iPhone.
                </p>
              ) : (
                <p className="text-[11px] leading-relaxed">
                  In Android Chrome, tap <MoreVertical size={12} className="inline" /> <strong>Menu</strong> → <strong>Install app</strong> (or <strong>Add to Home screen</strong>) to install Saarthi onto your phone.
                </p>
              )}
              <button
                type="button"
                onClick={handleCopyUrl}
                className="w-full py-2 bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {copiedLink ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                <span>{copiedLink ? 'App Link Copied!' : 'Copy Phone Install Link'}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AndroidAppInfoModal;
