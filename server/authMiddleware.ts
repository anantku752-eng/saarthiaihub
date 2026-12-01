import { Request, Response, NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { getApps, getApp, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { saarthiStore, flushStore } from './store';

const SESSION_HMAC_SECRET =
  process.env.SESSION_SECRET ||
  process.env.OTP_HMAC_SECRET ||
  crypto.randomBytes(32).toString('hex');

export interface SaarthiTokenPayload {
  uid: string;
  email: string;
  emailVerified: boolean;
  displayName: string;
  role: 'customer' | 'worker' | 'artisan' | 'admin';
  exp: number;
}

export function issueSaarthiSessionToken(payload: Omit<SaarthiTokenPayload, 'exp'>): string {
  const fullPayload: SaarthiTokenPayload = {
    ...payload,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000
  };
  const body = Buffer.from(JSON.stringify(fullPayload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_HMAC_SECRET).update(body).digest('hex');
  return `SAARTHI_SESSION.${body}.${sig}`;
}

export function verifySaarthiSessionToken(token: string): SaarthiTokenPayload | null {
  if (!token.startsWith('SAARTHI_SESSION.')) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [, body, sigHex] = parts;
  if (!body || !sigHex || !/^[0-9a-f]+$/i.test(sigHex)) return null;

  const expectedHex = crypto.createHmac('sha256', SESSION_HMAC_SECRET).update(body).digest('hex');
  const candBuf = Buffer.from(sigHex, 'hex');
  const expBuf = Buffer.from(expectedHex, 'hex');
  if (candBuf.length !== expBuf.length || !crypto.timingSafeEqual(candBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as SaarthiTokenPayload;
    if (!parsed?.uid || !parsed?.exp || Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export interface AuthenticatedRequest extends Request {
  authUser?: {
    uid: string;
    email: string;
    emailVerified: boolean;
    displayName: string;
    role: 'customer' | 'worker' | 'artisan' | 'admin';
    isAdmin: boolean;
  };
}

let projectId = 'delta-ember-c2l12';
try {
  const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  if (fs.existsSync(cfgPath)) {
    const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    if (cfg.projectId) projectId = cfg.projectId;
  }
} catch {
  // fallback to default projectId
}

const adminApp = getApps().length ? getApp() : initializeApp({ projectId });
const adminAuth = getAuth(adminApp);

const BOOTSTRAP_ADMIN_EMAILS = new Set<string>([
  'anant8178581@gmail.com',
  ...(process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
]);

export function isAdminEmail(email?: string, emailVerified?: boolean): boolean {
  if (!email || !emailVerified) return false;
  return BOOTSTRAP_ADMIN_EMAILS.has(email.trim().toLowerCase());
}

async function resolveAuthHeader(req: Request): Promise<AuthenticatedRequest['authUser'] | null> {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice(7).trim();
  if (!token) return null;

  // Test-only harness bypass when explicitly running automated verification suite inside same process
  if (process.env.SAARTHI_TEST_SECRET && token.startsWith('TEST_TOKEN:')) {
    const [, testSecret, uid, email, role, verifiedFlag] = token.split(':');
    if (testSecret === process.env.SAARTHI_TEST_SECRET && uid) {
      const emailVerified = verifiedFlag === 'true';
      const admin = isAdminEmail(email, emailVerified) || role === 'admin';
      const existing = saarthiStore.users[uid];
      return {
        uid,
        email: email || `${uid}@test.saarthi.local`,
        emailVerified,
        displayName: existing?.displayName || uid,
        role: admin ? 'admin' : ((role as any) || existing?.role || 'customer'),
        isAdmin: admin
      };
    }
    return null;
  }

  if (token.startsWith('SAARTHI_SESSION.')) {
    const session = verifySaarthiSessionToken(token);
    if (!session) return null;
    const email = (session.email || '').toLowerCase();
    const emailVerified = Boolean(session.emailVerified);
    const existingUser = saarthiStore.users[session.uid];
    const admin = isAdminEmail(email, emailVerified) || Boolean(existingUser?.isAdmin && emailVerified);

    return {
      uid: session.uid,
      email,
      emailVerified,
      displayName: existingUser?.displayName || session.displayName || 'Saarthi User',
      role: admin ? 'admin' : (existingUser?.role || session.role || 'customer'),
      isAdmin: admin
    };
  }

  // Standard Firebase ID token verification (requires zero IAM permissions, works on all Firebase projects)
  const decoded = await adminAuth.verifyIdToken(token);
  const email = (decoded.email || '').toLowerCase();
  const emailVerified = Boolean(decoded.email_verified);
  const existingUser = saarthiStore.users[decoded.uid];
  const admin = isAdminEmail(email, emailVerified) || Boolean(existingUser?.isAdmin && emailVerified);

  if (!existingUser) {
    saarthiStore.users[decoded.uid] = {
      uid: decoded.uid,
      email,
      displayName: decoded.name || email.split('@')[0] || 'Saarthi User',
      role: admin ? 'admin' : 'customer',
      isAdmin: admin,
      onboardingFeePaid: false,
      subscriptionPlan: 'none',
      subscriptionActive: false,
      isPriorityFeatured: false,
      updatedAt: new Date().toISOString()
    };
    flushStore();
  } else if (admin && !existingUser.isAdmin) {
    existingUser.isAdmin = true;
    existingUser.role = 'admin';
    flushStore();
  }

  return {
    uid: decoded.uid,
    email,
    emailVerified,
    displayName: decoded.name || existingUser?.displayName || 'Saarthi User',
    role: admin ? 'admin' : (existingUser?.role || 'customer'),
    isAdmin: admin
  };
}

export async function verifyFirebaseAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const user = await resolveAuthHeader(req);
    if (!user) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required. Sign in with a valid Saarthi session.'
      });
    }
    req.authUser = user;
    return next();
  } catch (err: any) {
    return res.status(401).json({
      success: false,
      error: 'Invalid or expired authentication token.',
      code: err?.code || 'auth/invalid-token'
    });
  }
}

export async function optionalFirebaseAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction) {
  try {
    const user = await resolveAuthHeader(req);
    if (user) req.authUser = user;
  } catch {
    // ignore invalid optional token
  }
  return next();
}

export function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (!req.authUser) {
    return res.status(401).json({ success: false, error: 'Authentication required.' });
  }
  if (!req.authUser.isAdmin) {
    return res.status(403).json({
      success: false,
      error: 'Forbidden: Administrator verification privileges required.'
    });
  }
  return next();
}
