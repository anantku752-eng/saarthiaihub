import React, { useState } from 'react';
import {
  Camera,
  Mic,
  MicOff,
  Sparkles,
  Calculator,
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  PackageCheck
} from 'lucide-react';
import { compressImageFile } from '../../services/imageCompression';
import { analyzeCraftProductAI } from '../../services/geminiService';
import { apiFetch } from '../../lib/firebase';
import AiPricingAssistantModal from './AiPricingAssistantModal';

interface CategoryOption {
  id: string;
  name: string;
  hindi: string;
}

interface AiProductListingStudioProps {
  categories: CategoryOption[];
  artisanCity?: string;
  isArtisanOnboarded: boolean;
  onRequireOnboarding: () => void;
  onProductCreated: (product: any) => void;
}

const AiProductListingStudio: React.FC<AiProductListingStudioProps> = ({
  categories,
  artisanCity = '',
  isArtisanOnboarded,
  onRequireOnboarding,
  onProductCreated
}) => {
  const [imagePreview, setImagePreview] = useState<string>('');
  const [spokenNotes, setSpokenNotes] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [missingQuestions, setMissingQuestions] = useState<string[]>([]);

  // Form fields
  const [title, setTitle] = useState('');
  const [titleHindi, setTitleHindi] = useState('');
  const [category, setCategory] = useState(categories[0]?.name || 'Terracotta Pottery & Clay');
  const [description, setDescription] = useState('');
  const [descriptionHindi, setDescriptionHindi] = useState('');
  const [materialsText, setMaterialsText] = useState('');
  const [careInstructions, setCareInstructions] = useState('Wipe gently with a soft dry cloth.');
  const [craftRegion, setCraftRegion] = useState(artisanCity || '');
  const [price, setPrice] = useState('750');
  const [stock, setStock] = useState('5');
  const [estimatedDispatchDays, setEstimatedDispatchDays] = useState('3');
  const [customizable, setCustomizable] = useState(true);

  const [isPricingOpen, setIsPricingOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatusMessage(null);
    try {
      const compressed = await compressImageFile(file, { maxDim: 1000, quality: 0.78 });
      setImagePreview(compressed.dataUrl);
    } catch {
      setStatusMessage({ type: 'error', text: 'Could not read image file. Please select a JPG or PNG under 10 MB.' });
    }
  };

  const toggleVoiceDictation = () => {
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setStatusMessage({
        type: 'error',
        text: 'Voice dictation is not supported in this browser. Please type your craft description below.'
      });
      return;
    }

    if (isListening) {
      setIsListening(false);
      return;
    }

    const recognition = new SpeechRec();
    recognition.lang = 'hi-IN';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    setIsListening(true);

    recognition.onresult = (event: any) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (transcript) {
        setSpokenNotes((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
      setIsListening(false);
    };
    recognition.onerror = () => setIsListening(false);
    recognition.onend = () => setIsListening(false);
    recognition.start();
  };

  const handleGenerateDraft = async () => {
    if (!imagePreview && !spokenNotes.trim()) {
      setStatusMessage({
        type: 'error',
        text: 'Upload a product photo or enter brief voice/text notes so AI can prepare your bilingual draft.'
      });
      return;
    }
    setAiBusy(true);
    setStatusMessage(null);
    try {
      const base64Data = imagePreview.includes(',') ? imagePreview.split(',')[1] : undefined;
      const res = await analyzeCraftProductAI({
        imageBase64: base64Data,
        mimeType: 'image/jpeg',
        spokenNotes,
        artisanCity: craftRegion || artisanCity
      });
      const draft = res?.listing;
      if (draft) {
        if (draft.titleEnglish) setTitle(draft.titleEnglish);
        if (draft.titleHindi) setTitleHindi(draft.titleHindi);
        if (draft.suggestedCategory) setCategory(draft.suggestedCategory);
        if (draft.descriptionEnglish) setDescription(draft.descriptionEnglish);
        if (draft.descriptionHindi) setDescriptionHindi(draft.descriptionHindi);
        if (Array.isArray(draft.detectedMaterials)) setMaterialsText(draft.detectedMaterials.join(', '));
        if (draft.careInstructions) setCareInstructions(draft.careInstructions);
        if (draft.suggestedDispatchDays) setEstimatedDispatchDays(String(draft.suggestedDispatchDays));
        if (Array.isArray(draft.missingQuestions)) setMissingQuestions(draft.missingQuestions);
      }
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err?.message || 'AI draft generation failed. You can still enter details manually.' });
    } finally {
      setAiBusy(false);
    }
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isArtisanOnboarded) {
      onRequireOnboarding();
      return;
    }
    setSubmitting(true);
    setStatusMessage(null);
    try {
      const res = await apiFetch('/api/bazaar/products', {
        method: 'POST',
        body: JSON.stringify({
          title,
          titleHindi,
          category,
          description,
          descriptionHindi,
          materials: materialsText
            .split(',')
            .map((m) => m.trim())
            .filter(Boolean),
          careInstructions,
          craftRegion: craftRegion || artisanCity || 'India',
          price: Number(price),
          stock: Number(stock) || 1,
          customizable,
          estimatedDispatchDays: Number(estimatedDispatchDays) || 3,
          images: imagePreview ? [imagePreview] : []
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Could not publish product listing.');
      }
      onProductCreated(data.product);
      setTitle('');
      setTitleHindi('');
      setDescription('');
      setDescriptionHindi('');
      setSpokenNotes('');
      setImagePreview('');
      setMissingQuestions([]);
      setStatusMessage({ type: 'success', text: `"${data.product.title}" is now live in Saarthi Kalaa Bazaar!` });
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err?.message || 'Failed to publish product.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">AI Artisan Product Listing Studio</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Snap a photo or speak in Hindi/English. Confirm exact dimensions & facts before publishing.
          </p>
        </div>
        {!isArtisanOnboarded && (
          <button
            type="button"
            onClick={onRequireOnboarding}
            className="px-3.5 py-2 rounded-xl bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700"
          >
            Complete Artisan Profile First
          </button>
        )}
      </div>

      {/* Step 1: Photo + Voice Capture */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="border-2 border-dashed border-slate-200 rounded-2xl p-4 flex flex-col items-center justify-center text-center bg-slate-50 min-h-[200px]">
          {imagePreview ? (
            <div className="w-full space-y-2">
              <img
                src={imagePreview}
                alt="Uploaded craft preview"
                className="w-full h-44 object-cover rounded-xl border border-slate-200"
              />
              <label className="inline-block text-xs font-semibold text-indigo-700 cursor-pointer hover:underline">
                Change Craft Photo
                <input type="file" accept="image/*" onChange={handleImagePick} className="hidden" />
              </label>
            </div>
          ) : (
            <label className="cursor-pointer space-y-2 py-4 px-2">
              <div className="w-11 h-11 rounded-xl bg-white border border-slate-200 shadow-sm flex items-center justify-center mx-auto text-slate-700">
                <Camera className="w-5 h-5" />
              </div>
              <p className="text-xs font-semibold text-slate-800">Upload or Take Craft Photo</p>
              <p className="text-[11px] text-slate-500">Natural daylight photo works best. Auto-compressed.</p>
              <input type="file" accept="image/*" onChange={handleImagePick} className="hidden" />
            </label>
          )}
        </div>

        <div className="lg:col-span-2 flex flex-col justify-between space-y-3">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-slate-700">
                Describe Your Craft (Voice or Text in Hindi / English)
              </label>
              <button
                type="button"
                onClick={toggleVoiceDictation}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors ${
                  isListening
                    ? 'bg-rose-50 border-rose-200 text-rose-700'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {isListening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                {isListening ? 'Listening (hi-IN)...' : 'Speak Craft Details'}
              </button>
            </div>
            <textarea
              rows={4}
              value={spokenNotes}
              onChange={(e) => setSpokenNotes(e.target.value)}
              placeholder="e.g., 10 inch hand-thrown black clay water matka from Azamgarh, wood-fired..."
              className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[11px] text-slate-500">
              AI will never invent fake GI tags or false heritage claims.
            </p>
            <button
              type="button"
              onClick={handleGenerateDraft}
              disabled={aiBusy}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 disabled:opacity-50"
            >
              <Sparkles className="w-4 h-4" />
              {aiBusy ? 'Generating Bilingual Draft...' : 'Draft Listing with AI'}
            </button>
          </div>
        </div>
      </div>

      {/* Follow-up honesty questions */}
      {missingQuestions.length > 0 && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-1.5">
          <p className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
            <HelpCircle className="w-4 h-4" /> Confirm Before Publishing:
          </p>
          <ul className="list-disc pl-5 text-xs text-amber-900 space-y-0.5">
            {missingQuestions.map((q, idx) => (
              <li key={idx}>{q}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Step 2: Editable Bilingual Marketplace Form */}
      <form onSubmit={handlePublish} className="space-y-4 pt-2 border-t border-slate-100">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Product Title (English) *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Handcrafted Terracotta Water Bottle (1L)"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">शीर्षक (Hindi Title)</label>
            <input
              type="text"
              value={titleHindi}
              onChange={(e) => setTitleHindi(e.target.value)}
              placeholder="जैसे: हस्तनिर्मित मिट्टी की पानी की बोतल"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Craft Category *</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Craft Cluster / City *</label>
            <input
              type="text"
              required
              value={craftRegion}
              onChange={(e) => setCraftRegion(e.target.value)}
              placeholder="e.g., Jaipur, Rajasthan"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description (English) *</label>
            <textarea
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">विवरण (Hindi Description)</label>
            <textarea
              rows={3}
              value={descriptionHindi}
              onChange={(e) => setDescriptionHindi(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-slate-700">Price (₹ INR) *</label>
              <button
                type="button"
                onClick={() => setIsPricingOpen(true)}
                className="text-[11px] font-semibold text-indigo-700 hover:underline flex items-center gap-0.5"
              >
                <Calculator className="w-3 h-3" /> Fair Calc
              </button>
            </div>
            <input
              type="number"
              required
              min={10}
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Available Stock</label>
            <input
              type="number"
              min={0}
              value={stock}
              onChange={(e) => setStock(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Dispatch Lead (Days)</label>
            <input
              type="number"
              min={1}
              max={60}
              value={estimatedDispatchDays}
              onChange={(e) => setEstimatedDispatchDays(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Materials (comma sep.)</label>
            <input
              type="text"
              value={materialsText}
              onChange={(e) => setMaterialsText(e.target.value)}
              placeholder="Clay, Natural Dye"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={customizable}
              onChange={(e) => setCustomizable(e.target.checked)}
              className="rounded border-slate-300 text-indigo-600"
            />
            <span>Accept custom size / color commissions for this craft</span>
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-700 text-white text-sm font-semibold hover:bg-emerald-800 disabled:opacity-50"
          >
            <PackageCheck className="w-4 h-4" />
            {submitting ? 'Publishing Craft...' : 'Publish to Kalaa Bazaar'}
          </button>
        </div>

        {statusMessage && (
          <div
            className={`p-3 rounded-xl text-xs flex items-center gap-2 border ${
              statusMessage.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            {statusMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            )}
            <span>{statusMessage.text}</span>
          </div>
        )}
      </form>

      <AiPricingAssistantModal
        isOpen={isPricingOpen}
        onClose={() => setIsPricingOpen(false)}
        craftCategory={category}
        onApplyPrice={(p) => setPrice(String(p))}
      />
    </div>
  );
};

export default AiProductListingStudio;
