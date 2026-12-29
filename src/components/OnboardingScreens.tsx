import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Crown,
  ImagePlus,
  KeyRound,
  Mail,
  Mic,
  Phone,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type {
  AuthProviderMethod,
  DjTrackId,
  InventoryItemRecord,
  PartyRoomSummary,
  RoomCategory,
  StoreCategory,
  UserGender,
  UserProfile,
} from '../types';
import { COVER_OPTIONS } from '../lib/constants';
import { SafeImage } from './SafeImage';
import { PWAInstallButton } from './PWAInstallButton';

const ROOM_CATEGORIES: RoomCategory[] = ['Celebration', 'Music', 'Chill', 'Karaoke', 'Games'];

const COUNTRY_CODES = [
  { code: '91', label: '+91 (IN)' },
  { code: '1', label: '+1 (US)' },
  { code: '44', label: '+44 (UK)' },
  { code: '971', label: '+971 (UAE)' },
  { code: '92', label: '+92 (PK)' },
  { code: '880', label: '+880 (BD)' },
  { code: '65', label: '+65 (SG)' },
];

function resizeImageFile(
  file: File,
  maxWidth: number,
  maxHeight: number,
  squareCrop: boolean
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('Canvas unavailable'));
            return;
          }
          if (squareCrop) {
            const side = Math.min(img.width, img.height);
            const sx = (img.width - side) / 2;
            const sy = (img.height - side) / 2;
            canvas.width = maxWidth;
            canvas.height = maxWidth;
            ctx.drawImage(img, sx, sy, side, side, 0, 0, maxWidth, maxWidth);
          } else {
            const scale = Math.min(1, maxWidth / Math.max(1, img.width));
            canvas.width = Math.max(240, Math.round(img.width * scale));
            canvas.height = Math.min(maxHeight, Math.max(160, Math.round(img.height * scale)));
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          }
          resolve(canvas.toDataURL('image/jpeg', 0.78));
        } catch (err) {
          reject(err);
        }
      };
      img.onerror = () => reject(new Error('Could not decode image'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.readAsDataURL(file);
  });
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 5.04c1.64 0 3.11.56 4.27 1.66l3.2-3.2C17.53 1.7 14.95.6 12 .6 7.36.6 3.37 3.26 1.43 7.13l3.73 2.89C6.05 7.21 8.78 5.04 12 5.04z"
      />
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.28 1.49-1.13 2.75-2.41 3.6l3.7 2.87c2.16-1.99 3.73-4.93 3.73-8.71z"
      />
      <path
        fill="#FBBC05"
        d="M5.16 14.02A6.97 6.97 0 0 1 4.8 12c0-.7.13-1.38.36-2.02L1.43 7.09A11.4 11.4 0 0 0 .2 12c0 1.84.44 3.58 1.23 5.13l3.73-3.11z"
      />
      <path
        fill="#34A853"
        d="M12 23.4c3.24 0 5.96-1.07 7.95-2.9l-3.7-2.87c-1.08.73-2.46 1.16-4.25 1.16-3.22 0-5.95-2.17-6.93-5.09l-3.73 2.89C3.37 20.74 7.36 23.4 12 23.4z"
      />
    </svg>
  );
}

function FacebookMark() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" aria-hidden="true">
      <circle cx="12" cy="12" r="11" fill="#1877F2" />
      <path
        fill="#FFFFFF"
        d="M13.5 21v-7.7h2.58l.39-3H13.5V8.38c0-.87.24-1.46 1.49-1.46h1.59V4.24c-.28-.04-1.22-.12-2.32-.12-2.3 0-3.87 1.4-3.87 3.98v2.22H7.8v3h2.59V21h3.11z"
      />
    </svg>
  );
}

export interface CompletedLoginPayload {
  id: string;
  numericId: string;
  name: string;
  avatarColor: string;
  photoURL?: string;
  gender?: UserGender | '';
  birthday?: string;
  bio?: string;
  level?: number;
  authProvider?: AuthProviderMethod;
  email?: string;
  phone?: string;
  wallet?: { coins: number; beans: number; gems: number };
  unlocks?: { vipLevel: number; ownedItems: string[] };
  inventoryItems?: InventoryItemRecord[];
  equippedByCategory?: Partial<Record<StoreCategory | 'VIP' | 'Gift', string>>;
  permanentRoom: PartyRoomSummary | null;
  recovered: boolean;
}

interface LoginScreenProps {
  initialUser: UserProfile;
  onCompleteLogin: (payload: CompletedLoginPayload) => void;
}

