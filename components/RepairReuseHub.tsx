import React, { useEffect, useState } from 'react';
import {
  Hammer,
  Sparkles,
  Plus,
  Camera,
  CheckCircle2,
  Clock,
  Wrench,
  Recycle,
  AlertTriangle,
  IndianRupee,
  RefreshCw,
  MapPin,
  Search
} from 'lucide-react';
import { apiFetch } from '../lib/firebase';
import { compressImageFile } from '../services/imageCompression';
import { suggestRepairCategoryAI } from '../services/geminiService';

interface RepairItem {
  id: string;
  requesterUid: string;
  requesterName: string;
  itemTitle: string;
  category:
    | 'Appliances'
    | 'Furniture'
    | 'Electronics'
    | 'Tailoring & Textiles'
    | 'Plumbing & Fixtures'
    | 'Other Craft';
  issueDescription: string;
  city: string;
  estimatedBudget: number;
  preferUpcycle: boolean;
  beforePhotoUrl?: string;
  afterPhotoUrl?: string;
  assignedWorkerUid?: string;
  assignedWorkerName?: string;
  status: 'open' | 'accepted' | 'in_repair' | 'completed' | 'cancelled';
  createdAt: string;
  updatedAt: string;
}

interface RepairReuseHubProps {
  currentUserUid?: string;
  currentRole?: 'customer' | 'worker' | 'artisan';
  userCity?: string;
  isAuthenticated?: boolean;
  onRequireLogin?: () => void;
}

const CATEGORIES: RepairItem['category'][] = [
  'Appliances',
  'Furniture',
  'Electronics',
  'Tailoring & Textiles',
  'Plumbing & Fixtures',
  'Other Craft'
];

function getCategoryLabel(cat: string): string {
  return cat === 'Appliances' ? 'Home Appliances' : cat;
}

