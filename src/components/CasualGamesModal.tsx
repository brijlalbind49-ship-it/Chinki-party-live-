import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Clock,
  Coins,
  Crown,
  Gamepad2,
  History,
  Plus,
  Send,
  Sparkles,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react';
import type { PartyRoom, UserProfile } from '../types';
import { computeUserLevel, formatRelativeTime, getInitials } from '../lib/constants';
import {
  GAME_COIN_TIERS,
  MIN_GAME_ENTRY_COINS,
  ROOM_GAMES,
  type RoomGameHistoryEntry,
  type RoomGameId,
  type RoomGameScoreStats,
  computeSkillRewardCoins,
  loadRoomGameData,
  playGameTone,
  saveRoomGameData,
} from '../lib/roomGames';
import {
  ColorfulTreasureGame,
  FarmAnimalsGame,
  FruitCollectionGame,
  FruitPuzzleMatchGame,
  GameStarsDisplay,
  RoyalWheelSkillGame,
  VegetableCollectionGame,
  type GameFinishPayload,
} from './RoomArcadeGames';
import { RoyalFramedAvatar, isRoyalRoleFrame } from './RoyalGoldFrame';

interface CasualGamesModalProps {
  isOpen: boolean;
  room: PartyRoom;
  user: UserProfile;
  onClose: () => void;
  onShareToChat: (text: string) => void;
  onRecordGamePlayed: () => void;
  onOpenRechargeStore?: () => void;
}

type ArcadeTab = 'games' | 'players' | 'history';

interface ActiveCoinSession {
  sessionId: string;
  gameId: RoomGameId;
  entryCoins: number;
}

interface SettledRoundResult extends GameFinishPayload {
  gameId: RoomGameId;
  gameTitle: string;
  entryCoins: number;
  rewardCoins: number;
  netCoins: number;
}

