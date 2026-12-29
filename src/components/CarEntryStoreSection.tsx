import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Coins,
  Diamond,
  Eye,
  Lock,
  Play,
  RefreshCw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  EntryItemCategory,
  EntryItemOverride,
  InventoryItemRecord,
  PremiumEntryItem,
  RoomArrivalBurst,
  StoreCategory,
  UserProfile,
} from '../types';
import {
  ENTRY_CATEGORIES,
  PREMIUM_ENTRY_ITEMS,
  resolveEntryItemState,
} from '../lib/entryItems';
import { CarEntranceOverlay } from './CarEntranceOverlay';

export interface EntryStoreInventorySync {
  wallet?: { coins: number; beans: number; gems: number };
  inventoryItems?: InventoryItemRecord[];
  ownedItems?: string[];
  equippedByCategory?: Partial<Record<StoreCategory | 'VIP' | 'Gift', string>>;
}

interface CarEntryStoreSectionProps {
  user: UserProfile;
  liveOverrides?: Record<string, EntryItemOverride>;
  onInventoryUpdated: (sync: EntryStoreInventorySync) => void;
  onOverridesUpdated?: (overrides: Record<string, EntryItemOverride>) => void;
  onFlashMessage?: (message: string) => void;
  showHeader?: boolean;
}

const RARITY_STYLES: Record<string, string> = {
  VIP: 'border-[#F6D57A]/50 bg-[#D4AF37]/20 text-[#FCE79E]',
  Luxury: 'border-sky-400/50 bg-sky-500/20 text-sky-200',
  Royal: 'border-purple-400/55 bg-purple-500/25 text-purple-100',
  Mythic: 'border-fuchsia-300/60 bg-gradient-to-r from-amber-500/25 via-fuchsia-500/25 to-sky-500/25 text-[#FDE047]',
};

