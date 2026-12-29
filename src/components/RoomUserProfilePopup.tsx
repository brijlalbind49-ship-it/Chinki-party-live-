import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Check,
  Copy,
  Crown,
  Gift,
  LogOut,
  Mic,
  Settings,
  Shield,
  Star,
  User as UserIcon,
  Users,
  X,
} from 'lucide-react';
import type { RoomUserProfileData, StageSeat, UserGender, UserProfile } from '../types';
import { computeUserLevel, formatRelativeTime, getInitials } from '../lib/constants';
import { copyTextReliable } from '../lib/shareUrl';
import { RoyalFramedAvatar, isRoyalRoleFrame } from './RoyalGoldFrame';
import { RoyalEntryTagBadge } from './RoyalEntryTagBadge';

export interface ProfilePopupTarget {
  userId: string;
  numericId?: string;
  userName: string;
  avatarColor?: string;
  photoURL?: string | null;
  frameId?: string | null;
  seat?: StageSeat | null;
}

interface RoomUserProfilePopupProps {
  target: ProfilePopupTarget | null;
  currentUser: UserProfile;
  roomHostId: string;
  roomAdminIds: string[];
  singingStarLevel: number;
  isCurrentUserHostOrAdmin: boolean;
  onClose: () => void;
  onLeaveSeat: () => void;
  onOpenGiftForUser: (userId: string) => void;
  onOpenManageSeat: (seat: StageSeat) => void;
  onEditMyProfile: () => void;
}

function GenderGlyph({ gender }: { gender?: UserGender | '' }) {
  if (gender === 'Male') {
    return (
      <span
        className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-sky-100 text-xs font-bold text-sky-600"
        title="Male"
        aria-label="Male"
      >
        ♂
      </span>
    );
  }
  if (gender === 'Female') {
    return (
      <span
        className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-pink-100 text-xs font-bold text-pink-600"
        title="Female"
        aria-label="Female"
      >
        ♀
      </span>
    );
  }
  if (gender === 'Other') {
    return (
      <span
        className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-purple-100 text-xs font-bold text-purple-600"
        title="Other"
        aria-label="Other"
      >
        ⚧
      </span>
    );
  }
  return null;
}

