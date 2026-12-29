import { useEffect, useRef, useState } from 'react';
import {
  Award,
  Backpack,
  ChevronLeft,
  ChevronRight,
  Flag,
  Gift,
  Heart,
  Mic,
  Power,
  Radio,
  Sparkles,
  Users,
} from 'lucide-react';
import type { HiringBannerConfig, PartyRoomSummary } from '../types';
import { GOLD_GIFT_IMAGE, WELCOME_SLIDES } from '../lib/constants';
import { SafeImage } from './SafeImage';
import { HiringBanner } from './HiringBanner';

interface DiscoverViewProps {
  rooms: PartyRoomSummary[];
  hasPermanentRoom: boolean;
  myPermanentRoom: PartyRoomSummary | null;
  hiringBanner: HiringBannerConfig;
  currentUserId?: string;
  isAdmin: boolean;
  onUpdateHiringBanner: (banner: HiringBannerConfig) => void;
  onOpenDailyLogin: () => void;
  onJoinRoom: (roomId: string) => void;
  onOpenHostModal: () => void;
  onOpenMyRoom: () => void;
  onToggleMyRoomActive?: (nextActive: boolean) => Promise<void>;
  onOpenMyItems: () => void;
  onOpenQuickAction: (action: 'friends' | 'gifts' | 'follow' | 'report') => void;
}

