import React, { useEffect, useRef, useState } from 'react';
import { Crown, Diamond, Sparkles, X, Zap } from 'lucide-react';
import type { EntryAnimationType, RoomArrivalBurst } from '../types';
import { STORE_ITEMS } from '../lib/constants';
import { ENTRY_ANIMATION_LABELS, findPremiumEntryById } from '../lib/entryItems';
import { RoyalFramedAvatar, isRoyalRoleFrame } from './RoyalGoldFrame';
import { RoyalEntryTagBadge } from './RoyalEntryTagBadge';

interface CarEntranceOverlayProps {
  arrival: RoomArrivalBurst | null;
  onDismiss: () => void;
}

const ANIMATION_CLASS_MAP: Record<EntryAnimationType, string> = {
  'sweep-right': 'animate-entry-sweep-right',
  'nitro-zoom': 'animate-entry-nitro-zoom',
  'lion-roar': 'animate-entry-lion-roar',
  'wing-soar': 'animate-entry-wing-soar',
  'diamond-shatter': 'animate-entry-diamond-shatter',
  'portal-spin': 'animate-entry-portal-spin',
  'lightning-strike': 'animate-entry-lightning-strike',
  'fire-burst': 'animate-entry-fire-burst',
  'imperial-rise': 'animate-entry-imperial-rise',
  'galaxy-warp': 'animate-entry-galaxy-warp',
};

const RARITY_BADGE_MAP: Record<string, string> = {
  VIP: 'from-[#F6D57A] via-amber-400 to-yellow-500 text-slate-950',
  Luxury: 'from-[#38BDF8] via-[#A855F7] to-[#F6D57A] text-white',
  Royal: 'from-[#C084FC] via-[#9333EA] to-[#F6D57A] text-white',
  Mythic: 'from-[#FDE047] via-[#E879F9] to-[#38BDF8] text-slate-950',
};

