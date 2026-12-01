import { Router, Response } from 'express';
import crypto from 'crypto';
import { verifyFirebaseAuth, AuthenticatedRequest } from './authMiddleware';
import { saarthiStore, flushStore, appendAuditLog, PaymentRecord, PaymentStatus } from './store';

const router = Router();

function getRazorpayConfig() {
  const keyId = (process.env.RAZORPAY_KEY_ID || '').trim();
  const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
  const webhookSecret = (process.env.RAZORPAY_WEBHOOK_SECRET || '').trim();
  const configured = Boolean(keyId && keySecret);
  return { keyId, keySecret, webhookSecret, configured };
}

function applySuccessfulPaymentEffects(payment: PaymentRecord) {
  const user = saarthiStore.users[payment.userUid];
  const now = new Date();
  if (payment.referenceType === 'worker_onboarding' && user) {
    user.onboardingFeePaid = true;
    user.updatedAt = now.toISOString();
  } else if (payment.referenceType === 'worker_subscription' && user) {
    const plan = payment.planId === 'daily' ? 'daily' : 'monthly';
    const durationDays = plan === 'monthly' ? 30 : 1;
    // Mutually exclusive: activating monthly replaces daily and vice versa
    user.subscriptionPlan = plan;
    user.subscriptionActive = true;
    user.subscriptionExpiresAt = new Date(now.getTime() + durationDays * 86400000).toISOString();
    user.updatedAt = now.toISOString();
  } else if (payment.referenceType === 'priority_boost' && user) {
    user.isPriorityFeatured = true;
    user.priorityFeaturedExpiresAt = new Date(now.getTime() + 3 * 86400000).toISOString();
    user.updatedAt = now.toISOString();
  } else if (payment.referenceType === 'order') {
    const ord = saarthiStore.orders[payment.referenceId];
    if (ord) {
      ord.paymentId = payment.id;
      ord.paymentStatus = payment.status;
      ord.orderStatus = ord.orderStatus === 'placed' ? 'confirmed' : ord.orderStatus;
      ord.updatedAt = now.toISOString();
    }
  } else if (payment.referenceType === 'custom_order') {
    const cust = saarthiStore.customOrders[payment.referenceId];
    if (cust) {
      cust.paymentId = payment.id;
      cust.paymentStatus = payment.status;
      if (cust.status === 'accepted' || cust.status === 'awaiting_payment') {
        cust.status = 'in_production';
        cust.history.push({
          status: 'in_production',
          actorUid: payment.userUid,
          note: payment.mode === 'live' ? 'Payment verified via Razorpay' : 'Sandbox payment confirmed (Demo)',
          timestamp: now.toISOString()
        });
      }
      cust.updatedAt = now.toISOString();
    }
  }
}

// Public non-secret payment mode & authoritative pricing endpoint
router.get('/status', (_req, res: Response) => {
  const cfg = getRazorpayConfig();
  return res.json({
    success: true,
    mode: cfg.configured ? 'live' : 'sandbox',
    gatewayProvider: cfg.configured ? 'razorpay' : 'sandbox_simulator',
    keyId: cfg.configured ? cfg.keyId : null,
    sandboxNotice: cfg.configured
      ? 'Live Razorpay verification active.'
      : 'SANDBOX / DEMO MODE: Merchant payment credentials are not configured. No real money is transferred.',
    pricingConfig: saarthiStore.pricingConfig
  });
});

