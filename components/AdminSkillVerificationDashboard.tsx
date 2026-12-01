import React, { useState, useEffect } from 'react';
import { 
  ShieldCheck, 
  Search, 
  Filter, 
  CheckCircle2, 
  XCircle, 
  AlertCircle, 
  Clock, 
  Eye, 
  FileText, 
  Camera, 
  Video, 
  ExternalLink, 
  Sparkles, 
  Check, 
  X, 
  Award, 
  Layers, 
  Plus, 
  Edit3, 
  History, 
  UserCheck,
  ArrowLeft,
  Store,
  Settings,
  Save
} from 'lucide-react';
import { ArtisanProfileClient, WorkerCategoryConfig } from '../types';
import { soundService } from '../services/soundService';
import { apiFetch } from '../lib/firebase';
import {
  clearCachedPricing,
  DEFAULT_PRICING_CONFIG,
  fetchPricingConfig,
  PricingConfigClient
} from '../services/pricingService';

interface AdminSkillVerificationDashboardProps {
  onBackToApp?: () => void;
}

export const AdminSkillVerificationDashboard: React.FC<AdminSkillVerificationDashboardProps> = ({
  onBackToApp
}) => {
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [stats, setStats] = useState<any>({ total: 0, pending: 0, verified: 0, rejected: 0, additionalRequired: 0 });
  const [activeTab, setActiveTab] = useState<'submissions' | 'artisans' | 'pricing' | 'categories' | 'audit_log'>('submissions');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedSubmission, setSelectedSubmission] = useState<any | null>(null);
  const [adminError, setAdminError] = useState<string | null>(null);

  // Review action modal state
  const [reviewAction, setReviewAction] = useState<'approve' | 'reject' | 'request_more' | null>(null);
  const [reviewNotes, setReviewNotes] = useState<string>('');
  const [isSubmittingReview, setIsSubmittingReview] = useState<boolean>(false);

  // Artisans management state
  const [artisans, setArtisans] = useState<ArtisanProfileClient[]>([]);

  // Admin pricing settings state
  const [pricingForm, setPricingForm] = useState<PricingConfigClient>(DEFAULT_PRICING_CONFIG);
  const [pricingSavedMsg, setPricingSavedMsg] = useState<string | null>(null);
  const [isSavingPricing, setIsSavingPricing] = useState(false);

  // Categories management state
  const [categories, setCategories] = useState<WorkerCategoryConfig[]>([]);
  const [newCategoryName, setNewCategoryName] = useState<string>('');
  const [newCategoryHindi, setNewCategoryHindi] = useState<string>('');

  useEffect(() => {
    fetchSubmissions();
    fetchCategories();
    fetchArtisans();
    fetchPricingConfig(true).then(setPricingForm).catch(() => {});
  }, []);

  const fetchSubmissions = async () => {
    setAdminError(null);
    try {
      const res = await apiFetch('/api/skills/submissions?all=true');
      if (res.status === 401 || res.status === 403) {
        setAdminError('Verified Admin authentication required to view or approve verification queues.');
        return;
      }
      if (res.ok) {
        const d = await res.json();
        setSubmissions(d.submissions || []);
        setStats(d.stats || {});
      }
    } catch (e) {
      console.warn('Failed to load submissions', e);
    }
  };

  const fetchArtisans = async () => {
    try {
      const res = await apiFetch('/api/bazaar/artisans');
      if (res.ok) {
        const d = await res.json();
        setArtisans(d.artisans || []);
      }
    } catch {
      // ignore
    }
  };

  const handleVerifyArtisan = async (uid: string, approved: boolean) => {
    setAdminError(null);
    try {
      const res = await apiFetch(`/api/admin/artisans/${encodeURIComponent(uid)}/verify`, {
        method: 'POST',
        body: JSON.stringify({ approved })
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        setAdminError(j?.error || 'Could not update artisan verification status.');
        return;
      }
      soundService.playSuccess?.();
      await fetchArtisans();
    } catch {
      setAdminError('Network error while verifying artisan.');
    }
  };

  const handleSavePricing = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminError(null);
    setPricingSavedMsg(null);
    setIsSavingPricing(true);
    try {
      const payload = {
        customerConvenienceFee: pricingForm.customerConvenienceFeeInr,
        workerOnboardingFee: pricingForm.workerOnboardingFeeInr,
        workerMonthlyPass: pricingForm.workerMonthlyPassInr,
        workerDailyPass: pricingForm.workerDailyPassInr,
        priorityBoost3Days: pricingForm.workerPriorityBoostInr,
        workerCommissionPercent: pricingForm.workerCommissionPercent,
        bazaarCommissionPercent: pricingForm.artisanBazaarFeePercent,
        bazaarCommissionEnabled: pricingForm.artisanBazaarFeePercent > 0
      };
      const res = await apiFetch('/api/admin/pricing', {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setAdminError(json?.error || 'Only a verified admin can update platform pricing.');
        return;
      }
      clearCachedPricing();
      const refreshed = await fetchPricingConfig(true);
      setPricingForm(refreshed);
      setPricingSavedMsg('Platform pricing updated and applied to checkout endpoints.');
      soundService.playSuccess?.();
    } catch {
      setAdminError('Could not save pricing settings.');
    } finally {
      setIsSavingPricing(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const res = await apiFetch('/api/skills/categories');
      if (res.ok) {
        const d = await res.json();
        setCategories(d.categories || []);
      }
    } catch (e) {
      console.warn('Failed to load categories', e);
    }
  };

  const handleExecuteReview = async () => {
    if (!selectedSubmission || !reviewAction) return;

    if (reviewAction === 'reject' && !reviewNotes.trim()) {
      setAdminError('Please provide a reason note for rejecting verification.');
      return;
    }

    setIsSubmittingReview(true);
    setAdminError(null);
    try {
      const res = await apiFetch('/api/skills/review', {
        method: 'POST',
        body: JSON.stringify({
          submissionId: selectedSubmission.id,
          decision: reviewAction,
          notes:
            reviewNotes.trim() ||
            (reviewAction === 'approve'
              ? 'Approved based on visual evidence standards compliance and assessment completion.'
              : 'Additional evidence requested.')
        })
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setAdminError(err?.error || 'Unauthorized or failed review update.');
        return;
      }
      soundService.playSuccess?.();
      await fetchSubmissions();
      setReviewAction(null);
      setSelectedSubmission(null);
      setReviewNotes('');
    } catch {
      setAdminError('Error updating review decision.');
    } finally {
      setIsSubmittingReview(false);
    }
  };

  const handleToggleCategory = async (catId: string) => {
    const updated = categories.map(c => c.id === catId ? { ...c, enabled: !c.enabled } : c);
    setCategories(updated);
    try {
      const res = await apiFetch('/api/skills/categories', {
        method: 'POST',
        body: JSON.stringify({ categories: updated })
      });
      if (res.ok) soundService.playSuccess?.();
    } catch (e) {
      console.warn('Failed to update category', e);
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;

    const newCat: WorkerCategoryConfig = {
      id: `cat-${newCategoryName.toLowerCase().replace(/\s+/g, '-')}`,
      name: newCategoryName.trim(),
      labelHindi: newCategoryHindi.trim() || newCategoryName.trim(),
      description: 'Configured by Admin',
      iconName: 'Wrench',
      enabled: true,
      suggestedSpecialisations: [`${newCategoryName} General Services`]
    };

    const updated = [...categories, newCat];
    setCategories(updated);
    setNewCategoryName('');
    setNewCategoryHindi('');

    try {
      const res = await apiFetch('/api/skills/categories', {
        method: 'POST',
        body: JSON.stringify({ categories: updated })
      });
      if (res.ok) soundService.playSuccess?.();
    } catch (e) {
      console.warn('Failed to add category', e);
    }
  };

  const filteredSubmissions = submissions.filter(s => {
    const matchesSearch = s.workerName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.claimedCategory?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.id?.toLowerCase().includes(searchQuery.toLowerCase());
    
    if (statusFilter === 'all') return matchesSearch;
    if (statusFilter === 'pending') return matchesSearch && (s.status === 'Human Review Pending' || s.status === 'AI Analysed');
    if (statusFilter === 'verified') return matchesSearch && s.status === 'Verified';
    if (statusFilter === 'rejected') return matchesSearch && s.status === 'Rejected';
    if (statusFilter === 'additional') return matchesSearch && s.status === 'Additional Evidence Required';
    return matchesSearch;
  });

  return (
    <div className="max-w-4xl mx-auto min-h-screen bg-slate-50 text-slate-900 flex flex-col pb-24 animate-in fade-in duration-200">
      {/* Top Banner Header */}
      <div className="bg-[#0B2447] text-white p-5 sm:p-6 shadow-xl rounded-b-3xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-teal-500/20 text-teal-300 border border-teal-400/30 flex items-center justify-center shadow-inner">
              <ShieldCheck size={24} />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black tracking-tight">
                Admin Verification & Audit Console
              </h2>
              <p className="text-[11px] text-teal-200 font-medium">
                Authorized human review of multimodal AI skill suggestions & evidence
              </p>
            </div>
          </div>

          {onBackToApp && (
            <button
              type="button"
              onClick={onBackToApp}
              className="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1"
            >
              <ArrowLeft size={13} />
              <span>Back to App</span>
            </button>
          )}
        </div>

        {/* Dashboard Nav Tabs */}
        <div className="flex items-center gap-2 pt-4 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('submissions')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer ${
              activeTab === 'submissions' ? 'bg-teal-500 text-slate-950' : 'bg-white/10 text-white hover:bg-white/20'
            }`}
          >
            Skill Queue ({stats.pending || 0})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('artisans')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'artisans' ? 'bg-teal-500 text-slate-950' : 'bg-white/10 text-white hover:bg-white/20'
            }`}
          >
            <Store size={13} />
            <span>Artisans ({artisans.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('pricing')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'pricing' ? 'bg-teal-500 text-slate-950' : 'bg-white/10 text-white hover:bg-white/20'
            }`}
          >
            <Settings size={13} />
            <span>Platform Pricing</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('categories')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer ${
              activeTab === 'categories' ? 'bg-teal-500 text-slate-950' : 'bg-white/10 text-white hover:bg-white/20'
            }`}
          >
            Categories ({categories.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('audit_log')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer ${
              activeTab === 'audit_log' ? 'bg-teal-500 text-slate-950' : 'bg-white/10 text-white hover:bg-white/20'
            }`}
          >
            Audit Trail
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="p-4 sm:p-6 flex-1 space-y-5">
        {adminError && (
          <div className="p-3.5 bg-red-50 border border-red-200 rounded-2xl text-xs font-bold text-red-800 flex items-center gap-2">
            <AlertCircle size={16} className="text-red-600 flex-shrink-0" />
            <span>{adminError}</span>
          </div>
        )}
        
        {/* =========================================================
            TAB 1: SUBMISSIONS REVIEW QUEUE
           ========================================================= */}
        {activeTab === 'submissions' && (
          <div className="space-y-4">
            {/* KPI Stat Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs">
                <span className="text-[10px] font-black uppercase text-slate-400 block">Total Claims</span>
                <span className="text-xl font-black text-slate-900 font-mono">{stats.total || submissions.length}</span>
              </div>
              <div className="bg-amber-50 p-3.5 rounded-2xl border border-amber-200 shadow-xs">
                <span className="text-[10px] font-black uppercase text-amber-800 block">Pending Review</span>
                <span className="text-xl font-black text-amber-950 font-mono">{stats.pending || 0}</span>
              </div>
              <div className="bg-emerald-50 p-3.5 rounded-2xl border border-emerald-200 shadow-xs">
                <span className="text-[10px] font-black uppercase text-emerald-800 block">Verified Pros</span>
                <span className="text-xl font-black text-emerald-950 font-mono">{stats.verified || 0}</span>
              </div>
              <div className="bg-rose-50 p-3.5 rounded-2xl border border-rose-200 shadow-xs">
                <span className="text-[10px] font-black uppercase text-rose-800 block">Rejected / Incomplete</span>
                <span className="text-xl font-black text-rose-950 font-mono">{stats.rejected || 0}</span>
              </div>
            </div>

            {/* Filter and Search Bar */}
            <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="relative w-full sm:w-72">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by worker name or category..."
                  className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold outline-none focus:border-teal-600"
                />
              </div>

              <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">
                {['all', 'pending', 'verified', 'rejected', 'additional'].map((filterKey) => (
                  <button
                    key={filterKey}
                    type="button"
                    onClick={() => setStatusFilter(filterKey)}
                    className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase transition-all whitespace-nowrap cursor-pointer ${
                      statusFilter === filterKey
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {filterKey.replace('_', ' ')}
                  </button>
                ))}
              </div>
            </div>

            {/* Submissions List Table / Cards */}
            <div className="space-y-3">
              {filteredSubmissions.length === 0 ? (
                <div className="bg-white p-8 rounded-3xl border border-slate-200 text-center text-slate-400 text-xs">
                  No submissions match the current filter.
                </div>
              ) : (
                filteredSubmissions.map((sub) => {
                  const isPending = sub.status === 'Human Review Pending' || sub.status === 'AI Analysed';
                  const isVerified = sub.status === 'Verified';
                  const isRejected = sub.status === 'Rejected';

                  return (
                    <div
                      key={sub.id}
                      className="bg-white p-4 rounded-3xl border border-slate-200 hover:border-slate-300 shadow-xs transition-all space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex items-center gap-3">
                          <div className="w-11 h-11 rounded-2xl bg-teal-50 text-teal-800 border border-teal-200 flex items-center justify-center font-black text-sm">
                            {sub.workerName?.charAt(0) || 'W'}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <h4 className="text-sm font-black text-slate-900">{sub.workerName}</h4>
                              <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full ${
                                isVerified
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : isPending
                                  ? 'bg-amber-100 text-amber-800 animate-pulse'
                                  : isRejected
                                  ? 'bg-rose-100 text-rose-800'
                                  : 'bg-blue-100 text-blue-800'
                              }`}>
                                {sub.status}
                              </span>
                            </div>
                            <span className="text-xs text-slate-500 font-medium">
                              Claimed: <strong>{sub.claimedCategory}</strong> • Ref: #{sub.id}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 self-end sm:self-auto">
                          <button
                            type="button"
                            onClick={() => setSelectedSubmission(sub)}
                            className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer shadow-xs"
                          >
                            <Eye size={13} />
                            <span>Inspect Evidence</span>
                          </button>
                        </div>
                      </div>

                      {/* Evidence & AI Summary Snippet */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs bg-slate-50 p-3 rounded-2xl border border-slate-200">
                        <div>
                          <span className="text-[10px] font-black uppercase text-slate-400 block">AI Detected:</span>
                          <span className="font-bold text-slate-800">
                            {sub.aiAnalysis?.suggestedPrimaryCategory || sub.claimedCategory} (Confidence: {sub.aiAnalysis?.evidenceConfidence || 'Moderate'})
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] font-black uppercase text-slate-400 block">Evidence Uploads:</span>
                          <span className="font-bold text-slate-800">
                            {sub.evidenceItems?.length || 1} sample(s) attached
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] font-black uppercase text-slate-400 block">Assessment:</span>
                          <span className="font-bold text-emerald-700">
                            {sub.assessmentResult ? `Passed (${sub.assessmentResult.scorePercentage}%)` : 'Skipped / Pending'}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* =========================================================
            TAB 2: CONFIGURABLE WORKER CATEGORIES (Section 2)
           ========================================================= */}
        {activeTab === 'categories' && (
          <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-sm space-y-5 animate-in fade-in duration-200">
            <div>
              <h3 className="text-base font-black text-slate-900 uppercase tracking-tight">
                Configurable Worker Categories
              </h3>
              <p className="text-xs text-slate-500 font-medium">
                Admins can enable, disable, or add new artisan categories dynamically.
              </p>
            </div>

            {/* Add Category Form */}
            <form onSubmit={handleAddCategory} className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-3">
              <span className="text-xs font-black uppercase text-slate-700 block">Add New Trade Category:</span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  placeholder="Category Name in English (e.g. Glass Installer)"
                  className="px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-bold outline-none focus:border-teal-600"
                />
                <input
                  type="text"
                  value={newCategoryHindi}
                  onChange={(e) => setNewCategoryHindi(e.target.value)}
                  placeholder="Category Name in Hindi (e.g. ग्लास / कांच कारीगर)"
                  className="px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-bold outline-none focus:border-teal-600"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1 cursor-pointer"
              >
                <Plus size={14} />
                <span>Add Category to Live System</span>
              </button>
            </form>

            {/* Existing Categories Table */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {categories.map((cat) => (
                <div
                  key={cat.id}
                  className="p-3 bg-slate-50 border border-slate-200 rounded-2xl flex items-center justify-between"
                >
                  <div>
                    <h5 className="text-xs font-black text-slate-900">{cat.name}</h5>
                    <span className="text-[10px] text-slate-500">{cat.labelHindi}</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleToggleCategory(cat.id)}
                    className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                      cat.enabled
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                        : 'bg-slate-200 text-slate-500'
                    }`}
                  >
                    {cat.enabled ? 'Active' : 'Disabled'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* =========================================================
            TAB: ARTISAN VERIFICATION QUEUE
           ========================================================= */}
        {activeTab === 'artisans' && (
          <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 space-y-4">
            <div>
              <h3 className="text-base font-black text-slate-900">Kalaa Bazaar Artisan Approvals</h3>
              <p className="text-xs text-slate-500">Approve or revoke verified seller status for local craft producers.</p>
            </div>
            <div className="space-y-3">
              {artisans.map((art) => (
                <div key={art.uid} className="p-4 bg-slate-50 border border-slate-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm font-black text-slate-900">{art.workshopName}</h4>
                      <span className={`text-xs font-bold ${art.verifiedByAdmin ? 'text-emerald-700' : 'text-amber-700'}`}>
                        {art.verifiedByAdmin ? 'Verified Artisan' : 'Pending Review'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">
                      {(art as any).artisanName || art.displayName} · {art.city}, {art.state} · {(art as any).experienceYears ?? art.yearsExperience ?? 1} yrs exp
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleVerifyArtisan(art.uid, true)}
                      disabled={art.verifiedByAdmin}
                      className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold disabled:opacity-40 cursor-pointer"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => handleVerifyArtisan(art.uid, false)}
                      disabled={!art.verifiedByAdmin}
                      className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold disabled:opacity-40 cursor-pointer"
                    >
                      Revoke
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* =========================================================
            TAB: ADMIN PLATFORM PRICING SETTINGS
           ========================================================= */}
        {activeTab === 'pricing' && (
          <form onSubmit={handleSavePricing} className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 space-y-4">
            <div>
              <h3 className="text-base font-black text-slate-900">Server-Authoritative Pricing Configuration</h3>
              <p className="text-xs text-slate-500">
                Changes apply immediately to checkout validation, worker passes, and Bazaar commission calculations.
              </p>
            </div>

            {pricingSavedMsg && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-bold text-emerald-800">
                {pricingSavedMsg}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <label className="space-y-1 block">
                <span className="font-bold text-slate-700">Customer Convenience Fee (INR)</span>
                <input
                  type="number"
                  min={0}
                  max={500}
                  value={pricingForm.customerConvenienceFeeInr}
                  onChange={(e) => setPricingForm({ ...pricingForm, customerConvenienceFeeInr: Number(e.target.value) })}
                  className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold"
                />
              </label>

              <label className="space-y-1 block">
                <span className="font-bold text-slate-700">Worker Onboarding Fee (INR)</span>
                <input
                  type="number"
                  min={0}
                  max={1000}
                  value={pricingForm.workerOnboardingFeeInr}
                  onChange={(e) => setPricingForm({ ...pricingForm, workerOnboardingFeeInr: Number(e.target.value) })}
                  className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold"
                />
              </label>

              <label className="space-y-1 block">
                <span className="font-bold text-slate-700">Worker Monthly Pass (INR / 30 days)</span>
                <input
                  type="number"
                  min={0}
                  max={1000}
                  value={pricingForm.workerMonthlyPassInr}
                  onChange={(e) => setPricingForm({ ...pricingForm, workerMonthlyPassInr: Number(e.target.value) })}
                  className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold"
                />
              </label>

              <label className="space-y-1 block">
                <span className="font-bold text-slate-700">Worker Daily Pass (INR / day)</span>
                <input
                  type="number"
                  min={0}
                  max={200}
                  value={pricingForm.workerDailyPassInr}
                  onChange={(e) => setPricingForm({ ...pricingForm, workerDailyPassInr: Number(e.target.value) })}
                  className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold"
                />
              </label>

              <label className="space-y-1 block">
                <span className="font-bold text-slate-700">Priority Visibility Boost (INR)</span>
                <input
                  type="number"
                  min={0}
                  max={500}
                  value={pricingForm.workerPriorityBoostInr}
                  onChange={(e) => setPricingForm({ ...pricingForm, workerPriorityBoostInr: Number(e.target.value) })}
                  className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold"
                />
              </label>

              <label className="space-y-1 block">
                <span className="font-bold text-slate-700">Kalaa Bazaar Fee (%)</span>
                <input
                  type="number"
                  min={0}
                  max={15}
                  step={0.5}
                  value={pricingForm.artisanBazaarFeePercent}
                  onChange={(e) => setPricingForm({ ...pricingForm, artisanBazaarFeePercent: Number(e.target.value) })}
                  className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold"
                />
              </label>
            </div>

            <button
              type="submit"
              disabled={isSavingPricing}
              className="px-5 py-2.5 bg-[#0B2447] hover:bg-slate-900 text-white rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Save size={14} />
              <span>{isSavingPricing ? 'Saving...' : 'Save Platform Pricing'}</span>
            </button>
          </form>
        )}

        {/* =========================================================
            TAB 3: AUDIT LOG HISTORY
           ========================================================= */}
        {activeTab === 'audit_log' && (
          <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-sm space-y-4 animate-in fade-in duration-200">
            <div>
              <h3 className="text-base font-black text-slate-900 uppercase tracking-tight">
                Verification Decisions Audit Trail
              </h3>
              <p className="text-xs text-slate-500 font-medium">
                Server-recorded audit trail of reviewer decisions and reason notes.
              </p>
            </div>

            <div className="space-y-2.5">
              {submissions.flatMap(s => (s.auditTrail || []).map((a: any, i: number) => ({ ...a, subId: s.id, workerName: s.workerName, key: `${s.id}-${i}` }))).map((log: any) => (
                <div key={log.key} className="p-3 bg-slate-50 rounded-2xl border border-slate-200 text-xs flex items-start justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <span className="font-black text-slate-900">{log.action}</span>
                      <span className="text-[10px] text-slate-500 font-mono">#{log.subId}</span>
                    </div>
                    <p className="text-[11px] text-slate-600">{log.details}</p>
                    <span className="text-[10px] text-teal-700 font-bold">By: {log.performedBy}</span>
                  </div>
                  <span className="text-[10px] text-slate-400 font-mono whitespace-nowrap">
                    {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

      </div>

      {/* =========================================================
          INSPECTION & REVIEW MODAL (Detailed Side-by-Side Review)
         ========================================================= */}
      {selectedSubmission && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-slate-200 flex flex-col">
            {/* Modal Header */}
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-900 text-white rounded-t-3xl">
              <div>
                <span className="text-[10px] font-black uppercase text-teal-400 tracking-wider">
                  Submission Verification Dossier
                </span>
                <h3 className="text-base font-black text-white mt-0.5">
                  {selectedSubmission.workerName} • Ref #{selectedSubmission.id}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedSubmission(null);
                  setReviewAction(null);
                }}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer transition-all"
              >
                <X size={16} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 space-y-4 flex-1">
              {/* Claims vs AI Suggestion Side-by-Side */}
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl">
                  <span className="text-[10px] font-black uppercase text-slate-500 block">Worker Claim</span>
                  <h4 className="text-sm font-black text-slate-900 mt-0.5">{selectedSubmission.claimedCategory}</h4>
                  <p className="text-[11px] text-slate-600 mt-1">{selectedSubmission.claimedSpecialisation}</p>
                </div>

                <div className="p-3 bg-teal-50 border border-teal-200 rounded-2xl">
                  <span className="text-[10px] font-black uppercase text-teal-700 block">AI Suggestion</span>
                  <h4 className="text-sm font-black text-teal-950 mt-0.5">
                    {selectedSubmission.aiAnalysis?.suggestedPrimaryCategory || selectedSubmission.claimedCategory}
                  </h4>
                  <span className="text-[10px] font-bold text-teal-800 bg-teal-100 px-2 py-0.5 rounded-full inline-block mt-1">
                    Confidence: {selectedSubmission.aiAnalysis?.evidenceConfidence || 'Moderate'}
                  </span>
                </div>
              </div>

              {/* Submitted Photos & Media Gallery */}
              <div className="space-y-2">
                <span className="text-[11px] font-black uppercase text-slate-700 tracking-wider block">
                  Attached Practical Work Evidence ({selectedSubmission.evidenceItems?.length || 0}):
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {(selectedSubmission.evidenceItems || []).map((ev: any, idx: number) => (
                    <div key={idx} className="rounded-2xl overflow-hidden border border-slate-200 bg-slate-900 aspect-video relative group">
                      <img
                        src={ev.secureStoragePath}
                        alt="Submitted evidence"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute bottom-0 inset-x-0 p-2 bg-gradient-to-t from-black/90 to-transparent text-white text-[10px]">
                        <span className="font-bold capitalize">
                          {ev.captureSource === 'live_camera' ? 'Live Camera Geotag' : ev.evidenceType}
                        </span>
                        {ev.geotag && (
                          <p className="truncate text-[9px] font-mono text-amber-300">
                            {ev.geotag.lat?.toFixed(5)}, {ev.geotag.lng?.toFixed(5)} • {ev.geotag.siteName}
                          </p>
                        )}
                        <p className="truncate text-[9px] text-slate-300">{ev.description}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* AI Authenticity & Geotag Forensic Audit */}
              {selectedSubmission.aiAnalysis?.authenticityReport && (
                <div
                  className={`p-4 rounded-2xl border space-y-2 text-xs ${
                    selectedSubmission.aiAnalysis.authenticityReport.isSafeAndVerified
                      ? 'bg-emerald-50 border-emerald-200'
                      : 'bg-rose-50 border-rose-200'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-black uppercase text-[10px] text-slate-800">
                      AI Anti-Fake & Geotag Audit
                    </span>
                    <span
                      className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full ${
                        selectedSubmission.aiAnalysis.authenticityReport.isSafeAndVerified
                          ? 'bg-emerald-600 text-white'
                          : 'bg-rose-600 text-white'
                      }`}
                    >
                      {selectedSubmission.aiAnalysis.authenticityReport.authenticityStatus?.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-700 font-medium">
                    {selectedSubmission.aiAnalysis.authenticityReport.verdictSummary}
                  </p>
                  <p className="text-[11px] text-slate-600">
                    <strong>Geotag Forensics:</strong>{' '}
                    {selectedSubmission.aiAnalysis.authenticityReport.geotagForensicExplanation}
                  </p>
                </div>
              )}

              {/* AI Diagnostics Summary */}
              {selectedSubmission.aiAnalysis && (
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-2 text-xs">
                  <span className="font-black uppercase text-[10px] text-slate-600 block">AI Multimodal Observation:</span>
                  <p className="text-slate-700 font-medium leading-relaxed">
                    {selectedSubmission.aiAnalysis.visibleEvidence}
                  </p>
                  <div className="text-[11px] text-slate-500 pt-1">
                    <strong>Uncertainty Notes:</strong> {selectedSubmission.aiAnalysis.uncertaintyNotes}
                  </div>
                </div>
              )}

              {/* Assessment Score */}
              {selectedSubmission.assessmentResult && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center justify-between text-xs">
                  <div>
                    <span className="text-[10px] font-black uppercase text-emerald-800 block">Category Knowledge Assessment</span>
                    <span className="font-bold text-emerald-950">
                      Score: {selectedSubmission.assessmentResult.correctAnswers} / {selectedSubmission.assessmentResult.totalQuestions} ({selectedSubmission.assessmentResult.scorePercentage}%)
                    </span>
                  </div>
                  <CheckCircle2 size={20} className="text-emerald-600" />
                </div>
              )}

              {/* Action Decision Form */}
              <div className="p-4 bg-slate-100 rounded-2xl space-y-3">
                <span className="text-xs font-black uppercase text-slate-700 block">
                  Reviewer Decision & Mandatory Audit Reason:
                </span>

                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setReviewAction('approve')}
                    className={`py-2 px-3 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1 transition-all cursor-pointer ${
                      reviewAction === 'approve'
                        ? 'bg-emerald-600 text-white shadow-md'
                        : 'bg-white border border-slate-300 text-slate-700 hover:bg-emerald-50'
                    }`}
                  >
                    <CheckCircle2 size={14} />
                    <span>Approve</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setReviewAction('request_more')}
                    className={`py-2 px-3 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1 transition-all cursor-pointer ${
                      reviewAction === 'request_more'
                        ? 'bg-amber-600 text-white shadow-md'
                        : 'bg-white border border-slate-300 text-slate-700 hover:bg-amber-50'
                    }`}
                  >
                    <Clock size={14} />
                    <span>Request Docs</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setReviewAction('reject')}
                    className={`py-2 px-3 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1 transition-all cursor-pointer ${
                      reviewAction === 'reject'
                        ? 'bg-rose-600 text-white shadow-md'
                        : 'bg-white border border-slate-300 text-slate-700 hover:bg-rose-50'
                    }`}
                  >
                    <XCircle size={14} />
                    <span>Reject</span>
                  </button>
                </div>

                <textarea
                  value={reviewNotes}
                  onChange={(e) => setReviewNotes(e.target.value)}
                  rows={2}
                  placeholder="Record mandatory verification reasons (e.g. Verified panel wiring alignment, valid ITI certificate, or unclear photo needing retake)..."
                  className="w-full p-2.5 bg-white border border-slate-300 rounded-xl text-xs outline-none focus:border-slate-800"
                />

                <button
                  type="button"
                  disabled={!reviewAction || isSubmittingReview}
                  onClick={handleExecuteReview}
                  className={`w-full py-3 rounded-xl text-xs font-black uppercase tracking-wider text-white shadow-md flex items-center justify-center gap-2 cursor-pointer ${
                    reviewAction ? 'bg-slate-900 hover:bg-black' : 'bg-slate-300 cursor-not-allowed shadow-none'
                  }`}
                >
                  <Award size={15} />
                  <span>Save Official Review Decision</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default AdminSkillVerificationDashboard;
