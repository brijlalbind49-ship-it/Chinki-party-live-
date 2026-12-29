import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Backpack,
  Car,
  Check,
  Clock,
  Coins,
  Crown,
  Diamond,
  Flame,
  Gift,
  Hash,
  Layers,
  Lock,
  Palette,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Store,
  Trash2,
  X,
} from 'lucide-react';
import type {
  EntryItemOverride,
  InventoryFilterCategory,
  InventoryItemRecord,
  StoreCategory,
  StoreItem,
  StoreItemOverride,
  UserProfile,
} from '../types';
import { STORE_ITEMS, getInitials } from '../lib/constants';
import { PREMIUM_ENTRY_ITEMS, resolveEntryItemState } from '../lib/entryItems';
import { findPremiumThemeById } from '../lib/themeItems';
import { SafeImage } from './SafeImage';
import { RoyalFramedAvatar, isRoyalRoleFrame } from './RoyalGoldFrame';
import { ThemeVisualEffects } from './ThemeVisualEffects';
import { RoyalEntryTagBadge } from './RoyalEntryTagBadge';

const PRIMARY_FILTER_TABS: InventoryFilterCategory[] = [
  'All',
  'Entry Tags',
  'Car Entry',
  'Lion Entry',
  'Dragon Entry',
  'Premium Frames',
  'VIP Frames',
  'Special Frames',
];

const SECONDARY_FILTER_TABS: InventoryFilterCategory[] = [
  'VIP',
  'Special ID',
  'Room Items',
  'Themes',
  'Rings',
  'Gifts',
];

const ALL_FILTER_TABS: InventoryFilterCategory[] = [
  ...PRIMARY_FILTER_TABS,
  ...SECONDARY_FILTER_TABS,
];

const VIP_FRAME_IDS = new Set(['frame-welcome', 'frame-dragon']);
const DRAGON_KEYWORDS = ['dragon', 'phoenix', 'griffin'];
const LION_KEYWORDS = ['lion', 'tiger', 'panther', 'leopard', 'beast', 'pegasus'];

function isDragonEntry(item: InventoryItemRecord): boolean {
  if (item.category !== 'Car Entry') return false;
  const key = `${item.itemId} ${item.name}`.toLowerCase();
  const meta = PREMIUM_ENTRY_ITEMS.find((e) => e.id === item.itemId);
  if (meta?.category === 'Dragons & Phoenix') return true;
  return DRAGON_KEYWORDS.some((kw) => key.includes(kw));
}

function isLionEntry(item: InventoryItemRecord): boolean {
  if (item.category !== 'Car Entry') return false;
  if (isDragonEntry(item)) return false;
  const key = `${item.itemId} ${item.name}`.toLowerCase();
  const meta = PREMIUM_ENTRY_ITEMS.find((e) => e.id === item.itemId);
  if (meta?.category === 'Lions & Beasts') return true;
  return LION_KEYWORDS.some((kw) => key.includes(kw));
}

function isCarOnlyEntry(item: InventoryItemRecord): boolean {
  if (item.category !== 'Car Entry') return false;
  return !isDragonEntry(item) && !isLionEntry(item);
}

function isPremiumRoleFrame(item: InventoryItemRecord): boolean {
  return item.category === 'Frame' && isRoyalRoleFrame(item.itemId);
}

function isVipFrame(item: InventoryItemRecord): boolean {
  if (item.category !== 'Frame' || isPremiumRoleFrame(item)) return false;
  if (VIP_FRAME_IDS.has(item.itemId)) return true;
  return item.source === 'vip_reward' || item.name.toLowerCase().includes('vip');
}

function isSpecialFrame(item: InventoryItemRecord): boolean {
  return item.category === 'Frame' && !isPremiumRoleFrame(item) && !isVipFrame(item);
}

function getDisplayCategoryLabel(item: InventoryItemRecord): string {
  if (item.category === 'Entry Tag') return 'Entry Tag';
  if (isDragonEntry(item)) return 'Dragon Entry';
  if (isLionEntry(item)) return 'Lion Entry';
  if (isCarOnlyEntry(item)) return 'Car Entry';
  if (isPremiumRoleFrame(item)) return 'Premium Frame';
  if (isVipFrame(item)) return 'VIP Frame';
  if (isSpecialFrame(item)) return 'Special Frame';
  return item.category;
}

