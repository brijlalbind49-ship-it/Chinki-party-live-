import React, { useEffect, useState } from 'react';
import { DailyLoginRewardItem, UserDailyLoginStatus } from '../types';
import { Award, Check, Clock, Gift, Lock, Sparkles, X, Zap } from 'lucide-react';

interface DailyLoginModalProps {
  userId: string;
  isOpen: boolean;
  onClose: () => void;
  onClaimSuccess: (wallet: { coins: number; beans: number; gems: number }) => void;
  showToast: (msg: string) => void;
}

const DEFAULT_REWARDS: DailyLoginRewardItem[] = [
  { day: 1, title: 'Day 1', coins: 100, rewardsText: ['100 Coins', 'Frame Entry'], itemIds: ['frame-welcome'], badge: 'Day 1' },
  { day: 2, title: 'Day 2', coins: 200, rewardsText: ['200 Coins', 'Special Frame'], itemIds: ['frame-blue-aurora'], badge: 'Day 2' },
  { day: 3, title: 'Day 3', coins: 400, rewardsText: ['400 Coins', 'Premium Frame'], itemIds: ['frame-royal-gold'], badge: 'Day 3' },
  { day: 4, title: 'Day 4', coins: 600, rewardsText: ['600 Coins', 'VIP 1 Pass'], itemIds: ['frame-welcome', 'car-vip-entry'], vipLevel: 1, badge: 'Day 4 · VIP 1' },
  { day: 5, title: 'Day 5', coins: 800, rewardsText: ['800 Coins', 'VIP 2 Pass', 'Car Entry'], itemIds: ['frame-dragon', 'entry-lion'], vipLevel: 2, badge: 'Day 5 · VIP 2' },
  { day: 6, title: 'Day 6', coins: 1000, rewardsText: ['1,000 Coins', 'SVIP Pass'], itemIds: [], svipLevel: 1, badge: 'Day 6 · SVIP' },
  { day: 7, title: 'Day 7', coins: 1200, rewardsText: ['1,200 Coins', 'SVIP 2 Pass', 'Lion Entry', 'Special Frame'], itemIds: ['entry-lion', 'frame-royal-gold'], svipLevel: 2, badge: 'Day 7 · GRAND' },
];

const DAY_STYLES: Record<number, {
  color: string;
  badgeBg: string;
  gradient: string;
  glow: string;
  iconBg: string;
  iconColor: string;
}> = {
  1: {
    color: '#10B981',
    badgeBg: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    gradient: 'from-emerald-950/70 via-purple-950/80 to-purple-950/90',
    glow: 'rgba(16, 185, 129, 0.4)',
    iconBg: 'bg-gradient-to-br from-emerald-400 to-teal-600',
    iconColor: 'text-white',
  },
  2: {
    color: '#06B6D4',
    badgeBg: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
    gradient: 'from-cyan-950/70 via-purple-950/80 to-purple-950/90',
    glow: 'rgba(6, 182, 212, 0.4)',
    iconBg: 'bg-gradient-to-br from-cyan-400 to-blue-600',
    iconColor: 'text-white',
  },
  3: {
    color: '#A855F7',
    badgeBg: 'bg-purple-500/20 text-purple-300 border-purple-500/40',
    gradient: 'from-purple-900/70 via-purple-950/80 to-purple-950/90',
    glow: 'rgba(168, 85, 247, 0.4)',
    iconBg: 'bg-gradient-to-br from-purple-500 to-indigo-700',
    iconColor: 'text-white',
  },
  4: {
    color: '#F59E0B',
    badgeBg: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    gradient: 'from-amber-950/70 via-purple-950/80 to-purple-950/90',
    glow: 'rgba(245, 158, 11, 0.4)',
    iconBg: 'bg-gradient-to-br from-amber-400 to-orange-600',
    iconColor: 'text-slate-950',
  },
  5: {
    color: '#EF4444',
    badgeBg: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
    gradient: 'from-rose-950/70 via-purple-950/80 to-purple-950/90',
    glow: 'rgba(239, 68, 68, 0.4)',
    iconBg: 'bg-gradient-to-br from-rose-500 to-red-700',
    iconColor: 'text-white',
  },
  6: {
    color: '#EC4899',
    badgeBg: 'bg-pink-500/20 text-pink-300 border-pink-500/40',
    gradient: 'from-pink-950/70 via-purple-950/80 to-purple-950/90',
    glow: 'rgba(236, 72, 153, 0.4)',
    iconBg: 'bg-gradient-to-br from-pink-500 to-purple-700',
    iconColor: 'text-white',
  },
  7: {
    color: '#F6D57A',
    badgeBg: 'bg-yellow-400 text-slate-950 font-extrabold border-yellow-300',
    gradient: 'from-amber-900/90 via-[#2A1640] to-purple-950',
    glow: 'rgba(246, 213, 122, 0.7)',
    iconBg: 'bg-gradient-to-br from-[#F6D57A] via-yellow-300 to-amber-500',
    iconColor: 'text-slate-950',
  },
};