interface ServerAuthResponse {
  authenticated?: boolean;
  authProvider?: AuthProviderMethod;
  user?: {
    id: string;
    numericId: string;
    name: string;
    avatarColor: string;
    photoURL?: string;
    gender?: UserGender | '';
    birthday?: string;
    bio?: string;
    level?: number;
    email?: string;
    phone?: string;
  };
  wallet?: { coins: number; beans: number; gems: number };
  unlocks?: { vipLevel: number; ownedItems: string[] };
  inventoryItems?: InventoryItemRecord[];
  equippedByCategory?: Partial<Record<StoreCategory | 'VIP' | 'Gift', string>>;
  room?: PartyRoomSummary | null;
  recovered?: boolean;
  error?: string;
}

export function LoginScreen({ onCompleteLogin }: LoginScreenProps) {
  const [view, setView] = useState<'main' | 'google' | 'facebook' | 'phone' | 'recover'>('main');
  const [connectingProvider, setConnectingProvider] = useState<'google' | 'facebook' | null>(null);
  const [providerStatus, setProviderStatus] = useState<{
    googleConfigured: boolean;
    facebookConfigured: boolean;
  }>({ googleConfigured: false, facebookConfigured: false });
  const [error, setError] = useState<string | null>(null);

  // Google & Facebook Sign-In form state
  const [googleEmail, setGoogleEmail] = useState('');
  const [googleName, setGoogleName] = useState('');
  const [forceNewGoogleAccount, setForceNewGoogleAccount] = useState(true);
  const [fbName, setFbName] = useState('');
  const [fbEmail, setFbEmail] = useState('');
  const [forceNewFbAccount, setForceNewFbAccount] = useState(true);
  const [providerBusy, setProviderBusy] = useState(false);

  // Phone OTP flow state
  const [countryCode, setCountryCode] = useState('91');
  const [phoneInput, setPhoneInput] = useState('');
  const [phoneName, setPhoneName] = useState('');
  const [phoneEmail, setPhoneEmail] = useState('');
  const [otpSentTo, setOtpSentTo] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState('');
  const [previewOtp, setPreviewOtp] = useState<string | null>(null);
  const [otpNotice, setOtpNotice] = useState<string | null>(null);
  const [forceNewPhoneAccount, setForceNewPhoneAccount] = useState(true);
  const [phoneBusy, setPhoneBusy] = useState(false);

  // Existing ID recovery state
  const [recoverId, setRecoverId] = useState('');
  const [recoverBusy, setRecoverBusy] = useState(false);

  const popupRef = useRef<Window | null>(null);
  const pollTimerRef = useRef<number | null>(null);

  const stopPolling = useCallback(() => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const finishFromAuthPayload = useCallback(
    (data: ServerAuthResponse, fallbackProvider: AuthProviderMethod) => {
      if (!data.user) return;
      onCompleteLogin({
        id: data.user.id,
        numericId: data.user.numericId,
        name: data.user.name,
        avatarColor: data.user.avatarColor,
        photoURL: data.user.photoURL,
        gender: data.user.gender ?? '',
        birthday: data.user.birthday ?? '',
        bio: data.user.bio,
        level: typeof data.user.level === 'number' ? data.user.level : 0,
        authProvider: data.authProvider || fallbackProvider,
        email: data.user.email,
        phone: data.user.phone,
        wallet: data.wallet,
        unlocks: data.unlocks,
        inventoryItems: data.inventoryItems,
        equippedByCategory: data.equippedByCategory,
        permanentRoom: data.room ?? null,
        recovered: Boolean(data.recovered),
      });
    },
    [onCompleteLogin]
  );

  const fetchSessionAndEnter = useCallback(
    async (provider: AuthProviderMethod) => {
      const res = await fetch('/api/auth/session', { credentials: 'include' });
      if (!res.ok) return false;
      const data = (await res.json()) as ServerAuthResponse;
      if (data.authenticated && data.user) {
        finishFromAuthPayload(data, provider);
        return true;
      }
      return false;
    },
    [finishFromAuthPayload]
  );

  // Check configured OAuth providers & restore active session cookie on load
  useEffect(() => {
    let cancelled = false;
    fetch('/api/auth/providers')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { googleConfigured?: boolean; facebookConfigured?: boolean } | null) => {
        if (!cancelled && data) {
          setProviderStatus({
            googleConfigured: Boolean(data.googleConfigured),
            facebookConfigured: Boolean(data.facebookConfigured),
          });
        }
      })
      .catch(() => {
        // Default to inline sign-in sheets
      });

    fetch('/api/auth/session', { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: ServerAuthResponse | null) => {
        if (!cancelled && data?.authenticated && data.user) {
          finishFromAuthPayload(data, data.authProvider || 'google');
        }
      })
      .catch(() => {
        // Stay on login screen
      });
    return () => {
      cancelled = true;
    };
  }, [finishFromAuthPayload]);

  // Listen to same-origin OAuth popup completion postMessage
  useEffect(() => {
    const handleMessage = async (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (!popupRef.current || event.source !== popupRef.current) return;
      const msg = event.data as { type?: string; provider?: 'google' | 'facebook'; error?: string } | null;
      if (!msg?.type) return;

      if (msg.type === 'OAUTH_AUTH_SUCCESS') {
        stopPolling();
        popupRef.current = null;
        const provider = msg.provider || 'google';
        const ok = await fetchSessionAndEnter(provider);
        setConnectingProvider(null);
        if (!ok) {
          setError('Signed in, but session could not be read. Please allow cookies and try again.');
        }
      } else if (msg.type === 'OAUTH_AUTH_ERROR') {
        stopPolling();
        popupRef.current = null;
        setConnectingProvider(null);
        setError(msg.error || 'Login was cancelled or failed.');
      }
    };

    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      stopPolling();
    };
  }, [fetchSessionAndEnter, stopPolling]);

  const handleClickGoogle = async () => {
    setError(null);
    if (!providerStatus.googleConfigured) {
      setView('google');
      return;
    }
    setConnectingProvider('google');
    try {
      const res = await fetch('/api/auth/url?provider=google', { credentials: 'include' });
      const data = (await res.json()) as { url?: string };
      if (!res.ok || !data.url) {
        setConnectingProvider(null);
        setView('google');
        return;
      }
      const authWindow = window.open(data.url, 'chinki_google_oauth', 'width=540,height=680');
      if (!authWindow) {
        setConnectingProvider(null);
        setView('google');
        return;
      }
      popupRef.current = authWindow;
      stopPolling();
      pollTimerRef.current = window.setInterval(async () => {
        if (!authWindow.closed) return;
        stopPolling();
        popupRef.current = null;
        const entered = await fetchSessionAndEnter('google');
        setConnectingProvider(null);
        if (!entered) {
          setError('Google sign-in window was closed before completing.');
        }
      }, 500);
    } catch {
      setConnectingProvider(null);
      setView('google');
    }
  };

  const handleClickFacebook = async () => {
    setError(null);
    if (!providerStatus.facebookConfigured) {
      setView('facebook');
      return;
    }
    setConnectingProvider('facebook');
    try {
      const res = await fetch('/api/auth/url?provider=facebook', { credentials: 'include' });
      const data = (await res.json()) as { url?: string };
      if (!res.ok || !data.url) {
        setConnectingProvider(null);
        setView('facebook');
        return;
      }
      const authWindow = window.open(data.url, 'chinki_facebook_oauth', 'width=540,height=680');
      if (!authWindow) {
        setConnectingProvider(null);
        setView('facebook');
        return;
      }
      popupRef.current = authWindow;
      stopPolling();
      pollTimerRef.current = window.setInterval(async () => {
        if (!authWindow.closed) return;
        stopPolling();
        popupRef.current = null;
        const entered = await fetchSessionAndEnter('facebook');
        setConnectingProvider(null);
        if (!entered) {
          setError('Facebook sign-in window was closed before completing.');
        }
      }, 500);
    } catch {
      setConnectingProvider(null);
      setView('facebook');
    }
  };

  const handleGoogleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = googleEmail.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid Gmail or Google email address.');
      return;
    }
    setError(null);
    setProviderBusy(true);
    try {
      const res = await fetch('/api/auth/provider-login', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: 'google',
          email: cleanEmail,
          name: googleName.trim(),
          forceNewAccount: forceNewGoogleAccount,
        }),
      });
      const data = (await res.json()) as ServerAuthResponse;
      if (!res.ok || !data.user) {
        throw new Error(data.error || 'Could not sign in with Google.');
      }
      finishFromAuthPayload(data, 'google');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google login failed.');
    } finally {
      setProviderBusy(false);
    }
  };

  const handleFacebookFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = fbName.trim();
    const cleanEmail = fbEmail.trim().toLowerCase();
    if (cleanName.length < 2 && !cleanEmail) {
      setError('Please enter your Facebook name (at least 2 characters).');
      return;
    }
    setError(null);
    setProviderBusy(true);
    try {
      const res = await fetch('/api/auth/provider-login', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: 'facebook',
          name: cleanName,
          email: cleanEmail || undefined,
          forceNewAccount: forceNewFbAccount,
        }),
      });
      const data = (await res.json()) as ServerAuthResponse;
      if (!res.ok || !data.user) {
        throw new Error(data.error || 'Could not sign in with Facebook.');
      }
      finishFromAuthPayload(data, 'facebook');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Facebook login failed.');
    } finally {
      setProviderBusy(false);
    }
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setOtpNotice(null);
    setPhoneBusy(true);
    try {
      const res = await fetch('/api/auth/phone/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ countryCode, phone: phoneInput }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        phone?: string;
        smsDelivered?: boolean;
        previewOtp?: string;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Could not send OTP.');
      }
      setOtpSentTo(data.phone || `+${countryCode}${phoneInput}`);
      setPreviewOtp(data.previewOtp || null);
      setOtpNotice(data.message || 'Verification code ready.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send verification code.');
    } finally {
      setPhoneBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setPhoneBusy(true);
    try {
      const res = await fetch('/api/auth/phone/verify-otp', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          countryCode,
          phone: phoneInput,
          code: otpCode,
          name: phoneName.trim(),
          email: phoneEmail.trim() || undefined,
          forceNewAccount: forceNewPhoneAccount,
        }),
      });
      const data = (await res.json()) as ServerAuthResponse;
      if (!res.ok || !data.user) {
        throw new Error(data.error || 'Verification failed.');
      }
      finishFromAuthPayload(data, 'phone');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not verify code.');
    } finally {
      setPhoneBusy(false);
    }
  };

  const handleRecoverSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanId = recoverId.trim();
    if (!cleanId) {
      setError('Enter your 7-digit Numeric ID to restore your account.');
      return;
    }
    setError(null);
    setRecoverBusy(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recoverId: cleanId }),
      });
      const data = (await res.json()) as ServerAuthResponse;
      if (!res.ok || !data.user) {
        throw new Error(data.error || 'No account found with that ID.');
      }
      finishFromAuthPayload(data, data.authProvider || 'id');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not recover account.');
    } finally {
      setRecoverBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#070607] text-[#FAF5E8] flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl gold-card-glow p-6 sm:p-8 space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-2.5">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-[#F6D57A]/60 bg-gradient-to-br from-[#F8DB85]/25 to-[#B1821B]/10 shadow-[0_0_28px_rgba(212,175,55,0.35)]">
            <Crown className="h-8 w-8 text-[#F6D57A]" />
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold gold-text">
            Chinki Party Live
          </h1>
          <p className="text-xs sm:text-sm text-[#B8AD92]">
            Sign in first to open your new User ID starting at Level 0.
          </p>
        </div>

        {/* MAIN VIEW: Google, Facebook, Phone Login */}
        {view === 'main' && (
          <div className="space-y-3.5">
            <button
              type="button"
              disabled={connectingProvider !== null}
              onClick={() => void handleClickGoogle()}
              className="w-full min-h-[48px] flex items-center justify-center gap-3 rounded-2xl bg-white text-[#111827] px-4 py-3 text-sm font-bold shadow-[0_6px_20px_rgba(0,0,0,0.45)] hover:bg-neutral-100 active:scale-[0.99] transition-all cursor-pointer disabled:opacity-60"
            >
              <GoogleMark />
              <span>
                {connectingProvider === 'google' ? 'Opening Google...' : 'Continue with Google'}
              </span>
            </button>

            <button
              type="button"
              disabled={connectingProvider !== null}
              onClick={() => void handleClickFacebook()}
              className="w-full min-h-[48px] flex items-center justify-center gap-3 rounded-2xl bg-[#1877F2] text-white px-4 py-3 text-sm font-bold shadow-[0_6px_20px_rgba(24,119,242,0.35)] hover:bg-[#166FE5] active:scale-[0.99] transition-all cursor-pointer disabled:opacity-60"
            >
              <FacebookMark />
              <span>
                {connectingProvider === 'facebook' ? 'Opening Facebook...' : 'Continue with Facebook'}
              </span>
            </button>

            <div className="relative flex items-center py-1">
              <div className="flex-1 border-t border-[#D4AF37]/20" />
              <span className="px-3 text-[11px] font-medium text-[#B8AD92]">or</span>
              <div className="flex-1 border-t border-[#D4AF37]/20" />
            </div>

            <button
              type="button"
              onClick={() => {
                setError(null);
                setView('phone');
              }}
              className="gold-btn w-full min-h-[48px] rounded-2xl px-4 py-3 text-sm font-bold inline-flex items-center justify-center gap-2.5 cursor-pointer"
            >
              <Phone className="h-4.5 w-4.5" />
              <span>Continue with Phone Number</span>
            </button>

            {error && (
              <p className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
                {error}
              </p>
            )}

            <div className="pt-2 text-center">
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setView('recover');
                }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B8AD92] hover:text-[#F6D57A] underline-offset-4 hover:underline cursor-pointer"
              >
                <KeyRound className="h-3.5 w-3.5" />
                <span>Already have a Numeric ID? Recover Account</span>
              </button>
            </div>
          </div>
        )}

        {/* GOOGLE SIGN-IN & EMAIL LINK VIEW */}
        {view === 'google' && (
          <form onSubmit={handleGoogleFormSubmit} className="space-y-4">
            <button
              type="button"
              onClick={() => {
                setView('main');
                setError(null);
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B8AD92] hover:text-[#F6D57A] cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>All Login Options</span>
            </button>

            <div className="flex items-center gap-2.5 rounded-2xl border border-white/15 bg-white/5 px-3.5 py-2.5">
              <GoogleMark />
              <div>
                <p className="text-sm font-bold text-[#FAF5E8]">Sign in with Google</p>
                <p className="text-[11px] text-[#B8AD92]">
                  Link your Gmail so your email appears in your profile
                </p>
              </div>
            </div>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#F6D57A]">Google / Gmail Address</span>
              <input
                type="email"
                required
                maxLength={120}
                value={googleEmail}
                onChange={(e) => setGoogleEmail(e.target.value)}
                placeholder="yourname@gmail.com"
                className="w-full min-h-[44px] rounded-xl border border-[#D4AF37]/35 bg-[#0D0B09] px-3.5 py-2.5 text-sm text-[#FAF5E8] focus:border-[#F6D57A] focus:outline-none"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#F6D57A]">Display Name (Optional)</span>
              <input
                type="text"
                maxLength={28}
                value={googleName}
                onChange={(e) => setGoogleName(e.target.value)}
                placeholder="Your party name"
                className="w-full min-h-[44px] rounded-xl border border-[#D4AF37]/35 bg-[#0D0B09] px-3.5 py-2.5 text-sm text-[#FAF5E8] focus:border-[#F6D57A] focus:outline-none"
              />
            </label>

            <label className="flex items-center gap-2 text-xs text-[#B8AD92] cursor-pointer">
              <input
                type="checkbox"
                checked={forceNewGoogleAccount}
                onChange={(e) => setForceNewGoogleAccount(e.target.checked)}
                className="h-4 w-4 accent-[#F6D57A]"
              />
              <span>Open fresh new User ID starting from Level 0</span>
            </label>

            {error && (
              <p className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={providerBusy}
              className="w-full min-h-[46px] rounded-xl bg-white text-[#111827] py-3 text-sm font-bold inline-flex items-center justify-center gap-2 hover:bg-neutral-100 cursor-pointer disabled:opacity-60"
            >
              <GoogleMark />
              <span>{providerBusy ? 'Signing In...' : 'Link Google & Open App (Lv.0)'}</span>
            </button>
          </form>
        )}

        {/* FACEBOOK SIGN-IN VIEW */}
        {view === 'facebook' && (
          <form onSubmit={handleFacebookFormSubmit} className="space-y-4">
            <button
              type="button"
              onClick={() => {
                setView('main');
                setError(null);
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B8AD92] hover:text-[#F6D57A] cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>All Login Options</span>
            </button>

            <div className="flex items-center gap-2.5 rounded-2xl border border-[#1877F2]/40 bg-[#1877F2]/15 px-3.5 py-2.5">
              <FacebookMark />
              <div>
                <p className="text-sm font-bold text-[#FAF5E8]">Continue with Facebook</p>
                <p className="text-[11px] text-sky-200/85">
                  Create your Level 0 account with your Facebook profile
                </p>
              </div>
            </div>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#F6D57A]">Facebook Profile Name</span>
              <input
                type="text"
                required
                maxLength={28}
                value={fbName}
                onChange={(e) => setFbName(e.target.value)}
                placeholder="Enter your Facebook name"
                className="w-full min-h-[44px] rounded-xl border border-[#D4AF37]/35 bg-[#0D0B09] px-3.5 py-2.5 text-sm text-[#FAF5E8] focus:border-[#F6D57A] focus:outline-none"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#F6D57A]">Email Address (Optional)</span>
              <input
                type="email"
                maxLength={120}
                value={fbEmail}
                onChange={(e) => setFbEmail(e.target.value)}
                placeholder="yourname@gmail.com"
                className="w-full min-h-[44px] rounded-xl border border-[#D4AF37]/35 bg-[#0D0B09] px-3.5 py-2.5 text-sm text-[#FAF5E8] focus:border-[#F6D57A] focus:outline-none"
              />
            </label>

            <label className="flex items-center gap-2 text-xs text-[#B8AD92] cursor-pointer">
              <input
                type="checkbox"
                checked={forceNewFbAccount}
                onChange={(e) => setForceNewFbAccount(e.target.checked)}
                className="h-4 w-4 accent-[#F6D57A]"
              />
              <span>Open fresh new User ID starting from Level 0</span>
            </label>

            {error && (
              <p className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={providerBusy}
              className="w-full min-h-[46px] rounded-xl bg-[#1877F2] text-white py-3 text-sm font-bold inline-flex items-center justify-center gap-2 hover:bg-[#166FE5] cursor-pointer disabled:opacity-60"
            >
              <FacebookMark />
              <span>{providerBusy ? 'Signing In...' : 'Continue with Facebook (Lv.0)'}</span>
            </button>
          </form>
        )}

        {/* PHONE NUMBER OTP LOGIN VIEW */}
        {view === 'phone' && (
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => {
                setView('main');
                setError(null);
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B8AD92] hover:text-[#F6D57A] cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>All Login Options</span>
            </button>

            {!otpSentTo ? (
              <form onSubmit={handleSendOtp} className="space-y-3.5">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#F6D57A]">Your Name (Optional)</span>
                  <input
                    type="text"
                    maxLength={28}
                    value={phoneName}
                    onChange={(e) => setPhoneName(e.target.value)}
                    placeholder="Enter display name"
                    className="w-full min-h-[44px] rounded-xl border border-[#D4AF37]/35 bg-[#0D0B09] px-3.5 py-2.5 text-sm text-[#FAF5E8] focus:border-[#F6D57A] focus:outline-none"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#F6D57A]">
                    Email Address (Optional — shows on profile)
                  </span>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#B8AD92]" />
                    <input
                      type="email"
                      maxLength={120}
                      value={phoneEmail}
                      onChange={(e) => setPhoneEmail(e.target.value)}
                      placeholder="yourname@gmail.com"
                      className="w-full min-h-[44px] rounded-xl border border-[#D4AF37]/35 bg-[#0D0B09] pl-9 pr-3.5 py-2.5 text-sm text-[#FAF5E8] focus:border-[#F6D57A] focus:outline-none"
                    />
                  </div>
                </label>

                <div className="space-y-1.5">
                  <span className="block text-xs font-semibold text-[#F6D57A]">Mobile Number</span>
                  <div className="flex gap-2">
                    <select
                      aria-label="Country code"
                      value={countryCode}
                      onChange={(e) => setCountryCode(e.target.value)}
                      className="min-h-[44px] rounded-xl border border-[#D4AF37]/35 bg-[#0D0B09] px-2.5 text-xs font-semibold text-[#FAF5E8] focus:border-[#F6D57A] focus:outline-none"
                    >
                      {COUNTRY_CODES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="tel"
                      inputMode="numeric"
                      required
                      maxLength={14}
                      value={phoneInput}
                      onChange={(e) => setPhoneInput(e.target.value.replace(/[^\d]/g, ''))}
                      placeholder="10-digit mobile number"
                      className="flex-1 min-w-0 min-h-[44px] rounded-xl border border-[#D4AF37]/35 bg-[#0D0B09] px-3.5 py-2.5 text-sm font-mono text-[#FAF5E8] focus:border-[#F6D57A] focus:outline-none"
                    />
                  </div>
                </div>

                {error && (
                  <p className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={phoneBusy}
                  className="gold-btn w-full min-h-[46px] rounded-xl py-3 text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <Phone className="h-4 w-4" />
                  <span>{phoneBusy ? 'Sending OTP...' : 'Send Verification OTP'}</span>
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="space-y-3.5">
                <div className="rounded-xl border border-emerald-400/35 bg-emerald-950/35 px-3.5 py-2.5 space-y-1">
                  <p className="text-xs font-semibold text-emerald-200 flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
                    <span>{otpNotice || `Verify ${otpSentTo}`}</span>
                  </p>
                  {previewOtp && (
                    <p className="font-mono text-xs text-[#FCE39A]">
                      Verification Code: <strong className="tracking-widest">{previewOtp}</strong>
                    </p>
                  )}
                </div>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#F6D57A]">Enter 6-Digit OTP</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    maxLength={6}
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/[^\d]/g, ''))}
                    placeholder="6-digit code"
                    className="w-full min-h-[44px] rounded-xl border border-[#D4AF37]/35 bg-[#0D0B09] px-3.5 py-2.5 text-center font-mono text-lg tracking-[0.35em] text-[#FAF5E8] focus:border-[#F6D57A] focus:outline-none"
                  />
                </label>

                <label className="flex items-center gap-2 text-xs text-[#B8AD92] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={forceNewPhoneAccount}
                    onChange={(e) => setForceNewPhoneAccount(e.target.checked)}
                    className="h-4 w-4 accent-[#F6D57A]"
                  />
                  <span>Open fresh new User ID starting from Level 0</span>
                </label>

                {error && (
                  <p className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                    {error}
                  </p>
                )}

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setOtpSentTo(null);
                      setOtpCode('');
                      setPreviewOtp(null);
                      setError(null);
                    }}
                    className="rounded-xl border border-white/15 px-3.5 py-2.5 text-xs font-semibold text-[#B8AD92] hover:text-[#FAF5E8] cursor-pointer"
                  >
                    Change Number
                  </button>
                  <button
                    type="submit"
                    disabled={phoneBusy}
                    className="gold-btn flex-1 min-h-[46px] rounded-xl py-3 text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>{phoneBusy ? 'Verifying...' : 'Verify & Open App'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* EXISTING NUMERIC ID RECOVERY VIEW */}
        {view === 'recover' && (
          <form onSubmit={handleRecoverSubmit} className="space-y-4">
            <button
              type="button"
              onClick={() => {
                setView('main');
                setError(null);
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B8AD92] hover:text-[#F6D57A] cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>All Login Options</span>
            </button>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#F6D57A]">
                Your Numeric ID or User ID
              </span>
              <input
                type="text"
                required
                value={recoverId}
                onChange={(e) => setRecoverId(e.target.value)}
                placeholder="e.g. 8810175"
                className="w-full min-h-[44px] rounded-xl border border-[#D4AF37]/35 bg-[#0D0B09] px-3.5 py-2.5 text-sm font-mono text-[#FAF5E8] focus:border-[#F6D57A] focus:outline-none"
              />
            </label>
            <p className="text-[11px] text-[#B8AD92] leading-relaxed">
              Re-login with your saved Numeric ID to restore your profile, wallet balance, and permanent room.
            </p>

            {error && (
              <p className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={recoverBusy}
              className="gold-btn w-full min-h-[46px] rounded-xl py-3 text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <KeyRound className="h-4 w-4" />
              <span>{recoverBusy ? 'Restoring Account...' : 'Login & Restore My ID'}</span>
            </button>
          </form>
        )}

        <div className="flex items-center justify-between gap-2 border-t border-[#D4AF37]/20 pt-3">
          <span className="text-[11px] text-[#B8AD92]">
            New IDs start at Level 0
          </span>
          <PWAInstallButton variant="pill" />
        </div>
      </div>
    </div>
  );
}

interface CreateRoomScreenProps {
  user: UserProfile;
  onCreateRoom: (input: {
    title: string;
    description: string;
    announcement: string;
    welcomeMessage: string;
    category: RoomCategory;
    coverImage: string;
    trackId: DjTrackId;
    maxSeats: 8 | 10 | 15;
  }) => Promise<void>;
  onSkipToHome?: () => void;
}

export function CreateRoomScreen({ user, onCreateRoom, onSkipToHome }: CreateRoomScreenProps) {
  const [title, setTitle] = useState(`${user.name.split(' ')[0]}'s Audio Room`);
  const [welcomeBio, setWelcomeBio] = useState('');
  const [category, setCategory] = useState<RoomCategory>('Celebration');
  const [coverImage, setCoverImage] = useState(COVER_OPTIONS[0].url);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const coverInputRef = useRef<HTMLInputElement | null>(null);

  const handleUploadRoomPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingCover(true);
    setError(null);
    try {
      const dataUrl = await resizeImageFile(file, 720, 540, false);
      setCoverImage(dataUrl);
    } catch {
      setError('Could not process room photo. Try another image.');
    } finally {
      setUploadingCover(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (cleanTitle.length < 2) {
      setError('Please enter a room name (at least 2 characters).');
      return;
    }
    const cleanBio = welcomeBio.trim();
    setError(null);
    setSubmitting(true);
    try {
      await onCreateRoom({
        title: cleanTitle,
        description: cleanBio || `Welcome to ${cleanTitle}! Hop onto a mic seat and enjoy.`,
        announcement: 'Be respectful on the mic, enjoy the music, and welcome every guest!',
        welcomeMessage:
          cleanBio || `Welcome to ${cleanTitle}! Take an open mic seat or say hello in chat.`,
        category,
        coverImage,
        trackId: 'dholak',
        maxSeats: 8,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create your room.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#070607] text-[#FAF5E8] flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-3xl gold-card-glow p-5 sm:p-7 space-y-5 my-4">
        <div className="flex items-start justify-between gap-3 border-b border-[#D4AF37]/20 pb-4">
          <div className="space-y-1">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#F6D57A]">
              <Sparkles className="h-3.5 w-3.5" />
              Welcome, {user.name} · ID {user.numericId} · Lv.0
            </p>
            {user.email && (
              <p className="inline-flex items-center gap-1 text-[11px] text-sky-300">
                <Mail className="h-3 w-3 shrink-0" />
                <span>{user.email}</span>
              </p>
            )}
            <h1 className="font-display text-2xl font-bold gold-text">Create Your Room</h1>
            <p className="text-xs text-[#B8AD92]">
              One User, One Permanent Room. Your permanent Room ID stays saved to your account forever.
            </p>
          </div>
          {onSkipToHome && (
            <button
              type="button"
              onClick={onSkipToHome}
              className="rounded-xl border border-white/15 px-3 py-1.5 text-[11px] font-semibold text-[#B8AD92] hover:text-[#FAF5E8] shrink-0 cursor-pointer"
            >
              Later
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Room Photo Preview & Upload */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#F6D57A]">Room Photo</span>
              <button
                type="button"
                onClick={() => coverInputRef.current?.click()}
                disabled={uploadingCover}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#F6D57A]/45 bg-[#1B1406] px-3 py-1.5 text-[11px] font-bold text-[#FCE39A] hover:border-[#FCE39A] cursor-pointer"
              >
                <ImagePlus className="h-3.5 w-3.5" />
                {uploadingCover ? 'Uploading...' : 'Upload Photo'}
              </button>
              <input
                ref={coverInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleUploadRoomPhoto}
                className="hidden"
              />
            </div>

            <div className="relative aspect-[16/9] w-full overflow-hidden rounded-2xl border border-[#D4AF37]/35 bg-[#0D0B09]">
              <SafeImage src={coverImage} alt="Selected room photo" className="h-full w-full object-cover" />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-3 py-2">
                <p className="text-xs font-bold text-white truncate">
                  {title.trim() || 'Your Audio Party Room'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-6 gap-1.5">
              {COVER_OPTIONS.map((opt) => (
                <button
                  key={opt.url}
                  type="button"
                  onClick={() => setCoverImage(opt.url)}
                  className={`overflow-hidden rounded-lg aspect-[4/3] border-2 cursor-pointer transition-all ${
                    coverImage === opt.url
                      ? 'border-[#F6D57A] scale-[1.03]'
                      : 'border-transparent opacity-70 hover:opacity-100'
                  }`}
                  title={opt.label}
                >
                  <SafeImage src={opt.url} alt={opt.label} className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#F6D57A]">Room Name</span>
            <input
              type="text"
              required
              maxLength={60}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Moonlight Audio Lounge"
              className="w-full rounded-xl border border-[#D4AF37]/35 bg-[#0D0B09] px-3.5 py-2.5 text-sm text-[#FAF5E8] focus:border-[#F6D57A] focus:outline-none"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#F6D57A]">Welcome Bio</span>
            <textarea
              rows={2}
              maxLength={180}
              value={welcomeBio}
              onChange={(e) => setWelcomeBio(e.target.value)}
              placeholder="Write a warm welcome message for guests who enter your room..."
              className="w-full rounded-xl border border-[#D4AF37]/35 bg-[#0D0B09] px-3.5 py-2 text-sm text-[#FAF5E8] focus:border-[#F6D57A] focus:outline-none resize-none"
            />
          </label>

          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-[#F6D57A]">Room Category</span>
            <div className="flex flex-wrap gap-2">
              {ROOM_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`rounded-xl px-3.5 py-2 text-xs font-bold border transition-all cursor-pointer ${
                    category === cat
                      ? 'gold-btn border-[#F6D57A]'
                      : 'border-[#D4AF37]/25 bg-[#0D0B09] text-[#B8AD92] hover:border-[#D4AF37]/55'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <p className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="gold-btn w-full rounded-xl py-3.5 text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <Mic className="h-4 w-4" />
            {submitting ? 'Creating Permanent Room...' : 'Create Room'}
          </button>
        </form>
      </div>
    </div>
  );
}
