import React, { useState, useEffect, useRef } from 'react';
import SaarthiLogo from './SaarthiLogo';
import { PWAInstallButton } from './PWAInstallButton';
import GlobalLanguageSelector from './GlobalLanguageSelector';
import { getAppTranslations, getLanguageConfig } from '../services/localizationService';
import {
  Phone,
  Mail,
  ShieldCheck,
  ArrowRight,
  Loader2,
  Lock,
  Briefcase,
  User,
  MessageSquare,
  Send,
  Check,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  Store,
  KeyRound,
  Sparkles,
  X
} from 'lucide-react';
import {
  signInWithGoogle,
  signInWithGoogleOAuthFallback,
  preloadGoogleIdentityServices,
  checkGoogleRedirectResult,
  signInOrRegisterWithEmailPassword,
  checkEmailAccountExists,
  resetPassword,
  confirmBackendPasswordReset,
  setInMemoryAuthSession,
  syncCurrentUserWithBackend
} from '../lib/firebase';
import {
  validateIndianMobileNumber,
  requestPhoneOtp,
  verifyPhoneOtp
} from '../services/phoneVerificationService';
import { AppView } from '../types';

interface LoginPortalProps {
  onLoginSuccess: (
    role: 'worker' | 'customer',
    meta?: {
      isAdmin?: boolean;
      redirectTo?: AppView;
      name?: string;
      email?: string;
      uid?: string;
      preferredLanguage?: string;
    }
  ) => void;
  onAuthFlowActiveChange?: (active: boolean) => void;
  onSendSystemNotification?: (
    title: string,
    body: string,
    otpCode?: string,
    type?: 'sms' | 'email'
  ) => void;
  currentLanguage?: string;
  onSelectLanguage?: (lang: string) => void;
  aiVoiceGuide?: boolean;
  onToggleAiVoiceGuide?: (enabled: boolean) => void;
  hasAnyAccounts?: boolean;
}

type PreferredPath = 'customer' | 'worker' | 'artisan';

