import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AgencyApplication,
  AuthProviderMethod,
  ClientToServerMessage,
  CpPartner,
  DirectoryUser,
  DjState,
  DjTrackId,
  EntryItemOverride,
  FamilyGroup,
  GiftBurst,
  GiftTransaction,
  HiringBannerConfig,
  InventoryItemRecord,
  LevelMilestone,
  LuckyBackupRoundResult,
  LuckyGiftItem,
  NotificationItem,
  PartyRoom,
  PartyRoomSummary,
  ProfileVisitor,
  ReactionBurst,
  RoomArrivalBurst,
  RoomCategory,
  ScheduledParty,
  ServerToClientMessage,
  StoreCategory,
  StoreItem,
  StoreItemOverride,
  TaskItem,
  ThemeItemOverride,
  UserGender,
  UserProfile,
  WalletExchangeDirection,
  WalletExchangeSettings,
} from './types';
import {
  AVATAR_COLORS,
  DEFAULT_LUCKY_GIFTS,
  GIFT_CATALOG,
  ROYAL_PROFILE_COVER,
  SVIP_TIERS,
  computeUserLevel,
  generateNumericId,
} from './lib/constants';
import { partyAudio } from './lib/audioEngine';
import { TopBar, type AppTab } from './components/TopBar';
import { BottomNav } from './components/BottomNav';
import { DiscoverView } from './components/DiscoverView';
import { PartyRoomView } from './components/PartyRoomView';
import { ScheduleView } from './components/ScheduleView';
import { ProfileView } from './components/ProfileView';
import { HostRoomModal } from './components/HostRoomModal';
import { QuickModals, type QuickModalKind } from './components/QuickModals';
import { RechargeStoreModal, type VerifiedPaymentPayload } from './components/RechargeStoreModal';
import { MyItemsModal } from './components/MyItemsModal';
import { DailyLoginModal } from './components/DailyLoginModal';
import { WalletExchangeModal } from './components/WalletExchangeModal';
import { LoginScreen } from './components/OnboardingScreens';
import { OfflineIndicator } from './components/PWAInstallButton';
import { setServerShareBaseUrl } from './lib/shareUrl';

const PROFILE_STORAGE_KEY = 'chinki-party-live-profile-v1';

interface LegacyProfileShape extends Partial<UserProfile> {
  equippedFrameId?: string | null;
  equippedBadgeId?: string | null;
  equippedEntranceId?: string | null;
  equippedMicId?: string | null;
}

function loadOrCreateProfile(): UserProfile {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as LegacyProfileShape;
      if (
        parsed &&
        parsed.id &&
        parsed.name &&
        parsed.hasCompletedLogin === true &&
        parsed.authProvider &&
        !/^Guest(\s+\d+)?$/i.test(parsed.name.trim()) &&
        !parsed.id.startsWith('guest-') &&
        !parsed.id.startsWith('test-')
      ) {
        const equippedByCategory: Partial<Record<StoreCategory, string>> =
          parsed.equippedByCategory && typeof parsed.equippedByCategory === 'object'
            ? { ...parsed.equippedByCategory }
            : {};
        if (parsed.equippedFrameId && !equippedByCategory.Frame) {
          equippedByCategory.Frame = parsed.equippedFrameId;
        }
        if (parsed.equippedBadgeId && !equippedByCategory['Entry Tag']) {
          equippedByCategory['Entry Tag'] = parsed.equippedBadgeId;
        }
        if (parsed.equippedEntranceId && !equippedByCategory['Car Entry']) {
          equippedByCategory['Car Entry'] = parsed.equippedEntranceId;
        }
        if (parsed.equippedMicId && !equippedByCategory['Mic Voice']) {
          equippedByCategory['Mic Voice'] = parsed.equippedMicId;
        }

        return {
          id: parsed.id,
          numericId: parsed.numericId || generateNumericId(parsed.id),
          name: parsed.name,
          bio: parsed.bio || 'Here for live voice rooms, music, and friends forever.',
          avatarColor: parsed.avatarColor || '#D4AF37',
          photoURL: parsed.photoURL,
          coverURL: parsed.coverURL || ROYAL_PROFILE_COVER,
          birthday: typeof parsed.birthday === 'string' ? parsed.birthday : '',
          gender:
            parsed.gender === 'Male' || parsed.gender === 'Female' || parsed.gender === 'Other'
              ? parsed.gender
              : '',
          coins: typeof parsed.coins === 'number' ? parsed.coins : 0,
          beans: typeof parsed.beans === 'number' ? parsed.beans : 0,
          gems: typeof parsed.gems === 'number' ? parsed.gems : 0,
          xp: typeof parsed.xp === 'number' ? parsed.xp : 0,
          svipLevel: typeof parsed.svipLevel === 'number' ? parsed.svipLevel : 0,
          giftsSent: typeof parsed.giftsSent === 'number' ? parsed.giftsSent : 0,
          partiesHosted: typeof parsed.partiesHosted === 'number' ? parsed.partiesHosted : 0,
          messagesSent: typeof parsed.messagesSent === 'number' ? parsed.messagesSent : 0,
          gamesPlayed: typeof parsed.gamesPlayed === 'number' ? parsed.gamesPlayed : 0,
          following: Array.isArray(parsed.following) ? parsed.following : [],
          ownedItems: Array.isArray(parsed.ownedItems) ? parsed.ownedItems : [],
          equippedByCategory,
          claimedTasks: Array.isArray(parsed.claimedTasks) ? parsed.claimedTasks : [],
          claimedLevelRewards: Array.isArray(parsed.claimedLevelRewards) ? parsed.claimedLevelRewards : [],
          cpPartner: parsed.cpPartner || null,
          familyId: parsed.familyId || null,
          agencyId: parsed.agencyId || null,
          bagGifts:
            parsed.bagGifts && typeof parsed.bagGifts === 'object'
              ? parsed.bagGifts
              : {},
          inventoryItems: Array.isArray(parsed.inventoryItems) ? parsed.inventoryItems : [],
          hasCompletedLogin: true,
          authProvider: parsed.authProvider,
          email: typeof parsed.email === 'string' ? parsed.email : undefined,
          phone: typeof parsed.phone === 'string' ? parsed.phone : undefined,
          ownedRoomId: typeof parsed.ownedRoomId === 'string' ? parsed.ownedRoomId : null,
        };
      }
    }
  } catch {
    // Ignore storage issues
  }

  const profile: UserProfile = {
    id: '',
    numericId: '',
    name: '',
    bio: 'Here for live voice rooms, music, and friends forever.',
    avatarColor: AVATAR_COLORS[0],
    coverURL: ROYAL_PROFILE_COVER,
    birthday: '',
    gender: '',
    coins: 0,
    beans: 0,
    gems: 0,
    xp: 0,
    svipLevel: 0,
    giftsSent: 0,
    partiesHosted: 0,
    messagesSent: 0,
    gamesPlayed: 0,
    following: [],
    ownedItems: [],
    equippedByCategory: {},
    claimedTasks: [],
    claimedLevelRewards: [],
    cpPartner: null,
    familyId: null,
    agencyId: null,
    bagGifts: {},
    inventoryItems: [],
    hasCompletedLogin: false,
    ownedRoomId: null,
  };
  try {
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage issues
  }
  return profile;
}

