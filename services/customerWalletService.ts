import { BookingRecord, CustomerWalletState, WalletTransaction } from '../types';

const WALLET_KEY = 'saarthi_customer_wallet';
const HISTORY_KEY = 'saarthi_booking_history';

function readWalletLocal(): CustomerWalletState {
  try {
    const raw = localStorage.getItem(WALLET_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        balanceInr: Math.max(0, Number(parsed.balanceInr) || 0),
        transactions: Array.isArray(parsed.transactions) ? parsed.transactions : []
      };
    }
  } catch {}
  return { balanceInr: 0, transactions: [] };
}

function saveWalletLocal(state: CustomerWalletState): CustomerWalletState {
  try {
    localStorage.setItem(WALLET_KEY, JSON.stringify(state));
  } catch {}
  return state;
}

export function getCustomerWallet(): CustomerWalletState {
  return readWalletLocal();
}

export async function syncCustomerWalletFromBackend(uid = 'guest-customer'): Promise<CustomerWalletState> {
  const local = readWalletLocal();
  try {
    const res = await fetch(`/api/wallet?uid=${encodeURIComponent(uid)}`);
    if (res.ok) {
      const data = await res.json();
      if (data.wallet && typeof data.wallet.balanceInr === 'number') {
        // Merge whichever has transactions or higher updated state
        const remote = data.wallet as CustomerWalletState;
        if (remote.transactions.length >= local.transactions.length) {
          return saveWalletLocal(remote);
        }
      }
    }
  } catch {}
  return local;
}

export function creditCustomerWallet(
  amountInr: number,
  description: string,
  bookingId?: string
): CustomerWalletState {
  const cleanAmt = Math.max(0, Math.round(amountInr));
  const current = readWalletLocal();
  if (cleanAmt <= 0) return current;

  const txn: WalletTransaction = {
    id: `WLT-CR-${Date.now().toString().slice(-6)}`,
    type: 'credit_refund',
    amountInr: cleanAmt,
    bookingId,
    description,
    createdAt: new Date().toISOString()
  };

  const next: CustomerWalletState = {
    balanceInr: current.balanceInr + cleanAmt,
    transactions: [txn, ...current.transactions].slice(0, 50)
  };
  return saveWalletLocal(next);
}

export function debitCustomerWallet(
  amountInr: number,
  description: string,
  bookingId?: string,
  uid = 'guest-customer'
): CustomerWalletState {
  const cleanAmt = Math.max(0, Math.round(amountInr));
  const current = readWalletLocal();
  const actualDebit = Math.min(current.balanceInr, cleanAmt);
  if (actualDebit <= 0) return current;

  const txn: WalletTransaction = {
    id: `WLT-DR-${Date.now().toString().slice(-6)}`,
    type: 'debit_booking',
    amountInr: actualDebit,
    bookingId,
    description,
    createdAt: new Date().toISOString()
  };

  const next: CustomerWalletState = {
    balanceInr: Math.max(0, current.balanceInr - actualDebit),
    transactions: [txn, ...current.transactions].slice(0, 50)
  };
  saveWalletLocal(next);

  fetch('/api/wallet/use', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uid, amountInr: actualDebit, bookingId, description })
  }).catch(() => {});

  return next;
}

const KALA_ORDERS_KEY = 'saarthi_kala_bazaar_orders';

function parseSortableTime(ts?: string): number {
  if (!ts) return 0;
  if (ts.toLowerCase() === 'just now') return Date.now();
  const parsed = Date.parse(ts);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function sortBookingsChronological(list: BookingRecord[]): BookingRecord[] {
  return [...list].sort((a, b) => {
    const diff = parseSortableTime(b.paidAt || b.createdAt) - parseSortableTime(a.paidAt || a.createdAt);
    if (diff !== 0) return diff;
    return String(b.id).localeCompare(String(a.id));
  });
}

export function getBookingHistory(): BookingRecord[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (raw) {
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? sortBookingsChronological(arr) : [];
    }
  } catch {}
  return [];
}

export function saveBookingHistoryList(list: BookingRecord[]): BookingRecord[] {
  const sorted = sortBookingsChronological(list).slice(0, 50);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(sorted));
  } catch {}
  return sorted;
}

