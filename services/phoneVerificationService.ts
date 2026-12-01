export interface PhoneValidationResult {
  isValid: boolean;
  normalizedDigits: string;
  formattedE164: string;
  error?: string;
  telecomSeries?: string;
}

const KNOWN_DUMMY_NUMBERS = new Set([
  '9876543210',
  '9876501234',
  '9876500000',
  '9876598765',
  '9999988888',
  '9988776655',
  '9000000000',
  '8000000000',
  '7000000000',
  '6000000000',
  '9999900000',
  '8888800000',
  '7777700000',
  '6666600000',
  '9898989898',
  '9090909090',
  '8080808080',
  '7070707070',
  '6060606060'
]);

function hasLongSequentialRun(digits: string, minRun = 6): boolean {
  let ascRun = 1;
  let descRun = 1;
  for (let i = 1; i < digits.length; i++) {
    const prev = Number(digits[i - 1]);
    const curr = Number(digits[i]);
    if (curr === (prev + 1) % 10 && prev !== 9) {
      ascRun++;
    } else {
      ascRun = 1;
    }
    if (curr === prev - 1) {
      descRun++;
    } else {
      descRun = 1;
    }
    if (ascRun >= minRun || descRun >= minRun) {
      return true;
    }
  }
  return false;
}

/**
 * Normalizes and strictly validates an Indian 10-digit mobile number.
 * Rejects short/incomplete numbers, non-6/7/8/9 prefixes, repeating digits,
 * sequential runs, and known dummy/placeholder numbers.
 */
export function validateIndianMobileNumber(rawInput: string): PhoneValidationResult {
  const trimmed = (rawInput || '').trim();
  const stripped = trimmed.replace(/[\s\-().]/g, '');

  let digits = stripped;
  if (digits.startsWith('+91')) {
    digits = digits.slice(3);
  } else if (digits.startsWith('91') && digits.length === 12) {
    digits = digits.slice(2);
  } else if (digits.startsWith('0') && digits.length === 11) {
    digits = digits.slice(1);
  }

  if (!/^\d+$/.test(digits)) {
    return {
      isValid: false,
      normalizedDigits: digits.replace(/\D/g, '').slice(0, 10),
      formattedE164: '',
      error: 'Mobile number must contain only digits (0-9).'
    };
  }

  if (digits.length !== 10) {
    return {
      isValid: false,
      normalizedDigits: digits,
      formattedE164: '',
      error: `Enter an exact 10-digit Indian mobile number (${digits.length}/10 digits entered).`
    };
  }

  if (!/^[6-9]\d{9}$/.test(digits)) {
    return {
      isValid: false,
      normalizedDigits: digits,
      formattedE164: '',
      error: 'Invalid Indian mobile prefix. Authentic mobile numbers start with 6, 7, 8, or 9.'
    };
  }

  if (/^(\d)\1{9}$/.test(digits)) {
    return {
      isValid: false,
      normalizedDigits: digits,
      formattedE164: '',
      error: 'Repeating single-digit dummy numbers (e.g. 9999999999) are not allowed.'
    };
  }

  if (KNOWN_DUMMY_NUMBERS.has(digits)) {
    return {
      isValid: false,
      normalizedDigits: digits,
      formattedE164: '',
      error: 'Dummy or placeholder mobile number detected. Enter your real active mobile number.'
    };
  }

  if (hasLongSequentialRun(digits, 6)) {
    return {
      isValid: false,
      normalizedDigits: digits,
      formattedE164: '',
      error: 'Sequential pattern numbers (e.g. 9876543210 or 6789012345) cannot be verified.'
    };
  }

  if (/^(\d{2})\1{4}$/.test(digits) || /(\d)\1{5,}/.test(digits) || /0{5,}$/.test(digits)) {
    return {
      isValid: false,
      normalizedDigits: digits,
      formattedE164: '',
      error: 'Repeating pattern / placeholder number rejected. Enter a genuine mobile number.'
    };
  }

  if (new Set(digits.split('')).size < 3) {
    return {
      isValid: false,
      normalizedDigits: digits,
      formattedE164: '',
      error: 'Unrealistic low-entropy number pattern. Please enter a real mobile number.'
    };
  }

  const firstDigit = digits[0];
  const telecomSeries =
    firstDigit === '9'
      ? 'GSM Mobile Series (9xxx)'
      : firstDigit === '8'
      ? 'GSM Mobile Series (8xxx)'
      : firstDigit === '7'
      ? 'GSM / VoLTE Mobile Series (7xxx)'
      : '4G / 5G Telecom Series (6xxx)';

  return {
    isValid: true,
    normalizedDigits: digits,
    formattedE164: `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`,
    telecomSeries
  };
}

