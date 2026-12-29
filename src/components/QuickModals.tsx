import { useState } from 'react';
import {
  AlertTriangle,
  Cake,
  Car,
  Crown,
  Diamond,
  Flag,
  Flame,
  Gift,
  Heart,
  Music,
  PartyPopper,
  Rocket,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import type { GiftCategory, LuckyGiftItem, PartyRoomSummary, UserProfile } from '../types';
import { GIFT_CATALOG, GIFT_CATEGORIES, LUCKY_BACKUP_TIERS, getInitials } from '../lib/constants';
import {
  buildProfileInviteUrl,
  buildWhatsAppProfileInviteText,
} from '../lib/shareUrl';
import { WhatsAppInvitePanel } from './WhatsAppInvitePanel';

export type QuickModalKind = 'friends' | 'gifts' | 'follow' | 'report' | null;

interface QuickModalsProps {
  kind: QuickModalKind;
  rooms: PartyRoomSummary[];
  luckyGifts: LuckyGiftItem[];
  user: UserProfile;
  onClose: () => void;
  onJoinRoom: (roomId: string) => void;
  onToggleFollow: (roomId: string) => Promise<void>;
  onSendGiftToRoom: (
    roomId: string,
    giftId: string,
    recipientId: string | undefined,
    recipientName: string
  ) => boolean;
  onSubmitReport: (input: {
    targetType: 'room' | 'user' | 'bug';
    targetName: string;
    reason: string;
  }) => Promise<boolean>;
}

function GiftIcon({ icon, color }: { icon: string; color: string }) {
  const style = { color };
  switch (icon) {
    case 'cake':
      return <Cake className="h-5 w-5" style={style} />;
    case 'flame':
      return <Flame className="h-5 w-5" style={style} />;
    case 'music':
      return <Music className="h-5 w-5" style={style} />;
    case 'crown':
      return <Crown className="h-5 w-5" style={style} />;
    case 'confetti':
      return <PartyPopper className="h-5 w-5" style={style} />;
    case 'car':
      return <Car className="h-5 w-5" style={style} />;
    case 'heart':
      return <Heart className="h-5 w-5" style={style} />;
    case 'diamond':
      return <Diamond className="h-5 w-5" style={style} />;
    case 'rocket':
      return <Rocket className="h-5 w-5" style={style} />;
    default:
      return <Sparkles className="h-5 w-5" style={style} />;
  }
}

export function QuickModals({
  kind,
  rooms,
  luckyGifts,
  user,
  onClose,
  onJoinRoom,
  onToggleFollow,
  onSendGiftToRoom,
  onSubmitReport,
}: QuickModalsProps) {
  const [selectedRoomId, setSelectedRoomId] = useState<string>('');
  const [giftCategory, setGiftCategory] = useState<GiftCategory>('Hot');
  const [giftFeedback, setGiftFeedback] = useState<string | null>(null);
  const [pendingLuckyGift, setPendingLuckyGift] = useState<LuckyGiftItem | null>(null);
  const [reportType, setReportType] = useState<'room' | 'user' | 'bug'>('room');
  const [reportTarget, setReportTarget] = useState('');
  const [reportReason, setReportReason] = useState('');
  const [reportSent, setReportSent] = useState(false);

  if (!kind) return null;

  const targetRoom = rooms.find((r) => r.id === selectedRoomId) ?? rooms[0] ?? null;
  const isLuckyCategory = giftCategory === 'Lucky';
  const filteredNormalGifts = isLuckyCategory
    ? []
    : GIFT_CATALOG.filter((g) => g.category === giftCategory);

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (reportReason.trim().length < 4) return;
    const ok = await onSubmitReport({
      targetType: reportType,
      targetName: reportTarget.trim() || 'General',
      reason: reportReason.trim(),
    });
    if (ok) {
      setReportSent(true);
      setReportTarget('');
      setReportReason('');
      setTimeout(() => {
        setReportSent(false);
        onClose();
      }, 1400);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md rounded-3xl gold-card-glow p-5 sm:p-6 space-y-4 max-h-[86vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-[#D4AF37]/20 pb-3">
          <div className="flex items-center gap-2">
            {kind === 'friends' && <Users className="h-5 w-5 text-[#F6D57A]" />}
            {kind === 'gifts' && <Gift className="h-5 w-5 text-[#F6D57A]" />}
            {kind === 'follow' && <Heart className="h-5 w-5 text-[#F6D57A]" />}
            {kind === 'report' && <Flag className="h-5 w-5 text-[#F6D57A]" />}
            <h2 className="font-display text-lg font-bold gold-text">
              {kind === 'friends' && 'Friends & Active Hosts'}
              {kind === 'gifts' && 'Send a Virtual Gift'}
              {kind === 'follow' && 'Follow Live Hosts'}
              {kind === 'report' && 'Report an Issue'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#B8AD92] hover:text-[#F6D57A] cursor-pointer"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {kind === 'friends' && (
          <div className="space-y-3">
            <WhatsAppInvitePanel
              compact
              title="Invite WhatsApp Users"
              subtitle="Bring friends from WhatsApp directly into your party"
              inviteUrl={buildProfileInviteUrl(user.id, user.numericId)}
              whatsappMessage={buildWhatsAppProfileInviteText(
                user.name,
                user.numericId,
                buildProfileInviteUrl(user.id, user.numericId)
              )}
              shareTitle="Chinki Party Live"
            />
            {rooms.length === 0 ? (
              <div className="py-4 text-center">
                <p className="text-sm text-[#B8AD92]">
                  No real hosts are online right now. Share your WhatsApp link above!
                </p>
              </div>
            ) : (
              rooms.map((room) => (
                <div
                  key={room.id}
                  className="flex items-center gap-3 rounded-xl border border-[#D4AF37]/20 bg-[#0C0A08]/85 p-3"
                >
                  <div
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-display text-xs font-bold text-[#0D0A04]"
                    style={{ backgroundColor: room.hostColor }}
                  >
                    {getInitials(room.hostName)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[#FAF5E8] truncate">{room.hostName}</p>
                    <p className="font-mono text-[10px] text-[#F6D57A]">ID: {room.hostNumericId}</p>
                    <p className="text-xs text-[#B8AD92] truncate">{room.title}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onJoinRoom(room.id);
                    }}
                    className="gold-btn rounded-lg px-3.5 py-1.5 text-xs font-bold shrink-0 cursor-pointer"
                  >
                    Join
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        {kind === 'follow' && (
          <div className="space-y-3">
            {rooms.length === 0 ? (
              <p className="py-6 text-center text-sm text-[#B8AD92]">
                Real room hosts will appear here once someone starts a live party.
              </p>
            ) : (
              rooms.map((room) => {
                const isFollowing = user.following.includes(room.id);
                return (
                  <div
                    key={room.id}
                    className="flex items-center gap-3 rounded-xl border border-[#D4AF37]/20 bg-[#0C0A08]/85 p-3"
                  >
                    <div
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-display text-xs font-bold text-[#0D0A04]"
                      style={{ backgroundColor: room.hostColor }}
                    >
                      {getInitials(room.hostName)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-[#FAF5E8] truncate">{room.hostName}</p>
                      <p className="font-mono text-[10px] text-[#F6D57A]">ID: {room.hostNumericId}</p>
                      <p className="font-mono text-xs text-[#B8AD92] tabular-nums">
                        {room.followersCount} follower{room.followersCount === 1 ? '' : 's'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void onToggleFollow(room.id)}
                      className={`rounded-lg px-3.5 py-1.5 text-xs font-bold shrink-0 cursor-pointer transition-colors ${
                        isFollowing
                          ? 'border border-[#D4AF37]/50 text-[#F6D57A] bg-[#D4AF37]/12'
                          : 'gold-btn'
                      }`}
                    >
                      {isFollowing ? 'Following' : 'Follow'}
                    </button>
                  </div>
                );
              })
            )}
          </div>
        )}

        {kind === 'gifts' && (
          <div className="space-y-3.5">
            <div className="flex items-center justify-between text-xs border-b border-[#D4AF37]/20 pb-2.5">
              <span className="text-[#B8AD92]">Wallet Balance</span>
              <span className="font-mono text-xs sm:text-sm font-semibold text-[#F6D57A] tabular-nums">
                {user.coins} Coins · {user.beans} Beans
              </span>
            </div>

            {!targetRoom ? (
              <div className="py-5 text-center">
                <p className="text-sm text-[#B8AD92]">
                  Join an active live room from Home to send gifts to a host.
                </p>
              </div>
            ) : (
              <>
                <label className="block space-y-1.5">
                  <span className="text-xs text-[#B8AD92]">Choose Live Room Host</span>
                  <select
                    value={targetRoom.id}
                    onChange={(e) => setSelectedRoomId(e.target.value)}
                    className="w-full rounded-xl border border-[#D4AF37]/30 bg-[#0C0A08] px-3 py-2 text-sm text-[#FAF5E8] focus:border-[#F6D57A] focus:outline-none"
                  >
                    {rooms.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.hostName} (ID {r.hostNumericId}) — {r.title}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {GIFT_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setGiftCategory(cat)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                        giftCategory === cat
                          ? cat === 'Lucky'
                            ? 'bg-[#FACC15] text-[#0D0A04] font-bold shadow-[0_0_12px_rgba(250,204,21,0.45)]'
                            : 'gold-btn'
                          : 'border border-[#D4AF37]/25 bg-[#0C0A08] text-[#B8AD92]'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                {isLuckyCategory && (
                  <div className="rounded-xl border border-amber-400/40 bg-[#1B1304]/90 p-2.5 text-[10px] leading-snug text-amber-100 space-y-1">
                    <p className="font-bold text-[#FACC15] flex items-center gap-1">
                      <AlertTriangle className="h-3 w-3 shrink-0" />
                      Lucky Backup Rules (No 70% Fixed Return)
                    </p>
                    <p className="text-amber-100/85">
                      Outcomes vary randomly (0% to 250%) with no guaranteed return — up to 100% coin loss possible (35% chance of 0% return). Only actual round rewards go to your wallet.
                    </p>
                  </div>
                )}

                {giftFeedback && <p className="text-xs text-[#F6D57A]">{giftFeedback}</p>}

                {pendingLuckyGift && isLuckyCategory && (
                  <div className="rounded-2xl border border-[#FACC15]/60 bg-[#0A1328] p-3 space-y-2.5 text-xs">
                    <p className="font-bold text-[#FACC15]">
                      Confirm Lucky Gift: {pendingLuckyGift.name} ({pendingLuckyGift.coinPrice} Coins)
                    </p>
                    <p className="text-[11px] text-rose-200 leading-snug">
                      Potential Loss: Up to {pendingLuckyGift.coinPrice} Coins (100% loss if round rolls 0%). No 70% return guarantee. Fair server RNG (0000–9999).
                    </p>
                    <div className="grid grid-cols-3 gap-1 text-[9px] text-center">
                      {LUCKY_BACKUP_TIERS.map((t) => (
                        <div key={t.id} className="rounded-lg bg-white/5 px-1.5 py-1">
                          <span className="font-bold text-[#FACC15]">{t.backupPercent}%</span>{' '}
                          <span className="text-sky-200/75">({t.chancePercent}%)</span>
                        </div>
                      ))}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setPendingLuckyGift(null)}
                        className="rounded-xl border border-white/20 py-2 text-xs font-semibold text-sky-100 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const g = pendingLuckyGift;
                          setPendingLuckyGift(null);
                          const ok = onSendGiftToRoom(
                            targetRoom.id,
                            g.id,
                            targetRoom.hostId,
                            targetRoom.hostName
                          );
                          if (ok) {
                            setGiftFeedback(
                              `Sent Lucky Gift ${g.name} to ${targetRoom.hostName} (ID ${targetRoom.hostNumericId}). Check room/profile for exact round result.`
                            );
                          } else {
                            setGiftFeedback('Not enough coins in wallet. Recharge coins first.');
                          }
                        }}
                        className="gold-btn rounded-xl py-2 text-xs font-bold cursor-pointer"
                      >
                        Accept Risk &amp; Send
                      </button>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  {isLuckyCategory
                    ? luckyGifts.map((gift) => (
                        <button
                          key={gift.id}
                          type="button"
                          onClick={() => {
                            if (user.coins < gift.coinPrice) {
                              setGiftFeedback('Not enough coins in wallet. Recharge coins first.');
                              return;
                            }
                            setGiftFeedback(null);
                            setPendingLuckyGift(gift);
                          }}
                          className="flex flex-col items-center gap-2 rounded-xl border border-[#FACC15]/45 bg-[#0C0A08]/90 p-3.5 hover:border-[#FACC15] transition-colors cursor-pointer"
                        >
                          <div className="h-12 w-12 overflow-hidden rounded-xl border border-[#FACC15]/35 bg-[#060C1D]">
                            <img
                              src={gift.image}
                              alt={gift.name}
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover"
                            />
                          </div>
                          <span className="text-xs font-semibold text-[#FAF5E8] text-center">
                            {gift.name}
                          </span>
                          <span className="font-mono text-[11px] text-[#FACC15] tabular-nums">
                            {gift.coinPrice} coins
                          </span>
                        </button>
                      ))
                    : filteredNormalGifts.map((gift) => (
                        <button
                          key={gift.id}
                          type="button"
                          onClick={() => {
                            const ok = onSendGiftToRoom(
                              targetRoom.id,
                              gift.id,
                              targetRoom.hostId,
                              targetRoom.hostName
                            );
                            if (ok) {
                              setGiftFeedback(`Sent ${gift.name} to ${targetRoom.hostName}.`);
                            } else {
                              setGiftFeedback('Not enough coins in wallet. Recharge coins first.');
                            }
                          }}
                          className="flex flex-col items-center gap-2 rounded-xl border border-[#D4AF37]/25 bg-[#0C0A08]/90 p-3.5 hover:border-[#F6D57A]/70 transition-colors cursor-pointer"
                        >
                          <GiftIcon icon={gift.icon} color={gift.accent} />
                          <span className="text-xs font-semibold text-[#FAF5E8] text-center">
                            {gift.name}
                          </span>
                          <span className="font-mono text-[11px] text-[#F6D57A] tabular-nums">
                            {gift.cost === 0 ? 'Bag' : `${gift.cost} coins`}
                          </span>
                        </button>
                      ))}
                </div>
              </>
            )}
          </div>
        )}

        {kind === 'report' && (
          <form onSubmit={handleReportSubmit} className="space-y-4">
            <label className="block space-y-1.5">
              <span className="text-xs text-[#B8AD92]">Report Type</span>
              <select
                value={reportType}
                onChange={(e) => setReportType(e.target.value as 'room' | 'user' | 'bug')}
                className="w-full rounded-xl border border-[#D4AF37]/30 bg-[#0C0A08] px-3 py-2 text-sm text-[#FAF5E8] focus:border-[#F6D57A] focus:outline-none"
              >
                <option value="room">Live Room</option>
                <option value="user">User Behaviour</option>
                <option value="bug">App Issue</option>
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs text-[#B8AD92]">Room or User Name (Optional)</span>
              <input
                type="text"
                maxLength={60}
                value={reportTarget}
                onChange={(e) => setReportTarget(e.target.value)}
                placeholder="Enter name or ID"
                className="w-full rounded-xl border border-[#D4AF37]/30 bg-[#0C0A08] px-3 py-2 text-sm text-[#FAF5E8] focus:border-[#F6D57A] focus:outline-none"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs text-[#B8AD92]">Reason</span>
              <textarea
                rows={3}
                required
                minLength={4}
                maxLength={280}
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                placeholder="Tell us what happened..."
                className="w-full rounded-xl border border-[#D4AF37]/30 bg-[#0C0A08] px-3 py-2 text-sm text-[#FAF5E8] focus:border-[#F6D57A] focus:outline-none resize-none"
              />
            </label>

            {reportSent && (
              <p className="text-xs text-emerald-400">Report submitted and logged for review.</p>
            )}

            <button
              type="submit"
              className="gold-btn w-full rounded-xl py-2.5 text-sm font-bold cursor-pointer"
            >
              Submit Report
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
