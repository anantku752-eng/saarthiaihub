import React, { useEffect, useState } from 'react';
import {
  X,
  ShieldCheck,
  IndianRupee,
  Cpu,
  Lock,
  MapPin,
  CreditCard,
  Trash2,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import {
  fetchPaymentGatewayStatus,
  PaymentModeStatus,
  DEFAULT_PRICING_CONFIG
} from '../services/pricingService';
import { apiFetch } from '../lib/firebase';

interface TrustTransparencyModalProps {
  isOpen: boolean;
  onClose: () => void;
  isAuthenticated?: boolean;
}

const TrustTransparencyModal: React.FC<TrustTransparencyModalProps> = ({
  isOpen,
  onClose,
  isAuthenticated = false
}) => {
  const [status, setStatus] = useState<PaymentModeStatus | null>(null);
  const [deletionMsg, setDeletionMsg] = useState<string | null>(null);
  const [consentMsg, setConsentMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (isOpen) {
      fetchPaymentGatewayStatus()
        .then(setStatus)
        .catch(() => {});
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const pricing = status?.pricing || DEFAULT_PRICING_CONFIG;
  const isLive = status?.mode === 'live_razorpay';

  const handleRecordConsent = async () => {
    setBusy(true);
    setConsentMsg(null);
    try {
      const res = await apiFetch('/api/auth/consent', { method: 'POST' });
      const data = await res.json();
      if (res.ok && data.success) {
        setConsentMsg(`Privacy notice consent recorded (${new Date(data.consentedAt).toLocaleString()}).`);
      } else {
        setConsentMsg(data.error || 'Please sign in to save consent to your account.');
      }
    } catch {
      setConsentMsg('Could not record consent right now.');
    } finally {
      setBusy(false);
    }
  };

  const handleRequestDeletion = async () => {
    setBusy(true);
    setDeletionMsg(null);
    try {
      const res = await apiFetch('/api/auth/delete-account-request', {
        method: 'POST',
        body: JSON.stringify({ reason: 'User requested account & data deletion from Trust Center' })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setDeletionMsg(`${data.requestId}: ${data.message}`);
      } else {
        setDeletionMsg(data.error || 'Sign in first to submit an account data deletion request.');
      }
    } catch {
      setDeletionMsg('Unable to submit request at the moment.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="trust-modal-title"
    >
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b border-slate-100 px-6 py-4 flex items-center justify-between z-10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 id="trust-modal-title" className="text-lg font-bold text-slate-900">
                Trust, Safety & Pricing Transparency
              </h2>
              <p className="text-xs text-slate-500">
                Honest system disclosures · Clear fees · No misleading certifications
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Trust and Transparency modal"
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 text-sm text-slate-700">
          {/* Payment Mode Disclosure */}
          <div
            className={`p-4 rounded-xl border ${
              isLive ? 'bg-emerald-50 border-emerald-200' : 'bg-amber-50 border-amber-200'
            }`}
          >
            <div className="flex items-start gap-3">
              <CreditCard className={`w-5 h-5 mt-0.5 shrink-0 ${isLive ? 'text-emerald-700' : 'text-amber-700'}`} />
              <div>
                <p className="font-semibold text-slate-900">
                  Payment Mode: {isLive ? 'Live Razorpay Signature Verification' : 'Sandbox / Demo Mode'}
                </p>
                <p className="text-xs text-slate-700 mt-1">
                  {status?.notice ||
                    'Merchant gateway credentials are optional. In Sandbox Mode, checkout states are clearly marked simulated and no real INR is debited.'}
                </p>
              </div>
            </div>
          </div>

          {/* Transparent Pricing Table */}
          <div className="border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="flex items-center gap-2 font-semibold text-slate-900">
              <IndianRupee className="w-4 h-4 text-indigo-600" />
              <span>Platform Pricing Schedule (Server-Verified)</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-between">
                <span>Customer Convenience Fee</span>
                <span className="font-mono font-bold text-slate-900 tabular-nums">
                  ₹{pricing.customerConvenienceFeeInr} fixed
                </span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-between">
                <span>Worker Commission Rate</span>
                <span className="font-mono font-bold text-emerald-700 tabular-nums">
                  {pricing.workerCommissionPercent}% (0% cut)
                </span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-between">
                <span>Worker Access Passes</span>
                <span className="font-mono font-bold text-slate-900 tabular-nums">
                  ₹{pricing.workerMonthlyPassInr}/mo OR ₹{pricing.workerDailyPassInr}/day
                </span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-between">
                <span>Priority Spotlight Boost</span>
                <span className="font-mono font-bold text-slate-900 tabular-nums">
                  ₹{pricing.workerPriorityBoostInr} / {pricing.workerPriorityBoostDays} days
                </span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-between">
                <span>One-time Onboarding & Verification</span>
                <span className="font-mono font-bold text-slate-900 tabular-nums">
                  ₹{pricing.workerOnboardingFeeInr}
                </span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-between">
                <span>Kalaa Bazaar Artisan Fee</span>
                <span className="font-mono font-bold text-emerald-700 tabular-nums">
                  {pricing.artisanBazaarFeePercent}% default
                </span>
              </div>
            </div>
          </div>

          {/* AI & Verification Boundaries */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="border border-slate-200 rounded-xl p-4 space-y-2">
              <div className="flex items-center gap-2 font-semibold text-slate-900">
                <Cpu className="w-4 h-4 text-indigo-600" />
                <span>AI Pre-Screening vs Verification</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                AI tools help organize craft listings, detect visible tools, and calculate pricing breakdowns. AI output is
                never an official government or trade certification. Verified badges require human admin review.
              </p>
            </div>
            <div className="border border-slate-200 rounded-xl p-4 space-y-2">
              <div className="flex items-center gap-2 font-semibold text-slate-900">
                <MapPin className="w-4 h-4 text-indigo-600" />
                <span>Location Privacy & Demo Data</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Public worker and artisan pins on the map use ~300m area fuzzing so home addresses are never exposed.
                Demo sample profiles and municipal truck routes are clearly marked as demonstration telemetry.
              </p>
            </div>
          </div>

          {/* Privacy Consent & Account Deletion */}
          <div className="border border-slate-200 rounded-xl p-4 space-y-3 bg-slate-50">
            <div className="flex items-center gap-2 font-semibold text-slate-900">
              <Lock className="w-4 h-4 text-slate-700" />
              <span>Your Data, Consent & Account Controls</span>
            </div>
            <p className="text-xs text-slate-600">
              Identity fields (Aadhaar/PAN last-4 checks, phone, bank details) are validated via format/ownership checks
              unless an authorized KYC provider is connected. You can confirm consent or request personal data removal below.
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={busy}
                onClick={handleRecordConsent}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-50"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                {isAuthenticated ? 'Confirm Privacy Consent' : 'Record Consent (Sign in)'}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleRequestDeletion}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-rose-200 bg-white text-rose-700 text-xs font-semibold hover:bg-rose-50 disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Request Account Data Deletion
              </button>
            </div>
            {consentMsg && (
              <p className="text-xs text-emerald-700 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>{consentMsg}</span>
              </p>
            )}
            {deletionMsg && (
              <p className="text-xs text-amber-800 flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{deletionMsg}</span>
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default TrustTransparencyModal;
