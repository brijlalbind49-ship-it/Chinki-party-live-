import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  CheckCircle2,
  Coins,
  Diamond,
  History,
  Lock,
  Plus,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import type {
  UserProfile,
  WalletExchangeDirection,
  WalletExchangePayload,
  WalletExchangeSettings,
  WalletExchangeTransaction,
} from '../types';

interface WalletExchangeModalProps {
  isOpen: boolean;
  initialDirection?: WalletExchangeDirection;
  user: UserProfile;
  liveSettings?: WalletExchangeSettings | null;
  onClose: () => void;
  onWalletUpdated: (wallet: { coins: number; beans: number; gems: number }) => void;
  onSettingsUpdated?: (settings: WalletExchangeSettings) => void;
  showToast?: (message: string) => void;
}

type ModalTab = 'exchange' | 'history' | 'settings';

function createIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `ex-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

function formatDateTime(ts: number): string {
  try {
    return new Date(ts).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function WalletExchangeModal({
  isOpen,
  initialDirection = 'coins_to_diamonds',
  user,
  liveSettings,
  onClose,
  onWalletUpdated,
  onSettingsUpdated,
  showToast,
}: WalletExchangeModalProps) {
  const [tab, setTab] = useState<ModalTab>('exchange');
  const [direction, setDirection] = useState<WalletExchangeDirection>(initialDirection);
  const [amountInput, setAmountInput] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successTx, setSuccessTx] = useState<WalletExchangeTransaction | null>(null);
  const [settingsMsg, setSettingsMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [historyScope, setHistoryScope] = useState<'mine' | 'all'>('mine');

  const [payload, setPayload] = useState<WalletExchangePayload | null>(null);
  const [draftSettings, setDraftSettings] = useState<WalletExchangeSettings | null>(null);
  const [newAllowedId, setNewAllowedId] = useState('');
  const [newBlockedId, setNewBlockedId] = useState('');

  // Double-submit guard and per-attempt idempotency key
  const submitLockRef = useRef(false);
  const idempotencyKeyRef = useRef<string>(createIdempotencyKey());

  const fetchExchangeState = useCallback(async () => {
    if (!user.id) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/wallet/exchange?userId=${encodeURIComponent(user.id)}`);
      const data = (await res.json()) as WalletExchangePayload & { error?: string };
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not load wallet exchange data.');
        return;
      }
      setPayload(data);
      setDraftSettings(data.settings);
      onWalletUpdated(data.wallet);
      onSettingsUpdated?.(data.settings);
    } catch {
      setErrorMsg('Network error loading wallet exchange.');
    } finally {
      setLoading(false);
    }
  }, [user.id, onWalletUpdated, onSettingsUpdated]);

  useEffect(() => {
    if (!isOpen) return;
    setDirection(initialDirection);
    setErrorMsg(null);
    setSuccessTx(null);
    setSettingsMsg(null);
    idempotencyKeyRef.current = createIdempotencyKey();
    void fetchExchangeState();
  }, [isOpen, initialDirection, fetchExchangeState]);

  // Reflect live WS settings updates if open
  useEffect(() => {
    if (!isOpen || !liveSettings) return;
    setPayload((prev) => (prev ? { ...prev, settings: liveSettings } : prev));
    if (tab !== 'settings') {
      setDraftSettings(liveSettings);
    }
  }, [isOpen, liveSettings, tab]);

  const settings = payload?.settings ?? liveSettings ?? null;
  const canManage = Boolean(payload?.canManage);
  const userCoins = Math.max(0, Math.floor(user.coins));
  const userDiamonds = Math.max(0, Math.floor(user.gems));

  const directionEnabled = useMemo(() => {
    if (!settings) return true;
    return direction === 'coins_to_diamonds'
      ? settings.allowCoinsToDiamonds
      : settings.allowDiamondsToCoins;
  }, [settings, direction]);

  const accessBlockedReason = useMemo(() => {
    if (!payload && !settings) return null;
    if (settings && !settings.enabled) {
      return payload?.canManage
        ? 'Wallet exchange is paused. Enable it in Owner Settings.'
        : 'Wallet exchange is currently paused by the Owner.';
    }
    if (payload && !payload.userCanExchange) {
      return payload.blockReason || 'Exchange permission is disabled for your account.';
    }
    if (settings && !directionEnabled) {
      return direction === 'coins_to_diamonds'
        ? 'Coins → Diamonds exchange is currently disabled by the Owner.'
        : 'Diamonds → Coins exchange is currently disabled by the Owner.';
    }
    return null;
  }, [payload, settings, directionEnabled, direction]);

  const preview = useMemo(() => {
    const cleaned = amountInput.replace(/[^0-9]/g, '');
    const raw = cleaned ? Math.floor(Number(cleaned)) : 0;
    if (!settings || !Number.isFinite(raw) || raw <= 0) {
      return {
        raw: 0,
        fromAmount: 0,
        toAmount: 0,
        remainder: 0,
        coinsAfter: userCoins,
        diamondsAfter: userDiamonds,
        rateLabel:
          direction === 'coins_to_diamonds'
            ? `${settings?.coinsPerDiamond ?? 10} Coins = 1 Diamond`
            : `1 Diamond = ${settings?.coinsReceivedPerDiamond ?? 10} Coins`,
        validationError: null as string | null,
      };
    }

    if (direction === 'coins_to_diamonds') {
      const rate = Math.max(1, Math.floor(settings.coinsPerDiamond));
      const diamondsOut = Math.floor(raw / rate);
      const fromAmount = diamondsOut * rate;
      const remainder = raw - fromAmount;
      let validationError: string | null = null;
      if (raw < settings.minCoins) {
        validationError = `Minimum ${settings.minCoins.toLocaleString()} Coins required.`;
      } else if (raw > settings.maxCoins) {
        validationError = `Maximum ${settings.maxCoins.toLocaleString()} Coins allowed per exchange.`;
      } else if (diamondsOut <= 0) {
        validationError = `Enter at least ${rate.toLocaleString()} Coins to receive 1 Diamond.`;
      } else if (fromAmount > userCoins) {
        validationError = `Insufficient Coins (Available: ${userCoins.toLocaleString()}).`;
      }
      return {
        raw,
        fromAmount,
        toAmount: diamondsOut,
        remainder,
        coinsAfter: Math.max(0, userCoins - fromAmount),
        diamondsAfter: userDiamonds + diamondsOut,
        rateLabel: `${rate.toLocaleString()} Coins = 1 Diamond`,
        validationError,
      };
    }

    const rate = Math.max(1, Math.floor(settings.coinsReceivedPerDiamond));
    const coinsOut = raw * rate;
    let validationError: string | null = null;
    if (raw < settings.minDiamonds) {
      validationError = `Minimum ${settings.minDiamonds.toLocaleString()} Diamonds required.`;
    } else if (raw > settings.maxDiamonds) {
      validationError = `Maximum ${settings.maxDiamonds.toLocaleString()} Diamonds allowed per exchange.`;
    } else if (raw > userDiamonds) {
      validationError = `Insufficient Diamonds (Available: ${userDiamonds.toLocaleString()}).`;
    }
    return {
      raw,
      fromAmount: raw,
      toAmount: coinsOut,
      remainder: 0,
      coinsAfter: userCoins + coinsOut,
      diamondsAfter: Math.max(0, userDiamonds - raw),
      rateLabel: `1 Diamond = ${rate.toLocaleString()} Coins`,
      validationError,
    };
  }, [amountInput, direction, settings, userCoins, userDiamonds]);

  const handleAmountChange = (value: string) => {
    const digitsOnly = value.replace(/[^0-9]/g, '').slice(0, 10);
    setAmountInput(digitsOnly);
    setErrorMsg(null);
    setSuccessTx(null);
    idempotencyKeyRef.current = createIdempotencyKey();
  };

  const handleSwitchDirection = (next: WalletExchangeDirection) => {
    setDirection(next);
    setAmountInput('');
    setErrorMsg(null);
    setSuccessTx(null);
    idempotencyKeyRef.current = createIdempotencyKey();
  };

  const handlePreset = (mode: 'min' | '25' | '50' | 'max') => {
    if (!settings) return;
    let nextVal = 0;
    if (direction === 'coins_to_diamonds') {
      const rate = Math.max(1, Math.floor(settings.coinsPerDiamond));
      const maxAllowed = Math.min(userCoins, settings.maxCoins);
      if (mode === 'min') nextVal = settings.minCoins;
      else if (mode === '25') nextVal = Math.floor((maxAllowed * 0.25) / rate) * rate;
      else if (mode === '50') nextVal = Math.floor((maxAllowed * 0.5) / rate) * rate;
      else nextVal = Math.floor(maxAllowed / rate) * rate;
    } else {
      const maxAllowed = Math.min(userDiamonds, settings.maxDiamonds);
      if (mode === 'min') nextVal = settings.minDiamonds;
      else if (mode === '25') nextVal = Math.floor(maxAllowed * 0.25);
      else if (mode === '50') nextVal = Math.floor(maxAllowed * 0.5);
      else nextVal = maxAllowed;
    }
    handleAmountChange(nextVal > 0 ? String(nextVal) : '');
  };

  const handleExecuteExchange = async () => {
    if (submitLockRef.current || submitting) return;
    if (accessBlockedReason) {
      setErrorMsg(accessBlockedReason);
      return;
    }
    if (preview.raw <= 0 || preview.validationError || preview.toAmount <= 0) {
      setErrorMsg(preview.validationError || 'Enter a valid amount to exchange.');
      return;
    }

    submitLockRef.current = true;
    setSubmitting(true);
    setErrorMsg(null);
    setSuccessTx(null);

    const requestKey = idempotencyKeyRef.current;
    try {
      const res = await fetch('/api/wallet/exchange', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          direction,
          amount: preview.raw,
          idempotencyKey: requestKey,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        duplicate?: boolean;
        error?: string;
        tx?: WalletExchangeTransaction;
        wallet?: { coins: number; beans: number; gems: number };
        history?: WalletExchangeTransaction[];
      };

      if (!res.ok || !data.ok || !data.wallet || !data.tx) {
        setErrorMsg(data.error || 'Exchange failed. Please check your balance.');
        if (data.duplicate) {
          idempotencyKeyRef.current = createIdempotencyKey();
          void fetchExchangeState();
        }
        return;
      }

      const completedTx = data.tx;
      const updatedWallet = data.wallet;
      onWalletUpdated(updatedWallet);
      setSuccessTx(completedTx);
      setAmountInput('');
      idempotencyKeyRef.current = createIdempotencyKey();
      setPayload((prev) =>
        prev
          ? {
              ...prev,
              wallet: updatedWallet,
              history: data.history ?? [completedTx, ...prev.history],
              ...(prev.allHistory
                ? { allHistory: [completedTx, ...prev.allHistory].slice(0, 200) }
                : {}),
            }
          : prev
      );
      showToast?.(
        direction === 'coins_to_diamonds'
          ? `Exchanged ${completedTx.fromAmount.toLocaleString()} Coins → ${completedTx.toAmount.toLocaleString()} Diamonds`
          : `Exchanged ${completedTx.fromAmount.toLocaleString()} Diamonds → ${completedTx.toAmount.toLocaleString()} Coins`
      );
    } catch {
      setErrorMsg('Network error. Please refresh history before retrying.');
    } finally {
      submitLockRef.current = false;
      setSubmitting(false);
    }
  };

  const handleSaveSettings = async () => {
    if (!draftSettings || savingSettings) return;
    setSavingSettings(true);
    setSettingsMsg(null);
    try {
      const res = await fetch('/api/wallet/exchange/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          ...draftSettings,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        settings?: WalletExchangeSettings;
        error?: string;
      };
      if (!res.ok || !data.settings) {
        setSettingsMsg({ ok: false, text: data.error || 'Failed to save settings.' });
        return;
      }
      setDraftSettings(data.settings);
      setPayload((prev) => (prev ? { ...prev, settings: data.settings! } : prev));
      onSettingsUpdated?.(data.settings);
      setSettingsMsg({ ok: true, text: 'Exchange rates & permissions saved live!' });
      showToast?.('Wallet Exchange settings updated!');
      void fetchExchangeState();
    } catch {
      setSettingsMsg({ ok: false, text: 'Network error saving settings.' });
    } finally {
      setSavingSettings(false);
    }
  };

  const addUserIdToList = (field: 'allowedUserIds' | 'blockedUserIds', raw: string) => {
    const cleaned = raw.trim();
    if (!cleaned || !draftSettings) return;
    if (!draftSettings[field].includes(cleaned)) {
      setDraftSettings({
        ...draftSettings,
        [field]: [...draftSettings[field], cleaned],
      });
    }
    if (field === 'allowedUserIds') setNewAllowedId('');
    else setNewBlockedId('');
  };

  const removeUserIdFromList = (field: 'allowedUserIds' | 'blockedUserIds', target: string) => {
    if (!draftSettings) return;
    setDraftSettings({
      ...draftSettings,
      [field]: draftSettings[field].filter((id) => id !== target),
    });
  };

  if (!isOpen) return null;

  const visibleHistory =
    historyScope === 'all' && canManage
      ? payload?.allHistory ?? []
      : payload?.history ?? [];

  const canSubmit =
    !submitting &&
    !loading &&
    !accessBlockedReason &&
    preview.raw > 0 &&
    !preview.validationError &&
    preview.toAmount > 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-[#D4AF37]/50 bg-gradient-to-b from-[#200C3B] via-[#140726] to-[#0B0415] text-[#FAF5E8] shadow-[0_0_55px_rgba(168,85,247,0.35),0_0_24px_rgba(212,175,55,0.22)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Subtle top gold hairline accent */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-[#F6D57A] to-transparent" />

        {/* HEADER */}
        <div className="flex items-center justify-between border-b border-[#D4AF37]/25 px-4 py-3.5 sm:px-5">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#F6D57A]/50 bg-gradient-to-br from-[#F6D57A]/25 to-[#9333EA]/30 text-[#F6D57A] shadow-inner">
              <ArrowLeftRight className="h-4.5 w-4.5" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold tracking-tight bg-gradient-to-r from-[#FCE79E] via-[#F6D57A] to-[#D8B4FE] bg-clip-text text-transparent">
                Wallet Exchange
              </h2>
              <p className="text-[11px] text-[#C4B5FD]">
                Instant real balance swap
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => void fetchExchangeState()}
              disabled={loading}
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-purple-400/30 bg-purple-950/50 text-[#D8B4FE] hover:border-[#F6D57A]/50 hover:text-[#F6D57A] transition-colors cursor-pointer disabled:opacity-50"
              aria-label="Refresh wallet balances"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-[#E9D5FF] hover:border-[#F6D57A]/50 hover:text-white transition-colors cursor-pointer"
              aria-label="Close Wallet Exchange"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* REAL DUAL BALANCES */}
        <div className="grid grid-cols-2 gap-2.5 px-4 pt-3.5 sm:px-5">
          <div className="relative overflow-hidden rounded-2xl border border-[#F6D57A]/40 bg-gradient-to-br from-[#2B1B0E]/90 via-[#1D1130]/90 to-[#120722] p-3">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#F6D57A]/50 bg-[#D4AF37]/20 text-[#F6D57A]">
                <Coins className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#F6D57A]/80">
                  My Coins
                </p>
                <p className="truncate font-mono text-lg sm:text-xl font-bold text-[#FCE79E] tabular-nums">
                  {userCoins.toLocaleString()}
                </p>
              </div>
            </div>
          </div>

          <div className="relative overflow-hidden rounded-2xl border border-purple-400/45 bg-gradient-to-br from-[#2F1154]/90 via-[#1C0B36]/90 to-[#100521] p-3">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-purple-300/50 bg-purple-500/25 text-[#E9D5FF]">
                <Diamond className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#D8B4FE]">
                  My Diamonds
                </p>
                <p className="truncate font-mono text-lg sm:text-xl font-bold text-[#F3E8FF] tabular-nums">
                  {userDiamonds.toLocaleString()}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* TABS */}
        <div className="flex items-center gap-1.5 px-4 pt-3 sm:px-5">
          <button
            type="button"
            onClick={() => setTab('exchange')}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-bold transition-all cursor-pointer ${
              tab === 'exchange'
                ? 'bg-gradient-to-r from-[#D4AF37] via-[#F6D57A] to-[#D4AF37] text-[#1A0B2E] shadow-[0_0_16px_rgba(246,213,122,0.35)]'
                : 'border border-purple-400/25 bg-[#1B0B33]/80 text-[#D8B4FE] hover:border-[#F6D57A]/40'
            }`}
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
            Exchange
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('history');
              void fetchExchangeState();
            }}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-bold transition-all cursor-pointer ${
              tab === 'history'
                ? 'bg-gradient-to-r from-[#D4AF37] via-[#F6D57A] to-[#D4AF37] text-[#1A0B2E] shadow-[0_0_16px_rgba(246,213,122,0.35)]'
                : 'border border-purple-400/25 bg-[#1B0B33]/80 text-[#D8B4FE] hover:border-[#F6D57A]/40'
            }`}
          >
            <History className="h-3.5 w-3.5" />
            History
          </button>
          {canManage && (
            <button
              type="button"
              onClick={() => {
                setTab('settings');
                setSettingsMsg(null);
              }}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-bold transition-all cursor-pointer ${
                tab === 'settings'
                  ? 'bg-gradient-to-r from-[#9333EA] via-[#C084FC] to-[#D4AF37] text-white shadow-[0_0_18px_rgba(192,132,252,0.4)]'
                  : 'border border-purple-400/25 bg-[#1B0B33]/80 text-[#D8B4FE] hover:border-[#F6D57A]/40'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Owner
            </button>
          )}
        </div>

        {/* SCROLLABLE BODY */}
        <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-5 space-y-3.5">
          {/* EXCHANGE TAB */}
          {tab === 'exchange' && (
            <div className="space-y-3.5">
              {/* Direction Switcher */}
              <div className="grid grid-cols-2 gap-2 rounded-2xl border border-purple-400/30 bg-[#100521] p-1.5">
                <button
                  type="button"
                  onClick={() => handleSwitchDirection('coins_to_diamonds')}
                  className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition-all cursor-pointer ${
                    direction === 'coins_to_diamonds'
                      ? 'bg-gradient-to-r from-[#D4AF37]/95 to-[#9333EA]/90 text-white shadow-md'
                      : 'text-[#C4B5FD] hover:text-white'
                  }`}
                >
                  <Coins className="h-3.5 w-3.5 text-[#FCE79E]" />
                  Coins → Diamonds
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchDirection('diamonds_to_coins')}
                  className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition-all cursor-pointer ${
                    direction === 'diamonds_to_coins'
                      ? 'bg-gradient-to-r from-[#9333EA]/95 to-[#D4AF37]/90 text-white shadow-md'
                      : 'text-[#C4B5FD] hover:text-white'
                  }`}
                >
                  <Diamond className="h-3.5 w-3.5 text-[#E9D5FF]" />
                  Diamonds → Coins
                </button>
              </div>

              {/* Rate Banner */}
              <div className="flex items-center justify-between rounded-xl border border-[#D4AF37]/30 bg-[#1D0B36]/80 px-3.5 py-2 text-xs">
                <span className="text-[#C4B5FD]">Live Exchange Rate</span>
                <span className="font-mono font-bold text-[#F6D57A] tabular-nums">
                  {preview.rateLabel}
                </span>
              </div>

              {/* Access / Pause Warning */}
              {accessBlockedReason && (
                <div className="flex items-start gap-2.5 rounded-xl border border-rose-400/40 bg-rose-950/50 px-3.5 py-2.5 text-xs text-rose-200">
                  <Lock className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
                  <span>{accessBlockedReason}</span>
                </div>
              )}

              {/* Amount Input */}
              <div className="rounded-2xl border border-[#D4AF37]/35 bg-[#120624] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-[#D8B4FE]">
                    {direction === 'coins_to_diamonds' ? 'Coins to Exchange' : 'Diamonds to Exchange'}
                  </span>
                  <span className="font-mono text-[#F6D57A]/90 tabular-nums">
                    Min:{' '}
                    {(direction === 'coins_to_diamonds'
                      ? settings?.minCoins ?? 100
                      : settings?.minDiamonds ?? 10
                    ).toLocaleString()}
                  </span>
                </div>

                <div className="flex items-center gap-2 rounded-xl border border-purple-400/35 bg-[#0A0314] px-3 py-2.5 focus-within:border-[#F6D57A]">
                  {direction === 'coins_to_diamonds' ? (
                    <Coins className="h-5 w-5 shrink-0 text-[#F6D57A]" />
                  ) : (
                    <Diamond className="h-5 w-5 shrink-0 text-[#C084FC]" />
                  )}
                  <input
                    type="text"
                    inputMode="numeric"
                    value={amountInput}
                    onChange={(e) => handleAmountChange(e.target.value)}
                    placeholder={
                      direction === 'coins_to_diamonds' ? 'Enter Coins amount' : 'Enter Diamonds amount'
                    }
                    className="w-full bg-transparent font-mono text-lg font-bold text-white placeholder-[#7C689E] outline-none tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={() => handlePreset('max')}
                    className="shrink-0 rounded-lg border border-[#F6D57A]/45 bg-[#D4AF37]/15 px-2.5 py-1 text-[10px] font-bold uppercase text-[#F6D57A] hover:bg-[#D4AF37]/25 cursor-pointer"
                  >
                    Max
                  </button>
                </div>

                {/* Preset Chips */}
                <div className="grid grid-cols-4 gap-1.5">
                  {(['min', '25', '50', 'max'] as const).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => handlePreset(preset)}
                      className="rounded-lg border border-purple-400/25 bg-[#1B0B33] py-1.5 text-[11px] font-semibold text-[#E9D5FF] hover:border-[#F6D57A]/50 hover:text-[#F6D57A] transition-colors cursor-pointer"
                    >
                      {preset === 'min' ? 'Min' : preset === 'max' ? 'Max' : `${preset}%`}
                    </button>
                  ))}
                </div>
              </div>

              {/* Preview Card */}
              <div className="rounded-2xl border border-purple-400/30 bg-gradient-to-br from-[#230E42]/90 to-[#120624]/95 p-3.5 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[#C4B5FD]">You Send</span>
                  <span className="font-mono font-bold text-white tabular-nums">
                    {preview.fromAmount.toLocaleString()}{' '}
                    {direction === 'coins_to_diamonds' ? 'Coins' : 'Diamonds'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#C4B5FD]">You Receive</span>
                  <span className="font-mono text-sm font-bold text-[#F6D57A] tabular-nums">
                    +{preview.toAmount.toLocaleString()}{' '}
                    {direction === 'coins_to_diamonds' ? 'Diamonds' : 'Coins'}
                  </span>
                </div>
                {preview.remainder > 0 && (
                  <p className="rounded-lg border border-amber-400/30 bg-amber-950/35 px-2.5 py-1.5 text-[11px] text-amber-200">
                    {preview.remainder.toLocaleString()} extra Coins will stay safe in your wallet.
                  </p>
                )}
                <div className="border-t border-purple-400/20 pt-2 flex items-center justify-between text-[11px] text-[#B8A5E0]">
                  <span>Balance After</span>
                  <span className="font-mono tabular-nums">
                    {preview.coinsAfter.toLocaleString()} C · {preview.diamondsAfter.toLocaleString()} D
                  </span>
                </div>
              </div>

              {/* Inline Validation / Error */}
              {(errorMsg || preview.validationError) && (
                <div className="rounded-xl border border-rose-400/40 bg-rose-950/50 px-3.5 py-2.5 text-xs font-medium text-rose-200">
                  {errorMsg || preview.validationError}
                </div>
              )}

              {/* Success Receipt */}
              {successTx && (
                <div className="rounded-2xl border border-emerald-400/45 bg-emerald-950/45 px-3.5 py-3 text-xs space-y-1">
                  <div className="flex items-center gap-1.5 font-bold text-emerald-300">
                    <CheckCircle2 className="h-4 w-4" />
                    Exchange Completed Successfully!
                  </div>
                  <p className="text-emerald-100/90 tabular-nums">
                    {successTx.direction === 'coins_to_diamonds'
                      ? `${successTx.fromAmount.toLocaleString()} Coins → +${successTx.toAmount.toLocaleString()} Diamonds`
                      : `${successTx.fromAmount.toLocaleString()} Diamonds → +${successTx.toAmount.toLocaleString()} Coins`}
                  </p>
                  <p className="font-mono text-[10px] text-emerald-200/75">
                    TX ID: {successTx.txId}
                  </p>
                </div>
              )}

              {/* Submit Button */}
              <button
                type="button"
                disabled={!canSubmit}
                onClick={() => void handleExecuteExchange()}
                className="w-full rounded-2xl bg-gradient-to-r from-[#D4AF37] via-[#F6D57A] to-[#B45309] py-3.5 text-sm font-extrabold tracking-wide text-[#19082E] shadow-[0_0_24px_rgba(246,213,122,0.35)] hover:brightness-110 transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed disabled:shadow-none"
              >
                {submitting
                  ? 'Processing Secure Exchange...'
                  : direction === 'coins_to_diamonds'
                    ? 'Exchange Coins to Diamonds'
                    : 'Exchange Diamonds to Coins'}
              </button>

              <p className="flex items-center justify-center gap-1.5 text-[10px] text-[#A78BFA]/85">
                <ShieldCheck className="h-3.5 w-3.5 text-[#F6D57A]" />
                Atomic server protection · Prevents double exchange & negative balance
              </p>
            </div>
          )}

          {/* HISTORY TAB */}
          {tab === 'history' && (
            <div className="space-y-3">
              {canManage && (
                <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-purple-400/25 bg-[#100521] p-1">
                  <button
                    type="button"
                    onClick={() => setHistoryScope('mine')}
                    className={`rounded-lg py-1.5 text-xs font-bold cursor-pointer ${
                      historyScope === 'mine'
                        ? 'bg-[#D4AF37] text-[#1A0B2E]'
                        : 'text-[#C4B5FD] hover:text-white'
                    }`}
                  >
                    My History ({payload?.history.length ?? 0})
                  </button>
                  <button
                    type="button"
                    onClick={() => setHistoryScope('all')}
                    className={`rounded-lg py-1.5 text-xs font-bold cursor-pointer ${
                      historyScope === 'all'
                        ? 'bg-purple-600 text-white'
                        : 'text-[#C4B5FD] hover:text-white'
                    }`}
                  >
                    All Users ({payload?.allHistory?.length ?? 0})
                  </button>
                </div>
              )}

              {visibleHistory.length === 0 ? (
                <div className="rounded-2xl border border-purple-400/20 bg-[#120624] py-10 px-4 text-center space-y-2">
                  <History className="mx-auto h-8 w-8 text-purple-400/60" />
                  <p className="text-sm font-semibold text-[#E9D5FF]">No exchange transactions yet</p>
                  <p className="text-xs text-[#9D89C2]">
                    Every real Coins ↔ Diamonds exchange appears here permanently.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {visibleHistory.map((tx) => {
                    const c2d = tx.direction === 'coins_to_diamonds';
                    return (
                      <div
                        key={tx.txId}
                        className="rounded-2xl border border-[#D4AF37]/25 bg-gradient-to-br from-[#1C0C35] to-[#110622] p-3 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10px] font-bold ${
                              c2d
                                ? 'border border-[#F6D57A]/40 bg-[#D4AF37]/15 text-[#F6D57A]'
                                : 'border border-purple-300/40 bg-purple-500/20 text-[#E9D5FF]'
                            }`}
                          >
                            {c2d ? 'Coins → Diamonds' : 'Diamonds → Coins'}
                          </span>
                          <span className="text-[10px] text-[#A996CE]">
                            {formatDateTime(tx.timestamp)}
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <p className="font-mono text-sm font-bold text-white tabular-nums">
                            -{tx.fromAmount.toLocaleString()} {c2d ? 'C' : 'D'}{' '}
                            <span className="text-[#F6D57A]">→</span> +{tx.toAmount.toLocaleString()}{' '}
                            {c2d ? 'D' : 'C'}
                          </p>
                          <span className="text-[10px] font-semibold text-emerald-300">
                            Completed
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-[10px] text-[#B8A5E0] font-mono tabular-nums">
                          <span>Rate: {tx.rateLabel}</span>
                          <span>
                            {tx.coinsBefore.toLocaleString()}→{tx.coinsAfter.toLocaleString()}C ·{' '}
                            {tx.diamondsBefore.toLocaleString()}→{tx.diamondsAfter.toLocaleString()}D
                          </span>
                        </div>

                        <div className="flex items-center justify-between text-[10px] text-[#8E7AB5] font-mono">
                          <span>{tx.txId}</span>
                          {historyScope === 'all' && <span>{tx.userName}</span>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* OWNER / ADMIN SETTINGS TAB */}
          {tab === 'settings' && canManage && draftSettings && (
            <div className="space-y-3.5">
              <div className="rounded-2xl border border-[#D4AF37]/35 bg-[#1B0B33] p-3.5 space-y-3">
                <p className="text-xs font-bold uppercase tracking-wider text-[#F6D57A]">
                  Exchange Permissions
                </p>

                {(
                  [
                    {
                      key: 'enabled' as const,
                      label: 'Master Wallet Exchange',
                      sub: 'Turn OFF to pause all exchanges immediately',
                    },
                    {
                      key: 'allowCoinsToDiamonds' as const,
                      label: 'Allow Coins → Diamonds',
                      sub: 'Users can convert real Coins into Diamonds',
                    },
                    {
                      key: 'allowDiamondsToCoins' as const,
                      label: 'Allow Diamonds → Coins',
                      sub: 'Users can convert real Diamonds into Coins',
                    },
                    {
                      key: 'restrictedMode' as const,
                      label: 'Approved Users Only Mode',
                      sub: 'Only users listed in Allowlist (or Admins) can exchange',
                    },
                  ] as const
                ).map((item) => {
                  const active = Boolean(draftSettings[item.key]);
                  return (
                    <div key={item.key} className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-white">{item.label}</p>
                        <p className="text-[10px] text-[#A996CE]">{item.sub}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setDraftSettings({
                            ...draftSettings,
                            [item.key]: !active,
                          })
                        }
                        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors cursor-pointer ${
                          active ? 'bg-gradient-to-r from-[#D4AF37] to-[#9333EA]' : 'bg-white/15'
                        }`}
                        aria-label={`Toggle ${item.label}`}
                      >
                        <span
                          className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                            active ? 'left-5.5' : 'left-0.5'
                          }`}
                        />
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="rounded-2xl border border-purple-400/35 bg-[#1B0B33] p-3.5 space-y-3">
                <p className="text-xs font-bold uppercase tracking-wider text-[#F6D57A]">
                  Exchange Rates & Limits
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="space-y-1">
                    <span className="text-[10px] font-semibold text-[#D8B4FE]">
                      Coins per 1 Diamond (C→D)
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={100000}
                      value={draftSettings.coinsPerDiamond}
                      onChange={(e) =>
                        setDraftSettings({
                          ...draftSettings,
                          coinsPerDiamond: Math.max(1, Math.floor(Number(e.target.value) || 1)),
                        })
                      }
                      className="w-full rounded-xl border border-[#D4AF37]/30 bg-[#0B0415] px-3 py-2 font-mono text-xs text-white outline-none focus:border-[#F6D57A]"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[10px] font-semibold text-[#D8B4FE]">
                      Coins per 1 Diamond (D→C)
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={100000}
                      value={draftSettings.coinsReceivedPerDiamond}
                      onChange={(e) =>
                        setDraftSettings({
                          ...draftSettings,
                          coinsReceivedPerDiamond: Math.max(
                            1,
                            Math.floor(Number(e.target.value) || 1)
                          ),
                        })
                      }
                      className="w-full rounded-xl border border-[#D4AF37]/30 bg-[#0B0415] px-3 py-2 font-mono text-xs text-white outline-none focus:border-[#F6D57A]"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[10px] font-semibold text-[#C4B5FD]">Min Coins</span>
                    <input
                      type="number"
                      min={1}
                      value={draftSettings.minCoins}
                      onChange={(e) =>
                        setDraftSettings({
                          ...draftSettings,
                          minCoins: Math.max(1, Math.floor(Number(e.target.value) || 1)),
                        })
                      }
                      className="w-full rounded-xl border border-purple-400/30 bg-[#0B0415] px-3 py-2 font-mono text-xs text-white outline-none focus:border-[#F6D57A]"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[10px] font-semibold text-[#C4B5FD]">Max Coins</span>
                    <input
                      type="number"
                      min={1}
                      value={draftSettings.maxCoins}
                      onChange={(e) =>
                        setDraftSettings({
                          ...draftSettings,
                          maxCoins: Math.max(1, Math.floor(Number(e.target.value) || 1)),
                        })
                      }
                      className="w-full rounded-xl border border-purple-400/30 bg-[#0B0415] px-3 py-2 font-mono text-xs text-white outline-none focus:border-[#F6D57A]"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[10px] font-semibold text-[#C4B5FD]">Min Diamonds</span>
                    <input
                      type="number"
                      min={1}
                      value={draftSettings.minDiamonds}
                      onChange={(e) =>
                        setDraftSettings({
                          ...draftSettings,
                          minDiamonds: Math.max(1, Math.floor(Number(e.target.value) || 1)),
                        })
                      }
                      className="w-full rounded-xl border border-purple-400/30 bg-[#0B0415] px-3 py-2 font-mono text-xs text-white outline-none focus:border-[#F6D57A]"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[10px] font-semibold text-[#C4B5FD]">Max Diamonds</span>
                    <input
                      type="number"
                      min={1}
                      value={draftSettings.maxDiamonds}
                      onChange={(e) =>
                        setDraftSettings({
                          ...draftSettings,
                          maxDiamonds: Math.max(1, Math.floor(Number(e.target.value) || 1)),
                        })
                      }
                      className="w-full rounded-xl border border-purple-400/30 bg-[#0B0415] px-3 py-2 font-mono text-xs text-white outline-none focus:border-[#F6D57A]"
                    />
                  </label>
                </div>
              </div>

              {/* Allowlist & Blocklist */}
              <div className="rounded-2xl border border-purple-400/35 bg-[#1B0B33] p-3.5 space-y-3">
                <p className="text-xs font-bold uppercase tracking-wider text-[#F6D57A]">
                  User Access Control
                </p>

                <div className="space-y-1.5">
                  <span className="text-[10px] font-semibold text-emerald-300">
                    Allowed User IDs (when Approved Only Mode is ON)
                  </span>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={newAllowedId}
                      onChange={(e) => setNewAllowedId(e.target.value)}
                      placeholder="Numeric ID or User ID"
                      className="flex-1 rounded-xl border border-purple-400/30 bg-[#0B0415] px-3 py-1.5 font-mono text-xs text-white outline-none focus:border-emerald-400"
                    />
                    <button
                      type="button"
                      onClick={() => addUserIdToList('allowedUserIds', newAllowedId)}
                      className="inline-flex items-center gap-1 rounded-xl border border-emerald-400/40 bg-emerald-500/20 px-2.5 py-1.5 text-xs font-bold text-emerald-200 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add
                    </button>
                  </div>
                  {draftSettings.allowedUserIds.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {draftSettings.allowedUserIds.map((id) => (
                        <span
                          key={id}
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/30 bg-emerald-950/60 px-2 py-0.5 font-mono text-[10px] text-emerald-200"
                        >
                          {id}
                          <button
                            type="button"
                            onClick={() => removeUserIdFromList('allowedUserIds', id)}
                            className="text-emerald-300 hover:text-white cursor-pointer"
                            aria-label={`Remove ${id}`}
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-1.5 border-t border-purple-400/20 pt-2.5">
                  <span className="text-[10px] font-semibold text-rose-300">
                    Blocked User IDs (Denied Exchange Permission)
                  </span>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={newBlockedId}
                      onChange={(e) => setNewBlockedId(e.target.value)}
                      placeholder="Numeric ID or User ID"
                      className="flex-1 rounded-xl border border-purple-400/30 bg-[#0B0415] px-3 py-1.5 font-mono text-xs text-white outline-none focus:border-rose-400"
                    />
                    <button
                      type="button"
                      onClick={() => addUserIdToList('blockedUserIds', newBlockedId)}
                      className="inline-flex items-center gap-1 rounded-xl border border-rose-400/40 bg-rose-500/20 px-2.5 py-1.5 text-xs font-bold text-rose-200 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Block
                    </button>
                  </div>
                  {draftSettings.blockedUserIds.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {draftSettings.blockedUserIds.map((id) => (
                        <span
                          key={id}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-400/30 bg-rose-950/60 px-2 py-0.5 font-mono text-[10px] text-rose-200"
                        >
                          {id}
                          <button
                            type="button"
                            onClick={() => removeUserIdFromList('blockedUserIds', id)}
                            className="text-rose-300 hover:text-white cursor-pointer"
                            aria-label={`Unblock ${id}`}
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {settingsMsg && (
                <div
                  className={`rounded-xl border px-3.5 py-2 text-xs font-medium ${
                    settingsMsg.ok
                      ? 'border-emerald-400/40 bg-emerald-950/50 text-emerald-200'
                      : 'border-rose-400/40 bg-rose-950/50 text-rose-200'
                  }`}
                >
                  {settingsMsg.text}
                </div>
              )}

              <button
                type="button"
                disabled={savingSettings}
                onClick={() => void handleSaveSettings()}
                className="w-full rounded-2xl bg-gradient-to-r from-[#9333EA] via-[#C084FC] to-[#D4AF37] py-3 text-sm font-extrabold text-white shadow-[0_0_20px_rgba(168,85,247,0.35)] hover:brightness-110 transition-all cursor-pointer disabled:opacity-50"
              >
                {savingSettings ? 'Saving Settings...' : 'Save Owner Settings'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
