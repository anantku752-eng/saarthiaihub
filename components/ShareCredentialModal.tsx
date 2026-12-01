import React, { useState } from 'react';
import { X, Copy, CheckCircle2, Share2, Instagram, ExternalLink } from 'lucide-react';
import {
  SharePayload,
  buildPlatformShareLinks,
  copyToClipboardReliable,
  tryNativeShare
} from '../services/shareService';

interface ShareCredentialModalProps {
  isOpen: boolean;
  onClose: () => void;
  payload: SharePayload | null;
}

export const ShareCredentialModal: React.FC<ShareCredentialModalProps> = ({
  isOpen,
  onClose,
  payload
}) => {
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  if (!isOpen || !payload) return null;

  const links = buildPlatformShareLinks(payload);

  const handleCopy = async (textToCopy: string, label: string) => {
    const ok = await copyToClipboardReliable(textToCopy);
    setStatusMessage(
      ok
        ? `✓ ${label} copied! Ready to paste in any app.`
        : `Ready to copy manually: ${payload.url}`
    );
    window.setTimeout(() => setStatusMessage(null), 3500);
  };

  const handleTryNative = async () => {
    const res = await tryNativeShare(payload);
    if (res === 'shared') {
      onClose();
    } else if (res === 'unavailable') {
      await handleCopy(`${payload.text} ${payload.url}`, 'Share message & link');
    }
  };

  return (
    <div
      className="fixed inset-0 z-[120] bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-3 sm:p-4 animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-slate-900 px-5 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <Share2 size={18} />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-black tracking-tight truncate">{payload.title}</h3>
              <p className="text-[11px] text-blue-100/90 truncate">
                Share directly across platforms
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer shrink-0"
            aria-label="Close share sheet"
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 space-y-1.5">
            <p className="text-xs text-slate-700 font-medium leading-relaxed">{payload.text}</p>
            <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-200/80">
              <span className="text-[11px] font-mono text-blue-700 truncate">{payload.url}</span>
              <button
                type="button"
                onClick={() => handleCopy(payload.url, 'Profile link')}
                className="px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-[11px] font-bold flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <Copy size={11} />
                <span>Copy Link</span>
              </button>
            </div>
          </div>

          {statusMessage && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-2">
              <CheckCircle2 size={14} className="text-emerald-600 shrink-0" />
              <span>{statusMessage}</span>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {links.map((item) => (
              <a
                key={item.id}
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  void copyToClipboardReliable(`${payload.text} ${payload.url}`);
                }}
                className={`py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs transition-all active:scale-95 ${item.bgClass}`}
              >
                <span>{item.label}</span>
                <ExternalLink size={11} className="opacity-80" />
              </a>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                handleCopy(
                  `${payload.text}\n\n${payload.url}\n#Saarthi #VerifiedPro #ZeroCommission`,
                  'Instagram Story & Bio caption'
                )
              }
              className="flex-1 py-2.5 px-3 bg-gradient-to-r from-pink-600 via-rose-500 to-amber-500 hover:opacity-95 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm cursor-pointer active:scale-95"
            >
              <Instagram size={14} />
              <span>Copy for Instagram</span>
            </button>

            <button
              type="button"
              onClick={handleTryNative}
              className="py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer border border-slate-200"
            >
              <Share2 size={13} />
              <span>System Share</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
