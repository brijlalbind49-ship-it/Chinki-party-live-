import { Sparkles, Cake, Flame, Music, Crown, PartyPopper } from 'lucide-react';
import type { GiftBurst, ReactionBurst } from '../types';
import { GIFT_CATALOG } from '../lib/constants';

interface FloatingReactionsProps {
  reactions: ReactionBurst[];
  gifts: GiftBurst[];
}

function GiftFallbackIcon({ id }: { id: string }) {
  switch (id) {
    case 'cake':
      return <Cake className="h-5 w-5 text-[#F6D57A]" />;
    case 'flame':
      return <Flame className="h-5 w-5 text-[#FB923C]" />;
    case 'music':
      return <Music className="h-5 w-5 text-[#F6D57A]" />;
    case 'crown':
      return <Crown className="h-5 w-5 text-[#FDE399]" />;
    case 'confetti':
      return <PartyPopper className="h-5 w-5 text-[#F6D57A]" />;
    default:
      return <Sparkles className="h-5 w-5 text-[#F6D57A]" />;
  }
}

export function FloatingReactions({ reactions, gifts }: FloatingReactionsProps) {
  const latestGift = gifts[gifts.length - 1];
  const latestImage =
    latestGift?.giftImage ||
    GIFT_CATALOG.find((g) => g.id === latestGift?.giftId)?.image;

  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden z-50" aria-hidden="true">
      {/* Side gift announcements */}
      <div className="absolute top-20 left-3 flex flex-col gap-2 max-w-[290px]">
        {gifts.slice(-2).map((gift) => {
          const img =
            gift.giftImage || GIFT_CATALOG.find((g) => g.id === gift.giftId)?.image;
          const qty = gift.quantity && gift.quantity > 1 ? gift.quantity : 1;
          return (
            <div
              key={gift.id}
              className={`animate-gift-banner flex items-center gap-2.5 rounded-2xl border px-2.5 py-2 backdrop-blur-md ${
                gift.isLucky
                  ? 'border-[#FACC15]/75 bg-gradient-to-r from-[#1D1604]/95 via-[#091128]/95 to-[#2D2006]/90 shadow-[0_8px_28px_rgba(250,204,21,0.34)]'
                  : 'border-[#F6D57A]/55 bg-gradient-to-r from-[#0A132B]/95 via-[#070B18]/95 to-[#2B2007]/90 shadow-[0_8px_28px_rgba(212,175,55,0.28)]'
              }`}
            >
              <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-xl border border-[#F6D57A]/60 bg-[#050812] flex items-center justify-center">
                {img ? (
                  <img
                    src={img}
                    alt={gift.giftName}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <GiftFallbackIcon id={gift.giftId} />
                )}
              </div>
              <div className="min-w-0 flex-1 leading-tight">
                <div className="flex items-center gap-1.5 min-w-0">
                  <p className="text-[11px] font-bold text-[#FAF5E8] truncate">
                    {gift.senderName}{' '}
                    <span className="text-[#FDE399]">sent {gift.giftName}</span>
                  </p>
                  {gift.isLucky && (
                    <span className="shrink-0 rounded bg-[#FACC15] px-1 py-0.5 text-[8px] font-extrabold uppercase text-[#0D0A04]">
                      Lucky
                    </span>
                  )}
                </div>
                <p className="text-[10px] text-sky-200/85 truncate tabular-nums">
                  To {gift.recipientName}
                  {gift.receiverNumericId ? ` (ID:${gift.receiverNumericId})` : ''} · {gift.cost}c
                  {gift.luckyRound
                    ? ` · ${gift.luckyRound.backupPercent}% (+${gift.luckyRound.rewardCoins}c)`
                    : ''}
                </p>
              </div>
              <span className="font-display text-sm font-bold text-[#FDE399] tabular-nums pr-0.5">
                ×{qty}
              </span>
            </div>
          );
        })}
      </div>

      {/* Center 3D Golden Gift Showcase Animation */}
      {latestGift && latestImage && (
        <div
          key={`hero-${latestGift.id}`}
          className="animate-gift-hero absolute top-[26%] left-1/2 flex flex-col items-center gap-1.5"
        >
          <div
            className={`relative h-28 w-28 sm:h-32 sm:w-32 rounded-3xl overflow-hidden border-2 bg-[#040711] ${
              latestGift.isLucky
                ? 'border-[#FACC15] shadow-[0_0_46px_rgba(250,204,21,0.68)]'
                : 'border-[#FCE39A] shadow-[0_0_42px_rgba(246,213,122,0.58)]'
            }`}
          >
            <img
              src={latestImage}
              alt={latestGift.giftName}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
            {latestGift.isLucky && (
              <span className="absolute top-1.5 left-1.5 rounded-md bg-[#FACC15] px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wide text-[#0D0A04] shadow">
                Lucky
              </span>
            )}
            {latestGift.quantity && latestGift.quantity > 1 && (
              <span className="absolute top-1.5 right-1.5 rounded-lg bg-[#050814]/85 border border-[#FCE39A]/70 px-1.5 py-0.5 font-display text-xs font-bold text-[#FCE39A] tabular-nums">
                ×{latestGift.quantity}
              </span>
            )}
          </div>
          <div className="rounded-xl bg-[#050814]/90 border border-[#F6D57A]/60 px-3 py-1.5 text-center backdrop-blur-md">
            <p className="font-display text-xs font-bold text-[#FACC15] whitespace-nowrap">
              {latestGift.giftName}
            </p>
            <p className="text-[10px] text-sky-100/95 whitespace-nowrap tabular-nums">
              {latestGift.senderName} → {latestGift.recipientName}
              {latestGift.receiverNumericId ? ` (ID: ${latestGift.receiverNumericId})` : ''}
            </p>
          </div>
        </div>
      )}

      {/* Floating emoji bursts with sender avatar & User ID */}
      {reactions.map((rx) => {
        const initial = (rx.userName || 'G').trim().slice(0, 1).toUpperCase();
        return (
          <div
            key={rx.id}
            className="animate-float-up absolute bottom-24 flex items-center gap-1.5 select-none"
            style={
              {
                left: `${Math.min(Math.max(rx.offsetX, 8), 72)}%`,
                '--drift-x': `${rx.driftX}px`,
              } as React.CSSProperties
            }
          >
            <div className="flex items-center gap-1.5 rounded-full bg-[#070D1F]/80 border border-white/20 pl-1 pr-2 py-0.5 shadow-[0_8px_22px_rgba(0,0,0,0.45)] backdrop-blur-md">
              <div
                className="flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-full text-[10px] font-bold text-[#0D0A04]"
                style={{ backgroundColor: rx.avatarColor || '#F6D57A' }}
              >
                {rx.photoURL ? (
                  <img
                    src={rx.photoURL}
                    alt={rx.userName}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  initial
                )}
              </div>
              <div className="leading-none">
                <p className="text-[10px] font-bold text-white max-w-[74px] truncate">
                  {rx.userName}
                </p>
                {rx.numericId && (
                  <p className="font-mono text-[8px] text-sky-200/80">ID:{rx.numericId}</p>
                )}
              </div>
              <span className="text-2xl leading-none drop-shadow-md pl-0.5">{rx.emoji}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