const LoginPortal: React.FC<LoginPortalProps> = ({
  onLoginSuccess,
  onAuthFlowActiveChange,
  onSendSystemNotification,
  currentLanguage = 'English',
  onSelectLanguage,
  aiVoiceGuide = false,
  onToggleAiVoiceGuide,
  hasAnyAccounts
}) => {
  const t = getAppTranslations(currentLanguage);
  const langCfg = getLanguageConfig(currentLanguage);

  const [authMode, setAuthMode] = useState<'email' | 'google' | 'phone'>('email');
  const [preferredPath, setPreferredPath] = useState<PreferredPath>(() => {
    try {
      const saved = localStorage.getItem('saarthi_user_role');
      if (saved === 'worker' || saved === 'artisan' || saved === 'customer') return saved;
    } catch {}
    return 'customer';
  });
  const [emailAction, setEmailAction] = useState<'signin' | 'signup' | 'reset'>(
    hasAnyAccounts === false ? 'signup' : 'signin'
  );
  const hasUserPickedEmailActionRef = useRef(false);
  const [step, setStep] = useState<'input' | 'otp' | 'role'>('input');

  useEffect(() => {
    if (hasUserPickedEmailActionRef.current) return;
    if (hasAnyAccounts === false && emailAction !== 'reset') {
      setEmailAction('signup');
    } else if (hasAnyAccounts === true && emailAction !== 'reset') {
      setEmailAction('signin');
    }
  }, [hasAnyAccounts]);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [resetStage, setResetStage] = useState<'request' | 'confirm'>('request');
  const [resetCode, setResetCode] = useState('');
  const [resetNewPassword, setResetNewPassword] = useState('');
  const [sandboxResetCode, setSandboxResetCode] = useState<string | null>(null);

  const [touchedFields, setTouchedFields] = useState<{ name: boolean; email: boolean; password: boolean }>({
    name: false,
    email: false,
    password: false
  });

  const [showGoogleOAuthFallback, setShowGoogleOAuthFallback] = useState(false);
  const [sessionMeta, setSessionMeta] = useState<{
    name: string;
    email: string;
    uid: string;
    photoURL?: string;
    methodLabel?: string;
    isNewAccount?: boolean;
  }>({
    name: '',
    email: '',
    uid: ''
  });

  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [smsNotice, setSmsNotice] = useState<string | null>(null);
  const [sandboxOtp, setSandboxOtp] = useState<string | null>(null);
  const [smsMode, setSmsMode] = useState<'live' | 'sandbox'>('sandbox');

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [quickSwitchAction, setQuickSwitchAction] = useState<'signin' | 'signup' | null>(null);
  const [duplicateEmailNotice, setDuplicateEmailNotice] = useState<{
    email: string;
    accountType: 'password' | 'google';
  } | null>(null);
  const [actionToast, setActionToast] = useState<{
    id: number;
    title: string;
    message: string;
    email: string;
    accountType: 'password' | 'google';
  } | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [serverIsAdmin, setServerIsAdmin] = useState(false);
  const [autoEnterPaused, setAutoEnterPaused] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [timer, setTimer] = useState(30);
  const [resendChannel, setResendChannel] = useState<'sms' | 'whatsapp'>('sms');

  const autoEnterTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const emailFormSectionRef = useRef<HTMLFormElement | null>(null);
  const passwordInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let interval: any;
    if (step === 'otp' && timer > 0) {
      interval = setInterval(() => setTimer((t) => t - 1), 1000);
    }
    return () => clearInterval(interval);
  }, [step, timer]);

  useEffect(() => {
    preloadGoogleIdentityServices().catch(() => {});
    checkGoogleRedirectResult()
      .then(async (redirectUser) => {
        if (redirectUser) {
          onAuthFlowActiveChange?.(true);
          await finalizeFirebaseSession(redirectUser, undefined, {
            methodLabel: 'Google Verified',
            autoProceedPath: preferredPath
          });
        }
      })
      .catch(() => {});

    return () => {
      if (autoEnterTimeoutRef.current) clearTimeout(autoEnterTimeoutRef.current);
      if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    };
  }, []);

  // Live Input Validation Helpers
  const trimmedName = fullName.trim();
  const trimmedEmail = email.trim();
  const isNameValid = trimmedName.length >= 2;
  const isEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail);
  const isPasswordValid = password.length >= 6;

  const passwordStrength =
    password.length === 0
      ? null
      : password.length < 6
      ? { label: `Add ${6 - password.length} more character${6 - password.length > 1 ? 's' : ''}`, tone: 'text-red-600', bar: 'w-1/4 bg-red-500' }
      : password.length >= 10 && /[0-9!@#$%^&*]/.test(password)
      ? { label: 'Strong password', tone: 'text-emerald-700', bar: 'w-full bg-emerald-500' }
      : { label: 'Valid password (6+ chars)', tone: 'text-emerald-700', bar: 'w-2/3 bg-emerald-500' };

  const phoneValidation = validateIndianMobileNumber(phone);

  const enterWorkspaceForPath = (
    targetPath: PreferredPath,
    metaOverride?: { uid: string; name: string; email: string; isAdmin: boolean }
  ) => {
    if (autoEnterTimeoutRef.current) {
      clearTimeout(autoEnterTimeoutRef.current);
      autoEnterTimeoutRef.current = null;
    }
    try {
      localStorage.setItem('saarthi_user_role', targetPath);
    } catch {}
    onAuthFlowActiveChange?.(false);

    const resolvedMeta = metaOverride || {
      uid: sessionMeta.uid,
      name: sessionMeta.name,
      email: sessionMeta.email,
      isAdmin: serverIsAdmin
    };

    if (targetPath === 'artisan') {
      onLoginSuccess('worker', {
        isAdmin: resolvedMeta.isAdmin,
        redirectTo: 'kala-bazaar',
        name: resolvedMeta.name,
        email: resolvedMeta.email,
        uid: resolvedMeta.uid,
        preferredLanguage: currentLanguage
      });
      return;
    }

    onLoginSuccess(targetPath, {
      isAdmin: resolvedMeta.isAdmin,
      name: resolvedMeta.name,
      email: resolvedMeta.email,
      uid: resolvedMeta.uid,
      preferredLanguage: currentLanguage
    });
  };

  const finalizeFirebaseSession = async (
    user: any,
    fallbackName?: string,
    opts?: { methodLabel?: string; isNewAccount?: boolean; autoProceedPath?: PreferredPath }
  ) => {
    const uEmail = user.email || trimmedEmail;
    const uName =
      user.displayName ||
      fallbackName?.trim() ||
      trimmedName ||
      (uEmail ? uEmail.split('@')[0] : 'Saarthi User');
    const uPhoto = user.photoURL || '';
    if (uEmail) localStorage.setItem('saarthi_user_email', uEmail);
    localStorage.setItem('saarthi_user_name', uName);
    if (uPhoto) localStorage.setItem('saarthi_user_photo', uPhoto);
    localStorage.setItem('saarthi_user_uid', user.uid);
    try {
      localStorage.setItem('saarthi_user_role', preferredPath);
    } catch {}

    setSessionMeta({
      name: uName,
      email: uEmail,
      uid: user.uid,
      photoURL: uPhoto || undefined,
      methodLabel: opts?.methodLabel || 'Verified Session',
      isNewAccount: opts?.isNewAccount
    });

    const serverUser = await syncCurrentUserWithBackend(
      {
        ...user,
        displayName: uName
      },
      preferredPath,
      currentLanguage
    );
    const resolvedAdmin = Boolean(serverUser?.isAdmin || user?.isAdmin);
    setServerIsAdmin(resolvedAdmin);

    const welcomeBanner = opts?.isNewAccount
      ? `Account created & signed in as ${uName} (${uEmail || 'Verified'})`
      : `Welcome back, ${uName}! Signed in cleanly.`;
    setStatusMessage(welcomeBanner);
    setAutoEnterPaused(false);
    setStep('role');

    if (opts?.autoProceedPath) {
      if (autoEnterTimeoutRef.current) clearTimeout(autoEnterTimeoutRef.current);
      autoEnterTimeoutRef.current = setTimeout(() => {
        enterWorkspaceForPath(opts.autoProceedPath!, {
          uid: user.uid,
          name: uName,
          email: uEmail,
          isAdmin: resolvedAdmin
        });
      }, 1100);
    }
  };

  const dismissActionToast = () => {
    if (toastTimeoutRef.current) {
      clearTimeout(toastTimeoutRef.current);
      toastTimeoutRef.current = null;
    }
    setActionToast(null);
  };

  const triggerDuplicateAccountFeedback = (
    targetEmail: string,
    accountType: 'password' | 'google',
    customMessage?: string
  ) => {
    const cleanTarget = targetEmail.trim();
    const fallbackMessage =
      accountType === 'google'
        ? `An account with ${cleanTarget} already exists via Google Sign-In. Please sign in using Google or your existing account.`
        : `An account with ${cleanTarget} already exists. Please log in with your existing password instead of creating a new one.`;
    const resolvedMessage = customMessage || fallbackMessage;

    setDuplicateEmailNotice({ email: cleanTarget.toLowerCase(), accountType });
    setErrorMessage(resolvedMessage);
    setQuickSwitchAction('signin');

    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    setActionToast({
      id: Date.now(),
      title: 'Account Already Exists',
      message: resolvedMessage,
      email: cleanTarget,
      accountType
    });
    toastTimeoutRef.current = setTimeout(() => {
      setActionToast(null);
      toastTimeoutRef.current = null;
    }, 10000);
  };

  const navigateToSignInSection = (targetEmail?: string, modeOverride?: 'email' | 'google') => {
    dismissActionToast();
    hasUserPickedEmailActionRef.current = true;
    setErrorMessage(null);
    setQuickSwitchAction(null);
    setDuplicateEmailNotice(null);
    setShowGoogleOAuthFallback(false);
    if (targetEmail) {
      setEmail(targetEmail.trim());
    }
    setPassword('');
    setConfirmPassword('');

    if (modeOverride === 'google') {
      setAuthMode('google');
      setStatusMessage(
        targetEmail
          ? `Sign in with your existing Google account (${targetEmail.trim()}).`
          : 'Sign in with your existing Google account.'
      );
      return;
    }

    setAuthMode('email');
    setEmailAction('signin');
    setStatusMessage(
      targetEmail
        ? `Switched to Sign In. Enter your existing password for ${targetEmail.trim()}.`
        : 'Switched to Sign In. Enter your existing password.'
    );
    setTimeout(() => {
      emailFormSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      passwordInputRef.current?.focus();
    }, 60);
  };

  const runDuplicateEmailCheck = async (
    candidateEmail: string
  ): Promise<{ exists: boolean; accountType: 'password' | 'google' }> => {
    const check = await checkEmailAccountExists(candidateEmail);
    if (check.exists) {
      const accountType: 'password' | 'google' =
        check.hasGoogleAccount && !check.hasPasswordAccount ? 'google' : 'password';
      setDuplicateEmailNotice({
        email: candidateEmail.trim().toLowerCase(),
        accountType
      });
      return { exists: true, accountType };
    }
    setDuplicateEmailNotice(null);
    return { exists: false, accountType: 'password' };
  };

  const handleModeSwitch = (mode: 'email' | 'google' | 'phone') => {
    setAuthMode(mode);
    setErrorMessage(null);
    setQuickSwitchAction(null);
    setDuplicateEmailNotice(null);
    dismissActionToast();
    setStatusMessage(null);
    setShowGoogleOAuthFallback(false);
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setQuickSwitchAction(null);
    setDuplicateEmailNotice(null);
    dismissActionToast();
    setStatusMessage(null);
    setShowGoogleOAuthFallback(false);
    setTouchedFields({ name: true, email: true, password: true });

    if (!isEmailValid) {
      setErrorMessage('Please enter a valid email address (e.g. anant@gmail.com).');
      return;
    }

    if (emailAction === 'reset') {
      if (resetStage === 'confirm') {
        if (resetCode.trim().length !== 6) {
          setErrorMessage('Enter the 6-digit password reset code.');
          return;
        }
        if (resetNewPassword.length < 6) {
          setErrorMessage('New password must be at least 6 characters long.');
          return;
        }
        setIsLoading(true);
        const confirmRes = await confirmBackendPasswordReset(trimmedEmail, resetCode, resetNewPassword);
        setIsLoading(false);
        if (confirmRes.success) {
          setStatusMessage(confirmRes.message || 'Password updated! Sign in with your new password.');
          setEmailAction('signin');
          setPassword('');
          setResetStage('request');
          setResetCode('');
          setResetNewPassword('');
          setSandboxResetCode(null);
        } else {
          setErrorMessage(confirmRes.error || 'Could not reset password.');
        }
        return;
      }

      setIsLoading(true);
      const res = await resetPassword(trimmedEmail);
      setIsLoading(false);
      if (res.success) {
        if (res.mode === 'sandbox' && res.sandboxResetCode) {
          setSandboxResetCode(res.sandboxResetCode);
          setResetStage('confirm');
          setStatusMessage(res.notice || `Reset code generated for ${trimmedEmail}. Enter the code and a new password below.`);
        } else {
          setStatusMessage(`Password reset email sent to ${trimmedEmail}. Check your inbox or spam folder.`);
        }
      } else {
        setErrorMessage(res.error || 'Unable to send password reset email.');
      }
      return;
    }

    if (emailAction === 'signup') {
      setIsLoading(true);
      try {
        const dupCheck = await runDuplicateEmailCheck(trimmedEmail);
        if (dupCheck.exists) {
          onAuthFlowActiveChange?.(false);
          triggerDuplicateAccountFeedback(trimmedEmail, dupCheck.accountType);
          return;
        }
      } finally {
        setIsLoading(false);
      }
    }

    if (emailAction === 'signup' && !isNameValid) {
      setErrorMessage('Please enter your full name (at least 2 characters).');
      return;
    }

    if (!isPasswordValid) {
      setErrorMessage('Password must be at least 6 characters long.');
      return;
    }

    if (emailAction === 'signup' && password !== confirmPassword) {
      setErrorMessage('Passwords do not match. Please re-enter the exact same password.');
      return;
    }

    setIsLoading(true);
    onAuthFlowActiveChange?.(true);
    try {
      const res = await signInOrRegisterWithEmailPassword(
        trimmedName,
        trimmedEmail,
        password,
        emailAction,
        preferredPath,
        {
          confirmPassword: emailAction === 'signup' ? confirmPassword : undefined,
          preferredLanguage: currentLanguage
        }
      );

      if (res.user) {
        await finalizeFirebaseSession(res.user, trimmedName, {
          methodLabel: 'Email & Password',
          isNewAccount: res.isNewAccount,
          autoProceedPath: preferredPath
        });
      } else {
        onAuthFlowActiveChange?.(false);
        if (
          res.errorCode === 'auth/email-already-in-use' ||
          res.errorCode === 'auth/email-already-in-use-google'
        ) {
          const accountType =
            res.errorCode === 'auth/email-already-in-use-google' ? 'google' : 'password';
          triggerDuplicateAccountFeedback(trimmedEmail, accountType, res.error || undefined);
        } else {
          setErrorMessage(res.error || 'Authentication failed. Check your credentials.');
          if (res.errorCode === 'auth/user-not-found') {
            setQuickSwitchAction('signup');
          }
        }
      }
    } catch (err: any) {
      onAuthFlowActiveChange?.(false);
      setErrorMessage(err?.message || 'Unable to authenticate right now.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendPhoneOtp = async (channel: 'sms' | 'whatsapp') => {
    setErrorMessage(null);
    setStatusMessage(null);
    setSandboxOtp(null);
    if (!phoneValidation.isValid) {
      setErrorMessage(phoneValidation.error || 'Please enter a valid 10-digit Indian mobile number.');
      return;
    }

    setIsLoading(true);
    setResendChannel(channel);
    try {
      const resp = await requestPhoneOtp(phoneValidation.normalizedDigits, channel);
      setPhone(resp.normalizedPhone);
      setOtp(['', '', '', '', '', '']);
      setSmsMode(resp.mode || 'sandbox');
      setSandboxOtp(resp.sandboxOtp || null);
      setSmsNotice(
        resp.notice ||
          (resp.mode === 'live'
            ? `A 6-digit code was sent via ${channel.toUpperCase()} to ${resp.formattedE164}.`
            : `Sandbox SMS Delivered to ${resp.formattedE164}. Enter the 6-digit OTP shown in your Sandbox SMS Inbox below.`)
      );
      setStep('otp');
      setTimer(30);

      if (onSendSystemNotification) {
        onSendSystemNotification(
          `${channel.toUpperCase()} OTP ${resp.mode === 'live' ? 'Dispatched' : 'Delivered (Sandbox)'}`,
          resp.sandboxOtp
            ? `Your 6-digit verification OTP for ${resp.formattedE164} is ${resp.sandboxOtp}.`
            : `Verification code sent to ${resp.formattedE164}.`,
          resp.sandboxOtp,
          'sms'
        );
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'Unable to send OTP to this mobile number.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyPhoneOtp = async () => {
    setErrorMessage(null);
    const enteredCode = otp.join('');
    if (enteredCode.length !== 6) {
      setErrorMessage('Please enter all 6 digits of the SMS verification code.');
      return;
    }
    setIsLoading(true);
    onAuthFlowActiveChange?.(true);
    try {
      const res = await verifyPhoneOtp(phone, enteredCode, {
        issueSession: true,
        role: preferredPath,
        name: trimmedName || undefined,
        preferredLanguage: currentLanguage
      });
      setPhone(res.normalizedPhone);
      try {
        localStorage.setItem('saarthi_user_phone', res.normalizedPhone);
      } catch {}

      if (!res.user || !res.token) {
        onAuthFlowActiveChange?.(false);
        setErrorMessage('Could not create a verified mobile session. Please try again.');
        return;
      }

      setInMemoryAuthSession(res.token, res.user);
      await finalizeFirebaseSession(res.user, trimmedName || res.user.displayName, {
        methodLabel: 'Mobile +91 OTP',
        autoProceedPath: preferredPath
      });
    } catch (err: any) {
      onAuthFlowActiveChange?.(false);
      setErrorMessage(err?.message || 'Invalid or expired OTP code.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleOtpChange = (index: number, value: string) => {
    if (isNaN(Number(value)) && value !== '') return;
    const next = [...otp];
    next[index] = value.slice(-1);
    setOtp(next);
    setErrorMessage(null);
    if (value && index < 5) {
      document.getElementById(`login-otp-${index + 1}`)?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      document.getElementById(`login-otp-${index - 1}`)?.focus();
    }
  };

  const handleDirectGoogleLogin = async (targetPathOverride?: PreferredPath) => {
    if (isLoading) return;
    const chosenPath = targetPathOverride || preferredPath;
    if (targetPathOverride && targetPathOverride !== preferredPath) {
      setPreferredPath(targetPathOverride);
    }

    setIsLoading(true);
    setErrorMessage(null);
    setStatusMessage(null);
    setShowGoogleOAuthFallback(false);
    onAuthFlowActiveChange?.(true);
    try {
      const res = await signInWithGoogle(chosenPath);
      if (res.user) {
        await finalizeFirebaseSession(res.user, undefined, {
          methodLabel: 'Firebase Google Auth',
          isNewAccount: res.isNewAccount,
          autoProceedPath: chosenPath
        });
        return;
      }

      onAuthFlowActiveChange?.(false);
      if (res.canUseOAuthFallback) {
        setShowGoogleOAuthFallback(true);
      }
      if (res.errorCode !== 'auth/popup-closed-by-user' && res.errorCode !== 'auth/cancelled-popup-request') {
        setErrorMessage(res.error || 'Google Sign-In could not complete. Try Direct Google OAuth or Email & Password.');
      } else if (res.errorCode === 'auth/popup-closed-by-user') {
        setShowGoogleOAuthFallback(true);
        setErrorMessage('Google popup closed before signing in. You can retry or use Direct Google OAuth below.');
      }
    } catch (err: any) {
      onAuthFlowActiveChange?.(false);
      setShowGoogleOAuthFallback(true);
      setErrorMessage(err?.message || 'Google Sign-In failed.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDirectGoogleOAuthFallback = async () => {
    if (isLoading) return;
    setIsLoading(true);
    setErrorMessage(null);
    setStatusMessage(null);
    onAuthFlowActiveChange?.(true);
    try {
      const res = await signInWithGoogleOAuthFallback(preferredPath);
      if (res.user) {
        setShowGoogleOAuthFallback(false);
        await finalizeFirebaseSession(res.user, undefined, {
          methodLabel: 'Google OAuth Verified',
          isNewAccount: res.isNewAccount,
          autoProceedPath: preferredPath
        });
        return;
      }
      onAuthFlowActiveChange?.(false);
      setErrorMessage(res.error || 'Direct Google OAuth sign-in did not complete.');
    } catch (err: any) {
      onAuthFlowActiveChange?.(false);
      setErrorMessage(err?.message || 'Direct Google OAuth sign-in failed.');
    } finally {
      setIsLoading(false);
    }
  };

  const roleLabel =
    preferredPath === 'worker'
      ? 'Skilled Worker (Karigar)'
      : preferredPath === 'artisan'
      ? 'Artisan Seller (Kalaa Bazaar)'
      : 'Customer & Citizen';

  return (
    <div dir={langCfg.rtl ? 'rtl' : 'ltr'} className="flex flex-col min-h-screen bg-white relative overflow-hidden font-sans">
      {/* Actionable Toast Notification for Duplicate / Existing Account Errors */}
      {actionToast && (
        <div
          role="alert"
          aria-live="assertive"
          className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-[420px] bg-slate-950 text-white rounded-2xl shadow-2xl border border-amber-400/40 p-3.5 animate-in fade-in slide-in-from-top-3 duration-200"
        >
          <div className="flex items-start gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center flex-shrink-0 mt-0.5">
              <AlertCircle size={16} className="text-amber-400" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-black uppercase tracking-wider text-amber-300">
                  {actionToast.title}
                </p>
                <button
                  type="button"
                  onClick={dismissActionToast}
                  aria-label="Dismiss notification"
                  className="text-slate-400 hover:text-white p-0.5 rounded-lg cursor-pointer"
                >
                  <X size={14} />
                </button>
              </div>
              <p className="text-xs text-slate-200 font-medium leading-snug mt-1">
                {actionToast.message}
              </p>
              <div className="mt-2.5 flex items-center gap-2">
                <a
                  href="#email-signin-section"
                  onClick={(e) => {
                    e.preventDefault();
                    navigateToSignInSection(
                      actionToast.email,
                      actionToast.accountType === 'google' ? 'google' : 'email'
                    );
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-black uppercase tracking-wide transition-colors cursor-pointer"
                >
                  <span>
                    {actionToast.accountType === 'google'
                      ? 'Go to Google Sign-In'
                      : 'Go to Sign In Section'}
                  </span>
                  <ArrowRight size={13} />
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Subtle bottom-left warm amber glow */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 0% 100%, rgba(251, 146, 60, 0.18) 0%, rgba(253, 186, 116, 0.06) 32%, transparent 58%)'
        }}
      />

      {/* Top Language Selector Bar */}
      {onSelectLanguage && (
        <div className="relative z-20 flex items-center justify-end px-4 pt-3">
          <GlobalLanguageSelector
            currentLanguage={currentLanguage}
            onSelectLanguage={onSelectLanguage}
            aiVoiceGuide={aiVoiceGuide}
            onToggleAiVoiceGuide={onToggleAiVoiceGuide}
            activeSectionLabel={t.identityGateway}
          />
        </div>
      )}

      <div className="flex-1 flex flex-col justify-center px-5 py-6 relative z-10 overflow-y-auto">
        {/* Top Logo + 0% Commission Pro Pill */}
        <div className="mb-5 flex items-center justify-center gap-3">
          <div className="bg-white rounded-2xl p-2 shadow-sm border border-slate-100">
            <SaarthiLogo size="xl" showTagline={false} />
          </div>
          <span className="px-3 py-1 rounded-full bg-amber-50 border border-amber-300/80 text-amber-800 text-[10px] font-black uppercase tracking-wider shadow-2xs">
            0% COMMISSION PRO
          </span>
        </div>

        {step === 'input' && (
          <div className="space-y-4 max-w-[400px] mx-auto w-full">
            <div className="text-center space-y-1">
              <h2 className="text-xl font-black text-slate-950 tracking-tight uppercase flex items-center justify-center gap-2">
                <Lock size={19} className="text-blue-600" />
                <span>{t.identityGateway}</span>
              </h2>
              <p className="text-slate-500 text-xs font-medium">
                {t.gatewaySubtitle}
              </p>
            </div>

            {/* Worker vs Customer Path Pre-Selector (Syncs automatically on Google & Email sign-in) */}
            <div className="bg-slate-50 p-1.5 rounded-2xl border border-slate-200/90 space-y-1">
              <span className="text-[9px] font-black uppercase tracking-widest text-slate-400 px-2 block">
                {t.signingInAsStep}
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => setPreferredPath('customer')}
                  className={`py-2 px-2 rounded-xl text-[11px] font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    preferredPath === 'customer'
                      ? 'bg-[#2563EB] text-white shadow-sm'
                      : 'bg-white text-slate-600 border border-slate-200/80 hover:border-blue-300'
                  }`}
                >
                  <User size={13} />
                  <span>{t.roleCustomerLabel}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreferredPath('worker')}
                  className={`py-2 px-2 rounded-xl text-[11px] font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    preferredPath === 'worker'
                      ? 'bg-orange-600 text-white shadow-sm'
                      : 'bg-white text-slate-600 border border-slate-200/80 hover:border-orange-300'
                  }`}
                >
                  <Briefcase size={13} />
                  <span>{t.roleWorkerLabel}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreferredPath('artisan')}
                  className={`py-2 px-2 rounded-xl text-[11px] font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    preferredPath === 'artisan'
                      ? 'bg-amber-600 text-white shadow-sm'
                      : 'bg-white text-slate-600 border border-slate-200/80 hover:border-amber-300'
                  }`}
                >
                  <Store size={13} />
                  <span>{t.roleArtisanLabel}</span>
                </button>
              </div>
            </div>

            {errorMessage && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-2xl text-xs text-red-800 font-semibold space-y-2 animate-in fade-in duration-150">
                <div className="flex items-start gap-2">
                  <AlertCircle size={16} className="text-red-600 flex-shrink-0 mt-0.5" />
                  <span>{errorMessage}</span>
                </div>
                {quickSwitchAction === 'signin' && (
                  <a
                    href="#email-signin-section"
                    onClick={(e) => {
                      e.preventDefault();
                      navigateToSignInSection(
                        trimmedEmail,
                        duplicateEmailNotice?.accountType === 'google' ? 'google' : 'email'
                      );
                    }}
                    className="w-full py-2 px-3 bg-slate-900 hover:bg-black text-white rounded-xl text-[11px] font-black uppercase tracking-wider cursor-pointer transition-all flex items-center justify-center gap-1.5"
                  >
                    <span>
                      {duplicateEmailNotice?.accountType === 'google'
                        ? 'Go to Google Sign-In Section'
                        : `Go to ${t.signIn} Section`}
                    </span>
                    <ArrowRight size={13} />
                  </a>
                )}
                {quickSwitchAction === 'signup' && authMode === 'email' && (
                  <button
                    type="button"
                    onClick={() => {
                      hasUserPickedEmailActionRef.current = true;
                      setEmailAction('signup');
                      setQuickSwitchAction(null);
                      setDuplicateEmailNotice(null);
                      setErrorMessage(null);
                      setStatusMessage(null);
                      setPassword('');
                      setConfirmPassword('');
                    }}
                    className="w-full py-2 px-3 bg-slate-900 hover:bg-black text-white rounded-xl text-[11px] font-black uppercase tracking-wider cursor-pointer transition-all"
                  >
                    {t.createAccount}
                  </button>
                )}
                {showGoogleOAuthFallback && (
                  <button
                    type="button"
                    onClick={handleDirectGoogleOAuthFallback}
                    disabled={isLoading}
                    className="w-full py-2 px-3 bg-slate-900 hover:bg-black text-white rounded-xl text-[11px] font-black uppercase tracking-wider cursor-pointer transition-all"
                  >
                    Try Direct Google OAuth Sign-In
                  </button>
                )}
              </div>
            )}

            {statusMessage && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-2xl text-xs text-emerald-800 font-semibold flex items-start gap-2 animate-in fade-in duration-150">
                <CheckCircle2 size={16} className="text-emerald-600 flex-shrink-0 mt-0.5" />
                <span>{statusMessage}</span>
              </div>
            )}

            {/* Clear Segmented Switcher: Email/Password vs Google Sign-In vs Mobile */}
            <div className="space-y-1">
              <span className="text-[9px] font-black uppercase tracking-widest text-slate-400 px-1 block">
                {t.chooseMethodStep}
              </span>
              <div className="grid grid-cols-3 bg-slate-100/95 p-1 rounded-2xl border border-slate-200/70 shadow-inner gap-1">
                <button
                  type="button"
                  onClick={() => handleModeSwitch('email')}
                  className={`py-2.5 px-2 rounded-xl text-[10px] sm:text-[11px] font-black uppercase tracking-wide transition-all flex items-center justify-center gap-1 cursor-pointer ${
                    authMode === 'email'
                      ? 'bg-white text-slate-950 shadow-sm'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Mail size={13} className={authMode === 'email' ? 'text-[#EF4423]' : 'text-slate-400'} />
                  <span>Email/Pass</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleModeSwitch('google')}
                  className={`py-2.5 px-2 rounded-xl text-[10px] sm:text-[11px] font-black uppercase tracking-wide transition-all flex items-center justify-center gap-1 cursor-pointer ${
                    authMode === 'google'
                      ? 'bg-white text-slate-950 shadow-sm'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <svg className="w-3.5 h-3.5 flex-shrink-0" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                  </svg>
                  <span>Google</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleModeSwitch('phone')}
                  className={`py-2.5 px-2 rounded-xl text-[10px] sm:text-[11px] font-black uppercase tracking-wide transition-all flex items-center justify-center gap-1 cursor-pointer ${
                    authMode === 'phone'
                      ? 'bg-white text-slate-950 shadow-sm'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Phone size={13} className={authMode === 'phone' ? 'text-[#EF4423]' : 'text-slate-400'} />
                  <span>Mobile</span>
                </button>
              </div>
            </div>

            {authMode === 'email' && (
              <form
                id="email-signin-section"
                ref={emailFormSectionRef}
                onSubmit={handleEmailSubmit}
                className="space-y-3 bg-white p-4 rounded-3xl border border-slate-200/80 shadow-xs"
              >
                {/* Explicit Sign-In / Create Account Switcher (Strict Password Verification) */}
                {emailAction !== 'reset' && (
                  <div className="flex items-center justify-between gap-2 pb-1">
                    <div className="grid grid-cols-2 flex-1 gap-1 bg-slate-100 p-0.5 rounded-xl text-[11px] font-black">
                      <button
                        type="button"
                        onClick={() => {
                          hasUserPickedEmailActionRef.current = true;
                          setEmailAction('signin');
                          setQuickSwitchAction(null);
                          setDuplicateEmailNotice(null);
                          dismissActionToast();
                          setErrorMessage(null);
                          setStatusMessage(null);
                          setPassword('');
                          setConfirmPassword('');
                        }}
                        className={`px-3 py-1.5 rounded-lg cursor-pointer transition-all ${
                          emailAction === 'signin' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-800'
                        }`}
                      >
                        {t.signIn}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          hasUserPickedEmailActionRef.current = true;
                          setEmailAction('signup');
                          setQuickSwitchAction(null);
                          setDuplicateEmailNotice(null);
                          dismissActionToast();
                          setErrorMessage(null);
                          setStatusMessage(null);
                          setPassword('');
                          setConfirmPassword('');
                        }}
                        className={`px-3 py-1.5 rounded-lg cursor-pointer transition-all ${
                          emailAction === 'signup' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-800'
                        }`}
                      >
                        {t.createAccount}
                      </button>
                    </div>
                  </div>
                )}

                {emailAction !== 'reset' && (
                  <div className="px-2.5 py-1.5 rounded-xl bg-blue-50/70 border border-blue-100 text-[10px] font-semibold text-blue-900 flex items-center gap-1.5">
                    <ShieldCheck size={13} className="text-blue-600 shrink-0" />
                    <span>{t.passwordEnforcedHint}</span>
                  </div>
                )}

                {emailAction === 'signup' && (
                  <div className="space-y-1">
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                        <User size={15} />
                      </div>
                      <input
                        type="text"
                        autoComplete="name"
                        placeholder={t.fullName}
                        className={`w-full pl-10 pr-9 py-3 bg-slate-50 border focus:bg-white rounded-2xl outline-none text-sm font-semibold text-slate-900 transition-all ${
                          touchedFields.name && !isNameValid
                            ? 'border-red-400 focus:border-red-500'
                            : isNameValid
                            ? 'border-emerald-400 focus:border-emerald-500'
                            : 'border-slate-200 focus:border-blue-500'
                        }`}
                        value={fullName}
                        onBlur={() => setTouchedFields((prev) => ({ ...prev, name: true }))}
                        onChange={(e) => {
                          setFullName(e.target.value);
                          setErrorMessage(null);
                        }}
                        required
                      />
                      {isNameValid && (
                        <CheckCircle2 size={15} className="absolute right-3 top-1/2 -translate-y-1/2 text-emerald-600" />
                      )}
                    </div>
                    {touchedFields.name && !isNameValid && (
                      <p className="text-[10px] font-semibold text-red-600 px-1">
                        Enter your full name (at least 2 characters) to create your profile.
                      </p>
                    )}
                  </div>
                )}

                <div className="space-y-1">
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <Mail size={15} />
                    </div>
                    <input
                      type="email"
                      autoComplete="email"
                      placeholder={`${t.emailAddress} (you@gmail.com)`}
                      className={`w-full pl-10 pr-9 py-3 bg-slate-50 border focus:bg-white rounded-2xl outline-none text-sm font-semibold text-slate-900 transition-all ${
                        touchedFields.email && email.length > 0 && !isEmailValid
                          ? 'border-red-400 focus:border-red-500'
                          : isEmailValid
                          ? 'border-emerald-400 focus:border-emerald-500'
                          : 'border-slate-200 focus:border-blue-500'
                      }`}
                      value={email}
                      onBlur={() => {
                        setTouchedFields((prev) => ({ ...prev, email: true }));
                        if (emailAction === 'signup' && isEmailValid) {
                          runDuplicateEmailCheck(trimmedEmail).catch(() => {});
                        }
                      }}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        setErrorMessage(null);
                        setQuickSwitchAction(null);
                        setDuplicateEmailNotice(null);
                      }}
                      required
                    />
                    {isEmailValid && !(emailAction === 'signup' && duplicateEmailNotice?.email === trimmedEmail.toLowerCase()) && (
                      <CheckCircle2 size={15} className="absolute right-3 top-1/2 -translate-y-1/2 text-emerald-600" />
                    )}
                  </div>
                  {touchedFields.email && email.length > 0 && !isEmailValid && (
                    <p className="text-[10px] font-semibold text-red-600 px-1">
                      Enter a valid email address (example: name@gmail.com).
                    </p>
                  )}
                  {emailAction === 'signup' && duplicateEmailNotice && duplicateEmailNotice.email === trimmedEmail.toLowerCase() && (
                    <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] font-semibold text-amber-900 flex flex-col gap-1">
                      <span>
                        {duplicateEmailNotice.accountType === 'google'
                          ? 'This email is already registered with Google Sign-In.'
                          : 'An account already exists with this email. Log in with your existing password instead of creating a new one.'}
                      </span>
                      <a
                        href="#email-signin-section"
                        onClick={(e) => {
                          e.preventDefault();
                          navigateToSignInSection(
                            trimmedEmail,
                            duplicateEmailNotice.accountType === 'google' ? 'google' : 'email'
                          );
                        }}
                        className="inline-flex items-center gap-1 text-blue-700 hover:text-blue-900 font-black underline cursor-pointer w-fit"
                      >
                        <span>
                          {duplicateEmailNotice.accountType === 'google'
                            ? 'Switch to Google Sign-In'
                            : 'Log in in the Sign In section'}
                        </span>
                        <ArrowRight size={12} />
                      </a>
                    </div>
                  )}
                </div>

                {emailAction !== 'reset' && (
                  <div className="space-y-1.5">
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                        <KeyRound size={15} />
                      </div>
                      <input
                        ref={passwordInputRef}
                        type={showPassword ? 'text' : 'password'}
                        autoComplete={emailAction === 'signup' ? 'new-password' : 'current-password'}
                        placeholder={`${t.passwordLabel} (6+ chars)`}
                        className={`w-full pl-10 pr-10 py-3 bg-slate-50 border focus:bg-white rounded-2xl outline-none text-sm font-semibold text-slate-900 transition-all ${
                          touchedFields.password && password.length > 0 && !isPasswordValid
                            ? 'border-red-400 focus:border-red-500'
                            : isPasswordValid
                            ? 'border-emerald-400 focus:border-emerald-500'
                            : 'border-slate-200 focus:border-blue-500'
                        }`}
                        value={password}
                        onBlur={() => setTouchedFields((prev) => ({ ...prev, password: true }))}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          setErrorMessage(null);
                        }}
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-700 cursor-pointer"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                    {passwordStrength && (
                      <div className="px-1 space-y-1">
                        <div className="w-full h-1 bg-slate-100 rounded-full overflow-hidden">
                          <div className={`h-full transition-all duration-200 ${passwordStrength.bar}`} />
                        </div>
                        <p className={`text-[10px] font-semibold ${passwordStrength.tone}`}>
                          {passwordStrength.label}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {emailAction === 'signup' && (
                  <div className="space-y-1">
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                        <Lock size={15} />
                      </div>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        placeholder={t.confirmPasswordLabel}
                        className={`w-full pl-10 pr-9 py-3 bg-slate-50 border focus:bg-white rounded-2xl outline-none text-sm font-semibold text-slate-900 transition-all ${
                          confirmPassword.length > 0 && confirmPassword !== password
                            ? 'border-red-400 focus:border-red-500'
                            : confirmPassword.length >= 6 && confirmPassword === password
                            ? 'border-emerald-400 focus:border-emerald-500'
                            : 'border-slate-200 focus:border-blue-500'
                        }`}
                        value={confirmPassword}
                        onChange={(e) => {
                          setConfirmPassword(e.target.value);
                          setErrorMessage(null);
                        }}
                        required
                      />
                    </div>
                    {confirmPassword.length > 0 && confirmPassword !== password && (
                      <p className="text-[10px] font-semibold text-red-600 px-1">
                        Passwords must match.
                      </p>
                    )}
                  </div>
                )}

                {emailAction === 'reset' && resetStage === 'confirm' && (
                  <div className="space-y-2.5 p-3 bg-amber-50/70 border border-amber-200 rounded-2xl">
                    {sandboxResetCode && (
                      <div className="flex items-center justify-between gap-2 bg-white p-2.5 rounded-xl border border-amber-300">
                        <div>
                          <span className="text-[9px] font-black uppercase tracking-wider text-amber-700 block">
                            Sandbox Password Reset Inbox
                          </span>
                          <span className="text-base font-mono font-black tracking-[0.25em] text-slate-950">
                            {sandboxResetCode}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setResetCode(sandboxResetCode)}
                          className="px-2.5 py-1.5 bg-amber-500 hover:bg-amber-600 text-slate-950 rounded-lg text-[10px] font-black uppercase cursor-pointer"
                        >
                          Fill Code
                        </button>
                      </div>
                    )}
                    <input
                      type="tel"
                      value={resetCode}
                      onChange={(e) => setResetCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="6-digit Reset Code"
                      className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl font-mono font-bold text-sm tracking-widest text-slate-900 outline-none focus:border-blue-500"
                    />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={resetNewPassword}
                      onChange={(e) => setResetNewPassword(e.target.value)}
                      placeholder="Enter New Password (min 6 chars)"
                      className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl font-semibold text-sm text-slate-900 outline-none focus:border-blue-500"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-3.5 bg-[#EF4423] hover:bg-[#DC3A1B] text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-lg shadow-orange-500/20 flex items-center justify-center gap-2 transition-all active:scale-[0.99] disabled:opacity-50 cursor-pointer"
                >
                  {isLoading ? (
                    <Loader2 className="animate-spin" size={18} />
                  ) : emailAction === 'reset' ? (
                    resetStage === 'confirm' ? 'CONFIRM RESET & UPDATE PASSWORD' : 'SEND PASSWORD RESET CODE'
                  ) : (
                    <>
                      <span>
                        {emailAction === 'signup'
                          ? `${t.createAccount} (${preferredPath === 'worker' ? t.roleWorkerLabel : preferredPath === 'artisan' ? t.roleArtisanLabel : t.roleCustomerLabel})`
                          : `${t.signIn} (${preferredPath === 'worker' ? t.roleWorkerLabel : preferredPath === 'artisan' ? t.roleArtisanLabel : t.roleCustomerLabel})`}
                      </span>
                      <ArrowRight size={15} />
                    </>
                  )}
                </button>

                <div className="flex items-center justify-between px-1 text-[11px] font-bold text-slate-500">
                  <button
                    type="button"
                    onClick={() => handleModeSwitch('google')}
                    className="text-blue-600 hover:underline cursor-pointer"
                  >
                    Switch to Google Sign-In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      hasUserPickedEmailActionRef.current = true;
                      setEmailAction(emailAction === 'reset' ? 'signin' : 'reset');
                      setResetStage('request');
                      setSandboxResetCode(null);
                      setResetCode('');
                      setResetNewPassword('');
                      setErrorMessage(null);
                      setStatusMessage(null);
                    }}
                    className="hover:text-[#EF4423] cursor-pointer"
                  >
                    {emailAction === 'reset' ? `Back to ${t.signIn}` : t.forgotPassword}
                  </button>
                </div>
              </form>
            )}

            {authMode === 'google' && (
              <div className="space-y-3.5 bg-white p-5 rounded-3xl border border-slate-200/90 shadow-xs animate-in fade-in duration-150">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center flex-shrink-0">
                    <Sparkles size={18} className="text-blue-600" />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-slate-900">One-Click Firebase Google Auth</h3>
                    <p className="text-[11px] text-slate-500 leading-relaxed mt-0.5">
                      Instantly sign in or create your Saarthi account as a <strong>{roleLabel}</strong> using your verified Google Account.
                    </p>
                  </div>
                </div>

                {/* Primary One-Click Firebase Google Auth Button for Selected Role */}
                <button
                  type="button"
                  onClick={() => handleDirectGoogleLogin(preferredPath)}
                  disabled={isLoading}
                  className="w-full py-3.5 px-4 bg-slate-950 hover:bg-black text-white rounded-2xl font-black text-xs uppercase tracking-wider shadow-lg flex items-center justify-center gap-2.5 transition-all cursor-pointer disabled:opacity-60 active:scale-[0.99]"
                >
                  {isLoading ? (
                    <Loader2 className="animate-spin" size={17} />
                  ) : (
                    <svg className="w-4 h-4 flex-shrink-0" viewBox="0 0 24 24">
                      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                    </svg>
                  )}
                  <span>Continue with Google ({preferredPath === 'worker' ? 'Worker' : preferredPath === 'artisan' ? 'Artisan' : 'Customer'})</span>
                </button>

                {/* Instant Cross-Path Shortcut Buttons */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleDirectGoogleLogin('customer')}
                    disabled={isLoading}
                    className="py-2.5 px-3 bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-900 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
                  >
                    <User size={13} className="text-blue-600" />
                    <span>Customer Google</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDirectGoogleLogin('worker')}
                    disabled={isLoading}
                    className="py-2.5 px-3 bg-orange-50 hover:bg-orange-100 border border-orange-200 text-orange-900 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
                  >
                    <Briefcase size={13} className="text-orange-600" />
                    <span>Worker Google</span>
                  </button>
                </div>

                <div className="pt-1 flex items-center justify-between text-[11px] font-bold text-slate-500">
                  <button
                    type="button"
                    onClick={() => handleModeSwitch('email')}
                    className="text-[#EF4423] hover:underline cursor-pointer"
                  >
                    Use Email & Password instead
                  </button>
                  <button
                    type="button"
                    onClick={handleDirectGoogleOAuthFallback}
                    disabled={isLoading}
                    className="text-slate-500 hover:text-slate-900 underline cursor-pointer"
                  >
                    Direct OAuth
                  </button>
                </div>
              </div>
            )}

            {authMode === 'phone' && (
              <div className="space-y-3 bg-white p-4 rounded-3xl border border-slate-200/80 shadow-xs">
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <span className="text-slate-700 font-bold text-sm border-r pr-2.5 border-slate-300">+91</span>
                  </div>
                  <input
                    type="tel"
                    placeholder="10-digit mobile number"
                    className={`w-full pl-16 pr-4 py-3.5 bg-slate-50 border rounded-2xl outline-none font-mono font-bold text-sm text-slate-900 ${
                      phone.length > 0 && !phoneValidation.isValid
                        ? 'border-red-400'
                        : phoneValidation.isValid
                        ? 'border-emerald-500'
                        : 'border-slate-200'
                    }`}
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value.replace(/\D/g, '').slice(0, 10));
                      setErrorMessage(null);
                    }}
                  />
                </div>

                {phone.length > 0 && (
                  <p className={`text-[11px] font-semibold px-1 ${phoneValidation.isValid ? 'text-emerald-700' : 'text-red-600'}`}>
                    {phoneValidation.isValid ? `✓ Valid ${phoneValidation.telecomSeries}` : phoneValidation.error}
                  </p>
                )}

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleSendPhoneOtp('sms')}
                    disabled={!phoneValidation.isValid || isLoading}
                    className="py-3.5 bg-[#EF4423] hover:bg-[#DC3A1B] text-white rounded-2xl font-black text-xs uppercase tracking-wider shadow-md flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                  >
                    {isLoading && resendChannel === 'sms' ? <Loader2 className="animate-spin" size={15} /> : <MessageSquare size={14} />}
                    <span>Send SMS OTP</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSendPhoneOtp('whatsapp')}
                    disabled={!phoneValidation.isValid || isLoading}
                    className="py-3.5 bg-slate-900 hover:bg-black text-white rounded-2xl font-black text-xs uppercase tracking-wider shadow-md flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                  >
                    {isLoading && resendChannel === 'whatsapp' ? <Loader2 className="animate-spin" size={15} /> : <Send size={14} />}
                    <span>WhatsApp OTP</span>
                  </button>
                </div>
              </div>
            )}

            {/* Quick Persistent Footer Google Pill when on Email/Phone tab */}
            {authMode !== 'google' && (
              <>
                <div className="relative flex py-0.5 items-center">
                  <div className="flex-grow border-t border-slate-200" />
                  <span className="flex-shrink mx-3 text-[10px] font-black uppercase tracking-widest text-slate-400">
                    OR 1-CLICK GOOGLE LOGIN
                  </span>
                  <div className="flex-grow border-t border-slate-200" />
                </div>

                <button
                  type="button"
                  onClick={() => handleDirectGoogleLogin(preferredPath)}
                  disabled={isLoading}
                  className="w-full py-3.5 bg-white border border-slate-200 hover:border-slate-300 hover:bg-slate-50/80 rounded-2xl font-bold text-xs text-slate-800 shadow-xs flex items-center justify-center gap-2.5 transition-all cursor-pointer disabled:opacity-60"
                >
                  <svg className="w-4 h-4 flex-shrink-0" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                  </svg>
                  <span>Continue with Google as {preferredPath === 'worker' ? 'Worker' : preferredPath === 'artisan' ? 'Artisan' : 'Customer'}</span>
                </button>
              </>
            )}
          </div>
        )}

        {step === 'otp' && (
          <div className="space-y-4 max-w-[380px] mx-auto w-full bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
            <div className="text-center">
              <h2 className="text-lg font-black text-slate-900">Enter 6-Digit SMS OTP</h2>
              <p className="text-slate-600 text-xs font-medium mt-1">Target: +91 {phone}</p>
              <button
                type="button"
                onClick={() => {
                  setStep('input');
                  setErrorMessage(null);
                }}
                className="text-xs text-[#EF4423] font-bold hover:underline mt-1 cursor-pointer"
              >
                Use another sign-in method
              </button>
            </div>

            {smsNotice && (
              <div
                className={`p-3 rounded-xl text-xs border ${
                  smsMode === 'sandbox'
                    ? 'bg-amber-50 border-amber-200 text-amber-900'
                    : 'bg-blue-50 border-blue-200 text-blue-900'
                }`}
              >
                {smsNotice}
              </div>
            )}

            {sandboxOtp && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700 block">
                    Sandbox SMS Inbox
                  </span>
                  <span className="text-lg font-mono font-black tracking-[0.25em] text-emerald-950">
                    {sandboxOtp}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setOtp(sandboxOtp.split('').slice(0, 6));
                    setErrorMessage(null);
                  }}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[10px] font-black uppercase cursor-pointer shadow-xs"
                >
                  Auto-Fill OTP
                </button>
              </div>
            )}

            {errorMessage && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-800 font-semibold flex items-center gap-2">
                <AlertCircle size={15} className="text-red-600 flex-shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            <div className="flex justify-between gap-1.5">
              {otp.map((digit, idx) => (
                <input
                  key={idx}
                  id={`login-otp-${idx}`}
                  type="tel"
                  maxLength={1}
                  className="w-[14%] aspect-square bg-slate-100 border border-slate-300 focus:border-[#EF4423] focus:bg-white rounded-xl text-center text-xl font-black outline-none text-slate-900"
                  value={digit}
                  onChange={(e) => handleOtpChange(idx, e.target.value)}
                  onKeyDown={(e) => handleKeyDown(idx, e)}
                />
              ))}
            </div>

            <button
              type="button"
              onClick={handleVerifyPhoneOtp}
              disabled={otp.some((v) => v === '') || isLoading}
              className="w-full py-3.5 bg-[#EF4423] hover:bg-[#DC3A1B] text-white rounded-2xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              {isLoading ? <Loader2 className="animate-spin" size={18} /> : 'Verify OTP'}
            </button>

            <div className="flex justify-between items-center text-xs font-medium text-slate-500">
              <span>{timer > 0 ? `Resend in ${timer}s` : 'Did not receive SMS?'}</span>
              {timer === 0 && (
                <button
                  type="button"
                  onClick={() => handleSendPhoneOtp(resendChannel)}
                  className="text-[#EF4423] font-bold hover:underline cursor-pointer"
                >
                  Resend Code
                </button>
              )}
            </div>
          </div>
        )}

        {step === 'role' && (
          <div className="space-y-4 max-w-[400px] mx-auto w-full bg-white p-6 rounded-3xl border border-slate-200 shadow-sm animate-in fade-in duration-200">
            {/* Clear Success Feedback Card */}
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-emerald-800">
                  <CheckCircle2 size={15} className="text-emerald-600" />
                  <span>{sessionMeta.isNewAccount ? 'Account Created & Verified' : 'Signed In Successfully'}</span>
                </span>
                {sessionMeta.methodLabel && (
                  <span className="px-2 py-0.5 bg-white text-emerald-800 border border-emerald-200 rounded-full text-[9px] font-black uppercase">
                    {sessionMeta.methodLabel}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2.5 pt-0.5">
                {sessionMeta.photoURL ? (
                  <img
                    src={sessionMeta.photoURL}
                    alt={sessionMeta.name}
                    className="w-9 h-9 rounded-full object-cover border border-emerald-300 flex-shrink-0"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-full bg-emerald-600 text-white font-black text-xs flex items-center justify-center flex-shrink-0">
                    {(sessionMeta.name || 'S').slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-sm font-black text-slate-900 truncate">{sessionMeta.name || 'Saarthi User'}</p>
                  {sessionMeta.email && (
                    <p className="text-[11px] font-medium text-slate-600 truncate">{sessionMeta.email}</p>
                  )}
                </div>
              </div>

              {!autoEnterPaused && (
                <div className="flex items-center justify-between gap-2 pt-1 text-[11px] font-bold text-emerald-800">
                  <span className="flex items-center gap-1.5">
                    <Loader2 size={12} className="animate-spin text-emerald-600" />
                    <span>Entering {roleLabel}...</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (autoEnterTimeoutRef.current) {
                        clearTimeout(autoEnterTimeoutRef.current);
                        autoEnterTimeoutRef.current = null;
                      }
                      setAutoEnterPaused(true);
                    }}
                    className="text-slate-700 underline hover:text-slate-950 cursor-pointer"
                  >
                    Switch Role
                  </button>
                </div>
              )}
            </div>

            <div className="text-center">
              <h2 className="text-lg font-black text-slate-900">Choose Workspace</h2>
              <p className="text-slate-500 text-xs mt-0.5">Select how you want to use Saarthi today</p>
            </div>

            <div className="grid gap-2.5">
              <button
                type="button"
                onClick={() => enterWorkspaceForPath('customer')}
                className={`p-3.5 rounded-2xl flex items-center gap-3.5 text-left transition-all cursor-pointer border ${
                  preferredPath === 'customer'
                    ? 'bg-blue-50/70 border-blue-500 ring-2 ring-blue-500/20'
                    : 'bg-slate-50 border-slate-200 hover:border-blue-600'
                }`}
              >
                <div className="w-10 h-10 bg-[#2563EB] text-white rounded-xl flex items-center justify-center flex-shrink-0">
                  <User size={19} />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="text-sm font-bold text-slate-900 block">Customer & Citizen Portal</span>
                  <span className="text-xs text-slate-500">Hire verified workers, shop crafts & report civic issues</span>
                </div>
                {preferredPath === 'customer' && <Check size={16} className="text-blue-600 flex-shrink-0" />}
              </button>

              <button
                type="button"
                onClick={() => enterWorkspaceForPath('worker')}
                className={`p-3.5 rounded-2xl flex items-center gap-3.5 text-left transition-all cursor-pointer border ${
                  preferredPath === 'worker'
                    ? 'bg-orange-50/70 border-orange-500 ring-2 ring-orange-500/20'
                    : 'bg-slate-50 border-slate-200 hover:border-orange-500'
                }`}
              >
                <div className="w-10 h-10 bg-orange-600 text-white rounded-xl flex items-center justify-center flex-shrink-0">
                  <Briefcase size={19} />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="text-sm font-bold text-slate-900 block">Skilled Worker (Karigar View)</span>
                  <span className="text-xs text-slate-500">Accept local jobs at 0% commission & manage skills</span>
                </div>
                {preferredPath === 'worker' && <Check size={16} className="text-orange-600 flex-shrink-0" />}
              </button>

              <button
                type="button"
                onClick={() => enterWorkspaceForPath('artisan')}
                className={`p-3.5 rounded-2xl flex items-center gap-3.5 text-left transition-all cursor-pointer border ${
                  preferredPath === 'artisan'
                    ? 'bg-amber-50/70 border-amber-500 ring-2 ring-amber-500/20'
                    : 'bg-slate-50 border-slate-200 hover:border-amber-600'
                }`}
              >
                <div className="w-10 h-10 bg-amber-600 text-white rounded-xl flex items-center justify-center flex-shrink-0">
                  <Store size={19} />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="text-sm font-bold text-slate-900 block">Artisan Seller — Kalaa Bazaar</span>
                  <span className="text-xs text-slate-500">Sell handmade crafts & fulfill custom orders directly</span>
                </div>
                {preferredPath === 'artisan' && <Check size={16} className="text-amber-600 flex-shrink-0" />}
              </button>

              {serverIsAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    if (autoEnterTimeoutRef.current) clearTimeout(autoEnterTimeoutRef.current);
                    onAuthFlowActiveChange?.(false);
                    onLoginSuccess('customer', { isAdmin: true, redirectTo: 'admin-skills', ...sessionMeta });
                  }}
                  className="p-3.5 bg-slate-900 text-white rounded-2xl flex items-center gap-3.5 text-left transition-all cursor-pointer"
                >
                  <div className="w-10 h-10 bg-emerald-600 text-white rounded-xl flex items-center justify-center flex-shrink-0">
                    <ShieldCheck size={19} />
                  </div>
                  <div>
                    <span className="text-sm font-bold block">Verified Admin Console</span>
                    <span className="text-xs text-slate-300">Review skill proofs, artisans & platform pricing</span>
                  </div>
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="px-5 pb-5 pt-2 text-center relative z-10 space-y-3">
        <PWAInstallButton variant="banner" />
        <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 inline-flex items-center gap-1.5">
          <ShieldCheck size={13} className="text-blue-600" />
          <span>AADHAAR, NSDL & GOOGLE VERIFIED PORTAL V2.4</span>
        </p>
      </div>
    </div>
  );
};

export default LoginPortal;
