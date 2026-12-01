import React, { useEffect, useState } from 'react';
import {
  Sparkles,
  Plus,
  CheckCircle2,
  Clock,
  AlertTriangle,
  IndianRupee,
  RefreshCw,
  Send
} from 'lucide-react';
import { apiFetch } from '../../lib/firebase';
import { organizeCustomOrderAI } from '../../services/geminiService';
import UpiPaymentModal from '../UpiPaymentModal';

interface ArtisanOption {
  uid: string;
  artisanName: string;
  workshopName: string;
  city: string;
  craftCategories: string[];
  acceptsCustomOrders: boolean;
}

interface CustomOrderItem {
  id: string;
  customerUid: string;
  customerName: string;
  artisanUid: string;
  artisanName: string;
  title: string;
  category: string;
  requirementsSummary: string;
  dimensions?: string;
  colors?: string;
  materialPreference?: string;
  quantity: number;
  budgetMax?: number;
  desiredDeadline?: string;
  quotedPrice?: number;
  quotedLeadDays?: number;
  artisanNotes?: string;
  paymentStatus: string;
  status: string;
  history: Array<{ status: string; actorUid: string; note: string; timestamp: string }>;
  createdAt: string;
}

interface CustomOrderStudioProps {
  artisans: ArtisanOption[];
  currentUserUid?: string;
  isAuthenticated: boolean;
  onRequireLogin: () => void;
  preselectedArtisanUid?: string;
  preselectedTitle?: string;
}

const CUSTOM_ORDER_TRACKING_STEPS = [
  { key: 'confirmed', label: 'Confirmed', statuses: ['accepted', 'awaiting_payment', 'in_production', 'ready', 'dispatched', 'delivered', 'completed'] },
  { key: 'crafting', label: 'Crafting', statuses: ['in_production', 'ready', 'dispatched', 'delivered', 'completed'] },
  { key: 'dispatched', label: 'Dispatched', statuses: ['dispatched', 'delivered', 'completed'] },
  { key: 'delivered', label: 'Delivered', statuses: ['delivered', 'completed'] }
] as const;

function getCustomOrderStageIndex(status: string): number {
  if (status === 'delivered' || status === 'completed') return 3;
  if (status === 'dispatched') return 2;
  if (status === 'in_production' || status === 'ready') return 1;
  if (status === 'accepted' || status === 'awaiting_payment') return 0;
  return -1;
}