const RepairReuseHub: React.FC<RepairReuseHubProps> = ({
  currentUserUid,
  currentRole = 'customer',
  userCity = 'Delhi',
  isAuthenticated = false,
  onRequireLogin
}) => {
  const [repairs, setRepairs] = useState<RepairItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterMode, setFilterMode] = useState<'all' | 'open' | 'upcycle' | 'mine'>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Create form state
  const [showForm, setShowForm] = useState(false);
  const [itemTitle, setItemTitle] = useState('');
  const [category, setCategory] = useState<RepairItem['category']>('Furniture');
  const [issueDescription, setIssueDescription] = useState('');
  const [city, setCity] = useState(userCity);
  const [estimatedBudget, setEstimatedBudget] = useState('450');
  const [preferUpcycle, setPreferUpcycle] = useState(false);
  const [beforePhotoUrl, setBeforePhotoUrl] = useState<string | undefined>(undefined);
  const [submitting, setSubmitting] = useState(false);

  // AI triage suggestion
  const [aiBusy, setAiBusy] = useState(false);
  const [aiSuggestion, setAiSuggestion] = useState<{
    recommendedPath?: string;
    suggestedTrade?: string;
    estimatedInrRange?: string;
    safetyNote?: string;
    actionSteps?: string[];
  } | null>(null);

  const [busyId, setBusyId] = useState<string | null>(null);

  const loadRepairs = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/repairs');
      const data = await res.json();
      if (res.ok && Array.isArray(data.repairs)) {
        setRepairs(data.repairs);
      } else {
        setError(data.error || 'Could not load repair requests.');
      }
    } catch {
      setError('Unable to reach Repair & Reuse server.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRepairs();
  }, []);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, { maxDim: 900, quality: 0.72 });
      setBeforePhotoUrl(compressed.dataUrl);
    } catch {
      setError('Could not process photo. Try a smaller JPG or PNG image.');
    }
  };

  const handleAiSuggest = async () => {
    const desc = `${itemTitle} ${issueDescription}`.trim();
    if (!desc) return;
    setAiBusy(true);
    try {
      const res = await suggestRepairCategoryAI({ itemDescription: desc });
      if (res?.suggestion) {
        setAiSuggestion(res.suggestion);
        const sTrade = String(res.suggestion.suggestedTrade || '').toLowerCase();
        if (sTrade.includes('electr')) setCategory('Electronics');
        else if (sTrade.includes('carpenter') || sTrade.includes('wood')) setCategory('Furniture');
        else if (sTrade.includes('appliance')) setCategory('Appliances');
        else if (sTrade.includes('tailor')) setCategory('Tailoring & Textiles');
        else if (sTrade.includes('plumb')) setCategory('Plumbing & Fixtures');
        if (String(res.suggestion.recommendedPath || '').toLowerCase() === 'upcycle') {
          setPreferUpcycle(true);
        }
      }
    } catch {
      // safe non-fatal fallback
    } finally {
      setAiBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      onRequireLogin?.();
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await apiFetch('/api/repairs', {
        method: 'POST',
        body: JSON.stringify({
          itemTitle,
          category,
          issueDescription,
          city,
          estimatedBudget: Number(estimatedBudget) || 350,
          preferUpcycle,
          beforePhotoUrl
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Could not post repair request.');
      }
      setRepairs((prev) => [data.repair, ...prev]);
      setItemTitle('');
      setIssueDescription('');
      setBeforePhotoUrl(undefined);
      setAiSuggestion(null);
      setShowForm(false);
    } catch (err: any) {
      setError(err?.message || 'Sign in first to post a repair request.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateStatus = async (
    id: string,
    nextStatus: RepairItem['status'],
    afterFile?: File
  ) => {
    if (!isAuthenticated) {
      onRequireLogin?.();
      return;
    }
    setBusyId(id);
    setError(null);
    try {
      let afterPhotoUrl: string | undefined;
      if (afterFile) {
        const compressed = await compressImageFile(afterFile, { maxDim: 900, quality: 0.72 });
        afterPhotoUrl = compressed.dataUrl;
      }
      const res = await apiFetch(`/api/repairs/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus, afterPhotoUrl })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Status update failed.');
      }
      setRepairs((prev) => prev.map((r) => (r.id === id ? data.repair : r)));
    } catch (err: any) {
      setError(err?.message || 'Could not update repair status.');
    } finally {
      setBusyId(null);
    }
  };

  const isWorkerUser = currentRole === 'worker' || currentRole === 'artisan';

  const filtered = repairs.filter((r) => {
    if (filterMode === 'open' && r.status !== 'open') return false;
    if (filterMode === 'upcycle' && !r.preferUpcycle) return false;
    if (filterMode === 'mine' && currentUserUid && r.requesterUid !== currentUserUid && r.assignedWorkerUid !== currentUserUid) {
      return false;
    }
    if (selectedCategory !== 'all' && r.category !== selectedCategory) return false;
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      return (
        r.itemTitle.toLowerCase().includes(q) ||
        r.issueDescription.toLowerCase().includes(q) ||
        r.city.toLowerCase().includes(q) ||
        r.requesterName.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="w-full max-w-6xl mx-auto px-2 sm:px-4 py-4 sm:py-6 space-y-5 overflow-x-hidden">
      {/* Header Banner — Constrained flex wrapping so buttons never clip right edge */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 min-w-0">
        <div className="flex items-start gap-3.5 min-w-0 flex-1">
          <div className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
            <Recycle className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight break-words">
              Repair & Reuse Hub (मरम्मत और पुन: उपयोग)
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              {isWorkerUser
                ? 'Accept neighborhood appliance/craft repairs for 0% commission — or post your own worn tools, machines, or items for fellow karigars to fix.'
                : 'Fix broken appliances, wooden furniture, brassware, or textiles with nearby skilled workers instead of discarding them.'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={loadRepairs}
            className="p-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 shrink-0"
            title="Refresh requests"
            aria-label="Refresh repair requests"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-700 text-white text-xs sm:text-sm font-semibold hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>{isWorkerUser ? 'Post Tool' : 'Post Broken / Upcycle Item'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Post Repair Request Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900">
              {isWorkerUser
                ? 'Post Broken Workshop Tool or Equipment'
                : 'Describe Item for Repair or Upcycling'}
            </h2>
            <button
              type="button"
              onClick={handleAiSuggest}
              disabled={aiBusy || (!itemTitle && !issueDescription)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-semibold hover:bg-indigo-100 disabled:opacity-50 whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {aiBusy ? 'Analyzing...' : 'AI Triage & Safety Tip'}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Item / Tool Name *</label>
              <input
                type="text"
                required
                value={itemTitle}
                onChange={(e) => setItemTitle(e.target.value)}
                placeholder={
                  isWorkerUser
                    ? 'e.g., Hammer Drill Chuck Jam / Overlock Sewing Machine'
                    : 'e.g., Loose Teak Chair Leg / Mixer Grinder Motor'
                }
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Repair Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as RepairItem['category'])}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {getCategoryLabel(c)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">City / Locality *</label>
              <input
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Estimated Budget (₹ INR)
              </label>
              <input
                type="number"
                min={50}
                max={25000}
                value={estimatedBudget}
                onChange={(e) => setEstimatedBudget(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Damage Details & Desired Outcome *
            </label>
            <textarea
              required
              rows={3}
              value={issueDescription}
              onChange={(e) => setIssueDescription(e.target.value)}
              placeholder="Explain what is broken, missing parts, or how you want it repurposed..."
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          {aiSuggestion && (
            <div className="p-4 rounded-xl bg-indigo-50/70 border border-indigo-200 text-xs space-y-1.5">
              <div className="font-semibold text-indigo-950">
                AI Repair Guidance: {aiSuggestion.recommendedPath} · Trade: {aiSuggestion.suggestedTrade} · Est.{' '}
                <span className="font-mono">{aiSuggestion.estimatedInrRange}</span>
              </div>
              {aiSuggestion.safetyNote && (
                <p className="text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                  Safety first: {aiSuggestion.safetyNote}
                </p>
              )}
              {aiSuggestion.actionSteps && aiSuggestion.actionSteps.length > 0 && (
                <ul className="list-disc pl-4 text-slate-700">
                  {aiSuggestion.actionSteps.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={preferUpcycle}
                  onChange={(e) => setPreferUpcycle(e.target.checked)}
                  className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                />
                <span>Open to creative craft upcycling</span>
              </label>

              <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer">
                <Camera className="w-3.5 h-3.5" />
                <span>{beforePhotoUrl ? 'Photo Attached' : 'Add Before Photo'}</span>
                <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
              </label>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 disabled:opacity-50"
              >
                {submitting ? 'Publishing...' : 'Publish Request'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Search + Status & Category Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-3 min-w-0">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 min-w-0">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            {([
              { id: 'all', label: 'All Requests' },
              { id: 'open', label: 'Open for Workers' },
              { id: 'upcycle', label: 'Upcycling Friendly' },
              ...(currentUserUid ? [{ id: 'mine', label: 'My Items & Accepted' }] : [])
            ] as Array<{ id: 'all' | 'open' | 'upcycle' | 'mine'; label: string }>).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterMode(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  filterMode === tab.id
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3 min-w-0">
            <div className="relative flex-1 sm:w-56">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search item, tool, city..."
                className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
            <span className="text-xs text-slate-500 font-mono tabular-nums whitespace-nowrap">
              {filtered.length} request{filtered.length === 1 ? '' : 's'} · 0% worker cut
            </span>
          </div>
        </div>

        {/* Category Filter Strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`px-3 py-1 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              selectedCategory === 'all'
                ? 'bg-emerald-700 text-white'
                : 'bg-slate-50 border border-slate-200 text-slate-600 hover:bg-slate-100'
            }`}
          >
            All Categories
          </button>
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                selectedCategory === cat
                  ? 'bg-emerald-700 text-white'
                  : 'bg-slate-50 border border-slate-200 text-slate-600 hover:bg-slate-100'
              }`}
            >
              {getCategoryLabel(cat)}
            </button>
          ))}
        </div>
      </div>

      {/* Request Cards */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-44 rounded-2xl bg-slate-100 animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-2">
          <Hammer className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="text-sm font-semibold text-slate-700">No repair requests match this filter yet.</p>
          <p className="text-xs text-slate-500">Post a worn furniture piece, power tool, appliance, or garment for local repair.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filtered.map((req) => {
            const isOwner = Boolean(currentUserUid && req.requesterUid === currentUserUid);
            const isAssigned = Boolean(currentUserUid && req.assignedWorkerUid === currentUserUid);
            const canAcceptRepair = !isOwner && req.status === 'open';

            return (
              <div
                key={req.id}
                className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-col justify-between space-y-4 min-w-0"
              >
                <div className="space-y-3 min-w-0">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs text-slate-500 font-medium truncate">
                        {getCategoryLabel(req.category)} · <MapPin className="w-3 h-3 inline -mt-0.5" /> {req.city}
                        {req.preferUpcycle ? ' · Upcycle Welcome' : ''}
                      </p>
                      <h3 className="text-base font-bold text-slate-900 mt-0.5 break-words">{req.itemTitle}</h3>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono font-bold text-slate-900 tabular-nums text-sm">
                        <IndianRupee className="w-3.5 h-3.5 inline -mt-0.5" />
                        {req.estimatedBudget}
                      </p>
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                        {req.status.replace('_', ' ')}
                      </p>
                    </div>
                  </div>

                  <p className="text-sm text-slate-600">{req.issueDescription}</p>

                  {(req.beforePhotoUrl || req.afterPhotoUrl) && (
                    <div className="grid grid-cols-2 gap-2.5">
                      {req.beforePhotoUrl && (
                        <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
                          <img
                            src={req.beforePhotoUrl}
                            alt={`Before repair: ${req.itemTitle}`}
                            className="w-full h-28 object-cover"
                            referrerPolicy="no-referrer"
                          />
                          <p className="text-[10px] font-semibold text-slate-500 px-2 py-1">Before Photo</p>
                        </div>
                      )}
                      {req.afterPhotoUrl && (
                        <div className="rounded-xl overflow-hidden border border-emerald-200 bg-emerald-50">
                          <img
                            src={req.afterPhotoUrl}
                            alt={`After repair: ${req.itemTitle}`}
                            className="w-full h-28 object-cover"
                            referrerPolicy="no-referrer"
                          />
                          <p className="text-[10px] font-semibold text-emerald-700 px-2 py-1">After Repair Photo</p>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-slate-500 truncate max-w-full">
                    Posted by <strong className="text-slate-800">{req.requesterName}</strong>
                    {req.assignedWorkerName ? ` · Assigned: ${req.assignedWorkerName}` : ''}
                  </span>

                  <div className="flex flex-wrap items-center gap-2">
                    {canAcceptRepair && (
                      <button
                        type="button"
                        disabled={busyId === req.id}
                        onClick={() => handleUpdateStatus(req.id, 'accepted')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 text-white font-semibold hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
                      >
                        <Wrench className="w-3.5 h-3.5" /> Accept Repair
                      </button>
                    )}

                    {req.status === 'accepted' && (isAssigned || isOwner) && (
                      <button
                        type="button"
                        disabled={busyId === req.id}
                        onClick={() => handleUpdateStatus(req.id, 'in_repair')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 text-white font-semibold hover:bg-indigo-700 disabled:opacity-50 whitespace-nowrap"
                      >
                        <Clock className="w-3.5 h-3.5" /> Start Repair
                      </button>
                    )}

                    {(req.status === 'accepted' || req.status === 'in_repair') && (isAssigned || isOwner) && (
                      <label className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-700 text-white font-semibold hover:bg-emerald-800 cursor-pointer whitespace-nowrap">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Mark Done (+Photo)</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            handleUpdateStatus(req.id, 'completed', f);
                          }}
                        />
                      </label>
                    )}

                    {req.status === 'completed' && (
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold whitespace-nowrap">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Restored & Reused
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default RepairReuseHub;
