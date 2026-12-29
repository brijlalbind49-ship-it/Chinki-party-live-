import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Coins,
  Crown,
  Diamond,
  Eye,
  Lock,
  Palette,
  RefreshCw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type {
  InventoryItemRecord,
  PremiumThemeItem,
  StoreCategory,
  ThemeCollection,
  ThemeItemOverride,
  UserProfile,
} from '../types';
import {
  PREMIUM_THEME_ITEMS,
  THEME_COLLECTIONS,
  findPremiumThemeById,
  resolveThemeItemState,
} from '../lib/themeItems';
import { ThemeVisualEffects } from './ThemeVisualEffects';

export interface ThemeStoreInventorySync {
  wallet?: { coins: number; beans: number; gems: number };
  inventoryItems?: InventoryItemRecord[];
  ownedItems?: string[];
  equippedByCategory?: Partial<Record<StoreCategory | 'VIP' | 'Gift', string>>;
}

interface ThemeStoreSectionProps {
  user: UserProfile;
  liveOverrides?: Record<string, ThemeItemOverride>;
  onInventoryUpdated: (sync: ThemeStoreInventorySync) => void;
  onOverridesUpdated?: (overrides: Record<string, ThemeItemOverride>) => void;
  onFlashMessage?: (message: string) => void;
  showHeader?: boolean;
}

