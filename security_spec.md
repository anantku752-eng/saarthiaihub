# Saarthi AI Setu — Security Specification & Dirty Dozen Invariants

## 1. Data Invariants
1. **Default-Deny Safety Net**: Every unspecified path under `/databases/{database}/documents` is strictly denied (`allow read, write: if false;`).
2. **Path Variable Hardening**: Every document ID matched in single-document rules (`get`, `create`, `update`, `delete`) must satisfy `isValidId(id)` (`size <= 128`, `^[a-zA-Z0-9_\-]+$`).
3. **PII Isolation**: Private contact fields (`email`, `phoneNumber`, `address`) live in `/users/{userId}/private/info` and are strictly restricted to the owning user (`request.auth.uid == userId`) or a verified Admin.
4. **Role Escalation Prevention**: Users cannot assign themselves `role == 'admin'`, `isVerified == true`, `verifiedByAdmin == true`, or mutate `/admins/{uid}` or `/pricingConfig/{id}`.
5. **Payment & Subscription Integrity**: Direct client writes to `/payments/{id}` and `/subscriptions/{uid}` are denied; only verified server endpoints update payment/subscription states.
6. **Admin-Only Reviews & Configs**: Skill verification approvals (`promateSkills.reviewStatus`), `artisanProfiles.verifiedByAdmin`, `pricingConfig`, and `auditLogs` can never be modified by standard users.
7. **Participant Isolation**: Calls (`/calls/{id}` and ICE subcollections), Orders (`/orders/{id}`), Custom Orders (`/customOrders/{id}`), Refunds (`/refunds/{id}`), Support Tickets (`/supportTickets/{id}`), Artisan Video Assessments (`/artisanVideoAssessments/{id}`), and Notifications (`/notifications/{id}`) enforce participant UID ownership on reads and state-scoped `affectedKeys().hasOnly(...)` or terminal-status locks on updates.
8. **Temporal Integrity**: Creation and mutation rules verify `request.time` server timestamps (`createdAt == request.time`, `updatedAt == request.time`) where Firestore SDK writes directly.
9. **Artisan Video Metadata Isolation**: Raw video binary streams are never stored in Firestore 1MB docs; `/artisanVideoAssessments/{id}` stores validated rubric metadata, locks `status == 'awarded'` documents against non-admin tampering, and restricts reads to the owning worker or admin.

## 2. The "Dirty Dozen" Attack Payloads (All Must Result in PERMISSION_DENIED)
1. **Unauthenticated Job Creation**: Unauthenticated client attempts `POST /jobs/job_1`.
2. **Self-Admin Escalation on User Profile**: Normal user `uid_attacker` writes `{ role: "admin", isVerified: true }` to `/users/uid_attacker`.
3. **Cross-User PII Read**: Authenticated `uid_attacker` attempts `get` on `/users/uid_victim/private/info`.
4. **Shadow Field Injection on Profile Create**: User `uid_attacker` creates `/users/uid_attacker` with extra ghost field `isVerified: true`.
5. **Direct Payment Forgery**: User attempts to write `{ status: "paid", amount: 50 }` to `/payments/pay_fake_1`.
6. **Direct Subscription Bypass**: Worker attempts to set `{ plan: "monthly", active: true }` in `/subscriptions/uid_worker`.
7. **Non-Admin Skill Verification Approval**: Worker updates `/promateSkills/skill_1` changing `reviewStatus` to `"verified"`.
8. **Non-Admin Pricing Mutation**: User modifies `/pricingConfig/default` to set `customerConvenienceFee: 0`.
9. **Unauthorized ICE Candidate Injection**: Third-party `uid_intruder` writes to `/calls/call_ab/callerCandidates/cand_1` when `uid_intruder` is neither `callerId` nor `receiverId`.
10. **Post-Completion Order Tampering**: Customer attempts to update `/orders/ord_1` after `orderStatus == "refunded"` or mutate `totalAmount`.
11. **Fake Verified-Purchase Review**: User writes to `/productReviews/rev_1` with `buyerUid != request.auth.uid` or `verifiedPurchase: true` forged without order reference.
12. **Resource / ID Poisoning**: User attempts to create `/products/<1000-char-invalid-id>` or inject a 10KB title string.
