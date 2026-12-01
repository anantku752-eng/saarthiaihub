import assert from 'node:assert/strict';
import http from 'node:http';
import { AddressInfo } from 'node:net';

process.env.SAARTHI_SKIP_LISTEN = '1';
process.env.SAARTHI_TEST_SECRET = process.env.SAARTHI_TEST_SECRET || 'saarthi-e2e-test';

const TEST_SECRET = process.env.SAARTHI_TEST_SECRET;

function makeToken(uid: string, email: string, role: string, verified: boolean) {
  return `Bearer TEST_TOKEN:${TEST_SECRET}:${uid}:${email}:${role}:${verified ? 'true' : 'false'}`;
}

const CUSTOMER_TOKEN = makeToken('test-cust-1', 'cust1@saarthi.local', 'customer', true);
const NON_BUYER_TOKEN = makeToken('test-cust-2', 'cust2@saarthi.local', 'customer', true);
const ARTISAN_TOKEN = makeToken('test-art-1', 'artisan1@saarthi.local', 'artisan', true);
const WORKER_TOKEN = makeToken('test-wrk-1', 'worker1@saarthi.local', 'worker', true);
const SPOOF_ADMIN_TOKEN = makeToken('test-spoof', 'anant8178581@gmail.com', 'customer', false);
const ADMIN_TOKEN = makeToken('test-admin-1', 'anant8178581@gmail.com', 'admin', true);

