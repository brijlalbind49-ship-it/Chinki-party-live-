import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Coins,
  Copy,
  Crown,
  ExternalLink,
  History,
  Receipt,
  ShieldCheck,
  Sparkles,
  Store,
  X,
} from 'lucide-react';
import type {
  InventoryItemRecord,
  PaymentMethod,
  PaymentOrder,
  PaymentReceipt,
  RechargePackage,
  StoreCategory,
  UserProfile,
} from '../types';
import { RECHARGE_PACKAGES } from '../lib/constants';
import { copyTextReliable } from '../lib/shareUrl';

export interface VerifiedPaymentPayload {
  wallet: { coins: number; beans: number; gems: number };
  unlocks: { vipLevel: number; ownedItems: string[] };
  inventoryItems?: InventoryItemRecord[];
  equippedByCategory?: Partial<Record<StoreCategory | 'VIP' | 'Gift', string>>;
  order: PaymentOrder;
  receipt: PaymentReceipt;
}

interface RechargeStoreModalProps {
  isOpen: boolean;
  initialTab?: 'store' | 'history';
  user: UserProfile;
  onClose: () => void;
  onPaymentVerified: (payload: VerifiedPaymentPayload) => void;
}

function getSafeUpiHref(rawUrl?: string): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (/^(tez:\/\/|paytmmp:\/\/|upi:\/\/)/i.test(trimmed)) {
    return trimmed;
  }
  return null;
}

function formatDateTime(ts: number): string {
  try {
    return new Date(ts).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return new Date(ts).toISOString();
  }
}