export function DiscoverView({
  rooms,
  hasPermanentRoom,
  myPermanentRoom,
  hiringBanner,
  currentUserId,
  isAdmin,
  onUpdateHiringBanner,
  onJoinRoom,
  onOpenHostModal,
  onOpenMyRoom,
  onToggleMyRoomActive,
  onOpenMyItems,
  onOpenDailyLogin,
  onOpenQuickAction,
}: DiscoverViewProps) {
  const [slideIndex, setSlideIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const roomsSectionRef = useRef<HTMLElement | null>(null);

  // Automatic Welcome Banner Slider
  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % WELCOME_SLIDES.length);
    }, 4800);
    return () => clearInterval(timer);
  }, [paused]);

  const activeSlide = WELCOME_SLIDES[slideIndex];

  const handleBannerAction = () => {
    if (rooms.length > 0) {
      onJoinRoom(rooms[0].id);
    } else {
      scrollToRooms();
    }
  };

  const scrollToRooms = () => {
    roomsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const [selectedCountry, setSelectedCountry] = useState<string>('all');

  const countryList = ['India', 'UAE', 'USA', 'UK', 'Saudi', 'Pakistan', 'Bangladesh', 'Indonesia'];
  const getRoomCountry = (room: PartyRoomSummary, index: number) => {
    if (room.country) return room.country;
    return countryList[index % countryList.length];
  };

  const filteredRooms =
    selectedCountry === 'all'
      ? rooms
      : rooms.filter((r, idx) => getRoomCountry(r, idx) === selectedCountry);

  const visibleHotRooms = filteredRooms.slice(0, 3);
  const extraRooms = filteredRooms.slice(3);

  const quickButtons = [
    { id: 'live', label: 'Live Rooms', icon: Radio, onClick: scrollToRooms },
    { id: 'daily-login', label: 'Daily Bonus', icon: Award, onClick: onOpenDailyLogin },
    { id: 'my-items', label: 'My Items', icon: Backpack, onClick: onOpenMyItems },
    { id: 'friends', label: 'Friends', icon: Users, onClick: () => onOpenQuickAction('friends') },
    { id: 'gifts', label: 'Gifts', icon: Gift, onClick: () => onOpenQuickAction('gifts') },
    { id: 'follow', label: 'Follow', icon: Heart, onClick: () => onOpenQuickAction('follow') },
    { id: 'report', label: 'Report', icon: Flag, onClick: () => onOpenQuickAction('report') },
  ] as const;

  return (
    <div className="mx-auto max-w-6xl px-3.5 sm:px-6 pt-5 pb-28 space-y-6">
      {/* HIRING BANNER */}
      <HiringBanner
        banner={hiringBanner}
        currentUserId={currentUserId}
        isAdmin={isAdmin}
        onUpdateBanner={onUpdateHiringBanner}
      />

      {/* 1. WELCOME BANNER (Automatic Slider) */}
      <section
        className="relative overflow-hidden rounded-3xl gold-card-glow min-h-[220px] sm:min-h-[300px]"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
      >
        <SafeImage
          src={activeSlide.image}
          alt={activeSlide.title}
          className="absolute inset-0 h-full w-full object-cover transition-opacity duration-500"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#070607]/95 via-[#070607]/72 to-[#070607]/25" />

        <div className="relative z-10 flex min-h-[220px] sm:min-h-[300px] flex-col justify-center p-6 sm:p-10 max-w-2xl space-y-3 sm:space-y-4">
          <p className="inline-flex items-center gap-1.5 text-xs font-medium tracking-wider text-[#F6D57A]">
            <Sparkles className="h-3.5 w-3.5" />
            {activeSlide.eyebrow}
          </p>
          <h1
            className="font-display text-2xl sm:text-4xl lg:text-5xl font-bold tracking-tight gold-text leading-[1.12]"
            style={{ textWrap: 'balance' }}
          >
            {activeSlide.title}
          </h1>
          <p className="text-sm sm:text-base text-[#FAF5E8]/85 leading-relaxed">
            {activeSlide.subtitle}
          </p>
          <div className="pt-1 flex items-center gap-3">
            <button
              type="button"
              onClick={handleBannerAction}
              className="gold-btn rounded-xl px-6 py-2.5 text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer"
            >
              {activeSlide.cta}
            </button>
          </div>
        </div>

        {/* Slider Arrows (desktop) */}
        <button
          type="button"
          onClick={() => setSlideIndex((prev) => (prev - 1 + WELCOME_SLIDES.length) % WELCOME_SLIDES.length)}
          className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 z-10 h-9 w-9 items-center justify-center rounded-full border border-[#D4AF37]/40 bg-[#070607]/70 text-[#F6D57A] hover:border-[#F6D57A] cursor-pointer"
          aria-label="Previous banner"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => setSlideIndex((prev) => (prev + 1) % WELCOME_SLIDES.length)}
          className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 z-10 h-9 w-9 items-center justify-center rounded-full border border-[#D4AF37]/40 bg-[#070607]/70 text-[#F6D57A] hover:border-[#F6D57A] cursor-pointer"
          aria-label="Next banner"
        >
          <ChevronRight className="h-4 w-4" />
        </button>

        {/* Slider Dots */}
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 flex items-center gap-2">
          {WELCOME_SLIDES.map((slide, idx) => (
            <button
              key={slide.id}
              type="button"
              onClick={() => setSlideIndex(idx)}
              className={`h-2 rounded-full transition-all cursor-pointer ${
                idx === slideIndex ? 'w-6 bg-[#F6D57A] shadow-[0_0_8px_rgba(246,213,122,0.8)]' : 'w-2 bg-[#FAF5E8]/35'
              }`}
              aria-label={`Show slide ${idx + 1}`}
            />
          ))}
        </div>
      </section>

      {/* 2. QUICK BUTTONS (7 responsive tiles) */}
      <section aria-label="Quick actions" className="grid grid-cols-4 sm:grid-cols-7 gap-2 sm:gap-3">
        {quickButtons.map((btn) => {
          const Icon = btn.icon;
          const isDailyLogin = btn.id === 'daily-login';
          return (
            <button
              key={btn.id}
              type="button"
              onClick={btn.onClick}
              className={`group relative flex flex-col items-center justify-center gap-2 rounded-2xl gold-card py-3 px-1.5 sm:py-4 sm:px-3 hover:border-[#F6D57A]/70 hover:shadow-[0_0_18px_rgba(212,175,55,0.25)] transition-all cursor-pointer ${
                isDailyLogin ? 'border-[#F6D57A]/60 bg-gradient-to-b from-[#2A1640]/90 to-[#120822]/90 shadow-[0_0_15px_rgba(246,213,122,0.2)]' : ''
              }`}
            >
              {isDailyLogin && (
                <span className="absolute -top-1.5 -right-1 px-1.5 py-0.5 rounded-full bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 text-[9px] font-extrabold uppercase tracking-wider shadow-sm animate-pulse">
                  Gift
                </span>
              )}
              <span className={`flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-xl border group-hover:scale-105 transition-transform ${
                isDailyLogin
                  ? 'bg-gradient-to-br from-[#F6D57A]/35 to-amber-600/25 border-[#F6D57A] text-[#FDE047] shadow-[0_0_12px_rgba(246,213,122,0.5)]'
                  : 'bg-gradient-to-br from-[#F8DB85]/22 to-[#B1821B]/10 border-[#D4AF37]/40 text-[#F6D57A]'
              }`}>
                <Icon className="h-5 w-5" />
              </span>
              <span className="text-[11px] sm:text-xs font-medium text-[#FAF5E8] whitespace-nowrap truncate max-w-full">
                {btn.label}
              </span>
            </button>
          );
        })}
      </section>

      {/* 3. MY PERMANENT ROOM CARD (Once created) */}
      {hasPermanentRoom && myPermanentRoom && (
        <section className="rounded-2xl gold-card-glow p-3.5 sm:p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-14 w-16 shrink-0 overflow-hidden rounded-xl border border-[#F6D57A]/50 bg-[#0B0907]">
              <SafeImage
                src={myPermanentRoom.coverImage}
                alt={myPermanentRoom.title}
                className="h-full w-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-bold ${
                    myPermanentRoom.isActive !== false
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                      : 'bg-white/10 text-[#B8AD92] border border-white/15'
                  }`}
                >
                  {myPermanentRoom.isActive !== false ? 'LIVE' : 'OFFLINE'}
                </span>
                <span className="font-mono text-[10px] text-[#F6D57A]/90 truncate">
                  ID: {myPermanentRoom.numericId}
                </span>
              </div>
              <h2 className="font-display text-sm sm:text-base font-bold text-[#FAF5E8] truncate mt-0.5">
                {myPermanentRoom.title}
              </h2>
              <p className="text-[11px] text-[#B8AD92] truncate">
                {myPermanentRoom.category} · Permanent Room ({myPermanentRoom.id})
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onToggleMyRoomActive && (
              <button
                type="button"
                onClick={() => void onToggleMyRoomActive(myPermanentRoom.isActive === false)}
                className={`inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                  myPermanentRoom.isActive !== false
                    ? 'border border-emerald-400/50 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                    : 'border border-amber-400/55 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30'
                }`}
                title={myPermanentRoom.isActive !== false ? 'Turn Room OFF' : 'Turn Room ON'}
              >
                <Power className="h-3.5 w-3.5" />
                {myPermanentRoom.isActive !== false ? 'ON' : 'Turn ON'}
              </button>
            )}
            <button
              type="button"
              onClick={onOpenMyRoom}
              className="gold-btn rounded-xl px-4 py-2 text-xs font-bold whitespace-nowrap cursor-pointer"
            >
              {myPermanentRoom.isActive !== false ? 'Enter Room' : 'Open Room'}
            </button>
          </div>
        </section>
      )}

      {/* 4. HOT LIVE ROOMS */}
      <section ref={roomsSectionRef} className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold gold-text">
              Hot Live Rooms
            </h2>
            <p className="text-xs text-[#B8AD92] mt-0.5">
              Only active rooms created by real members
            </p>
          </div>
          <button
            type="button"
            onClick={hasPermanentRoom ? onOpenMyRoom : onOpenHostModal}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4AF37]/45 bg-[#15110B] px-3.5 py-2 text-xs font-semibold text-[#F6D57A] hover:border-[#FCE39A] hover:bg-[#1F1910] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Mic className="h-3.5 w-3.5" />
            {hasPermanentRoom ? 'My Room' : 'Create Room'}
          </button>
        </div>

        {/* All Country Filter Bar */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
          {[
            { id: 'all', label: 'All Country', flag: '🌍' },
            { id: 'India', label: 'India', flag: '🇮🇳' },
            { id: 'UAE', label: 'UAE', flag: '🇦🇪' },
            { id: 'USA', label: 'USA', flag: '🇺🇸' },
            { id: 'UK', label: 'UK', flag: '🇬🇧' },
            { id: 'Saudi', label: 'Saudi', flag: '🇸🇦' },
            { id: 'Pakistan', label: 'Pakistan', flag: '🇵🇰' },
            { id: 'Bangladesh', label: 'Bangladesh', flag: '🇧🇩' },
            { id: 'Indonesia', label: 'Indonesia', flag: '🇮🇩' },
          ].map((c) => {
            const active = selectedCountry === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedCountry(c.id)}
                className={`inline-flex items-center gap-1.5 rounded-2xl px-3.5 py-2 text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                  active
                    ? 'gold-btn shadow-[0_0_16px_rgba(212,175,55,0.4)]'
                    : 'border border-[#D4AF37]/30 bg-[#120E08] text-[#FAF5E8] hover:border-[#F6D57A]/60'
                }`}
              >
                <span>{c.flag}</span>
                <span>{c.label}</span>
              </button>
            );
          })}
        </div>

        {rooms.length === 0 ? (
          <div className="rounded-3xl gold-card p-8 sm:p-12 text-center space-y-4">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-[#D4AF37]/50 bg-[#D4AF37]/10 text-[#F6D57A] shadow-[0_0_24px_rgba(212,175,55,0.2)]">
              <Radio className="h-6 w-6" />
            </div>
            <div className="space-y-1.5 max-w-md mx-auto">
              <h3 className="font-display text-lg sm:text-xl font-bold text-[#FAF5E8]">
                No Active Rooms Online Right Now
              </h3>
              <p className="text-xs sm:text-sm text-[#B8AD92] leading-relaxed">
                {hasPermanentRoom
                  ? 'Only real user rooms currently online appear here. Tap below to reopen your permanent room anytime.'
                  : 'Only real user rooms currently online appear here. Use the Create Room button above when you want to start your own room.'}
              </p>
            </div>
            {hasPermanentRoom && (
              <button
                type="button"
                onClick={onOpenMyRoom}
                className="gold-btn rounded-xl px-6 py-2.5 text-sm font-bold cursor-pointer"
              >
                Open My Room
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-2.5 sm:gap-5">
              {visibleHotRooms.map((room) => (
                <article
                  key={room.id}
                  className="flex flex-col overflow-hidden rounded-2xl gold-card hover:border-[#F6D57A]/75 hover:shadow-[0_0_20px_rgba(212,175,55,0.2)] transition-all"
                >
                  <div className="relative aspect-[4/3] overflow-hidden bg-[#0B0907]">
                    <SafeImage
                      src={room.coverImage}
                      alt={room.title}
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0C0A08] via-transparent to-black/35" />
                    <span className="absolute top-1.5 left-1.5 sm:top-2.5 sm:left-2.5 inline-flex items-center gap-1 rounded-full bg-black/75 border border-[#F6D57A]/45 px-1.5 sm:px-2 py-0.5 text-[10px] font-semibold text-[#F6D57A]">
                      <span className="h-1.5 w-1.5 rounded-full bg-rose-500 animate-pulse" />
                      LIVE
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col p-2.5 sm:p-4 gap-2">
                    <div className="min-w-0">
                      <h3 className="font-display text-xs sm:text-base font-bold text-[#FAF5E8] truncate">
                        {room.title}
                      </h3>
                      <p className="text-[10px] sm:text-xs text-[#B8AD92] truncate mt-0.5 tabular-nums">
                        {room.listenerCount} online · {room.hostName}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onJoinRoom(room.id)}
                      className="mt-auto w-full rounded-xl gold-btn py-1.5 sm:py-2 text-[11px] sm:text-xs font-bold cursor-pointer"
                    >
                      Join
                    </button>
                  </div>
                </article>
              ))}
            </div>

            {extraRooms.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
                {extraRooms.map((room) => (
                  <article
                    key={room.id}
                    className="flex items-center gap-3.5 rounded-2xl gold-card p-3 hover:border-[#F6D57A]/70 transition-colors"
                  >
                    <div className="h-16 w-20 shrink-0 overflow-hidden rounded-xl border border-[#D4AF37]/30">
                      <SafeImage
                        src={room.coverImage}
                        alt={room.title}
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="font-display text-sm font-bold text-[#FAF5E8] truncate">
                        {room.title}
                      </h3>
                      <p className="text-xs text-[#B8AD92] truncate tabular-nums">
                        LIVE · {room.listenerCount} online · {room.hostName}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onJoinRoom(room.id)}
                      className="gold-btn rounded-xl px-4 py-2 text-xs font-bold shrink-0 cursor-pointer"
                    >
                      Join
                    </button>
                  </article>
                ))}
              </div>
            )}
          </>
        )}
      </section>

      {/* 4. GIFT BANNER */}
      <section className="relative overflow-hidden rounded-3xl gold-card-glow p-5 sm:p-8 flex flex-col sm:flex-row items-center gap-6">
        <div className="h-28 w-28 sm:h-36 sm:w-36 shrink-0 overflow-hidden rounded-2xl border border-[#F6D57A]/50 shadow-[0_0_24px_rgba(212,175,55,0.28)]">
          <SafeImage
            src={GOLD_GIFT_IMAGE}
            alt="Luxury black and gold gift box"
            className="h-full w-full object-cover"
          />
        </div>
        <div className="flex-1 text-center sm:text-left space-y-2.5">
          <h2
            className="font-display text-xl sm:text-3xl font-bold gold-text leading-tight"
            style={{ textWrap: 'balance' }}
          >
            Send Gifts &amp; Support Your Favourite Host.
          </h2>
          <p className="text-xs sm:text-sm text-[#B8AD92] max-w-xl">
            Sparklers, golden vinyl drops, cakes, and royal crowns light up the live stage instantly for everyone in the room.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onOpenQuickAction('gifts')}
          className="gold-btn inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Gift className="h-4 w-4" />
          Send Gift
        </button>
      </section>
    </div>
  );
}