async function runTests() {
  const { app } = await import('../server');
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = (server.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}`;

  async function req(path: string, init: RequestInit = {}, token?: string) {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(init.headers as Record<string, string> | undefined)
    };
    if (token) headers.Authorization = token;
    const res = await fetch(`${baseUrl}${path}`, { ...init, headers });
    const text = await res.text();
    let json: any = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = { raw: text };
    }
    return { status: res.status, json, rawText: text };
  }

  let passed = 0;
  async function test(name: string, fn: () => Promise<void>) {
    await fn();
    passed += 1;
    console.log(`✓ ${name}`);
  }

  try {
    // 1. Auth & RBAC enforcement
    await test('Unauthenticated protected endpoints return 401', async () => {
      const r1 = await req('/api/payments/create-order', {
        method: 'POST',
        body: JSON.stringify({ referenceType: 'worker_onboarding', referenceId: 'w1' })
      });
      assert.equal(r1.status, 401);

      const r2 = await req('/api/bazaar/products', {
        method: 'POST',
        body: JSON.stringify({ title: 'Test', category: 'Terracotta Pottery & Clay', price: 300 })
      });
      assert.equal(r2.status, 401);

      const r3 = await req('/api/skills/review', {
        method: 'POST',
        body: JSON.stringify({ submissionId: 'x', decision: 'approve' })
      });
      assert.equal(r3.status, 401);
    });

    await test('Non-admin & unverified admin spoof blocked with 403 on admin routes', async () => {
      const rCust = await req(
        '/api/admin/pricing',
        { method: 'PUT', body: JSON.stringify({ customerConvenienceFee: 1 }) },
        CUSTOMER_TOKEN
      );
      assert.equal(rCust.status, 403);

      const rSpoof = await req(
        '/api/admin/pricing',
        { method: 'PUT', body: JSON.stringify({ customerConvenienceFee: 1 }) },
        SPOOF_ADMIN_TOKEN
      );
      assert.equal(rSpoof.status, 403);

      const rSkillCust = await req(
        '/api/skills/review',
        { method: 'POST', body: JSON.stringify({ submissionId: 'nonexistent', decision: 'approve' }) },
        CUSTOMER_TOKEN
      );
      assert.equal(rSkillCust.status, 403);
    });

    await test('Verified admin can update pricing and restore default pricing', async () => {
      const upd = await req(
        '/api/admin/pricing',
        { method: 'PUT', body: JSON.stringify({ customerConvenienceFee: 55 }) },
        ADMIN_TOKEN
      );
      assert.equal(upd.status, 200);
      assert.equal(upd.json.pricing.customerConvenienceFee, 55);

      const restore = await req(
        '/api/admin/pricing',
        {
          method: 'PUT',
          body: JSON.stringify({
            customerConvenienceFee: 50,
            workerMonthlyPass: 99,
            workerDailyPass: 10,
            workerOnboardingFee: 150,
            priorityBoost3Days: 50,
            workerCommissionPercent: 0,
            bazaarCommissionPercent: 0,
            bazaarCommissionEnabled: false
          })
        },
        ADMIN_TOKEN
      );
      assert.equal(restore.status, 200);
      assert.equal(restore.json.pricing.customerConvenienceFee, 50);
    });

    // 2. OTP response leak protection
    await test('Phone OTP dispatch rejects dummy numbers and returns zero otpCode leak', async () => {
      const dummyRes = await req('/api/auth/phone/send-otp', {
        method: 'POST',
        body: JSON.stringify({ phone: '9876543210', channel: 'sms' })
      });
      assert.equal(dummyRes.status, 400);

      const otpRes = await req('/api/auth/phone/send-otp', {
        method: 'POST',
        body: JSON.stringify({ phone: '9811472935', channel: 'sms' })
      });
      assert.equal(otpRes.status, 200);
      assert.equal(otpRes.json.success, true);
      assert.equal(otpRes.json.otpCode, undefined);
      assert.ok(!otpRes.rawText.includes('"otpCode"'));
    });

    // 3. Payment verification & server-authoritative pricing
    await test('Payments API enforces server pricing, idempotency, sandbox_simulated status & refunds', async () => {
      const statusRes = await req('/api/payments/status');
      assert.equal(statusRes.status, 200);
      assert.equal(statusRes.json.mode, 'sandbox');
      assert.equal(statusRes.json.pricingConfig.customerConvenienceFee, 50);
      assert.equal(statusRes.json.pricingConfig.workerOnboardingFee, 150);
      assert.equal(statusRes.json.pricingConfig.workerMonthlyPass, 99);
      assert.equal(statusRes.json.pricingConfig.workerDailyPass, 10);

      // Tampered client price ignored on onboarding (must be 150)
      const onb = await req(
        '/api/payments/create-order',
        {
          method: 'POST',
          body: JSON.stringify({
            referenceType: 'worker_onboarding',
            referenceId: 'onb-w1',
            baseAmountInr: 1,
            idempotencyKey: 'idem-onb-w1'
          })
        },
        WORKER_TOKEN
      );
      assert.equal(onb.status, 200);
      assert.equal(onb.json.payment.amountInr, 150);

      // Idempotent replay returns exact same payment ID
      const onbReplay = await req(
        '/api/payments/create-order',
        {
          method: 'POST',
          body: JSON.stringify({
            referenceType: 'worker_onboarding',
            referenceId: 'onb-w1',
            idempotencyKey: 'idem-onb-w1'
          })
        },
        WORKER_TOKEN
      );
      assert.equal(onbReplay.status, 200);
      assert.equal(onbReplay.json.idempotentReplay, true);
      assert.equal(onbReplay.json.payment.id, onb.json.payment.id);

      // Monthly vs Daily worker subscription pricing
      const mon = await req(
        '/api/payments/create-order',
        {
          method: 'POST',
          body: JSON.stringify({ referenceType: 'worker_subscription', referenceId: 'sub-m', planId: 'monthly' })
        },
        WORKER_TOKEN
      );
      assert.equal(mon.json.payment.amountInr, 99);

      const day = await req(
        '/api/payments/create-order',
        {
          method: 'POST',
          body: JSON.stringify({ referenceType: 'worker_subscription', referenceId: 'sub-d', planId: 'daily' })
        },
        WORKER_TOKEN
      );
      assert.equal(day.json.payment.amountInr, 10);

      const boost = await req(
        '/api/payments/create-order',
        {
          method: 'POST',
          body: JSON.stringify({ referenceType: 'priority_boost', referenceId: 'boost-1' })
        },
        WORKER_TOKEN
      );
      assert.equal(boost.json.payment.amountInr, 50);

      // Booking fee + ₹50 convenience fee
      const booking = await req(
        '/api/payments/create-order',
        {
          method: 'POST',
          body: JSON.stringify({ referenceType: 'booking', referenceId: 'bk-1', baseAmountInr: 400 })
        },
        CUSTOMER_TOKEN
      );
      assert.equal(booking.json.payment.amountInr, 450);

      // Verify marks sandbox_simulated (never 'paid')
      const verified = await req(
        '/api/payments/verify',
        { method: 'POST', body: JSON.stringify({ paymentId: booking.json.payment.id }) },
        CUSTOMER_TOKEN
      );
      assert.equal(verified.status, 200);
      assert.equal(verified.json.payment.status, 'sandbox_simulated');

      // Refund succeeds
      const refunded = await req(
        '/api/payments/refund',
        { method: 'POST', body: JSON.stringify({ paymentId: booking.json.payment.id, reason: 'E2E refund check' }) },
        CUSTOMER_TOKEN
      );
      assert.equal(refunded.status, 200);
      assert.equal(refunded.json.payment.status, 'refunded');
    });

    // 4. Kala Bazaar Artisan, Product, Order, Verified Review & Custom Order State Machine
    let createdProductId = '';
    await test('Kala Bazaar Artisan Onboard -> Admin Verify -> Product CRUD -> Order -> Verified Review', async () => {
      const onb = await req(
        '/api/bazaar/artisans/onboard',
        {
          method: 'POST',
          body: JSON.stringify({
            artisanName: 'Meera Kumari',
            workshopName: 'Jaipur Mitti Studio',
            city: 'Jaipur',
            state: 'Rajasthan',
            craftCategories: ['Terracotta Pottery & Clay'],
            experienceYears: 9,
            acceptsCustomOrders: true
          })
        },
        ARTISAN_TOKEN
      );
      assert.equal(onb.status, 200);
      assert.equal(onb.json.artisan.verifiedByAdmin, false);

      // Admin approves artisan
      const ver = await req(
        '/api/admin/artisans/test-art-1/verify',
        { method: 'POST', body: JSON.stringify({ verified: true }) },
        ADMIN_TOKEN
      );
      assert.equal(ver.status, 200);
      assert.equal(ver.json.artisan.verifiedByAdmin, true);

      // Create product
      const createProd = await req(
        '/api/bazaar/products',
        {
          method: 'POST',
          body: JSON.stringify({
            title: 'Hand-thrown Jaipur Terracotta Planter',
            titleHindi: 'जयपुर हस्तनिर्मित मिट्टी का गमला',
            category: 'Terracotta Pottery & Clay',
            description: 'Kiln-baked clay planter',
            price: 650,
            stock: 4,
            customizable: true
          })
        },
        ARTISAN_TOKEN
      );
      assert.equal(createProd.status, 201);
      createdProductId = createProd.json.product.id;

      // Update product price/stock
      const patchProd = await req(
        `/api/bazaar/products/${createdProductId}`,
        { method: 'PATCH', body: JSON.stringify({ price: 700 }) },
        ARTISAN_TOKEN
      );
      assert.equal(patchProd.status, 200);
      assert.equal(patchProd.json.product.price, 700);

      // Catalog filter finds product
      const list = await req('/api/bazaar/products?search=Jaipur%20Terracotta');
      assert.equal(list.status, 200);
      assert.ok(list.json.products.some((p: any) => p.id === createdProductId));

      // Customer places order
      const ord = await req(
        '/api/bazaar/orders',
        {
          method: 'POST',
          body: JSON.stringify({
            items: [{ productId: createdProductId, quantity: 2 }],
            shippingCity: 'New Delhi',
            shippingPincode: '110091',
            shippingAddress: 'Phase 1, Mayur Vihar'
          })
        },
        CUSTOMER_TOKEN
      );
      assert.equal(ord.status, 201);
      assert.equal(ord.json.order.subtotal, 1400);
      assert.equal(ord.json.order.platformFee, 0);
      assert.ok(ord.json.order.trackingCode, 'Order must include generated trackingCode');
      assert.ok(ord.json.order.courierPartner, 'Order must include courierPartner');
      assert.ok(ord.json.order.estimatedDelivery, 'Order must include estimatedDelivery');
      assert.ok(Array.isArray(ord.json.order.trackingHistory) && ord.json.order.trackingHistory.length >= 1);

      // Order tracking transitions & lookup
      const ordId = ord.json.order.id;
      const trackCode = ord.json.order.trackingCode;
      assert.equal((await req(`/api/bazaar/orders/${ordId}/status`, { method: 'PATCH', body: JSON.stringify({ orderStatus: 'confirmed', trackingNote: 'Artisan confirmed workshop dispatch' }) }, ARTISAN_TOKEN)).status, 200);
      assert.equal((await req(`/api/bazaar/orders/${ordId}/status`, { method: 'PATCH', body: JSON.stringify({ orderStatus: 'packed', trackingNote: 'Packed with bubble wrap' }) }, ARTISAN_TOKEN)).status, 200);
      const shippedOrd = await req(`/api/bazaar/orders/${ordId}/status`, { method: 'PATCH', body: JSON.stringify({ orderStatus: 'shipped', courierPartner: 'India Post Speed Post', trackingNote: 'Handed to Jaipur GPO' }) }, ARTISAN_TOKEN);
      assert.equal(shippedOrd.status, 200);
      assert.equal(shippedOrd.json.order.orderStatus, 'shipped');
      assert.equal(shippedOrd.json.order.trackingHistory.length, 4);

      const trackedLookup = await req(`/api/bazaar/orders/track/${trackCode}`, {}, CUSTOMER_TOKEN);
      assert.equal(trackedLookup.status, 200);
      assert.equal(trackedLookup.json.order.id, ordId);
      assert.equal(trackedLookup.json.order.courierPartner, 'India Post Speed Post');

      // Direct crafty customer listing without AI Studio onboarding
      const custCraft = await req(
        '/api/bazaar/products',
        {
          method: 'POST',
          body: JSON.stringify({
            title: 'Upcycled Cotton Patchwork Cushion',
            category: 'Handloom Textiles',
            description: 'Handmade patchwork cover stitched from surplus cotton fabric.',
            price: 420,
            stock: 3,
            allowDirectCustomerListing: true
          })
        },
        NON_BUYER_TOKEN
      );
      assert.equal(custCraft.status, 201);
      assert.equal(custCraft.json.product.artisanUid, 'test-cust-2');

      // Pay for order
      const payOrd = await req(
        '/api/payments/create-order',
        { method: 'POST', body: JSON.stringify({ referenceType: 'order', referenceId: ord.json.order.id }) },
        CUSTOMER_TOKEN
      );
      assert.equal(payOrd.status, 200);
      assert.equal(payOrd.json.payment.amountInr, 1400);

      const verPay = await req(
        '/api/payments/verify',
        { method: 'POST', body: JSON.stringify({ paymentId: payOrd.json.payment.id }) },
        CUSTOMER_TOKEN
      );
      assert.equal(verPay.status, 200);

      // Non-buyer blocked from leaving review
      const blockedRev = await req(
        `/api/bazaar/products/${createdProductId}/reviews`,
        { method: 'POST', body: JSON.stringify({ rating: 5, comment: 'Fake review attempt' }) },
        NON_BUYER_TOKEN
      );
      assert.equal(blockedRev.status, 403);

      // Verified buyer succeeds
      const buyerRev = await req(
        `/api/bazaar/products/${createdProductId}/reviews`,
        { method: 'POST', body: JSON.stringify({ rating: 5, comment: 'Solid craftsmanship and neat packaging!' }) },
        CUSTOMER_TOKEN
      );
      assert.equal(buyerRev.status, 201);
      assert.equal(buyerRev.json.review.verifiedPurchase, true);

      // Verify seeded 54+ handmade crafts across categories
      const fullCatalog = await req('/api/bazaar/products?limit=60');
      assert.equal(fullCatalog.status, 200);
      assert.ok(fullCatalog.json.pagination.total >= 54, `Expected >= 54 products, got ${fullCatalog.json.pagination?.total}`);
      assert.ok(fullCatalog.json.products.length >= 54);
    });

    await test('Custom Order Studio enforces strict state machine transitions & role permissions', async () => {
      const custCreate = await req(
        '/api/bazaar/custom-orders',
        {
          method: 'POST',
          body: JSON.stringify({
            artisanUid: 'test-art-1',
            productId: createdProductId,
            title: '3 engraved diyas custom set',
            requirementsSummary: 'Warm terracotta with brass rim inlay',
            quantity: 3,
            budgetMax: 1500
          })
        },
        CUSTOMER_TOKEN
      );
      assert.equal(custCreate.status, 201);
      const custId = custCreate.json.customOrder.id;

      // Invalid transition requested -> completed returns 400
      const invalidJump = await req(
        `/api/bazaar/custom-orders/${custId}/transition`,
        { method: 'POST', body: JSON.stringify({ nextStatus: 'completed' }) },
        CUSTOMER_TOKEN
      );
      assert.equal(invalidJump.status, 400);

      // Customer cannot quote (artisan-only)
      const custQuoteTry = await req(
        `/api/bazaar/custom-orders/${custId}/transition`,
        { method: 'POST', body: JSON.stringify({ nextStatus: 'quoted', quotedPrice: 1200 }) },
        CUSTOMER_TOKEN
      );
      assert.equal(custQuoteTry.status, 403);

      // Valid sequence
      assert.equal(
        (await req(`/api/bazaar/custom-orders/${custId}/transition`, { method: 'POST', body: JSON.stringify({ nextStatus: 'quoted', quotedPrice: 1250 }) }, ARTISAN_TOKEN)).status,
        200
      );
      assert.equal(
        (await req(`/api/bazaar/custom-orders/${custId}/transition`, { method: 'POST', body: JSON.stringify({ nextStatus: 'accepted' }) }, CUSTOMER_TOKEN)).status,
        200
      );
      assert.equal(
        (await req(`/api/bazaar/custom-orders/${custId}/transition`, { method: 'POST', body: JSON.stringify({ nextStatus: 'in_production' }) }, ARTISAN_TOKEN)).status,
        200
      );
      assert.equal(
        (await req(`/api/bazaar/custom-orders/${custId}/transition`, { method: 'POST', body: JSON.stringify({ nextStatus: 'ready' }) }, ARTISAN_TOKEN)).status,
        200
      );
      assert.equal(
        (await req(`/api/bazaar/custom-orders/${custId}/transition`, { method: 'POST', body: JSON.stringify({ nextStatus: 'dispatched' }) }, ARTISAN_TOKEN)).status,
        200
      );
      assert.equal(
        (await req(`/api/bazaar/custom-orders/${custId}/transition`, { method: 'POST', body: JSON.stringify({ nextStatus: 'delivered' }) }, CUSTOMER_TOKEN)).status,
        200
      );
      const done = await req(
        `/api/bazaar/custom-orders/${custId}/transition`,
        { method: 'POST', body: JSON.stringify({ nextStatus: 'completed' }) },
        CUSTOMER_TOKEN
      );
      assert.equal(done.status, 200);
      assert.equal(done.json.customOrder.status, 'completed');

      // Analytics check
      const analytics = await req('/api/bazaar/artisan/analytics', {}, ARTISAN_TOKEN);
      assert.equal(analytics.status, 200);
      assert.ok(analytics.json.summary.grossRevenueInr >= 2650);
    });

    // 5. Repair Hub & Civic Follow-up
    await test('Repair & Reuse Hub and Civic Follow-Up tracker transitions persist cleanly', async () => {
      const seedRepairs = await req('/api/repairs');
      assert.equal(seedRepairs.status, 200);
      assert.ok(Array.isArray(seedRepairs.json.repairs) && seedRepairs.json.repairs.length >= 14, `Expected >= 14 repairs, got ${seedRepairs.json.repairs?.length}`);

      const repCreate = await req(
        '/api/repairs',
        {
          method: 'POST',
          body: JSON.stringify({
            itemTitle: 'Wooden Chair Loose Mortise Joint',
            category: 'Furniture',
            issueDescription: 'Backrest wobbling, needs carpenter glue & dowel',
            city: 'New Delhi',
            estimatedBudget: 350
          })
        },
        CUSTOMER_TOKEN
      );
      assert.equal(repCreate.status, 201);
      const repId = repCreate.json.repair.id;

      const repAcc = await req(
        `/api/repairs/${repId}`,
        { method: 'PATCH', body: JSON.stringify({ status: 'accepted' }) },
        WORKER_TOKEN
      );
      assert.equal(repAcc.status, 200);
      assert.equal(repAcc.json.repair.status, 'accepted');

      const repDone = await req(
        `/api/repairs/${repId}`,
        { method: 'PATCH', body: JSON.stringify({ status: 'completed' }) },
        WORKER_TOKEN
      );
      assert.equal(repDone.status, 200);
      assert.equal(repDone.json.repair.status, 'completed');

      const civCreate = await req(
        '/api/civic/reports',
        {
          method: 'POST',
          body: JSON.stringify({
            title: 'Overflowing drain near Block C gate',
            category: 'Blocked Drain',
            severity: 'High',
            locality: 'Mayur Vihar Phase 1'
          })
        },
        CUSTOMER_TOKEN
      );
      assert.equal(civCreate.status, 201);
      const civId = civCreate.json.report.id;

      const civConfirm = await req(
        `/api/civic/reports/${civId}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            status: 'resolved_verified',
            userConfirmedResolved: true,
            note: 'Verified clean after municipal desilting'
          })
        },
        CUSTOMER_TOKEN
      );
      assert.equal(civConfirm.status, 200);
      assert.equal(civConfirm.json.report.userConfirmedResolved, true);
    });

    // 6. AI Endpoints & Fallbacks
    await test('Bazaar Pricing Assist, Custom Order Organizer, and Repair Triage AI return valid JSON', async () => {
      const pricing = await req('/api/gemini/bazaar/pricing-assist', {
        method: 'POST',
        body: JSON.stringify({ rawMaterialCost: 200, hoursSpent: 4, hourlyWage: 120, packagingCost: 40, shippingCost: 60, desiredMarginPercent: 25 })
      });
      assert.equal(pricing.status, 200);
      assert.equal(pricing.json.breakdown.breakEvenFloorPrice, 780);
      assert.equal(pricing.json.breakdown.recommendedFairPrice, 975);

      const org = await req('/api/gemini/bazaar/organize-custom-order', {
        method: 'POST',
        body: JSON.stringify({ rawRequest: 'Need 4 handwoven cotton cushion covers 16x16 indigo blue before Diwali' })
      });
      assert.equal(org.status, 200);
      assert.ok(org.json.organized?.structuredTitle);

      const triage = await req('/api/gemini/repair/suggest', {
        method: 'POST',
        body: JSON.stringify({ itemDescription: 'Mixer grinder sparks when switched on' })
      });
      assert.equal(triage.status, 200);
      assert.ok(triage.json.suggestion?.recommendedPath);

      const sentimentBad = await req('/api/gemini/voice-sentiment', {
        method: 'POST',
        body: JSON.stringify({ transcript: '  ' })
      });
      assert.equal(sentimentBad.status, 400);
    });

    console.log(`\nALL ${passed} SAARTHI UPGRADE E2E VERIFICATION TESTS PASSED.`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

runTests().catch((err) => {
  console.error('VERIFICATION FAILED:', err);
  process.exit(1);
});