export function ThemeStoreSection({
  user,
  liveOverrides,
  onInventoryUpdated,
  onOverridesUpdated,
  onFlashMessage,
  showHeader = true,
}: ThemeStoreSectionProps) {
  const [adminMode, setAdminMode] = useState(false);
  const [collection, setCollection] = useState<'All' | ThemeCollection>('All');
  const [search, setSearch] = useState('');
  const [ownedOnly, setOwnedOnly] = useState(false);

  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [savingAdmin, setSavingAdmin] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const [overrides, setOverrides] = useState<Record<string, ThemeItemOverride>>(liveOverrides || {});
  const [ownedIds, setOwnedIds] = useState<string[]>([]);
  const [activeThemeId, setActiveThemeId] = useState<string | null>(
    user.equippedByCategory?.Theme || null
  );
  const [canManage, setCanManage] = useState(false);

  const [draftPrices, setDraftPrices] = useState<Record<string, string>>({});
  const [draftAvail, setDraftAvail] = useState<Record<string, boolean>>({});
  const [previewTheme, setPreviewTheme] = useState<PremiumThemeItem | null>(null);
  const buyLockRef = useRef(false);

  const syncDraftsFromOverrides = useCallback((nextOverrides: Record<string, ThemeItemOverride>) => {
    const prices: Record<string, string> = {};
    const avail: Record<string, boolean> = {};
    for (const item of PREMIUM_THEME_ITEMS) {
      const resolved = resolveThemeItemState(item, nextOverrides);
      prices[item.id] = String(resolved.priceCoins);
      avail[item.id] = resolved.available;
    }
    setDraftPrices(prices);
    setDraftAvail(avail);
  }, []);

  const loadThemes = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/theme-items?userId=${encodeURIComponent(user.id)}`);
      const data = (await res.json()) as {
        overrides?: Record<string, ThemeItemOverride>;
        ownedIds?: string[];
        activeThemeId?: string | null;
        wallet?: { coins: number; beans: number; gems: number };
        canManage?: boolean;
      };
      if (!res.ok) return;
      const nextOv = data.overrides || {};
      setOverrides(nextOv);
      setOwnedIds(Array.isArray(data.ownedIds) ? data.ownedIds : []);
      setActiveThemeId(data.activeThemeId || null);
      setCanManage(Boolean(data.canManage));
      syncDraftsFromOverrides(nextOv);
      if (data.wallet) {
        onInventoryUpdated({ wallet: data.wallet });
      }
      onOverridesUpdated?.(nextOv);
    } catch {
      // keep existing local state on transient error
    } finally {
      setLoading(false);
    }
  }, [user.id, onInventoryUpdated, onOverridesUpdated, syncDraftsFromOverrides]);

  useEffect(() => {
    void loadThemes();
  }, [loadThemes]);

  useEffect(() => {
    if (!liveOverrides) return;
    setOverrides(liveOverrides);
    if (!adminMode) {
      syncDraftsFromOverrides(liveOverrides);
    }
  }, [liveOverrides, adminMode, syncDraftsFromOverrides]);

  useEffect(() => {
    setActiveThemeId(user.equippedByCategory?.Theme || null);
  }, [user.equippedByCategory]);

  const effectiveOwnedSet = useMemo(() => {
    const set = new Set<string>(ownedIds);
    for (const id of user.ownedItems || []) {
      set.add(id);
    }
    return set;
  }, [ownedIds, user.ownedItems]);

  const filteredThemes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return PREMIUM_THEME_ITEMS.filter((item) => {
      if (collection !== 'All' && item.collection !== collection) return false;
      if (ownedOnly && !effectiveOwnedSet.has(item.id)) return false;
      if (q) {
        const hit =
          item.name.toLowerCase().includes(q) ||
          item.collection.toLowerCase().includes(q) ||
          item.rarity.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [collection, search, ownedOnly, effectiveOwnedSet]);

  const ownedCount = PREMIUM_THEME_ITEMS.filter((i) => effectiveOwnedSet.has(i.id)).length;
  const activeTheme = findPremiumThemeById(activeThemeId);

  const handleBuy = async (item: PremiumThemeItem) => {
    if (buyLockRef.current || busyId) return;
    buyLockRef.current = true;
    setBusyId(item.id);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/theme-items/buy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, themeId: item.id, autoEquip: true }),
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
        activeThemeId?: string | null;
      };
      if (!res.ok || !data.ok) {
        const msg = data.error || 'Could not purchase theme.';
        setStatusMsg({ ok: false, text: msg });
        onFlashMessage?.(msg);
        return;
      }
      setOwnedIds((prev) => (prev.includes(item.id) ? prev : [...prev, item.id]));
      if (data.activeThemeId !== undefined) setActiveThemeId(data.activeThemeId);
      onInventoryUpdated({
        wallet: data.wallet,
        inventoryItems: data.items ?? data.inventoryItems,
        ownedItems: data.ownedItems,
        equippedByCategory: data.equippedByCategory,
      });
      const msg = data.message || `Unlocked & applied ${item.name}! Saved to My Items.`;
      setStatusMsg({ ok: true, text: msg });
      onFlashMessage?.(msg);
      setPreviewTheme(item);
    } catch {
      setStatusMsg({ ok: false, text: 'Network error purchasing theme.' });
    } finally {
      buyLockRef.current = false;
      setBusyId(null);
    }
  };

  const handleApply = async (item: PremiumThemeItem) => {
    if (busyId) return;
    setBusyId(item.id);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/theme-items/use', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, themeId: item.id }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        activeThemeId?: string;
        message?: string;
        error?: string;
        inventoryItems?: InventoryItemRecord[];
        items?: InventoryItemRecord[];
        ownedItems?: string[];
        equippedByCategory?: Partial<Record<StoreCategory | 'VIP' | 'Gift', string>>;
      };
      if (!res.ok || !data.ok) {
        const msg = data.error || 'Could not apply theme.';
        setStatusMsg({ ok: false, text: msg });
        onFlashMessage?.(msg);
        return;
      }
      setActiveThemeId(data.activeThemeId || item.id);
      onInventoryUpdated({
        inventoryItems: data.items ?? data.inventoryItems,
        ownedItems: data.ownedItems,
        equippedByCategory: data.equippedByCategory,
      });
      const msg = data.message || `${item.name} applied to Profile & Room!`;
      setStatusMsg({ ok: true, text: msg });
      onFlashMessage?.(msg);
    } catch {
      setStatusMsg({ ok: false, text: 'Network error applying theme.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleRemove = async (item: PremiumThemeItem) => {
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
        const msg = data.error || 'Could not remove active theme.';
        setStatusMsg({ ok: false, text: msg });
        onFlashMessage?.(msg);
        return;
      }
      setActiveThemeId(data.equippedByCategory?.Theme || null);
      onInventoryUpdated({
        inventoryItems: data.items ?? data.inventoryItems,
        ownedItems: data.ownedItems,
        equippedByCategory: data.equippedByCategory,
      });
      const msg = data.message || `Removed ${item.name}. Still saved in My Items.`;
      setStatusMsg({ ok: true, text: msg });
      onFlashMessage?.(msg);
    } catch {
      setStatusMsg({ ok: false, text: 'Network error removing theme.' });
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
        ? PREMIUM_THEME_ITEMS.filter((i) => i.id === singleId)
        : PREMIUM_THEME_ITEMS;
      const updates = targetItems.map((item) => ({
        themeId: item.id,
        priceCoins: Math.max(
          0,
          Math.floor(Number(draftPrices[item.id] ?? item.defaultPriceCoins) || 0)
        ),
        available: draftAvail[item.id] !== false,
      }));

      const res = await fetch('/api/theme-items/admin', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, updates }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        overrides?: Record<string, ThemeItemOverride>;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.overrides) {
        setStatusMsg({ ok: false, text: data.error || 'Could not save Theme settings.' });
        return;
      }
      setOverrides(data.overrides);
      syncDraftsFromOverrides(data.overrides);
      onOverridesUpdated?.(data.overrides);
      setStatusMsg({
        ok: true,
        text: singleId
          ? 'Updated theme price & availability live!'
          : `Saved all ${updates.length} Luxury Theme controls live!`,
      });
      onFlashMessage?.('Luxury Theme controls saved!');
    } catch {
      setStatusMsg({ ok: false, text: 'Network error saving Theme settings.' });
    } finally {
      setSavingAdmin(false);
    }
  };

  return (
    <>
      <div className="space-y-3.5">
        {showHeader && (
          <div className="flex flex-col gap-3 rounded-2xl border border-[#D4AF37]/35 bg-gradient-to-br from-[#1F0B3B] via-[#130624] to-[#0D1E34] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#F6D57A]/50 bg-[#D4AF37]/15 text-[#FCE79E]">
                  <Palette className="h-4.5 w-4.5" />
                </span>
                <div className="min-w-0">
                  <h3 className="font-display text-sm sm:text-base font-extrabold gold-text truncate">
                    Luxury Diamond &amp; Royal Themes
                  </h3>
                  <p className="text-[11px] text-[#C4B5FD]">
                    {PREMIUM_THEME_ITEMS.length} Unique Themes · Owned {ownedCount}/{PREMIUM_THEME_ITEMS.length}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setOwnedOnly((p) => !p)}
                  className={`rounded-xl px-3 py-1.5 text-[11px] font-bold cursor-pointer ${
                    ownedOnly
                      ? 'border border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                      : 'border border-purple-400/30 bg-[#1A0B33] text-[#D8B4FE]'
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
                    className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-[11px] font-bold cursor-pointer ${
                      adminMode
                        ? 'bg-gradient-to-r from-[#9333EA] to-[#38BDF8] text-white'
                        : 'border border-[#F6D57A]/40 bg-[#D4AF37]/15 text-[#FCE79E]'
                    }`}
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    {adminMode ? 'Back to Gallery' : 'Admin Control'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void loadThemes()}
                  disabled={loading}
                  className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-[#D8B4FE] hover:border-[#F6D57A]/50 cursor-pointer disabled:opacity-50"
                  aria-label="Refresh Luxury Themes"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>

            {activeTheme && (
              <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[#FDE047]/45 bg-[#0C0518]/80 px-3 py-2">
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <div className="relative h-10 w-16 shrink-0 overflow-hidden rounded-lg border border-[#FDE047]/60">
                    <img
                      src={activeTheme.image}
                      alt={activeTheme.name}
                      className="h-full w-full object-cover"
                      style={{
                        filter:
                          activeTheme.imageFilter !== 'none' ? activeTheme.imageFilter : undefined,
                      }}
                    />
                    <ThemeVisualEffects theme={activeTheme} variant="card" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                      Active Theme
                    </p>
                    <p className="truncate font-display text-xs font-extrabold text-white">
                      {activeTheme.name}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busyId === activeTheme.id}
                  onClick={() => void handleRemove(activeTheme)}
                  className="inline-flex items-center gap-1 rounded-xl border border-rose-400/50 bg-rose-500/15 px-3 py-1.5 text-[11px] font-bold text-rose-200 hover:bg-rose-500/25 cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="h-3 w-3" />
                  Remove Active
                </button>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <div className="relative flex-1 min-w-[160px]">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#A78BFA]" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search Gold, Diamond, Neon, Ruby, Aurora..."
                  className="w-full rounded-xl border border-purple-400/30 bg-[#0A0314] py-2 pl-8 pr-3 text-xs text-white placeholder-[#7C689E] outline-none focus:border-[#F6D57A]"
                />
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {THEME_COLLECTIONS.map((col) => (
                  <button
                    key={col}
                    type="button"
                    onClick={() => setCollection(col)}
                    className={`rounded-xl px-2.5 py-1.5 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      collection === col
                        ? 'border border-[#F6D57A]/65 bg-[#D4AF37]/25 text-[#FCE79E]'
                        : 'border border-white/10 bg-white/5 text-[#C4B5FD] hover:border-white/25'
                    }`}
                  >
                    {col}
                  </button>
                ))}
              </div>
            </div>

            {statusMsg && (
              <div
                className={`rounded-xl border px-3 py-2 text-xs font-medium ${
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

        {adminMode && canManage ? (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#F6D57A]/35 bg-[#1D0B38] p-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4.5 w-4.5 text-[#F6D57A]" />
                <p className="text-xs font-bold text-[#FCE79E]">
                  Price &amp; Availability Control (40 Luxury Themes)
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
              {filteredThemes.map((item) => {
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
                        className="h-11 w-18 shrink-0 rounded-lg border border-[#D4AF37]/30 object-cover"
                        style={{ filter: item.imageFilter !== 'none' ? item.imageFilter : undefined }}
                      />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-white">{item.name}</p>
                        <p className="text-[10px] text-[#A996CE]">
                          {item.collection} · {item.rarity}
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
                        {avail ? 'Available' : 'Paused'}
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
        ) : filteredThemes.length === 0 ? (
          <div className="rounded-2xl border border-purple-400/25 bg-[#16082B] p-8 text-center space-y-2">
            <Diamond className="mx-auto h-7 w-7 text-[#F6D57A]/70" />
            <p className="font-display text-sm font-bold text-[#FCE79E]">No matching themes found</p>
            <p className="text-xs text-[#B8A5E0]">
              Try clearing your search or switching back to All collections.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredThemes.map((item) => {
              const { priceCoins, available } = resolveThemeItemState(item, overrides);
              const isOwned = effectiveOwnedSet.has(item.id);
              const isActive = activeThemeId === item.id;
              const isBusy = busyId === item.id;

              return (
                <article
                  key={item.id}
                  className="group flex flex-col overflow-hidden rounded-2xl bg-gradient-to-b from-[#1B0A33] to-[#0B0416] transition-transform duration-300"
                  style={{
                    boxShadow: isActive
                      ? `0 0 0 2px #FDE047, 0 12px 32px ${item.glowRgba}`
                      : `0 0 0 1px ${item.borderHex}55, 0 8px 24px rgba(0,0,0,0.45)`,
                  }}
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#070210]">
                    <img
                      src={item.image}
                      alt={item.name}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      style={{ filter: item.imageFilter !== 'none' ? item.imageFilter : undefined }}
                    />
                    <ThemeVisualEffects theme={item} variant="card" />
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#0B0416] via-[#0B0416]/55 to-transparent" />

                    <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
                      <span
                        className="rounded-md bg-black/55 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider backdrop-blur-sm"
                        style={{ color: item.accent }}
                      >
                        {item.rarity}
                      </span>

                      {isActive ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-emerald-400 px-2 py-0.5 text-[10px] font-black text-slate-950 shadow">
                          <Check className="h-3 w-3" />
                          ACTIVE
                        </span>
                      ) : !available && !isOwned ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-rose-600/90 px-2 py-0.5 text-[10px] font-bold text-white">
                          <Lock className="h-3 w-3" />
                          PAUSED
                        </span>
                      ) : null}
                    </div>

                    <button
                      type="button"
                      onClick={() => setPreviewTheme(item)}
                      className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-xl border border-white/25 bg-black/70 px-2.5 py-1.5 text-[11px] font-bold text-white backdrop-blur-sm hover:border-[#F6D57A] hover:text-[#FCE79E] cursor-pointer"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Preview
                    </button>
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-3.5 space-y-3">
                    <div className="space-y-1">
                      <p className="text-[11px] font-semibold" style={{ color: item.accent }}>
                        {item.collection} · {item.borderStyle.replace('-', ' ')}
                      </p>
                      <h3 className="font-display text-base font-extrabold text-white truncate">
                        {item.name}
                      </h3>
                      <p className="line-clamp-2 text-xs leading-relaxed text-[#C4B5FD]">
                        {item.description}
                      </p>
                    </div>

                    <div className="space-y-2.5 border-t border-purple-400/15 pt-2.5">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 font-mono text-sm font-extrabold text-[#FCE79E] tabular-nums">
                          <Coins className="h-4 w-4 text-[#F6D57A]" />
                          {priceCoins.toLocaleString()} Coins
                        </span>
                        <span className="text-[11px] font-semibold text-[#A996CE]">
                          {isOwned ? 'Saved in My Items' : available ? 'Permanent' : 'Unavailable'}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        {isOwned ? (
                          isActive ? (
                            <>
                              <button
                                type="button"
                                disabled
                                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-400/50 bg-emerald-500/20 py-2.5 text-xs font-extrabold text-emerald-200 cursor-default"
                              >
                                <Check className="h-3.5 w-3.5" />
                                Applied
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleRemove(item)}
                                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-400/55 bg-rose-500/15 px-4 py-2.5 text-xs font-bold text-rose-200 hover:bg-rose-500/25 cursor-pointer disabled:opacity-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                {isBusy ? '...' : 'Remove'}
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleApply(item)}
                              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#9333EA] via-[#A855F7] to-[#D946EF] py-2.5 text-xs font-extrabold text-white shadow-[0_4px_16px_rgba(168,85,247,0.35)] hover:brightness-110 cursor-pointer disabled:opacity-50"
                            >
                              <Sparkles className="h-3.5 w-3.5" />
                              {isBusy ? '...' : 'Apply Theme'}
                            </button>
                          )
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy || !available}
                            onClick={() => void handleBuy(item)}
                            className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#D4AF37] via-[#F6D57A] to-[#B45309] py-2.5 text-xs font-extrabold text-[#19082E] shadow-[0_4px_16px_rgba(246,213,122,0.3)] hover:brightness-110 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            <Crown className="h-3.5 w-3.5" />
                            {isBusy ? 'Buying...' : available ? 'Buy & Save' : 'Paused'}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {previewTheme && (() => {
        const { priceCoins, available } = resolveThemeItemState(previewTheme, overrides);
        const isOwned = effectiveOwnedSet.has(previewTheme.id);
        const isActive = activeThemeId === previewTheme.id;
        const isBusy = busyId === previewTheme.id;

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
            onClick={() => setPreviewTheme(null)}
          >
            <div
              className="w-full max-w-lg overflow-hidden rounded-3xl bg-[#110522] text-white shadow-2xl"
              style={{
                boxShadow: `0 0 0 2px ${previewTheme.borderHex}, 0 24px 70px ${previewTheme.glowRgba}`,
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#06020E]">
                <img
                  src={previewTheme.image}
                  alt={previewTheme.name}
                  className="h-full w-full object-cover"
                  style={{
                    filter:
                      previewTheme.imageFilter !== 'none' ? previewTheme.imageFilter : undefined,
                  }}
                />
                <ThemeVisualEffects theme={previewTheme} variant="card" />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#110522] via-[#110522]/60 to-transparent" />

                <button
                  type="button"
                  onClick={() => setPreviewTheme(null)}
                  className="absolute top-3 right-3 flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-black/65 text-white hover:border-[#F6D57A] cursor-pointer"
                  aria-label="Close Theme Preview"
                >
                  <X className="h-4 w-4" />
                </button>

                <div className="absolute bottom-3 left-3 right-3 flex items-center gap-3 rounded-2xl border border-white/15 bg-black/60 p-2.5 backdrop-blur-md">
                  <div
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 font-display text-sm font-bold text-[#0D0A04] overflow-hidden"
                    style={{
                      backgroundColor: user.avatarColor,
                      borderColor: previewTheme.borderHex,
                      boxShadow: `0 0 14px ${previewTheme.glowRgba}`,
                    }}
                  >
                    {user.photoURL ? (
                      <img
                        src={user.photoURL}
                        alt={user.name}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      user.name.slice(0, 2).toUpperCase()
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-display text-sm font-extrabold text-white">
                      {user.name}
                    </p>
                    <p className="text-[10px] font-semibold" style={{ color: previewTheme.accent }}>
                      Live Profile &amp; Voice Room Theme Preview
                    </p>
                  </div>
                </div>
              </div>

              <div className="p-5 space-y-4">
                <div className="space-y-1">
                  <p className="text-xs font-bold uppercase tracking-wider" style={{ color: previewTheme.accent }}>
                    {previewTheme.collection} · {previewTheme.rarity} Edition
                  </p>
                  <h3 className="font-display text-xl font-extrabold gold-text">
                    {previewTheme.name}
                  </h3>
                  <p className="text-xs leading-relaxed text-[#D8B4FE]">
                    {previewTheme.description}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-purple-400/20 pt-3.5">
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-[#A996CE]">Price</p>
                    <p className="inline-flex items-center gap-1 font-mono text-base font-extrabold text-[#FCE79E] tabular-nums">
                      <Coins className="h-4 w-4 text-[#F6D57A]" />
                      {priceCoins.toLocaleString()} Coins
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {isOwned ? (
                      isActive ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleRemove(previewTheme)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/55 bg-rose-500/20 px-4 py-2.5 text-xs font-extrabold text-rose-200 hover:bg-rose-500/30 cursor-pointer disabled:opacity-50"
                        >
                          <Trash2 className="h-4 w-4" />
                          {isBusy ? 'Removing...' : 'Remove Theme'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleApply(previewTheme)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#9333EA] to-[#D946EF] px-5 py-2.5 text-xs font-extrabold text-white cursor-pointer disabled:opacity-50"
                        >
                          <Sparkles className="h-4 w-4" />
                          {isBusy ? 'Applying...' : 'Apply Now'}
                        </button>
                      )
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy || !available}
                        onClick={() => void handleBuy(previewTheme)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#D4AF37] via-[#F6D57A] to-[#B45309] px-5 py-2.5 text-xs font-extrabold text-[#19082E] cursor-pointer disabled:opacity-40"
                      >
                        <Crown className="h-4 w-4" />
                        {isBusy ? 'Purchasing...' : available ? 'Buy & Apply' : 'Paused'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </>
  );
}