export function upsertBookingHistory(booking: BookingRecord): BookingRecord[] {
  const list = getBookingHistory();
  const enriched: BookingRecord = {
    ...booking,
    billInvoiceId: booking.billInvoiceId || `INV-${booking.id}`,
    couponCode: booking.couponCode || booking.appliedCoupon?.code,
    paidAt: booking.paidAt || booking.createdAt || new Date().toISOString()
  };
  const idx = list.findIndex((b) => b.id === enriched.id);
  const next = idx >= 0
    ? list.map((b, i) => (i === idx ? enriched : b))
    : [enriched, ...list];
  return saveBookingHistoryList(next);
}

export function sortKalaOrdersChronological<T extends Record<string, any>>(orders: T[]): T[] {
  return [...orders].sort((a, b) => {
    const diff = parseSortableTime(b.createdAt || b.updatedAt) - parseSortableTime(a.createdAt || a.updatedAt);
    if (diff !== 0) return diff;
    return String(b.id || '').localeCompare(String(a.id || ''));
  });
}

export function getKalaBazaarOrdersCache(): any[] {
  try {
    const raw = localStorage.getItem(KALA_ORDERS_KEY);
    if (raw) {
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? sortKalaOrdersChronological(arr) : [];
    }
  } catch {}
  return [];
}

export function saveKalaBazaarOrdersCache(orders: any[]): any[] {
  const dedup = new Map<string, any>();
  for (const o of orders) {
    if (o && o.id) dedup.set(String(o.id), o);
  }
  const sorted = sortKalaOrdersChronological(Array.from(dedup.values())).slice(0, 50);
  try {
    localStorage.setItem(KALA_ORDERS_KEY, JSON.stringify(sorted));
  } catch {}
  return sorted;
}

export function upsertKalaBazaarOrder(order: any): any[] {
  if (!order || !order.id) return getKalaBazaarOrdersCache();
  const existing = getKalaBazaarOrdersCache();
  const idx = existing.findIndex((o) => o.id === order.id);
  const next = idx >= 0
    ? existing.map((o, i) => (i === idx ? { ...o, ...order } : o))
    : [order, ...existing];
  return saveKalaBazaarOrdersCache(next);
}

export async function processBookingRefund(params: {
  booking: BookingRecord;
  method: 'saarthi_wallet' | 'bank_upi';
  upiId?: string;
  uid?: string;
}): Promise<{
  updatedBooking: BookingRecord;
  walletState: CustomerWalletState;
  refundRefId: string;
}> {
  const { booking, method, upiId, uid = 'guest-customer' } = params;
  const refundableAmount = Math.max(
    0,
    Number(booking.finalPrice || 0) + Number(booking.walletUsedInr || 0)
  );
  const refundRefId =
    method === 'saarthi_wallet'
      ? `RFD-WLT-${Date.now().toString().slice(-6)}`
      : `RFD-BNK-${Date.now().toString().slice(-6)}`;

  let walletState = readWalletLocal();
  if (method === 'saarthi_wallet' && refundableAmount > 0) {
    walletState = creditCustomerWallet(
      refundableAmount,
      `Instant Refund for ${booking.serviceTitle} (${booking.worker.name})`,
      booking.id
    );
  }

  const updatedBooking: BookingRecord = {
    ...booking,
    status: 'cancelled',
    refundStatus: method === 'saarthi_wallet' ? 'refunded_wallet' : 'refunded_bank',
    refundMethod: method,
    refundAmountInr: refundableAmount,
    refundUpiId: method === 'bank_upi' ? (upiId || 'customer@upi') : undefined,
    refundRefId,
    refundedAt: new Date().toISOString()
  };

  upsertBookingHistory(updatedBooking);

  try {
    await fetch(`/api/bookings/${encodeURIComponent(booking.id)}/refund`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        uid,
        method,
        upiId,
        amountInr: refundableAmount,
        refundRefId,
        serviceTitle: booking.serviceTitle,
        workerName: booking.worker.name
      })
    });
  } catch {}

  return { updatedBooking, walletState, refundRefId };
}
