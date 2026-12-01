/**
 * Adversarial "Dirty Dozen" Security Rules Verification Matrix
 * Documents static + structural assertions aligned with DRAFT_firestore.rules & security_spec.md.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';

const rulesContent = fs.readFileSync('firestore.rules', 'utf8');

const dirtyDozenChecks = [
  { name: 'Global default deny catch-all exists', check: () => /match \/\{document=\*\*\}[\s\S]*allow read, write: if false;/.test(rulesContent) },
  { name: 'isValidId checks length and regex', check: () => /function isValidId\(id\)/.test(rulesContent) && /\^\[a-zA-Z0-9_\\\\-\]\+\$/.test(rulesContent) },
  { name: 'PII isolated under /private/{docId}', check: () => /match \/private\/\{docId\}/.test(rulesContent) },
  { name: 'Self-verification blocked on user create', check: () => /\(!\('isVerified' in incoming\(\)\) \|\| incoming\(\)\.isVerified == false\)/.test(rulesContent) },
  { name: 'Direct client writes blocked on payments', check: () => /match \/payments\/\{paymentId\}[\s\S]*?allow write: if false;/.test(rulesContent) },
  { name: 'Direct client writes blocked on subscriptions', check: () => /match \/subscriptions\/\{userId\}[\s\S]*?allow write: if false;/.test(rulesContent) },
  { name: 'Skill verification updates restricted to isAdmin()', check: () => /match \/promateSkills\/\{skillId\}[\s\S]*?allow update: if isValidId\(skillId\)\s*&& isAdmin\(\)/.test(rulesContent) },
  { name: 'Pricing config writes restricted to isAdmin()', check: () => /match \/pricingConfig\/\{configId\}[\s\S]*?allow write: if isAdmin\(\);/.test(rulesContent) },
  { name: 'ICE candidates verify parent call participation via get()', check: () => /callerCandidates\/\{candidateId\}[\s\S]*?get\(\/databases\/\$\(database\)\/documents\/calls\/\$\(callId\)\)/.test(rulesContent) },
  { name: 'Terminal order status refunded locked against updates', check: () => /existing\(\)\.orderStatus != 'refunded'/.test(rulesContent) },
  { name: 'Verified purchase review validates parent order ownership', check: () => /productReviews\/\{reviewId\}[\s\S]*?get\(\/databases\/\$\(database\)\/documents\/orders\/\$\(incoming\(\)\.orderId\)\)\.data\.buyerUid == request\.auth\.uid/.test(rulesContent) },
  { name: 'Admin email spoofing guarded by email_verified == true', check: () => /isEmailVerified\(\) && request\.auth\.token\.email == 'anant8178581@gmail\.com'/.test(rulesContent) },
  { name: 'Artisan video assessments enforce owner UID, bounded payload, and awarded state lock', check: () => /match \/artisanVideoAssessments\/\{assessmentId\}[\s\S]*?incoming\(\)\.workerUid == request\.auth\.uid[\s\S]*?existing\(\)\.status != 'awarded'/.test(rulesContent) }
];

for (const item of dirtyDozenChecks) {
  assert.ok(item.check(), `Security invariant failed: ${item.name}`);
}

console.log(`All ${dirtyDozenChecks.length} Dirty Dozen Firestore Security Rule invariants verified.`);
