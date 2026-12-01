import React, { useState } from 'react';
import { CATEGORIES } from '../constants';
import { geminiService } from '../services/geminiService';
import { Worker } from '../types';
import { 
  X, 
  Sparkles, 
  IndianRupee, 
  ArrowRight, 
  ArrowLeft, 
  Loader2, 
  Star, 
  ShieldCheck, 
  MapPin, 
  CheckCircle2, 
  Info, 
  Clock, 
  Edit3, 
  Users,
  Check,
  Camera,
  TrendingUp,
  TrendingDown,
  Minus,
  AlertCircle
} from 'lucide-react';
import { PriceEstimateFactor } from '../types';

interface PostJobModalProps {
  onClose: () => void;
  onPost: (job: any) => void;
  workers?: Worker[];
  onSelectWorkerToBook?: (worker: Worker) => void;
}

const PostJobModal: React.FC<PostJobModalProps> = ({ 
  onClose, 
  onPost,
  workers = [],
  onSelectWorkerToBook
}) => {
  const [step, setStep] = useState<number>(1);
  const [formData, setFormData] = useState({
    category: '',
    title: '',
    description: '',
    isEmergency: false,
    price: 650,
    location: 'Dadar West, Mumbai - 400028'
  });

  const [optionalPhoto, setOptionalPhoto] = useState<string | null>(null);
  const [priceAnalysis, setPriceAnalysis] = useState<{
    fairPrice: number;
    min: number;
    max: number;
    priceRange: string;
    advice: string;
    explanation: string;
    factors: PriceEstimateFactor[];
    isAiGenerated: boolean;
    isFallback?: boolean;
    convenienceFee: number;
    workerPayout: number;
  }>({
    fairPrice: 650,
    min: 500,
    max: 850,
    priceRange: '₹500 - ₹850',
    advice: 'Standard metro city trade labor estimate.',
    explanation: 'Estimated from category complexity, location rates, and 0% platform commission.',
    factors: [],
    isAiGenerated: false,
    convenienceFee: 50,
    workerPayout: 650
  });

  const [isEstimating, setIsEstimating] = useState(false);
  const [estimateError, setEstimateError] = useState<string | null>(null);
  const [isCustomPrice, setIsCustomPrice] = useState(false);
  const [customPriceInput, setCustomPriceInput] = useState<string>('650');
  const [negotiateSentToWorkerId, setNegotiateSentToWorkerId] = useState<string | null>(null);
  const [negotiateStatusMsg, setNegotiateStatusMsg] = useState<string | null>(null);

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      if (typeof ev.target?.result === 'string') {
        setOptionalPhoto(ev.target.result);
      }
    };
    reader.readAsDataURL(file);
  };

  // Step 2 -> Step 3: Run AI Smart Price Estimator
  const handleEstimate = async () => {
    setIsEstimating(true);
    setEstimateError(null);
    try {
      const result = await geminiService.estimateJobFairPrice(
        formData.category,
        formData.description,
        formData.location,
        optionalPhoto || undefined
      );
      const estPrice = typeof result?.fairPrice === 'number' && !isNaN(result.fairPrice) ? result.fairPrice : 650;
      const min = result?.min || Math.round(estPrice * 0.85);
      const max = result?.max || Math.round(estPrice * 1.25);
      const range = result?.priceRange || `₹${min} - ₹${max}`;
      const tip = result?.advice || 'Based on local marketplace rates with 0% platform commission cut.';

      setFormData(prev => ({ ...prev, price: estPrice }));
      setCustomPriceInput(String(estPrice));
      setPriceAnalysis({
        fairPrice: estPrice,
        min,
        max,
        priceRange: range,
        advice: tip,
        explanation: result?.explanation || tip,
        factors: Array.isArray(result?.factors) ? result.factors : [],
        isAiGenerated: Boolean(result?.isAiGenerated),
        isFallback: Boolean(result?.isFallback),
        convenienceFee: 50,
        workerPayout: estPrice
      });
      setStep(3);
    } catch (err: any) {
      setEstimateError(err?.message || 'Unable to compute price estimate. Showing local baseline.');
      setFormData(prev => ({ ...prev, price: 650 }));
      setPriceAnalysis({
        fairPrice: 650,
        min: 500,
        max: 850,
        priceRange: '₹500 - ₹850',
        advice: 'Standard baseline artisan visit quote.',
        explanation: 'Offline baseline estimate shown while estimator service is unavailable.',
        factors: [],
        isAiGenerated: false,
        isFallback: true,
        convenienceFee: 50,
        workerPayout: 650
      });
      setStep(3);
    } finally {
      setIsEstimating(false);
    }
  };

  const handleSendNegotiationOffer = async (worker: Worker) => {
    setNegotiateSentToWorkerId(worker.id);
    setNegotiateStatusMsg(null);
    try {
      const res = await fetch('/api/price-negotiations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workerId: worker.id,
          workerName: worker.name,
          category: formData.category || worker.skills[0] || 'General',
          location: formData.location,
          description: formData.description || formData.title,
          estimatedMin: priceAnalysis.min,
          estimatedMax: priceAnalysis.max,
          recommendedPrice: priceAnalysis.fairPrice,
          initialOffer: formData.price
        })
      });
      const data = await res.json();
      if (res.ok && data.negotiation) {
        setNegotiateStatusMsg(
          `Offer ₹${formData.price} sent to ${worker.name} (Ticket ${data.negotiation.id}). Tap "Book Pro" to open full negotiation thread.`
        );
      } else {
        setNegotiateStatusMsg(data.error || 'Could not send negotiable offer.');
      }
    } catch {
      setNegotiateStatusMsg('Network error sending offer.');
    } finally {
      setNegotiateSentToWorkerId(null);
    }
  };

  // Find matching workers for this category
  const matchingWorkers = workers.filter(w => {
    if (!formData.category) return true;
    const catLower = formData.category.toLowerCase();
    return w.skills.some(s => {
      const sLower = s.toLowerCase();
      if (catLower.includes('plumb') && sLower.includes('plumb')) return true;
      if (catLower.includes('electr') && sLower.includes('electr')) return true;
      if (catLower.includes('ac') && (sLower.includes('ac') || sLower.includes('appliance'))) return true;
      if (catLower.includes('carpen') && sLower.includes('carpen')) return true;
      if (catLower.includes('clean') && sLower.includes('clean')) return true;
      if (catLower.includes('paint') && sLower.includes('paint')) return true;
      return false;
    });
  }).slice(0, 4);

  const activeCategory = CATEGORIES.find(c => c.id === formData.category) || CATEGORIES[0];

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-3 animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-lg rounded-t-[2.5rem] sm:rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[92vh] animate-in slide-in-from-bottom duration-300">
        
        {/* Modal Header with Step Tracker & Back Navigation */}
        <div className="p-4 px-6 border-b border-gray-100 flex justify-between items-center bg-slate-900 text-white">
          <div className="flex items-center gap-3">
            {step > 1 && (
              <button 
                type="button"
                onClick={() => setStep(prev => prev - 1)} 
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 transition-all text-white cursor-pointer active:scale-95"
                title="Go Back"
              >
                <ArrowLeft size={18} />
              </button>
            )}
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-black tracking-tight">Post Custom Gig</h3>
                <span className="text-[10px] font-black uppercase bg-emerald-500 text-slate-950 px-2 py-0.5 rounded-full">
                  Step {step}/4
                </span>
              </div>
              <p className="text-[11px] text-slate-300">
                {step === 1 && 'Select trade service category'}
                {step === 2 && 'Describe problem & requirements'}
                {step === 3 && 'AI Fair Price Analysis'}
                {step === 4 && 'Recommended Pros & Direct Booking'}
              </p>
            </div>
          </div>

          <button 
            type="button"
            aria-label="Close modal"
            onClick={onClose} 
            className="p-2 bg-white/10 hover:bg-white/20 rounded-full text-slate-300 hover:text-white transition-all cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          
          {/* STEP 1: CATEGORY SELECTION */}
          {step === 1 && (
            <div className="space-y-4 animate-in fade-in slide-in-from-right duration-300">
              <div className="text-center sm:text-left">
                <span className="text-[10px] font-black uppercase tracking-wider text-blue-600 block">Category</span>
                <h4 className="text-lg font-black text-slate-900">What service do you need?</h4>
                <p className="text-xs text-slate-500 mt-0.5">Select a category to connect with nearby verified trade specialists</p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1">
                {CATEGORIES.map(cat => {
                  const isSelected = formData.category === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        setFormData({ ...formData, category: cat.id });
                        setStep(2);
                      }}
                      className={`p-3.5 rounded-2xl border-2 transition-all flex flex-col items-center text-center gap-2 cursor-pointer active:scale-95 ${
                        isSelected 
                          ? 'border-blue-600 bg-blue-50/80 shadow-md ring-2 ring-blue-200' 
                          : 'border-slate-100 bg-slate-50/60 hover:border-blue-200 hover:bg-white'
                      }`}
                    >
                      <div className={`${cat.color} p-2.5 rounded-2xl text-white shadow-xs`}>
                        {cat.icon}
                      </div>
                      <span className="text-xs font-black text-slate-800 uppercase tracking-tight">{cat.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 2: TASK DETAILS & ISSUE DESCRIPTION */}
          {step === 2 && (
            <div className="space-y-4 animate-in fade-in slide-in-from-right duration-300">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <div className={`${activeCategory.color} p-1.5 rounded-xl text-white`}>
                    {activeCategory.icon}
                  </div>
                  <div>
                    <span className="text-[10px] font-black uppercase text-slate-500">Selected Service</span>
                    <h5 className="text-xs font-black text-slate-900">{activeCategory.label}</h5>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="text-[11px] font-bold text-blue-600 hover:underline"
                >
                  Change
                </button>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-black text-slate-700 uppercase tracking-wider">
                  Task Title
                </label>
                <input 
                  type="text" 
                  placeholder="e.g. Bathroom pipeline leakage & faucet replacement" 
                  className="w-full p-3.5 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none text-slate-900 font-bold text-xs"
                  value={formData.title}
                  onChange={e => setFormData({...formData, title: e.target.value})}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-black text-slate-700 uppercase tracking-wider">
                  Describe what needs to be repaired or installed
                </label>
                <textarea 
                  rows={3}
                  placeholder="Describe the issue in detail (e.g., kitchen sink pipe leaking under the counter, need copper joint tightening, bring standard washer)." 
                  className="w-full p-3.5 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none text-slate-800 font-medium text-xs leading-relaxed"
                  value={formData.description}
                  onChange={e => setFormData({...formData, description: e.target.value})}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-black text-slate-700 uppercase tracking-wider">
                  Service Location / Locality
                </label>
                <div className="relative">
                  <MapPin size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-blue-600" />
                  <input
                    type="text"
                    placeholder="e.g. Dadar West, Mumbai - 400028"
                    className="w-full pl-9 pr-3.5 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none text-slate-900 font-bold text-xs"
                    value={formData.location}
                    onChange={e => setFormData({ ...formData, location: e.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-black text-slate-700 uppercase tracking-wider">
                  Optional Issue Photograph (Helps AI Estimate Accuracy)
                </label>
                <div className="flex items-center gap-3">
                  <label className="inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 cursor-pointer transition-all">
                    <Camera size={14} className="text-blue-600" />
                    <span>{optionalPhoto ? 'Change Photo' : 'Upload Defect Photo'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handlePhotoSelect}
                    />
                  </label>
                  {optionalPhoto && (
                    <div className="flex items-center gap-2">
                      <img src={optionalPhoto} alt="Issue preview" className="w-11 h-11 rounded-xl object-cover border border-slate-200" />
                      <button
                        type="button"
                        onClick={() => setOptionalPhoto(null)}
                        className="text-[11px] font-bold text-rose-600 hover:underline cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <label className="flex items-center gap-3 p-3 bg-red-50 rounded-2xl border border-red-200 cursor-pointer hover:bg-red-100/60 transition-all">
                <input 
                  type="checkbox" 
                  className="w-4 h-4 rounded accent-red-600 cursor-pointer"
                  checked={formData.isEmergency}
                  onChange={e => setFormData({...formData, isEmergency: e.target.checked})}
                />
                <div className="min-w-0">
                  <span className="text-xs font-black text-red-800 block">Urgent Emergency Request</span>
                  <span className="text-[10px] text-red-600 font-medium">Alerts on-duty technicians within 1.5 km immediately</span>
                </div>
              </label>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="px-4 py-3.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-2xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                >
                  <ArrowLeft size={15} />
                  <span>Back</span>
                </button>

                <button 
                  type="button"
                  onClick={handleEstimate}
                  disabled={!formData.title.trim() || !formData.description.trim() || isEstimating}
                  className="flex-1 py-3.5 bg-gradient-to-r from-blue-600 to-indigo-700 hover:from-blue-700 hover:to-indigo-800 text-white rounded-2xl font-black text-xs uppercase tracking-wider shadow-lg shadow-blue-200 flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer transition-all active:scale-95"
                >
                  {isEstimating ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      <span>Analyzing Fair Indian Trade Rates...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles size={16} className="text-amber-300" />
                      <span>AI Fair Price Analysis</span>
                      <ArrowRight size={15} />
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* STEP 3: PRICE ANALYSIS BREAKDOWN */}
          {step === 3 && (
            <div className="space-y-4 animate-in fade-in zoom-in-95 duration-300">
              
              {/* Highlight Price Hero */}
              <div className="bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 p-5 rounded-3xl text-white text-center shadow-lg relative overflow-hidden">
                <span className="text-[10px] font-black uppercase tracking-widest text-amber-300 bg-amber-400/20 px-3 py-1 rounded-full border border-amber-400/30 inline-block mb-2">
                  AI MARKET BENCHMARK
                </span>
                
                <div className="flex items-center justify-center gap-1">
                  <span className="text-2xl font-black text-white">₹</span>
                  <span className="text-4xl font-black font-mono tracking-tight text-white">{formData.price}</span>
                </div>
                
                <p className="text-xs text-slate-300 font-semibold mt-1">
                  Estimated Trade Rate: {priceAnalysis.priceRange}
                </p>

                {/* Edit / Customize Price Toggle */}
                <div className="mt-3 pt-3 border-t border-white/10 flex items-center justify-center gap-2">
                  {!isCustomPrice ? (
                    <button
                      type="button"
                      onClick={() => setIsCustomPrice(true)}
                      className="text-[11px] font-bold text-amber-300 hover:text-white flex items-center gap-1 cursor-pointer"
                    >
                      <Edit3 size={12} />
                      <span>Customise Proposed Payout</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-2 w-full max-w-xs">
                      <span className="text-xs font-bold text-slate-300">₹</span>
                      <input
                        type="number"
                        value={customPriceInput}
                        onChange={(e) => {
                          setCustomPriceInput(e.target.value);
                          const val = Number(e.target.value);
                          if (!isNaN(val) && val > 0) {
                            setFormData(prev => ({ ...prev, price: val }));
                          }
                        }}
                        className="w-24 px-2 py-1 bg-white text-slate-900 font-bold rounded-lg text-xs outline-none font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => setIsCustomPrice(false)}
                        className="px-2 py-1 bg-amber-400 text-slate-950 text-[10px] font-black rounded-lg cursor-pointer"
                      >
                        Done
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Transparent Cost Breakdown */}
              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-2.5 text-xs">
                <div className="flex justify-between items-center text-slate-600 font-medium">
                  <span>Artisan Labor Payout (100% Take-Home)</span>
                  <span className="font-mono font-bold text-slate-900">₹{formData.price}</span>
                </div>
                
                <div className="flex justify-between items-center text-slate-600 font-medium">
                  <span className="flex items-center gap-1">
                    <span>Platform Convenience Fee</span>
                    <span className="text-[9px] bg-blue-100 text-blue-800 font-bold px-1.5 py-0.2 rounded">Flat</span>
                  </span>
                  <span className="font-mono font-bold text-slate-900">₹50</span>
                </div>

                <div className="flex justify-between items-center text-emerald-700 font-bold">
                  <span>Platform Commission Cut from Worker</span>
                  <span className="font-mono">₹0 (0% Commission)</span>
                </div>

                <div className="h-px bg-slate-200" />

                <div className="flex justify-between items-center pt-0.5">
                  <div>
                    <span className="font-black text-slate-900 text-sm block">Total Estimated Cost</span>
                    <span className="text-[10px] text-slate-500 font-medium">Includes labor & ₹50 safety fee</span>
                  </div>
                  <span className="text-xl font-black text-blue-700 font-mono">
                    ₹{formData.price + 50}
                  </span>
                </div>
              </div>

              {/* Explanation & AI Factors Influencing Estimate */}
              {estimateError && (
                <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 flex items-center gap-2">
                  <AlertCircle size={14} className="shrink-0" />
                  <span>{estimateError}</span>
                </div>
              )}

              <div className="p-3.5 bg-amber-50 rounded-2xl border border-amber-200/80 text-xs text-amber-950 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-black uppercase tracking-wider text-[10px] text-amber-800 flex items-center gap-1">
                    <Sparkles size={13} className="text-amber-600" />
                    AI Smart Estimate Explanation
                  </span>
                  <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full ${
                    priceAnalysis.isAiGenerated ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'
                  }`}>
                    {priceAnalysis.isAiGenerated ? 'Gemini AI Estimate' : 'Rule-Based Estimate'}
                  </span>
                </div>
                <p className="leading-relaxed font-medium text-slate-800">
                  {priceAnalysis.explanation}
                </p>

                {priceAnalysis.factors.length > 0 && (
                  <div className="pt-2 border-t border-amber-200/70 space-y-1.5">
                    <span className="text-[10px] font-black uppercase tracking-wider text-slate-600 block">
                      Factors Influencing This Estimate:
                    </span>
                    <div className="space-y-1">
                      {priceAnalysis.factors.map((f, idx) => (
                        <div key={idx} className="bg-white/90 rounded-xl px-2.5 py-1.5 border border-amber-200/80 flex items-start gap-2">
                          {f.impact === 'increases' ? (
                            <TrendingUp size={13} className="text-rose-600 shrink-0 mt-0.5" />
                          ) : f.impact === 'decreases' ? (
                            <TrendingDown size={13} className="text-emerald-600 shrink-0 mt-0.5" />
                          ) : (
                            <Minus size={13} className="text-blue-600 shrink-0 mt-0.5" />
                          )}
                          <div className="min-w-0">
                            <span className="font-bold text-slate-900 text-[11px] block">{f.label}</span>
                            <span className="text-[10px] text-slate-600 block leading-snug">{f.detail}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Navigation Action Buttons */}
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="px-4 py-3.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-2xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                >
                  <ArrowLeft size={15} />
                  <span>Back</span>
                </button>

                <button 
                  type="button"
                  onClick={() => setStep(4)}
                  className="flex-1 py-3.5 bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-700 hover:to-teal-800 text-white rounded-2xl font-black text-xs uppercase tracking-wider shadow-lg flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-95"
                >
                  <span>View Recommended Pros</span>
                  <ArrowRight size={15} />
                </button>
              </div>
            </div>
          )}

          {/* STEP 4: RECOMMENDED PROS & 1-CLICK BOOKING */}
          {step === 4 && (
            <div className="space-y-4 animate-in fade-in slide-in-from-right duration-300">
              <div className="flex items-center justify-between pb-1 border-b border-slate-100">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700 block">Nearby Artisans</span>
                  <h4 className="text-sm font-black text-slate-900">Recommended Matches for this Task</h4>
                </div>
                <span className="text-[11px] font-bold text-slate-500 font-mono">
                  {matchingWorkers.length} Pros Nearby
                </span>
              </div>

              {negotiateStatusMsg && (
                <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl text-[11px] font-semibold text-emerald-900">
                  {negotiateStatusMsg}
                </div>
              )}

              {/* Matched Workers List */}
              <div className="space-y-2.5">
                {matchingWorkers.length > 0 ? (
                  matchingWorkers.map(worker => (
                    <div 
                      key={worker.id}
                      className="p-3 bg-slate-50 hover:bg-white rounded-2xl border border-slate-200/90 shadow-2xs hover:border-emerald-400 transition-all flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img 
                          src={worker.photoUrl} 
                          alt={worker.name}
                          onError={(e) => {
                            e.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(worker.name)}&background=0B2447&color=fff&bold=true`;
                          }}
                          className="w-12 h-12 rounded-xl object-cover border border-slate-200 shadow-xs flex-shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <h5 className="font-extrabold text-slate-900 text-xs truncate">{worker.name}</h5>
                            {worker.verified && <ShieldCheck size={13} className="text-blue-600 flex-shrink-0" />}
                          </div>
                          <p className="text-[11px] text-slate-500 truncate mt-0.5">
                            {worker.skills.join(' · ')} • {worker.distance || 0.8} km
                          </p>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="text-[10px] font-bold text-amber-600 flex items-center gap-0.5">
                              <Star size={11} className="fill-amber-400" /> {worker.rating}
                            </span>
                            <span className="text-[10px] font-mono font-bold text-emerald-800">
                              Your Offer: ₹{formData.price}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        <button
                          type="button"
                          disabled={negotiateSentToWorkerId === worker.id}
                          onClick={() => handleSendNegotiationOffer(worker)}
                          className="py-2 px-2.5 bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer"
                        >
                          {negotiateSentToWorkerId === worker.id ? '...' : 'Negotiate'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (onSelectWorkerToBook) {
                              onSelectWorkerToBook(worker);
                            }
                          }}
                          className="py-2 px-3 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-xs transition-all cursor-pointer flex items-center gap-1"
                        >
                          <Check size={13} />
                          <span>Book Pro</span>
                        </button>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="p-4 bg-slate-50 rounded-2xl text-center text-xs text-slate-500">
                    No exact matching pro found nearby. Posting this gig will broadcast it to all registered artisans in Mumbai!
                  </div>
                )}
              </div>

              {/* Or Post as Open Gig to All Nearby Pros */}
              <div className="pt-2 border-t border-slate-200 space-y-2">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block text-center">
                  Or broadcast to entire technician network:
                </span>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="px-4 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-2xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                  >
                    <ArrowLeft size={15} />
                    <span>Back</span>
                  </button>

                  <button 
                    type="button"
                    onClick={() => onPost(formData)}
                    className="flex-1 py-3.5 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl font-black text-xs uppercase tracking-wider shadow-lg flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-95"
                  >
                    <span>Broadcast Gig to Job Radar</span>
                    <ArrowRight size={15} />
                  </button>
                </div>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
};

export default PostJobModal;