function matchesFilter(item: InventoryItemRecord, filter: InventoryFilterCategory): boolean {
  switch (filter) {
    case 'All':
      return true;
    case 'Entry Tags':
      return item.category === 'Entry Tag';
    case 'Car Entry':
      return isCarOnlyEntry(item);
    case 'Lion Entry':
      return isLionEntry(item);
    case 'Dragon Entry':
      return isDragonEntry(item);
    case 'Premium Frames':
      return isPremiumRoleFrame(item);
    case 'VIP Frames':
      return isVipFrame(item);
    case 'Special Frames':
      return isSpecialFrame(item);
    case 'VIP':
      return item.category === 'VIP';
    case 'Special ID':
      return item.category === 'Special ID' || item.category === 'Room Special ID';
    case 'Room Items':
      return (
        item.category === 'Room Special ID' ||
        item.category === 'Mic Voice' ||
        item.category === 'Dynamic' ||
        item.category === 'Profile Card' ||
        item.category === 'Bubble'
      );
    case 'Themes':
      return item.category === 'Theme';
    case 'Rings':
      return item.category === 'Ring';
    case 'Gifts':
      return item.category === 'Gift';
    default:
      return true;
  }
}

function formatExpiryText(
  expiresAt: number | null,
  now: number
): { expired: boolean; label: string } {
  if (expiresAt === null) {
    return { expired: false, label: 'Permanent · Never Disappears' };
  }
  const dateStr = new Date(expiresAt).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const diffMs = expiresAt - now;
  if (diffMs <= 0) {
    return { expired: true, label: `Expired on ${dateStr}` };
  }
  const totalHours = Math.floor(diffMs / (1000 * 60 * 60));
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  return {
    expired: false,
    label:
      days > 0
        ? `Expires in ${days}d ${hours}h (${dateStr})`
        : `Expires in ${Math.max(1, hours)}h (${dateStr})`,
  };
}

