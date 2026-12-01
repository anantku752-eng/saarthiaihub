import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  getAdditionalUserInfo,
  GoogleAuthProvider,
  signInAnonymously,
  signOut as fbSignOut,
  onAuthStateChanged,
  User as FirebaseUser
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  setDoc,
  getDoc,
  getDocFromServer,
  collection,
  addDoc,
  onSnapshot,
  updateDoc,
  serverTimestamp,
  query,
  where,
  orderBy,
  limit,
  Firestore
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  };
}

// Initialize Firebase App
const app: FirebaseApp = !getApps().length ? initializeApp(firebaseConfig) : getApp();

// Initialize Auth
export const auth = getAuth(app);
try {
  auth.useDeviceLanguage();
} catch {}

// Initialize Firestore with specific database ID if provided in config
export const db: Firestore = (firebaseConfig as any).firestoreDatabaseId
  ? getFirestore(app, (firebaseConfig as any).firestoreDatabaseId)
  : getFirestore(app);

// Providers
export const googleProvider = new GoogleAuthProvider();
googleProvider.addScope('email');
googleProvider.addScope('profile');
googleProvider.setCustomParameters({
  prompt: 'select_account'
});

export interface SaarthiSessionUser {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  emailVerified?: boolean;
  role?: 'customer' | 'worker' | 'artisan' | 'admin';
  preferredLanguage?: string;
  isAdmin?: boolean;
}

// Held strictly in JS memory (never written to localStorage/sessionStorage)
let inMemorySessionToken: string | null = null;
let inMemorySessionUser: SaarthiSessionUser | null = null;

export function setInMemoryAuthSession(token: string | null, user: SaarthiSessionUser | null) {
  inMemorySessionToken = token;
  inMemorySessionUser = user;
}