export function CarEntryStoreSection({
  user,
  liveOverrides,
  onInventoryUpdated,
  onOverridesUpdated,
  onFlashMessage,
  showHeader = true,
}: CarEntryStoreSectionProps) {
  const [adminMode, setAdminMode] = useState(false);
  const [subCategory, setSubCategory] = useState<'All' | EntryItemCategory>('All');
  const [search, setSearch] = useState('');
  const [ownedOnly, setOwnedOnly] = useState(false);

  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [savingAdmin, setSavingAdmin] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const [overrides, setOverrides] = useState<Record<string, EntryItemOverride>>(liveOverrides || {});
  const [ownedIds, setOwnedIds] = useState<string[]>([]);
  const [activeEntryId, setActiveEntryId] = useState<string | null>(
    user.equippedByCategory?.['Car Entry'] || null
  );
  const [canManage, setCanManage] = useState(false);

  const [draftPrices, setDraftPrices] = useState<Record<string, string>>({});
  const [draftAvail, setDraftAvail] = useState<Record<string, boolean>>({});
  const [previewArrival, setPreviewArrival] = useState<RoomArrivalBurst | null>(null);
  const buyLockRef = useRef(false);

  const syncDraftsFromOverrides = useCallback((nextOverrides: Record<string, EntryItemOverride>) => {
    const prices: Record<string, string> = {};
    const avail: Record<string, boolean> = {};
    for (const item of PREMIUM_ENTRY_ITEMS) {
      const resolved = resolveEntryItemState(item, nextOverrides);
      prices[item.id] = String(resolved.priceCoins);
      avail[item.id] = resolved.available;
    }
    setDraftPrices(prices);
    setDraftAvail(avail);
  }, []);

  const loadEntries = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/entry-items?userId=${encodeURIComponent(user.id)}`);
      const data = (await res.json()) as {
        overrides?: Record<string, EntryItemOverride>;
        ownedIds?: string[];
        activeEntryId?: string | null;
        wallet?: { coins: number; beans: number; gems: number };
        canManage?: boolean;
        error?: string;
      };
      if (!res.ok) return;
      const nextOv = data.overrides || {};
      setOverrides(nextOv);
      setOwnedIds(Array.isArray(data.ownedIds) ? data.ownedIds : []);
      setActiveEntryId(data.activeEntryId || null);
      setCanManage(Boolean(data.canManage));
      syncDraftsFromOverrides(nextOv);
      if (data.wallet) {
        onInventoryUpdated({ wallet: data.wallet });
      }
      onOverridesUpdated?.(nextOv);
    } catch {
      // keep existing local view on transient error
    } finally {
      setLoading(false);
    }
  }, [user.id, onInventoryUpdated, onOverridesUpdated, syncDraftsFromOverrides]);

  useEffect(() => {
    void loadEntries();
  }, [loadEntries]);

  useEffect(() => {
    if (!liveOverrides) return;
    setOverrides(liveOverrides);
    if (!adminMode) {
      syncDraftsFromOverrides(liveOverrides);
    }
  }, [liveOverrides, adminMode, syncDraftsFromOverrides]);

  useEffect(() => {
    setActiveEntryId(user.equippedByCategory?.['Car Entry'] || null);
  }, [user.equippedByCategory]);

  const effectiveOwnedSet = useMemo(() => {
    const set = new Set<string>(ownedIds);
    for (const id of user.ownedItems || []) {
      set.add(id);
    }
    return set;
  }, [ownedIds, user.ownedItems]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return PREMIUM_ENTRY_ITEMS.filter((item) => {
      if (subCategory !== 'All' && item.category !== subCategory) return false;
      if (ownedOnly && !effectiveOwnedSet.has(item.id)) return false;
      if (q) {
        const hit =
          item.name.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q) ||
          item.animationLabel.toLowerCase().includes(q) ||
          item.rarity.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [subCategory, search, ownedOnly, effectiveOwnedSet]);

  const ownedCount = PREMIUM_ENTRY_ITEMS.filter((i) => effectiveOwnedSet.has(i.id)).length;

  const handlePreview = (item: PremiumEntryItem) => {
    setPreviewArrival({
      id: `preview-${item.id}-${Date.now()}`,
      roomId: 'store-preview',
      userId: user.id,
      numericId: user.numericId,
      userName: user.name,
      avatarColor: user.avatarColor,
      photoURL: user.photoURL,
      frameId: user.equippedByCategory?.Frame,
      carId: item.id,
      carName: item.name,
      carImage: item.image,
      animationType: item.animationType,
      imageFilter: item.imageFilter,
      accent: item.accent,
      rarity: item.rarity,
      vipLevel: user.svipLevel > 0 ? user.svipLevel : 1,
      svipLevel: user.svipLevel,
      timestamp: Date.now(),
    });
  };

  const handleBuy = async (item: PremiumEntryItem) => {
    if (buyLockRef.current || busyId) return;
    buyLockRef.current = true;
    setBusyId(item.id);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/entry-items/buy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, entryId: item.id, autoEquip: true }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        message?: string;
        error?: string;
        wallet?: { coins: number; beans: number; gems: number };
        inventoryItems?: InventoryItemRecord[];
        items?: InventoryItemRecord[];
        ownedItems?: string[];
        equippedByCategory?: Partial<Record<StoreCategory | 'VIP' | 'Gift', string>>;
        activeEntryId?: string | null;
      };
      if (!res.ok || !data.ok) {
        const msg = data.error || 'Could not purchase entry item.';
        setStatusMsg({ ok: false, text: msg });
        onFlashMessage?.(msg);
        return;
      }
      setOwnedIds((prev) => (prev.includes(item.id) ? prev : [...prev, item.id]));
      if (data.activeEntryId !== undefined) setActiveEntryId(data.activeEntryId);
      onInventoryUpdated({
        wallet: data.wallet,
        inventoryItems: data.items ?? data.inventoryItems,
        ownedItems: data.ownedItems,
        equippedByCategory: data.equippedByCategory,
      });
      const msg = data.message || `Unlocked ${item.name}! Saved to My Items.`;
      setStatusMsg({ ok: true, text: msg });
      onFlashMessage?.(msg);
      handlePreview(item);
    } catch {
      setStatusMsg({ ok: false, text: 'Network error purchasing entry item.' });
    } finally {
      buyLockRef.current = false;
      setBusyId(null);
    }
  };

  const handleUse = async (item: PremiumEntryItem) => {
    if (busyId) return;
    setBusyId(item.id);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/entry-items/use', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, entryId: item.id }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        activeEntryId?: string;
        message?: string;
        error?: string;
        inventoryItems?: InventoryItemRecord[];
        items?: InventoryItemRecord[];
        ownedItems?: string[];
        equippedByCategory?: Partial<Record<StoreCategory | 'VIP' | 'Gift', string>>;
      };
      if (!res.ok || !data.ok) {
        const msg = data.error || 'Could not activate entry.';
        setStatusMsg({ ok: false, text: msg });
        onFlashMessage?.(msg);
        return;
      }
      setActiveEntryId(data.activeEntryId || item.id);
      onInventoryUpdated({
        inventoryItems: data.items ?? data.inventoryItems,
        ownedItems: data.ownedItems,
        equippedByCategory: data.equippedByCategory,
      });
      const msg = data.message || `${item.name} activated!`;
      setStatusMsg({ ok: true, text: msg });
      onFlashMessage?.(msg);
    } catch {
      setStatusMsg({ ok: false, text: 'Network error activating entry.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleUnequip = async (item: PremiumEntryItem) => {
    if (busyId) return;
    setBusyId(item.id);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/inventory/equip', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, itemId: item.id, mode: 'unequip' }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        message?: string;
        error?: string;
        inventoryItems?: InventoryItemRecord[];
        items?: InventoryItemRecord[];
        ownedItems?: string[];
        equippedByCategory?: Partial<Record<StoreCategory | 'VIP' | 'Gift', string>>;
      };
      if (!res.ok || !data.ok) {
        const msg = data.error || 'Could not remove entry.';
        setStatusMsg({ ok: false, text: msg });
        onFlashMessage?.(msg);
        return;
      }
      setActiveEntryId(data.equippedByCategory?.['Car Entry'] || null);
      onInventoryUpdated({
        inventoryItems: data.items ?? data.inventoryItems,
        ownedItems: data.ownedItems,
        equippedByCategory: data.equippedByCategory,
      });
      const msg = data.message || `Removed ${item.name}.`;
      setStatusMsg({ ok: true, text: msg });
      onFlashMessage?.(msg);
    } catch {
      setStatusMsg({ ok: false, text: 'Network error removing entry.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveAdminUpdates = async (singleId?: string) => {
    if (savingAdmin) return;
    setSavingAdmin(true);
    setStatusMsg(null);
    try {
      const targetItems = singleId
        ? PREMIUM_ENTRY_ITEMS.filter((i) => i.id === singleId)
        : PREMIUM_ENTRY_ITEMS;
      const updates = targetItems.map((item) => ({
        entryId: item.id,
        priceCoins: Math.max(
          0,
          Math.floor(Number(draftPrices[item.id] ?? item.defaultPriceCoins) || 0)
        ),
        available: draftAvail[item.id] !== false,
      }));

      const res = await fetch('/api/entry-items/admin', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, updates }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        overrides?: Record<string, EntryItemOverride>;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.overrides) {
        setStatusMsg({ ok: false, text: data.error || 'Could not save Admin changes.' });
        return;
      }
      setOverrides(data.overrides);
      syncDraftsFromOverrides(data.overrides);
      onOverridesUpdated?.(data.overrides);
      setStatusMsg({
        ok: true,
        text: singleId
          ? 'Updated price & availability live!'
          : `Saved all ${updates.length} Car Entry controls live!`,
      });
      onFlashMessage?.('Car Entry settings saved!');
    } catch {
      setStatusMsg({ ok: false, text: 'Network error saving Admin settings.' });
    } finally {
      setSavingAdmin(false);
    }
  };

  return (
    <>
      <div className="space-y-3">
        {/* Inline Compact Toolbar inside Car Entry tab */}
        {showHeader && (
          <div className="flex flex-col gap-2.5 rounded-2xl border border-[#D4AF37]/30 bg-gradient-to-r from-[#1E0B38] via-[#130624] to-[#0D1E32] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full border border-[#7DD3FC]/40 bg-sky-500/15 px-2.5 py-0.5 text-[10px] font-bold text-[#BAE6FD]">
                  <Diamond className="h-3 w-3" />
                  Car Entry · {PREMIUM_ENTRY_ITEMS.length} Items
                </span>
                <span className="text-[11px] text-[#C4B5FD]">Owned: {ownedCount}/40</span>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setOwnedOnly((p) => !p)}
                  className={`rounded-lg px-2.5 py-1 text-[10px] font-bold cursor-pointer ${
                    ownedOnly
                      ? 'border border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                      : 'border border-purple-400/30 bg-[#1A0B33] text-[#C4B5FD]'
                  }`}
                >
                  Owned ({ownedCount})
                </button>
                {canManage && (
                  <button
                    type="button"
                    onClick={() => {
                      setAdminMode((p) => !p);
                      setStatusMsg(null);
                    }}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[10px] font-bold cursor-pointer ${
                      adminMode
                        ? 'bg-gradient-to-r from-[#9333EA] to-[#38BDF8] text-white'
                        : 'border border-[#F6D57A]/40 bg-[#D4AF37]/15 text-[#FCE79E]'
                    }`}
                  >
                    <SlidersHorizontal className="h-3 w-3" />
                    {adminMode ? 'Back to Shop' : 'Admin Control'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void loadEntries()}
                  disabled={loading}
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-[#D8B4FE] hover:border-[#F6D57A]/50 cursor-pointer disabled:opacity-50"
                  aria-label="Refresh Car Entry items"
                >
                  <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[160px]">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#A78BFA]" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search Car, Lion, Dragon, Jet..."
                  className="w-full rounded-xl border border-purple-400/30 bg-[#0A0314] py-1.5 pl-8 pr-3 text-xs text-white placeholder-[#7C689E] outline-none focus:border-[#F6D57A]"
                />
              </div>
              <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
                {ENTRY_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSubCategory(cat)}
                    className={`rounded-lg px-2.5 py-1 text-[10px] font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                      subCategory === cat
                        ? 'border border-[#F6D57A]/60 bg-[#D4AF37]/25 text-[#FCE79E]'
                        : 'border border-white/10 bg-white/5 text-[#C4B5FD]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {statusMsg && (
              <div
                className={`rounded-xl border px-3 py-1.5 text-xs font-medium ${
                  statusMsg.ok
                    ? 'border-emerald-400/40 bg-emerald-950/50 text-emerald-200'
                    : 'border-rose-400/40 bg-rose-950/50 text-rose-200'
                }`}
              >
                {statusMsg.text}
              </div>
            )}
          </div>
        )}

        {/* OWNER ADMIN CONTROLS INSIDE CAR ENTRY */}
        {adminMode && canManage ? (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#F6D57A]/35 bg-[#1D0B38] p-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4.5 w-4.5 text-[#F6D57A]" />
                <p className="text-xs font-bold text-[#FCE79E]">
                  Price &amp; Availability Control (40 Car Entry Items)
                </p>
              </div>
              <button
                type="button"
                disabled={savingAdmin}
                onClick={() => void handleSaveAdminUpdates()}
                className="rounded-xl bg-gradient-to-r from-[#D4AF37] via-[#F6D57A] to-[#9333EA] px-3.5 py-1.5 text-[11px] font-extrabold text-[#19082E] cursor-pointer disabled:opacity-50"
              >
                {savingAdmin ? 'Saving...' : 'Save All 40'}
              </button>
            </div>
            <div className="space-y-2">
              {filteredItems.map((item) => {
                const avail = draftAvail[item.id] !== false;
                return (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-purple-400/25 bg-[#16082B] p-2.5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <img
                        src={item.image}
                        alt={item.name}
                        className="h-10 w-16 shrink-0 rounded-lg border border-[#D4AF37]/30 object-cover"
                        style={{ filter: item.imageFilter !== 'none' ? item.imageFilter : undefined }}
                      />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-white">{item.name}</p>
                        <p className="text-[10px] text-[#A996CE]">
                          {item.category} · {item.rarity}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <div className="flex items-center gap-1 rounded-xl border border-[#D4AF37]/30 bg-[#0A0314] px-2 py-1">
                        <Coins className="h-3 w-3 text-[#F6D57A]" />
                        <input
                          type="number"
                          min={0}
                          max={10000000}
                          value={draftPrices[item.id] ?? String(item.defaultPriceCoins)}
                          onChange={(e) =>
                            setDraftPrices((prev) => ({
                              ...prev,
                              [item.id]: e.target.value,
                            }))
                          }
                          className="w-20 bg-transparent font-mono text-xs font-bold text-white outline-none tabular-nums"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setDraftAvail((prev) => ({
                            ...prev,
                            [item.id]: !avail,
                          }))
                        }
                        className={`rounded-xl px-2.5 py-1 text-[10px] font-bold cursor-pointer ${
                          avail
                            ? 'border border-emerald-400/45 bg-emerald-500/20 text-emerald-200'
                            : 'border border-rose-400/45 bg-rose-500/20 text-rose-200'
                        }`}
                      >
                        {avail ? 'Available' : 'Hidden'}
                      </button>
                      <button
                        type="button"
                        disabled={savingAdmin}
                        onClick={() => void handleSaveAdminUpdates(item.id)}
                        className="rounded-xl border border-[#F6D57A]/40 bg-[#D4AF37]/20 px-2.5 py-1 text-[10px] font-bold text-[#FCE79E] cursor-pointer disabled:opacity-50"
                      >
                        Save
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          /* 40 CAR ENTRY ITEMS GRID */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredItems.map((item) => {
              const { priceCoins, available } = resolveEntryItemState(item, overrides);
              const isOwned = effectiveOwnedSet.has(item.id);
              const isActive = activeEntryId === item.id;
              const isBusy = busyId === item.id;

              return (
                <div
                  key={item.id}
                  className={`group flex flex-col overflow-hidden rounded-2xl border transition-all duration-300 ${
                    isActive
                      ? 'border-[#FDE047] bg-gradient-to-b from-[#2A1448] to-[#120624] shadow-[0_0_22px_rgba(253,224,71,0.28)]'
                      : 'border-[#D4AF37]/30 bg-gradient-to-b from-[#1D0B38] to-[#0D041A] hover:border-[#F6D57A]/65'
                  }`}
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#080210]">
                    <img
                      src={item.image}
                      alt={item.name}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      style={{ filter: item.imageFilter !== 'none' ? item.imageFilter : undefined }}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0D041A] via-transparent to-black/25" />

                    <div className="absolute top-2 left-2 right-2 flex items-center justify-between gap-1">
                      <span
                        className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[9px] font-bold uppercase backdrop-blur-sm ${
                          RARITY_STYLES[item.rarity] || RARITY_STYLES.VIP
                        }`}
                      >
                        {item.rarity}
                      </span>
                      {isActive ? (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500 px-2 py-0.5 text-[9px] font-black text-slate-950">
                          <Check className="h-2.5 w-2.5" />
                          ACTIVE
                        </span>
                      ) : !available && !isOwned ? (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-rose-600/90 px-2 py-0.5 text-[9px] font-bold text-white">
                          <Lock className="h-2.5 w-2.5" />
                          PAUSED
                        </span>
                      ) : null}
                    </div>

                    <button
                      type="button"
                      onClick={() => handlePreview(item)}
                      className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-lg border border-white/25 bg-black/65 px-2 py-1 text-[10px] font-bold text-white backdrop-blur-sm hover:border-[#F6D57A] hover:text-[#FCE79E] cursor-pointer"
                    >
                      <Play className="h-2.5 w-2.5 fill-current" />
                      Preview
                    </button>
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-3 space-y-2">
                    <div className="space-y-0.5">
                      <h3 className="truncate font-display text-sm font-bold text-white">
                        {item.name}
                      </h3>
                      <p
                        className="flex items-center gap-1 text-[10px] font-semibold"
                        style={{ color: item.accent }}
                      >
                        <Sparkles className="h-2.5 w-2.5 shrink-0" />
                        <span className="truncate">{item.animationLabel}</span>
                      </p>
                      <p className="line-clamp-2 text-[10px] leading-relaxed text-[#B8A5E0]">
                        {item.description}
                      </p>
                    </div>

                    <div className="space-y-2 border-t border-purple-400/15 pt-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="inline-flex items-center gap-1 font-mono font-bold text-[#FCE79E] tabular-nums">
                          <Coins className="h-3.5 w-3.5 text-[#F6D57A]" />
                          {priceCoins.toLocaleString()}
                        </span>
                        <span className="text-[9px] font-semibold uppercase text-[#9D89C2]">
                          {isOwned ? 'Owned' : available ? 'Car Entry' : 'Hidden'}
                        </span>
                      </div>

                      <div>
                        {isOwned ? (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void (isActive ? handleUnequip(item) : handleUse(item))}
                            className={`w-full inline-flex items-center justify-center gap-1 rounded-xl py-1.5 text-[11px] font-bold cursor-pointer disabled:opacity-50 ${
                              isActive
                                ? 'border border-rose-400/55 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25'
                                : 'bg-gradient-to-r from-[#9333EA] to-[#C084FC] text-white hover:brightness-110'
                            }`}
                          >
                            {isBusy ? (
                              '...'
                            ) : isActive ? (
                              <>
                                <X className="h-3 w-3" />
                                Unequip
                              </>
                            ) : (
                              <>
                                <Eye className="h-3 w-3" />
                                Use
                              </>
                            )}
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy || !available}
                            onClick={() => void handleBuy(item)}
                            className="w-full inline-flex items-center justify-center rounded-xl bg-gradient-to-r from-[#D4AF37] via-[#F6D57A] to-[#B45309] py-1.5 text-[11px] font-extrabold text-[#19082E] hover:brightness-110 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            {isBusy ? '...' : available ? 'Buy' : 'Paused'}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <CarEntranceOverlay arrival={previewArrival} onDismiss={() => setPreviewArrival(null)} />
    </>
  );
}