const CustomOrderStudio: React.FC<CustomOrderStudioProps> = ({
  artisans,
  currentUserUid,
  isAuthenticated,
  onRequireLogin,
  preselectedArtisanUid,
  preselectedTitle
}) => {
  const [orders, setOrders] = useState<CustomOrderItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Request Form
  const [rawPrompt, setRawPrompt] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [artisanUid, setArtisanUid] = useState(preselectedArtisanUid || artisans[0]?.uid || '');
  const [title, setTitle] = useState(preselectedTitle || '');
  const [category, setCategory] = useState('Custom Commissions');
  const [dimensions, setDimensions] = useState('');
  const [colors, setColors] = useState('');
  const [materialPreference, setMaterialPreference] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [budgetMax, setBudgetMax] = useState('2500');
  const [desiredDeadline, setDesiredDeadline] = useState('10 days');
  const [requirementsSummary, setRequirementsSummary] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Artisan quote input per order
  const [quoteInputs, setQuoteInputs] = useState<Record<string, { price: string; days: string; note: string }>>({});
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);

  // Payment modal for accepted custom order
  const [payingOrder, setPayingOrder] = useState<CustomOrderItem | null>(null);

  useEffect(() => {
    if (preselectedArtisanUid) setArtisanUid(preselectedArtisanUid);
    if (preselectedTitle) setTitle(`Custom: ${preselectedTitle}`);
  }, [preselectedArtisanUid, preselectedTitle]);

  useEffect(() => {
    if (!artisanUid && artisans.length > 0) {
      setArtisanUid(artisans[0].uid);
    }
  }, [artisans, artisanUid]);

  const loadCustomOrders = async (silent = false) => {
    if (!isAuthenticated) {
      setOrders([]);
      return;
    }
    if (!silent) setLoading(true);
    try {
      const res = await apiFetch('/api/bazaar/custom-orders/my');
      const data = await res.json();
      if (res.ok && Array.isArray(data.customOrders)) {
        setOrders(data.customOrders);
      }
    } catch {
      // non-fatal
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    loadCustomOrders();
  }, [isAuthenticated, currentUserUid]);

  // Real-time background polling for active custom orders every 10s
  useEffect(() => {
    if (!isAuthenticated) return;
    const hasActiveOrders = orders.some(
      (o) => !['completed', 'cancelled'].includes(o.status)
    );
    if (!hasActiveOrders) return;
    const timer = setInterval(() => {
      loadCustomOrders(true);
    }, 10000);
    return () => clearInterval(timer);
  }, [isAuthenticated, orders]);

  const handleOrganizeSpec = async () => {
    if (!rawPrompt.trim()) return;
    setAiBusy(true);
    setError(null);
    try {
      const res = await organizeCustomOrderAI({ rawRequest: rawPrompt, category });
      const org = res?.organized;
      if (org) {
        if (org.structuredTitle && !title) setTitle(org.structuredTitle);
        if (org.dimensions) setDimensions(org.dimensions);
        if (org.colors) setColors(org.colors);
        if (org.materialPreference) setMaterialPreference(org.materialPreference);
        if (org.timelineConstraint) setDesiredDeadline(org.timelineConstraint);
        setRequirementsSummary(rawPrompt);
      }
    } catch {
      setRequirementsSummary(rawPrompt);
    } finally {
      setAiBusy(false);
    }
  };

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      onRequireLogin();
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await apiFetch('/api/bazaar/custom-orders', {
        method: 'POST',
        body: JSON.stringify({
          artisanUid,
          title,
          category,
          requirementsSummary: requirementsSummary || rawPrompt || title,
          dimensions,
          colors,
          materialPreference,
          quantity: Number(quantity) || 1,
          budgetMax: Number(budgetMax) || undefined,
          desiredDeadline
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Could not submit custom commission.');
      }
      setOrders((prev) => [data.customOrder, ...prev]);
      setTitle('');
      setRawPrompt('');
      setRequirementsSummary('');
      setDimensions('');
      setColors('');
    } catch (err: any) {
      setError(err?.message || 'Could not create custom order.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTransition = async (
    orderId: string,
    nextStatus: string,
    extra: Record<string, any> = {}
  ) => {
    setBusyOrderId(orderId);
    setError(null);
    try {
      const res = await apiFetch(`/api/bazaar/custom-orders/${orderId}/transition`, {
        method: 'POST',
        body: JSON.stringify({ nextStatus, ...extra })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Transition not allowed.');
      }
      setOrders((prev) => prev.map((o) => (o.id === orderId ? data.customOrder : o)));
    } catch (err: any) {
      setError(err?.message || 'State transition failed.');
    } finally {
      setBusyOrderId(null);
    }
  };

  return (
    <div className="space-y-6">
      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Request Builder */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Request a Custom Commission</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Describe the dimensions, colours, or occasion you need. Verified artisans send a transparent quote before crafting starts.
          </p>
        </div>

        {/* AI Spec Organizer */}
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-semibold text-slate-700">
              Quick Spec Helper (Write naturally, AI organizes fields)
            </label>
            <button
              type="button"
              onClick={handleOrganizeSpec}
              disabled={aiBusy || !rawPrompt.trim()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {aiBusy ? 'Organizing...' : 'Structure Spec'}
            </button>
          </div>
          <textarea
            rows={2}
            value={rawPrompt}
            onChange={(e) => setRawPrompt(e.target.value)}
            placeholder="e.g., Need 12 hand-painted brass diyas 4-inch tall in antique gold finish for Diwali gifting by next Friday..."
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
          />
        </div>

        <form onSubmit={handleCreateOrder} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Choose Artisan Studio *</label>
              <select
                required
                value={artisanUid}
                onChange={(e) => setArtisanUid(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
              >
                {artisans.map((a) => (
                  <option key={a.uid} value={a.uid}>
                    {a.artisanName} — {a.city}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Custom Craft Title *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Engraved Brass Diwali Diyas (Set of 12)"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Dimensions</label>
              <input
                type="text"
                value={dimensions}
                onChange={(e) => setDimensions(e.target.value)}
                placeholder="e.g., 4 x 4 inch"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Colors / Finish</label>
              <input
                type="text"
                value={colors}
                onChange={(e) => setColors(e.target.value)}
                placeholder="e.g., Terracotta red"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Quantity</label>
              <input
                type="number"
                min={1}
                max={100}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Target Budget (₹)</label>
              <input
                type="number"
                min={100}
                value={budgetMax}
                onChange={(e) => setBudgetMax(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-xl"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Detailed Requirements *</label>
            <textarea
              required
              rows={2}
              value={requirementsSummary}
              onChange={(e) => setRequirementsSummary(e.target.value)}
              placeholder="Write exact customisation instructions, text engraving, motif style, or packaging preferences..."
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              {submitting ? 'Submitting Request...' : 'Send Commission Request'}
            </button>
          </div>
        </form>
      </div>

      {/* Track Existing Custom Orders */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900">Your Custom Orders & Quote Tracker</h3>
          <button
            type="button"
            onClick={() => loadCustomOrders(false)}
            className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
            title="Refresh custom orders"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>

        {!isAuthenticated ? (
          <div className="p-6 text-center bg-slate-50 rounded-xl border border-slate-200 space-y-2">
            <p className="text-sm font-semibold text-slate-700">Sign in to view or manage your custom craft orders.</p>
            <button
              type="button"
              onClick={onRequireLogin}
              className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold"
            >
              Sign In Now
            </button>
          </div>
        ) : loading ? (
          <p className="text-sm text-slate-500 py-4">Loading custom orders...</p>
        ) : orders.length === 0 ? (
          <p className="text-sm text-slate-500 py-4">No custom commission requests yet.</p>
        ) : (
          <div className="space-y-4">
            {orders.map((ord) => {
              const isCustomer = currentUserUid === ord.customerUid;
              const isArtisan = currentUserUid === ord.artisanUid;
              const qInput = quoteInputs[ord.id] || { price: String(ord.budgetMax || 1500), days: '7', note: '' };

              return (
                <div key={ord.id} className="border border-slate-200 rounded-xl p-4 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-mono text-slate-500">
                        {ord.id} · {ord.artisanName} · Qty {ord.quantity}
                      </p>
                      <h4 className="text-base font-bold text-slate-900">{ord.title}</h4>
                      <p className="text-xs text-slate-600 mt-1">{ord.requirementsSummary}</p>
                    </div>
                    <div className="text-right">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold uppercase tracking-wide ${
                        ord.status === 'cancelled'
                          ? 'bg-rose-50 text-rose-700'
                          : ord.status === 'delivered' || ord.status === 'completed'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-amber-50 text-amber-800'
                      }`}>
                        {!['completed', 'cancelled', 'delivered'].includes(ord.status) && (
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                        )}
                        {ord.status.replace('_', ' ')}
                      </span>
                      {ord.quotedPrice && (
                        <p className="font-mono font-bold text-emerald-700 text-sm mt-1 tabular-nums">
                          Quote: ₹{ord.quotedPrice} ({ord.quotedLeadDays || 7}d)
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Real-Time 4-Stage Custom Order Progress Stepper */}
                  {ord.status !== 'cancelled' && (
                    <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 space-y-2">
                      <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
                        <span>Live Custom Order Tracker</span>
                        <span className="text-[10px] text-slate-400">
                          {ord.status === 'requested'
                            ? 'Awaiting Artisan Quote'
                            : ord.status === 'quoted'
                            ? 'Quote Ready for Approval'
                            : ord.status === 'awaiting_payment'
                            ? 'Confirmed · Pending Escrow Payment'
                            : `Updated ${new Date(ord.history?.[ord.history.length - 1]?.timestamp || Date.now()).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`}
                        </span>
                      </div>
                      <div className="grid grid-cols-4 gap-2 relative pt-1">
                        {CUSTOM_ORDER_TRACKING_STEPS.map((stage, sIdx) => {
                          const activeStageIdx = getCustomOrderStageIndex(ord.status);
                          const isCompleted = activeStageIdx >= sIdx;
                          const isCurrent = activeStageIdx === sIdx && ord.status !== 'completed';
                          const matchingHistory = (ord.history || []).find((h) =>
                            (stage.statuses as readonly string[]).includes(h.status)
                          );
                          return (
                            <div key={stage.key} className="flex flex-col items-start gap-1">
                              <div className="w-full flex items-center gap-1.5">
                                <span
                                  className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
                                    isCompleted
                                      ? isCurrent
                                        ? 'bg-amber-600 text-white ring-2 ring-amber-200'
                                        : 'bg-emerald-600 text-white'
                                      : 'bg-slate-200 text-slate-500'
                                  }`}
                                >
                                  {isCompleted && !isCurrent ? '✓' : sIdx + 1}
                                </span>
                                <div
                                  className={`h-1 flex-1 rounded-full ${
                                    activeStageIdx > sIdx
                                      ? 'bg-emerald-500'
                                      : isCompleted
                                      ? 'bg-amber-400'
                                      : 'bg-slate-200'
                                  }`}
                                />
                              </div>
                              <span
                                className={`text-[11px] font-bold ${
                                  isCompleted ? 'text-slate-900' : 'text-slate-400'
                                }`}
                              >
                                {stage.label}
                              </span>
                              <span className="text-[10px] text-slate-400 font-mono">
                                {matchingHistory
                                  ? new Date(matchingHistory.timestamp).toLocaleTimeString('en-IN', {
                                      hour: '2-digit',
                                      minute: '2-digit'
                                    })
                                  : 'Pending'}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Role-based Valid State Machine Controls */}
                  <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="text-slate-500">
                      Payment: <strong className="text-slate-700">{ord.paymentStatus}</strong>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {isArtisan && ord.status === 'requested' && (
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="number"
                            value={qInput.price}
                            onChange={(e) =>
                              setQuoteInputs((prev) => ({
                                ...prev,
                                [ord.id]: { ...qInput, price: e.target.value }
                              }))
                            }
                            placeholder="Quote ₹"
                            className="w-24 px-2 py-1 border border-slate-200 rounded-lg font-mono"
                          />
                          <button
                            type="button"
                            disabled={busyOrderId === ord.id}
                            onClick={() =>
                              handleTransition(ord.id, 'quoted', {
                                quotedPrice: Number(qInput.price),
                                quotedLeadDays: Number(qInput.days) || 7
                              })
                            }
                            className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white font-semibold"
                          >
                            Send Quote
                          </button>
                        </div>
                      )}

                      {isCustomer && ord.status === 'quoted' && (
                        <button
                          type="button"
                          disabled={busyOrderId === ord.id}
                          onClick={() => handleTransition(ord.id, 'accepted')}
                          className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white font-semibold"
                        >
                          Accept Quote (₹{ord.quotedPrice})
                        </button>
                      )}

                      {isCustomer && (ord.status === 'accepted' || ord.status === 'awaiting_payment') && (
                        <button
                          type="button"
                          onClick={() => setPayingOrder(ord)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 text-white font-semibold"
                        >
                          <IndianRupee className="w-3.5 h-3.5" /> Pay Quote (₹{ord.quotedPrice})
                        </button>
                      )}

                      {isArtisan && ord.status === 'in_production' && (
                        <button
                          type="button"
                          disabled={busyOrderId === ord.id}
                          onClick={() => handleTransition(ord.id, 'ready')}
                          className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white font-semibold"
                        >
                          Mark Craft Ready
                        </button>
                      )}

                      {isArtisan && ord.status === 'ready' && (
                        <button
                          type="button"
                          disabled={busyOrderId === ord.id}
                          onClick={() => handleTransition(ord.id, 'dispatched')}
                          className="px-3 py-1.5 rounded-lg bg-slate-900 text-white font-semibold"
                        >
                          Mark Dispatched
                        </button>
                      )}

                      {isCustomer && ord.status === 'dispatched' && (
                        <button
                          type="button"
                          disabled={busyOrderId === ord.id}
                          onClick={() => handleTransition(ord.id, 'delivered')}
                          className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white font-semibold"
                        >
                          Confirm Delivery
                        </button>
                      )}

                      {isCustomer && ord.status === 'delivered' && (
                        <button
                          type="button"
                          disabled={busyOrderId === ord.id}
                          onClick={() => handleTransition(ord.id, 'completed')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-700 text-white font-semibold"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Complete Commission
                        </button>
                      )}

                      {['requested', 'quoted', 'accepted'].includes(ord.status) && (
                        <button
                          type="button"
                          disabled={busyOrderId === ord.id}
                          onClick={() => handleTransition(ord.id, 'cancelled')}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {payingOrder && (
        <UpiPaymentModal
          isOpen={Boolean(payingOrder)}
          onClose={() => setPayingOrder(null)}
          amount={payingOrder.quotedPrice || 1000}
          serviceTitle={`Custom Commission: ${payingOrder.title}`}
          workerName={payingOrder.artisanName}
          paymentPurpose="custom_order"
          referenceId={payingOrder.id}
          allowCashOnDelivery={false}
          onPaymentSuccess={() => {
            setPayingOrder(null);
            loadCustomOrders();
          }}
        />
      )}
    </div>
  );
};

export default CustomOrderStudio;