function CategoryVisual({
  item,
  user,
}: {
  item: InventoryItemRecord;
  user: UserProfile;
}) {
  if (item.image) {
    const entryMeta = PREMIUM_ENTRY_ITEMS.find((e) => e.id === item.itemId);
    const themeMeta = findPremiumThemeById(item.itemId);
    const activeFilter =
      entryMeta?.imageFilter && entryMeta.imageFilter !== 'none'
        ? entryMeta.imageFilter
        : themeMeta?.imageFilter && themeMeta.imageFilter !== 'none'
          ? themeMeta.imageFilter
          : undefined;
    return (
      <div
        className="relative h-16 w-20 shrink-0 overflow-hidden rounded-2xl border border-[#D4AF37]/45 bg-[#090312] shadow-[0_0_16px_rgba(168,85,247,0.2)]"
        style={{
          filter: activeFilter,
        }}
      >
        <SafeImage
          src={item.image}
          alt={item.name}
          className="h-full w-full object-cover"
        />
        {themeMeta && <ThemeVisualEffects theme={themeMeta} variant="card" />}
      </div>
    );
  }

  if (item.category === 'Frame') {
    if (isRoyalRoleFrame(item.itemId)) {
      return (
        <RoyalFramedAvatar
          frameId={item.itemId}
          photoURL={user.photoURL}
          name={user.name}
          avatarColor={user.avatarColor}
          className="h-20 w-20 shrink-0"
          initialsClassName="text-[11px]"
        />
      );
    }
    return (
      <div
        className={`flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-[#16082C] font-display text-xs font-bold text-[#0D0A04] ${
          item.ringClass || 'ring-2 ring-[#F6D57A]'
        }`}
        style={{ backgroundColor: user.avatarColor }}
      >
        {user.photoURL ? (
          <img
            src={user.photoURL}
            alt={user.name}
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
        ) : (
          getInitials(user.name)
        )}
      </div>
    );
  }

  if (item.category === 'Entry Tag') {
    return (
      <div className="flex h-16 w-24 shrink-0 items-center justify-center rounded-2xl border border-[#D4AF37]/45 bg-[#0D0518] p-1 shadow-[0_0_16px_rgba(245,158,11,0.2)]">
        <RoyalEntryTagBadge tagId={item.itemId} size="sm" />
      </div>
    );
  }

  const iconColor = item.accent || '#F6D57A';
  let IconComponent = Sparkles;
  if (isDragonEntry(item) || isLionEntry(item)) IconComponent = Flame;
  else if (item.category === 'Car Entry') IconComponent = Car;
  else if (item.category === 'VIP') IconComponent = Crown;
  else if (item.category === 'Special ID' || item.category === 'Room Special ID') IconComponent = Hash;
  else if (item.category === 'Theme') IconComponent = Palette;
  else if (item.category === 'Ring') IconComponent = Diamond;
  else if (item.category === 'Gift') IconComponent = Gift;
  else IconComponent = Layers;

  return (
    <div
      className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-[#D4AF37]/40 bg-gradient-to-br from-[#28104B] to-[#110522]"
      style={{ color: iconColor }}
    >
      <IconComponent className="h-7 w-7" />
    </div>
  );
}

interface MyItemsModalProps {
  isOpen: boolean;
  user: UserProfile;
  inRoom: boolean;
  storeItemOverrides?: Record<string, StoreItemOverride>;
  entryItemOverrides?: Record<string, EntryItemOverride>;
  onClose: () => void;
  onRefreshInventory: () => Promise<void>;
  onEquipItem: (itemId: string, mode: 'equip' | 'unequip') => Promise<{ ok: boolean; message: string }>;
  onUseItem: (item: InventoryItemRecord) => Promise<{ ok: boolean; message: string }>;
  onStoreOverridesUpdated?: (overrides: Record<string, StoreItemOverride>) => void;
  onEntryOverridesUpdated?: (overrides: Record<string, EntryItemOverride>) => void;
  onOpenRechargeStore: () => void;
  onOpenCosmeticStore: () => void;
}

export function MyItemsModal({
  isOpen,
  user,
  inRoom,
  storeItemOverrides,
  entryItemOverrides,
  onClose,
  onRefreshInventory,
  onEquipItem,
  onUseItem,
  onStoreOverridesUpdated,
  onEntryOverridesUpdated,
  onOpenRechargeStore,
  onOpenCosmeticStore,
}: MyItemsModalProps) {
  const [filter, setFilter] = useState<InventoryFilterCategory>('All');
  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // Owner Admin Panel state
  const [adminOpen, setAdminOpen] = useState(false);
  const [adminTab, setAdminTab] = useState<'store' | 'entries'>('store');
  const [canManage, setCanManage] = useState(false);
  const [savingAdmin, setSavingAdmin] = useState(false);

  const [storeDraftCosts, setStoreDraftCosts] = useState<Record<string, string>>({});
  const [storeDraftCur, setStoreDraftCur] = useState<Record<string, 'coins' | 'gems'>>({});
  const [storeDraftAvail, setStoreDraftAvail] = useState<Record<string, boolean>>({});

  const [entryDraftPrices, setEntryDraftPrices] = useState<Record<string, string>>({});
  const [entryDraftAvail, setEntryDraftAvail] = useState<Record<string, boolean>>({});

  const hydrateAdminDrafts = useCallback(
    (
      nextStoreOv: Record<string, StoreItemOverride>,
      nextEntryOv: Record<string, EntryItemOverride>
    ) => {
      const sCosts: Record<string, string> = {};
      const sCur: Record<string, 'coins' | 'gems'> = {};
      const sAvail: Record<string, boolean> = {};
      for (const item of STORE_ITEMS) {
        const ov = nextStoreOv[item.id];
        sCosts[item.id] = String(
          typeof ov?.cost === 'number' ? ov.cost : item.cost
        );
        sCur[item.id] = ov?.currency === 'gems' || ov?.currency === 'coins' ? ov.currency : item.currency;
        sAvail[item.id] = typeof ov?.available === 'boolean' ? ov.available : true;
      }
      setStoreDraftCosts(sCosts);
      setStoreDraftCur(sCur);
      setStoreDraftAvail(sAvail);

      const ePrices: Record<string, string> = {};
      const eAvail: Record<string, boolean> = {};
      for (const entry of PREMIUM_ENTRY_ITEMS) {
        const resolved = resolveEntryItemState(entry, nextEntryOv);
        ePrices[entry.id] = String(resolved.priceCoins);
        eAvail[entry.id] = resolved.available;
      }
      setEntryDraftPrices(ePrices);
      setEntryDraftAvail(eAvail);
    },
    []
  );

  const loadAdminMetadata = useCallback(async () => {
    try {
      const res = await fetch(`/api/inventory/${encodeURIComponent(user.id)}`);
      const data = (await res.json()) as {
        canManage?: boolean;
        storeOverrides?: Record<string, StoreItemOverride>;
        entryOverrides?: Record<string, EntryItemOverride>;
      };
      if (!res.ok) return;
      setCanManage(Boolean(data.canManage));
      const sOv = data.storeOverrides ?? storeItemOverrides ?? {};
      const eOv = data.entryOverrides ?? entryItemOverrides ?? {};
      hydrateAdminDrafts(sOv, eOv);
      if (data.storeOverrides) onStoreOverridesUpdated?.(data.storeOverrides);
      if (data.entryOverrides) onEntryOverridesUpdated?.(data.entryOverrides);
    } catch {
      // keep existing state
    }
  }, [
    user.id,
    storeItemOverrides,
    entryItemOverrides,
    hydrateAdminDrafts,
    onStoreOverridesUpdated,
    onEntryOverridesUpdated,
  ]);

  useEffect(() => {
    if (!isOpen) return;
    setStatusMsg(null);
    setAdminOpen(false);
    setRefreshing(true);
    void Promise.all([onRefreshInventory(), loadAdminMetadata()]).finally(() =>
      setRefreshing(false)
    );
  }, [isOpen, onRefreshInventory, loadAdminMetadata]);

  const items = user.inventoryItems ?? [];
  const equippedMap = (user.equippedByCategory ?? {}) as Partial<
    Record<StoreCategory | 'VIP' | 'Gift', string>
  >;

  const activeFrameItem = useMemo(
    () => items.find((i) => i.itemId === equippedMap.Frame) ?? null,
    [items, equippedMap.Frame]
  );
  const activeEntryItem = useMemo(
    () => items.find((i) => i.itemId === equippedMap['Car Entry']) ?? null,
    [items, equippedMap]
  );
  const activeEntryTagItem = useMemo(
    () => items.find((i) => i.itemId === equippedMap['Entry Tag']) ?? null,
    [items, equippedMap]
  );

  if (!isOpen) return null;

  const now = Date.now();
  const filteredItems = items.filter((item) => matchesFilter(item, filter));

  const showStatus = (ok: boolean, text: string) => {
    setStatusMsg({ ok, text });
    setTimeout(() => {
      setStatusMsg((prev) => (prev?.text === text ? null : prev));
    }, 3500);
  };

  const handleUseActivate = async (item: InventoryItemRecord) => {
    setBusyItemId(item.itemId);
    try {
      const res = await onUseItem(item);
      showStatus(res.ok, res.message);
    } finally {
      setBusyItemId(null);
    }
  };

  const handleRemoveUnequip = async (item: InventoryItemRecord) => {
    setBusyItemId(item.itemId);
    try {
      const res = await onEquipItem(item.itemId, 'unequip');
      showStatus(
        res.ok,
        res.ok
          ? `${item.name} removed from profile. Safely saved in My Items!`
          : res.message
      );
    } finally {
      setBusyItemId(null);
    }
  };

  const handleSaveStoreItemAdmin = async (singleItem?: StoreItem) => {
    if (savingAdmin) return;
    setSavingAdmin(true);
    try {
      const targets = singleItem ? [singleItem] : STORE_ITEMS;
      const updates = targets.map((item) => ({
        itemId: item.id,
        cost: Math.max(0, Math.floor(Number(storeDraftCosts[item.id] ?? item.cost) || 0)),
        currency: storeDraftCur[item.id] ?? item.currency,
        available: storeDraftAvail[item.id] !== false,
      }));
      const res = await fetch('/api/store-items/admin', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, updates }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        overrides?: Record<string, StoreItemOverride>;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.overrides) {
        showStatus(false, data.error || 'Could not update Store prices.');
        return;
      }
      onStoreOverridesUpdated?.(data.overrides);
      showStatus(
        true,
        singleItem
          ? `Updated ${singleItem.name} price & status live!`
          : `Saved all ${updates.length} Store & Frame controls live!`
      );
    } catch {
      showStatus(false, 'Network error saving Store controls.');
    } finally {
      setSavingAdmin(false);
    }
  };

  const handleSaveEntryItemAdmin = async (singleId?: string) => {
    if (savingAdmin) return;
    setSavingAdmin(true);
    try {
      const targets = singleId
        ? PREMIUM_ENTRY_ITEMS.filter((e) => e.id === singleId)
        : PREMIUM_ENTRY_ITEMS;
      const updates = targets.map((entry) => ({
        entryId: entry.id,
        priceCoins: Math.max(
          0,
          Math.floor(Number(entryDraftPrices[entry.id] ?? entry.defaultPriceCoins) || 0)
        ),
        available: entryDraftAvail[entry.id] !== false,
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
        showStatus(false, data.error || 'Could not update Entry prices.');
        return;
      }
      onEntryOverridesUpdated?.(data.overrides);
      showStatus(
        true,
        singleId
          ? 'Updated entry price & status live!'
          : `Saved all ${updates.length} Entry Item controls live!`
      );
    } catch {
      showStatus(false, 'Network error saving Entry controls.');
    } finally {
      setSavingAdmin(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#06020C]/85 p-0 sm:p-4 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl border border-[#F6D57A]/45 bg-gradient-to-b from-[#1D0B38] via-[#120624] to-[#0A0314] text-[#FAF5E8] shadow-[0_24px_72px_rgba(147,51,234,0.32)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Royal Gold & Purple Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#D4AF37]/30 bg-gradient-to-r from-[#2D1052] via-[#1E0A3B] to-[#2B124C] px-5 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#F6D57A]/60 bg-gradient-to-br from-[#F6D57A]/30 via-[#9333EA]/30 to-[#1E0A3B] text-[#FCE79E] shadow-[0_0_20px_rgba(246,213,122,0.28)]">
              <Backpack className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-display text-lg font-extrabold gold-text truncate">
                  My Items Inventory
                </h2>
                <span className="rounded-full border border-[#F6D57A]/45 bg-[#19082E] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#FCE79E] tabular-nums">
                  {items.length} Owned
                </span>
              </div>
              <p className="text-[11px] text-[#D8B4FE] truncate">
                Permanent personal vault · ID {user.numericId} · Zero demo items
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {canManage && (
              <button
                type="button"
                onClick={() => setAdminOpen((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-2 text-[10px] font-bold cursor-pointer transition-colors ${
                  adminOpen
                    ? 'border-[#FDE047] bg-[#FDE047]/20 text-[#FDE047]'
                    : 'border-purple-300/40 bg-[#170929] text-[#E9D5FF] hover:border-[#F6D57A]'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Owner Panel
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setRefreshing(true);
                void Promise.all([onRefreshInventory(), loadAdminMetadata()]).finally(() =>
                  setRefreshing(false)
                );
              }}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#D4AF37]/35 bg-[#160829] text-[#FCE79E] hover:border-[#F6D57A] cursor-pointer"
              aria-label="Sync My Items"
              title="Sync My Items"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-purple-300/25 bg-white/5 text-[#D8B4FE] hover:text-white cursor-pointer"
              aria-label="Close My Items"
            >
              <X className="h-4.5 w-4.5" />
            </button>
          </div>
        </div>

        {/* Currently Active Loadout Bar: Frame + Entry + Entry Tag */}
        {!adminOpen && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 border-b border-purple-400/20 bg-[#130626]/95 px-4 py-3">
            <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#D4AF37]/35 bg-gradient-to-r from-[#230E44] to-[#15072A] px-3 py-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#D4AF37]/20 text-[#FCE79E]">
                  <Crown className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-[9px] font-bold uppercase tracking-wide text-[#C4B5FD]">
                    Active Frame (1 Max)
                  </p>
                  <p className="truncate text-xs font-bold text-[#FCE79E]">
                    {activeFrameItem ? activeFrameItem.name : 'No frame active'}
                  </p>
                </div>
              </div>
              {activeFrameItem && (
                <button
                  type="button"
                  disabled={busyItemId === activeFrameItem.itemId}
                  onClick={() => void handleRemoveUnequip(activeFrameItem)}
                  className="shrink-0 rounded-lg border border-rose-400/50 bg-rose-500/15 px-2.5 py-1 text-[10px] font-bold text-rose-200 hover:bg-rose-500/25 cursor-pointer"
                >
                  Remove
                </button>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 rounded-2xl border border-purple-400/40 bg-gradient-to-r from-[#260E49] to-[#15072A] px-3 py-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-purple-500/25 text-[#E9D5FF]">
                  <Car className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-[9px] font-bold uppercase tracking-wide text-[#C4B5FD]">
                    Active Entry (1 Max)
                  </p>
                  <p className="truncate text-xs font-bold text-[#E9D5FF]">
                    {activeEntryItem ? activeEntryItem.name : 'No entry active'}
                  </p>
                </div>
              </div>
              {activeEntryItem && (
                <button
                  type="button"
                  disabled={busyItemId === activeEntryItem.itemId}
                  onClick={() => void handleRemoveUnequip(activeEntryItem)}
                  className="shrink-0 rounded-lg border border-rose-400/50 bg-rose-500/15 px-2.5 py-1 text-[10px] font-bold text-rose-200 hover:bg-rose-500/25 cursor-pointer"
                >
                  Remove
                </button>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 rounded-2xl border border-amber-400/40 bg-gradient-to-r from-[#2A1707] to-[#150C03] px-3 py-2">
              <div className="flex items-center gap-2.5 min-w-0">
                {activeEntryTagItem ? (
                  <RoyalEntryTagBadge tagId={activeEntryTagItem.itemId} size="xs" />
                ) : (
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-500/25 text-[#FDE047]">
                    <Sparkles className="h-4 w-4" />
                  </span>
                )}
                <div className="min-w-0">
                  <p className="text-[9px] font-bold uppercase tracking-wide text-[#FDE047]">
                    Active Entry Tag
                  </p>
                  <p className="truncate text-xs font-bold text-[#FCE79E]">
                    {activeEntryTagItem ? activeEntryTagItem.name : 'No tag active'}
                  </p>
                </div>
              </div>
              {activeEntryTagItem && (
                <button
                  type="button"
                  disabled={busyItemId === activeEntryTagItem.itemId}
                  onClick={() => void handleRemoveUnequip(activeEntryTagItem)}
                  className="shrink-0 rounded-lg border border-rose-400/50 bg-rose-500/15 px-2.5 py-1 text-[10px] font-bold text-rose-200 hover:bg-rose-500/25 cursor-pointer"
                >
                  Remove
                </button>
              )}
            </div>
          </div>
        )}

        {/* Owner Admin Panel View */}
        {adminOpen && canManage ? (
          <div className="flex flex-1 flex-col overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b border-[#D4AF37]/25 bg-[#190930] px-4 py-2.5">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setAdminTab('store')}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold cursor-pointer ${
                    adminTab === 'store'
                      ? 'gold-btn'
                      : 'border border-purple-400/30 bg-[#120624] text-[#D8B4FE]'
                  }`}
                >
                  Frames &amp; Store ({STORE_ITEMS.length})
                </button>
                <button
                  type="button"
                  onClick={() => setAdminTab('entries')}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold cursor-pointer ${
                    adminTab === 'entries'
                      ? 'gold-btn'
                      : 'border border-purple-400/30 bg-[#120624] text-[#D8B4FE]'
                  }`}
                >
                  Car / Lion / Dragon ({PREMIUM_ENTRY_ITEMS.length})
                </button>
              </div>
              <button
                type="button"
                disabled={savingAdmin}
                onClick={() =>
                  void (adminTab === 'store'
                    ? handleSaveStoreItemAdmin()
                    : handleSaveEntryItemAdmin())
                }
                className="gold-btn rounded-xl px-3.5 py-1.5 text-[11px] font-extrabold disabled:opacity-50 cursor-pointer"
              >
                {savingAdmin ? 'Saving...' : 'Save All'}
              </button>
            </div>

            {statusMsg && (
              <div
                className={`mx-4 mt-3 rounded-xl border px-3.5 py-2 text-xs font-semibold ${
                  statusMsg.ok
                    ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200'
                    : 'border-rose-400/45 bg-rose-500/15 text-rose-200'
                }`}
              >
                {statusMsg.text}
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {adminTab === 'store'
                ? STORE_ITEMS.map((item) => {
                    const available = storeDraftAvail[item.id] !== false;
                    return (
                      <div
                        key={item.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#D4AF37]/30 bg-[#18092E] p-3"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-display text-xs font-bold text-[#FCE79E]">
                            {item.name}
                          </p>
                          <p className="text-[10px] text-[#C4B5FD]">
                            {item.category}
                            {item.vipRewardOnly ? ' · VIP Recharge Reward' : ''}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <input
                            type="number"
                            min={0}
                            value={storeDraftCosts[item.id] ?? String(item.cost)}
                            onChange={(e) =>
                              setStoreDraftCosts((prev) => ({
                                ...prev,
                                [item.id]: e.target.value,
                              }))
                            }
                            className="w-24 rounded-lg border border-[#D4AF37]/40 bg-[#0D041A] px-2 py-1 font-mono text-xs font-bold text-[#FCE79E] outline-none focus:border-[#FDE047]"
                          />
                          <select
                            value={storeDraftCur[item.id] ?? item.currency}
                            onChange={(e) =>
                              setStoreDraftCur((prev) => ({
                                ...prev,
                                [item.id]: e.target.value === 'gems' ? 'gems' : 'coins',
                              }))
                            }
                            className="rounded-lg border border-purple-400/35 bg-[#0D041A] px-2 py-1 text-[10px] font-bold text-[#E9D5FF] outline-none"
                          >
                            <option value="coins">Coins</option>
                            <option value="gems">Diamonds</option>
                          </select>
                          <button
                            type="button"
                            onClick={() =>
                              setStoreDraftAvail((prev) => ({
                                ...prev,
                                [item.id]: !available,
                              }))
                            }
                            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-bold cursor-pointer ${
                              available
                                ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                                : 'border-rose-400/50 bg-rose-500/15 text-rose-200'
                            }`}
                          >
                            {available ? <Check className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
                            {available ? 'ON' : 'PAUSED'}
                          </button>
                          <button
                            type="button"
                            disabled={savingAdmin}
                            onClick={() => void handleSaveStoreItemAdmin(item)}
                            className="gold-btn rounded-lg px-2.5 py-1 text-[10px] font-bold cursor-pointer"
                          >
                            Save
                          </button>
                        </div>
                      </div>
                    );
                  })
                : PREMIUM_ENTRY_ITEMS.map((entry) => {
                    const available = entryDraftAvail[entry.id] !== false;
                    return (
                      <div
                        key={entry.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-purple-400/30 bg-[#18092E] p-3"
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <img
                            src={entry.image}
                            alt={entry.name}
                            className="h-10 w-14 shrink-0 rounded-lg border border-[#D4AF37]/40 object-cover"
                            style={{
                              filter: entry.imageFilter !== 'none' ? entry.imageFilter : undefined,
                            }}
                          />
                          <div className="min-w-0">
                            <p className="truncate font-display text-xs font-bold text-white">
                              {entry.name}
                            </p>
                            <p className="text-[10px]" style={{ color: entry.accent }}>
                              {entry.category} · {entry.rarity}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 rounded-lg border border-[#D4AF37]/40 bg-[#0D041A] px-2 py-1">
                            <Coins className="h-3 w-3 text-[#F6D57A]" />
                            <input
                              type="number"
                              min={0}
                              value={entryDraftPrices[entry.id] ?? String(entry.defaultPriceCoins)}
                              onChange={(e) =>
                                setEntryDraftPrices((prev) => ({
                                  ...prev,
                                  [entry.id]: e.target.value,
                                }))
                              }
                              className="w-20 bg-transparent font-mono text-xs font-bold text-[#FCE79E] outline-none"
                            />
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setEntryDraftAvail((prev) => ({
                                ...prev,
                                [entry.id]: !available,
                              }))
                            }
                            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-bold cursor-pointer ${
                              available
                                ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                                : 'border-rose-400/50 bg-rose-500/15 text-rose-200'
                            }`}
                          >
                            {available ? <Check className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
                            {available ? 'ON' : 'PAUSED'}
                          </button>
                          <button
                            type="button"
                            disabled={savingAdmin}
                            onClick={() => void handleSaveEntryItemAdmin(entry.id)}
                            className="gold-btn rounded-lg px-2.5 py-1 text-[10px] font-bold cursor-pointer"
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
          <>
            {/* Category Filter Tabs (6 Exact Requested Categories Up Front) */}
            <div className="flex items-center gap-1.5 overflow-x-auto border-b border-[#D4AF37]/20 bg-[#10051F] px-4 py-2.5">
              {ALL_FILTER_TABS.map((tab) => {
                const count =
                  tab === 'All' ? items.length : items.filter((i) => matchesFilter(i, tab)).length;
                const active = filter === tab;
                const isPrimary = PRIMARY_FILTER_TABS.includes(tab);
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setFilter(tab)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                      active
                        ? 'bg-gradient-to-r from-[#D4AF37] via-[#F6D57A] to-[#B45309] text-[#19082E] shadow-[0_0_16px_rgba(246,213,122,0.35)]'
                        : isPrimary
                          ? 'border border-[#D4AF37]/35 bg-[#1D0B38] text-[#F3E8FF] hover:border-[#F6D57A]'
                          : 'border border-purple-400/20 bg-[#140727] text-[#B8A5E0] hover:text-white'
                    }`}
                  >
                    <span>{tab}</span>
                    {count > 0 && (
                      <span
                        className={`rounded-full px-1.5 font-mono text-[10px] tabular-nums ${
                          active
                            ? 'bg-black/20 text-[#19082E]'
                            : 'bg-purple-500/25 text-[#FCE79E]'
                        }`}
                      >
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {statusMsg && (
              <div
                className={`mx-4 mt-3 rounded-xl border px-3.5 py-2 text-xs font-semibold ${
                  statusMsg.ok
                    ? 'border-[#F6D57A]/50 bg-[#251044] text-[#FCE79E]'
                    : 'border-rose-400/50 bg-rose-500/15 text-rose-200'
                }`}
              >
                {statusMsg.text}
              </div>
            )}

            {/* Inventory Items List */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {items.length === 0 ? (
                <div className="rounded-3xl border border-[#D4AF37]/35 bg-gradient-to-b from-[#200B3D] to-[#100520] p-8 text-center space-y-4">
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-[#F6D57A]/45 bg-[#2A114F] text-[#FCE79E] shadow-[0_0_24px_rgba(168,85,247,0.3)]">
                    <Backpack className="h-8 w-8" />
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="font-display text-base font-extrabold gold-text">
                      Your Inventory is Empty
                    </h3>
                    <p className="mx-auto max-w-sm text-xs leading-relaxed text-[#D8B4FE]">
                      Any Car Entry, Lion Entry, Dragon Entry, or
                      Royal Frame you purchase from the Store saves here permanently.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenCosmeticStore();
                      }}
                      className="gold-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold cursor-pointer"
                    >
                      <Store className="h-3.5 w-3.5" />
                      Open Store
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenRechargeStore();
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-purple-300/45 bg-purple-600/25 px-4 py-2 text-xs font-bold text-[#F3E8FF] hover:border-[#F6D57A] cursor-pointer"
                    >
                      <Crown className="h-3.5 w-3.5 text-[#FCE79E]" />
                      VIP 1 &amp; 2 Rewards
                    </button>
                  </div>
                </div>
              ) : filteredItems.length === 0 ? (
                <div className="rounded-2xl border border-purple-400/25 bg-[#17092D] p-8 text-center space-y-2">
                  <p className="font-display text-sm font-bold text-[#FCE79E]">
                    No owned items in {filter}
                  </p>
                  <p className="text-xs text-[#C4B5FD]">
                    Buy items in {filter} from the Store and they will appear here automatically.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3">
                  {filteredItems.map((item) => {
                    const expiry = formatExpiryText(item.expiresAt, now);
                    const isEquipped = equippedMap[item.category] === item.itemId;
                    const isBusy = busyItemId === item.itemId;
                    const categoryLabel = getDisplayCategoryLabel(item);

                    return (
                      <div
                        key={item.itemId}
                        className={`rounded-2xl border p-3.5 transition-all space-y-3 ${
                          isEquipped && !expiry.expired
                            ? 'border-[#FDE047] bg-gradient-to-r from-[#28124B] via-[#1C0A38] to-[#132220] shadow-[0_0_24px_rgba(253,224,71,0.22)]'
                            : expiry.expired
                              ? 'border-rose-400/40 bg-[#1B0B1B] opacity-85'
                              : 'border-[#D4AF37]/30 bg-gradient-to-r from-[#1D0B38] to-[#110522] hover:border-[#F6D57A]/60'
                        }`}
                      >
                        <div className="flex items-start gap-3.5">
                          <CategoryVisual item={item} user={user} />

                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <h3 className="font-display text-sm font-extrabold text-white truncate">
                                {item.name}
                              </h3>
                              {typeof item.quantity === 'number' && item.quantity > 1 && (
                                <span className="rounded-md border border-[#D4AF37]/45 bg-[#D4AF37]/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#FCE79E] tabular-nums">
                                  ×{item.quantity}
                                </span>
                              )}
                              <span className="rounded-md border border-purple-400/40 bg-purple-500/20 px-2 py-0.5 text-[10px] font-bold text-[#E9D5FF]">
                                {categoryLabel}
                              </span>
                              <span className="rounded-md border border-[#D4AF37]/35 bg-[#200C3C] px-1.5 py-0.5 text-[10px] font-semibold text-[#FCE79E]">
                                {item.sourceLabel}
                              </span>
                            </div>

                            {item.description && (
                              <p className="text-[11px] leading-snug text-[#C4B5FD]">
                                {item.description}
                              </p>
                            )}

                            <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[10px]">
                              <span
                                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-bold ${
                                  expiry.expired
                                    ? 'border border-rose-400/45 bg-rose-500/20 text-rose-200'
                                    : isEquipped
                                      ? 'border border-emerald-400/55 bg-emerald-500/20 text-emerald-200'
                                      : 'border border-sky-400/40 bg-sky-500/15 text-sky-200'
                                }`}
                              >
                                <ShieldCheck className="h-3 w-3" />
                                {expiry.expired
                                  ? 'Expired'
                                  : isEquipped
                                    ? 'Active on Profile'
                                    : 'Saved in Vault'}
                              </span>

                              <span
                                className={`inline-flex items-center gap-1 font-mono ${
                                  expiry.expired ? 'text-rose-300' : 'text-[#B8A5E0]'
                                }`}
                              >
                                <Clock className="h-3 w-3" />
                                {expiry.label}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Action Buttons: Clear Use & Remove on EVERY item */}
                        <div className="grid grid-cols-2 gap-2 border-t border-purple-300/15 pt-2.5">
                          <button
                            type="button"
                            disabled={expiry.expired || isEquipped || isBusy}
                            onClick={() => void handleUseActivate(item)}
                            className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-extrabold transition-all cursor-pointer disabled:cursor-default ${
                              isEquipped
                                ? 'border border-emerald-400/55 bg-emerald-500/20 text-emerald-200'
                                : 'bg-gradient-to-r from-[#D4AF37] via-[#F6D57A] to-[#B45309] text-[#19082E] hover:brightness-110 disabled:opacity-40'
                            }`}
                          >
                            {isEquipped ? (
                              <>
                                <Check className="h-3.5 w-3.5" />
                                Active
                              </>
                            ) : isBusy ? (
                              '...'
                            ) : (
                              <>
                                <Sparkles className="h-3.5 w-3.5" />
                                {inRoom && item.category === 'Car Entry' ? 'Use (Live)' : 'Use'}
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            disabled={!isEquipped || isBusy}
                            onClick={() => void handleRemoveUnequip(item)}
                            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-400/45 bg-rose-500/15 py-2 text-xs font-bold text-rose-200 hover:bg-rose-500/25 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Remove
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
