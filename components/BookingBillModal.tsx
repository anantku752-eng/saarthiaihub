import React, { useState, useEffect } from 'react';
import {
  X,
  Receipt,
  CheckCircle2,
  Printer,
  Navigation,
  Wallet,
  Landmark,
  RotateCcw,
  BadgeCheck,
  ShieldCheck,
  Tag,
  Sparkles,
  AlertCircle
} from 'lucide-react';
import { BookingRecord, CustomerWalletState } from '../types';
import { processBookingRefund } from '../services/customerWalletService';
import { printAndSaveReceipt } from '../services/receiptPrintService';

interface BookingBillModalProps {
  isOpen: boolean;
  onClose: () => void;
  booking: BookingRecord | null;
  walletBalance?: number;
  onOpenTracker?: () => void;
  onRefundCompleted?: (
    updatedBooking: BookingRecord,
    walletState: CustomerWalletState,
    refundRefId: string
  ) => void;
}

const BookingBillModal: React.FC<BookingBillModalProps> = ({
  isOpen,
  onClose,
  booking,
  walletBalance = 0,
  onOpenTracker,
  onRefundCompleted
}) => {
  const [showRefundPanel, setShowRefundPanel] = useState(false);
  const [refundMethod, setRefundMethod] = useState<'saarthi_wallet' | 'bank_upi'>('saarthi_wallet');
  const [upiIdInput, setUpiIdInput] = useState('customer@okaxis');
  const [isProcessingRefund, setIsProcessingRefund] = useState(false);
  const [refundError, setRefundError] = useState<string | null>(null);
  const [printToast, setPrintToast] = useState<string | null>(null);
  const [animatedNetPaid, setAnimatedNetPaid] = useState<number>(0);

  const targetNetPaid = !booking
    ? 0
    : Boolean(booking.worker?.isVolunteer || booking.worker?.basePrice === 0 || booking.originalPrice === 0)
    ? 0
    : typeof booking.finalPrice === 'number'
    ? booking.finalPrice
    : Math.max(
        0,
        (typeof booking.bargainedPrice === 'number' ? booking.bargainedPrice : booking.originalPrice || 0) +
          (booking.safetyFee || 0) +
          (booking.tax || 0) -
          (booking.couponDiscount || 0) -
          (booking.walletUsedInr || 0)
      );

  useEffect(() => {
    if (!isOpen || !booking) {
      setAnimatedNetPaid(0);
      return;
    }
    if (targetNetPaid <= 0) {
      setAnimatedNetPaid(0);
      return;
    }
    let rafId = 0;
    const durationMs = 560;
    const startTime = performance.now();
    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      setAnimatedNetPaid(Math.round(targetNetPaid * eased));
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setAnimatedNetPaid(targetNetPaid);
      }
    };
    setAnimatedNetPaid(0);
    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [isOpen, booking?.id, targetNetPaid]);

  if (!isOpen || !booking) return null;

  const isVolunteer = Boolean(
    booking.worker?.isVolunteer ||
      booking.worker?.basePrice === 0 ||
      booking.originalPrice === 0
  );

  const invoiceId = booking.billInvoiceId || `INV-${booking.id}`;
  const originalRate = booking.originalPrice || 0;
  const hasBargainedPrice = typeof booking.bargainedPrice === 'number';
  const agreedRate = hasBargainedPrice ? (booking.bargainedPrice as number) : originalRate;
  const bargainSavings = Math.max(0, originalRate - agreedRate);
  const convenienceFee = isVolunteer ? 0 : booking.safetyFee || 0;
  const taxAmount = isVolunteer ? 0 : booking.tax || 0;
  const couponDiscount = isVolunteer ? 0 : booking.couponDiscount || 0;
  const appliedCouponCode = booking.couponCode || booking.appliedCoupon?.code || '';
  const appliedCouponDesc = booking.appliedCoupon?.description || '';
  const walletUsed = isVolunteer ? 0 : booking.walletUsedInr || 0;
  const totalCustomerSavings = isVolunteer ? 0 : bargainSavings + couponDiscount;
  const computedFinal = isVolunteer
    ? 0
    : Math.max(0, agreedRate + convenienceFee + taxAmount - couponDiscount - walletUsed);
  const netPaid = isVolunteer
    ? 0
    : typeof booking.finalPrice === 'number'
    ? booking.finalPrice
    : computedFinal;
  const totalRefundable = Math.max(0, netPaid + walletUsed);

  const calculationFormula = isVolunteer
    ? '₹0 (Community Volunteer Service)'
    : `₹${agreedRate.toLocaleString('en-IN')} (Service) + ₹${convenienceFee} (Fee) + ₹${taxAmount} (Tax) - ₹${couponDiscount} (Coupon)${
        walletUsed > 0 ? ` - ₹${walletUsed} (Wallet)` : ''
      } = ₹${netPaid.toLocaleString('en-IN')}`;

  const isAlreadyRefunded =
    booking.refundStatus === 'refunded_wallet' || booking.refundStatus === 'refunded_bank';

  const paymentLabel = isVolunteer
    ? 'Community Volunteer • Free Service'
    : booking.paymentMethod === 'saarthi_wallet'
    ? 'Saarthi Wallet'
    : booking.paymentMethod === 'cash'
    ? 'Cash on Delivery'
    : booking.paymentMethod === 'card'
    ? 'Card Gateway'
    : 'UPI Instant Pay';

  const handlePrintBill = async () => {
    const extraRows: Array<{ label: string; value: string }> = [
      { label: 'Invoice / Bill No:', value: invoiceId },
      { label: 'Booking Reference:', value: `#${booking.id}` },
      { label: 'Start Job OTP:', value: String(booking.otpStartCode || '----') },
      { label: 'Customer Name:', value: booking.customerName },
      { label: 'Service Address:', value: booking.customerLocation.formattedAddress || booking.customerLocation.area }
    ];

    if (isVolunteer) {
      extraRows.push({ label: 'Service Type:', value: 'Community Volunteer (Free Service)' });
    } else {
      extraRows.push({
        label: '1. Original Price (Listed Quote):',
        value: `Rs.${originalRate.toLocaleString('en-IN')}`
      });
      extraRows.push({
        label: '2. Bargained Price:',
        value: bargainSavings > 0
          ? `Rs.${agreedRate.toLocaleString('en-IN')} (Saved Rs.${bargainSavings.toLocaleString('en-IN')})`
          : `Rs.${agreedRate.toLocaleString('en-IN')} (Standard Rate)`
      });
      extraRows.push({
        label: appliedCouponCode
          ? `3. Coupon Discount (${appliedCouponCode}${appliedCouponDesc ? ` - ${appliedCouponDesc}` : ''}):`
          : '3. Applied Coupon Code Discount:',
        value: couponDiscount > 0 ? `-Rs.${couponDiscount.toLocaleString('en-IN')}` : '-Rs.0 (None)'
      });
      extraRows.push({
        label: '4. Platform Convenience Fees:',
        value: `+Rs.${convenienceFee.toLocaleString('en-IN')}`
      });
      extraRows.push({
        label: '5. Tax (GST / Statutory Tax):',
        value: `+Rs.${taxAmount.toLocaleString('en-IN')}`
      });
      if (walletUsed > 0) {
        extraRows.push({
          label: '6. Saarthi Wallet Credit Redeemed:',
          value: `-Rs.${walletUsed.toLocaleString('en-IN')}`
        });
      }
      if (totalCustomerSavings > 0) {
        extraRows.push({
          label: 'Total Customer Savings (Bargain + Coupon):',
          value: `Rs.${totalCustomerSavings.toLocaleString('en-IN')} Saved`
        });
      }
      extraRows.push({
        label: 'Final Calculation Summary:',
        value: calculationFormula.replace(/₹/g, 'Rs.')
      });
      if (isAlreadyRefunded && booking.refundRefId) {
        extraRows.push({
          label: 'Refund Status:',
          value: `${booking.refundStatus === 'refunded_wallet' ? 'Credited to Saarthi Wallet' : `Initiated to Bank/UPI (${booking.refundUpiId})`} • Ref: ${booking.refundRefId}`
        });
      }
    }

    const res = await printAndSaveReceipt({
      receiptTitle: isVolunteer ? 'SAARTHI VOLUNTEER SERVICE SLIP' : 'SAARTHI OFFICIAL SERVICE BILL',
      receiptSubtitle: isVolunteer
        ? 'Verified Community Volunteer Dispatch • ₹0 Charge'
        : 'Step-by-Step Itemized Invoice • 0% Artisan Commission Guarantee',
      receiptId: booking.upiTransactionId || invoiceId,
      amountInr: netPaid,
      serviceTitle: booking.serviceTitle,
      workerName: booking.worker.name,
      paymentMode: paymentLabel,
      timestamp: booking.paidAt || booking.createdAt || new Date().toLocaleString('en-IN'),
      convenienceFeeInr: convenienceFee,
      statusLabel: isAlreadyRefunded
        ? 'REFUND PROCESSED'
        : isVolunteer
        ? 'VOLUNTEER CONFIRMED'
        : booking.paymentStatus === 'paid'
        ? 'BILL PAID & VERIFIED'
        : 'PAY ON DELIVERY',
      extraRows
    });

    setPrintToast(`Saved bill ${res.filename} & opened print dialog.`);
    setTimeout(() => setPrintToast(null), 4000);
  };

  const handleConfirmRefund = async () => {
    if (refundMethod === 'bank_upi' && (!upiIdInput.trim() || !upiIdInput.includes('@'))) {
      setRefundError('Please enter a valid UPI ID (e.g. name@okaxis) for bank refund.');
      return;
    }
    setRefundError(null);
    setIsProcessingRefund(true);
    try {
      const result = await processBookingRefund({
        booking,
        method: refundMethod,
        upiId: refundMethod === 'bank_upi' ? upiIdInput.trim() : undefined
      });
      setShowRefundPanel(false);
      onRefundCompleted?.(result.updatedBooking, result.walletState, result.refundRefId);
    } catch {
      setRefundError('Unable to process refund right now. Please try again.');
    } finally {
      setIsProcessingRefund(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[130] bg-slate-950/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        id="printable-booking-bill"
        className="w-full max-w-md bg-white rounded-t-[2rem] sm:rounded-[2rem] max-h-[92vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in slide-in-from-bottom-6 sm:zoom-in-95 duration-300"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-[#0B2447] via-slate-900 to-[#116D6E] text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-white/15 flex items-center justify-center text-amber-300">
              <Receipt size={20} />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-widest text-teal-200 block">
                {invoiceId} • Booking #{booking.id}
              </span>
              <h3 className="text-base font-extrabold tracking-tight">
                {isVolunteer ? 'Volunteer Service Pass' : 'Official Service Bill'}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
            aria-label="Close Bill"
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Status Ribbon */}
          <div
            className={`rounded-2xl p-3 border flex items-center justify-between gap-2 ${
              isAlreadyRefunded
                ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                : isVolunteer
                ? 'bg-teal-50 border-teal-200 text-teal-950'
                : 'bg-slate-50 border-slate-200 text-slate-900'
            }`}
          >
            <div className="flex items-center gap-2">
              <CheckCircle2
                size={18}
                className={isAlreadyRefunded ? 'text-emerald-600' : 'text-[#116D6E]'}
              />
              <div>
                <span className="text-xs font-extrabold block">
                  {isAlreadyRefunded
                    ? booking.refundStatus === 'refunded_wallet'
                      ? 'Refund Credited to Saarthi Wallet'
                      : 'Refund Initiated to Bank / UPI'
                    : isVolunteer
                    ? 'Community Volunteer Confirmed (Free)'
                    : booking.paymentStatus === 'paid'
                    ? 'Payment Confirmed & Invoice Issued'
                    : 'Confirmed • Pay on Delivery'}
                </span>
                <span className="text-[10px] text-slate-500 font-mono">
                  Issued: {booking.paidAt || booking.createdAt} • OTP: {booking.otpStartCode}
                </span>
              </div>
            </div>
            <span className="text-sm font-black font-mono tabular-nums text-[#0B2447] transition-all duration-200">
              ₹{animatedNetPaid.toLocaleString('en-IN')}
            </span>
          </div>

          {/* Service & Assigned Party */}
          <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-200/80 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={booking.worker.photoUrl}
                  alt={booking.worker.name}
                  className="w-10 h-10 rounded-full object-cover border border-slate-200 shrink-0"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1">
                    <strong className="text-slate-900 truncate">{booking.worker.name}</strong>
                    {booking.worker.verified && (
                      <BadgeCheck size={14} className="text-[#116D6E] shrink-0" />
                    )}
                  </div>
                  <p className="text-[11px] text-slate-600 truncate">
                    {booking.serviceTitle} ({booking.serviceCategory})
                  </p>
                </div>
              </div>
              {isVolunteer && (
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black uppercase shrink-0">
                  Volunteer
                </span>
              )}
            </div>
            <div className="pt-2 border-t border-slate-200/70 text-[11px] text-slate-600 flex justify-between gap-2">
              <span className="truncate">
                <strong>Customer:</strong> {booking.customerName}
              </span>
              <span className="font-mono shrink-0">{booking.customerLocation.area}</span>
            </div>
          </div>

          {/* Itemized Bill Breakdown & Final Calculation Summary */}
          <div
            data-no-translate="true"
            className="notranslate bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5 text-xs animate-in fade-in slide-in-from-bottom-3 duration-300"
          >
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                Itemized Bill Breakdown
              </h4>
              {totalCustomerSavings > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black">
                  Saved ₹{totalCustomerSavings.toLocaleString('en-IN')}
                </span>
              )}
            </div>

            {isVolunteer ? (
              <>
                <div className="flex justify-between text-slate-700">
                  <span>Community Volunteer Visit:</span>
                  <span className="font-mono font-bold text-emerald-700">₹0 (Free Volunteering)</span>
                </div>
                <div className="flex justify-between text-slate-700">
                  <span>Platform Convenience Fees:</span>
                  <span className="font-mono font-bold text-emerald-700">₹0</span>
                </div>
                <div className="flex justify-between text-slate-700">
                  <span>Tax (GST):</span>
                  <span className="font-mono font-bold text-emerald-700">₹0</span>
                </div>
              </>
            ) : (
              <>
                {/* 1. Original Price */}
                <div className="flex justify-between items-center text-slate-700">
                  <span>Original Price (Listed Quote):</span>
                  <span
                    className={`font-mono font-semibold tabular-nums ${
                      bargainSavings > 0 ? 'line-through text-slate-400' : 'text-slate-900'
                    }`}
                  >
                    ₹{originalRate.toLocaleString('en-IN')}
                  </span>
                </div>

                {/* 2. Bargained Price */}
                <div className="flex justify-between items-center text-slate-900 font-bold bg-amber-50/70 px-2.5 py-1.5 rounded-xl border border-amber-200/70">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Sparkles size={12} className="text-amber-600 shrink-0" />
                    <div className="min-w-0">
                      <span className="block">Bargained Price:</span>
                      <span className="text-[10px] font-semibold text-amber-800 block">
                        {bargainSavings > 0
                          ? `Negotiated ₹${originalRate.toLocaleString('en-IN')} → ₹${agreedRate.toLocaleString('en-IN')} (-₹${bargainSavings.toLocaleString('en-IN')} saved)`
                          : hasBargainedPrice
                          ? 'Agreed directly with artisan'
                          : 'No bargain applied (listed rate)'}
                      </span>
                    </div>
                  </div>
                  <span className="font-mono tabular-nums shrink-0 text-slate-900">
                    ₹{agreedRate.toLocaleString('en-IN')}
                  </span>
                </div>

                {/* 3. Applied Coupon Code Discount */}
                {couponDiscount > 0 ? (
                  <div className="flex justify-between items-start gap-2 text-emerald-800 font-bold bg-emerald-50/80 px-2.5 py-1.5 rounded-xl border border-emerald-200/80">
                    <div className="min-w-0">
                      <span className="flex items-center gap-1">
                        <Tag size={12} className="shrink-0" />
                        <span>Coupon Discount ({appliedCouponCode || 'PROMO'}):</span>
                      </span>
                      {appliedCouponDesc && (
                        <span className="text-[10px] font-medium text-emerald-700 block">
                          {appliedCouponDesc}
                        </span>
                      )}
                    </div>
                    <span className="font-mono tabular-nums shrink-0">
                      -₹{couponDiscount.toLocaleString('en-IN')}
                    </span>
                  </div>
                ) : (
                  <div className="flex justify-between items-center text-slate-600">
                    <span className="flex items-center gap-1">
                      <Tag size={12} className="text-slate-400 shrink-0" />
                      <span>Applied Coupon Code Discount:</span>
                    </span>
                    <span className="font-mono tabular-nums text-slate-500">
                      -₹0 {appliedCouponCode ? `(${appliedCouponCode})` : '(None)'}
                    </span>
                  </div>
                )}

                {/* 4. Platform Convenience Fees */}
                <div className="flex justify-between items-center text-slate-700">
                  <span>Platform Convenience Fees:</span>
                  <span className="font-mono font-semibold tabular-nums">
                    +₹{convenienceFee.toLocaleString('en-IN')}
                  </span>
                </div>

                {/* 5. Tax */}
                <div className="flex justify-between items-center text-slate-700">
                  <span>
                    Tax (GST / Statutory Tax)
                    {taxAmount === 0 && (
                      <span className="ml-1.5 text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                        0% Exempt
                      </span>
                    )}
                    :
                  </span>
                  <span className="font-mono font-semibold tabular-nums">
                    +₹{taxAmount.toLocaleString('en-IN')}
                  </span>
                </div>

                {/* 6. Saarthi Wallet Redeemed (if used) */}
                {walletUsed > 0 && (
                  <div className="flex justify-between items-center text-teal-800 font-bold bg-teal-50/80 px-2.5 py-1.5 rounded-xl border border-teal-200">
                    <span className="flex items-center gap-1">
                      <Wallet size={12} />
                      <span>Saarthi Wallet Credit Used:</span>
                    </span>
                    <span className="font-mono tabular-nums">
                      -₹{walletUsed.toLocaleString('en-IN')}
                    </span>
                  </div>
                )}

                {/* Final Calculation Summary Box */}
                <div className="mt-1 p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                      Final Calculation Summary
                    </span>
                    {totalCustomerSavings > 0 && (
                      <span className="text-[10px] font-extrabold text-emerald-700">
                        Total Saved: ₹{totalCustomerSavings.toLocaleString('en-IN')}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] font-mono text-slate-700 leading-relaxed break-words">
                    {calculationFormula}
                  </div>
                  <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 pt-1 border-t border-slate-200/80 text-[10px] text-slate-600">
                    <span>Service (After Bargain):</span>
                    <span className="font-mono font-bold text-right text-slate-900">
                      ₹{agreedRate.toLocaleString('en-IN')}
                    </span>
                    <span>+ Convenience Fees &amp; Tax:</span>
                    <span className="font-mono font-bold text-right text-slate-900">
                      +₹{(convenienceFee + taxAmount).toLocaleString('en-IN')}
                    </span>
                    <span>- Coupon{walletUsed > 0 ? ' & Wallet' : ''} Discount:</span>
                    <span className="font-mono font-bold text-right text-emerald-700">
                      -₹{(couponDiscount + walletUsed).toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              </>
            )}

            <div className="pt-2.5 border-t border-slate-200 flex justify-between items-baseline animate-in fade-in slide-in-from-bottom-2 duration-500">
              <div>
                <span className="text-sm font-black text-slate-900 block">
                  {booking.paymentStatus === 'paid' ? 'Final Net Amount Paid' : 'Final Net Payable'}
                </span>
                <span className="text-[10px] text-slate-500 font-mono block">
                  Mode: {paymentLabel}
                  {booking.upiTransactionId ? ` • UTR ${booking.upiTransactionId}` : ''}
                </span>
                {!isVolunteer && (
                  <span className="text-[10px] text-emerald-700 font-bold block mt-0.5">
                    100% Direct Artisan Transfer: ₹{agreedRate.toLocaleString('en-IN')} to {booking.worker.name.split(' ')[0]}
                  </span>
                )}
              </div>
              <span className="text-xl font-black font-mono tabular-nums text-[#0B2447] transition-transform duration-300">
                ₹{animatedNetPaid.toLocaleString('en-IN')}
              </span>
            </div>
          </div>

          {printToast && (
            <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold">
              {printToast}
            </div>
          )}

          {/* Refund Status / Option Section */}
          {!isVolunteer && totalRefundable > 0 && (
            <div className="rounded-2xl border border-slate-200 p-4 bg-slate-50/80 space-y-3">
              {isAlreadyRefunded ? (
                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-black text-emerald-800 uppercase text-[10px]">
                      Refund Receipt
                    </span>
                    <span className="font-mono font-bold text-[10px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
                      {booking.refundRefId}
                    </span>
                  </div>
                  <p className="text-slate-700 font-semibold">
                    {booking.refundStatus === 'refunded_wallet'
                      ? `₹${(booking.refundAmountInr || totalRefundable).toLocaleString('en-IN')} has been credited to your Saarthi Wallet. Current Wallet Balance: ₹${walletBalance.toLocaleString('en-IN')}.`
                      : `₹${(booking.refundAmountInr || totalRefundable).toLocaleString('en-IN')} refund initiated to Bank / UPI ID (${booking.refundUpiId || 'customer@upi'}).`}
                  </p>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h5 className="text-xs font-black text-slate-900">Need a Refund / Cancel Service?</h5>
                      <p className="text-[11px] text-slate-600">
                        Get instant credit in Saarthi Wallet or direct refund to your Bank / UPI account.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowRefundPanel(!showRefundPanel)}
                      className="px-3 py-1.5 rounded-xl bg-white border border-rose-300 text-rose-700 hover:bg-rose-50 text-[11px] font-black cursor-pointer shrink-0 flex items-center gap-1"
                    >
                      <RotateCcw size={12} />
                      <span>{showRefundPanel ? 'Hide' : 'Request Refund'}</span>
                    </button>
                  </div>

                  {showRefundPanel && (
                    <div className="pt-2 border-t border-slate-200 space-y-3">
                      <div className="grid grid-cols-1 gap-2">
                        <button
                          type="button"
                          onClick={() => setRefundMethod('saarthi_wallet')}
                          className={`p-3 rounded-xl border-2 text-left transition-all cursor-pointer flex items-start gap-2.5 ${
                            refundMethod === 'saarthi_wallet'
                              ? 'border-[#116D6E] bg-teal-50/70'
                              : 'border-slate-200 bg-white'
                          }`}
                        >
                          <Wallet size={18} className="text-[#116D6E] shrink-0 mt-0.5" />
                          <div className="text-xs">
                            <div className="font-extrabold text-slate-900">
                              Instant Credit to Saarthi Wallet (₹{totalRefundable.toLocaleString('en-IN')})
                            </div>
                            <p className="text-[11px] text-slate-600">
                              Zero wait time • Redeem automatically on your next booking
                            </p>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => setRefundMethod('bank_upi')}
                          className={`p-3 rounded-xl border-2 text-left transition-all cursor-pointer flex items-start gap-2.5 ${
                            refundMethod === 'bank_upi'
                              ? 'border-[#0B2447] bg-slate-100'
                              : 'border-slate-200 bg-white'
                          }`}
                        >
                          <Landmark size={18} className="text-[#0B2447] shrink-0 mt-0.5" />
                          <div className="text-xs">
                            <div className="font-extrabold text-slate-900">
                              Refund to Bank Account / UPI ID (₹{totalRefundable.toLocaleString('en-IN')})
                            </div>
                            <p className="text-[11px] text-slate-600">
                              Sent back to your UPI / Bank source account with reference tracking
                            </p>
                          </div>
                        </button>
                      </div>

                      {refundMethod === 'bank_upi' && (
                        <div className="space-y-1">
                          <label className="text-[10px] font-black uppercase text-slate-500 block">
                            Enter Your Bank-Linked UPI ID:
                          </label>
                          <input
                            type="text"
                            value={upiIdInput}
                            onChange={(e) => setUpiIdInput(e.target.value)}
                            placeholder="yourname@okicici or 98110xxxxx@ybl"
                            className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-mono font-bold text-slate-900 outline-none focus:border-[#0B2447]"
                          />
                        </div>
                      )}

                      {refundError && (
                        <div className="p-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-bold flex items-center gap-1.5">
                          <AlertCircle size={13} />
                          <span>{refundError}</span>
                        </div>
                      )}

                      <button
                        type="button"
                        disabled={isProcessingRefund}
                        onClick={handleConfirmRefund}
                        className="w-full py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-md transition-all cursor-pointer disabled:opacity-50"
                      >
                        {isProcessingRefund
                          ? 'Processing Refund...'
                          : refundMethod === 'saarthi_wallet'
                          ? `Credit ₹${totalRefundable} to Saarthi Wallet Now`
                          : `Send ₹${totalRefundable} Refund to Bank / UPI`}
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          <div className="flex items-center gap-2 text-[11px] text-slate-500 justify-center pt-1">
            <ShieldCheck size={14} className="text-emerald-600" />
            <span>0% Artisan Commission • Official Saarthi Digital Invoice</span>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center gap-2.5">
          <button
            type="button"
            onClick={handlePrintBill}
            className="flex-1 py-3 px-4 bg-[#0B2447] hover:bg-slate-800 text-white rounded-2xl text-xs font-black flex items-center justify-center gap-1.5 shadow cursor-pointer"
          >
            <Printer size={14} />
            <span>Print / Save Bill</span>
          </button>

          {onOpenTracker && booking.status !== 'cancelled' && booking.status !== 'completed' && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenTracker();
              }}
              className="flex-1 py-3 px-4 bg-[#116D6E] hover:bg-[#0d5657] text-white rounded-2xl text-xs font-black flex items-center justify-center gap-1.5 shadow cursor-pointer"
            >
              <Navigation size={14} />
              <span>Track Live GPS</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default BookingBillModal;