export function RechargeStoreModal({
  isOpen,
  initialTab = 'store',
  user,
  onClose,
  onPaymentVerified,
}: RechargeStoreModalProps) {
  const [tab, setTab] = useState<'store' | 'history'>(initialTab);
  const [packages, setPackages] = useState<RechargePackage[]>(RECHARGE_PACKAGES);
  const [selectedPackageId, setSelectedPackageId] = useState<string>('pkg-500');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('google_pay');
  const [activeOrder, setActiveOrder] = useState<PaymentOrder | null>(null);
  const [transactionRef, setTransactionRef] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [history, setHistory] = useState<PaymentOrder[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [activeReceipt, setActiveReceipt] = useState<PaymentReceipt | null>(null);
  const [copiedReceipt, setCopiedReceipt] = useState(false);
  const [copiedVpa, setCopiedVpa] = useState(false);

  const loadPackages = useCallback(async () => {
    try {
      const res = await fetch('/api/recharge/packages');
      if (!res.ok) return;
      const data = (await res.json()) as { packages?: RechargePackage[] };
      if (Array.isArray(data.packages) && data.packages.length > 0) {
        setPackages(data.packages);
      }
    } catch {
      // Keep bundled defaults
    }
  }, []);

  const loadHistory = useCallback(async () => {
    if (!user.id) return;
    setLoadingHistory(true);
    try {
      const res = await fetch(`/api/recharge/history?userId=${encodeURIComponent(user.id)}`);
      if (!res.ok) return;
      const data = (await res.json()) as { orders?: PaymentOrder[] };
      if (Array.isArray(data.orders)) {
        setHistory(data.orders);
      }
    } catch {
      // Ignore transient error
    } finally {
      setLoadingHistory(false);
    }
  }, [user.id]);

  useEffect(() => {
    if (!isOpen) return;
    setTab(initialTab);
    setErrorMsg(null);
    setSuccessMsg(null);
    setActiveReceipt(null);
    void loadPackages();
    void loadHistory();
  }, [isOpen, initialTab, loadPackages, loadHistory]);

  if (!isOpen) return null;

  const selectedPackage = packages.find((p) => p.id === selectedPackageId) ?? packages[0];

  const handleCreateOrder = async () => {
    if (!selectedPackage) return;
    setBusy(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch('/api/recharge/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          numericId: user.numericId,
          userName: user.name,
          packageId: selectedPackage.id,
          paymentMethod,
        }),
      });
      const data = (await res.json()) as { order?: PaymentOrder; error?: string };
      if (!res.ok || !data.order) {
        setErrorMsg(data.error || 'Could not initiate payment order.');
        return;
      }
      setActiveOrder(data.order);
      setTransactionRef('');
      void loadHistory();
    } catch {
      setErrorMsg('Network error while creating payment order.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeOrder) return;
    const cleanedRef = transactionRef.trim().replace(/[^A-Za-z0-9]/g, '');
    if (activeOrder.gatewayMode !== 'live_paytm' && cleanedRef.length < 8) {
      setErrorMsg('Please enter an 8–32 character UPI / Transaction Reference (UTR).');
      return;
    }

    setBusy(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch('/api/recharge/verify-payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: activeOrder.orderId,
          userId: user.id,
          orderToken: activeOrder.orderToken,
          transactionRef: cleanedRef,
          paidAmountInr: activeOrder.amountInr,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        order?: PaymentOrder;
        receipt?: PaymentReceipt;
        wallet?: { coins: number; beans: number; gems: number };
        unlocks?: { vipLevel: number; ownedItems: string[] };
      };
      if (!res.ok || !data.ok || !data.wallet || !data.unlocks || !data.order || !data.receipt) {
        setErrorMsg(data.error || 'Payment verification failed. Coins were NOT added.');
        return;
      }
      onPaymentVerified({
        wallet: data.wallet,
        unlocks: data.unlocks,
        order: data.order,
        receipt: data.receipt,
      });
      setActiveOrder(null);
      setTransactionRef('');
      setActiveReceipt(data.receipt);
      setSuccessMsg(
        `Verified! +${data.order.totalCoins.toLocaleString()} Coins${
          data.order.vipLevel > 0 ? ` & VIP ${data.order.vipLevel}` : ''
        } credited.`
      );
      void loadHistory();
    } catch {
      setErrorMsg('Network error during server verification.');
    } finally {
      setBusy(false);
    }
  };

  const handleOpenReceipt = async (orderId: string) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/recharge/receipt/${encodeURIComponent(orderId)}?userId=${encodeURIComponent(user.id)}`
      );
      const data = (await res.json()) as { receipt?: PaymentReceipt; error?: string };
      if (!res.ok || !data.receipt) {
        setErrorMsg(data.error || 'Could not load payment receipt.');
        return;
      }
      setActiveReceipt(data.receipt);
    } catch {
      setErrorMsg('Network error loading receipt.');
    } finally {
      setBusy(false);
    }
  };

  const handleCopyReceipt = async (receipt: PaymentReceipt) => {
    const lines = [
      'CHINKI PARTY LIVE — OFFICIAL PAYMENT RECEIPT',
      `Receipt No: ${receipt.receiptNumber}`,
      `Order ID: ${receipt.orderId}`,
      `User: ${receipt.userName} (ID: ${receipt.numericId})`,
      `Method: ${receipt.paymentMethodLabel}`,
      `Transaction Ref (UTR): ${receipt.transactionRef}`,
      `Amount Paid: ₹${receipt.amountInr}`,
      `Base Coins: ${receipt.baseCoins.toLocaleString()}`,
      `Bonus Coins: +${receipt.bonusCoins.toLocaleString()}`,
      `Total Coins Credited: ${receipt.totalCoins.toLocaleString()}`,
      ...(receipt.vipLevel > 0
        ? [`VIP Unlocked: VIP ${receipt.vipLevel} (${receipt.rewards.join(', ')})`]
        : []),
      `Verified At: ${formatDateTime(receipt.verifiedAt)}`,
      'Status: VERIFIED & PAID',
    ];
    const ok = await copyTextReliable(lines.join('\n'));
    if (ok) {
      setCopiedReceipt(true);
      setTimeout(() => setCopiedReceipt(false), 2000);
    }
  };

  const safeUpiHref = activeOrder ? getSafeUpiHref(activeOrder.upiUrl) : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 sm:p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Recharge Store"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl border border-[#D4AF37]/45 bg-[#0B0907] text-[#FAF5E8] shadow-[0_24px_80px_rgba(0,0,0,0.9)] flex flex-col max-h-[90vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#D4AF37]/25 bg-gradient-to-r from-[#1A1307] via-[#0E0B07] to-[#1A1307] px-5 py-4 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#F6D57A]/50 bg-[#D4AF37]/15 text-[#F6D57A]">
              <Store className="h-4.5 w-4.5" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold gold-text truncate">
                Recharge Store
              </h2>
              <p className="text-[11px] text-[#B8AD92] truncate">
                Google Pay &amp; Paytm · Verified Server Credit
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Recharge Store"
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-[#B8AD92] hover:text-[#F6D57A] cursor-pointer"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        {/* Balance + VIP Status Strip */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 bg-[#120E09] px-5 py-2.5 text-xs shrink-0">
          <div className="flex items-center gap-2">
            <Coins className="h-4 w-4 text-[#F6D57A]" />
            <span className="text-[#B8AD92]">Wallet:</span>
            <span className="font-mono font-bold text-[#F6D57A] tabular-nums">
              {user.coins.toLocaleString()} Coins
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {user.svipLevel > 0 ? (
              <span className="inline-flex items-center gap-1 rounded-lg border border-[#F6D57A]/50 bg-[#D4AF37]/15 px-2 py-0.5 font-mono text-[10px] font-bold text-[#FCE39A]">
                <Crown className="h-3 w-3" />
                VIP {user.svipLevel} Active
              </span>
            ) : (
              <span className="text-[11px] text-[#B8AD92]">Unlock VIP 1 / VIP 2</span>
            )}
          </div>
        </div>

        {/* Mode Tabs */}
        {!activeReceipt && (
          <div className="grid grid-cols-2 gap-2 border-b border-white/10 bg-[#0D0A07] px-5 py-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setTab('store');
                setErrorMsg(null);
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold cursor-pointer transition-colors ${
                tab === 'store'
                  ? 'gold-btn'
                  : 'border border-white/10 bg-white/5 text-[#B8AD92] hover:text-white'
              }`}
            >
              <Coins className="h-3.5 w-3.5" />
              Packages
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('history');
                setActiveOrder(null);
                setErrorMsg(null);
                void loadHistory();
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold cursor-pointer transition-colors ${
                tab === 'history'
                  ? 'gold-btn'
                  : 'border border-white/10 bg-white/5 text-[#B8AD92] hover:text-white'
              }`}
            >
              <History className="h-3.5 w-3.5" />
              History &amp; Receipts ({history.length})
            </button>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {errorMsg && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-500/45 bg-rose-950/50 px-3.5 py-2.5 text-xs text-rose-200">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="flex items-start gap-2 rounded-xl border border-emerald-500/45 bg-emerald-950/45 px-3.5 py-2.5 text-xs text-emerald-200">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* RECEIPT VIEW */}
          {activeReceipt ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {
                    setActiveReceipt(null);
                    setTab('history');
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F6D57A] hover:underline cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back to History
                </button>
                <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/50 bg-emerald-500/15 px-2.5 py-1 text-[10px] font-bold text-emerald-300">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  SERVER VERIFIED
                </span>
              </div>

              <div className="rounded-2xl border border-[#D4AF37]/45 bg-gradient-to-b from-[#17120A] to-[#0D0A06] p-4 sm:p-5 space-y-3.5 shadow-[0_12px_40px_rgba(0,0,0,0.6)]">
                <div className="flex items-center justify-between border-b border-[#D4AF37]/20 pb-3">
                  <div className="flex items-center gap-2">
                    <Receipt className="h-5 w-5 text-[#F6D57A]" />
                    <div>
                      <p className="font-display text-sm font-bold gold-text">Payment Receipt</p>
                      <p className="font-mono text-[10px] text-[#B8AD92]">
                        {activeReceipt.receiptNumber}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-lg font-extrabold text-[#FAF5E8] tabular-nums">
                      ₹{activeReceipt.amountInr.toLocaleString()}
                    </p>
                    <p className="text-[10px] text-emerald-300 font-semibold">Paid &amp; Verified</p>
                  </div>
                </div>

                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#B8AD92]">Account</span>
                    <span className="font-semibold text-[#FAF5E8]">
                      {activeReceipt.userName} (ID: {activeReceipt.numericId})
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#B8AD92]">Order ID</span>
                    <span className="font-mono text-[11px] text-[#FAF5E8]">
                      {activeReceipt.orderId}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#B8AD92]">Payment App</span>
                    <span className="font-semibold text-[#FAF5E8]">
                      {activeReceipt.paymentMethodLabel}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#B8AD92]">Transaction Ref (UTR)</span>
                    <span className="font-mono text-[11px] text-[#F6D57A]">
                      {activeReceipt.transactionRef}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#B8AD92]">Verified Time</span>
                    <span className="font-mono text-[11px] text-[#FAF5E8]">
                      {formatDateTime(activeReceipt.verifiedAt)}
                    </span>
                  </div>
                </div>

                <div className="rounded-xl border border-[#D4AF37]/25 bg-black/40 p-3 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[#B8AD92]">Base Coins</span>
                    <span className="font-mono font-bold text-[#FAF5E8] tabular-nums">
                      {activeReceipt.baseCoins.toLocaleString()} Coins
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#B8AD92]">Bonus Coins</span>
                    <span className="font-mono font-bold text-emerald-300 tabular-nums">
                      +{activeReceipt.bonusCoins.toLocaleString()} Coins
                    </span>
                  </div>
                  <div className="flex items-center justify-between border-t border-white/10 pt-1.5">
                    <span className="font-bold text-[#F6D57A]">Total Wallet Credited</span>
                    <span className="font-mono font-extrabold text-[#F6D57A] tabular-nums">
                      +{activeReceipt.totalCoins.toLocaleString()} Coins
                    </span>
                  </div>
                </div>

                {activeReceipt.vipLevel > 0 && (
                  <div className="rounded-xl border border-amber-400/35 bg-[#1B1306] p-3 space-y-1">
                    <p className="flex items-center gap-1.5 text-xs font-bold text-[#FDE047]">
                      <Crown className="h-3.5 w-3.5" />
                      VIP {activeReceipt.vipLevel} Rewards Unlocked
                    </p>
                    <p className="text-[11px] text-amber-100/90">
                      Equipped in your profile: {activeReceipt.rewards.join(' · ')}
                    </p>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => void handleCopyReceipt(activeReceipt)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#D4AF37]/40 bg-[#15110A] py-2.5 text-xs font-bold text-[#F6D57A] hover:border-[#F6D57A] cursor-pointer"
                  >
                    {copiedReceipt ? (
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copiedReceipt ? 'Copied Receipt' : 'Copy Receipt'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveReceipt(null);
                      setTab('store');
                    }}
                    className="gold-btn rounded-xl py-2.5 text-xs font-bold cursor-pointer"
                  >
                    Buy Another Pack
                  </button>
                </div>
              </div>
            </div>
          ) : tab === 'store' ? (
            activeOrder ? (
              /* CHECKOUT & SERVER VERIFICATION STEP */
              <form onSubmit={handleVerifyPayment} className="space-y-4">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveOrder(null);
                      setErrorMsg(null);
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#F6D57A] hover:underline cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Change Package
                  </button>
                  <span className="font-mono text-[10px] text-[#B8AD92]">
                    {activeOrder.orderId}
                  </span>
                </div>

                <div className="rounded-2xl border border-[#D4AF37]/40 bg-[#141009] p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-[11px] text-[#B8AD92]">Selected Package</p>
                      <p className="font-display text-lg font-bold text-[#FAF5E8] tabular-nums">
                        ₹{activeOrder.amountInr.toLocaleString()} →{' '}
                        {activeOrder.totalCoins.toLocaleString()} Coins
                      </p>
                    </div>
                    <span
                      className={`rounded-xl px-3 py-1.5 text-xs font-bold ${
                        activeOrder.paymentMethod === 'google_pay'
                          ? 'bg-sky-500/20 text-sky-200 border border-sky-400/40'
                          : 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/40'
                      }`}
                    >
                      {activeOrder.paymentMethod === 'google_pay' ? 'Google Pay' : 'Paytm'}
                    </span>
                  </div>

                  {activeOrder.bonusCoins > 0 && (
                    <p className="text-[11px] text-emerald-300 font-semibold">
                      Includes +{activeOrder.bonusCoins.toLocaleString()} Bonus Coins
                      {activeOrder.vipLevel > 0
                        ? ` + VIP ${activeOrder.vipLevel} (${activeOrder.rewards.join(' & ')})`
                        : ''}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {safeUpiHref && (
                      <a
                        href={safeUpiHref}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0EA5E9] to-[#2563EB] px-3.5 py-2 text-xs font-bold text-white shadow-md hover:opacity-95"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        Open {activeOrder.paymentMethod === 'google_pay' ? 'Google Pay' : 'Paytm'} App
                      </a>
                    )}
                    {activeOrder.merchantVpa && (
                      <button
                        type="button"
                        onClick={async () => {
                          const ok = await copyTextReliable(activeOrder.merchantVpa || '');
                          if (ok) {
                            setCopiedVpa(true);
                            setTimeout(() => setCopiedVpa(false), 1800);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-black/40 px-3 py-2 font-mono text-[11px] text-[#FAF5E8] cursor-pointer"
                      >
                        {copiedVpa ? (
                          <Check className="h-3 w-3 text-emerald-400" />
                        ) : (
                          <Copy className="h-3 w-3 text-[#F6D57A]" />
                        )}
                        {activeOrder.merchantVpa}
                      </button>
                    )}
                  </div>
                </div>

                <div className="rounded-2xl border border-[#D4AF37]/30 bg-[#100D08] p-4 space-y-3">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="utr-input" className="text-xs font-bold text-[#FAF5E8]">
                        UPI / Gateway Transaction Reference (UTR)
                      </label>
                      {activeOrder.gatewayMode !== 'live_paytm' && (
                        <button
                          type="button"
                          onClick={() => {
                            const rand = `${
                              activeOrder.paymentMethod === 'google_pay' ? 'GPAY' : 'PTM'
                            }${Date.now().toString().slice(-8)}${Math.floor(10 + Math.random() * 89)}`;
                            setTransactionRef(rand);
                          }}
                          className="text-[10px] font-bold text-[#F6D57A] underline underline-offset-2 cursor-pointer"
                        >
                          Fill Test UTR
                        </button>
                      )}
                    </div>
                    <input
                      id="utr-input"
                      type="text"
                      required={activeOrder.gatewayMode !== 'live_paytm'}
                      maxLength={32}
                      value={transactionRef}
                      onChange={(e) => setTransactionRef(e.target.value.toUpperCase())}
                      placeholder="e.g. 436182904512"
                      className="w-full rounded-xl border border-[#D4AF37]/35 bg-[#070605] px-3.5 py-2.5 font-mono text-sm text-[#FAF5E8] placeholder:text-[#6B6558] focus:border-[#F6D57A] focus:outline-none"
                    />
                  </div>

                  <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-[#B8AD92]">
                    <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
                    <span>
                      Coins, bonus coins, and VIP rewards are credited only after server-side
                      signature and unique transaction verification. Duplicate orders or reused UTRs
                      are automatically rejected.
                    </span>
                  </p>

                  <button
                    type="submit"
                    disabled={busy}
                    className="gold-btn w-full rounded-xl py-3 text-sm font-bold disabled:opacity-55 cursor-pointer"
                  >
                    {busy ? 'Verifying on Server...' : `Verify ₹${activeOrder.amountInr} & Credit Coins`}
                  </button>
                </div>
              </form>
            ) : (
              /* PACKAGE & METHOD SELECTION */
              <div className="space-y-4">
                <div className="space-y-2.5">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#F6D57A]">
                    1. Choose Recharge Package
                  </p>
                  <div className="space-y-2.5">
                    {packages.map((pkg) => {
                      const active = selectedPackage?.id === pkg.id;
                      return (
                        <button
                          key={pkg.id}
                          type="button"
                          onClick={() => setSelectedPackageId(pkg.id)}
                          className={`w-full rounded-2xl border p-3.5 text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${
                            active
                              ? 'border-[#F6D57A] bg-gradient-to-r from-[#231908] via-[#17120A] to-[#231908] shadow-[0_0_24px_rgba(212,175,55,0.22)]'
                              : 'border-white/12 bg-[#120F0A] hover:border-[#D4AF37]/45'
                          }`}
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="inline-flex items-center gap-1 font-display text-sm sm:text-base font-bold text-[#FAF5E8] tabular-nums">
                                <Coins className="h-4 w-4 text-[#F6D57A]" />
                                {pkg.baseCoins.toLocaleString()} Coins
                              </span>
                              {pkg.bonusCoins > 0 && (
                                <span className="rounded-md bg-emerald-500/20 border border-emerald-400/40 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-300 tabular-nums">
                                  +{pkg.bonusCoins.toLocaleString()} Bonus
                                </span>
                              )}
                              {pkg.vipLevel > 0 && (
                                <span className="inline-flex items-center gap-1 rounded-md bg-gradient-to-r from-[#F6D57A] to-[#D4AF37] px-2 py-0.5 text-[10px] font-extrabold text-[#0D0A04]">
                                  <Crown className="h-2.5 w-2.5" />
                                  VIP {pkg.vipLevel}
                                </span>
                              )}
                            </div>

                            {pkg.rewards.length > 0 ? (
                              <p className="flex items-center gap-1 text-[11px] text-[#FCE39A]">
                                <Sparkles className="h-3 w-3 shrink-0 text-[#F6D57A]" />
                                Unlocks: {pkg.rewards.join(' + ')}
                              </p>
                            ) : (
                              <p className="text-[11px] text-[#B8AD92]">
                                Instant verified coins top-up
                              </p>
                            )}
                          </div>

                          <div className="shrink-0 text-right">
                            <span
                              className={`inline-block rounded-xl px-3.5 py-2 font-mono text-sm font-extrabold tabular-nums ${
                                active
                                  ? 'gold-btn'
                                  : 'border border-[#D4AF37]/40 bg-[#1B150B] text-[#F6D57A]'
                              }`}
                            >
                              ₹{pkg.amountInr}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Payment Method Picker */}
                <div className="space-y-2.5">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#F6D57A]">
                    2. Select Payment App
                  </p>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('google_pay')}
                      className={`rounded-2xl border p-3 text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                        paymentMethod === 'google_pay'
                          ? 'border-sky-400 bg-sky-500/15 shadow-[0_0_18px_rgba(56,189,248,0.22)]'
                          : 'border-white/12 bg-[#120F0A] hover:border-sky-400/40'
                      }`}
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white font-display text-xs font-extrabold text-[#111827]">
                        GPay
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#FAF5E8]">Google Pay</p>
                        <p className="text-[10px] text-[#B8AD92] truncate">UPI Instant</p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPaymentMethod('paytm')}
                      className={`rounded-2xl border p-3 text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                        paymentMethod === 'paytm'
                          ? 'border-cyan-400 bg-cyan-500/15 shadow-[0_0_18px_rgba(34,211,238,0.22)]'
                          : 'border-white/12 bg-[#120F0A] hover:border-cyan-400/40'
                      }`}
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#00BAF2] font-display text-[10px] font-extrabold text-[#031B2E]">
                        Paytm
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#FAF5E8]">Paytm</p>
                        <p className="text-[10px] text-[#B8AD92] truncate">UPI / Wallet</p>
                      </div>
                    </button>
                  </div>
                </div>

                {/* Proceed CTA */}
                <div className="pt-1 space-y-2">
                  <button
                    type="button"
                    disabled={busy || !selectedPackage}
                    onClick={() => void handleCreateOrder()}
                    className="gold-btn w-full rounded-xl py-3.5 text-sm font-bold disabled:opacity-55 cursor-pointer"
                  >
                    {busy
                      ? 'Creating Secure Order...'
                      : `Pay ₹${selectedPackage?.amountInr ?? 0} via ${
                          paymentMethod === 'google_pay' ? 'Google Pay' : 'Paytm'
                        }`}
                  </button>
                  <p className="text-center text-[10px] text-[#B8AD92]">
                    Server-verified payment · Zero duplicate credits · Official receipt issued
                  </p>
                </div>
              </div>
            )
          ) : (
            /* PAYMENT HISTORY LIST */
            <div className="space-y-2.5">
              {loadingHistory ? (
                <div className="py-10 text-center text-xs text-[#B8AD92]">
                  Loading payment history...
                </div>
              ) : history.length === 0 ? (
                <div className="rounded-2xl border border-white/10 bg-[#120F0A] p-8 text-center space-y-2.5">
                  <Receipt className="mx-auto h-8 w-8 text-[#D4AF37]/70" />
                  <p className="text-sm font-semibold text-[#FAF5E8]">No Recharge History Yet</p>
                  <p className="text-xs text-[#B8AD92]">
                    Completed Google Pay and Paytm recharges with official receipts will appear here.
                  </p>
                  <button
                    type="button"
                    onClick={() => setTab('store')}
                    className="gold-btn rounded-xl px-4 py-2 text-xs font-bold cursor-pointer"
                  >
                    Browse Packages
                  </button>
                </div>
              ) : (
                history.map((ord) => (
                  <div
                    key={ord.orderId}
                    className="rounded-2xl border border-[#D4AF37]/25 bg-[#120F0A] p-3.5 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-sm font-extrabold text-[#FAF5E8] tabular-nums">
                            ₹{ord.amountInr}
                          </span>
                          <span className="text-xs font-bold text-[#F6D57A] tabular-nums">
                            +{ord.totalCoins.toLocaleString()} Coins
                          </span>
                          {ord.vipLevel > 0 && (
                            <span className="rounded bg-[#D4AF37]/20 border border-[#F6D57A]/40 px-1.5 py-0.5 text-[9px] font-bold text-[#FCE39A]">
                              VIP {ord.vipLevel}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#B8AD92] truncate">
                          {ord.paymentMethod === 'google_pay' ? 'Google Pay' : 'Paytm'} ·{' '}
                          {formatDateTime(ord.verifiedAt || ord.createdAt)}
                        </p>
                        {ord.transactionRef && (
                          <p className="font-mono text-[10px] text-[#B8AD92]">
                            UTR: {ord.transactionRef}
                          </p>
                        )}
                      </div>

                      <div className="text-right shrink-0 space-y-1.5">
                        <span
                          className={`inline-block rounded-lg px-2 py-0.5 text-[10px] font-bold ${
                            ord.status === 'paid'
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                              : ord.status === 'pending'
                              ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
                              : 'bg-rose-500/20 text-rose-300 border border-rose-400/40'
                          }`}
                        >
                          {ord.status === 'paid'
                            ? 'Verified Paid'
                            : ord.status === 'pending'
                            ? 'Pending'
                            : 'Failed'}
                        </span>
                        {ord.status === 'paid' && (
                          <div>
                            <button
                              type="button"
                              onClick={() => void handleOpenReceipt(ord.orderId)}
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#F6D57A] hover:underline cursor-pointer"
                            >
                              <Receipt className="h-3 w-3" />
                              Receipt
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