// Create Payment Order (Authoritative Server Pricing + Idempotency)
router.post('/create-order', verifyFirebaseAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = req.authUser!.uid;
    const {
      referenceType,
      referenceId,
      planId,
      baseAmountInr,
      couponDiscountInr = 0,
      idempotencyKey
    } = req.body || {};

    const allowedTypes = new Set([
      'booking',
      'order',
      'custom_order',
      'worker_onboarding',
      'worker_subscription',
      'priority_boost'
    ]);
    if (!allowedTypes.has(referenceType) || !referenceId || typeof referenceId !== 'string') {
      return res.status(400).json({ success: false, error: 'Valid referenceType and referenceId are required.' });
    }

    // Idempotency guard
    if (idempotencyKey && typeof idempotencyKey === 'string') {
      const existingPayId = saarthiStore.paymentIdempotencyIndex[`${uid}:${idempotencyKey}`];
      if (existingPayId && saarthiStore.payments[existingPayId]) {
        return res.json({
          success: true,
          idempotentReplay: true,
          payment: saarthiStore.payments[existingPayId]
        });
      }
    }

    // Compute authoritative amount strictly on server
    const pricing = saarthiStore.pricingConfig;
    let authoritativeAmount = 0;

    if (referenceType === 'worker_onboarding') {
      authoritativeAmount = pricing.workerOnboardingFee; // ₹150
    } else if (referenceType === 'worker_subscription') {
      authoritativeAmount = planId === 'daily' ? pricing.workerDailyPass : pricing.workerMonthlyPass; // ₹10 or ₹99
    } else if (referenceType === 'priority_boost') {
      authoritativeAmount = pricing.priorityBoost3Days; // ₹50
    } else if (referenceType === 'order') {
      const ord = saarthiStore.orders[referenceId];
      if (!ord || (ord.buyerUid !== uid && !req.authUser!.isAdmin)) {
        return res.status(404).json({ success: false, error: 'Bazaar order not found for user.' });
      }
      authoritativeAmount = ord.totalAmount;
    } else if (referenceType === 'custom_order') {
      const cust = saarthiStore.customOrders[referenceId];
      if (!cust || (cust.customerUid !== uid && !req.authUser!.isAdmin)) {
        return res.status(404).json({ success: false, error: 'Custom order not found for user.' });
      }
      if (!cust.quotedPrice || cust.quotedPrice <= 0) {
        return res.status(400).json({ success: false, error: 'Artisan quote is required before payment.' });
      }
      authoritativeAmount = cust.quotedPrice;
    } else if (referenceType === 'booking') {
      const serviceAmt = Math.max(0, Number(baseAmountInr) || 0);
      const safeDiscount = Math.min(serviceAmt, Math.max(0, Number(couponDiscountInr) || 0));
      authoritativeAmount = Math.max(pricing.customerConvenienceFee, serviceAmt + pricing.customerConvenienceFee - safeDiscount);
    }

    if (authoritativeAmount <= 0) {
      return res.status(400).json({ success: false, error: 'Calculated payment amount must be positive.' });
    }

    const cfg = getRazorpayConfig();
    const payId = `PAY-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    let gatewayOrderId = `SBX-ORD-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
    let mode: 'live' | 'sandbox' = 'sandbox';

    if (cfg.configured) {
      const basicAuth = Buffer.from(`${cfg.keyId}:${cfg.keySecret}`).toString('base64');
      const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${basicAuth}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          amount: Math.round(authoritativeAmount * 100),
          currency: 'INR',
          receipt: payId,
          notes: { referenceType, referenceId, userUid: uid }
        })
      });
      const rzpJson: any = await rzpRes.json().catch(() => ({}));
      if (!rzpRes.ok || !rzpJson.id) {
        return res.status(502).json({
          success: false,
          error: rzpJson?.error?.description || 'Razorpay order creation failed.'
        });
      }
      gatewayOrderId = rzpJson.id;
      mode = 'live';
    }

    const now = new Date().toISOString();
    const record: PaymentRecord = {
      id: payId,
      idempotencyKey: typeof idempotencyKey === 'string' ? idempotencyKey : undefined,
      userUid: uid,
      referenceType,
      referenceId,
      planId: planId === 'daily' || planId === 'monthly' ? planId : undefined,
      amountInr: authoritativeAmount,
      currency: 'INR',
      status: 'pending',
      mode,
      gatewayProvider: cfg.configured ? 'razorpay' : 'sandbox_simulator',
      gatewayOrderId,
      gatewaySignatureVerified: false,
      disclaimer:
        mode === 'live'
          ? 'Verified Razorpay merchant order awaiting signature confirmation.'
          : 'SANDBOX / TEST MODE — No real money is transferred or settled via NPCI/RBI.',
      createdAt: now,
      updatedAt: now
    };

    saarthiStore.payments[payId] = record;
    if (record.idempotencyKey) {
      saarthiStore.paymentIdempotencyIndex[`${uid}:${record.idempotencyKey}`] = payId;
    }
    flushStore();

    return res.json({
      success: true,
      payment: record,
      keyId: cfg.configured ? cfg.keyId : null
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'Could not create payment order.' });
  }
});