export function RoomUserProfilePopup({
  target,
  currentUser,
  roomHostId,
  roomAdminIds,
  singingStarLevel,
  isCurrentUserHostOrAdmin,
  onClose,
  onLeaveSeat,
  onOpenGiftForUser,
  onOpenManageSeat,
  onEditMyProfile,
}: RoomUserProfilePopupProps) {
  const [viewMode, setViewMode] = useState<'summary' | 'full'>('summary');
  const [giftHistoryTab, setGiftHistoryTab] = useState<'received' | 'sent'>('received');
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<RoomUserProfileData | null>(null);
  const [copiedId, setCopiedId] = useState(false);

  useEffect(() => {
    if (!target) {
      setData(null);
      setViewMode('summary');
      return;
    }
    setViewMode('summary');
    setGiftHistoryTab('received');
    setCopiedId(false);
    setLoading(true);

    let cancelled = false;
    fetch(`/api/users/${encodeURIComponent(target.userId)}/profile`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json: RoomUserProfileData | null) => {
        if (!cancelled && json && json.user) {
          setData(json);
        }
      })
      .catch(() => {
        // Fallback smoothly to live seat/user fields below
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [target?.userId]);

  if (!target) return null;

  const isSelf = target.userId === currentUser.id;
  const isTargetOwner = target.userId === roomHostId;
  const isTargetAdmin = !isTargetOwner && roomAdminIds.includes(target.userId);
  const targetSeat = target.seat ?? null;
  const canLeaveOwnSeat = isSelf && Boolean(targetSeat);
  const canManageSeat = isCurrentUserHostOrAdmin && Boolean(targetSeat) && !isTargetOwner;

  const displayName = data?.user.name || (isSelf ? currentUser.name : target.userName);
  const displayNumericId =
    data?.user.numericId || (isSelf ? currentUser.numericId : target.numericId || '');
  const displayPhoto =
    data?.user.photoURL || (isSelf ? currentUser.photoURL : target.photoURL) || null;
  const displayColor =
    data?.user.avatarColor || (isSelf ? currentUser.avatarColor : target.avatarColor || '#D4AF37');
  const displayGender = data?.user.gender || (isSelf ? currentUser.gender : '');
  const displayBirthday = data?.user.birthday || (isSelf ? currentUser.birthday : '');
  const displayBio =
    data?.user.bio || (isSelf ? currentUser.bio : 'Chinki Party Live member');
  const displayLevel =
    typeof data?.user.level === 'number'
      ? data.user.level
      : isSelf
      ? computeUserLevel(currentUser.xp).level
      : 0;
  const displaySvip =
    typeof data?.user.svipLevel === 'number'
      ? data.user.svipLevel
      : isSelf
      ? currentUser.svipLevel
      : 0;
  const displayFrameId =
    target.frameId ||
    targetSeat?.frameId ||
    (isSelf ? currentUser.equippedByCategory?.Frame : undefined);
  const displayEntryTagId =
    (isSelf ? currentUser.equippedByCategory?.['Entry Tag'] : undefined) ||
    (data as any)?.equippedByCategory?.['Entry Tag'] ||
    (data?.user as any)?.equippedByCategory?.['Entry Tag'];
  const followerCount = data?.followerCount ?? 0;
  const targetSingingStar = isTargetOwner
    ? singingStarLevel
    : Math.max(0, Math.min(100, Math.floor(displayLevel + (data?.totalGiftsReceived || 0) / 150)));
  const achievements = data?.achievements ?? [];
  const sentGifts = data?.sentGifts ?? [];
  const receivedGifts = data?.receivedGifts ?? [];
  const activeHistory = giftHistoryTab === 'received' ? receivedGifts : sentGifts;

  const handleCopyId = async () => {
    const idText = displayNumericId || target.userId;
    const ok = await copyTextReliable(idText);
    setCopiedId(ok);
    if (ok) setTimeout(() => setCopiedId(false), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${displayName} profile`}
        className="w-full max-w-md max-h-[86dvh] overflow-y-auto rounded-t-[28px] bg-white text-[#111827] shadow-[0_-14px_44px_rgba(0,0,0,0.55)] pb-[env(safe-area-inset-bottom)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar inside white bottom sheet */}
        <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-xs px-5 pt-2.5 pb-2 border-b border-[#F3F4F6]">
          <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-[#D1D5DB]" />
          <div className="flex items-center justify-between gap-2">
            {viewMode === 'full' ? (
              <button
                type="button"
                onClick={() => setViewMode('summary')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#374151] hover:text-[#111827] cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" /> Back
              </button>
            ) : (
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#9CA3AF]">
                {targetSeat
                  ? targetSeat.isHost
                    ? 'Room Host'
                    : `Mic Seat No.${targetSeat.index}`
                  : 'Member Profile'}
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close profile popup"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F3F4F6] text-[#4B5563] hover:bg-[#E5E7EB] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {viewMode === 'summary' ? (
          <div className="px-5 pt-5 pb-6 space-y-4">
            {/* Avatar + Name + Gender + ID + Followers */}
            <div className="flex flex-col items-center text-center space-y-2.5">
              <div className="relative">
                {isRoyalRoleFrame(displayFrameId) ? (
                  <RoyalFramedAvatar
                    frameId={displayFrameId}
                    photoURL={displayPhoto}
                    name={displayName}
                    avatarColor={displayColor}
                    className="h-36 w-36"
                    initialsClassName="text-xl"
                  />
                ) : (
                  <div className="h-24 w-24 rounded-full p-1 bg-gradient-to-tr from-[#B8860B] via-[#FCE39A] to-[#38BDF8] shadow-[0_8px_24px_rgba(15,23,42,0.18)]">
                    <div
                      className="flex h-full w-full items-center justify-center overflow-hidden rounded-full border-2 border-white font-display text-2xl font-bold text-[#0D0A04]"
                      style={{ backgroundColor: displayColor }}
                    >
                      {displayPhoto ? (
                        <img
                          src={displayPhoto}
                          alt={displayName}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        getInitials(displayName)
                      )}
                    </div>
                  </div>
                )}
                {(isTargetOwner || isTargetAdmin) && (
                  <span
                    className={`absolute -bottom-1 right-0 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white shadow-md ${
                      isTargetOwner ? 'bg-amber-400 text-[#111827]' : 'bg-sky-600 text-white'
                    }`}
                    title={isTargetOwner ? 'Room Owner' : 'Room Admin'}
                  >
                    {isTargetOwner ? (
                      <Crown className="h-3.5 w-3.5" />
                    ) : (
                      <Shield className="h-3.5 w-3.5" />
                    )}
                  </span>
                )}
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-center gap-1.5 flex-wrap">
                  <h2 className="font-display text-xl font-bold text-[#111827] leading-tight">
                    {displayName}
                  </h2>
                  <GenderGlyph gender={displayGender} />
                </div>

                {/* ID & Followers row */}
                <div className="flex items-center justify-center gap-3 text-xs text-[#6B7280] flex-wrap">
                  {displayNumericId && (
                    <button
                      type="button"
                      onClick={() => void handleCopyId()}
                      className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-[#374151] hover:text-[#111827] cursor-pointer"
                      title="Copy User ID"
                    >
                      <span>ID: {displayNumericId}</span>
                      {copiedId ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3 w-3 text-[#9CA3AF]" />
                      )}
                    </button>
                  )}
                  <span aria-hidden="true" className="text-[#D1D5DB]">·</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-[#374151] tabular-nums">
                    <Users className="h-3.5 w-3.5 text-[#6B7280]" />
                    {loading && !data ? '—' : followerCount} Followers
                  </span>
                </div>
              </div>
            </div>

            {/* Clean Badges Row */}
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {/* Level Badge */}
              <span className="inline-flex items-center gap-1 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] px-2.5 py-0.5 text-[11px] font-bold text-[#1D4ED8] tabular-nums">
                Lv.{displayLevel}
              </span>

              {/* Owner / Admin Badge */}
              {isTargetOwner && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] border border-[#FCD34D] px-2.5 py-0.5 text-[11px] font-bold text-[#92400E]">
                  <Crown className="h-3 w-3" /> Owner
                </span>
              )}
              {isTargetAdmin && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#E0F2FE] border border-[#7DD3FC] px-2.5 py-0.5 text-[11px] font-bold text-[#0369A1]">
                  <Shield className="h-3 w-3" /> Admin
                </span>
              )}

              {/* Royal 3D Entry Tag Badge */}
              {displayEntryTagId && (
                <RoyalEntryTagBadge tagId={displayEntryTagId} size="xs" />
              )}

              {/* Singing Star Badge */}
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FFFBEB] border border-[#FDE68A] px-2.5 py-0.5 text-[11px] font-bold text-[#B45309] tabular-nums">
                <Star className="h-3 w-3 fill-[#F59E0B] text-[#F59E0B]" /> Singing Star Lv.{targetSingingStar}
              </span>

              {/* VIP Badge */}
              {displaySvip > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#111827] px-2.5 py-0.5 text-[11px] font-bold text-[#FCE39A]">
                  <Crown className="h-3 w-3 text-[#F6D57A]" /> SVIP {displaySvip}
                </span>
              )}

              {/* Real Achievements */}
              {achievements
                .filter((badge) => !badge.startsWith('SVIP'))
                .map((badge) => (
                  <span
                    key={badge}
                    className="inline-flex items-center gap-1 rounded-full bg-[#F3F4F6] px-2.5 py-0.5 text-[11px] font-semibold text-[#374151]"
                  >
                    <Award className="h-3 w-3 text-[#D97706]" /> {badge}
                  </span>
                ))}
            </div>

            {/* Bio preview */}
            {displayBio && (
              <p className="text-center text-xs leading-relaxed text-[#6B7280] line-clamp-2 px-2">
                {displayBio}
              </p>
            )}

            {/* Two Primary Buttons: 1. Profile & 2. Leave the Seat */}
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setViewMode('full')}
                className="flex items-center justify-center gap-2 rounded-2xl bg-[#0F172A] py-3.5 text-sm font-bold text-white shadow-md hover:bg-[#1E293B] active:scale-[0.98] transition-all cursor-pointer"
              >
                <UserIcon className="h-4 w-4 text-[#FCE39A]" />
                Profile
              </button>

              <button
                type="button"
                disabled={!canLeaveOwnSeat}
                onClick={() => {
                  if (!canLeaveOwnSeat) return;
                  onLeaveSeat();
                  onClose();
                }}
                className={`flex items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-bold transition-all ${
                  canLeaveOwnSeat
                    ? 'bg-[#FEE2E2] text-[#B91C1C] hover:bg-[#FECACA] active:scale-[0.98] cursor-pointer'
                    : 'bg-[#F3F4F6] text-[#9CA3AF] cursor-not-allowed'
                }`}
              >
                <LogOut className="h-4 w-4" />
                Leave the Seat
              </button>
            </div>

            {!canLeaveOwnSeat && targetSeat && !isSelf && (
              <p className="text-center text-[11px] text-[#9CA3AF]">
                Only the user seated here can leave their own seat.
              </p>
            )}

            {/* Subtle secondary actions (Send Gift / Host & Admin Seat Management) */}
            {(!isSelf || canManageSeat) && (
              <div className="flex items-center justify-center gap-4 pt-2 border-t border-[#F3F4F6]">
                {!isSelf && (
                  <button
                    type="button"
                    onClick={() => {
                      onOpenGiftForUser(target.userId);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B45309] hover:text-[#92400E] cursor-pointer"
                  >
                    <Gift className="h-4 w-4" /> Send Gift
                  </button>
                )}
                {canManageSeat && targetSeat && (
                  <button
                    type="button"
                    onClick={() => {
                      onOpenManageSeat(targetSeat);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer"
                  >
                    <Settings className="h-4 w-4" /> Manage Seat
                  </button>
                )}
              </div>
            )}
          </div>
        ) : (
          /* FULL PROFILE VIEW inside the White Bottom Sheet */
          <div className="px-5 pt-4 pb-6 space-y-4">
            <div className="flex items-center gap-3.5">
              {isRoyalRoleFrame(displayFrameId) ? (
                <RoyalFramedAvatar
                  frameId={displayFrameId}
                  photoURL={displayPhoto}
                  name={displayName}
                  avatarColor={displayColor}
                  className="h-24 w-24 shrink-0"
                  initialsClassName="text-sm"
                />
              ) : (
                <div className="h-16 w-16 shrink-0 rounded-full p-0.5 bg-gradient-to-tr from-[#B8860B] via-[#FCE39A] to-[#38BDF8]">
                  <div
                    className="flex h-full w-full items-center justify-center overflow-hidden rounded-full border-2 border-white font-display text-lg font-bold text-[#0D0A04]"
                    style={{ backgroundColor: displayColor }}
                  >
                    {displayPhoto ? (
                      <img
                        src={displayPhoto}
                        alt={displayName}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      getInitials(displayName)
                    )}
                  </div>
                </div>
              )}
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <h2 className="font-display text-lg font-bold text-[#111827] truncate">
                    {displayName}
                  </h2>
                  <GenderGlyph gender={displayGender} />
                </div>
                {displayNumericId && (
                  <button
                    type="button"
                    onClick={() => void handleCopyId()}
                    className="inline-flex items-center gap-1 font-mono text-[11px] text-[#4B5563] hover:text-[#111827] cursor-pointer"
                  >
                    <span className="truncate">ID: {displayNumericId}</span>
                    {copiedId ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                    ) : (
                      <Copy className="h-3 w-3 text-[#9CA3AF] shrink-0" />
                    )}
                  </button>
                )}
                {displayBirthday && (
                  <p className="text-[11px] text-[#6B7280]">Birthday: {displayBirthday}</p>
                )}
              </div>
            </div>

            {displayBio && (
              <p className="rounded-2xl bg-[#F9FAFB] px-3.5 py-2.5 text-xs leading-relaxed text-[#374151]">
                {displayBio}
              </p>
            )}

            {/* Real Stats Row */}
            <div className="grid grid-cols-4 gap-2 rounded-2xl bg-[#F9FAFB] p-3 text-center">
              <div>
                <p className="text-sm font-bold text-[#111827] tabular-nums">Lv.{displayLevel}</p>
                <p className="text-[10px] text-[#6B7280]">Level</p>
              </div>
              <div>
                <p className="text-sm font-bold text-[#111827] tabular-nums">{followerCount}</p>
                <p className="text-[10px] text-[#6B7280]">Followers</p>
              </div>
              <div>
                <p className="text-sm font-bold text-[#B45309] tabular-nums">
                  {data?.totalGiftsReceived ?? 0}
                </p>
                <p className="text-[10px] text-[#6B7280]">Received</p>
              </div>
              <div>
                <p className="text-sm font-bold text-[#2563EB] tabular-nums">
                  {data?.totalGiftsSent ?? 0}
                </p>
                <p className="text-[10px] text-[#6B7280]">Sent</p>
              </div>
            </div>

            {/* Real Gift History Tabs */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#6B7280]">
                  Gift History
                </h3>
                <div className="flex items-center gap-3 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setGiftHistoryTab('received')}
                    className={`pb-0.5 cursor-pointer ${
                      giftHistoryTab === 'received'
                        ? 'text-[#111827] border-b-2 border-[#0F172A]'
                        : 'text-[#9CA3AF]'
                    }`}
                  >
                    Received ({receivedGifts.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setGiftHistoryTab('sent')}
                    className={`pb-0.5 cursor-pointer ${
                      giftHistoryTab === 'sent'
                        ? 'text-[#111827] border-b-2 border-[#0F172A]'
                        : 'text-[#9CA3AF]'
                    }`}
                  >
                    Sent ({sentGifts.length})
                  </button>
                </div>
              </div>

              {loading && !data ? (
                <p className="py-6 text-center text-xs text-[#9CA3AF]">Loading profile...</p>
              ) : activeHistory.length === 0 ? (
                <p className="rounded-2xl bg-[#F9FAFB] py-6 text-center text-xs text-[#9CA3AF]">
                  No {giftHistoryTab} gifts yet.
                </p>
              ) : (
                <div className="max-h-48 overflow-y-auto divide-y divide-[#F3F4F6] rounded-2xl border border-[#F3F4F6]">
                  {activeHistory.map((tx) => (
                    <div
                      key={tx.id}
                      className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-[#111827] truncate">
                          {tx.giftName} ×{tx.quantity || 1}
                        </p>
                        <p className="text-[10px] text-[#6B7280] truncate">
                          {giftHistoryTab === 'received'
                            ? `From ${tx.senderName}`
                            : `To ${tx.receiverName}`}{' '}
                          · {formatRelativeTime(tx.timestamp)}
                        </p>
                      </div>
                      <span className="shrink-0 font-mono text-[11px] font-bold text-[#B45309] tabular-nums">
                        {tx.cost} Coins
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Footer actions inside Full Profile */}
            <div className="flex gap-2.5 pt-1">
              {isSelf ? (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onEditMyProfile();
                  }}
                  className="flex-1 rounded-2xl bg-[#0F172A] py-3 text-sm font-bold text-white hover:bg-[#1E293B] cursor-pointer"
                >
                  Edit My Profile
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onOpenGiftForUser(target.userId);
                    onClose();
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#0F172A] py-3 text-sm font-bold text-white hover:bg-[#1E293B] cursor-pointer"
                >
                  <Gift className="h-4 w-4 text-[#FCE39A]" /> Send Gift
                </button>
              )}
              {canLeaveOwnSeat && (
                <button
                  type="button"
                  onClick={() => {
                    onLeaveSeat();
                    onClose();
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[#FEE2E2] px-4 py-3 text-sm font-bold text-[#B91C1C] hover:bg-[#FECACA] cursor-pointer"
                >
                  <Mic className="h-4 w-4" /> Leave Seat
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