export function getInMemorySessionUser(): SaarthiSessionUser | null {
  return inMemorySessionUser;
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errMessage = error instanceof Error ? error.message : String(error);
  const errInfo: FirestoreErrorInfo = {
    error: errMessage,
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData.map((provider) => ({
          providerId: provider.providerId,
          displayName: provider.displayName,
          email: provider.email,
          photoUrl: provider.photoURL,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(errMessage);
}

/**
 * Connectivity test against Firestore server (non-blocking).
 */
export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('[Firestore] Client appears offline or unreachable.');
    }
    return false;
  }
}

/**
 * Get current Firebase ID token or in-memory Saarthi session token for authenticated backend requests.
 */
export async function getFirebaseIdToken(forceRefresh = false): Promise<string | null> {
  const user = auth.currentUser;
  if (user) {
    try {
      return await user.getIdToken(forceRefresh);
    } catch {
      return inMemorySessionToken;
    }
  }
  return inMemorySessionToken;
}

/**
 * Authenticated fetch wrapper automatically attaching Bearer token.
 */
export async function apiFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const buildHeaders = (tok: string | null) => {
    const headers = new Headers(init.headers || {});
    if (tok && !headers.has('Authorization')) {
      headers.set('Authorization', `Bearer ${tok}`);
    }
    if (init.body && typeof init.body === 'string' && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    return headers;
  };

  const token = await getFirebaseIdToken();
  const response = await fetch(input, { ...init, headers: buildHeaders(token) });
  if (response.status === 401 && auth.currentUser) {
    const refreshed = await getFirebaseIdToken(true);
    if (refreshed && refreshed !== token) {
      return fetch(input, { ...init, headers: buildHeaders(refreshed) });
    }
  }
  return response;
}

// Sync user to Express backend & receive authoritative server claims (isAdmin, role)
export async function syncCurrentUserWithBackend(
  user: Partial<FirebaseUser> & { uid: string; email?: string | null; displayName?: string | null; photoURL?: string | null },
  preferredRole?: string,
  preferredLanguage?: string
) {
  try {
    const idToken = typeof (user as any)?.getIdToken === 'function'
      ? await (user as any).getIdToken()
      : inMemorySessionToken;
    if (!idToken) return inMemorySessionUser;

    const res = await fetch('/api/auth/sync-user', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`
      },
      body: JSON.stringify({
        displayName: user.displayName || user.email?.split('@')[0] || 'Saarthi User',
        photoURL: user.photoURL || '',
        role: preferredRole || undefined,
        preferredLanguage: preferredLanguage || undefined
      })
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data?.user || null;
  } catch {
    return null;
  }
}

function mapFirebaseAuthError(code: string, fallbackMessage: string): string {
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
      return 'Incorrect password. Please enter the exact password set when this account was created.';
    case 'auth/user-not-found':
      return 'No account found with this email. Switch to Create Account to register first.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Switch to Sign In and enter your password.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters long.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment before trying again.';
    case 'auth/popup-blocked':
      return 'Sign-in popup was blocked by your browser or preview frame. Try the direct Google OAuth button below or sign in with Name, Email & Password.';
    case 'auth/popup-closed-by-user':
      return 'Google Sign-In popup was closed before completing. Please try again or use Name, Email & Password.';
    case 'auth/unauthorized-domain':
      return 'Firebase popup domain is restricted on this preview URL. Tap "Continue with Google (Direct OAuth)" below or sign in with Name, Email & Password.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in via Saarthi gateway active.';
    default:
      return fallbackMessage || 'Authentication failed. Please try again.';
  }
}

// Preload Google Identity Services script so direct OAuth popup works inside user click gesture
let gsiScriptPromise: Promise<boolean> | null = null;
export function preloadGoogleIdentityServices(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if ((window as any).google?.accounts?.oauth2) return Promise.resolve(true);
  if (gsiScriptPromise) return gsiScriptPromise;

  gsiScriptPromise = new Promise((resolve) => {
    const existing = document.querySelector('script[src*="accounts.google.com/gsi/client"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(true));
      existing.addEventListener('error', () => resolve(false));
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });
  return gsiScriptPromise;
}

/**
 * Direct Google Identity Services OAuth2 Popup (works reliably even when Firebase authDomain popup has domain/iframe issues)
 */
export const signInWithGoogleOAuthFallback = async (
  preferredRole?: 'customer' | 'worker' | 'artisan'
): Promise<{
  user: SaarthiSessionUser | null;
  error: string | null;
  errorCode?: string;
  isNewAccount?: boolean;
}> => {
  const clientId = (firebaseConfig as any).oAuthClientId;
  if (!clientId) {
    return { user: null, error: 'Google OAuth Client ID is not configured.' };
  }

  const loaded = await preloadGoogleIdentityServices();
  const oauth2 = (window as any).google?.accounts?.oauth2;
  if (!loaded || !oauth2?.initTokenClient) {
    return { user: null, error: 'Google Identity Services could not load in this browser.' };
  }

  return new Promise((resolve) => {
    try {
      const client = oauth2.initTokenClient({
        client_id: clientId,
        scope: 'openid email profile',
        prompt: 'select_account',
        callback: async (tokenResponse: any) => {
          if (tokenResponse?.error || !tokenResponse?.access_token) {
            resolve({
              user: null,
              error: tokenResponse?.error_description || tokenResponse?.error || 'Google sign-in cancelled.'
            });
            return;
          }
          try {
            const resp = await fetch('/api/auth/google-token', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                accessToken: tokenResponse.access_token,
                role: preferredRole || undefined
              })
            });
            const data = await resp.json();
            if (!resp.ok || !data?.success || !data?.token || !data?.user) {
              resolve({ user: null, error: data?.error || 'Google token verification failed.' });
              return;
            }
            setInMemoryAuthSession(data.token, data.user);
            resolve({ user: data.user, error: null, isNewAccount: Boolean(data.isNewAccount) });
          } catch (err: any) {
            resolve({ user: null, error: err?.message || 'Unable to verify Google token.' });
          }
        },
        error_callback: (err: any) => {
          resolve({
            user: null,
            error: err?.message || 'Google OAuth popup was closed or blocked.',
            errorCode: err?.type
          });
        }
      });
      client.requestAccessToken({ prompt: 'select_account' });
    } catch (err: any) {
      resolve({ user: null, error: err?.message || 'Unable to launch Google OAuth popup.' });
    }
  });
};

export const checkGoogleRedirectResult = async (): Promise<FirebaseUser | null> => {
  try {
    const res = await getRedirectResult(auth);
    if (res?.user) {
      await saveUserProfile(res.user);
      return res.user;
    }
  } catch {
    // ignore redirect check errors
  }
  return null;
};

// In-flight mutex to avoid multiple concurrent popup triggers
let isGoogleSignInActive = false;

/**
 * Sign in with Google Popup with concurrent lock + clean error mapping
 */
export const signInWithGoogle = async (
  preferredRole?: 'customer' | 'worker' | 'artisan'
): Promise<{
  user: (FirebaseUser | SaarthiSessionUser) | null;
  error: string | null;
  errorCode?: string;
  canUseOAuthFallback?: boolean;
  isNewAccount?: boolean;
}> => {
  if (isGoogleSignInActive) {
    return { user: null, error: 'Sign-in window already opening', errorCode: 'auth/cancelled-popup-request' };
  }

  isGoogleSignInActive = true;
  try {
    const result = await signInWithPopup(auth, googleProvider);
    const user = result.user;
    const additionalInfo = getAdditionalUserInfo(result);
    if (user) {
      await saveUserProfile(user, { role: preferredRole || 'customer' });
    }
    return { user, error: null, isNewAccount: Boolean(additionalInfo?.isNewUser) };
  } catch (err: any) {
    const code = err?.code || '';
    const canFallback =
      Boolean((firebaseConfig as any).oAuthClientId) &&
      (code === 'auth/unauthorized-domain' ||
        code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment' ||
        code === 'auth/internal-error' ||
        code === 'auth/operation-not-allowed');

    return {
      user: null,
      error: mapFirebaseAuthError(code, err?.message),
      errorCode: code,
      canUseOAuthFallback: canFallback
    };
  } finally {
    setTimeout(() => {
      isGoogleSignInActive = false;
    }, 300);
  }
};

export const startGoogleRedirectSignIn = async (): Promise<{ error: string | null }> => {
  try {
    await signInWithRedirect(auth, googleProvider);
    return { error: null };
  } catch (err: any) {
    return { error: mapFirebaseAuthError(err?.code || '', err?.message) };
  }
};

export async function checkEmailAccountExists(email: string): Promise<{
  exists: boolean;
  hasPasswordAccount: boolean;
  hasGoogleAccount: boolean;
}> {
  const cleanEmail = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return { exists: false, hasPasswordAccount: false, hasGoogleAccount: false };
  }
  try {
    const resp = await fetch('/api/auth/check-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: cleanEmail })
    });
    if (!resp.ok) {
      return { exists: false, hasPasswordAccount: false, hasGoogleAccount: false };
    }
    const data = await resp.json().catch(() => ({}));
    return {
      exists: Boolean(data?.exists),
      hasPasswordAccount: Boolean(data?.hasPasswordAccount),
      hasGoogleAccount: Boolean(data?.hasGoogleAccount)
    };
  } catch {
    return { exists: false, hasPasswordAccount: false, hasGoogleAccount: false };
  }
}

async function authenticateViaBackendEmailSession(params: {
  name: string;
  email: string;
  password: string;
  confirmPassword?: string;
  action: 'signin' | 'signup';
  role?: 'customer' | 'worker' | 'artisan';
  preferredLanguage?: string;
}): Promise<{ user: SaarthiSessionUser | null; error: string | null; errorCode?: string; isNewAccount?: boolean }> {
  try {
    const resp = await fetch('/api/auth/email-session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params)
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok || !data?.success || !data?.token || !data?.user) {
      const errorCode =
        data?.errorCode ||
        (resp.status === 404
          ? 'auth/user-not-found'
          : resp.status === 409
          ? 'auth/email-already-in-use'
          : resp.status === 401
          ? 'auth/wrong-password'
          : resp.status === 429
          ? 'auth/too-many-requests'
          : undefined);
      return { user: null, error: data?.error || 'Unable to sign in with Email & Password.', errorCode };
    }
    setInMemoryAuthSession(data.token, data.user);
    return { user: data.user, error: null, isNewAccount: Boolean(data.isNewAccount) };
  } catch (err: any) {
    return { user: null, error: err?.message || 'Network error while signing in.' };
  }
}

/**
 * Unified Name + Email + Password sign in / registration:
 * Routes exclusively through the single authoritative Saarthi credential store
 * (/api/auth/email-session with scrypt + HMAC Bearer sessions) so Create Account,
 * Sign In, Forgot Password, and User Reset stay 100% consistent with no split-brain
 * against Google-linked Firebase cloud directories.
 */
export const signInOrRegisterWithEmailPassword = async (
  name: string,
  email: string,
  password: string,
  action: 'signin' | 'signup' = 'signin',
  preferredRole?: 'customer' | 'worker' | 'artisan',
  opts?: { confirmPassword?: string; preferredLanguage?: string }
): Promise<{
  user: (FirebaseUser | SaarthiSessionUser) | null;
  error: string | null;
  errorCode?: string;
  isNewAccount?: boolean;
}> => {
  const cleanEmail = email.trim();
  const cleanName = name.trim();
  if (!cleanEmail || !password) {
    return { user: null, error: 'Email and password are required.' };
  }
  if (password.length < 6 || password.length > 128) {
    return { user: null, error: 'Password must be between 6 and 128 characters.' };
  }

  if (action === 'signup') {
    if (cleanName.length < 2) {
      return { user: null, error: 'Please enter your full name (at least 2 characters).' };
    }
    if (opts?.confirmPassword !== undefined && opts.confirmPassword !== password) {
      return { user: null, error: 'Passwords do not match. Please re-enter the exact same password.' };
    }
  }

  // Clear any prior Firebase client auth user so onAuthStateChanged cannot race with email-session auth
  if (auth.currentUser) {
    await fbSignOut(auth).catch(() => {});
  }

  return authenticateViaBackendEmailSession({
    name: cleanName,
    email: cleanEmail,
    password,
    confirmPassword: action === 'signup' ? opts?.confirmPassword : undefined,
    action,
    role: preferredRole,
    preferredLanguage: opts?.preferredLanguage
  });
};

/**
 * Sign in strictly with existing Email / Password
 */
export const signInEmail = async (email: string, password: string, name = '') => {
  return signInOrRegisterWithEmailPassword(name, email, password, 'signin');
};

/**
 * Register a new account with Email & Password + Display Name
 */
export const registerWithEmail = async (email: string, password: string, displayName?: string) => {
  return signInOrRegisterWithEmailPassword(displayName || '', email, password, 'signup');
};

/**
 * Request Password Reset Code from the authoritative Saarthi email-account store
 */
export const resetPassword = async (email: string): Promise<{
  success: boolean;
  error?: string;
  mode?: 'live' | 'sandbox';
  sandboxResetCode?: string;
  notice?: string;
}> => {
  const cleanEmail = email.trim();
  if (!cleanEmail) return { success: false, error: 'Enter your registered email address first.' };
  try {
    const resp = await fetch('/api/auth/email-reset-request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: cleanEmail })
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok || !data?.success) {
      return { success: false, error: data?.error || 'Unable to generate password reset code.' };
    }
    return {
      success: true,
      mode: data.mode || 'sandbox',
      sandboxResetCode: data.sandboxResetCode,
      notice: data.notice
    };
  } catch (netErr: any) {
    return { success: false, error: netErr?.message || 'Network error while requesting password reset.' };
  }
};

export const confirmBackendPasswordReset = async (
  email: string,
  code: string,
  newPassword: string
): Promise<{ success: boolean; message?: string; error?: string }> => {
  try {
    const resp = await fetch('/api/auth/email-reset-confirm', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: email.trim(),
        code: code.trim(),
        newPassword
      })
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok || !data?.success) {
      return { success: false, error: data?.error || 'Unable to verify reset code or update password.' };
    }
    return { success: true, message: data.message || 'Password updated! You can now sign in.' };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Network error while updating password.' };
  }
};

/**
 * Quick Guest / Anonymous Sign In (restricted read-only guest session)
 */
export const signInAsGuest = async () => {
  try {
    const result = await signInAnonymously(auth);
    if (result.user) {
      await saveUserProfile(result.user);
    }
    return { user: result.user, error: null };
  } catch (err: any) {
    return { user: null, error: err?.message || 'Guest session unavailable' };
  }
};

/**
 * Sign out cleanly
 */
export const logOutFirebase = async () => {
  setInMemoryAuthSession(null, null);
  try {
    await fbSignOut(auth);
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message };
  }
};

/**
 * Save user profile in Firestore using split public/private paths (respecting strict firestore.rules).
 */
export const saveUserProfile = async (user: FirebaseUser, extraData: Record<string, any> = {}) => {
  try {
    const userRef = doc(db, 'users', user.uid);
    const privateRef = doc(db, 'users', user.uid, 'private', 'info');
    const userSnap = await getDoc(userRef);

    const safeRole =
      extraData.role === 'worker' || extraData.role === 'artisan' || extraData.role === 'customer'
        ? extraData.role
        : 'customer';

    const displayName = (user.displayName || extraData.displayName || user.email?.split('@')[0] || 'Saarthi User').slice(0, 120);

    if (!userSnap.exists()) {
      await setDoc(userRef, {
        uid: user.uid,
        displayName,
        photoURL: user.photoURL || extraData.photoURL || '',
        role: safeRole,
        isVerified: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    } else {
      await updateDoc(userRef, {
        displayName,
        photoURL: user.photoURL || extraData.photoURL || '',
        role: safeRole,
        updatedAt: serverTimestamp()
      });
    }

    await setDoc(
      privateRef,
      {
        uid: user.uid,
        email: user.email || extraData.email || '',
        phoneNumber: user.phoneNumber || extraData.phone || '',
        updatedAt: serverTimestamp()
      },
      { merge: true }
    );
  } catch (err) {
    console.warn('Could not sync user profile to Firestore:', err);
  }
};

export async function saveWorkerSkillCertificate(payload: {
  scheme?: string;
  certificateNumber?: string;
  fileName?: string;
  mimeType?: string;
  fileDataUrl?: string;
  clear?: boolean;
}) {
  try {
    const resp = await apiFetch('/api/workers/skill-certificate', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    const data = await resp.json();
    if (!resp.ok || !data?.success) {
      return { success: false, error: data?.error || 'Could not save certificate.' };
    }
    return { success: true, certificate: data.certificate || null };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Unable to reach server.' };
  }
}

export async function fetchWorkerSkillCertificate() {
  try {
    const resp = await apiFetch('/api/workers/skill-certificate');
    if (!resp.ok) return null;
    const data = await resp.json();
    return data?.certificate || null;
  } catch {
    return null;
  }
}

export {
  app,
  onAuthStateChanged,
  doc,
  setDoc,
  getDoc,
  collection,
  addDoc,
  onSnapshot,
  updateDoc,
  serverTimestamp,
  query,
  where,
  orderBy,
  limit
};