export interface SendPhoneOtpResponse {
  success: boolean;
  normalizedPhone: string;
  formattedE164: string;
  telecomSeries?: string;
  expiresInSeconds: number;
  deliveryChannel: 'sms' | 'whatsapp';
  smsGatewayConfigured?: boolean;
  mode?: 'live' | 'sandbox';
  sandboxOtp?: string;
  notice?: string;
}

export interface VerifyPhoneOtpResponse {
  success: boolean;
  verified: boolean;
  normalizedPhone: string;
  formattedE164: string;
  verificationToken: string;
  verifiedAt: string;
  token?: string;
  user?: {
    uid: string;
    email: string;
    displayName: string;
    role: 'customer' | 'worker' | 'artisan' | 'admin';
    preferredLanguage?: string;
    isAdmin?: boolean;
  };
}

export async function requestPhoneOtp(
  phone: string,
  channel: 'sms' | 'whatsapp' = 'sms'
): Promise<SendPhoneOtpResponse> {
  const localCheck = validateIndianMobileNumber(phone);
  if (!localCheck.isValid) {
    throw new Error(localCheck.error || 'Invalid mobile number.');
  }

  const res = await fetch('/api/auth/phone/send-otp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone: localCheck.normalizedDigits, channel })
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.success) {
    throw new Error(json?.error || 'Failed to send OTP to this mobile number.');
  }
  return json as SendPhoneOtpResponse;
}

export async function verifyPhoneOtp(
  phone: string,
  otp: string,
  sessionOpts?: { issueSession?: boolean; role?: string; name?: string; preferredLanguage?: string }
): Promise<VerifyPhoneOtpResponse> {
  const localCheck = validateIndianMobileNumber(phone);
  if (!localCheck.isValid) {
    throw new Error(localCheck.error || 'Invalid mobile number.');
  }
  const cleanOtp = (otp || '').replace(/\D/g, '');
  if (cleanOtp.length !== 6) {
    throw new Error('Please enter the exact 6-digit OTP.');
  }

  const res = await fetch('/api/auth/phone/verify-otp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      phone: localCheck.normalizedDigits,
      otp: cleanOtp,
      ...(sessionOpts || {})
    })
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.success || !json.verified) {
    throw new Error(json?.error || 'OTP verification failed.');
  }

  if (typeof localStorage !== 'undefined') {
    localStorage.setItem('saarthi_user_phone', json.normalizedPhone);
    localStorage.setItem('saarthi_phone_verified_number', json.normalizedPhone);
    localStorage.setItem('saarthi_phone_verification_token', json.verificationToken);
  }
  return json as VerifyPhoneOtpResponse;
}

export function isPhoneVerifiedForNumber(rawPhone: string): boolean {
  if (typeof localStorage === 'undefined') return false;
  const check = validateIndianMobileNumber(rawPhone);
  if (!check.isValid) return false;
  const verifiedNum = localStorage.getItem('saarthi_phone_verified_number') || '';
  const token = localStorage.getItem('saarthi_phone_verification_token') || '';
  return verifiedNum === check.normalizedDigits && token.length > 0;
}

export function clearVerifiedPhoneState(): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.removeItem('saarthi_phone_verified_number');
  localStorage.removeItem('saarthi_phone_verification_token');
}