export const DailyLoginModal: React.FC<DailyLoginModalProps> = ({
  userId,
  isOpen,
  onClose,
  onClaimSuccess,
  showToast,
}) => {
  const [rewards, setRewards] = useState<DailyLoginRewardItem[]>(DEFAULT_REWARDS);
  const [status, setStatus] = useState<UserDailyLoginStatus | null>(null);
  const [canClaimToday, setCanClaimToday] = useState(false);
  const [loading, setLoading] = useState(true);
  const [claiming, setClaiming] = useState(false);

  const fetchDailyLoginData = async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/daily-login/${encodeURIComponent(userId)}`);
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.rewards)) setRewards(data.rewards);
      if (data.status) setStatus(data.status);
      if (typeof data.canClaimToday === 'boolean') setCanClaimToday(data.canClaimToday);
    } catch {
      // fallback
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && userId) {
      fetchDailyLoginData();
    }
  }, [isOpen, userId]);

  if (!isOpen) return null;

  const claimedDays = status?.claimedDays ?? [];
  const nextClaimDay = claimedDays.length + 1 > 7 ? 7 : claimedDays.length + 1;
  const progressPercent = Math.min(100, Math.round((claimedDays.length / 7) * 100));

  const handleClaim = async () => {
    if (!canClaimToday || claiming) return;
    try {
      setClaiming(true);
      const res = await fetch('/api/daily-login/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to claim daily reward.');
      }
      if (data.status) setStatus(data.status);
      setCanClaimToday(false);
      if (data.wallet) {
        onClaimSuccess(data.wallet);
      }
      showToast(`Successfully claimed Day ${data.claimedDay} reward! +${data.reward.coins} Coins added.`);
    } catch (err: any) {
      showToast(err.message || 'Error claiming reward');
    } finally {
      setClaiming(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-2xl bg-gradient-to-b from-[#1E0B36] via-[#120822] to-[#0A0414] border border-[#F6D57A]/50 rounded-3xl shadow-[0_0_50px_rgba(246,213,122,0.35)] p-5 sm:p-7 text-white relative my-auto">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2.5 rounded-full bg-purple-900/60 hover:bg-purple-800 text-purple-200 transition-colors shadow-sm cursor-pointer z-20"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header Header */}
        <div className="text-center mb-6 relative">
          <div className="absolute -top-10 left-1/2 -translate-x-1/2 w-36 h-36 bg-amber-500/20 rounded-full blur-3xl pointer-events-none" />
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F6D57A]/15 border border-[#F6D57A]/40 text-[#F6D57A] text-xs font-bold mb-2 shadow-sm">
            <Sparkles className="w-3.5 h-3.5" />
            7-Day VIP Login Bonus
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-white via-[#FDE047] to-[#F6D57A]">
            Daily Sign-In Rewards
          </h2>
          <p className="text-xs sm:text-sm text-purple-200/90 mt-1">
            Sign in every day to claim exclusive coins, frames, car entries, and VIP passes!
          </p>

          {/* Progress Bar */}
          <div className="mt-4 max-w-md mx-auto bg-purple-950/80 p-3 rounded-2xl border border-purple-500/40">
            <div className="flex justify-between items-center text-xs font-semibold mb-1.5">
              <span className="text-purple-200">7-Day Progress</span>
              <span className="text-[#F6D57A]">{claimedDays.length} / 7 Days Claimed ({progressPercent}%)</span>
            </div>
            <div className="w-full h-3 rounded-full bg-purple-900/90 overflow-hidden p-0.5 border border-purple-500/30">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-500 via-yellow-400 to-[#F6D57A] transition-all duration-500 shadow-[0_0_12px_rgba(246,213,122,0.8)]"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        </div>

        {/* 7 Reward Cards Grid */}
        {loading ? (
          <div className="py-16 text-center text-purple-300 text-sm animate-pulse">
            Loading daily login rewards...
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
            {rewards.map((rew) => {
              const isClaimed = claimedDays.includes(rew.day);
              const isCurrent = !isClaimed && rew.day === nextClaimDay;
              const isLocked = !isClaimed && rew.day > nextClaimDay;
              const style = DAY_STYLES[rew.day] || DAY_STYLES[1];

              return (
                <div
                  key={rew.day}
                  style={{
                    borderColor: isCurrent ? '#F6D57A' : isClaimed ? '#10B981' : undefined,
                    boxShadow: isCurrent ? `0 0 25px ${style.glow}` : undefined,
                  }}
                  className={`relative rounded-2xl p-3.5 flex flex-col items-center justify-between text-center transition-all bg-gradient-to-b ${
                    isClaimed
                      ? 'from-emerald-950/40 to-purple-950/80 border border-emerald-500/60 shadow-[0_0_15px_rgba(16,185,129,0.25)]'
                      : isCurrent
                      ? `${style.gradient} border-2 border-[#F6D57A] transform scale-105 z-10`
                      : 'from-purple-950/60 to-[#0F061C]/90 border border-purple-800/50 opacity-75'
                  }`}
                >
                  {/* Badge */}
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full mb-1.5 ${
                    isClaimed
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      : isCurrent
                      ? 'bg-gradient-to-r from-[#F6D57A] to-amber-400 text-slate-950 font-extrabold shadow-sm animate-pulse'
                      : style.badgeBg
                  }`}>
                    {isClaimed ? 'Claimed' : `Day ${rew.day}`}
                  </span>

                  {/* Icon / Image */}
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center my-1 ${
                    isClaimed
                      ? 'bg-emerald-500/25 text-emerald-400 border border-emerald-500/40'
                      : isCurrent
                      ? `${style.iconBg} ${style.iconColor} shadow-lg ring-2 ring-[#F6D57A]/50`
                      : 'bg-purple-900/50 text-purple-400'
                  }`}>
                    {isClaimed ? (
                      <Check className="w-6 h-6 stroke-[3]" />
                    ) : isLocked ? (
                      <Lock className="w-5 h-5 text-purple-400/70" />
                    ) : (
                      <Gift className="w-6 h-6" />
                    )}
                  </div>

                  {/* Reward Details */}
                  <div className="space-y-0.5 my-1 w-full">
                    <p className="text-xs font-bold text-[#F6D57A]">
                      +{rew.coins} Coins
                    </p>
                    <div className="text-[10px] text-purple-100/90 font-medium line-clamp-2 min-h-[28px] flex items-center justify-center">
                      {rew.rewardsText.slice(1).join(' + ') || 'Bonus Reward'}
                    </div>
                  </div>

                  {/* Status Overlay / Indicator */}
                  {isClaimed && (
                    <div className="mt-1 text-[10px] text-emerald-400 font-bold flex items-center gap-1">
                      <Check className="w-3 h-3" /> Collected
                    </div>
                  )}
                  {isCurrent && (
                    <div className="mt-1 text-[10px] text-[#FDE047] font-extrabold animate-bounce tracking-wide">
                      Ready Today!
                    </div>
                  )}
                  {isLocked && (
                    <div className="mt-1 text-[10px] text-purple-400/70 font-medium">
                      Locked
                    </div>
                  )}
                </div>
              );
            })}

            {/* Cycle Reset Card info */}
            <div className="rounded-2xl p-3.5 bg-gradient-to-b from-purple-950/40 to-[#0A0414] border border-purple-800/40 flex flex-col items-center justify-center text-center opacity-70">
              <Sparkles className="w-6 h-6 text-[#F6D57A] mb-1 animate-spin" />
              <p className="text-xs font-bold text-purple-200">New Cycle</p>
              <p className="text-[10px] text-purple-300 mt-0.5">Resets automatically after Day 7 for endless rewards</p>
            </div>
          </div>
        )}

        {/* Claim / Sign In Button */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-purple-900/60">
          <div className="text-xs text-purple-300 text-center sm:text-left">
            {canClaimToday ? (
              <span className="text-emerald-400 font-bold flex items-center gap-1">
                <Zap className="w-4 h-4 text-[#F6D57A]" /> Day {nextClaimDay} reward is ready to sign in!
              </span>
            ) : (
              <span className="text-purple-300 flex items-center gap-1">
                <Clock className="w-4 h-4" /> Next daily reward unlocks tomorrow.
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={handleClaim}
            disabled={!canClaimToday || claiming}
            className={`w-full sm:w-auto px-8 py-3 rounded-2xl font-extrabold text-sm shadow-[0_0_25px_rgba(246,213,122,0.5)] transition-all flex items-center justify-center gap-2 cursor-pointer ${
              canClaimToday && !claiming
                ? 'bg-gradient-to-r from-[#F6D57A] via-yellow-400 to-amber-500 text-slate-950 hover:from-[#FDE047] hover:to-amber-400 transform hover:scale-105 active:scale-95'
                : 'bg-purple-900/50 text-purple-400 border border-purple-800/50 cursor-not-allowed opacity-60'
            }`}
          >
            <Award className="w-5 h-5" />
            <span>{claiming ? 'Signing In...' : canClaimToday ? `Sign In & Claim Day ${nextClaimDay}` : 'Already Claimed Today'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
