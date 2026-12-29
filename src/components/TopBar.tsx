import { useState } from 'react';
import {
  Backpack,
  Bell,
  Calendar,
  Crown,
  Flag,
  Gift,
  Heart,
  Home,
  Mail,
  Menu,
  Radio,
  Receipt,
  Store,
  User,
  Users,
  X,
} from 'lucide-react';
import type { NotificationItem, UserProfile } from '../types';
import { STORE_ITEMS, formatRelativeTime, getInitials } from '../lib/constants';
import { RoyalFramedAvatar, isRoyalRoleFrame } from './RoyalGoldFrame';
import { PWAInstallButton } from './PWAInstallButton';

export type AppTab = 'discover' | 'stage' | 'schedule' | 'profile';

interface TopBarProps {
  activeTab: AppTab;
  user: UserProfile;
  notifications: NotificationItem[];
  onSelectTab: (tab: AppTab) => void;
  onOpenRechargeStore: (tab?: 'store' | 'history') => void;
  onOpenMyItems: () => void;
  onOpenQuickAction: (action: 'friends' | 'gifts' | 'follow' | 'report') => void;
  onJoinRoom: (roomId: string) => void;
}

export function TopBar({
  activeTab,
  user,
  notifications,
  onSelectTab,
  onOpenRechargeStore,
  onOpenMyItems,
  onOpenQuickAction,
  onJoinRoom,
}: TopBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [seenCount, setSeenCount] = useState(0);

  const unreadCount = Math.max(0, notifications.length - seenCount);

  const toggleNotifs = () => {
    const next = !notifOpen;
    setNotifOpen(next);
    if (next) {
      setSeenCount(notifications.length);
    }
  };

  return (
    <>
      <header className="sticky top-0 z-40 h-16 bg-[#070607]/95 backdrop-blur-md border-b border-[#D4AF37]/30 shadow-[0_6px_28px_rgba(0,0,0,0.65)]">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          {/* Left: Hamburger Menu */}
          <button
            type="button"
            onClick={() => {
              setNotifOpen(false);
              setMenuOpen(true);
            }}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#D4AF37]/35 bg-[#14110B] text-[#F6D57A] hover:border-[#F6D57A]/70 hover:bg-[#1E1910] transition-colors cursor-pointer"
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>

          {/* Center: Golden Crown + Chinki Party Live logo */}
          <button
            type="button"
            onClick={() => onSelectTab('discover')}
            className="inline-flex items-center gap-2 min-w-0 whitespace-nowrap shrink-0 cursor-pointer group"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full border border-[#F6D57A]/55 bg-gradient-to-br from-[#F8DB85]/25 to-[#B1821B]/10 shadow-[0_0_14px_rgba(212,175,55,0.3)]">
              <Crown className="h-4.5 w-4.5 text-[#F6D57A]" />
            </span>
            <span className="font-display text-base sm:text-xl font-bold tracking-tight gold-text">
              Chinki Party Live
            </span>
          </button>

          {/* Right: Install App + My Items + Notification Bell + Profile Photo */}
          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton variant="header" />

            <button
              type="button"
              onClick={onOpenMyItems}
              className="relative inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#D4AF37]/35 bg-[#14110B] px-2.5 text-xs font-semibold text-[#F6D57A] hover:border-[#F6D57A]/70 hover:bg-[#1E1910] transition-colors cursor-pointer"
              aria-label="Open My Items"
              title="My Items"
            >
              <Backpack className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline whitespace-nowrap">My Items</span>
              {(user.inventoryItems?.length || 0) > 0 && (
                <span className="rounded-full bg-[#F6D57A]/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#FCE39A] tabular-nums">
                  {user.inventoryItems?.length}
                </span>
              )}
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={toggleNotifs}
                className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-[#D4AF37]/35 bg-[#14110B] text-[#F6D57A] hover:border-[#F6D57A]/70 hover:bg-[#1E1910] transition-colors cursor-pointer"
                aria-label="Notifications"
              >
                <Bell className="h-4.5 w-4.5" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4.5 min-w-[18px] items-center justify-center rounded-full bg-[#F6D57A] px-1 font-mono text-[10px] font-bold text-[#0D0A04] tabular-nums">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setNotifOpen(false)}
                    aria-hidden="true"
                  />
                  <div className="absolute right-0 mt-2.5 z-50 w-80 max-w-[calc(100vw-2rem)] rounded-2xl gold-card-glow p-4 space-y-3">
                    <div className="flex items-center justify-between border-b border-[#D4AF37]/20 pb-2.5">
                      <span className="font-display text-sm font-semibold text-[#FAF5E8]">
                        Notifications
                      </span>
                      <button
                        type="button"
                        onClick={() => setNotifOpen(false)}
                        className="text-[#B8AD92] hover:text-[#F6D57A] cursor-pointer"
                        aria-label="Close notifications"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    {notifications.length === 0 ? (
                      <p className="py-5 text-center text-xs text-[#B8AD92]">
                        No notifications yet. Activity from real rooms will appear here.
                      </p>
                    ) : (
                      <div className="max-h-72 overflow-y-auto space-y-2.5">
                        {notifications.slice(0, 12).map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              setNotifOpen(false);
                              if (item.roomId) onJoinRoom(item.roomId);
                            }}
                            className="w-full rounded-xl border border-[#D4AF37]/15 bg-[#0C0A08]/80 p-3 text-left hover:border-[#F6D57A]/45 transition-colors cursor-pointer"
                          >
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="text-xs font-semibold text-[#F6D57A] truncate">
                                {item.title}
                              </span>
                              <span className="font-mono text-[10px] text-[#B8AD92] tabular-nums shrink-0">
                                {formatRelativeTime(item.timestamp)}
                              </span>
                            </div>
                            <p className="mt-0.5 text-xs text-[#FAF5E8]/85 leading-snug">
                              {item.body}
                            </p>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => onSelectTab('profile')}
              className={`relative flex items-center justify-center rounded-full transition-colors shrink-0 cursor-pointer ${
                isRoyalRoleFrame(user.equippedByCategory?.Frame)
                  ? 'h-12 w-12 -my-1'
                  : `h-10 w-10 overflow-hidden border-2 border-[#070607] ${
                      STORE_ITEMS.find((i) => i.id === user.equippedByCategory?.Frame)?.ringClass ||
                      (activeTab === 'profile'
                        ? 'ring-2 ring-[#FCE39A] shadow-[0_0_16px_rgba(246,213,122,0.5)]'
                        : 'ring-1 ring-[#D4AF37]/65 hover:ring-[#FCE39A]')
                    }`
              }`}
              aria-label="Open profile"
            >
              {isRoyalRoleFrame(user.equippedByCategory?.Frame) ? (
                <RoyalFramedAvatar
                  frameId={user.equippedByCategory.Frame}
                  photoURL={user.photoURL}
                  name={user.name}
                  avatarColor={user.avatarColor}
                  className="h-12 w-12"
                  initialsClassName="text-[9px]"
                  showSparkles={false}
                />
              ) : (
                <span
                  className="flex h-full w-full items-center justify-center overflow-hidden rounded-full"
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
                    <span className="flex h-full w-full items-center justify-center font-display text-xs font-bold text-[#0D0A04]">
                      {getInitials(user.name)}
                    </span>
                  )}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Slide-out Hamburger Drawer */}
      {menuOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            onClick={() => setMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex w-72 max-w-[82vw] flex-col border-r border-[#D4AF37]/35 bg-[#0B0907] p-5 shadow-[12px_0_40px_rgba(0,0,0,0.85)]">
            <div className="flex items-center justify-between border-b border-[#D4AF37]/20 pb-4">
              <div className="flex items-center gap-2">
                <Crown className="h-5 w-5 text-[#F6D57A]" />
                <span className="font-display text-base font-bold gold-text">
                  Chinki Party Live
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#B8AD92] hover:text-[#F6D57A] cursor-pointer"
                aria-label="Close menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 flex items-center gap-3 rounded-xl border border-[#D4AF37]/25 bg-[#15110B] p-3">
              <div
                className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#F6D57A]/60 font-display text-sm font-bold text-[#0D0A04]"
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
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#FAF5E8] truncate">{user.name}</p>
                {user.email && (
                  <p className="flex items-center gap-1 text-[11px] text-sky-300 truncate">
                    <Mail className="h-3 w-3 shrink-0" />
                    <span className="truncate">{user.email}</span>
                  </p>
                )}
                <p className="font-mono text-[10px] text-[#B8AD92] tabular-nums">ID: {user.numericId}</p>
                <p className="font-mono text-xs text-[#F6D57A] tabular-nums">{user.coins} coins · {user.beans} beans</p>
              </div>
            </div>

            <div className="mt-5 flex-1 space-y-1 overflow-y-auto">
              {[
                { label: 'Home', icon: Home, onClick: () => onSelectTab('discover') },
                { label: 'Live Rooms', icon: Radio, onClick: () => onSelectTab('stage') },
                { label: 'Schedule', icon: Calendar, onClick: () => onSelectTab('schedule') },
                { label: `My Items (${user.inventoryItems?.length || 0})`, icon: Backpack, onClick: onOpenMyItems },
                { label: 'Recharge Store', icon: Store, onClick: () => onOpenRechargeStore('store') },
                { label: 'Payment Receipts', icon: Receipt, onClick: () => onOpenRechargeStore('history') },
                { label: 'Friends & WhatsApp Invite', icon: Users, onClick: () => onOpenQuickAction('friends') },
                { label: 'Gifts', icon: Gift, onClick: () => onOpenQuickAction('gifts') },
                { label: 'Follow Hosts', icon: Heart, onClick: () => onOpenQuickAction('follow') },
                { label: 'Report Issue', icon: Flag, onClick: () => onOpenQuickAction('report') },
                { label: 'Profile & Wallet', icon: User, onClick: () => onSelectTab('profile') },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      item.onClick();
                    }}
                    className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#FAF5E8]/90 hover:bg-[#D4AF37]/12 hover:text-[#F6D57A] transition-colors cursor-pointer"
                  >
                    <Icon className="h-4.5 w-4.5 text-[#D4AF37]" />
                    <span>{item.label}</span>
                  </button>
                );
              })}

              <div className="pt-2">
                <PWAInstallButton variant="menu" onBeforeAction={() => setMenuOpen(false)} />
              </div>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
