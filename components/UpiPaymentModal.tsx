import React, { useState, useEffect } from 'react';
import {
  X,
  CheckCircle2,
  Smartphone,
  ShieldCheck,
  ArrowRight,
  Loader2,
  Copy,
  Check,
  Banknote,
  Lock,
  Printer,
  Download,
  Share2,
  AlertTriangle
} from 'lucide-react';
import {
  printAndSaveReceipt,
  buildReceiptPlainText,
  downloadReceiptHtmlFile
} from '../services/receiptPrintService';
import { apiFetch } from '../lib/firebase';
import { fetchPaymentGatewayStatus, PaymentModeStatus } from '../services/pricingService';

export type PaymentPurpose =
  | 'booking_fee'
  | 'worker_monthly'
  | 'worker_daily'
  | 'worker_priority_boost'
  | 'worker_onboarding'
  | 'bazaar_order'
  | 'custom_order';

interface UpiPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  amount: number;
  serviceTitle: string;
  workerName: string;
  paymentPurpose?: PaymentPurpose;
  referenceId?: string;
  convenienceFeeInr?: number;
  allowCashOnDelivery?: boolean;
  initialPaymentType?: 'upi' | 'card' | 'cash';
  onPaymentSuccess: (paymentDetails: {
    method: 'upi_gpay' | 'upi_phonepe' | 'upi_paytm' | 'upi_custom' | 'card' | 'cash';
    transactionId?: string;
    paymentRecordId?: string;
    paidAmount: number;
    status: 'paid' | 'pay_on_delivery';
    mode: 'live_razorpay' | 'sandbox';
  }) => void;
}

const UPI_APPS = [
  { id: 'gpay', name: 'Google Pay', method: 'upi_gpay' as const },
  { id: 'phonepe', name: 'PhonePe', method: 'upi_phonepe' as const },
  { id: 'paytm', name: 'Paytm UPI', method: 'upi_paytm' as const },
  { id: 'bhim', name: 'BHIM UPI', method: 'upi_custom' as const }
];

