import React, { useState } from 'react';
import { X, Calculator, Sparkles, IndianRupee, CheckCircle2 } from 'lucide-react';
import { assistCraftPricingAI } from '../../services/geminiService';

interface AiPricingAssistantModalProps {
  isOpen: boolean;
  onClose: () => void;
  craftCategory?: string;
  onApplyPrice: (priceInr: number) => void;
}

const AiPricingAssistantModal: React.FC<AiPricingAssistantModalProps> = ({
  isOpen,
  onClose,
  craftCategory = 'Handicraft',
  onApplyPrice
}) => {
  const [rawMaterialCost, setRawMaterialCost] = useState('250');
  const [hoursSpent, setHoursSpent] = useState('4');
  const [hourlyWage, setHourlyWage] = useState('120');
  const [packagingCost, setPackagingCost] = useState('45');
  const [shippingCost, setShippingCost] = useState('65');
  const [desiredMarginPercent, setDesiredMarginPercent] = useState('20');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{
    breakdown?: {
      rawMaterialCost: number;
      laborCost: number;
      packagingCost: number;
      shippingCost: number;
      saarthiFee: number;
      breakEvenFloorPrice: number;
      recommendedFairPrice: number;
      customCommissionSuggestedPrice: number;
      formulaExplanation: string;
    };
    advice?: string;
  } | null>(null);

  if (!isOpen) return null;

  const handleCalculate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const data = await assistCraftPricingAI({
        craftCategory,
        rawMaterialCost: Number(rawMaterialCost) || 0,
        hoursSpent: Number(hoursSpent) || 1,
        hourlyWage: Number(hourlyWage) || 100,
        packagingCost: Number(packagingCost) || 0,
        shippingCost: Number(shippingCost) || 0,
        desiredMarginPercent: Number(desiredMarginPercent) || 20
      });
      setResult(data);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pricing-assistant-title"
    >
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center">
              <Calculator className="w-5 h-5" />
            </div>
            <div>
              <h2 id="pricing-assistant-title" className="text-base font-bold text-slate-900">
                Fair Craft Pricing Assistant
              </h2>
              <p className="text-xs text-slate-500">Value your hours honestly · 0% Kalaa Bazaar cut by default</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close pricing calculator"
            className="p-2 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleCalculate} className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Raw Materials (₹)</label>
              <input
                type="number"
                min={0}
                value={rawMaterialCost}
                onChange={(e) => setRawMaterialCost(e.target.value)}
                className="w-full px-3 py-2 font-mono border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Crafting Hours</label>
              <input
                type="number"
                min={0.5}
                step={0.5}
                value={hoursSpent}
                onChange={(e) => setHoursSpent(e.target.value)}
                className="w-full px-3 py-2 font-mono border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Artisan Wage / Hour (₹)</label>
              <input
                type="number"
                min={50}
                value={hourlyWage}
                onChange={(e) => setHourlyWage(e.target.value)}
                className="w-full px-3 py-2 font-mono border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Packaging Cost (₹)</label>
              <input
                type="number"
                min={0}
                value={packagingCost}
                onChange={(e) => setPackagingCost(e.target.value)}
                className="w-full px-3 py-2 font-mono border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Local Shipping Est. (₹)</label>
              <input
                type="number"
                min={0}
                value={shippingCost}
                onChange={(e) => setShippingCost(e.target.value)}
                className="w-full px-3 py-2 font-mono border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Workshop Margin (%)</label>
              <input
                type="number"
                min={0}
                max={150}
                value={desiredMarginPercent}
                onChange={(e) => setDesiredMarginPercent(e.target.value)}
                className="w-full px-3 py-2 font-mono border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 disabled:opacity-50"
          >
            <Sparkles className="w-4 h-4" />
            {busy ? 'Calculating Fair Price...' : 'Calculate Fair Price Breakdown'}
          </button>

          {result?.breakdown && (
            <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-200 space-y-3">
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="bg-white rounded-lg p-2.5 border border-slate-200">
                  <p className="text-[11px] text-slate-500">Cost Floor</p>
                  <p className="font-mono font-bold text-slate-800 tabular-nums text-sm">
                    ₹{result.breakdown.breakEvenFloorPrice}
                  </p>
                </div>
                <div className="bg-white rounded-lg p-2.5 border-2 border-emerald-600">
                  <p className="text-[11px] text-emerald-700 font-semibold">Recommended</p>
                  <p className="font-mono font-bold text-emerald-800 tabular-nums text-base">
                    ₹{result.breakdown.recommendedFairPrice}
                  </p>
                </div>
                <div className="bg-white rounded-lg p-2.5 border border-slate-200">
                  <p className="text-[11px] text-slate-500">Custom Rate</p>
                  <p className="font-mono font-bold text-slate-800 tabular-nums text-sm">
                    ₹{result.breakdown.customCommissionSuggestedPrice}
                  </p>
                </div>
              </div>

              <p className="text-xs text-slate-700 leading-relaxed">{result.breakdown.formulaExplanation}</p>
              {result.advice && <p className="text-xs font-medium text-emerald-900">{result.advice}</p>}

              <button
                type="button"
                onClick={() => {
                  onApplyPrice(result.breakdown!.recommendedFairPrice);
                  onClose();
                }}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800"
              >
                <CheckCircle2 className="w-4 h-4" />
                Apply Recommended Price (<IndianRupee className="w-3 h-3 inline" />
                {result.breakdown.recommendedFairPrice})
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
};

export default AiPricingAssistantModal;