export function CasualGamesModal({
  isOpen,
  room,
  user,
  onClose,
  onShareToChat,
  onRecordGamePlayed,
  onOpenRechargeStore,
}: CasualGamesModalProps) {
  const [tab, setTab] = useState<ArcadeTab>('games');
  const [activeGameId, setActiveGameId] = useState<RoomGameId | null>(null);
  const [activeSession, setActiveSession] = useState<ActiveCoinSession | null>(null);
  const [selectedEntryCoins, setSelectedEntryCoins] = useState<number>(MIN_GAME_ENTRY_COINS);
  const [lastResult, setLastResult] = useState<SettledRoundResult | null>(null);
  const [gameKey, setGameKey] = useState(0);
  const [liveCoins, setLiveCoins] = useState<number>(user.coins);
  const [startingGameId, setStartingGameId] = useState<RoomGameId | null>(null);
  const [settlingRound, setSettlingRound] = useState(false);
  const [statusError, setStatusError] = useState<{ text: string; needsRecharge?: boolean } | null>(null);
  const [confirmExitAction, setConfirmExitAction] = useState<'hub' | 'room' | null>(null);

  const [stats, setStats] = useState<RoomGameScoreStats>(() => loadRoomGameData(user.id).stats);
  const [history, setHistory] = useState<RoomGameHistoryEntry[]>(() => loadRoomGameData(user.id).history);
  const [inviteCooldown, setInviteCooldown] = useState(false);

  useEffect(() => {
    setLiveCoins(user.coins);
  }, [user.coins]);

  useEffect(() => {
    const loaded = loadRoomGameData(user.id);
    setStats(loaded.stats);
    setHistory(loaded.history);
  }, [user.id]);

  useEffect(() => {
    if (!isOpen) {
      setActiveGameId(null);
      setActiveSession(null);
      setLastResult(null);
      setStatusError(null);
      setConfirmExitAction(null);
      return;
    }

    let cancelled = false;
    fetch(`/api/room-games/history?userId=${encodeURIComponent(user.id)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        if (typeof data.wallet?.coins === 'number') {
          setLiveCoins(data.wallet.coins);
        }
        if (Array.isArray(data.history) && data.history.length > 0) {
          const normalized = (data.history as RoomGameHistoryEntry[]).map((item) => ({
            ...item,
            entryCoins: Number(item.entryCoins) || 0,
            rewardCoins: Number(item.rewardCoins) || 0,
            netCoins: Number(item.netCoins) || 0,
          }));
          setHistory(normalized);
          const derivedStats: RoomGameScoreStats = {
            totalScore: normalized.reduce((acc, h) => acc + (Number(h.score) || 0), 0),
            gamesPlayed: normalized.length,
            bestCombo: stats.bestCombo,
            threeStarWins: normalized.filter((h) => h.stars === 3).length,
          };
          setStats((prev) => ({
            ...derivedStats,
            bestCombo: Math.max(prev.bestCombo, derivedStats.bestCombo),
          }));
          saveRoomGameData(user.id, derivedStats, normalized);
        }
      })
      .catch(() => {
        // Keep local cache silently if offline
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, user.id]);

  const roomParticipants = useMemo(() => {
    const map = new Map<
      string,
      { id: string; name: string; numericId: string; avatarColor: string; photoURL?: string | null; role: string }
    >();
    for (const seat of room.seats) {
      if (seat.userId && seat.userName) {
        map.set(seat.userId, {
          id: seat.userId,
          name: seat.userName,
          numericId: seat.numericId || '',
          avatarColor: seat.avatarColor || '#D4AF37',
          photoURL: seat.photoURL,
          role: seat.userId === room.hostId ? 'Room Owner' : `Seat #${seat.index}`,
        });
      }
    }
    for (const listener of room.listeners) {
      if (!map.has(listener.id)) {
        map.set(listener.id, {
          id: listener.id,
          name: listener.name,
          numericId: listener.numericId,
          avatarColor: listener.avatarColor,
          photoURL: listener.photoURL,
          role: 'Room Member',
        });
      }
    }
    if (!map.has(user.id)) {
      map.set(user.id, {
        id: user.id,
        name: user.name,
        numericId: user.numericId,
        avatarColor: user.avatarColor,
        photoURL: user.photoURL,
        role: 'You',
      });
    }
    return Array.from(map.values());
  }, [room.seats, room.listeners, user]);

  if (!isOpen) return null;

  const activeGameMeta = activeGameId
    ? ROOM_GAMES.find((g) => g.id === activeGameId) ?? ROOM_GAMES[0]
    : null;
  const equippedFrameId = user.equippedByCategory?.Frame;
  const playerLevel = computeUserLevel(user.xp).level;

  const handleStartCoinGame = async (gameId: RoomGameId, tierCoins = selectedEntryCoins) => {
    if (startingGameId || settlingRound) return;
    const entryCoins = Math.max(MIN_GAME_ENTRY_COINS, Math.floor(tierCoins));
    setStatusError(null);
    setConfirmExitAction(null);

    if (liveCoins < entryCoins) {
      playGameTone('miss');
      setStatusError({
        text: `Need ${entryCoins.toLocaleString()} Coins to play (you have ${liveCoins.toLocaleString()} Coins).`,
        needsRecharge: true,
      });
      return;
    }

    setStartingGameId(gameId);
    try {
      const res = await fetch('/api/room-games/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          gameId,
          roomId: room.id,
          roomTitle: room.title,
          entryCoins,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.sessionId) {
        if (typeof data?.wallet?.coins === 'number') {
          setLiveCoins(data.wallet.coins);
        }
        playGameTone('miss');
        setStatusError({
          text: data?.error || 'Could not start game round. Please try again.',
          needsRecharge: Boolean(data?.insufficientCoins),
        });
        return;
      }

      if (typeof data.wallet?.coins === 'number') {
        setLiveCoins(data.wallet.coins);
      } else {
        setLiveCoins((c) => Math.max(0, c - entryCoins));
      }

      playGameTone('tap');
      setActiveSession({
        sessionId: data.sessionId,
        gameId,
        entryCoins: data.entryCoins ?? entryCoins,
      });
      setActiveGameId(gameId);
      setLastResult(null);
      setGameKey((k) => k + 1);
    } catch {
      playGameTone('miss');
      setStatusError({ text: 'Connection issue while starting game. Please retry.' });
    } finally {
      setStartingGameId(null);
    }
  };

  const handleFinishRound = async (
    gameId: RoomGameId,
    gameTitle: string,
    payload: GameFinishPayload
  ) => {
    const session = activeSession;
    if (!session || session.gameId !== gameId || settlingRound) {
      return;
    }

    setSettlingRound(true);
    setActiveSession(null);

    try {
      const res = await fetch('/api/room-games/finish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          sessionId: session.sessionId,
          score: payload.score,
          stars: payload.stars,
          summary: payload.summary,
        }),
      });
      const data = await res.json();

      if (typeof data?.wallet?.coins === 'number') {
        setLiveCoins(data.wallet.coins);
      }

      const entryCoins = Number(data?.entryCoins ?? session.entryCoins);
      const rewardCoins = Number(
        data?.rewardCoins ?? computeSkillRewardCoins(entryCoins, payload.stars)
      );
      const netCoins = rewardCoins - entryCoins;

      const entry: RoomGameHistoryEntry = data?.historyEntry ?? {
        id: `gh-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        gameId,
        gameTitle,
        roomId: room.id,
        roomTitle: room.title,
        entryCoins,
        rewardCoins,
        netCoins,
        score: payload.score,
        stars: payload.stars,
        summary: payload.summary,
        timestamp: Date.now(),
      };

      const nextStats: RoomGameScoreStats = {
        totalScore: stats.totalScore + payload.score,
        gamesPlayed: stats.gamesPlayed + 1,
        bestCombo: Math.max(stats.bestCombo, payload.bestCombo),
        threeStarWins: stats.threeStarWins + (payload.stars === 3 ? 1 : 0),
      };
      const nextHistory = [entry, ...history].slice(0, 60);
      setStats(nextStats);
      setHistory(nextHistory);
      saveRoomGameData(user.id, nextStats, nextHistory);
      setLastResult({
        ...payload,
        gameId,
        gameTitle,
        entryCoins,
        rewardCoins,
        netCoins,
      });
      onRecordGamePlayed();
      onShareToChat(
        `[${gameTitle}] Scored ${payload.score} Pts (${payload.stars}★) & won ${rewardCoins.toLocaleString()} Coins in ${room.title}!`
      );
    } catch {
      const fallbackReward = computeSkillRewardCoins(session.entryCoins, payload.stars);
      setLastResult({
        ...payload,
        gameId,
        gameTitle,
        entryCoins: session.entryCoins,
        rewardCoins: fallbackReward,
        netCoins: fallbackReward - session.entryCoins,
      });
    } finally {
      setSettlingRound(false);
    }
  };

  const requestExitNavigation = (target: 'hub' | 'room') => {
    if (activeGameMeta && activeSession && !lastResult) {
      setConfirmExitAction(target);
      return;
    }
    if (target === 'hub') {
      setActiveGameId(null);
      setLastResult(null);
      setStatusError(null);
    } else {
      onClose();
    }
  };

  const handleInviteMembers = (targetGameTitle?: string) => {
    if (inviteCooldown) return;
    setInviteCooldown(true);
    playGameTone('bonus');
    onShareToChat(
      targetGameTitle
        ? `[Games] ${user.name} is playing ${targetGameTitle} (100+ Coins)! Tap Games inside the room to join!`
        : `[Games] ${user.name} opened 3D Coin Party Games starting at 100 Coins (${roomParticipants.length} members in room)!`
    );
    setTimeout(() => setInviteCooldown(false), 3000);
  };

  const handleClearHistory = () => {
    const emptyStats: RoomGameScoreStats = {
      totalScore: 0,
      gamesPlayed: 0,
      bestCombo: 0,
      threeStarWins: 0,
    };
    setStats(emptyStats);
    setHistory([]);
    saveRoomGameData(user.id, emptyStats, []);
    playGameTone('tap');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-[#060312]/96 text-[#FAF5E8] backdrop-blur-md overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Room 3D Coin Games Arcade"
    >
      {/* Animated Luxury Golden-Purple Background */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div
          className="absolute -top-24 left-1/2 h-80 w-80 -translate-x-1/2 rounded-full opacity-25 blur-3xl animate-theme-aurora"
          style={{ background: 'radial-gradient(circle, #F6D57A 0%, #9333EA 55%, transparent 75%)' }}
        />
        <div
          className="absolute -bottom-24 right-4 h-72 w-72 rounded-full opacity-20 blur-3xl animate-theme-aurora"
          style={{ background: 'radial-gradient(circle, #38BDF8 0%, #4C1D95 60%, transparent 80%)' }}
        />
      </div>

      {/* TOP HEADER BAR WITH ROOM BACK NAVIGATION */}
      <header className="relative z-10 border-b border-[#F6D57A]/35 bg-gradient-to-r from-[#1A0833]/95 via-[#110624]/95 to-[#170A2E]/95 px-3.5 py-2.5">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => requestExitNavigation(activeGameMeta ? 'hub' : 'room')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#F6D57A]/55 bg-[#2A104B] px-3 py-2 text-xs font-bold text-[#FCE79E] hover:border-[#FDE047] cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-4 w-4" />
            {activeGameMeta ? 'All Games' : 'Back to Room'}
          </button>

          <div className="min-w-0 text-center">
            <h2 className="truncate font-display text-sm sm:text-base font-extrabold gold-text">
              {activeGameMeta ? activeGameMeta.title : '3D Coin Party Games'}
            </h2>
            <p className="truncate text-[10px] text-[#D8B4FE]">
              {room.title} · Entry From 100 Coins
            </p>
          </div>

          <button
            type="button"
            onClick={() => requestExitNavigation('room')}
            className="rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs font-semibold text-white hover:border-[#F6D57A] cursor-pointer whitespace-nowrap shrink-0"
          >
            Room
          </button>
        </div>
      </header>

      {/* MAIN SCROLLABLE CONTENT */}
      <div className="relative z-10 flex-1 overflow-y-auto px-3.5 py-3.5 pb-10">
        <div className="mx-auto max-w-2xl space-y-4">
          {/* PLAYER PROFILE, LIVE COIN WALLET & SCORE CARD */}
          <section className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border-2 border-[#F6D57A]/50 bg-gradient-to-r from-[#240D47]/90 via-[#170830]/95 to-[#1E0C3D]/90 p-3.5 shadow-[0_8px_28px_rgba(212,175,55,0.18)]">
            <div className="flex items-center gap-3 min-w-0">
              {isRoyalRoleFrame(equippedFrameId) ? (
                <RoyalFramedAvatar
                  frameId={equippedFrameId}
                  photoURL={user.photoURL}
                  name={user.name}
                  avatarColor={user.avatarColor}
                  className="h-14 w-14 shrink-0"
                  initialsClassName="text-xs"
                />
              ) : (
                <div
                  className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-[#FDE047] font-display text-sm font-bold text-[#0D0A04]"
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
              )}

              <div className="min-w-0">
                <p className="truncate font-display text-sm font-extrabold text-white">
                  {user.name}
                </p>
                <p className="text-[11px] text-[#D8B4FE] tabular-nums">
                  Lv.{playerLevel} · ID {user.numericId}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3.5 text-right tabular-nums">
              <div className="rounded-2xl border border-[#FDE047]/45 bg-black/35 px-3 py-1.5 text-left">
                <p className="text-[10px] font-semibold text-[#FCE79E]">My Coins</p>
                <div className="flex items-center gap-1.5">
                  <Coins className="h-4 w-4 text-[#FDE047]" />
                  <span className="font-mono text-base font-black text-[#FDE047]">
                    {liveCoins.toLocaleString()}
                  </span>
                  {onOpenRechargeStore && (
                    <button
                      type="button"
                      onClick={onOpenRechargeStore}
                      title="Recharge Coins"
                      className="ml-1 inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#FDE047] text-[#1A0833] hover:brightness-110 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5 stroke-[3]" />
                    </button>
                  )}
                </div>
              </div>
              <div>
                <p className="text-[10px] text-[#C4B5FD]">Points</p>
                <p className="font-mono text-sm font-extrabold text-sky-300">
                  {stats.totalScore.toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-[10px] text-[#C4B5FD]">3★ Wins</p>
                <p className="font-mono text-sm font-extrabold text-emerald-300">
                  {stats.threeStarWins}
                </p>
              </div>
            </div>
          </section>

          {/* MID-ROUND EXIT GUARD PROMPT */}
          {confirmExitAction && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-amber-400/70 bg-amber-950/80 p-3.5 text-xs">
              <div className="flex items-center gap-2 text-amber-100">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-300" />
                <span>
                  Round in progress ({activeSession?.entryCoins.toLocaleString()} Coins). Finish the round to earn your skill Coin reward!
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmExitAction(null)}
                  className="gold-btn rounded-xl px-3 py-1.5 font-extrabold cursor-pointer"
                >
                  Keep Playing
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const dest = confirmExitAction;
                    setConfirmExitAction(null);
                    setActiveSession(null);
                    setActiveGameId(null);
                    setLastResult(null);
                    if (dest === 'room') onClose();
                  }}
                  className="rounded-xl border border-white/25 bg-black/40 px-3 py-1.5 font-bold text-white cursor-pointer"
                >
                  Exit Anyway
                </button>
              </div>
            </div>
          )}

          {/* INSUFFICIENT COINS / ERROR BANNER */}
          {statusError && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-400/60 bg-rose-950/75 px-3.5 py-2.5 text-xs text-rose-100">
              <span>{statusError.text}</span>
              <div className="flex items-center gap-2">
                {statusError.needsRecharge && onOpenRechargeStore && (
                  <button
                    type="button"
                    onClick={onOpenRechargeStore}
                    className="gold-btn rounded-xl px-3 py-1.5 text-[11px] font-extrabold cursor-pointer"
                  >
                    + Recharge Coins
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setStatusError(null)}
                  className="rounded-lg border border-white/20 px-2 py-1 text-[11px] cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          {/* ROOM PARTICIPATION + HUB NAVIGATION BAR (when not inside a game) */}
          {!activeGameMeta && (
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1 rounded-2xl border border-[#F6D57A]/35 bg-[#140728] p-1">
                {(
                  [
                    { id: 'games', label: 'Games (6)', icon: Gamepad2 },
                    { id: 'players', label: `Players (${roomParticipants.length})`, icon: Users },
                    { id: 'history', label: `My History (${history.length})`, icon: History },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  const active = tab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTab(item.id)}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        active
                          ? 'gold-btn'
                          : 'text-[#D8B4FE] hover:text-white'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {item.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                disabled={inviteCooldown}
                onClick={() => handleInviteMembers()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/50 bg-sky-500/20 px-3 py-2 text-xs font-bold text-sky-100 hover:bg-sky-500/30 cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                <Send className="h-3.5 w-3.5" />
                {inviteCooldown ? 'Invited!' : 'Invite Room'}
              </button>
            </div>
          )}

          {/* =============================================================== */}
          {/* VIEW A: ACTIVE SELECTED 3D GAME INSIDE ROOM                     */}
          {/* =============================================================== */}
          {activeGameMeta ? (
            <div className="space-y-4">
              {/* Active Game Hero Card with Golden Border */}
              <div
                className={`rounded-3xl border-2 border-[#F6D57A]/65 bg-gradient-to-br ${activeGameMeta.gradientBg} p-4 shadow-[0_12px_36px_rgba(0,0,0,0.5)] space-y-4`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={activeGameMeta.image}
                      alt={activeGameMeta.title}
                      referrerPolicy="no-referrer"
                      className="h-14 w-14 shrink-0 rounded-2xl border-2 border-[#FDE047] object-cover shadow-md"
                    />
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#FCE79E]">
                        {activeGameMeta.badgeText} · Entry {(activeSession?.entryCoins ?? lastResult?.entryCoins ?? selectedEntryCoins).toLocaleString()} Coins
                      </p>
                      <h3 className="truncate font-display text-base font-extrabold text-white">
                        {activeGameMeta.title}
                      </h3>
                      <p className="text-[11px] text-white/80 line-clamp-1">
                        {activeGameMeta.howToPlay}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={inviteCooldown}
                    onClick={() => handleInviteMembers(activeGameMeta.title)}
                    className="shrink-0 rounded-xl border border-white/25 bg-black/35 px-2.5 py-1.5 text-[11px] font-bold text-[#FCE79E] hover:border-[#FDE047] cursor-pointer disabled:opacity-50"
                  >
                    {inviteCooldown ? 'Sent!' : 'Call Room'}
                  </button>
                </div>

                {/* Live Result Display Overlay Banner when round finishes */}
                {lastResult && (
                  <div className="rounded-2xl border-2 border-[#FDE047] bg-[#140728]/95 p-4 text-center space-y-3 shadow-[0_0_28px_rgba(253,224,71,0.3)]">
                    <div className="flex items-center justify-center gap-2">
                      <Trophy className="h-6 w-6 text-[#FDE047]" />
                      <span className="font-display text-lg font-extrabold gold-text">
                        Game Result
                      </span>
                    </div>
                    <GameStarsDisplay stars={lastResult.stars} />
                    <div className="space-y-1">
                      <p className="inline-flex items-center justify-center gap-1.5 font-mono text-2xl font-black text-[#FDE047] tabular-nums">
                        <Coins className="h-6 w-6" />
                        +{lastResult.rewardCoins.toLocaleString()} Coins
                      </p>
                      <p className="text-[11px] font-semibold text-emerald-300 tabular-nums">
                        Score: {lastResult.score.toLocaleString()} Pts · Entry: {lastResult.entryCoins.toLocaleString()} Coins ({lastResult.netCoins >= 0 ? `+${lastResult.netCoins}` : lastResult.netCoins} Net)
                      </p>
                    </div>
                    <p className="text-xs text-[#D8B4FE]">{lastResult.summary}</p>

                    {/* Tier selector for Play Again */}
                    <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1">
                      {GAME_COIN_TIERS.map((tier) => (
                        <button
                          key={tier}
                          type="button"
                          onClick={() => setSelectedEntryCoins(tier)}
                          className={`rounded-xl px-2.5 py-1 text-[11px] font-bold tabular-nums cursor-pointer ${
                            selectedEntryCoins === tier
                              ? 'bg-[#FDE047] text-[#1A0833]'
                              : 'border border-white/20 bg-white/5 text-[#FCE79E] hover:bg-white/10'
                          }`}
                        >
                          {tier} Coins
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 pt-1">
                      <button
                        type="button"
                        disabled={startingGameId !== null}
                        onClick={() => handleStartCoinGame(activeGameMeta.id, selectedEntryCoins)}
                        className="gold-btn rounded-xl py-2.5 text-xs font-extrabold disabled:opacity-50 cursor-pointer"
                      >
                        {startingGameId === activeGameMeta.id
                          ? 'Starting...'
                          : `Play Again (${selectedEntryCoins} Coins)`}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveGameId(null);
                          setLastResult(null);
                        }}
                        className="rounded-xl border border-[#F6D57A]/50 bg-white/10 py-2.5 text-xs font-bold text-[#FCE79E] hover:bg-white/15 cursor-pointer"
                      >
                        Other Games
                      </button>
                    </div>
                  </div>
                )}

                {/* Interactive Game Canvas/Board */}
                <div key={gameKey}>
                  {activeGameMeta.id === 'farm-animals' && (
                    <FarmAnimalsGame
                      onFinish={(res) =>
                        handleFinishRound(activeGameMeta.id, activeGameMeta.title, res)
                      }
                    />
                  )}
                  {activeGameMeta.id === 'fruit-collection' && (
                    <FruitCollectionGame
                      onFinish={(res) =>
                        handleFinishRound(activeGameMeta.id, activeGameMeta.title, res)
                      }
                    />
                  )}
                  {activeGameMeta.id === 'vegetable-collection' && (
                    <VegetableCollectionGame
                      onFinish={(res) =>
                        handleFinishRound(activeGameMeta.id, activeGameMeta.title, res)
                      }
                    />
                  )}
                  {activeGameMeta.id === 'colorful-treasure' && (
                    <ColorfulTreasureGame
                      onFinish={(res) =>
                        handleFinishRound(activeGameMeta.id, activeGameMeta.title, res)
                      }
                    />
                  )}
                  {activeGameMeta.id === 'royal-wheel' && (
                    <RoyalWheelSkillGame
                      onFinish={(res) =>
                        handleFinishRound(activeGameMeta.id, activeGameMeta.title, res)
                      }
                    />
                  )}
                  {activeGameMeta.id === 'fruit-puzzle' && (
                    <FruitPuzzleMatchGame
                      onFinish={(res) =>
                        handleFinishRound(activeGameMeta.id, activeGameMeta.title, res)
                      }
                    />
                  )}
                </div>

                {/* Live Room Member Strip inside Active Game */}
                <div className="flex items-center justify-between gap-2 border-t border-white/15 pt-3 text-[11px] text-white/85">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <div className="flex -space-x-2">
                      {roomParticipants.slice(0, 5).map((member) => (
                        <div
                          key={member.id}
                          className="flex h-6 w-6 items-center justify-center rounded-full border border-[#FDE047] text-[9px] font-bold text-[#0D0A04] overflow-hidden"
                          style={{ backgroundColor: member.avatarColor }}
                          title={member.name}
                        >
                          {member.photoURL ? (
                            <img
                              src={member.photoURL}
                              alt={member.name}
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            getInitials(member.name)
                          )}
                        </div>
                      ))}
                    </div>
                    <span className="truncate">
                      {roomParticipants.length} members in {room.title}
                    </span>
                  </div>
                  <span className="font-mono text-[10px] text-[#FCE79E] shrink-0">
                    In-App Coins Skill Play
                  </span>
                </div>
              </div>
            </div>
          ) : tab === 'games' ? (
            /* =============================================================== */
            /* VIEW B: 6 COLORFUL 3D COIN GAMES HUB                            */
            /* =============================================================== */
            <div className="space-y-3.5">
              {/* COIN ENTRY TIER SELECTOR STARTING FROM 100 COINS */}
              <div className="rounded-3xl border border-[#F6D57A]/45 bg-[#160830]/90 p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Coins className="h-4 w-4 text-[#FDE047]" />
                    <span className="font-display text-xs sm:text-sm font-extrabold text-[#FCE79E]">
                      Select Coin Entry (Starts at 100 Coins)
                    </span>
                  </div>
                  <span className="text-[11px] font-semibold text-emerald-300 tabular-nums">
                    Skill Rewards: 1★ {computeSkillRewardCoins(selectedEntryCoins, 1)} · 2★ {computeSkillRewardCoins(selectedEntryCoins, 2)} · 3★ {computeSkillRewardCoins(selectedEntryCoins, 3)} Coins
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-2">
                  {GAME_COIN_TIERS.map((tier) => {
                    const active = selectedEntryCoins === tier;
                    return (
                      <button
                        key={tier}
                        type="button"
                        onClick={() => {
                          setSelectedEntryCoins(tier);
                          setStatusError(null);
                          playGameTone('tap');
                        }}
                        className={`rounded-2xl py-2 text-xs font-black tabular-nums transition-all cursor-pointer ${
                          active
                            ? 'gold-btn shadow-[0_0_16px_rgba(253,224,71,0.35)]'
                            : 'border border-[#F6D57A]/35 bg-black/35 text-[#FCE79E] hover:border-[#FDE047]'
                        }`}
                      >
                        {tier.toLocaleString()} Coins
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
                {ROOM_GAMES.map((game) => {
                  const isBusy = startingGameId === game.id;
                  return (
                    <article
                      key={game.id}
                      className={`group flex flex-col overflow-hidden rounded-3xl border-2 border-[#F6D57A]/65 bg-gradient-to-b ${game.gradientBg} shadow-[0_10px_28px_rgba(0,0,0,0.45)] transition-transform duration-200 hover:-translate-y-0.5`}
                    >
                      <button
                        type="button"
                        disabled={startingGameId !== null}
                        onClick={() => handleStartCoinGame(game.id, selectedEntryCoins)}
                        className="relative aspect-square w-full overflow-hidden bg-black/30 cursor-pointer disabled:opacity-70"
                      >
                        <img
                          src={game.image}
                          alt={game.title}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-white/10"
                        />
                        <span
                          className="absolute bottom-2 left-2 text-[10px] font-extrabold uppercase tracking-wider drop-shadow"
                          style={{ color: game.accentHex }}
                        >
                          {game.badgeText}
                        </span>
                        <span className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-xl border border-[#FDE047]/60 bg-black/65 px-2 py-0.5 font-mono text-[10px] font-extrabold text-[#FDE047] backdrop-blur-sm">
                          <Coins className="h-3 w-3" />
                          {selectedEntryCoins}+
                        </span>
                      </button>

                      <div className="flex flex-1 flex-col justify-between p-3 space-y-2.5">
                        <div className="space-y-0.5">
                          <h3 className="font-display text-sm font-extrabold text-white truncate">
                            {game.title}
                          </h3>
                          <p className="line-clamp-2 text-[11px] leading-snug text-white/75">
                            {game.subtitle}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={startingGameId !== null}
                          onClick={() => handleStartCoinGame(game.id, selectedEntryCoins)}
                          className="w-full rounded-xl bg-gradient-to-r from-[#D4AF37] via-[#FDE047] to-[#F59E0B] py-2.5 text-xs font-black text-[#1A0833] shadow-[0_4px_12px_rgba(253,224,71,0.3)] hover:brightness-110 disabled:opacity-50 cursor-pointer tabular-nums"
                        >
                          {isBusy ? 'Starting...' : `Play · ${selectedEntryCoins} Coins`}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          ) : tab === 'players' ? (
            /* =============================================================== */
            /* VIEW C: ROOM MEMBER PARTICIPATION                               */
            /* =============================================================== */
            <section className="rounded-3xl border-2 border-[#F6D57A]/45 bg-[#130628]/90 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                <div>
                  <h3 className="font-display text-sm font-extrabold gold-text">
                    Room Member Participation
                  </h3>
                  <p className="text-[11px] text-[#D8B4FE]">
                    Active members in {room.title} · Tap Challenge to invite everyone in chat
                  </p>
                </div>
                <Crown className="h-5 w-5 text-[#FDE047]" />
              </div>

              <div className="space-y-2">
                {roomParticipants.map((member) => {
                  const isMe = member.id === user.id;
                  return (
                    <div
                      key={member.id}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 px-3 py-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-[#F6D57A] font-display text-xs font-bold text-[#0D0A04] overflow-hidden"
                          style={{ backgroundColor: member.avatarColor }}
                        >
                          {member.photoURL ? (
                            <img
                              src={member.photoURL}
                              alt={member.name}
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            getInitials(member.name)
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-white">
                            {member.name} {isMe ? '(You)' : ''}
                          </p>
                          <p className="text-[10px] text-[#C4B5FD]">
                            {member.role} {member.numericId ? `· ID ${member.numericId}` : ''}
                          </p>
                        </div>
                      </div>

                      {isMe ? (
                        <span className="font-mono text-xs font-bold text-[#FDE047] tabular-nums">
                          {liveCoins.toLocaleString()} Coins
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            onShareToChat(
                              `[Games Challenge] ${user.name} invited ${member.name} to play 100+ Coin 3D Party Games!`
                            );
                            playGameTone('bonus');
                          }}
                          className="rounded-xl border border-[#F6D57A]/50 bg-[#D4AF37]/20 px-3 py-1.5 text-[11px] font-bold text-[#FCE79E] hover:bg-[#D4AF37]/30 cursor-pointer whitespace-nowrap"
                        >
                          Challenge
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          ) : (
            /* =============================================================== */
            /* VIEW D: MY HISTORY                                              */
            /* =============================================================== */
            <section className="rounded-3xl border-2 border-[#F6D57A]/45 bg-[#130628]/90 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                <div>
                  <h3 className="font-display text-sm font-extrabold gold-text">
                    My Game History
                  </h3>
                  <p className="text-[11px] text-[#D8B4FE]">
                    Your completed Coin rounds, rewards &amp; scores inside Chinki Party Live rooms
                  </p>
                </div>
                {history.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearHistory}
                    className="inline-flex items-center gap-1 rounded-xl border border-rose-400/45 bg-rose-500/15 px-2.5 py-1.5 text-[11px] font-bold text-rose-200 hover:bg-rose-500/25 cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                    Clear
                  </button>
                )}
              </div>

              {history.length === 0 ? (
                <div className="py-10 text-center space-y-2">
                  <Sparkles className="mx-auto h-8 w-8 text-[#F6D57A]/70" />
                  <p className="font-display text-sm font-bold text-[#FCE79E]">
                    No Games Played Yet
                  </p>
                  <p className="text-xs text-[#C4B5FD]">
                    Pick any of the 6 colorful 3D Coin games (starting at 100 Coins) to start!
                  </p>
                  <button
                    type="button"
                    onClick={() => setTab('games')}
                    className="gold-btn mt-2 rounded-xl px-5 py-2 text-xs font-extrabold cursor-pointer"
                  >
                    Browse 6 Games
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {history.map((item) => {
                    const meta = ROOM_GAMES.find((g) => g.id === item.gameId);
                    const rewardCoins = Number(item.rewardCoins) || 0;
                    const entryCoins = Number(item.entryCoins) || 0;
                    return (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-purple-400/25 bg-[#1B0A38]/85 p-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {meta && (
                            <img
                              src={meta.image}
                              alt={item.gameTitle}
                              referrerPolicy="no-referrer"
                              className="h-12 w-12 shrink-0 rounded-xl border border-[#F6D57A]/50 object-cover"
                            />
                          )}
                          <div className="min-w-0">
                            <p className="truncate font-display text-xs sm:text-sm font-bold text-white">
                              {item.gameTitle}
                            </p>
                            <p className="truncate text-[11px] text-[#D8B4FE]">
                              {item.summary}
                            </p>
                            <p className="mt-0.5 inline-flex items-center gap-1 text-[10px] text-[#A996CE]">
                              <Clock className="h-3 w-3" />
                              {item.roomTitle} · {formatRelativeTime(item.timestamp)}
                            </p>
                          </div>
                        </div>

                        <div className="shrink-0 text-right tabular-nums space-y-0.5">
                          <p className="font-mono text-sm font-extrabold text-[#FDE047]">
                            +{rewardCoins.toLocaleString()} Coins
                          </p>
                          <p className="text-[10px] text-sky-300">
                            {entryCoins > 0 ? `Entry ${entryCoins} · ` : ''}{item.score} Pts
                          </p>
                          <p className="text-xs text-[#FDE047]">{'★'.repeat(item.stars)}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