export default function App() {
  const [user, setUser] = useState<UserProfile>(() => loadOrCreateProfile());
  const [activeTab, setActiveTab] = useState<AppTab>('discover');
  const [rooms, setRooms] = useState<PartyRoomSummary[]>([]);
  const [schedule, setSchedule] = useState<ScheduledParty[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [followerCount, setFollowerCount] = useState(0);
  const [visitors, setVisitors] = useState<ProfileVisitor[]>([]);
  const [families, setFamilies] = useState<FamilyGroup[]>([]);
  const [agencies, setAgencies] = useState<AgencyApplication[]>([]);
  const [directoryUsers, setDirectoryUsers] = useState<DirectoryUser[]>([]);
  const [sentGiftHistory, setSentGiftHistory] = useState<GiftTransaction[]>([]);
  const [receivedGiftHistory, setReceivedGiftHistory] = useState<GiftTransaction[]>([]);
  const [luckyGifts, setLuckyGifts] = useState<LuckyGiftItem[]>(DEFAULT_LUCKY_GIFTS);
  const [hiringBanner, setHiringBanner] = useState<HiringBannerConfig>({
    title: 'Chinki Party Live Official Hiring',
    subtitle: 'Join our elite team & earn weekly cash rewards!',
    whatsappNumber: '9034364566',
    roles: ['Hiring Manager', 'Official Team', 'Super Admin', 'Customer Support'],
    isActive: true,
    updatedAt: Date.now(),
  });
  const [luckyRoundsHistory, setLuckyRoundsHistory] = useState<LuckyBackupRoundResult[]>([]);
  const [lastLuckyRound, setLastLuckyRound] = useState<LuckyBackupRoundResult | null>(null);
  const [activeRoom, setActiveRoom] = useState<PartyRoom | null>(null);
  const [myPermanentRoom, setMyPermanentRoom] = useState<PartyRoomSummary | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<'connecting' | 'connected' | 'disconnected'>('connecting');
  const [loadingRooms, setLoadingRooms] = useState(true);
  const [hostModalOpen, setHostModalOpen] = useState(false);
  const [rechargeModalOpen, setRechargeModalOpen] = useState(false);
  const [rechargeModalTab, setRechargeModalTab] = useState<'store' | 'history'>('store');
  const [myItemsOpen, setMyItemsOpen] = useState(false);
  const [dailyLoginOpen, setDailyLoginOpen] = useState(false);
  const [walletExchangeOpen, setWalletExchangeOpen] = useState(false);
  const [walletExchangeDirection, setWalletExchangeDirection] =
    useState<WalletExchangeDirection>('coins_to_diamonds');
  const [walletExchangeSettings, setWalletExchangeSettings] =
    useState<WalletExchangeSettings | null>(null);
  const [entryItemOverrides, setEntryItemOverrides] = useState<
    Record<string, EntryItemOverride>
  >({});
  const [storeItemOverrides, setStoreItemOverrides] = useState<
    Record<string, StoreItemOverride>
  >({});
  const [themeItemOverrides, setThemeItemOverrides] = useState<
    Record<string, ThemeItemOverride>
  >({});
  const [quickModal, setQuickModal] = useState<QuickModalKind>(null);
  const [reactions, setReactions] = useState<ReactionBurst[]>([]);
  const [gifts, setGifts] = useState<GiftBurst[]>([]);
  const [arrivals, setArrivals] = useState<RoomArrivalBurst[]>([]);
  const [sfxNotice, setSfxNotice] = useState<string | null>(null);
  const [seatInvite, setSeatInvite] = useState<{
    roomId: string;
    roomTitle: string;
    seatIndex: number;
    inviterName: string;
  } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeRoomIdRef = useRef<string | null>(null);
  const userRef = useRef<UserProfile>(user);
  const luckyGiftsRef = useRef<LuckyGiftItem[]>(luckyGifts);
  const rtcSubscribersRef = useRef<Set<(msg: ServerToClientMessage) => void>>(new Set());

  useEffect(() => {
    luckyGiftsRef.current = luckyGifts;
  }, [luckyGifts]);

  useEffect(() => {
    userRef.current = user;
    try {
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(user));
    } catch {
      // Ignore storage issues
    }
  }, [user]);

  useEffect(() => {
    activeRoomIdRef.current = activeRoom?.id ?? null;
  }, [activeRoom?.id]);

  const showToast = useCallback((message: string) => {
    setToast(message);
    setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 3200);
  }, []);

  const sendWs = useCallback((payload: ClientToServerMessage) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }, []);

  const subscribeRtc = useCallback((handler: (msg: ServerToClientMessage) => void) => {
    rtcSubscribersRef.current.add(handler);
    return () => {
      rtcSubscribersRef.current.delete(handler);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/config')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { shareBaseUrl?: string } | null) => {
        if (!cancelled && data?.shareBaseUrl) {
          setServerShareBaseUrl(data.shareBaseUrl);
        }
      })
      .catch(() => {
        // Ignore config hiccups — client fallback still normalizes ais-dev- -> ais-pre-
      });

    fetch('/api/rooms')
      .then((res) => res.json())
      .then(
        (data: {
          rooms?: PartyRoomSummary[];
          schedule?: ScheduledParty[];
          notifications?: NotificationItem[];
        }) => {
          if (cancelled) return;
          if (Array.isArray(data.rooms)) setRooms(data.rooms);
          if (Array.isArray(data.schedule)) setSchedule(data.schedule);
          if (Array.isArray(data.notifications)) setNotifications(data.notifications);
        }
      )
      .catch(() => {
        if (!cancelled) showToast('Could not load live rooms.');
      })
      .finally(() => {
        if (!cancelled) setLoadingRooms(false);
      });

    fetch('/api/lucky-gifts')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { luckyGifts?: LuckyGiftItem[] } | null) => {
        if (!cancelled && Array.isArray(data?.luckyGifts)) {
          setLuckyGifts(data.luckyGifts);
        }
      })
      .catch(() => {
        // Fallback keeps defaults until WebSocket connects
      });

    fetch('/api/hiring-banner')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { hiringBanner?: HiringBannerConfig } | null) => {
        if (!cancelled && data?.hiringBanner) {
          setHiringBanner(data.hiringBanner);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [showToast]);

  const refreshSocial = useCallback(async (userId: string) => {
    try {
      const res = await fetch(`/api/social/${encodeURIComponent(userId)}`);
      if (!res.ok) return;
      const data = (await res.json()) as {
        followerCount?: number;
        wallet?: { coins: number; beans: number; gems: number };
        unlocks?: { vipLevel: number; ownedItems: string[] };
        inventoryItems?: InventoryItemRecord[];
        equippedByCategory?: Partial<Record<StoreCategory | 'VIP' | 'Gift', string>>;
        visitors?: ProfileVisitor[];
        families?: FamilyGroup[];
        agencies?: AgencyApplication[];
        cpPartner?: CpPartner | null;
        users?: DirectoryUser[];
        sentGifts?: GiftTransaction[];
        receivedGifts?: GiftTransaction[];
      };
      if (typeof data.followerCount === 'number') setFollowerCount(data.followerCount);
      if (Array.isArray(data.visitors)) setVisitors(data.visitors);
      if (Array.isArray(data.families)) setFamilies(data.families);
      if (Array.isArray(data.agencies)) setAgencies(data.agencies);
      if (Array.isArray(data.users)) setDirectoryUsers(data.users);
      if (Array.isArray(data.sentGifts)) setSentGiftHistory(data.sentGifts);
      if (Array.isArray(data.receivedGifts)) setReceivedGiftHistory(data.receivedGifts);
      if (data.wallet || data.unlocks || data.inventoryItems || data.equippedByCategory || data.cpPartner !== undefined) {
        setUser((prev) => ({
          ...prev,
          coins: data.wallet ? data.wallet.coins : prev.coins,
          beans: data.wallet ? data.wallet.beans : prev.beans,
          gems: data.wallet ? data.wallet.gems : prev.gems,
          svipLevel: data.unlocks ? Math.max(prev.svipLevel, data.unlocks.vipLevel) : prev.svipLevel,
          ownedItems: data.unlocks
            ? Array.from(new Set([...prev.ownedItems, ...data.unlocks.ownedItems]))
            : prev.ownedItems,
          inventoryItems: Array.isArray(data.inventoryItems)
            ? data.inventoryItems
            : prev.inventoryItems,
          equippedByCategory: data.equippedByCategory
            ? data.equippedByCategory
            : prev.equippedByCategory,
          cpPartner:
            data.cpPartner !== undefined ? data.cpPartner ?? null : prev.cpPartner,
        }));
      }
      const luckyRes = await fetch(`/api/lucky-backup/history?userId=${encodeURIComponent(userId)}`);
      if (luckyRes.ok) {
        const luckyData = (await luckyRes.json()) as { rounds?: LuckyBackupRoundResult[] };
        if (Array.isArray(luckyData.rounds)) {
          setLuckyRoundsHistory(luckyData.rounds);
        }
      }
    } catch {
      // Ignore network hiccups
    }
  }, []);

  const refreshMyPermanentRoom = useCallback(async (userId: string) => {
    try {
      const res = await fetch(`/api/users/${encodeURIComponent(userId)}/room`);
      if (!res.ok) return;
      const data = (await res.json()) as { room?: PartyRoomSummary | null };
      const owned = data.room ?? null;
      setMyPermanentRoom(owned);
      setUser((prev) => {
        const nextOwnedId = owned?.id ?? null;
        if (prev.ownedRoomId === nextOwnedId) return prev;
        return { ...prev, ownedRoomId: nextOwnedId };
      });
    } catch {
      // Ignore network hiccups
    }
  }, []);

  useEffect(() => {
    if (!user.hasCompletedLogin) {
      return;
    }
    void refreshMyPermanentRoom(user.id);
  }, [user.id, user.hasCompletedLogin, refreshMyPermanentRoom]);

  // Sync user profile to server directory and refresh social/wallet state
  useEffect(() => {
    if (!user.hasCompletedLogin) return;
    const levelInfo = computeUserLevel(user.xp);
    void fetch('/api/profile/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: user.id,
        numericId: user.numericId,
        name: user.name,
        bio: user.bio,
        avatarColor: user.avatarColor,
        photoURL: user.photoURL,
        birthday: user.birthday,
        gender: user.gender,
        email: user.email,
        phone: user.phone,
        authProvider: user.authProvider,
        level: levelInfo.level,
        svipLevel: user.svipLevel,
      }),
    });
    void refreshSocial(user.id);
  }, [
    user.hasCompletedLogin,
    user.id,
    user.numericId,
    user.name,
    user.bio,
    user.avatarColor,
    user.photoURL,
    user.birthday,
    user.gender,
    user.email,
    user.phone,
    user.xp,
    user.svipLevel,
    refreshSocial,
  ]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const inviterParam = params.get('invite') || params.get('ref');
    const roomParam = params.get('room');

    if (roomParam && userRef.current.hasCompletedLogin) {
      fetch(`/api/invite/${encodeURIComponent(roomParam)}`)
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { room?: PartyRoomSummary | null } | null) => {
          if (data?.room) {
            setActiveTab('stage');
            sendWs({
              type: 'room:join',
              roomId: data.room.id,
              user: {
                id: userRef.current.id,
                numericId: userRef.current.numericId,
                name: userRef.current.name,
                avatarColor: userRef.current.avatarColor,
                photoURL: userRef.current.photoURL,
              },
            });
          } else {
            showToast('This invited room has ended or is no longer live.');
          }
        })
        .catch(() => {
          // Fallback handled by ws.onopen
        });
    }

    if (inviterParam && inviterParam !== userRef.current.id && inviterParam !== userRef.current.numericId) {
      void fetch(`/api/profile/${encodeURIComponent(inviterParam)}/visit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          visitorId: userRef.current.id,
          visitorName: userRef.current.name,
          numericId: userRef.current.numericId,
          avatarColor: userRef.current.avatarColor,
        }),
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { inviter?: { name?: string } | null; activeRoom?: PartyRoomSummary | null } | null) => {
          const inviterName = data?.inviter?.name;
          if (!roomParam && data?.activeRoom && userRef.current.hasCompletedLogin) {
            showToast(
              inviterName
                ? `Joined ${inviterName}'s live room via invite link!`
                : 'Joined your friend’s live room via invite link!'
            );
            setActiveTab('stage');
            sendWs({
              type: 'room:join',
              roomId: data.activeRoom.id,
              user: {
                id: userRef.current.id,
                numericId: userRef.current.numericId,
                name: userRef.current.name,
                avatarColor: userRef.current.avatarColor,
                photoURL: userRef.current.photoURL,
              },
            });
          } else if (inviterName) {
            showToast(`Welcome! You joined via ${inviterName}'s invite link.`);
          } else {
            showToast('Welcome! You joined via a friend invite link.');
          }
        })
        .catch(() => {
          showToast('Welcome! You joined via a friend invite link.');
        });
    }
  }, [showToast, sendWs]);

  useEffect(() => {
    let unmounted = false;

    const connect = () => {
      if (unmounted) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws`;
      setConnectionStatus('connecting');

      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        if (unmounted) {
          ws.close();
          return;
        }
        setConnectionStatus('connected');
        const currentUser = userRef.current;
        if (!currentUser.hasCompletedLogin) return;
        ws.send(
          JSON.stringify({
            type: 'profile:update',
            user: {
              id: currentUser.id,
              numericId: currentUser.numericId,
              name: currentUser.name,
              avatarColor: currentUser.avatarColor,
              photoURL: currentUser.photoURL,
            },
          })
        );

        const params = new URLSearchParams(window.location.search);
        const targetRoomId = activeRoomIdRef.current || params.get('room');
        if (targetRoomId) {
          ws.send(
            JSON.stringify({
              type: 'room:join',
              roomId: targetRoomId,
              user: {
                id: currentUser.id,
                numericId: currentUser.numericId,
                name: currentUser.name,
                avatarColor: currentUser.avatarColor,
                photoURL: currentUser.photoURL,
              },
            })
          );
          if (params.get('room')) {
            setActiveTab('stage');
          }
        } else {
          const inviterParam = params.get('invite') || params.get('ref');
          if (inviterParam && inviterParam !== currentUser.id && inviterParam !== currentUser.numericId) {
            fetch(`/api/invite/${encodeURIComponent(inviterParam)}`)
              .then((res) => (res.ok ? res.json() : null))
              .then((data: { room?: PartyRoomSummary | null } | null) => {
                if (!unmounted && data?.room && !activeRoomIdRef.current) {
                  ws.send(
                    JSON.stringify({
                      type: 'room:join',
                      roomId: data.room.id,
                      user: {
                        id: currentUser.id,
                        numericId: currentUser.numericId,
                        name: currentUser.name,
                        avatarColor: currentUser.avatarColor,
                        photoURL: currentUser.photoURL,
                      },
                    })
                  );
                  setActiveTab('stage');
                }
              })
              .catch(() => {
                // Ignore network errors
              });
          }
        }
      };

      ws.onmessage = (event) => {
        let msg: ServerToClientMessage;
        try {
          msg = JSON.parse(event.data as string) as ServerToClientMessage;
        } catch {
          return;
        }

        if (msg.type === 'rooms:list') {
          setRooms(msg.rooms);
          setSchedule(msg.schedule);
          if (Array.isArray(msg.notifications)) setNotifications(msg.notifications);
          if (Array.isArray(msg.luckyGifts)) setLuckyGifts(msg.luckyGifts);
          setLoadingRooms(false);
          const mine = msg.rooms.find(
            (r) => r.ownerUserId === userRef.current.id || r.hostId === userRef.current.id
          );
          if (mine) {
            setMyPermanentRoom(mine);
          } else {
            setMyPermanentRoom((prev) => (prev ? { ...prev, isActive: false } : prev));
          }
          return;
        }

        if (msg.type === 'luckyGifts:sync') {
          if (Array.isArray(msg.luckyGifts)) {
            setLuckyGifts(msg.luckyGifts);
          }
          return;
        }

        if (msg.type === 'hiringBanner:sync') {
          if (msg.hiringBanner) {
            setHiringBanner(msg.hiringBanner);
          }
          return;
        }

        if (msg.type === 'room:state') {
          setActiveRoom(msg.room);
          return;
        }

        if (msg.type === 'room:chat') {
          setActiveRoom((prev) => {
            if (!prev || prev.id !== msg.message.roomId) return prev;
            if (prev.messages.some((m) => m.id === msg.message.id)) return prev;
            return {
              ...prev,
              messages: [...prev.messages, msg.message].slice(-100),
            };
          });
          return;
        }

        if (msg.type === 'room:seats') {
          setActiveRoom((prev) => {
            if (!prev || prev.id !== msg.roomId) return prev;
            return {
              ...prev,
              seats: msg.seats,
              maxSeats: msg.maxSeats,
              listeners: msg.listeners,
              listenerCount: msg.listenerCount,
              seatedCount: msg.seats.filter((s) => s.userId !== null).length,
            };
          });
          return;
        }

        if (msg.type === 'room:speakRequests') {
          setActiveRoom((prev) => {
            if (!prev || prev.id !== msg.roomId) return prev;
            return {
              ...prev,
              speakRequests: msg.requests,
            };
          });
          return;
        }

        if (msg.type === 'room:requestRejected') {
          if (activeRoomIdRef.current === msg.roomId) {
            showToast(`Mic request was declined by ${msg.byName}.`);
          }
          return;
        }

        if (msg.type === 'room:meta') {
          setActiveRoom((prev) => {
            if (!prev || prev.id !== msg.roomId) return prev;
            return {
              ...prev,
              announcement: msg.announcement,
              welcomeMessage: msg.welcomeMessage,
            };
          });
          return;
        }

        if (msg.type === 'room:cover') {
          setActiveRoom((prev) => {
            if (!prev || prev.id !== msg.roomId) return prev;
            return {
              ...prev,
              coverImage: msg.coverImage,
            };
          });
          setMyPermanentRoom((prev) =>
            prev && prev.id === msg.roomId ? { ...prev, coverImage: msg.coverImage } : prev
          );
          return;
        }

        if (msg.type === 'room:settings') {
          setActiveRoom((prev) => {
            if (!prev || prev.id !== msg.roomId) return prev;
            return {
              ...prev,
              title: msg.title,
              description: msg.description,
              category: msg.category,
              announcement: msg.announcement,
              welcomeMessage: msg.welcomeMessage,
              adminIds: msg.adminIds,
              bannedIds: msg.bannedIds,
              chatEnabled: msg.chatEnabled,
              giftsEnabled: msg.giftsEnabled,
              freeMic: msg.freeMic,
            };
          });
          setMyPermanentRoom((prev) =>
            prev && prev.id === msg.roomId
              ? {
                  ...prev,
                  title: msg.title,
                  description: msg.description,
                  category: msg.category,
                  announcement: msg.announcement,
                  welcomeMessage: msg.welcomeMessage,
                }
              : prev
          );
          return;
        }

        if (msg.type === 'room:chatCleared') {
          setActiveRoom((prev) => {
            if (!prev || prev.id !== msg.roomId) return prev;
            return { ...prev, messages: [] };
          });
          showToast('Room chat was cleared by an admin.');
          return;
        }

        if (msg.type === 'room:seatInvite') {
          if (activeRoomIdRef.current === msg.roomId) {
            setSeatInvite({
              roomId: msg.roomId,
              roomTitle: msg.roomTitle,
              seatIndex: msg.seatIndex,
              inviterName: msg.inviterName,
            });
          }
          return;
        }

        if (msg.type === 'room:kicked' || msg.type === 'room:deleted') {
          if (activeRoomIdRef.current === msg.roomId || msg.type === 'room:kicked') {
            partyAudio.stop();
            setActiveRoom(null);
            setSeatInvite(null);
            setReactions([]);
            setGifts([]);
            setActiveTab('discover');
            const url = new URL(window.location.href);
            url.searchParams.delete('room');
            window.history.replaceState({}, '', url.toString());
            if (msg.type === 'room:deleted') {
              setMyPermanentRoom((prev) =>
                prev && prev.id === msg.roomId ? { ...prev, isActive: false } : prev
              );
            }
            showToast(
              msg.type === 'room:deleted'
                ? 'Room is now offline. Your permanent Room ID stays saved.'
                : msg.reason
            );
          }
          return;
        }

        if (msg.type === 'room:reaction') {
          if (activeRoomIdRef.current !== msg.roomId) return;
          setReactions((prev) => [...prev.slice(-18), msg.burst]);
          setTimeout(() => {
            setReactions((prev) => prev.filter((r) => r.id !== msg.burst.id));
          }, 3100);
          return;
        }

        if (msg.type === 'room:gift') {
          setActiveRoom((prev) => {
            if (!prev || prev.id !== msg.roomId) return prev;
            const hasMsg = prev.messages.some((m) => m.id === msg.message.id);
            return {
              ...prev,
              totalGifts: msg.totalGifts,
              messages: hasMsg ? prev.messages : [...prev.messages, msg.message].slice(-100),
            };
          });
          setGifts((prev) => [...prev.slice(-3), msg.burst]);
          partyAudio.playSfx('sparkle');
          if (msg.tx) {
            const tx = msg.tx;
            const me = userRef.current.id;
            if (tx.senderId === me) {
              setSentGiftHistory((prev) => [tx, ...prev.filter((i) => i.id !== tx.id)].slice(0, 40));
            }
            if (tx.receiverId === me || (tx.sendToAll && tx.senderId !== me)) {
              setReceivedGiftHistory((prev) => [tx, ...prev.filter((i) => i.id !== tx.id)].slice(0, 40));
            }
          }
          setTimeout(() => {
            setGifts((prev) => prev.filter((g) => g.id !== msg.burst.id));
          }, 3900);
          return;
        }

        if (msg.type === 'room:arrival') {
          setArrivals((prev) => [...prev.slice(-1), msg.arrival]);
          partyAudio.playSfx('sparkle');
          setTimeout(() => {
            setArrivals((prev) => prev.filter((a) => a.id !== msg.arrival.id));
          }, 4500);
          return;
        }

        if (msg.type === 'lucky:roundResult') {
          setLastLuckyRound(msg.round);
          setLuckyRoundsHistory((prev) =>
            [msg.round, ...prev.filter((r) => r.roundId !== msg.round.roundId)].slice(0, 50)
          );
          setUser((prev) => ({
            ...prev,
            coins: msg.wallet.coins,
            beans: msg.wallet.beans,
            gems: msg.wallet.gems,
          }));
          return;
        }

        if (msg.type === 'wallet:sync') {
          setUser((prev) => ({
            ...prev,
            coins: msg.coins,
            beans: msg.beans,
            gems: msg.gems,
          }));
          if (msg.error) {
            showToast(msg.error);
          }
          return;
        }

        if (msg.type === 'wallet:exchangeSettings') {
          setWalletExchangeSettings(msg.settings);
          return;
        }

        if (msg.type === 'entryItems:sync') {
          setEntryItemOverrides(msg.overrides);
          return;
        }

        if (msg.type === 'storeItems:sync') {
          setStoreItemOverrides(msg.overrides);
          return;
        }

        if (msg.type === 'themeItems:sync') {
          setThemeItemOverrides(msg.overrides);
          return;
        }

        if (msg.type === 'room:poll') {
          setActiveRoom((prev) => {
            if (!prev || prev.id !== msg.roomId) return prev;
            return { ...prev, poll: msg.poll };
          });
          return;
        }

        if (msg.type === 'room:dj') {
          setActiveRoom((prev) => {
            if (!prev || prev.id !== msg.roomId) return prev;
            return { ...prev, dj: msg.dj };
          });
          return;
        }

        if (msg.type === 'room:sfx') {
          if (activeRoomIdRef.current !== msg.roomId) return;
          partyAudio.playSfx(msg.sfxId);
          setSfxNotice(`${msg.byName} played ${msg.sfxId}`);
          setTimeout(() => {
            setSfxNotice(null);
          }, 2400);
          return;
        }

        if (
          msg.type === 'rtc:peerReady' ||
          msg.type === 'rtc:offer' ||
          msg.type === 'rtc:answer' ||
          msg.type === 'rtc:ice' ||
          msg.type === 'voice:pcm'
        ) {
          for (const listener of rtcSubscribersRef.current) {
            listener(msg);
          }
          return;
        }

        if (msg.type === 'error') {
          showToast(msg.message);
        }
      };

      ws.onclose = () => {
        if (unmounted) return;
        setConnectionStatus('disconnected');
        reconnectTimerRef.current = setTimeout(connect, 2200);
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    connect();

    return () => {
      unmounted = true;
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      if (wsRef.current) wsRef.current.close();
      partyAudio.stop();
    };
  }, [showToast]);

  useEffect(() => {
    if (activeRoom && activeTab === 'stage') {
      partyAudio.sync(activeRoom.dj);
    } else {
      partyAudio.stop();
    }
  }, [activeRoom?.dj, activeRoom?.id, activeTab]);

  const handleJoinRoom = useCallback(
    (roomId: string) => {
      if (activeRoomIdRef.current && activeRoomIdRef.current !== roomId) {
        setActiveRoom(null);
      }
      setReactions([]);
      setGifts([]);
      setArrivals([]);
      setSfxNotice(null);
      setActiveTab('stage');

      const url = new URL(window.location.href);
      url.searchParams.set('room', roomId);
      window.history.replaceState({}, '', url.toString());

      const equippedFrame = userRef.current.equippedByCategory?.Frame;
      const equippedCar = userRef.current.equippedByCategory?.['Car Entry'];
      const equippedEntryTag = userRef.current.equippedByCategory?.['Entry Tag'];

      sendWs({
        type: 'room:join',
        roomId,
        user: {
          id: userRef.current.id,
          numericId: userRef.current.numericId,
          name: userRef.current.name,
          avatarColor: userRef.current.avatarColor,
          photoURL: userRef.current.photoURL,
          frameId: equippedFrame,
          carId: equippedCar,
          entryTagId: equippedEntryTag,
          vipLevel: userRef.current.svipLevel,
          svipLevel: userRef.current.svipLevel,
        },
      });

      // Ensure owner's room activates & hydrates immediately even if WS is reconnecting
      void fetch(
        `/api/rooms/${encodeURIComponent(roomId)}?userId=${encodeURIComponent(userRef.current.id)}`
      )
        .then(async (res) => {
          const data = (await res.json()) as { room?: PartyRoom; error?: string };
          if (!res.ok) {
            setActiveRoom(null);
            setActiveTab('discover');
            const cleanUrl = new URL(window.location.href);
            cleanUrl.searchParams.delete('room');
            window.history.replaceState({}, '', cleanUrl.toString());
            showToast(data.error || 'Could not open this room.');
            return;
          }
          if (data.room) {
            setActiveRoom((prev) => (prev && prev.id === data.room!.id ? prev : data.room!));
            if (
              data.room.ownerUserId === userRef.current.id ||
              data.room.hostId === userRef.current.id
            ) {
              setMyPermanentRoom(data.room);
            }
          }
        })
        .catch(() => {});
    },
    [sendWs, showToast]
  );

  const handleLeaveRoom = useCallback(() => {
    if (activeRoomIdRef.current) {
      sendWs({ type: 'room:leave', roomId: activeRoomIdRef.current });
    }
    partyAudio.stop();
    setActiveRoom(null);
    setReactions([]);
    setGifts([]);
    setArrivals([]);
    setActiveTab('discover');

    const url = new URL(window.location.href);
    url.searchParams.delete('room');
    window.history.replaceState({}, '', url.toString());
  }, [sendWs]);

  const handleOpenHostOrMyRoom = useCallback(() => {
    if (myPermanentRoom) {
      handleJoinRoom(myPermanentRoom.id);
      return;
    }
    setHostModalOpen(true);
  }, [myPermanentRoom, handleJoinRoom]);

  const handleToggleMyRoomActive = useCallback(
    async (nextActive: boolean) => {
      if (!myPermanentRoom) return;
      try {
        const res = await fetch(`/api/rooms/${encodeURIComponent(myPermanentRoom.id)}/status`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: userRef.current.id, isActive: nextActive }),
        });
        const data = (await res.json()) as { room?: PartyRoomSummary; error?: string };
        if (!res.ok || !data.room) {
          showToast(data.error || 'Could not update room status.');
          return;
        }
        setMyPermanentRoom(data.room);
        if (nextActive) {
          showToast(`"${data.room.title}" is now ON & Live!`);
        } else {
          showToast(`"${data.room.title}" is now OFF.`);
        }
      } catch {
        showToast('Network error while updating room status.');
      }
    },
    [myPermanentRoom, showToast]
  );

  const handlePressBottomMic = useCallback(() => {
    if (activeRoom) {
      setActiveTab('stage');
      return;
    }
    if (myPermanentRoom) {
      handleJoinRoom(myPermanentRoom.id);
      return;
    }
    if (rooms.length > 0) {
      handleJoinRoom(rooms[0].id);
      return;
    }
    setActiveTab('discover');
    showToast('Tap Create Room on Home or join an active room.');
  }, [activeRoom, myPermanentRoom, rooms, handleJoinRoom, showToast]);

  const handleSelectTab = (tab: AppTab) => {
    if (tab === 'stage') {
      if (activeRoom) {
        setActiveTab('stage');
      } else if (rooms.length > 0) {
        handleJoinRoom(rooms[0].id);
      } else if (myPermanentRoom) {
        handleJoinRoom(myPermanentRoom.id);
      } else {
        setActiveTab('stage');
      }
      return;
    }
    setActiveTab(tab);
  };

  const handleSelectChat = () => {
    if (activeRoom) {
      setActiveTab('stage');
      return;
    }
    if (rooms.length > 0) {
      handleJoinRoom(rooms[0].id);
      return;
    }
    if (myPermanentRoom) {
      handleJoinRoom(myPermanentRoom.id);
      return;
    }
    setActiveTab('discover');
    showToast('Tap Create Room on Home or join an active room to chat.');
  };

  const handleCreateRoom = async (input: {
    title: string;
    description: string;
    announcement: string;
    welcomeMessage: string;
    category: RoomCategory;
    coverImage: string;
    trackId: DjTrackId;
    maxSeats: 8 | 10 | 15;
  }) => {
    const res = await fetch('/api/rooms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...input,
        hostId: user.id,
        hostNumericId: user.numericId,
        hostName: user.name,
        hostColor: user.avatarColor,
        hostPhotoURL: user.photoURL,
      }),
    });
    const data = (await res.json()) as {
      room?: PartyRoom;
      existingRoom?: boolean;
      error?: string;
    };
    if (!res.ok) {
      throw new Error(data.error || 'Could not create room.');
    }
    if (!data.room) throw new Error('Room response missing.');
    const createdRoom = data.room;
    setMyPermanentRoom(createdRoom);
    setUser((prev) => ({
      ...prev,
      ownedRoomId: createdRoom.id,
      partiesHosted: data.existingRoom ? prev.partiesHosted : prev.partiesHosted + 1,
      xp: data.existingRoom ? prev.xp : prev.xp + 40,
    }));
    handleJoinRoom(createdRoom.id);
    showToast(
      data.existingRoom
        ? `Opened your permanent room "${createdRoom.title}".`
        : `${createdRoom.title} is live (${createdRoom.maxSeats} seats) (+40 XP).`
    );
  };

  const handleCompleteLogin = (payload: {
    id: string;
    numericId: string;
    name: string;
    avatarColor: string;
    photoURL?: string;
    gender?: UserGender | '';
    birthday?: string;
    bio?: string;
    level?: number;
    authProvider?: AuthProviderMethod;
    email?: string;
    phone?: string;
    wallet?: { coins: number; beans: number; gems: number };
    unlocks?: { vipLevel: number; ownedItems: string[] };
    inventoryItems?: InventoryItemRecord[];
    equippedByCategory?: Partial<Record<StoreCategory | 'VIP' | 'Gift', string>>;
    permanentRoom: PartyRoomSummary | null;
    recovered: boolean;
  }) => {
    const baseUser = userRef.current;
    const isRecovered = payload.recovered;
    const sameUserRecovered = isRecovered && baseUser.id === payload.id;
    const resolvedXp = isRecovered
      ? sameUserRecovered
        ? baseUser.xp
        : Math.max(0, Math.floor((payload.level ?? 0) * 100))
      : 0;

    const nextUser: UserProfile = {
      id: payload.id,
      numericId: payload.numericId,
      name: payload.name,
      bio: payload.bio || 'Here for live voice rooms, music, and friends forever.',
      avatarColor: payload.avatarColor,
      photoURL: payload.photoURL,
      coverURL: isRecovered ? baseUser.coverURL || ROYAL_PROFILE_COVER : ROYAL_PROFILE_COVER,
      birthday: payload.birthday ?? (sameUserRecovered ? baseUser.birthday : ''),
      gender: payload.gender ?? (sameUserRecovered ? baseUser.gender : ''),
      coins: payload.wallet ? payload.wallet.coins : 0,
      beans: payload.wallet ? payload.wallet.beans : 0,
      gems: payload.wallet ? payload.wallet.gems : 0,
      xp: resolvedXp,
      svipLevel: payload.unlocks ? payload.unlocks.vipLevel : 0,
      giftsSent: sameUserRecovered ? baseUser.giftsSent : 0,
      partiesHosted: sameUserRecovered ? baseUser.partiesHosted : payload.permanentRoom ? 1 : 0,
      messagesSent: sameUserRecovered ? baseUser.messagesSent : 0,
      gamesPlayed: sameUserRecovered ? baseUser.gamesPlayed : 0,
      following: sameUserRecovered ? baseUser.following : [],
      ownedItems: payload.unlocks ? payload.unlocks.ownedItems : [],
      equippedByCategory: payload.equippedByCategory ?? {},
      claimedTasks: sameUserRecovered ? baseUser.claimedTasks : [],
      claimedLevelRewards: sameUserRecovered ? baseUser.claimedLevelRewards : [],
      cpPartner: sameUserRecovered ? baseUser.cpPartner : null,
      familyId: sameUserRecovered ? baseUser.familyId : null,
      agencyId: sameUserRecovered ? baseUser.agencyId : null,
      bagGifts: sameUserRecovered ? baseUser.bagGifts : {},
      inventoryItems: Array.isArray(payload.inventoryItems) ? payload.inventoryItems : [],
      hasCompletedLogin: true,
      authProvider: payload.authProvider || 'id',
      email: payload.email,
      phone: payload.phone,
      ownedRoomId: payload.permanentRoom?.id ?? null,
    };
    userRef.current = nextUser;
    setUser(nextUser);
    setMyPermanentRoom(payload.permanentRoom);
    sendWs({
      type: 'profile:update',
      user: {
        id: nextUser.id,
        numericId: nextUser.numericId,
        name: nextUser.name,
        avatarColor: nextUser.avatarColor,
        photoURL: nextUser.photoURL,
      },
    });
    const loginParams = new URLSearchParams(window.location.search);
    const pendingRoomParam = loginParams.get('room');
    if (pendingRoomParam) {
      fetch(`/api/invite/${encodeURIComponent(pendingRoomParam)}`)
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { room?: PartyRoomSummary | null } | null) => {
          if (data?.room) {
            handleJoinRoom(data.room.id);
          }
        })
        .catch(() => {});
    }
    void refreshSocial(nextUser.id);
    if (payload.recovered) {
      showToast(
        payload.permanentRoom
          ? `Welcome back, ${nextUser.name}! ID ${nextUser.numericId} restored.`
          : `Welcome back, ${nextUser.name}! ID ${nextUser.numericId} ready.`
      );
    } else {
      showToast(`New ID ${nextUser.numericId} created at Level 0!`);
    }
  };

  const handleLogout = () => {
    fetch('/api/auth/logout', { method: 'POST', credentials: 'include' }).catch(() => {
      // Ignore logout network hiccup
    });
    if (activeRoomIdRef.current) {
      sendWs({ type: 'room:leave', roomId: activeRoomIdRef.current });
    }
    partyAudio.stop();
    setActiveRoom(null);
    setMyPermanentRoom(null);
    setActiveTab('discover');
    const url = new URL(window.location.href);
    url.searchParams.delete('room');
    window.history.replaceState({}, '', url.toString());

    const freshProfile: UserProfile = {
      id: '',
      numericId: '',
      name: '',
      bio: 'Here for live voice rooms, music, and friends forever.',
      avatarColor: AVATAR_COLORS[0],
      coverURL: ROYAL_PROFILE_COVER,
      birthday: '',
      gender: '',
      coins: 0,
      beans: 0,
      gems: 0,
      xp: 0,
      svipLevel: 0,
      giftsSent: 0,
      partiesHosted: 0,
      messagesSent: 0,
      gamesPlayed: 0,
      following: [],
      ownedItems: [],
      equippedByCategory: {},
      claimedTasks: [],
      claimedLevelRewards: [],
      cpPartner: null,
      familyId: null,
      agencyId: null,
      bagGifts: {},
      inventoryItems: [],
      hasCompletedLogin: false,
      ownedRoomId: null,
    };
    setUser(freshProfile);
  };

  const handleToggleFollow = async (roomId: string) => {
    const res = await fetch(`/api/rooms/${encodeURIComponent(roomId)}/follow`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: user.id, userName: user.name }),
    });
    if (!res.ok) {
      showToast('Could not update follow status.');
      return;
    }
    const data = (await res.json()) as { following: boolean };
    setUser((prev) => {
      const next = data.following
        ? Array.from(new Set([...prev.following, roomId]))
        : prev.following.filter((id) => id !== roomId);
      return { ...prev, following: next };
    });
    showToast(data.following ? 'Following host.' : 'Unfollowed host.');
  };

  const handleSubmitReport = async (input: {
    targetType: 'room' | 'user' | 'bug';
    targetName: string;
    reason: string;
  }): Promise<boolean> => {
    const res = await fetch('/api/reports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...input,
        reporterId: user.id,
        reporterName: user.name,
      }),
    });
    if (!res.ok) {
      showToast('Could not submit report.');
      return false;
    }
    showToast('Report submitted for review.');
    return true;
  };

  const handleCreateSchedule = async (input: {
    title: string;
    description: string;
    category: RoomCategory;
    scheduledFor: string;
    coverImage: string;
  }) => {
    const res = await fetch('/api/schedule', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...input,
        hostName: user.name,
        hostColor: user.avatarColor,
        userId: user.id,
      }),
    });
    if (!res.ok) {
      showToast('Could not save party to schedule.');
      return;
    }
    showToast('Added to the upcoming party schedule.');
  };

  const handleToggleRsvp = async (scheduleId: string) => {
    const res = await fetch(`/api/schedule/${encodeURIComponent(scheduleId)}/rsvp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: user.id }),
    });
    if (!res.ok) showToast('Could not update RSVP.');
  };

  const handleSaveProfile = (patch: {
    name: string;
    bio: string;
    avatarColor: string;
    photoURL?: string;
    coverURL?: string;
    birthday?: string;
    gender?: UserGender | '';
    email?: string;
  }) => {
    setUser((prev) => {
      const next = { ...prev, ...patch };
      sendWs({
        type: 'profile:update',
        user: {
          id: next.id,
          numericId: next.numericId,
          name: next.name,
          avatarColor: next.avatarColor,
          photoURL: next.photoURL,
        },
      });
      return next;
    });
  };

  const handleOpenRechargeStore = useCallback((initialTab: 'store' | 'history' = 'store') => {
    setRechargeModalTab(initialTab);
    setRechargeModalOpen(true);
  }, []);

  const handlePaymentVerified = useCallback(
    (payload: VerifiedPaymentPayload) => {
      setUser((prev) => {
        const mergedOwned = Array.from(
          new Set([...prev.ownedItems, ...payload.unlocks.ownedItems])
        );
        const nextEquipped = payload.equippedByCategory
          ? { ...prev.equippedByCategory, ...payload.equippedByCategory }
          : { ...prev.equippedByCategory };
        if (!payload.equippedByCategory) {
          if (payload.order.rewardItemIds.includes('frame-dragon')) {
            nextEquipped.Frame = 'frame-dragon';
          } else if (payload.order.rewardItemIds.includes('frame-welcome')) {
            nextEquipped.Frame = 'frame-welcome';
          }
          if (payload.order.rewardItemIds.includes('entry-lion')) {
            nextEquipped['Car Entry'] = 'entry-lion';
          } else if (payload.order.rewardItemIds.includes('car-vip-entry')) {
            nextEquipped['Car Entry'] = 'car-vip-entry';
          }
        }
        return {
          ...prev,
          coins: payload.wallet.coins,
          beans: payload.wallet.beans,
          gems: payload.wallet.gems,
          svipLevel: Math.max(prev.svipLevel, payload.unlocks.vipLevel),
          ownedItems: mergedOwned,
          inventoryItems: Array.isArray(payload.inventoryItems)
            ? payload.inventoryItems
            : prev.inventoryItems,
          equippedByCategory: nextEquipped,
        };
      });
      showToast(
        `Verified! +${payload.order.totalCoins.toLocaleString()} Coins${
          payload.order.vipLevel > 0 ? ` & VIP ${payload.order.vipLevel} Rewards` : ''
        } saved to My Items.`
      );
    },
    [showToast]
  );

  const refreshInventory = useCallback(async () => {
    try {
      const res = await fetch(`/api/inventory/${encodeURIComponent(userRef.current.id)}`);
      if (!res.ok) return;
      const data = (await res.json()) as {
        items?: InventoryItemRecord[];
        equippedByCategory?: Partial<Record<StoreCategory | 'VIP' | 'Gift', string>>;
        vipLevel?: number;
        ownedItems?: string[];
        storeOverrides?: Record<string, StoreItemOverride>;
        entryOverrides?: Record<string, EntryItemOverride>;
        themeOverrides?: Record<string, ThemeItemOverride>;
      };
      if (data.storeOverrides) setStoreItemOverrides(data.storeOverrides);
      if (data.entryOverrides) setEntryItemOverrides(data.entryOverrides);
      if (data.themeOverrides) setThemeItemOverrides(data.themeOverrides);
      setUser((prev) => ({
        ...prev,
        inventoryItems: Array.isArray(data.items) ? data.items : prev.inventoryItems,
        equippedByCategory: data.equippedByCategory ?? prev.equippedByCategory,
        svipLevel: typeof data.vipLevel === 'number' ? Math.max(prev.svipLevel, data.vipLevel) : prev.svipLevel,
        ownedItems: Array.isArray(data.ownedItems) ? data.ownedItems : prev.ownedItems,
      }));
    } catch {
      // Ignore network error
    }
  }, []);

  const handleOpenWalletExchange = useCallback(
    (direction: WalletExchangeDirection = 'coins_to_diamonds') => {
      setWalletExchangeDirection(direction);
      setWalletExchangeOpen(true);
    },
    []
  );

  const handleWalletExchangeUpdated = useCallback(
    (wallet: { coins: number; beans: number; gems: number }) => {
      setUser((prev) => ({
        ...prev,
        coins: wallet.coins,
        beans: wallet.beans,
        gems: wallet.gems,
      }));
    },
    []
  );

  const handleExchangeSettingsUpdated = useCallback((settings: WalletExchangeSettings) => {
    setWalletExchangeSettings(settings);
  }, []);

  const handleEntryInventoryUpdated = useCallback(
    (sync: {
      wallet?: { coins: number; beans: number; gems: number };
      inventoryItems?: InventoryItemRecord[];
      ownedItems?: string[];
      equippedByCategory?: Partial<Record<StoreCategory | 'VIP' | 'Gift', string>>;
    }) => {
      setUser((prev) => ({
        ...prev,
        ...(sync.wallet
          ? {
              coins: sync.wallet.coins,
              beans: sync.wallet.beans,
              gems: sync.wallet.gems,
            }
          : {}),
        ...(sync.inventoryItems ? { inventoryItems: sync.inventoryItems } : {}),
        ...(sync.ownedItems ? { ownedItems: sync.ownedItems } : {}),
        ...(sync.equippedByCategory ? { equippedByCategory: sync.equippedByCategory } : {}),
      }));
    },
    []
  );

  const handleEntryOverridesUpdated = useCallback(
    (overrides: Record<string, EntryItemOverride>) => {
      setEntryItemOverrides(overrides);
    },
    []
  );

  const handleConvertWallet = async (
    mode: 'coins_to_gems' | 'beans_to_coins'
  ): Promise<{ ok: boolean; message: string }> => {
    try {
      const res = await fetch('/api/wallet/convert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, mode }),
      });
      const data = (await res.json()) as { coins?: number; beans?: number; gems?: number; error?: string };
      if (!res.ok) {
        return { ok: false, message: data.error || 'Insufficient balance.' };
      }
      setUser((prev) => ({
        ...prev,
        coins: typeof data.coins === 'number' ? data.coins : prev.coins,
        beans: typeof data.beans === 'number' ? data.beans : prev.beans,
        gems: typeof data.gems === 'number' ? data.gems : prev.gems,
      }));
      return {
        ok: true,
        message:
          mode === 'beans_to_coins'
            ? 'Converted 50 Beans into 50 Coins.'
            : 'Converted 100 Coins into 10 Gems.',
      };
    } catch {
      return { ok: false, message: 'Network error while converting balance.' };
    }
  };

  const handleBuyStoreItem = async (
    item: StoreItem
  ): Promise<{ ok: boolean; message: string }> => {
    const lv = computeUserLevel(userRef.current.xp).level;
    try {
      const res = await fetch('/api/inventory/acquire', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: userRef.current.id,
          action: 'buy_store',
          itemId: item.id,
          userLevel: lv,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        message?: string;
        error?: string;
        wallet?: { coins: number; beans: number; gems: number };
        items?: InventoryItemRecord[];
        equippedByCategory?: Partial<Record<StoreCategory | 'VIP' | 'Gift', string>>;
        ownedItems?: string[];
      };
      if (!res.ok) {
        return { ok: false, message: data.error || 'Could not purchase item.' };
      }
      setUser((prev) => ({
        ...prev,
        coins: data.wallet ? data.wallet.coins : prev.coins,
        beans: data.wallet ? data.wallet.beans : prev.beans,
        gems: data.wallet ? data.wallet.gems : prev.gems,
        xp: prev.xp + 25,
        ownedItems: Array.isArray(data.ownedItems) ? data.ownedItems : prev.ownedItems,
        inventoryItems: Array.isArray(data.items) ? data.items : prev.inventoryItems,
        equippedByCategory: data.equippedByCategory ?? prev.equippedByCategory,
      }));
      return { ok: true, message: data.message || `Purchased & equipped ${item.name} (+25 XP).` };
    } catch {
      return { ok: false, message: 'Network error while purchasing item.' };
    }
  };

  const handleEquipInventoryItem = useCallback(
    async (
      itemId: string,
      mode: 'equip' | 'unequip' | 'toggle'
    ): Promise<{ ok: boolean; message: string }> => {
      try {
        const res = await fetch('/api/inventory/equip', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: userRef.current.id, itemId, mode }),
        });
        const data = (await res.json()) as {
          message?: string;
          error?: string;
          items?: InventoryItemRecord[];
          equippedByCategory?: Partial<Record<StoreCategory | 'VIP' | 'Gift', string>>;
          ownedItems?: string[];
        };
        if (!res.ok) {
          return { ok: false, message: data.error || 'Could not update equipment.' };
        }
        setUser((prev) => ({
          ...prev,
          inventoryItems: Array.isArray(data.items) ? data.items : prev.inventoryItems,
          equippedByCategory: data.equippedByCategory ?? prev.equippedByCategory,
          ownedItems: Array.isArray(data.ownedItems) ? data.ownedItems : prev.ownedItems,
        }));
        if (data.message) showToast(data.message);
        return { ok: true, message: data.message || 'Updated.' };
      } catch {
        return { ok: false, message: 'Network error while equipping item.' };
      }
    },
    [showToast]
  );

  const handleUseInventoryItem = useCallback(
    async (item: InventoryItemRecord): Promise<{ ok: boolean; message: string }> => {
      try {
        const res = await fetch('/api/inventory/use', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: userRef.current.id,
            itemId: item.itemId,
            roomId: activeRoomIdRef.current || undefined,
          }),
        });
        const data = (await res.json()) as {
          message?: string;
          error?: string;
          items?: InventoryItemRecord[];
          equippedByCategory?: Partial<Record<StoreCategory | 'VIP' | 'Gift', string>>;
          ownedItems?: string[];
        };
        if (!res.ok) {
          return { ok: false, message: data.error || 'Could not use item.' };
        }
        setUser((prev) => ({
          ...prev,
          inventoryItems: Array.isArray(data.items) ? data.items : prev.inventoryItems,
          equippedByCategory: data.equippedByCategory ?? prev.equippedByCategory,
          ownedItems: Array.isArray(data.ownedItems) ? data.ownedItems : prev.ownedItems,
        }));
        if (data.message) showToast(data.message);
        return { ok: true, message: data.message || `Used ${item.name}!` };
      } catch {
        return { ok: false, message: 'Network error while using item.' };
      }
    },
    [showToast]
  );

  const handleToggleEquipItem = (item: StoreItem) => {
    void handleEquipInventoryItem(item.id, 'toggle');
  };

  const handleClaimFreeBoxItem = async (
    item: StoreItem
  ): Promise<{ ok: boolean; message: string }> => {
    const lv = computeUserLevel(userRef.current.xp).level;
    try {
      const res = await fetch('/api/inventory/acquire', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: userRef.current.id,
          action: 'claim_box',
          itemId: item.id,
          userLevel: lv,
        }),
      });
      const data = (await res.json()) as {
        message?: string;
        error?: string;
        items?: InventoryItemRecord[];
        equippedByCategory?: Partial<Record<StoreCategory | 'VIP' | 'Gift', string>>;
        ownedItems?: string[];
      };
      if (!res.ok) {
        return { ok: false, message: data.error || 'Could not claim reward box item.' };
      }
      setUser((prev) => ({
        ...prev,
        ownedItems: Array.isArray(data.ownedItems) ? data.ownedItems : prev.ownedItems,
        inventoryItems: Array.isArray(data.items) ? data.items : prev.inventoryItems,
        equippedByCategory: data.equippedByCategory ?? prev.equippedByCategory,
        xp: prev.xp + 15,
      }));
      return { ok: true, message: data.message || `Claimed ${item.name} from Reward Box!` };
    } catch {
      return { ok: false, message: 'Network error while claiming item.' };
    }
  };

  const handleClaimTask = (task: TaskItem): { ok: boolean; message: string } => {
    if (userRef.current.claimedTasks.includes(task.id)) {
      return { ok: true, message: 'Task already claimed.' };
    }
    setUser((prev) => ({
      ...prev,
      coins: prev.coins + task.rewardCoins,
      xp: prev.xp + task.rewardXp,
      claimedTasks: [...prev.claimedTasks, task.id],
    }));
    void fetch('/api/wallet/claim-reward', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: userRef.current.id,
        rewardKey: `task:${task.id}`,
        coins: task.rewardCoins,
      }),
    });
    return { ok: true, message: `Claimed +${task.rewardCoins} Coins & +${task.rewardXp} XP!` };
  };

  const handleClaimLevelReward = async (
    milestone: LevelMilestone
  ): Promise<{ ok: boolean; message: string }> => {
    const lv = computeUserLevel(userRef.current.xp).level;
    try {
      const res = await fetch('/api/inventory/acquire', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: userRef.current.id,
          action: 'claim_level',
          minLevel: milestone.minLevel,
          userLevel: lv,
        }),
      });
      const data = (await res.json()) as {
        message?: string;
        error?: string;
        wallet?: { coins: number; beans: number; gems: number };
        items?: InventoryItemRecord[];
        equippedByCategory?: Partial<Record<StoreCategory | 'VIP' | 'Gift', string>>;
        ownedItems?: string[];
      };
      if (!res.ok) {
        return { ok: false, message: data.error || 'Could not claim level reward.' };
      }
      setUser((prev) => ({
        ...prev,
        coins: data.wallet ? data.wallet.coins : prev.coins,
        claimedLevelRewards: prev.claimedLevelRewards.includes(milestone.minLevel)
          ? prev.claimedLevelRewards
          : [...prev.claimedLevelRewards, milestone.minLevel],
        ownedItems: Array.isArray(data.ownedItems) ? data.ownedItems : prev.ownedItems,
        inventoryItems: Array.isArray(data.items) ? data.items : prev.inventoryItems,
        equippedByCategory: data.equippedByCategory ?? prev.equippedByCategory,
      }));
      return { ok: true, message: data.message || `Claimed ${milestone.title} reward!` };
    } catch {
      return { ok: false, message: 'Network error while claiming level reward.' };
    }
  };

  const handleUpgradeSvip = async (
    tierLevel: number
  ): Promise<{ ok: boolean; message: string }> => {
    const lv = computeUserLevel(userRef.current.xp).level;
    try {
      const res = await fetch('/api/inventory/acquire', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: userRef.current.id,
          action: 'upgrade_svip',
          tierLevel,
          userLevel: lv,
        }),
      });
      const data = (await res.json()) as {
        message?: string;
        error?: string;
        wallet?: { coins: number; beans: number; gems: number };
        vipLevel?: number;
        items?: InventoryItemRecord[];
        equippedByCategory?: Partial<Record<StoreCategory | 'VIP' | 'Gift', string>>;
        ownedItems?: string[];
      };
      if (!res.ok) {
        return { ok: false, message: data.error || 'Could not activate SVIP tier.' };
      }
      setUser((prev) => ({
        ...prev,
        coins: data.wallet ? data.wallet.coins : prev.coins,
        gems: data.wallet ? data.wallet.gems : prev.gems,
        svipLevel: typeof data.vipLevel === 'number' ? Math.max(prev.svipLevel, data.vipLevel) : prev.svipLevel,
        xp: prev.xp + 60,
        ownedItems: Array.isArray(data.ownedItems) ? data.ownedItems : prev.ownedItems,
        inventoryItems: Array.isArray(data.items) ? data.items : prev.inventoryItems,
        equippedByCategory: data.equippedByCategory ?? prev.equippedByCategory,
      }));
      return { ok: true, message: data.message || `Activated SVIP ${tierLevel} (+60 XP).` };
    } catch {
      return { ok: false, message: 'Network error while upgrading SVIP.' };
    }
  };

  const handlePairCp = async (
    partnerId: string,
    label: string,
    partnerName?: string
  ): Promise<CpPartner | null> => {
    const res = await fetch('/api/cp/pair', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: user.id,
        userName: user.name,
        userColor: user.avatarColor,
        partnerId,
        partnerName,
        label,
      }),
    });
    if (!res.ok) {
      showToast('Could not pair with that User ID.');
      return null;
    }
    const data = (await res.json()) as { cpPartner: CpPartner };
    setUser((prev) => ({ ...prev, cpPartner: data.cpPartner, xp: prev.xp + 20 }));
    return data.cpPartner;
  };

  const handleRemoveCp = async () => {
    await fetch('/api/cp/remove', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: user.id }),
    });
    setUser((prev) => ({ ...prev, cpPartner: null }));
    showToast('CP / Friend pairing removed.');
  };

  const handleCreateFamily = async (input: { name: string; tag: string; description: string }) => {
    const res = await fetch('/api/families', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...input,
        ownerId: user.id,
        ownerName: user.name,
        ownerColor: user.avatarColor,
      }),
    });
    if (!res.ok) {
      showToast('Could not create family.');
      return;
    }
    const data = (await res.json()) as { family: FamilyGroup; families: FamilyGroup[] };
    setFamilies(data.families);
    setUser((prev) => ({ ...prev, familyId: data.family.id, xp: prev.xp + 30 }));
  };

  const handleJoinFamily = async (familyId: string) => {
    const res = await fetch(`/api/families/${encodeURIComponent(familyId)}/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: user.id,
        userName: user.name,
        avatarColor: user.avatarColor,
      }),
    });
    if (!res.ok) {
      showToast('Could not join family.');
      return;
    }
    const data = (await res.json()) as { families: FamilyGroup[] };
    setFamilies(data.families);
    setUser((prev) => ({ ...prev, familyId }));
    showToast('Joined family.');
  };

  const handleLeaveFamily = async (familyId: string) => {
    const res = await fetch(`/api/families/${encodeURIComponent(familyId)}/leave`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: user.id }),
    });
    if (!res.ok) return;
    const data = (await res.json()) as { families: FamilyGroup[] };
    setFamilies(data.families);
    setUser((prev) => ({ ...prev, familyId: null }));
    showToast('Left family.');
  };

  const handleCreateAgency = async (input: { name: string; contact: string; description: string }) => {
    const res = await fetch('/api/agencies', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...input,
        ownerId: user.id,
        ownerName: user.name,
      }),
    });
    if (!res.ok) {
      showToast('Could not register agency.');
      return;
    }
    const data = (await res.json()) as { agency: AgencyApplication; agencies: AgencyApplication[] };
    setAgencies(data.agencies);
    setUser((prev) => ({ ...prev, agencyId: data.agency.id, xp: prev.xp + 25 }));
  };

  const handleSendChat = useCallback(
    (text: string) => {
      if (!activeRoomIdRef.current) return;
      const messageId = `msg-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      setUser((prev) => ({
        ...prev,
        messagesSent: prev.messagesSent + 1,
        xp: prev.xp + 5,
      }));
      sendWs({
        type: 'chat:send',
        roomId: activeRoomIdRef.current,
        messageId,
        text,
      });
    },
    [sendWs]
  );

  const handleSendGameEvent = useCallback(
    (text: string) => {
      if (!activeRoomIdRef.current) return;
      sendWs({
        type: 'game:event',
        roomId: activeRoomIdRef.current,
        text,
      });
    },
    [sendWs]
  );

  const handleRecordGamePlayed = useCallback(() => {
    setUser((prev) => ({
      ...prev,
      gamesPlayed: prev.gamesPlayed + 1,
      xp: prev.xp + 10,
    }));
  }, []);

  const handleSetSpeaking = useCallback(
    (isSpeaking: boolean) => {
      if (!activeRoomIdRef.current) return;
      sendWs({ type: 'seat:speaking', roomId: activeRoomIdRef.current, isSpeaking });
    },
    [sendWs]
  );

  const handleSendGiftToRoom = useCallback(
    (
      roomId: string,
      giftId: string,
      recipientId: string | undefined,
      recipientName: string,
      sendToAll = false,
      quantity = 1
    ): boolean => {
      const normalDef = GIFT_CATALOG.find((g) => g.id === giftId);
      const luckyDef = !normalDef
        ? luckyGiftsRef.current.find((g) => g.id === giftId)
        : undefined;
      const unitCost = normalDef ? normalDef.cost : luckyDef ? luckyDef.coinPrice : null;
      if (unitCost === null) return false;
      const safeQty = Math.max(1, Math.min(99, Math.floor(quantity || 1)));
      if (unitCost > 0 && userRef.current.coins < unitCost * safeQty) return false;
      setUser((prev) => ({
        ...prev,
        giftsSent: prev.giftsSent + safeQty,
        xp: prev.xp + 15 * Math.min(safeQty, 5),
      }));
      sendWs({ type: 'gift:send', roomId, giftId, recipientId, recipientName, sendToAll, quantity: safeQty });
      partyAudio.playSfx('sparkle');
      return true;
    },
    [sendWs]
  );

  const handleSendGift = useCallback(
    (
      giftId: string,
      recipientId: string | undefined,
      recipientName: string,
      sendToAll: boolean,
      quantity = 1
    ): boolean => {
      if (!activeRoomIdRef.current) return false;
      return handleSendGiftToRoom(activeRoomIdRef.current, giftId, recipientId, recipientName, sendToAll, quantity);
    },
    [handleSendGiftToRoom]
  );

  const handleAddLuckyGift = useCallback(
    async (input: { roomId: string; name: string; coinPrice: number; image: string }) => {
      const res = await fetch('/api/lucky-gifts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...input, userId: userRef.current.id }),
      });
      const data = (await res.json()) as { luckyGifts?: LuckyGiftItem[]; error?: string };
      if (!res.ok) throw new Error(data.error || 'Could not add Lucky Gift.');
      if (Array.isArray(data.luckyGifts)) setLuckyGifts(data.luckyGifts);
    },
    []
  );

  const handleUpdateLuckyGift = useCallback(
    async (
      giftId: string,
      patch: { roomId: string; name?: string; coinPrice?: number; image?: string }
    ) => {
      const res = await fetch(`/api/lucky-gifts/${encodeURIComponent(giftId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...patch, userId: userRef.current.id }),
      });
      const data = (await res.json()) as { luckyGifts?: LuckyGiftItem[]; error?: string };
      if (!res.ok) throw new Error(data.error || 'Could not update Lucky Gift.');
      if (Array.isArray(data.luckyGifts)) setLuckyGifts(data.luckyGifts);
    },
    []
  );

  const handleDeleteLuckyGift = useCallback(async (giftId: string, roomId: string) => {
    const res = await fetch(`/api/lucky-gifts/${encodeURIComponent(giftId)}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: userRef.current.id, roomId }),
    });
    const data = (await res.json()) as { luckyGifts?: LuckyGiftItem[]; error?: string };
    if (!res.ok) throw new Error(data.error || 'Could not delete Lucky Gift.');
    if (Array.isArray(data.luckyGifts)) setLuckyGifts(data.luckyGifts);
  }, []);

  const handleUpdateDj = useCallback(
    (patch: Partial<Pick<DjState, 'isPlaying' | 'trackId' | 'bpm' | 'volume'>>) => {
      if (!activeRoomIdRef.current) return;
      sendWs({ type: 'dj:update', roomId: activeRoomIdRef.current, patch });
    },
    [sendWs]
  );

  if (!user.hasCompletedLogin) {
    return (
      <>
        <LoginScreen initialUser={user} onCompleteLogin={handleCompleteLogin} />
        {toast && (
          <div
            role="status"
            className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-xl gold-card-glow px-4 py-2.5 text-xs sm:text-sm font-medium text-[#FAF5E8] whitespace-nowrap"
          >
            {toast}
          </div>
        )}
      </>
    );
  }

  const inFullScreenRoom = activeTab === 'stage' && Boolean(activeRoom);

  return (
    <div className="min-h-screen bg-[#070607] text-[#FAF5E8] flex flex-col">
      {!inFullScreenRoom && (
        <TopBar
          activeTab={activeTab}
          user={user}
          notifications={notifications}
          onSelectTab={handleSelectTab}
          onOpenRechargeStore={handleOpenRechargeStore}
          onOpenMyItems={() => setMyItemsOpen(true)}
          onOpenQuickAction={(action) => setQuickModal(action)}
          onJoinRoom={handleJoinRoom}
        />
      )}

      <main className="flex-1">
        {activeTab === 'discover' &&
          (loadingRooms ? (
            <div className="mx-auto max-w-6xl px-4 sm:px-6 pt-5 pb-28 space-y-6">
              <div className="h-64 rounded-3xl gold-card animate-pulse" />
              <div className="grid grid-cols-5 gap-3">
                <div className="h-20 rounded-2xl gold-card animate-pulse" />
                <div className="h-20 rounded-2xl gold-card animate-pulse" />
                <div className="h-20 rounded-2xl gold-card animate-pulse" />
                <div className="h-20 rounded-2xl gold-card animate-pulse" />
                <div className="h-20 rounded-2xl gold-card animate-pulse" />
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div className="h-44 rounded-2xl gold-card animate-pulse" />
                <div className="h-44 rounded-2xl gold-card animate-pulse" />
                <div className="h-44 rounded-2xl gold-card animate-pulse" />
              </div>
            </div>
          ) : (
            (() => {
              const isAdmin = Boolean(
                (myPermanentRoom && myPermanentRoom.ownerUserId === user.id) ||
                rooms.some((r) => r.ownerUserId === user.id || (r.adminIds ?? []).includes(user.id))
              );
              return (
                <DiscoverView
                  rooms={rooms}
                  hasPermanentRoom={Boolean(myPermanentRoom)}
                  myPermanentRoom={myPermanentRoom}
                  hiringBanner={hiringBanner}
                  currentUserId={user.id}
                  isAdmin={isAdmin}
                  onUpdateHiringBanner={setHiringBanner}
                  onOpenDailyLogin={() => setDailyLoginOpen(true)}
                  onJoinRoom={handleJoinRoom}
                  onOpenHostModal={handleOpenHostOrMyRoom}
                  onOpenMyRoom={handleOpenHostOrMyRoom}
                  onToggleMyRoomActive={handleToggleMyRoomActive}
                  onOpenMyItems={() => setMyItemsOpen(true)}
                  onOpenQuickAction={(action) => setQuickModal(action)}
                />
              );
            })()
          ))}

        {activeTab === 'stage' &&
          (activeRoom ? (
            <PartyRoomView
              key={activeRoom.id}
              room={activeRoom}
              user={user}
              schedule={schedule}
              connectionStatus={connectionStatus}
              reactions={reactions}
              arrivals={arrivals}
              onDismissArrival={(id) => setArrivals((prev) => prev.filter((a) => a.id !== id))}
              gifts={gifts}
              sentGiftHistory={sentGiftHistory}
              receivedGiftHistory={receivedGiftHistory}
              sfxNotice={sfxNotice}
              onBack={() => setActiveTab('discover')}
              onLeaveRoom={handleLeaveRoom}
              onOpenProfileSvip={() => setActiveTab('profile')}
              onToggleRsvp={handleToggleRsvp}
              onSendChat={handleSendChat}
              onSendGameEvent={handleSendGameEvent}
              onRecordGamePlayed={handleRecordGamePlayed}
              onTakeSeat={(seatIndex) =>
                sendWs({ type: 'seat:take', roomId: activeRoom.id, seatIndex })
              }
              onRequestSpeak={(seatIndex) =>
                sendWs({ type: 'seat:requestSpeak', roomId: activeRoom.id, seatIndex })
              }
              onCancelSpeakRequest={() =>
                sendWs({ type: 'seat:cancelRequest', roomId: activeRoom.id })
              }
              onRespondSpeakRequest={(requestId, action) =>
                sendWs({ type: 'host:respondSpeakRequest', roomId: activeRoom.id, requestId, action })
              }
              onLeaveSeat={() => sendWs({ type: 'seat:leave', roomId: activeRoom.id })}
              onToggleMute={() => sendWs({ type: 'seat:toggleMute', roomId: activeRoom.id })}
              onToggleHand={() => sendWs({ type: 'seat:toggleHand', roomId: activeRoom.id })}
              onSetSpeaking={handleSetSpeaking}
              onHostSeatControl={(seatIndex, action) =>
                sendWs({ type: 'host:seatControl', roomId: activeRoom.id, seatIndex, action })
              }
              onHostInviteToSeat={(seatIndex, targetUserId) =>
                sendWs({ type: 'host:inviteToSeat', roomId: activeRoom.id, seatIndex, targetUserId })
              }
              onHostBulkSeats={(action) =>
                sendWs({ type: 'host:bulkSeats', roomId: activeRoom.id, action })
              }
              onHostSetLayout={(maxSeats) =>
                sendWs({ type: 'host:setLayout', roomId: activeRoom.id, maxSeats })
              }
              onHostSetAnnouncement={(announcement, welcomeMessage) =>
                sendWs({
                  type: 'host:setAnnouncement',
                  roomId: activeRoom.id,
                  announcement,
                  welcomeMessage,
                })
              }
              onHostUpdateRoom={(patch) =>
                sendWs({ type: 'host:updateRoom', roomId: activeRoom.id, patch })
              }
              onHostSetCover={(coverImage) =>
                sendWs({ type: 'host:setCover', roomId: activeRoom.id, coverImage })
              }
              onHostSetAdmin={(targetUserId, action) =>
                sendWs({ type: 'host:setAdmin', roomId: activeRoom.id, targetUserId, action })
              }
              onHostBanUser={(targetUserId, action) =>
                sendWs({ type: 'host:banUser', roomId: activeRoom.id, targetUserId, action })
              }
              onHostClearChat={() =>
                sendWs({ type: 'host:clearChat', roomId: activeRoom.id })
              }
              onHostDeleteRoom={() =>
                sendWs({ type: 'host:deleteRoom', roomId: activeRoom.id })
              }
              onSendReaction={(emoji) =>
                sendWs({ type: 'reaction:send', roomId: activeRoom.id, emoji })
              }
              onSendGift={handleSendGift}
              luckyGifts={luckyGifts}
              luckyRoundsHistory={luckyRoundsHistory}
              lastLuckyRound={lastLuckyRound}
              onDismissLuckyRound={() => setLastLuckyRound(null)}
              onAddLuckyGift={handleAddLuckyGift}
              onUpdateLuckyGift={handleUpdateLuckyGift}
              onDeleteLuckyGift={handleDeleteLuckyGift}
              onOpenRechargeStore={handleOpenRechargeStore}
              onOpenMyItems={() => setMyItemsOpen(true)}
              onCreatePoll={(question, options) =>
                sendWs({ type: 'poll:create', roomId: activeRoom.id, question, options })
              }
              onVotePoll={(pollId, optionId) =>
                sendWs({ type: 'poll:vote', roomId: activeRoom.id, pollId, optionId })
              }
              onUpdateDj={handleUpdateDj}
              onTriggerSfx={(sfxId) =>
                sendWs({ type: 'dj:sfx', roomId: activeRoom.id, sfxId })
              }
              sendSignal={sendWs}
              subscribeRtc={subscribeRtc}
            />
          ) : (
            <div className="mx-auto max-w-md px-4 py-20 text-center space-y-4">
              <h1 className="font-display text-2xl font-bold gold-text">
                No Live Room Active
              </h1>
              <p className="text-sm text-[#B8AD92]">
                Pick a live room from Home or open your own room from the Hot Live Rooms bar.
              </p>
              <button
                type="button"
                onClick={
                  myPermanentRoom
                    ? () => handleJoinRoom(myPermanentRoom.id)
                    : () => setActiveTab('discover')
                }
                className="gold-btn rounded-xl px-6 py-2.5 text-sm font-bold cursor-pointer"
              >
                {myPermanentRoom ? 'Open My Room' : 'Browse Live Rooms'}
              </button>
            </div>
          ))}

        {activeTab === 'schedule' && (
          <ScheduleView
            schedule={schedule}
            user={user}
            onToggleRsvp={handleToggleRsvp}
            onCreateSchedule={handleCreateSchedule}
          />
        )}

        {activeTab === 'profile' && (
          <ProfileView
            user={user}
            followerCount={followerCount}
            visitors={visitors}
            families={families}
            agencies={agencies}
            directoryUsers={directoryUsers}
            luckyRoundsHistory={luckyRoundsHistory}
            onSaveProfile={handleSaveProfile}
            onOpenRechargeStore={handleOpenRechargeStore}
            onOpenMyItems={() => setMyItemsOpen(true)}
            entryItemOverrides={entryItemOverrides}
            storeItemOverrides={storeItemOverrides}
            themeItemOverrides={themeItemOverrides}
            onEntryInventoryUpdated={handleEntryInventoryUpdated}
            onEntryOverridesUpdated={handleEntryOverridesUpdated}
            onThemeOverridesUpdated={setThemeItemOverrides}
            onOpenWalletExchange={handleOpenWalletExchange}
            onConvertWallet={handleConvertWallet}
            onBuyStoreItem={handleBuyStoreItem}
            onToggleEquipItem={handleToggleEquipItem}
            onClaimFreeBoxItem={handleClaimFreeBoxItem}
            onClaimTask={handleClaimTask}
            onClaimLevelReward={handleClaimLevelReward}
            onUpgradeSvip={handleUpgradeSvip}
            onPairCp={handlePairCp}
            onRemoveCp={handleRemoveCp}
            onCreateFamily={handleCreateFamily}
            onJoinFamily={handleJoinFamily}
            onLeaveFamily={handleLeaveFamily}
            onCreateAgency={handleCreateAgency}
            onLogout={handleLogout}
          />
        )}
      </main>

      {!inFullScreenRoom && (
        <BottomNav
          activeTab={activeTab}
          onSelectHome={() => setActiveTab('discover')}
          onSelectLive={() => handleSelectTab('stage')}
          onPressMic={handlePressBottomMic}
          onSelectChat={handleSelectChat}
          onSelectProfile={() => setActiveTab('profile')}
        />
      )}

      <HostRoomModal
        isOpen={hostModalOpen}
        onClose={() => setHostModalOpen(false)}
        onCreateRoom={handleCreateRoom}
      />

      <QuickModals
        kind={quickModal}
        rooms={rooms}
        luckyGifts={luckyGifts}
        user={user}
        onClose={() => setQuickModal(null)}
        onJoinRoom={handleJoinRoom}
        onToggleFollow={handleToggleFollow}
        onSendGiftToRoom={handleSendGiftToRoom}
        onSubmitReport={handleSubmitReport}
      />

      <RechargeStoreModal
        isOpen={rechargeModalOpen}
        initialTab={rechargeModalTab}
        user={user}
        onClose={() => setRechargeModalOpen(false)}
        onPaymentVerified={handlePaymentVerified}
      />

      <MyItemsModal
        isOpen={myItemsOpen}
        user={user}
        inRoom={Boolean(activeRoom)}
        storeItemOverrides={storeItemOverrides}
        entryItemOverrides={entryItemOverrides}
        onClose={() => setMyItemsOpen(false)}
        onRefreshInventory={refreshInventory}
        onEquipItem={(itemId, mode) => handleEquipInventoryItem(itemId, mode)}
        onUseItem={handleUseInventoryItem}
        onStoreOverridesUpdated={setStoreItemOverrides}
        onEntryOverridesUpdated={setEntryItemOverrides}
        onOpenRechargeStore={() => handleOpenRechargeStore('store')}
        onOpenCosmeticStore={() => setActiveTab('profile')}
      />

      <DailyLoginModal
        userId={user.id}
        isOpen={dailyLoginOpen}
        onClose={() => setDailyLoginOpen(false)}
        onClaimSuccess={(wallet) => {
          setUser((prev) => ({ ...prev, wallet }));
          showToast('Wallet updated successfully!');
        }}
        showToast={showToast}
      />

      <WalletExchangeModal
        isOpen={walletExchangeOpen}
        initialDirection={walletExchangeDirection}
        user={user}
        liveSettings={walletExchangeSettings}
        onClose={() => setWalletExchangeOpen(false)}
        onWalletUpdated={handleWalletExchangeUpdated}
        onSettingsUpdated={handleExchangeSettingsUpdated}
        showToast={showToast}
      />

      {seatInvite && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
          onClick={() => setSeatInvite(null)}
        >
          <div
            className="w-full max-w-xs rounded-3xl bg-white p-5 text-[#111827] shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1 text-center">
              <h3 className="text-base font-bold text-[#111827]">Mic Seat Invitation</h3>
              <p className="text-xs leading-relaxed text-[#4B5563]">
                <span className="font-semibold text-[#111827]">{seatInvite.inviterName}</span> invited
                you to join <span className="font-semibold text-[#111827]">Seat No.{seatInvite.seatIndex}</span>
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setSeatInvite(null)}
                className="rounded-xl bg-[#F3F4F6] py-2.5 text-sm font-semibold text-[#4B5563] hover:bg-[#E5E7EB] cursor-pointer"
              >
                Decline
              </button>
              <button
                type="button"
                onClick={() => {
                  sendWs({
                    type: 'seat:take',
                    roomId: seatInvite.roomId,
                    seatIndex: seatInvite.seatIndex,
                  });
                  setSeatInvite(null);
                  showToast(`Joined Seat No.${seatInvite.seatIndex}`);
                }}
                className="rounded-xl bg-[#0F172A] py-2.5 text-sm font-semibold text-white hover:bg-[#1E293B] cursor-pointer"
              >
                Accept
              </button>
            </div>
          </div>
        </div>
      )}

      <OfflineIndicator />

      {toast && (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 rounded-xl gold-card-glow px-4 py-2.5 text-xs sm:text-sm font-medium text-[#FAF5E8] whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