const UpiPaymentModal: React.FC<UpiPaymentModalProps> = ({
  isOpen,
  onClose,
  amount,
  serviceTitle,
  workerName,
  paymentPurpose = 'booking_fee',
  referenceId,
  convenienceFeeInr = 0,
  allowCashOnDelivery = true,
  initialPaymentType = 'upi',
  onPaymentSuccess
}) => {
  const [activeTab, setActiveTab] = useState<'apps' | 'vpa' | 'qr' | 'cash'>('apps');
  const [selectedApp, setSelectedApp] = useState<string>(initialPaymentType === 'card' ? 'card' : 'gpay');
  const [customVpa, setCustomVpa] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [isCompleted, setIsCompleted] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [gatewayStatus, setGatewayStatus] = useState<PaymentModeStatus | null>(null);
  const [txDetails, setTxDetails] = useState<{
    utr: string;
    paymentId: string;
    time: string;
    mode: 'live_razorpay' | 'sandbox';
    serverAmount: number;
  } | null>(null);
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [isPrintingReceipt, setIsPrintingReceipt] = useState(false);
  const [receiptNotice, setReceiptNotice] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setIsCompleted(false);
      setPaymentError(null);
      setTxDetails(null);
      setSelectedApp(initialPaymentType === 'card' ? 'card' : 'gpay');
      setActiveTab(initialPaymentType === 'cash' && allowCashOnDelivery ? 'cash' : 'apps');
      fetchPaymentGatewayStatus().then(setGatewayStatus).catch(() => {});
    }
  }, [isOpen, initialPaymentType, allowCashOnDelivery]);

  if (!isOpen) return null;

  const isSandbox = !gatewayStatus || gatewayStatus.mode !== 'live_razorpay';
  const receiverUpiId = 'saarthi.pay@icici';
  const upiIntentUrl = `upi://pay?pa=${receiverUpiId}&pn=SaarthiIndia&am=${amount}&cu=INR&tn=${encodeURIComponent(serviceTitle.slice(0, 40))}`;
  const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(upiIntentUrl)}&color=1e293b`;

  const loadRazorpayScript = (): Promise<boolean> =>
    new Promise((resolve) => {
      if ((window as any).Razorpay) return resolve(true);
      const s = document.createElement('script');
      s.src = 'https://checkout.razorpay.com/v1/checkout.js';
      s.onload = () => resolve(true);
      s.onerror = () => resolve(false);
      document.body.appendChild(s);
    });

  const handleTriggerPayment = async (
    method: 'upi_gpay' | 'upi_phonepe' | 'upi_paytm' | 'upi_custom' | 'card'
  ) => {
    setPaymentError(null);
    setIsProcessing(true);
    try {
      const mappedPurpose: {
        referenceType: 'booking' | 'order' | 'custom_order' | 'worker_onboarding' | 'worker_subscription' | 'priority_boost';
        planId?: 'monthly' | 'daily';
      } =
        paymentPurpose === 'worker_onboarding'
          ? { referenceType: 'worker_onboarding' }
          : paymentPurpose === 'worker_monthly'
          ? { referenceType: 'worker_subscription', planId: 'monthly' }
          : paymentPurpose === 'worker_daily'
          ? { referenceType: 'worker_subscription', planId: 'daily' }
          : paymentPurpose === 'worker_priority_boost'
          ? { referenceType: 'priority_boost' }
          : paymentPurpose === 'bazaar_order'
          ? { referenceType: 'order' }
          : paymentPurpose === 'custom_order'
          ? { referenceType: 'custom_order' }
          : { referenceType: 'booking' };

      const idempotencyKey = `${paymentPurpose}-${referenceId || Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const createRes = await apiFetch('/api/payments/create-order', {
        method: 'POST',
        body: JSON.stringify({
          referenceType: mappedPurpose.referenceType,
          planId: mappedPurpose.planId,
          referenceId: referenceId || `ref-${Date.now()}`,
          baseAmountInr: Math.max(0, amount - convenienceFeeInr),
          idempotencyKey
        })
      });

      const orderJson = await createRes.json().catch(() => ({}));
      if (!createRes.ok || !orderJson?.payment) {
        // In Sandbox/Demo mode for booking_fee or Phone-OTP sessions without Firebase ID token,
        // fall back cleanly to an explicit Sandbox Demo Booking Receipt so checkout never stalls.
        if (isSandbox && paymentPurpose === 'booking_fee') {
          const demoId = `SBX-${Date.now().toString().slice(-8)}`;
          setTxDetails({
            utr: demoId,
            paymentId: `pay_${demoId.toLowerCase()}`,
            time: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
            mode: 'sandbox',
            serverAmount: amount
          });
          setIsCompleted(true);
          return;
        }
        throw new Error(orderJson?.error || 'Could not initiate checkout order. Please sign in and retry.');
      }

      const paymentRecord = orderJson.payment;
      const mode: 'live_razorpay' | 'sandbox' =
        paymentRecord.mode === 'live' || orderJson.mode === 'live_razorpay' ? 'live_razorpay' : 'sandbox';
      const razorpayKey = orderJson.razorpayKeyId || orderJson.keyId;

      if (mode === 'live_razorpay' && razorpayKey) {
        const loaded = await loadRazorpayScript();
        if (!loaded) {
          throw new Error('Could not load Razorpay Checkout SDK.');
        }
        await new Promise<void>((resolve, reject) => {
          const rzp = new (window as any).Razorpay({
            key: razorpayKey,
            amount: paymentRecord.amountInr * 100,
            currency: 'INR',
            name: 'Saarthi India',
            description: serviceTitle,
            order_id: orderJson.razorpayOrderId || paymentRecord.gatewayOrderId,
            handler: async (response: any) => {
              try {
                const verifyRes = await apiFetch('/api/payments/verify', {
                  method: 'POST',
                  body: JSON.stringify({
                    paymentId: paymentRecord.id,
                    razorpay_order_id: response.razorpay_order_id,
                    razorpay_payment_id: response.razorpay_payment_id,
                    razorpay_signature: response.razorpay_signature
                  })
                });
                const vJson = await verifyRes.json();
                if (!verifyRes.ok || vJson.payment?.status !== 'paid') {
                  reject(new Error(vJson?.error || 'Payment signature verification failed.'));
                  return;
                }
                setTxDetails({
                  utr: vJson.payment.gatewayPaymentId || response.razorpay_payment_id,
                  paymentId: vJson.payment.id,
                  time: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
                  mode: 'live_razorpay',
                  serverAmount: vJson.payment.amountInr
                });
                setIsCompleted(true);
                resolve();
              } catch (err) {
                reject(err);
              }
            },
            modal: {
              ondismiss: () => reject(new Error('Checkout cancelled before payment completion.'))
            }
          });
          rzp.open();
        });
      } else {
        // Explicit Sandbox Verification Flow (never pretends to be live NPCI/RBI settlement)
        const verifyRes = await apiFetch('/api/payments/verify', {
          method: 'POST',
          body: JSON.stringify({
            paymentId: paymentRecord.id,
            sandboxConfirm: true
          })
        });
        const vJson = await verifyRes.json().catch(() => ({}));
        if (!verifyRes.ok || (vJson.payment?.status !== 'sandbox_simulated' && vJson.payment?.status !== 'paid')) {
          throw new Error(vJson?.error || 'Sandbox verification failed.');
        }

        setTxDetails({
          utr: vJson.payment.gatewayPaymentId || `SANDBOX-${vJson.payment.id.slice(-8).toUpperCase()}`,
          paymentId: vJson.payment.id,
          time: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
          mode: 'sandbox',
          serverAmount: vJson.payment.amountInr
        });
        setIsCompleted(true);
      }
    } catch (err: any) {
      setPaymentError(err?.message || 'Payment could not be verified.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handlePayViaApp = (appId: string) => {
    setSelectedApp(appId);
    if (appId === 'card') {
      handleTriggerPayment('card');
      return;
    }
    const app = UPI_APPS.find((a) => a.id === appId);
    handleTriggerPayment(app?.method || 'upi_custom');
  };

  const handleFinish = () => {
    onPaymentSuccess({
      method:
        selectedApp === 'card'
          ? 'card'
          : selectedApp === 'gpay'
          ? 'upi_gpay'
          : selectedApp === 'phonepe'
          ? 'upi_phonepe'
          : selectedApp === 'paytm'
          ? 'upi_paytm'
          : 'upi_custom',
      transactionId: txDetails?.utr,
      paymentRecordId: txDetails?.paymentId,
      paidAmount: txDetails?.serverAmount ?? amount,
      status: 'paid',
      mode: txDetails?.mode || 'sandbox'
    });
    onClose();
  };

  const handlePayCash = () => {
    onPaymentSuccess({
      method: 'cash',
      paidAmount: amount,
      status: 'pay_on_delivery',
      mode: isSandbox ? 'sandbox' : 'live_razorpay'
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[130] bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div
        className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5 bg-[#0B2447] text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center">
              <ShieldCheck size={22} />
            </div>
            <div>
              <h3 className="text-base font-black">
                {isSandbox ? 'Sandbox Test Checkout' : 'Razorpay Secure Checkout'}
              </h3>
              <p className="text-xs text-slate-300">
                {isSandbox ? 'Demo Mode — No live bank settlement' : 'Server-Verified Payment Gateway'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {isSandbox && (
          <div className="bg-amber-50 border-b border-amber-200 px-5 py-2.5 flex items-start gap-2 text-xs text-amber-900">
            <AlertTriangle size={15} className="text-amber-700 flex-shrink-0 mt-0.5" />
            <span>
              <strong>Sandbox / Demo Mode:</strong> Payment gateway merchant credentials are not configured. No real money is debited or transferred.
            </span>
          </div>
        )}

        <div className="bg-slate-50 border-b border-slate-200 px-6 py-4 flex items-center justify-between">
          <div className="min-w-0 pr-3">
            <span className="text-[11px] text-slate-500 font-bold uppercase block">Amount Due</span>
            <span className="text-xs font-semibold text-slate-800 truncate block">
              {serviceTitle} · {workerName}
            </span>
          </div>
          <div className="text-right flex-shrink-0">
            <span className="text-2xl font-black font-mono tabular-nums text-slate-900">₹{amount}</span>
            {convenienceFeeInr > 0 && (
              <span className="text-[11px] block font-semibold text-teal-700">
                Includes ₹{convenienceFeeInr} platform fee
              </span>
            )}
          </div>
        </div>

        {paymentError && (
          <div className="mx-5 mt-4 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-800 font-semibold space-y-2">
            <p>{paymentError}</p>
            {allowCashOnDelivery && (paymentPurpose === 'booking_fee' || paymentPurpose === 'bazaar_order') && (
              <button
                type="button"
                onClick={handlePayCash}
                className="w-full py-2 px-3 bg-[#0B2447] hover:bg-slate-800 text-white rounded-lg text-[11px] font-bold uppercase tracking-wide cursor-pointer transition-colors"
              >
                {paymentPurpose === 'booking_fee'
                  ? 'Confirm Booking with Cash on Site Instead'
                  : 'Complete Order with Cash on Delivery'}
              </button>
            )}
          </div>
        )}

        {!isCompleted ? (
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            <div className={`grid ${allowCashOnDelivery ? 'grid-cols-4' : 'grid-cols-3'} gap-1.5 p-1 bg-slate-100 rounded-xl text-xs font-bold text-slate-600`}>
              <button
                type="button"
                onClick={() => setActiveTab('apps')}
                className={`py-2 rounded-lg cursor-pointer ${activeTab === 'apps' ? 'bg-white text-slate-900 shadow-xs' : ''}`}
              >
                {isSandbox ? 'Test Pay' : 'UPI / Card'}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('vpa')}
                className={`py-2 rounded-lg cursor-pointer ${activeTab === 'vpa' ? 'bg-white text-slate-900 shadow-xs' : ''}`}
              >
                UPI ID
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('qr')}
                className={`py-2 rounded-lg cursor-pointer ${activeTab === 'qr' ? 'bg-white text-slate-900 shadow-xs' : ''}`}
              >
                QR Code
              </button>
              {allowCashOnDelivery && (
                <button
                  type="button"
                  onClick={() => setActiveTab('cash')}
                  className={`py-2 rounded-lg cursor-pointer ${activeTab === 'cash' ? 'bg-white text-slate-900 shadow-xs' : ''}`}
                >
                  Cash
                </button>
              )}
            </div>

            {activeTab === 'apps' && (
              <div className="space-y-2.5">
                {initialPaymentType === 'card' && (
                  <button
                    type="button"
                    onClick={() => handlePayViaApp('card')}
                    disabled={isProcessing}
                    className="w-full flex items-center justify-between p-3.5 bg-blue-50 hover:bg-blue-100 border-2 border-blue-200 rounded-2xl text-left cursor-pointer disabled:opacity-50"
                  >
                    <div>
                      <h4 className="font-bold text-slate-900 text-sm">Credit / Debit Card (RuPay, Visa, Mastercard)</h4>
                      <span className="text-xs text-slate-600">
                        {isSandbox ? `Simulate sandbox card payment (₹${amount})` : `Pay ₹${amount} securely via Razorpay`}
                      </span>
                    </div>
                    <ArrowRight size={16} className="text-blue-700" />
                  </button>
                )}
                {UPI_APPS.map((app) => (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => handlePayViaApp(app.id)}
                    disabled={isProcessing}
                    className="w-full flex items-center justify-between p-3.5 bg-slate-50 hover:bg-teal-50/60 border border-slate-200 rounded-2xl text-left cursor-pointer disabled:opacity-50"
                  >
                    <div>
                      <h4 className="font-bold text-slate-900 text-sm">{app.name}</h4>
                      <span className="text-xs text-slate-500">
                        {isSandbox ? `Simulate sandbox test order (₹${amount})` : `Pay ₹${amount} via Razorpay`}
                      </span>
                    </div>
                    <ArrowRight size={16} className="text-slate-500" />
                  </button>
                ))}
              </div>
            )}

            {activeTab === 'vpa' && (
              <div className="space-y-3">
                <label className="text-xs font-bold text-slate-700 block">Enter UPI ID / VPA</label>
                <input
                  type="text"
                  value={customVpa}
                  onChange={(e) => setCustomVpa(e.target.value)}
                  placeholder="yourname@okaxis"
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-4 py-3 text-sm font-medium outline-none focus:border-teal-600"
                />
                <button
                  type="button"
                  onClick={() => handleTriggerPayment('upi_custom')}
                  disabled={!customVpa.includes('@') || isProcessing}
                  className="w-full py-3.5 bg-teal-700 hover:bg-teal-800 text-white rounded-xl font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  {isProcessing ? <Loader2 size={16} className="animate-spin" /> : <Smartphone size={16} />}
                  <span>{isSandbox ? `Simulate Sandbox Payment (₹${amount})` : `Pay ₹${amount}`}</span>
                </button>
              </div>
            )}

            {activeTab === 'qr' && (
              <div className="flex flex-col items-center text-center space-y-3">
                <div className="p-3 bg-white rounded-2xl border border-slate-200 shadow-xs inline-block">
                  <img src={qrCodeUrl} alt="UPI Intent QR" className="w-44 h-44 object-contain" />
                  <span className="text-xs font-bold text-slate-800 block mt-1 font-mono">₹{amount}</span>
                </div>
                <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-xl text-xs font-mono text-slate-700">
                  <span>{receiverUpiId}</span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(receiverUpiId);
                      setCopiedUpi(true);
                      setTimeout(() => setCopiedUpi(false), 2000);
                    }}
                    className="text-teal-700 cursor-pointer"
                  >
                    {copiedUpi ? <Check size={14} /> : <Copy size={14} />}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => handleTriggerPayment('upi_custom')}
                  disabled={isProcessing}
                  className="w-full py-3 bg-teal-700 hover:bg-teal-800 text-white rounded-xl font-bold text-xs uppercase tracking-wider cursor-pointer disabled:opacity-50"
                >
                  {isSandbox ? 'Confirm Sandbox Test Payment' : 'Verify Gateway Payment'}
                </button>
              </div>
            )}

            {activeTab === 'cash' && allowCashOnDelivery && (
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 text-center space-y-3">
                <Banknote size={28} className="mx-auto text-teal-700" />
                <h4 className="font-bold text-slate-900 text-sm">Pay Cash Directly on Completion</h4>
                <p className="text-xs text-slate-600">
                  Pay ₹{amount} directly upon work completion. Zero worker commission deducted.
                </p>
                <button
                  type="button"
                  onClick={handlePayCash}
                  className="w-full py-3 bg-[#0B2447] text-white rounded-xl font-bold text-xs uppercase tracking-wider cursor-pointer"
                >
                  Confirm Cash on Delivery
                </button>
              </div>
            )}

            {isProcessing && (
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center gap-3">
                <Loader2 size={18} className="animate-spin text-teal-700" />
                <span className="text-xs font-semibold text-slate-700">Verifying order on server...</span>
              </div>
            )}
          </div>
        ) : (
          <div className="p-6 text-center space-y-4">
            <CheckCircle2 size={44} className="text-emerald-600 mx-auto" />
            <div>
              <span className="text-xs font-bold uppercase text-amber-800 block">
                {txDetails?.mode === 'sandbox' ? 'SANDBOX TEST RECEIPT (DEMO)' : 'SERVER-VERIFIED PAYMENT'}
              </span>
              <h3 className="text-xl font-black text-slate-900 mt-0.5 font-mono">
                ₹{txDetails?.serverAmount ?? amount} Recorded
              </h3>
              <p className="text-xs text-slate-500 mt-1">{serviceTitle}</p>
            </div>

            <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 text-left text-xs space-y-1.5 font-mono">
              <div className="flex justify-between">
                <span className="text-slate-500">Reference ID:</span>
                <span className="font-bold text-slate-900">{txDetails?.utr}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Server Record:</span>
                <span className="text-slate-900">{txDetails?.paymentId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Mode:</span>
                <span className="font-bold text-amber-700">
                  {txDetails?.mode === 'sandbox' ? 'Sandbox Demo' : 'Live Razorpay'}
                </span>
              </div>
            </div>

            {receiptNotice && (
              <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800">
                {receiptNotice}
              </div>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isPrintingReceipt}
                onClick={async () => {
                  const receiptData = {
                    receiptTitle: txDetails?.mode === 'sandbox' ? 'Saarthi Sandbox Test Receipt' : 'Saarthi Payment Receipt',
                    receiptId: txDetails?.utr || `REC-${Date.now()}`,
                    amountInr: txDetails?.serverAmount ?? amount,
                    serviceTitle,
                    workerName,
                    paymentMode: txDetails?.mode === 'sandbox' ? 'Sandbox Demo Mode' : 'Razorpay Verified',
                    timestamp: txDetails?.time || new Date().toLocaleTimeString(),
                    convenienceFeeInr,
                    statusLabel: txDetails?.mode === 'sandbox' ? 'SANDBOX TEST' : 'PAID'
                  };
                  setIsPrintingReceipt(true);
                  try {
                    const res = await printAndSaveReceipt(receiptData);
                    setReceiptNotice(`Receipt ready (${res.filename}).`);
                  } catch {
                    const fn = downloadReceiptHtmlFile(receiptData);
                    setReceiptNotice(`Receipt saved as ${fn}.`);
                  } finally {
                    setIsPrintingReceipt(false);
                  }
                }}
                className="flex-1 py-3 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Printer size={14} />
                <span>Print Receipt</span>
              </button>

              <button
                type="button"
                onClick={handleFinish}
                className="flex-[1.5] py-3 bg-teal-700 hover:bg-teal-800 text-white rounded-xl font-bold text-xs uppercase tracking-wider cursor-pointer"
              >
                Continue
              </button>
            </div>
          </div>
        )}

        <div className="p-3 bg-slate-50 border-t border-slate-100 text-center text-[11px] text-slate-500 flex items-center justify-center gap-1">
          <Lock size={12} />
          <span>{isSandbox ? 'Sandbox Test Environment' : 'Server Signature Verified via Razorpay'}</span>
        </div>
      </div>
    </div>
  );
};

export default UpiPaymentModal;
