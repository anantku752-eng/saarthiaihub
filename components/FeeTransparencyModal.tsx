import React, { useState, useEffect } from 'react';
import {
  X,
  ShieldCheck,
  Crown,
  Award,
  CheckCircle2,
  ArrowRight,
  Check,
  Zap
} from 'lucide-react';
import { DEFAULT_PRICING_CONFIG, fetchPricingConfig, PricingConfigClient } from '../services/pricingService';

interface FeeTransparencyModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenWorkerSubscription?: () => void;
}

const FeeTransparencyModal: React.FC<FeeTransparencyModalProps> = ({
  isOpen,
  onClose,
  onOpenWorkerSubscription
}) => {
  const [activeTab, setActiveTab] = useState<'all' | 'worker' | 'customer'>('all');
  const [pricing, setPricing] = useState<PricingConfigClient>(DEFAULT_PRICING_CONFIG);

  useEffect(() => {
    if (isOpen) {
      fetchPricingConfig().then(setPricing).catch(() => {});
    }
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[220] bg-black/60 backdrop-blur-sm flex items-center justify-center p-3">
      <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="bg-slate-900 p-5 text-white relative">
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
          >
            <X size={18} />
          </button>

          <h2 className="text-xl font-black tracking-tight">Saarthi Transparent Pricing</h2>
          <p className="text-xs text-slate-300 mt-1">
            {pricing.workerCommissionPercent}% worker commission · Admin-configurable rates · Direct worker payouts
          </p>

          <div className="flex bg-white/10 p-1 rounded-xl mt-4 text-xs font-bold">
            <button
              type="button"
              onClick={() => setActiveTab('all')}
              className={`flex-1 py-1.5 rounded-lg cursor-pointer ${
                activeTab === 'all' ? 'bg-white text-slate-950' : 'text-white/80'
              }`}
            >
              All Fees
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('worker')}
              className={`flex-1 py-1.5 rounded-lg cursor-pointer ${
                activeTab === 'worker' ? 'bg-white text-slate-950' : 'text-white/80'
              }`}
            >
              Worker & Artisan
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('customer')}
              className={`flex-1 py-1.5 rounded-lg cursor-pointer ${
                activeTab === 'customer' ? 'bg-white text-slate-950' : 'text-white/80'
              }`}
            >
              Customer
            </button>
          </div>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3.5 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-emerald-950">
                Workers keep 100% of job wages ({pricing.workerCommissionPercent}% platform cut). Artisans in Kalaa Bazaar pay {pricing.artisanBazaarFeePercent}% listing commission.
              </p>
            </div>
            <div className="px-3 py-2 rounded-xl bg-emerald-700 text-white font-black text-xs tabular-nums flex-shrink-0">
              {pricing.workerCommissionPercent}% Cut
            </div>
          </div>

          {(activeTab === 'all' || activeTab === 'worker') && (
            <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                  <Crown size={20} />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-900">Worker Passes (Mutually Exclusive)</h3>
                  <p className="text-xs text-slate-500">Pick Monthly OR Daily Flex access — never both charged simultaneously.</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                  <span className="text-xs font-bold text-emerald-800 block">Pro Monthly Pass</span>
                  <div className="text-lg font-black text-slate-900 font-mono tabular-nums mt-0.5">
                    ₹{pricing.workerMonthlyPassInr} <span className="text-xs font-normal text-slate-500">/ month</span>
                  </div>
                  <p className="text-[11px] text-slate-600 mt-1">30-day unlimited leads at {pricing.workerCommissionPercent}% commission.</p>
                </div>
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                  <span className="text-xs font-bold text-blue-800 block">Daily Flex Pass</span>
                  <div className="text-lg font-black text-slate-900 font-mono tabular-nums mt-0.5">
                    ₹{pricing.workerDailyPassInr} <span className="text-xs font-normal text-slate-500">/ day</span>
                  </div>
                  <p className="text-[11px] text-slate-600 mt-1">24-hour active window for flexible schedules.</p>
                </div>
              </div>
            </div>
          )}

          {(activeTab === 'all' || activeTab === 'customer') && (
            <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center">
                  <ShieldCheck size={20} />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-900">
                    Customer Convenience Fee: Flat ₹{pricing.customerConvenienceFeeInr}
                  </h3>
                  <p className="text-xs text-slate-500">Fixed per confirmed service booking.</p>
                </div>
              </div>
              <div className="space-y-1.5 text-xs text-slate-700 pl-1">
                <div className="flex items-center gap-2">
                  <CheckCircle2 size={14} className="text-blue-600 flex-shrink-0" />
                  <span>Covers start-job OTP protection, live arrival status, and platform support.</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 size={14} className="text-blue-600 flex-shrink-0" />
                  <span>Supports AI pre-screening and human verification operations.</span>
                </div>
              </div>
            </div>
          )}

          {(activeTab === 'all' || activeTab === 'worker') && (
            <>
              <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center">
                    <Award size={20} />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-slate-900">
                      One-Time Onboarding Fee: ₹{pricing.workerOnboardingFeeInr}
                    </h3>
                    <p className="text-xs text-slate-500">Charged once per new worker profile verification review.</p>
                  </div>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center">
                    <Zap size={20} />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-slate-900">
                      Priority Boost: ₹{pricing.workerPriorityBoostInr} / {pricing.workerPriorityBoostDays} Days
                    </h3>
                    <p className="text-xs text-slate-500">Optional top placement in local worker discovery.</p>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-xl text-xs font-bold cursor-pointer"
          >
            Close
          </button>

          {onOpenWorkerSubscription && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenWorkerSubscription();
              }}
              className="flex-1 py-2.5 bg-teal-700 hover:bg-teal-800 text-white rounded-xl text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>Manage Pass (₹{pricing.workerMonthlyPassInr}/mo)</span>
              <ArrowRight size={14} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default FeeTransparencyModal;
