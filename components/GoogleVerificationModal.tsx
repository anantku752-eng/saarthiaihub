import React, { useState } from 'react';
import { ShieldCheck, Loader2, X, BadgeCheck, AlertCircle } from 'lucide-react';
import { GoogleProfile } from '../types';
import { signInWithGoogle, signInWithGoogleOAuthFallback, getFirebaseIdToken, syncCurrentUserWithBackend } from '../lib/firebase';

interface GoogleVerificationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onVerified: (profile: GoogleProfile) => void;
  currentEmail?: string;
}

const GoogleVerificationModal: React.FC<GoogleVerificationModalProps> = ({
  isOpen,
  onClose,
  onVerified,
  currentEmail = ''
}) => {
  const [step, setStep] = useState<'ready' | 'authenticating' | 'verified'>('ready');
  const [verifiedEmail, setVerifiedEmail] = useState(currentEmail);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [canUseOAuthFallback, setCanUseOAuthFallback] = useState(false);

  if (!isOpen) return null;

  const completeProfile = async (user: any) => {
    await syncCurrentUserWithBackend(user);
    const token = (await getFirebaseIdToken()) || '';
    const email = user.email || currentEmail;
    setVerifiedEmail(email);
    const profile: GoogleProfile = {
      email,
      name: user.displayName || email.split('@')[0] || 'Saarthi Member',
      avatar: user.photoURL || '',
      verifiedAt: new Date().toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      }),
      idToken: token,
      trustScore: 100
    };
    setStep('verified');
    setTimeout(() => {
      onVerified(profile);
    }, 900);
  };

  const handleStartGoogleAuth = async () => {
    setErrorMsg(null);
    setCanUseOAuthFallback(false);
    setStep('authenticating');

    try {
      const res = await signInWithGoogle();
      if (res.user) {
        await completeProfile(res.user);
        return;
      }

      setStep('ready');
      setCanUseOAuthFallback(Boolean(res.canUseOAuthFallback || res.errorCode === 'auth/popup-closed-by-user'));
      setErrorMsg(
        res.error ||
          'Google Sign-In could not complete. Try Direct Google OAuth or sign in with Name, Email & Password.'
      );
    } catch (err: any) {
      setStep('ready');
      setCanUseOAuthFallback(true);
      setErrorMsg(err?.message || 'Google Sign-In failed. Please retry or use Direct Google OAuth.');
    }
  };

  const handleFallbackOAuth = async () => {
    setErrorMsg(null);
    setStep('authenticating');
    try {
      const res = await signInWithGoogleOAuthFallback();
      if (res.user) {
        await completeProfile(res.user);
        return;
      }
      setStep('ready');
      setErrorMsg(res.error || 'Direct Google OAuth did not complete.');
    } catch (err: any) {
      setStep('ready');
      setErrorMsg(err?.message || 'Direct Google OAuth failed.');
    }
  };

  return (
    <div className="fixed inset-0 z-[250] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-white rounded-3xl shadow-2xl overflow-hidden border border-slate-200 flex flex-col">
        <div className="h-1.5 w-full bg-gradient-to-r from-[#4285F4] via-[#EA4335] via-[#FBBC05] to-[#34A853]" />

        <div className="p-6 space-y-4">
          <div className="flex justify-between items-start">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 bg-white border border-slate-200 rounded-xl flex items-center justify-center shadow-xs">
                <svg className="w-5 h-5" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                </svg>
              </div>
              <div>
                <h3 className="text-base font-black text-slate-900">Google Identity Link</h3>
                <p className="text-[11px] text-slate-500">Firebase OAuth 2.0 Verification</p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              disabled={step === 'authenticating'}
              className="p-1.5 text-slate-400 hover:text-slate-700 rounded-full hover:bg-slate-100 cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>

          {errorMsg && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-800 font-semibold space-y-2">
              <div className="flex items-start gap-2">
                <AlertCircle size={15} className="text-red-600 flex-shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
              {canUseOAuthFallback && (
                <button
                  type="button"
                  onClick={handleFallbackOAuth}
                  className="w-full py-2 px-3 bg-slate-900 hover:bg-black text-white rounded-lg text-[11px] font-black uppercase tracking-wider cursor-pointer"
                >
                  Try Direct Google OAuth Sign-In
                </button>
              )}
            </div>
          )}

          {step === 'ready' && (
            <div className="space-y-4">
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 text-xs text-slate-700 space-y-1">
                <p className="font-bold text-slate-900 flex items-center gap-1.5">
                  <ShieldCheck size={15} className="text-teal-700" /> Real Google Verification Only
                </p>
                <p>
                  Links your verified Google account via Firebase Auth popup so your identity is cryptographically signed.
                </p>
              </div>

              <button
                type="button"
                onClick={handleStartGoogleAuth}
                className="w-full py-3.5 bg-[#0B2447] hover:bg-slate-900 text-white rounded-xl font-bold text-xs uppercase tracking-wider cursor-pointer"
              >
                Continue with Google Popup
              </button>
            </div>
          )}

          {step === 'authenticating' && (
            <div className="py-8 text-center space-y-3">
              <Loader2 size={32} className="animate-spin text-blue-600 mx-auto" />
              <p className="text-xs font-bold text-slate-700">Waiting for Google OAuth popup...</p>
            </div>
          )}

          {step === 'verified' && (
            <div className="py-6 text-center space-y-3">
              <BadgeCheck size={38} className="text-emerald-600 mx-auto" />
              <h4 className="text-base font-black text-slate-900">Google Account Linked</h4>
              <p className="text-xs text-slate-600">Verified: {verifiedEmail}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default GoogleVerificationModal;