export const CarEntranceOverlay: React.FC<CarEntranceOverlayProps> = ({ arrival, onDismiss }) => {
  const [animating, setAnimating] = useState(false);
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;
  const arrivalId = arrival?.id ?? null;

  useEffect(() => {
    if (!arrivalId) {
      setAnimating(false);
      return;
    }
    setAnimating(true);
    const timer = setTimeout(() => {
      setAnimating(false);
      onDismissRef.current();
    }, 4400);
    return () => clearTimeout(timer);
  }, [arrivalId]);

  if (!arrival) return null;

  const entryMeta = findPremiumEntryById(arrival.carId);
  const animationType: EntryAnimationType =
    arrival.animationType || entryMeta?.animationType || 'sweep-right';
  const imageFilter = arrival.imageFilter || entryMeta?.imageFilter || 'none';
  const accent = arrival.accent || entryMeta?.accent || '#F6D57A';
  const rarity = arrival.rarity || entryMeta?.rarity || 'VIP';
  const animClass = ANIMATION_CLASS_MAP[animationType] || 'animate-entry-sweep-right';
  const animLabel = ENTRY_ANIMATION_LABELS[animationType] || 'VIP Entrance';

  const frameItem = STORE_ITEMS.find((i) => i.id === arrival.frameId);
  const frameRingClass =
    frameItem?.ringClass ||
    (arrival.vipLevel && arrival.vipLevel >= 2
      ? 'ring-[3px] ring-[#F97316] shadow-[0_0_26px_rgba(249,115,22,0.85)]'
      : arrival.vipLevel && arrival.vipLevel >= 1
      ? 'ring-[3px] ring-[#FDE047] shadow-[0_0_24px_rgba(253,224,71,0.8)]'
      : 'ring-[3px] ring-[#F6D57A] shadow-[0_0_22px_rgba(246,213,122,0.75)]');

  const vipLabel =
    arrival.svipLevel && arrival.svipLevel > 0
      ? `SVIP ${arrival.svipLevel}`
      : arrival.vipLevel && arrival.vipLevel > 0
      ? `VIP ${arrival.vipLevel}`
      : rarity;

  const defaultCarImg = '/src/assets/images/vip_car_entrance_1798447368729.jpg';
  const carImg = arrival.carImage || entryMeta?.image || defaultCarImg;

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-[70] flex items-center justify-center p-3.5 sm:p-5 overflow-hidden"
      onClick={onDismiss}
      aria-label="Premium entry announcement"
    >
      {/* Cinematic Royal Purple / Obsidian Backdrop */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(88,28,135,0.48)_0%,rgba(6,2,14,0.88)_70%)] backdrop-blur-xs" />

      {/* Expanding Shockwave Halo Rings */}
      <div className="pointer-events-none absolute flex items-center justify-center">
        <span
          className="h-64 w-64 sm:h-96 sm:w-96 rounded-full border-2 animate-entry-ring-expand"
          style={{ borderColor: accent }}
        />
        <span
          className="absolute h-48 w-48 sm:h-72 sm:w-72 rounded-full border border-purple-400/70 animate-entry-ring-expand"
          style={{ animationDelay: '0.45s' }}
        />
      </div>

      {/* Moving Golden-Purple Speed Lines */}
      <div className="pointer-events-none absolute inset-x-0 h-52 -translate-y-4 overflow-hidden">
        <div
          className="absolute inset-0 blur-3xl animate-pulse"
          style={{
            background: `linear-gradient(90deg, transparent 0%, ${accent}33 50%, transparent 100%)`,
          }}
        />
        <div
          className="absolute top-1/2 h-[2px] w-full -translate-y-1/2"
          style={{
            background: `linear-gradient(90deg, transparent 0%, ${accent} 50%, transparent 100%)`,
            boxShadow: `0 0 22px ${accent}`,
          }}
        />
      </div>

      {/* Grand Luxury Gold-Purple-Diamond Entrance Card */}
      <div
        key={arrival.id}
        className={`relative w-full max-w-lg rounded-3xl border border-[#F6D57A]/80 bg-gradient-to-b from-[#230C42]/95 via-[#130624]/95 to-[#07020F]/95 p-4 sm:p-5 ${
          animating ? animClass : 'opacity-0'
        }`}
        style={{
          boxShadow: `0 0 65px ${accent}55, 0 0 28px rgba(168, 85, 247, 0.45)`,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onDismiss}
          className="absolute top-3 right-3 z-20 rounded-full bg-white/10 p-1.5 text-white/80 hover:bg-white/20 transition-colors cursor-pointer"
          title="Dismiss"
          aria-label="Close entry animation"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Top Eyebrow Badges */}
        <div className="mb-3 flex flex-wrap items-center justify-center gap-1.5 pr-6">
          <span
            className={`inline-flex items-center gap-1 rounded-full bg-gradient-to-r px-3 py-0.5 text-[10px] sm:text-[11px] font-black uppercase tracking-wider shadow-md ${
              RARITY_BADGE_MAP[rarity] || RARITY_BADGE_MAP.VIP
            }`}
          >
            <Crown className="h-3 w-3 fill-current" />
            {vipLabel} · {rarity}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-purple-400/50 bg-purple-950/70 px-2.5 py-0.5 text-[10px] sm:text-[11px] font-semibold text-[#FCE79E]">
            <Diamond className="h-3 w-3 text-[#7DD3FC]" />
            {arrival.carName}
          </span>
        </div>

        {/* Animated Cinematic Showcase */}
        <div className="relative h-48 sm:h-56 w-full overflow-hidden rounded-2xl border border-[#F6D57A]/45 bg-[#090312] shadow-inner">
          <img
            src={carImg}
            alt={arrival.carName}
            className="h-full w-full object-cover scale-[1.03] transition-transform duration-1000"
            style={{ filter: imageFilter !== 'none' ? imageFilter : undefined }}
          />
          {/* Shimmer sweep */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            <div className="h-full w-1/2 bg-gradient-to-r from-transparent via-white/25 to-transparent animate-royal-shine" />
          </div>
          {/* Vignette */}
          <div className="absolute inset-0 bg-gradient-to-t from-[#0A0414] via-transparent to-black/25" />

          {/* Floating diamond sparkles */}
          <Sparkles className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-[#FDE047] animate-royal-sparkle" />
          <Sparkles
            className="pointer-events-none absolute top-4 right-5 h-3.5 w-3.5 text-[#7DD3FC] animate-royal-sparkle"
            style={{ animationDelay: '0.7s' }}
          />

          {/* User Avatar with Equipped Frame */}
          <div className="absolute bottom-3 left-3 right-3 z-10 flex items-center gap-3">
            {isRoyalRoleFrame(arrival.frameId) ? (
              <RoyalFramedAvatar
                frameId={arrival.frameId}
                photoURL={arrival.photoURL}
                name={arrival.userName}
                avatarColor={arrival.avatarColor}
                className="h-24 w-24 sm:h-28 sm:w-28 shrink-0"
                initialsClassName="text-base"
              />
            ) : (
              <div className="relative flex h-16 w-16 sm:h-18 sm:w-18 shrink-0 items-center justify-center">
                <div
                  className={`flex h-full w-full items-center justify-center overflow-hidden rounded-full border border-[#F6D57A] font-display text-lg font-bold text-slate-950 ${frameRingClass}`}
                  style={{ backgroundColor: arrival.avatarColor }}
                >
                  {arrival.photoURL ? (
                    <img
                      src={arrival.photoURL}
                      alt={arrival.userName}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    arrival.userName.slice(0, 2).toUpperCase()
                  )}
                </div>
                <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full border border-[#0D0A04] bg-gradient-to-tr from-amber-500 to-yellow-300 text-[10px] font-black text-slate-950 shadow-sm">
                  ★
                </span>
              </div>
            )}

            <div className="min-w-0 text-left">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="truncate bg-gradient-to-r from-white via-[#FDE047] to-[#D8B4FE] bg-clip-text text-base sm:text-lg font-black text-transparent drop-shadow-md">
                  {arrival.userName}
                </h3>
                {arrival.entryTagId && (
                  <RoyalEntryTagBadge tagId={arrival.entryTagId} size="xs" />
                )}
              </div>
              <p className="flex items-center gap-1 text-[11px] font-bold" style={{ color: accent }}>
                <Zap className="h-3 w-3 shrink-0 fill-current" />
                <span className="truncate">{arrival.carName} · {animLabel}</span>
              </p>
              <p className="font-mono text-[10px] text-purple-200/85">ID: {arrival.numericId}</p>
            </div>
          </div>
        </div>

        <div className="mt-3 text-center">
          <p className="text-xs font-medium text-purple-100/95">
            Welcome to Chinki Party Live! Make way for a grand royal entrance.
          </p>
        </div>
      </div>
    </div>
  );
};