// Verify Payment Callback (HMAC Signature in Live Mode; Explicit sandbox_simulated in Sandbox Mode)
router.post('/verify', verifyFirebaseAuth, (req: AuthenticatedRequest, res: Response) => {
  const uid = req.authUser!.uid;
  const { paymentId, razorpay_order_id, razorpay_payment_id, razorpay_signature, simulateFailure } = req.body || {};

  const payment = saarthiStore.payments[String(paymentId || '')];
  if (!payment) {
    return res.status(404).json({ success: false, error: 'Payment record not found.' });
  }
  if (payment.userUid !== uid && !req.authUser!.isAdmin) {
    return res.status(403).json({ success: false, error: 'Forbidden: Cannot verify another user payment.' });
  }

  // Idempotency check on repeated verify calls
  if (payment.status === 'paid' || payment.status === 'sandbox_simulated') {
    return res.json({
      success: true,
      idempotentReplay: true,
      payment
    });
  }

  if (simulateFailure) {
    payment.status = 'failed';
    payment.failureReason = 'Marked failed during checkout verification';
    payment.updatedAt = new Date().toISOString();
    flushStore();
    return res.status(400).json({ success: false, payment, error: 'Payment marked failed.' });
  }

  const cfg = getRazorpayConfig();
  if (payment.mode === 'live') {
    if (!cfg.configured || !razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({
        success: false,
        error: 'Signed Razorpay verification parameters (order_id, payment_id, signature) are required.'
      });
    }
    if (razorpay_order_id !== payment.gatewayOrderId) {
      return res.status(400).json({ success: false, error: 'Order ID mismatch during signature check.' });
    }
    const expected = crypto
      .createHmac('sha256', cfg.keySecret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    const sigBuf = Buffer.from(String(razorpay_signature));
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      payment.status = 'failed';
      payment.failureReason = 'HMAC signature verification failed';
      payment.updatedAt = new Date().toISOString();
      flushStore();
      return res.status(400).json({ success: false, error: 'Invalid payment signature.' });
    }

    payment.gatewayPaymentId = String(razorpay_payment_id);
    payment.gatewaySignatureVerified = true;
    payment.status = 'paid';
  } else {
    // Sandbox mode never claims live 'paid' bank settlement
    payment.gatewayPaymentId = `SBX-TXN-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    payment.gatewaySignatureVerified = false;
    payment.status = 'sandbox_simulated';
  }

  payment.updatedAt = new Date().toISOString();
  applySuccessfulPaymentEffects(payment);
  appendAuditLog(uid, `payment:${payment.status}`, `${payment.referenceType}:${payment.referenceId} ₹${payment.amountInr}`, payment.id);

  return res.json({
    success: true,
    payment
  });
});

// Signed Webhook Handler for Live Razorpay Events
router.post('/webhook/razorpay', (req: AuthenticatedRequest, res: Response) => {
  const cfg = getRazorpayConfig();
  if (!cfg.webhookSecret) {
    return res.status(503).json({ success: false, error: 'Webhook secret not configured on server.' });
  }
  const signature = String(req.headers['x-razorpay-signature'] || '');
  const rawPayload = (req as any).rawBody || JSON.stringify(req.body || {});
  const expected = crypto.createHmac('sha256', cfg.webhookSecret).update(rawPayload).digest('hex');

  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expected);
  if (!signature || sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return res.status(400).json({ success: false, error: 'Invalid webhook signature.' });
  }

  const event = req.body?.event;
  const entity = req.body?.payload?.payment?.entity;
  const orderId = entity?.order_id;
  const payment = Object.values(saarthiStore.payments).find((p) => p.gatewayOrderId === orderId);

  if (payment && payment.status !== 'paid' && event === 'payment.captured') {
    payment.status = 'paid';
    payment.gatewayPaymentId = entity.id;
    payment.gatewaySignatureVerified = true;
    payment.updatedAt = new Date().toISOString();
    applySuccessfulPaymentEffects(payment);
    appendAuditLog('razorpay-webhook', 'webhook:payment.captured', `Verified ₹${payment.amountInr}`, payment.id);
  } else if (payment && event === 'payment.failed') {
    payment.status = 'failed';
    payment.failureReason = entity?.error_description || 'Gateway failed';
    payment.updatedAt = new Date().toISOString();
    flushStore();
  } else if (payment && event === 'payment.dispute.created') {
    payment.status = 'disputed';
    payment.updatedAt = new Date().toISOString();
    flushStore();
  }

  return res.json({ received: true });
});

// Refund Payment / Order
router.post('/refund', verifyFirebaseAuth, (req: AuthenticatedRequest, res: Response) => {
  const uid = req.authUser!.uid;
  const { paymentId, reason = 'Customer requested refund' } = req.body || {};
  const payment = saarthiStore.payments[String(paymentId || '')];
  if (!payment) {
    return res.status(404).json({ success: false, error: 'Payment not found.' });
  }
  if (payment.userUid !== uid && !req.authUser!.isAdmin) {
    return res.status(403).json({ success: false, error: 'Forbidden' });
  }
  if (payment.status !== 'paid' && payment.status !== 'sandbox_simulated') {
    return res.status(400).json({ success: false, error: `Cannot refund payment in status ${payment.status}.` });
  }

  const nextStatus: PaymentStatus = 'refunded';
  payment.status = nextStatus;
  payment.refundId = `RFD-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  payment.updatedAt = new Date().toISOString();

  if (payment.referenceType === 'order' && saarthiStore.orders[payment.referenceId]) {
    saarthiStore.orders[payment.referenceId].paymentStatus = 'refunded';
    saarthiStore.orders[payment.referenceId].orderStatus = 'refunded';
    saarthiStore.orders[payment.referenceId].updatedAt = payment.updatedAt;
  }

  appendAuditLog(uid, 'payment:refunded', `${reason} (₹${payment.amountInr})`, payment.id);

  return res.json({
    success: true,
    payment
  });
});

// User's own payment history (or all for admin)
router.get('/my', verifyFirebaseAuth, (req: AuthenticatedRequest, res: Response) => {
  const uid = req.authUser!.uid;
  const all = Object.values(saarthiStore.payments);
  const filtered = req.authUser!.isAdmin ? all : all.filter((p) => p.userUid === uid);
  filtered.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return res.json({ success: true, payments: filtered });
});

export default router;
