import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Backpack,
  Ban,
  BarChart3,
  Cake,
  CalendarHeart,
  Car,
  Check,
  Coins,
  Copy,
  Crown,
  Diamond,
  Flame,
  Gamepad2,
  Gift,
  Heart,
  History,
  ImagePlus,
  Info,
  Lock,
  LogOut,
  Megaphone,
  MessageCircle,
  MessageSquare,
  Mic,
  MicOff,
  Music,
  PartyPopper,
  Pause,
  Play,
  Plus,
  Rocket,
  Send,
  Settings,
  Share2,
  Shield,
  Smile,
  Sparkles,
  Star,
  Trash2,
  Trophy,
  Unlock,
  UserPlus,
  UserX,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  ClientToServerMessage,
  DjState,
  DjTrackId,
  GiftBurst,
  GiftTransaction,
  LuckyBackupRoundResult,
  LuckyGiftItem,
  PartyRoom,
  ReactionBurst,
  RoomArrivalBurst,
  RoomCategory,
  RoomGiftTab,
  ScheduledParty,
  ServerToClientMessage,
  StageSeat,
  UserProfile,
} from '../types';
import {
  BLUE_FANTASY_ROOM_BG,
  COVER_OPTIONS,
  DJ_TRACKS,
  EMOJI_REACTIONS,
  GIFT_CATALOG,
  GIFT_EVENT_BANNER,
  GIFT_IMG_TROPHY,
  GIFT_QUANTITIES,
  LUCKY_BACKUP_TIERS,
  LUCKY_GIFT_IMAGE_PRESETS,
  ROOM_GIFT_TABS,
  STORE_ITEMS,
  SVIP_TIERS,
  computeUserLevel,
  formatRelativeTime,
  getInitials,
} from '../lib/constants';
import { partyAudio } from '../lib/audioEngine';
import { SafeImage } from './SafeImage';
import { FloatingReactions } from './FloatingReactions';
import { CarEntranceOverlay } from './CarEntranceOverlay';
import { RoyalFramedAvatar, isRoyalRoleFrame } from './RoyalGoldFrame';
import { CasualGamesModal } from './CasualGamesModal';
import { RoomUserProfilePopup, type ProfilePopupTarget } from './RoomUserProfilePopup';
import { RoyalEntryTagBadge } from './RoyalEntryTagBadge';
import {
  buildRoomInviteUrl,
  buildWhatsAppRoomInviteText,
  buildWhatsAppShareUrl,
  copyTextReliable,
} from '../lib/shareUrl';
import { WhatsAppInvitePanel } from './WhatsAppInvitePanel';
import { findPremiumThemeById } from '../lib/themeItems';
import { ThemeVisualEffects } from './ThemeVisualEffects';
import { useRoomVoice } from '../hooks/useRoomVoice';

const ADMIN_CATEGORIES: RoomCategory[] = ['Celebration', 'Music', 'Chill', 'Karaoke', 'Games'];

interface PartyRoomViewProps {
  room: PartyRoom;
  user: UserProfile;
  schedule: ScheduledParty[];
  connectionStatus: 'connecting' | 'connected' | 'disconnected';
  reactions: ReactionBurst[];
  arrivals: RoomArrivalBurst[];
  onDismissArrival: (id: string) => void;
  gifts: GiftBurst[];
  sentGiftHistory: GiftTransaction[];
  receivedGiftHistory: GiftTransaction[];
  luckyGifts: LuckyGiftItem[];
  luckyRoundsHistory: LuckyBackupRoundResult[];
  lastLuckyRound: LuckyBackupRoundResult | null;
  onDismissLuckyRound: () => void;
  sfxNotice: string | null;
  onBack: () => void;
  onLeaveRoom: () => void;
  onOpenProfileSvip: () => void;
  onToggleRsvp: (scheduleId: string) => Promise<void>;
  onSendChat: (text: string) => void;
  onSendGameEvent: (text: string) => void;
  onRecordGamePlayed: () => void;
  onTakeSeat: (seatIndex: number) => void;
  onRequestSpeak: (seatIndex: number) => void;
  onCancelSpeakRequest: () => void;
  onRespondSpeakRequest: (requestId: string, action: 'approve' | 'reject') => void;
  onLeaveSeat: () => void;
  onToggleMute: () => void;
  onToggleHand: () => void;
  onSetSpeaking: (isSpeaking: boolean) => void;
  onHostSeatControl: (
    seatIndex: number,
    action: 'mute' | 'unmute' | 'lock' | 'unlock' | 'remove'
  ) => void;
  onHostInviteToSeat: (seatIndex: number, targetUserId: string) => void;
  onHostBulkSeats: (action: 'muteAll' | 'lockEmpty' | 'unlockAll') => void;
  onHostSetLayout: (maxSeats: 8 | 10 | 15) => void;
  onHostSetAnnouncement: (announcement: string, welcomeMessage: string) => void;
  onHostUpdateRoom: (patch: {
    title?: string;
    description?: string;
    category?: RoomCategory;
    announcement?: string;
    welcomeMessage?: string;
    chatEnabled?: boolean;
    giftsEnabled?: boolean;
    freeMic?: boolean;
  }) => void;
  onHostSetCover: (coverImage: string) => void;
  onHostSetAdmin: (targetUserId: string, action: 'add' | 'remove') => void;
  onHostBanUser: (targetUserId: string, action: 'ban' | 'unban') => void;
  onHostClearChat: () => void;
  onHostDeleteRoom: () => void;
  onSendReaction: (emoji: string) => void;
  onSendGift: (
    giftId: string,
    recipientId: string | undefined,
    recipientName: string,
    sendToAll: boolean,
    quantity?: number
  ) => boolean;
  onAddLuckyGift: (input: {
    roomId: string;
    name: string;
    coinPrice: number;
    image: string;
  }) => Promise<void>;
  onUpdateLuckyGift: (
    giftId: string,
    patch: { roomId: string; name?: string; coinPrice?: number; image?: string }
  ) => Promise<void>;
  onDeleteLuckyGift: (giftId: string, roomId: string) => Promise<void>;
  onOpenRechargeStore: (tab?: 'store' | 'history') => void;
  onOpenMyItems: () => void;
  onCreatePoll: (question: string, options: string[]) => void;
  onVotePoll: (pollId: string, optionId: string) => void;
  onUpdateDj: (patch: Partial<Pick<DjState, 'isPlaying' | 'trackId' | 'bpm' | 'volume'>>) => void;
  onTriggerSfx: (sfxId: 'applause' | 'airhorn' | 'chime' | 'sparkle') => void;
  sendSignal: (msg: ClientToServerMessage) => void;
  subscribeRtc: (handler: (msg: ServerToClientMessage) => void) => () => void;
}

type ActiveSheet =
  | null
  | 'chat'
  | 'emoji'
  | 'message'
  | 'gift'
  | 'activity'
  | 'vip'
  | 'events'
  | 'settings';

function GiftCatalogIcon({
  icon,
  color,
  animation,
}: {
  icon: string;
  color: string;
  animation?: string;
}) {
  const animCls =
    animation === 'bounce'
      ? 'group-hover:animate-bounce'
      : animation === 'spin'
      ? 'group-hover:rotate-12 transition-transform'
      : '';
  const style = { color };
  switch (icon) {
    case 'cake':
      return <Cake className={`h-5 w-5 ${animCls}`} style={style} />;
    case 'flame':
      return <Flame className={`h-5 w-5 ${animCls}`} style={style} />;
    case 'music':
      return <Music className={`h-5 w-5 ${animCls}`} style={style} />;
    case 'crown':
      return <Crown className={`h-5 w-5 ${animCls}`} style={style} />;
    case 'car':
      return <Car className={`h-5 w-5 ${animCls}`} style={style} />;
    case 'heart':
      return <Heart className={`h-5 w-5 ${animCls}`} style={style} />;
    case 'diamond':
      return <Diamond className={`h-5 w-5 ${animCls}`} style={style} />;
    case 'rocket':
      return <Rocket className={`h-5 w-5 ${animCls}`} style={style} />;
    case 'confetti':
      return <PartyPopper className={`h-5 w-5 ${animCls}`} style={style} />;
    default:
      return <Sparkles className={`h-5 w-5 ${animCls}`} style={style} />;
  }
}

export function PartyRoomView({
  room,
  user,
  schedule,
  connectionStatus,
  reactions,
  arrivals,
  onDismissArrival,
  gifts,
  sentGiftHistory,
  receivedGiftHistory,
  luckyGifts,
  luckyRoundsHistory,
  lastLuckyRound,
  onDismissLuckyRound,
  sfxNotice,
  onBack,
  onLeaveRoom,
  onOpenProfileSvip,
  onToggleRsvp,
  onSendChat,
  onSendGameEvent,
  onRecordGamePlayed,
  onTakeSeat,
  onRequestSpeak,
  onCancelSpeakRequest,
  onRespondSpeakRequest,
  onLeaveSeat,
  onToggleMute,
  onToggleHand,
  onSetSpeaking,
  onHostSeatControl,
  onHostInviteToSeat,
  onHostBulkSeats,
  onHostSetLayout,
  onHostSetAnnouncement,
  onHostUpdateRoom,
  onHostSetCover,
  onHostSetAdmin,
  onHostBanUser,
  onHostClearChat,
  onHostDeleteRoom,
  onSendReaction,
  onSendGift,
  onAddLuckyGift,
  onUpdateLuckyGift,
  onDeleteLuckyGift,
  onOpenRechargeStore,
  onOpenMyItems,
  onCreatePoll,
  onVotePoll,
  onUpdateDj,
  onTriggerSfx,
  sendSignal,
  subscribeRtc,
}: PartyRoomViewProps) {
  const [activeSheet, setActiveSheet] = useState<ActiveSheet>(null);
  const [speakerOn, setSpeakerOn] = useState(true);
  const [chatInput, setChatInput] = useState('');
  const [giftCategory, setGiftCategory] = useState<RoomGiftTab>('Gifts');
  const [selectedGiftId, setSelectedGiftId] = useState<string>('gold-rose');
  const [giftQuantity, setGiftQuantity] = useState<number>(1);
  const [giftTab, setGiftTab] = useState<'send' | 'sent' | 'received'>('send');
  const [giftTargetId, setGiftTargetId] = useState<string>(room.hostId);
  const [sendToAll, setSendToAll] = useState(false);
  const [giftFeedback, setGiftFeedback] = useState<string | null>(null);
  const [showLuckyRules, setShowLuckyRules] = useState(false);
  const [luckyConfirmOpen, setLuckyConfirmOpen] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const [copiedUserId, setCopiedUserId] = useState(false);
  const [speakRequestNotice, setSpeakRequestNotice] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [shareSheetOpen, setShareSheetOpen] = useState(false);
  const [gamesOpen, setGamesOpen] = useState(false);
  const [selectedSeat, setSelectedSeat] = useState<StageSeat | null>(null);
  const [profilePopupTarget, setProfilePopupTarget] = useState<ProfilePopupTarget | null>(null);
  const [inviteMode, setInviteMode] = useState(false);
  const [inviteSentTo, setInviteSentTo] = useState<string | null>(null);
  const [copiedInviteInSheet, setCopiedInviteInSheet] = useState(false);
  const [emojiCooldown, setEmojiCooldown] = useState(false);
  const [emojiNotice, setEmojiNotice] = useState<string | null>(null);
  const [lastTappedEmoji, setLastTappedEmoji] = useState<string | null>(null);
  const emojiTimestampsRef = useRef<number[]>([]);

  // Map each user's latest live reaction so emojis appear right next to their photo & ID
  const latestReactionByUser = new Map<string, ReactionBurst>();
  for (const rx of reactions) {
    if (rx.userId) {
      latestReactionByUser.set(rx.userId, rx);
    }
  }
  const myActiveReaction = latestReactionByUser.get(user.id) ?? null;

  const handleTapEmoji = (emoji: string) => {
    const now = Date.now();
    const recent = emojiTimestampsRef.current.filter((ts) => now - ts < 10_000);
    const lastTs = recent[recent.length - 1] ?? 0;
    if (now - lastTs < 600 || recent.length >= 6) {
      setEmojiNotice('Slow down — max 6 emojis per 10 seconds.');
      setTimeout(() => setEmojiNotice(null), 1800);
      return;
    }
    recent.push(now);
    emojiTimestampsRef.current = recent;
    setEmojiNotice(null);
    setLastTappedEmoji(emoji);
    setEmojiCooldown(true);
    onSendReaction(emoji);
    setTimeout(() => setEmojiCooldown(false), 600);
    setTimeout(() => {
      setLastTappedEmoji((prev) => (prev === emoji ? null : prev));
    }, 320);
  };

  // Keep selected seat synced with real-time WebSocket updates
  const liveSelectedSeat = selectedSeat
    ? room.seats.find((s) => s.index === selectedSeat.index) ?? null
    : null;
  const seatedUserIds = new Set(room.seats.map((s) => s.userId).filter(Boolean) as string[]);
  const unseatedListeners = room.listeners.filter(
    (member) =>
      member.id !== user.id &&
      member.id !== room.hostId &&
      !seatedUserIds.has(member.id)
  );

  // Room Admin Settings state
  const [adminTab, setAdminTab] = useState<'general' | 'seats' | 'lucky' | 'admins' | 'safety'>('general');
  const [newLuckyName, setNewLuckyName] = useState('');
  const [newLuckyPrice, setNewLuckyPrice] = useState('30');
  const [newLuckyImage, setNewLuckyImage] = useState(LUCKY_GIFT_IMAGE_PRESETS[0].url);
  const [luckyBusy, setLuckyBusy] = useState(false);
  const [luckyPriceDrafts, setLuckyPriceDrafts] = useState<Record<string, string>>({});
  const luckyFileInputRef = useRef<HTMLInputElement | null>(null);
  const [draftTitle, setDraftTitle] = useState(room.title);
  const [draftDescription, setDraftDescription] = useState(room.description);
  const [draftCategory, setDraftCategory] = useState<RoomCategory>(room.category);
  const [draftAnn, setDraftAnn] = useState(room.announcement);
  const [draftWelcome, setDraftWelcome] = useState(room.welcomeMessage);
  const [adminInputId, setAdminInputId] = useState('');
  const [adminNotice, setAdminNotice] = useState<string | null>(null);
  const [confirmCloseRoom, setConfirmCloseRoom] = useState(false);
  const coverFileInputRef = useRef<HTMLInputElement | null>(null);

  // Poll creation draft
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOpt1, setPollOpt1] = useState('');
  const [pollOpt2, setPollOpt2] = useState('');

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const chatInputRef = useRef<HTMLInputElement | null>(null);

  const isOwner = room.ownerUserId === user.id || room.hostId === user.id;
  const adminIds = room.adminIds ?? [];
  const bannedIds = room.bannedIds ?? [];
  const isHostUser = isOwner || adminIds.includes(user.id);
  const chatEnabled = room.chatEnabled !== false;
  const giftsEnabled = room.giftsEnabled !== false;
  const freeMic = room.freeMic !== false;

  const realListeners = room.listeners.filter(
    (m) =>
      m.id &&
      !m.id.startsWith('guest-') &&
      !m.id.startsWith('test-') &&
      !/^Guest(\s+\d+)?$/i.test(m.name || '')
  );
  const guestSeats = room.seats.filter((s) => s.index > 0 && !s.isHost).slice(0, room.maxSeats);
  const ownerOnGuestSeat = guestSeats.find((s) => s.userId === room.hostId) ?? null;
  const lockedSeatCount = guestSeats.filter((s) => s.isLocked).length;
  const mySeat = guestSeats.find((s) => s.userId === user.id) ?? null;
  const speakRequests = (room.speakRequests ?? []).filter(
    (r) =>
      r.userId &&
      !r.userId.startsWith('guest-') &&
      !r.userId.startsWith('test-') &&
      !/^Guest(\s+\d+)?$/i.test(r.userName || '')
  );
  const myPendingRequest = speakRequests.find((r) => r.userId === user.id) ?? null;

  const userLevel = computeUserLevel(user.xp).level;
  // Singing Star Level & Trophy milestone computed from real host/room data
  const hostXpLevel = isOwner ? userLevel : 0;
  const singingStarLevel = Math.min(
    100,
    Math.max(hostXpLevel, Math.floor((room.totalGifts || 0) / 100) + Math.floor(room.messages.length / 20))
  );
  const eventTarget = Math.max(500, Math.ceil(((room.totalGifts || 0) + 1) / 500) * 500);
  const eventPct = Math.min(100, Math.round(((room.totalGifts || 0) / eventTarget) * 100));

  useEffect(() => {
    setDraftTitle(room.title);
    setDraftDescription(room.description);
    setDraftCategory(room.category);
    setDraftAnn(room.announcement);
    setDraftWelcome(room.welcomeMessage);
  }, [room.title, room.description, room.category, room.announcement, room.welcomeMessage]);

  useEffect(() => {
    partyAudio.setSpeakerEnabled(speakerOn);
    return () => {
      partyAudio.setSpeakerEnabled(true);
    };
  }, [speakerOn]);

  useEffect(() => {
    if (activeSheet === 'chat') {
      setTimeout(() => {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
        chatInputRef.current?.focus();
      }, 100);
    }
  }, [activeSheet, room.messages.length]);

  const roomPeerIds = useMemo(() => {
    const ids = new Set<string>();
    for (const s of room.seats) {
      if (s.userId && s.userId !== user.id) ids.add(s.userId);
    }
    for (const l of room.listeners) {
      if (l.id && l.id !== user.id) ids.add(l.id);
    }
    return Array.from(ids);
  }, [room.seats, room.listeners, user.id]);

  // Real-time two-way WebRTC voice + automatic WebSocket PCM relay fallback
  const { audioBlocked, micError, unlockAudio } = useRoomVoice({
    roomId: room.id,
    userId: user.id,
    isSeated: Boolean(mySeat),
    isMuted: Boolean(!mySeat || mySeat.isMuted),
    speakerOn,
    peerIds: roomPeerIds,
    connectionStatus,
    onSetSpeaking,
    sendSignal,
    subscribeRtc,
  });

  const handleToggleSpeaker = () => {
    setSpeakerOn((prev) => {
      const next = !prev;
      if (next) unlockAudio();
      return next;
    });
  };

  const handleCopyRoomId = async () => {
    const ok = await copyTextReliable(room.numericId || room.id);
    if (ok) {
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 1800);
    }
  };

  const handleCopyUserId = async () => {
    const ok = await copyTextReliable(user.numericId || user.id);
    if (ok) {
      setCopiedUserId(true);
      setTimeout(() => setCopiedUserId(false), 1800);
    }
  };

  const triggerSpeakRequestNotice = (text: string) => {
    setSpeakRequestNotice(text);
    setTimeout(() => setSpeakRequestNotice((prev) => (prev === text ? null : prev)), 2800);
  };

  const roomInviteUrl = buildRoomInviteUrl(room.id, user.numericId);
  const roomWhatsappText = buildWhatsAppRoomInviteText(
    room.title,
    room.numericId,
    user.name,
    roomInviteUrl
  );

  const handleShareRoom = () => {
    setShareSheetOpen(true);
  };

  const handleSubmitChat = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed) return;
    onSendChat(trimmed);
    setChatInput('');
  };

  const handleSeatMicClick = (e: React.MouseEvent, seat: StageSeat) => {
    e.stopPropagation();
    if (speakerOn) unlockAudio();
    if (seat.isLocked) {
      if (isOwner) {
        onTakeSeat(seat.index);
      } else if (isHostUser) {
        onHostSeatControl(seat.index, 'unlock');
      }
      return;
    }
    if (seat.userId === user.id) {
      onToggleMute();
      return;
    }
    if (isHostUser && seat.userId) {
      if (seat.userId !== room.hostId || isOwner) {
        onHostSeatControl(seat.index, seat.isMuted ? 'unmute' : 'mute');
      }
      return;
    }
    if (!seat.userId) {
      if (isHostUser) {
        onTakeSeat(seat.index);
      } else if (myPendingRequest?.seatIndex === seat.index) {
        onCancelSpeakRequest();
        triggerSpeakRequestNotice(`Cancelled request for Seat No.${seat.index}.`);
      } else {
        onRequestSpeak(seat.index);
        triggerSpeakRequestNotice(`Speak request sent for Seat No.${seat.index}.`);
      }
    }
  };

  const openUserProfile = (target: ProfilePopupTarget) => {
    setSelectedSeat(null);
    setProfilePopupTarget(target);
  };

  const handleSeatCardClick = (seat: StageSeat) => {
    // Clicking any occupied seat (No.1–No.8) opens that user's Profile Popup (with Host Mute/Remove controls)
    if (seat.userId) {
      openUserProfile({
        userId: seat.userId,
        numericId: seat.numericId || undefined,
        userName: seat.userName || 'Member',
        avatarColor: seat.avatarColor || undefined,
        photoURL: seat.photoURL,
        seat,
      });
      return;
    }
    // Empty or locked seat: Host / Admin opens Seat Management Sheet
    if (isHostUser) {
      setInviteMode(false);
      setInviteSentTo(null);
      setSelectedSeat(seat);
      return;
    }
    if (seat.isLocked) {
      triggerSpeakRequestNotice(`Seat No.${seat.index} is locked by the host.`);
      return;
    }
    if (mySeat) {
      triggerSpeakRequestNotice(`You are already on Seat No.${mySeat.index}.`);
      return;
    }
    if (myPendingRequest?.seatIndex === seat.index) {
      onCancelSpeakRequest();
      triggerSpeakRequestNotice(`Speak request for Seat No.${seat.index} cancelled.`);
      return;
    }
    onRequestSpeak(seat.index);
    triggerSpeakRequestNotice(`Speak request sent for Seat No.${seat.index} — waiting for host approval.`);
  };

  const showAdminNotice = (text: string) => {
    setAdminNotice(text);
    setTimeout(() => setAdminNotice((prev) => (prev === text ? null : prev)), 2600);
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isHostUser) return;
    onHostUpdateRoom({
      title: draftTitle.trim(),
      description: draftDescription.trim(),
      category: draftCategory,
      announcement: draftAnn.trim(),
      welcomeMessage: draftWelcome.trim(),
    });
    onHostSetAnnouncement(draftAnn.trim(), draftWelcome.trim());
    showAdminNotice('Room settings saved live!');
  };

  const handleCoverUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const targetW = 640;
        const targetH = Math.max(360, Math.round((img.height / Math.max(1, img.width)) * targetW));
        canvas.width = targetW;
        canvas.height = Math.min(targetH, 960);
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
        onHostSetCover(dataUrl);
        showAdminNotice('Room background updated!');
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleCreatePollSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pollQuestion.trim() || !pollOpt1.trim() || !pollOpt2.trim()) return;
    onCreatePoll(pollQuestion.trim(), [pollOpt1.trim(), pollOpt2.trim()]);
    setPollQuestion('');
    setPollOpt1('');
    setPollOpt2('');
  };

  const equippedTheme = findPremiumThemeById(user.equippedByCategory?.Theme);
  const roomBg = equippedTheme?.image || room.coverImage || BLUE_FANTASY_ROOM_BG;
  const isLuckyTab = giftCategory === 'Lucky';

  // Strictly separated gift pools: Lucky tab reads ONLY luckyGifts; other 5 tabs read ONLY GIFT_CATALOG
  const filteredNormalGifts = isLuckyTab
    ? []
    : GIFT_CATALOG.filter((g) => (g.tabs ? g.tabs.includes(giftCategory) : g.category === giftCategory));

  const activeNormalGift = isLuckyTab
    ? null
    : filteredNormalGifts.find((g) => g.id === selectedGiftId) ?? filteredNormalGifts[0] ?? null;

  const activeLuckyGift = isLuckyTab
    ? luckyGifts.find((g) => g.id === selectedGiftId) ?? luckyGifts[0] ?? null
    : null;

  const activeGift = isLuckyTab
    ? activeLuckyGift
      ? {
          id: activeLuckyGift.id,
          name: activeLuckyGift.name,
          cost: activeLuckyGift.coinPrice,
          image: activeLuckyGift.image,
          isLucky: true,
        }
      : null
    : activeNormalGift
    ? {
        id: activeNormalGift.id,
        name: activeNormalGift.name,
        cost: activeNormalGift.cost,
        image: activeNormalGift.image,
        isLucky: false,
      }
    : null;

  const giftRecipients = Array.from(
    new Map(
      [
        { id: room.hostId, numericId: room.hostNumericId, name: `${room.hostName} (Host)` },
        ...room.seats
          .filter((s) => s.userId && s.userId !== room.hostId)
          .map((s) => ({
            id: s.userId as string,
            numericId: s.numericId || '',
            name: s.userName || 'Member',
          })),
        ...realListeners
          .filter((l) => l.id !== room.hostId)
          .map((l) => ({ id: l.id, numericId: l.numericId, name: l.name })),
      ].map((r) => [r.id, r])
    ).values()
  );

  const selectedRecipient =
    giftRecipients.find((r) => r.id === giftTargetId) ?? giftRecipients[0];

  const allRecipientsCount = Math.max(
    1,
    room.seats.filter((s) => s.userId && s.userId !== user.id).length
  );
  const totalGiftCost =
    (activeGift?.cost ?? 0) * giftQuantity * (sendToAll ? allRecipientsCount : 1);

  const recentChatMessages = room.messages
    .filter(
      (m) =>
        (!m.userId || (!m.userId.startsWith('guest-') && !m.userId.startsWith('test-'))) &&
        !/^Guest\s+\d+$/i.test(m.userName || '')
    )
    .slice(-5);

  const executeGiftSend = () => {
    if (!activeGift) return;
    const targetName = sendToAll
      ? 'All in Room'
      : selectedRecipient?.name || room.hostName;
    if (totalGiftCost > user.coins) {
      setGiftFeedback(
        `Need ${totalGiftCost} Coins (Balance: ${user.coins}). Coins were not deducted.`
      );
      onOpenRechargeStore('store');
      return;
    }
    const ok = onSendGift(
      activeGift.id,
      sendToAll ? undefined : selectedRecipient?.id,
      targetName,
      sendToAll,
      giftQuantity
    );
    if (ok) {
      const idText = !sendToAll && selectedRecipient?.numericId ? ` (ID: ${selectedRecipient.numericId})` : '';
      setGiftFeedback(
        activeGift.isLucky
          ? `Sent Lucky Gift ${giftQuantity > 1 ? `${giftQuantity}× ` : ''}${activeGift.name} to ${targetName}${idText}. Calculating fair round...`
          : `Sent ${giftQuantity > 1 ? `${giftQuantity}× ` : ''}${activeGift.name} to ${targetName}${idText}!`
      );
      setTimeout(() => setGiftFeedback(null), 3000);
    } else {
      setGiftFeedback('Not enough coins. Coins were not deducted — open Recharge Store to top up.');
      onOpenRechargeStore('store');
    }
  };

  const handleConfirmSendGift = () => {
    if (!activeGift) return;
    if (totalGiftCost > user.coins) {
      setGiftFeedback(
        `Need ${totalGiftCost} Coins (Balance: ${user.coins}). Coins were not deducted.`
      );
      onOpenRechargeStore('store');
      return;
    }
    if (activeGift.isLucky) {
      setLuckyConfirmOpen(true);
      return;
    }
    executeGiftSend();
  };

  return (
    <div
      className="relative min-h-[100dvh] w-full overflow-x-hidden bg-[#03050B] text-[#FAF5E8] flex flex-col"
      onPointerDownCapture={() => {
        if (audioBlocked && speakerOn) unlockAudio();
      }}
    >
      {/* DARK BLACK & ROYAL NAVY BLUE / EQUIPPED LUXURY THEME BACKGROUND */}
      <div className="fixed inset-0 z-0 pointer-events-none">
        <div
          className="h-full w-full"
          style={{
            filter:
              equippedTheme && equippedTheme.imageFilter !== 'none'
                ? equippedTheme.imageFilter
                : undefined,
          }}
        >
          <SafeImage
            src={roomBg}
            alt={room.title}
            className="h-full w-full object-cover opacity-35 scale-[1.03]"
          />
        </div>
        {equippedTheme && <ThemeVisualEffects theme={equippedTheme} variant="backdrop" />}
        <div
          className="absolute inset-0"
          style={{
            background: equippedTheme
              ? 'radial-gradient(ellipse 85% 48% at 50% 16%, rgba(16, 26, 66, 0.42) 0%, rgba(5, 11, 28, 0.84) 55%, rgba(3, 6, 18, 0.96) 100%)'
              : 'radial-gradient(ellipse 85% 48% at 50% 16%, rgba(28, 66, 152, 0.48) 0%, rgba(6, 15, 42, 0.9) 54%, rgba(3, 7, 20, 0.98) 100%)',
          }}
        />
        <div
          className="absolute inset-x-0 top-12 mx-auto h-64 w-64 rounded-full opacity-35 blur-3xl"
          style={{ background: 'radial-gradient(circle, rgba(246, 213, 122, 0.28) 0%, transparent 70%)' }}
        />
      </div>

      {/* FLOATING REACTIONS & 3D GOLDEN GIFT ANIMATIONS */}
      <FloatingReactions reactions={reactions} gifts={gifts} />

      {/* CAR ENTRY & EQUIPPED FRAME ARRIVAL OVERLAY */}
      <CarEntranceOverlay
        arrival={arrivals[arrivals.length - 1] ?? null}
        onDismiss={() => {
          const latest = arrivals[arrivals.length - 1];
          if (latest) onDismissArrival(latest.id);
        }}
      />

      {/* 1. TOP HEADER: Logged-in User Profile Photo, Username, Level, Numeric ID, Copy ID | Settings, Share, Exit */}
      <header className="relative z-20 flex items-center justify-between gap-2 px-3 pt-2.5 pb-2 border-b border-[#F6D57A]/20 bg-[#040B1F]/88 backdrop-blur-md">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <button
            type="button"
            onClick={onBack}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#F6D57A]/35 bg-[#0A1738]/90 text-[#FAF5E8] hover:border-[#FCE39A] transition-colors cursor-pointer"
            aria-label="Back to rooms"
          >
            <ArrowLeft className="h-4.5 w-4.5" />
          </button>

          {(() => {
            const selfFrameId = user.equippedByCategory?.Frame;
            const selfHasRoleFrame = isRoyalRoleFrame(selfFrameId);
            return (
              <div
                role="button"
                tabIndex={0}
                onClick={() =>
                  openUserProfile({
                    userId: user.id,
                    numericId: user.numericId,
                    userName: user.name,
                    avatarColor: user.avatarColor,
                    photoURL: user.photoURL,
                    frameId: selfFrameId,
                    seat: mySeat,
                  })
                }
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    openUserProfile({
                      userId: user.id,
                      numericId: user.numericId,
                      userName: user.name,
                      avatarColor: user.avatarColor,
                      photoURL: user.photoURL,
                      frameId: selfFrameId,
                      seat: mySeat,
                    });
                  }
                }}
                className="flex items-center gap-2 rounded-2xl border border-[#F6D57A]/40 bg-[#081434]/90 pl-1.5 pr-2.5 py-1 min-w-0 max-w-[235px] sm:max-w-xs cursor-pointer hover:border-[#FCE39A] transition-colors shadow-[0_4px_16px_rgba(0,0,0,0.4)]"
              >
                <div className="relative shrink-0">
                  {selfHasRoleFrame ? (
                    <RoyalFramedAvatar
                      frameId={selfFrameId}
                      photoURL={user.photoURL}
                      name={user.name}
                      avatarColor={user.avatarColor}
                      className="h-10 w-10"
                      initialsClassName="text-[10px]"
                      showSparkles={false}
                    />
                  ) : (
                    <div
                      className={`flex h-9 w-9 items-center justify-center overflow-hidden rounded-full font-display text-xs font-bold text-[#0D0A04] border border-[#F6D57A] ${
                        STORE_ITEMS.find((i) => i.id === selfFrameId)?.ringClass || ''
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
                  )}
                </div>
                <div className="min-w-0 flex-1 leading-tight">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <p className="text-xs font-bold text-[#FAF5E8] truncate">{user.name}</p>
                    <span className="shrink-0 text-[10px] font-bold text-[#FCE39A] tabular-nums">
                      · Lv.{userLevel}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 mt-0.5 min-w-0">
                    <span className="font-mono text-[10px] text-sky-200/85 truncate tabular-nums">
                      ID: {user.numericId}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleCopyUserId();
                      }}
                      title="Copy User ID"
                      aria-label="Copy User ID"
                      className="inline-flex h-5 items-center gap-0.5 rounded-md border border-[#F6D57A]/35 bg-[#0F204D] px-1.5 font-mono text-[9px] font-semibold text-[#FCE39A] hover:border-[#FCE39A] shrink-0 cursor-pointer"
                    >
                      {copiedUserId ? (
                        <>
                          <Check className="h-2.5 w-2.5 text-emerald-400" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-2.5 w-2.5" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>

        {/* Right Controls: Settings, Share, Exit */}
        <div className="flex items-center gap-1.5 shrink-0">
          {isHostUser && (
            <button
              type="button"
              onClick={() => setActiveSheet('settings')}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-[#F6D57A]/45 bg-[#0A1738]/90 text-[#FCE39A] hover:bg-[#132454] cursor-pointer transition-colors"
              aria-label="Room Settings"
              title="Room Settings"
            >
              <Settings className="h-4.5 w-4.5" />
            </button>
          )}
          <button
            type="button"
            onClick={handleShareRoom}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-[#F6D57A]/40 bg-[#0A1738]/90 text-emerald-300 hover:bg-[#132454] cursor-pointer transition-colors"
            aria-label="Share Room"
            title="Share Room"
          >
            {copiedLink ? <Check className="h-4.5 w-4.5 text-emerald-400" /> : <Share2 className="h-4.5 w-4.5" />}
          </button>
          <button
            type="button"
            onClick={onLeaveRoom}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-rose-400/50 bg-rose-950/75 text-rose-200 hover:bg-rose-900/80 cursor-pointer transition-colors"
            aria-label="Exit Room"
            title="Exit Room"
          >
            <LogOut className="h-4.5 w-4.5" />
          </button>
        </div>
      </header>

      {/* VOICE AUTOPLAY UNLOCK OR MIC PERMISSION NOTICE */}
      {((audioBlocked && speakerOn) || micError) && (
        <div className="relative z-10 mx-auto w-full max-w-lg px-3 pt-1.5 space-y-1.5">
          {audioBlocked && speakerOn && (
            <button
              type="button"
              onClick={unlockAudio}
              className="w-full flex items-center justify-center gap-2 rounded-xl border border-emerald-400/55 bg-emerald-950/85 px-3 py-2 text-xs font-bold text-emerald-200 shadow-lg hover:bg-emerald-900/90 cursor-pointer transition-colors"
            >
              <Volume2 className="h-4 w-4 text-emerald-300 shrink-0" />
              <span>Tap to Enable Room Voice Audio</span>
            </button>
          )}
          {micError && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-400/45 bg-rose-950/85 px-3 py-1.5 text-[11px] font-medium text-rose-200">
              <MicOff className="h-3.5 w-3.5 text-rose-300 shrink-0" />
              <span>{micError}</span>
            </div>
          )}
        </div>
      )}

      {/* 2. GOLDEN GIFT EVENT BANNER AT TOP */}
      <div className="relative z-10 mx-auto w-full max-w-lg px-3 pt-2 pb-1">
        <div className="relative w-full overflow-hidden rounded-2xl border border-[#F6D57A]/60 bg-gradient-to-r from-[#081538]/95 via-[#0F2354]/92 to-[#1D1608]/95 shadow-[0_10px_28px_rgba(0,0,0,0.55),0_0_24px_rgba(246,213,122,0.14)]">
          <img
            src={GIFT_EVENT_BANNER}
            alt="Golden Gift Event backdrop"
            referrerPolicy="no-referrer"
            className="absolute inset-0 h-full w-full object-cover opacity-30 pointer-events-none"
          />
          <div className="relative z-10 flex items-center justify-between gap-2.5 px-3 py-2">
            {/* Trophy Image Emblem */}
            <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-[#FCE39A]/65 bg-[#050C22] shadow-[0_0_16px_rgba(246,213,122,0.3)] flex items-center justify-center">
              <img
                src={GIFT_IMG_TROPHY}
                alt="Golden Trophy"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>

            {/* Event Title + Coin Progress Bar */}
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center justify-between gap-1">
                <span className="font-display text-xs sm:text-sm font-bold text-[#FCE39A] truncate">
                  Golden Gift Event
                </span>
                <span className="font-mono text-[10px] font-bold text-[#F6D57A] tabular-nums shrink-0">
                  {eventPct}%
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-[#040A1A] border border-[#F6D57A]/30 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#B8860B] via-[#FCE39A] to-[#F6D57A] transition-all duration-300"
                  style={{ width: `${Math.max(4, eventPct)}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[10px] text-sky-100/85 tabular-nums">
                <span className="font-mono truncate">
                  {room.totalGifts.toLocaleString()} / {eventTarget.toLocaleString()} Coins
                </span>
                <span className="inline-flex items-center gap-1 text-sky-200/80 shrink-0">
                  <Users className="h-3 w-3 text-sky-300" />
                  {room.listenerCount}
                </span>
              </div>
            </div>

            {/* Golden Send Gift CTA */}
            <button
              type="button"
              onClick={() => {
                setGiftTab('send');
                setActiveSheet('gift');
              }}
              className="gold-btn shrink-0 rounded-xl px-3.5 py-2.5 text-[11px] font-bold whitespace-nowrap cursor-pointer min-h-[40px]"
            >
              Send Gift
            </button>
          </div>
        </div>
      </div>

      {/* MAIN CONTENT (Android mobile-first vertical stage) */}
      <div className="relative z-10 flex-1 flex flex-col justify-between px-3 pt-1.5 pb-24 max-w-lg mx-auto w-full gap-2.5">
        {/* 3. HOST SECTION: Large Circular Host Photo, Golden Crown Badge, Mic Status, Username/Room Name, Level, Trophy & Room ID */}
        <section className="relative flex flex-col items-center">
          {(() => {
            const hostFrameId =
              ownerOnGuestSeat?.frameId ||
              (isOwner ? user.equippedByCategory?.Frame : undefined);
            const hostHasRoleFrame = isRoyalRoleFrame(hostFrameId);
            const hostLiveMicActive = Boolean(ownerOnGuestSeat && !ownerOnGuestSeat.isMuted);
            const hostIsSpeaking = Boolean(ownerOnGuestSeat?.isSpeaking);
            const hostReaction = latestReactionByUser.get(room.hostId);

            return (
              <div className="w-full rounded-2xl border border-[#F6D57A]/35 bg-gradient-to-b from-[#0A183D]/78 via-[#071230]/75 to-[#050C22]/75 backdrop-blur-md px-3.5 py-3 shadow-[0_12px_32px_rgba(0,0,0,0.45)] flex flex-col items-center text-center">
                <div className="relative">
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() =>
                      openUserProfile({
                        userId: room.hostId,
                        numericId: room.hostNumericId,
                        userName: room.hostName,
                        avatarColor: room.hostColor,
                        photoURL: room.hostPhotoURL,
                        frameId: hostFrameId,
                        seat: ownerOnGuestSeat,
                      })
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        openUserProfile({
                          userId: room.hostId,
                          numericId: room.hostNumericId,
                          userName: room.hostName,
                          avatarColor: room.hostColor,
                          photoURL: room.hostPhotoURL,
                          frameId: hostFrameId,
                          seat: ownerOnGuestSeat,
                        });
                      }
                    }}
                    aria-label={`View Host ${room.hostName} profile`}
                    className={`relative flex items-center justify-center rounded-full cursor-pointer transition-transform active:scale-95 ${
                      hostHasRoleFrame
                        ? 'h-28 w-28 sm:h-32 sm:w-32 -my-1.5'
                        : `h-20 w-20 sm:h-24 sm:w-24 p-1 bg-gradient-to-tr from-[#B8860B] via-[#FCE39A] to-[#D4AF37] shadow-[0_0_28px_rgba(246,213,122,0.45)] ${
                            hostIsSpeaking
                              ? 'ring-4 ring-emerald-400/85'
                              : STORE_ITEMS.find((i) => i.id === hostFrameId)?.ringClass || ''
                          }`
                    }`}
                  >
                    {hostHasRoleFrame ? (
                      <RoyalFramedAvatar
                        frameId={hostFrameId}
                        photoURL={room.hostPhotoURL}
                        name={room.hostName}
                        avatarColor={room.hostColor}
                        className="h-full w-full"
                        initialsClassName="text-xl"
                        isSpeaking={hostIsSpeaking}
                      />
                    ) : (
                      <div
                        className="flex h-full w-full items-center justify-center overflow-hidden rounded-full border-2 border-[#050B1E] font-display text-xl font-bold text-[#0D0A04]"
                        style={{ backgroundColor: room.hostColor }}
                      >
                        {room.hostPhotoURL ? (
                          <img
                            src={room.hostPhotoURL}
                            alt={room.hostName}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          getInitials(room.hostName)
                        )}
                      </div>
                    )}

                    {/* Golden Crown Badge */}
                    <span
                      title="Room Host"
                      className="absolute -top-2.5 left-1/2 -translate-x-1/2 z-20 flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#050B1E] bg-gradient-to-br from-[#FFF3C4] via-[#FCE39A] to-[#C69214] text-[#0D0A04] shadow-[0_4px_12px_rgba(246,213,122,0.55)]"
                    >
                      <Crown className="h-3.5 w-3.5" />
                    </span>

                    {/* Microphone Status Badge */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (!isOwner) return;
                        if (speakerOn) unlockAudio();
                        if (ownerOnGuestSeat) {
                          onToggleMute();
                        } else {
                          const openSeat =
                            guestSeats.find((s) => !s.userId && !s.isLocked) ??
                            guestSeats.find((s) => !s.userId);
                          if (openSeat) onTakeSeat(openSeat.index);
                        }
                      }}
                      aria-label={
                        hostLiveMicActive ? 'Host microphone active' : 'Host microphone muted or off stage'
                      }
                      className={`absolute z-30 flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#050B1E] shadow-md ${
                        hostHasRoleFrame ? 'bottom-1.5 right-1.5' : '-bottom-0.5 -right-0.5'
                      } ${
                        hostLiveMicActive
                          ? 'bg-emerald-500 text-white'
                          : ownerOnGuestSeat
                          ? 'bg-rose-600 text-white'
                          : 'bg-[#0C1C45] text-sky-200/85'
                      } ${isOwner ? 'cursor-pointer' : 'cursor-default'}`}
                    >
                      {hostLiveMicActive ? (
                        <Mic className="h-3.5 w-3.5" />
                      ) : (
                        <MicOff className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>

                  {hostReaction && (
                    <div
                      key={hostReaction.id}
                      aria-hidden="true"
                      className="animate-seat-emoji-pop pointer-events-none absolute -top-5 left-1/2 z-30 flex items-center justify-center rounded-full bg-white/95 px-2 py-0.5 text-2xl shadow-[0_8px_24px_rgba(0,0,0,0.45)] ring-2 ring-[#FCE39A]/80"
                    >
                      {hostReaction.emoji}
                    </div>
                  )}
                </div>

                {/* Room Name + Host Username + Level + Trophy + Room ID */}
                <div className="mt-2.5 w-full space-y-1">
                  <div className="flex items-center justify-center gap-2 min-w-0">
                    <h1 className="font-display text-base sm:text-lg font-bold text-[#FAF5E8] truncate drop-shadow">
                      {room.title}
                    </h1>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[11px] font-semibold">
                    <span className="text-[#FAF5E8] truncate max-w-[140px]">
                      Host: <span className="text-[#FCE39A]">{room.hostName}</span>
                    </span>
                    <span aria-hidden="true" className="text-white/25">·</span>
                    <span className="inline-flex items-center gap-1 text-[#FCE39A] tabular-nums">
                      <Star className="h-3.5 w-3.5 fill-[#F6D57A] text-[#F6D57A]" />
                      Lv.{singingStarLevel}
                    </span>
                    <span aria-hidden="true" className="text-white/25">·</span>
                    <span className="inline-flex items-center gap-1 text-amber-300 tabular-nums">
                      <Trophy className="h-3.5 w-3.5 text-[#F6D57A]" />
                      {room.totalGifts.toLocaleString()}
                    </span>
                  </div>

                  <div className="flex items-center justify-center gap-2 text-[10px] text-sky-200/85 tabular-nums">
                    <span className="font-mono">Room ID: {room.numericId}</span>
                    <button
                      type="button"
                      onClick={() => void handleCopyRoomId()}
                      aria-label="Copy Room ID"
                      className="inline-flex items-center gap-1 rounded-md border border-[#F6D57A]/35 bg-[#0C1B42] px-1.5 py-0.5 font-mono text-[9px] text-[#FCE39A] hover:border-[#FCE39A] cursor-pointer"
                    >
                      {copiedId ? (
                        <>
                          <Check className="h-2.5 w-2.5 text-emerald-400" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-2.5 w-2.5" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                    {ownerOnGuestSeat && (
                      <>
                        <span aria-hidden="true" className="text-white/25">·</span>
                        <span className="text-emerald-300 font-semibold">
                          Mic No.{ownerOnGuestSeat.index}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}
        </section>

        {/* Speak Request / SFX Feedback Toast */}
        {(speakRequestNotice || sfxNotice) && (
          <div className="mx-auto rounded-xl border border-[#F6D57A]/55 bg-[#09163A]/95 px-3.5 py-1.5 text-[11px] font-semibold text-[#FCE39A] text-center shadow-lg">
            {speakRequestNotice || `🔊 ${sfxNotice}`}
          </div>
        )}

        {/* 4. 8 CIRCULAR MICROPHONE SEATS (No.1 to No.8) WITH REQUEST TO SPEAK & HOST CONTROLS */}
        <section className="space-y-2.5">
          <div className="grid grid-cols-4 gap-x-2 gap-y-3">
            {guestSeats.map((seat, idx) => {
              const seatNo = idx + 1;
              const occupied = Boolean(seat.userId);
              const isMine = seat.userId === user.id;
              const isSeatOwner = Boolean(seat.userId && seat.userId === room.hostId);
              const isMyRequestedSeat = !occupied && myPendingRequest?.seatIndex === seat.index;
              const seatPendingCount = !occupied
                ? speakRequests.filter((r) => r.seatIndex === seat.index).length
                : 0;
              const seatFrameId =
                seat.frameId || (isMine ? user.equippedByCategory?.Frame : undefined);
              const seatHasRoleFrame = occupied && !seat.isLocked && isRoyalRoleFrame(seatFrameId);
              return (
                <div
                  key={seat.index}
                  onClick={() => handleSeatCardClick(seat)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') handleSeatCardClick(seat);
                  }}
                  className="flex flex-col items-center gap-1 cursor-pointer select-none group"
                >
                  <div className={`relative flex items-center justify-center ${seatHasRoleFrame ? 'h-[76px] w-[76px] sm:h-[84px] sm:w-[84px] -my-1.5' : ''}`}>
                    {seatHasRoleFrame ? (
                      <RoyalFramedAvatar
                        frameId={seatFrameId}
                        photoURL={seat.photoURL}
                        name={seat.userName || 'Member'}
                        avatarColor={seat.avatarColor || '#D4AF37'}
                        className="h-full w-full"
                        initialsClassName="text-[11px]"
                        showSparkles={false}
                        isSpeaking={seat.isSpeaking}
                      />
                    ) : (
                      <div
                        className={`flex h-15 w-15 sm:h-16 sm:w-16 items-center justify-center rounded-full overflow-hidden transition-all backdrop-blur-md border-2 ${
                          seat.isLocked
                            ? 'border-amber-400/75 bg-amber-950/65 text-amber-300'
                            : occupied
                            ? seat.isSpeaking
                              ? 'border-emerald-400 shadow-[0_0_20px_rgba(52,211,153,0.75)] scale-[1.04]'
                              : STORE_ITEMS.find((i) => i.id === seatFrameId)?.ringClass ||
                                (isMine || isSeatOwner
                                  ? 'border-[#FCE39A] shadow-[0_0_16px_rgba(246,213,122,0.55)]'
                                  : 'border-[#F6D57A]/60 shadow-[0_0_14px_rgba(246,213,122,0.22)]')
                            : isMyRequestedSeat
                            ? 'border-amber-400 bg-amber-950/50 text-[#FCE39A] shadow-[0_0_18px_rgba(251,191,36,0.42)]'
                            : 'border-[#F6D57A]/40 bg-[#081538]/85 text-[#FCE39A]/85 group-hover:border-[#FCE39A] group-hover:shadow-[0_0_14px_rgba(246,213,122,0.3)]'
                        }`}
                        style={occupied && seat.avatarColor ? { backgroundColor: seat.avatarColor } : undefined}
                      >
                        {seat.isLocked ? (
                          <Lock className="h-5 w-5" />
                        ) : occupied ? (
                          seat.photoURL ? (
                            <img
                              src={seat.photoURL}
                              alt={seat.userName || 'Member'}
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <span className="font-display text-sm font-bold text-[#0D0A04]">
                              {getInitials(seat.userName || 'M')}
                            </span>
                          )
                        ) : (
                          <Mic className="h-5 w-5 opacity-90" />
                        )}
                      </div>
                    )}

                    {isSeatOwner && !seatHasRoleFrame && (
                      <span
                        title="Room Owner"
                        className="absolute -top-1.5 -left-1 flex h-5 w-5 items-center justify-center rounded-full border border-[#070B18] bg-gradient-to-br from-[#FCE39A] to-[#D4AF37] text-[#0D0A04] shadow-md"
                      >
                        <Crown className="h-3 w-3" />
                      </span>
                    )}

                    {isHostUser && seatPendingCount > 0 && (
                      <span
                        title={`${seatPendingCount} speak request(s)`}
                        className="absolute -top-1.5 -right-1 z-30 flex h-5 min-w-5 items-center justify-center rounded-full border border-[#050B1E] bg-amber-400 px-1 font-mono text-[10px] font-black text-[#0D0A04] shadow-md"
                      >
                        {seatPendingCount}
                      </span>
                    )}

                    {/* Mic On/Off Status Button on Occupied or Empty Seat */}
                    <button
                      type="button"
                      onClick={(e) => handleSeatMicClick(e, seat)}
                      aria-label={
                        seat.isLocked
                          ? `Seat ${seatNo} locked`
                          : occupied
                          ? seat.isMuted
                            ? `Unmute seat ${seatNo}`
                            : `Mute seat ${seatNo}`
                          : isHostUser
                          ? `Sit on seat ${seatNo}`
                          : `Request to speak on seat ${seatNo}`
                      }
                      className={`absolute z-30 flex h-6 w-6 items-center justify-center rounded-full border-2 border-[#050B1E] shadow-md cursor-pointer transition-colors ${
                        seatHasRoleFrame ? 'bottom-0.5 right-0.5' : '-bottom-1 -right-1'
                      } ${
                        seat.isLocked
                          ? 'bg-amber-500 text-[#090806]'
                          : occupied
                          ? seat.isMuted
                            ? 'bg-rose-600 text-white'
                            : 'bg-emerald-500 text-white'
                          : isMyRequestedSeat
                          ? 'bg-amber-400 text-[#0D0A04]'
                          : 'bg-[#0F2357] text-[#FCE39A] hover:bg-[#FCE39A] hover:text-[#0D0A04]'
                      }`}
                    >
                      {seat.isLocked ? (
                        <Lock className="h-3 w-3" />
                      ) : seat.isMuted && occupied ? (
                        <MicOff className="h-3 w-3" />
                      ) : (
                        <Mic className="h-3 w-3" />
                      )}
                    </button>

                    {seat.userId && (() => {
                      const seatReaction = latestReactionByUser.get(seat.userId);
                      if (!seatReaction) return null;
                      return (
                        <div
                          key={seatReaction.id}
                          aria-hidden="true"
                          className="animate-seat-emoji-pop pointer-events-none absolute -top-5 left-1/2 z-30 flex items-center justify-center rounded-full bg-white/95 px-1.5 py-0.5 text-2xl shadow-[0_6px_18px_rgba(0,0,0,0.45)] ring-1 ring-black/10"
                        >
                          {seatReaction.emoji}
                        </div>
                      );
                    })()}
                  </div>

                  <span className="text-[10px] font-bold text-[#FAF5E8] drop-shadow truncate max-w-[76px] tabular-nums">
                    {seat.isLocked
                      ? `No.${seatNo} Locked`
                      : occupied
                      ? `No.${seatNo} ${seat.userName}`
                      : isMyRequestedSeat
                      ? `No.${seatNo} Pending`
                      : `No.${seatNo}`}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Pending Speak Requests Queue for Host / Room Admins (Approve or Reject) */}
          {isHostUser && speakRequests.length > 0 && (
            <div className="rounded-2xl border border-[#F6D57A]/55 bg-[#09173C]/92 backdrop-blur-md p-2.5 space-y-2 shadow-[0_8px_24px_rgba(0,0,0,0.45)]">
              <div className="flex items-center justify-between gap-2 px-1">
                <span className="text-[11px] font-bold text-[#FCE39A]">
                  Mic Speak Requests ({speakRequests.length})
                </span>
                <span className="text-[10px] text-sky-200/75">Approve or Reject</span>
              </div>
              <div className="space-y-1.5 max-h-32 overflow-y-auto">
                {speakRequests.map((req) => (
                  <div
                    key={req.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#050D24]/85 px-2.5 py-1.5"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <div
                        className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#F6D57A]/60 text-[10px] font-bold text-[#0D0A04]"
                        style={{ backgroundColor: req.avatarColor }}
                      >
                        {req.photoURL ? (
                          <img
                            src={req.photoURL}
                            alt={req.userName}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          getInitials(req.userName)
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#FAF5E8] truncate">{req.userName}</p>
                        <p className="font-mono text-[10px] text-sky-200/80 tabular-nums">
                          ID: {req.numericId} · Seat No.{req.seatIndex}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onRespondSpeakRequest(req.id, 'approve')}
                        className="inline-flex h-8 items-center gap-1 rounded-lg bg-emerald-500 px-2.5 text-[10px] font-bold text-white hover:bg-emerald-400 cursor-pointer"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => onRespondSpeakRequest(req.id, 'reject')}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-rose-400/50 bg-rose-950/70 px-2.5 text-[10px] font-bold text-rose-200 hover:bg-rose-900 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Guest's Active Pending Request Strip */}
          {!mySeat && myPendingRequest && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-400/55 bg-[#1B1406]/90 px-3 py-1.5 text-[11px]">
              <span className="font-semibold text-[#FCE39A] truncate">
                Speak request pending for Seat No.{myPendingRequest.seatIndex}
              </span>
              <button
                type="button"
                onClick={() => {
                  onCancelSpeakRequest();
                  triggerSpeakRequestNotice('Speak request cancelled.');
                }}
                className="shrink-0 rounded-lg border border-white/20 bg-white/10 px-2.5 py-1 text-[10px] font-bold text-white cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}

          {/* Seated Self Controls */}
          {mySeat && (
            <div className="flex flex-wrap items-center justify-center gap-2 pt-0.5">
              <button
                type="button"
                onClick={onToggleMute}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-[11px] font-bold backdrop-blur-md cursor-pointer ${
                  mySeat.isMuted
                    ? 'border-rose-400/50 bg-rose-950/70 text-rose-200'
                    : 'border-emerald-400/50 bg-emerald-950/70 text-emerald-200'
                }`}
              >
                {mySeat.isMuted ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                {mySeat.isMuted ? 'Unmute Mic' : 'Mute Mic'}
              </button>
              <button
                type="button"
                onClick={onLeaveSeat}
                className="rounded-xl border border-[#F6D57A]/40 bg-[#081538]/85 px-3.5 py-1.5 text-[11px] font-semibold text-sky-100 backdrop-blur-md cursor-pointer"
              >
                Leave Seat No.{mySeat.index}
              </button>
            </div>
          )}
        </section>

        {/* 5 & 6. GOLDEN WELCOME & ANNOUNCEMENT BOX + REAL-TIME LIVE CHAT FEED */}
        <section className="space-y-2 mt-auto">
          <div className="rounded-2xl border border-[#F6D57A]/55 bg-gradient-to-b from-[#0B193E]/88 to-[#060E26]/92 backdrop-blur-md px-3.5 py-2.5 space-y-1.5 shadow-[0_10px_28px_rgba(0,0,0,0.45),0_0_20px_rgba(246,213,122,0.1)]">
            <div className="flex items-start gap-2 text-[11px] leading-snug">
              <Sparkles className="h-3.5 w-3.5 text-[#FCE39A] shrink-0 mt-0.5" />
              <p className="text-[#FCE39A]">
                <span className="font-bold">Welcome:</span>{' '}
                <span className="text-[#FAF5E8]/95">{room.welcomeMessage}</span>
              </p>
            </div>
            <div className="flex items-start gap-2 text-[11px] leading-snug border-t border-[#F6D57A]/20 pt-1.5">
              <Megaphone className="h-3.5 w-3.5 text-sky-300 shrink-0 mt-0.5" />
              <p className="text-sky-200">
                <span className="font-bold">Announcement:</span>{' '}
                <span className="text-sky-50/90">{room.announcement}</span>
              </p>
            </div>
          </div>

          {/* Live Chat Feed (Join, Gift, Arrival & Chat Messages in Real Time) */}
          <div className="rounded-2xl border border-[#F6D57A]/30 bg-[#040B1F]/84 backdrop-blur-md px-3 py-2 space-y-1.5 shadow-[0_8px_22px_rgba(0,0,0,0.4)]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#FCE39A]/90">
                Live Room Chat
              </span>
              <button
                type="button"
                onClick={() => setActiveSheet('chat')}
                className="text-[10px] font-semibold text-sky-300 hover:text-[#FCE39A] cursor-pointer"
              >
                Write Message
              </button>
            </div>
            <div className="max-h-[96px] overflow-y-auto space-y-1 pr-0.5">
              {recentChatMessages.length === 0 ? (
                <p className="text-[11px] text-sky-200/65">
                  No messages yet. Say hello to start the party!
                </p>
              ) : (
                recentChatMessages.map((m) => (
                  <p
                    key={m.id}
                    onClick={() => setActiveSheet('chat')}
                    className={`text-[11px] leading-snug truncate cursor-pointer ${
                      m.kind === 'arrival'
                        ? 'rounded-lg bg-gradient-to-r from-[#2D1A4B]/80 via-[#3F240D]/75 to-transparent px-2 py-0.5 border border-[#F6D57A]/40'
                        : m.kind === 'gift'
                        ? 'rounded-lg bg-gradient-to-r from-[#2B1228]/70 to-transparent px-2 py-0.5 border border-pink-400/25'
                        : ''
                    }`}
                  >
                    {m.kind === 'arrival' && (
                      <span className="mr-1 font-bold text-[#FCE39A]">[Entry] </span>
                    )}
                    {m.kind === 'gift' && (
                      <span className="mr-1 font-bold text-pink-300">[Gift] </span>
                    )}
                    {m.kind === 'system' && (
                      <span className="mr-1 font-bold text-emerald-300">[Join] </span>
                    )}
                    <span className="font-bold text-[#F6D57A]">{m.userName}: </span>
                    <span
                      className={
                        m.kind === 'arrival'
                          ? 'text-[#FEF08A] font-semibold'
                          : m.kind === 'gift'
                          ? 'text-pink-200 font-semibold'
                          : m.kind === 'system'
                          ? 'text-sky-200/90'
                          : 'text-[#FAF5E8]/95'
                      }
                    >
                      {m.text}
                    </span>
                  </p>
                ))
              )}
            </div>
          </div>
        </section>
      </div>

      {/* 7. FIXED BOTTOM AUDIO TOOLBAR: Speaker, Mic On/Off, Chat, Emoji, Message, Gift */}
      <nav
        className="fixed bottom-0 inset-x-0 z-30 border-t border-[#F6D57A]/35 bg-[#040A1D]/95 backdrop-blur-xl px-2 pt-1.5 pb-[max(0.55rem,env(safe-area-inset-bottom))] shadow-[0_-10px_28px_rgba(0,0,0,0.6)]"
        aria-label="Audio room controls"
      >
        <div className="mx-auto max-w-lg grid grid-cols-6 gap-1">
          <button
            type="button"
            onClick={handleToggleSpeaker}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl py-1 cursor-pointer transition-colors ${
              speakerOn ? 'text-sky-200 hover:bg-white/10' : 'text-rose-300 bg-rose-500/15'
            }`}
          >
            {speakerOn ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
            <span className="text-[10px] font-semibold whitespace-nowrap">Speaker</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (speakerOn) unlockAudio();
              if (mySeat) {
                onToggleMute();
                return;
              }
              if (isHostUser) {
                const openSeat =
                  guestSeats.find((s) => !s.userId && !s.isLocked) ??
                  guestSeats.find((s) => !s.userId);
                if (openSeat) onTakeSeat(openSeat.index);
                return;
              }
              if (myPendingRequest) {
                onCancelSpeakRequest();
                triggerSpeakRequestNotice('Speak request cancelled.');
                return;
              }
              const openSeat = guestSeats.find((s) => !s.userId && !s.isLocked);
              if (openSeat) {
                onRequestSpeak(openSeat.index);
                triggerSpeakRequestNotice(`Speak request sent for Seat No.${openSeat.index}.`);
              } else {
                triggerSpeakRequestNotice('All unlocked seats are currently occupied.');
              }
            }}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl py-1 cursor-pointer transition-colors ${
              mySeat && !mySeat.isMuted
                ? 'text-emerald-300 bg-emerald-500/15'
                : myPendingRequest
                ? 'text-amber-300 bg-amber-500/15'
                : 'text-rose-300 hover:bg-white/10'
            }`}
          >
            {mySeat && !mySeat.isMuted ? (
              <Mic className="h-5 w-5" />
            ) : myPendingRequest ? (
              <Mic className="h-5 w-5" />
            ) : (
              <MicOff className="h-5 w-5" />
            )}
            <span className="text-[10px] font-semibold whitespace-nowrap">
              {mySeat && !mySeat.isMuted
                ? 'Mic On'
                : mySeat
                ? 'Mic Off'
                : myPendingRequest
                ? 'Pending'
                : isHostUser
                ? 'Take Mic'
                : 'Request'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSheet(activeSheet === 'chat' ? null : 'chat')}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl py-1 cursor-pointer transition-colors ${
              activeSheet === 'chat' ? 'bg-white/15 text-[#FCE39A]' : 'text-[#FAF5E8] hover:bg-white/10'
            }`}
          >
            <MessageCircle className="h-5 w-5" />
            <span className="text-[10px] font-semibold whitespace-nowrap">Chat</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSheet(activeSheet === 'emoji' ? null : 'emoji')}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl py-1 cursor-pointer transition-colors ${
              activeSheet === 'emoji' ? 'bg-white/15 text-[#FCE39A]' : 'text-[#FAF5E8] hover:bg-white/10'
            }`}
          >
            <Smile className="h-5 w-5 text-amber-300" />
            <span className="text-[10px] font-semibold whitespace-nowrap">Emoji</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSheet(activeSheet === 'message' ? null : 'message')}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl py-1 cursor-pointer transition-colors ${
              activeSheet === 'message' ? 'bg-white/15 text-[#FCE39A]' : 'text-[#FAF5E8] hover:bg-white/10'
            }`}
          >
            <MessageSquare className="h-5 w-5 text-sky-300" />
            <span className="text-[10px] font-semibold whitespace-nowrap">Message</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setGiftTab('send');
              setActiveSheet(activeSheet === 'gift' ? null : 'gift');
            }}
            className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl py-1 gold-btn cursor-pointer"
          >
            <Gift className="h-5 w-5" />
            <span className="text-[10px] font-bold whitespace-nowrap">Gift</span>
          </button>
        </div>
      </nav>

      {/* --- BOTTOM SHEETS & MODALS --- */}

      {/* WHITE BOTTOM SHEET — LIVE EMOJI REACTION PANEL (4-column grid) */}
      {activeSheet === 'emoji' && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-[2px]"
          onClick={() => {
            setEmojiNotice(null);
            setActiveSheet(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Live Emoji Reaction Panel"
            className="w-full max-w-md overflow-hidden rounded-t-[26px] bg-white text-[#111827] shadow-[0_-12px_40px_rgba(0,0,0,0.5)] pb-[env(safe-area-inset-bottom)]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drag handle & Header */}
            <div className="px-5 pt-2.5 pb-3 border-b border-[#F3F4F6]">
              <div className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-[#D1D5DB]" />
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="text-[15px] font-bold text-[#111827]">Live Emoji Reactions</h3>
                  <p className="text-[11px] text-[#6B7280] truncate">
                    {emojiNotice || 'Tap any reaction to float it live in the room'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEmojiNotice(null);
                    setActiveSheet(null);
                  }}
                  aria-label="Close emoji panel"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F3F4F6] text-[#4B5563] hover:bg-[#E5E7EB] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* 4-Column Large Emoji Grid (16 reactions) */}
            <div className="grid grid-cols-4 gap-2 px-4 py-3.5 max-h-[50dvh] overflow-y-auto">
              {EMOJI_REACTIONS.map((item) => {
                const isPopped = lastTappedEmoji === item.emoji;
                return (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => handleTapEmoji(item.emoji)}
                    className={`flex flex-col items-center justify-center gap-1 rounded-2xl py-2.5 px-1 transition-all cursor-pointer select-none ${
                      isPopped
                        ? 'bg-[#FEF3C7] scale-95 ring-2 ring-[#F59E0B]/60'
                        : 'bg-[#F9FAFB] hover:bg-[#F3F4F6] active:scale-95'
                    } ${emojiCooldown && !isPopped ? 'opacity-80' : ''}`}
                    aria-label={`Send ${item.label} reaction`}
                  >
                    <span className="text-4xl leading-none drop-shadow-xs">{item.emoji}</span>
                    <span className="text-[11px] font-semibold text-[#374151] leading-tight truncate max-w-full">
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Soft divider gap + Cancel button */}
            <div className="h-2 bg-[#F3F4F6]" />
            <button
              type="button"
              onClick={() => {
                setEmojiNotice(null);
                setActiveSheet(null);
              }}
              className="flex w-full items-center justify-center py-4 text-[15px] font-semibold text-[#6B7280] active:bg-[#F3F4F6] hover:bg-[#F9FAFB] transition-colors cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* CHAT SHEET */}
      {activeSheet === 'chat' && (
        <div className="fixed inset-0 z-40 flex flex-col justify-end bg-black/55 backdrop-blur-xs">
          <div className="mx-auto w-full max-w-lg rounded-t-3xl border-t border-[#F6D57A]/40 bg-[#071126]/95 p-4 flex flex-col max-h-[72dvh] gap-3">
            <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
              <span className="font-display text-base font-bold gold-text">Live Room Chat</span>
              <button type="button" onClick={() => setActiveSheet(null)} className="text-sky-200 cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {room.messages
                .filter(
                  (m) =>
                    (!m.userId || (!m.userId.startsWith('guest-') && !m.userId.startsWith('test-'))) &&
                    !/^Guest\s+\d+$/i.test(m.userName || '')
                )
                .map((m) => (
                <div
                  key={m.id}
                  className={`rounded-xl px-3 py-2 text-xs border ${
                    m.kind === 'arrival'
                      ? 'bg-gradient-to-r from-purple-950/85 via-amber-950/60 to-purple-950/40 border-[#F6D57A]/55 shadow-[0_0_16px_rgba(246,213,122,0.18)]'
                      : 'bg-white/5 border-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {m.kind === 'arrival' && (
                        <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-gradient-to-r from-[#F6D57A] to-amber-400 px-1.5 py-0.5 text-[9px] font-black uppercase text-[#0D0A04]">
                          <Car className="h-2.5 w-2.5" />
                          Car Entry
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          if (m.userId) {
                            const seatForSender = room.seats.find((s) => s.userId === m.userId) ?? null;
                            openUserProfile({
                              userId: m.userId,
                              userName: m.userName,
                              avatarColor: m.avatarColor,
                              photoURL: m.photoURL || seatForSender?.photoURL,
                              seat: seatForSender,
                            });
                          }
                        }}
                        className="font-bold text-[#F6D57A] hover:underline cursor-pointer truncate"
                      >
                        {m.userName}
                      </button>
                      {m.entryTagId && (
                        <RoyalEntryTagBadge tagId={m.entryTagId} size="xs" />
                      )}
                    </div>
                    <span className="font-mono text-[9px] text-sky-200/60 shrink-0">
                      {formatRelativeTime(m.timestamp)}
                    </span>
                  </div>
                  <p
                    className={`mt-0.5 leading-snug ${
                      m.kind === 'arrival' ? 'text-[#FEF08A] font-medium' : 'text-[#FAF5E8]/95'
                    }`}
                  >
                    {m.text}
                  </p>
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>
            <form onSubmit={handleSubmitChat} className="flex items-center gap-2 pt-1">
              <input
                ref={chatInputRef}
                type="text"
                maxLength={220}
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Type a message..."
                className="flex-1 rounded-xl border border-sky-400/35 bg-[#040B1A] px-3 py-2.5 text-sm text-[#FAF5E8] focus:border-[#F6D57A] focus:outline-none"
              />
              <button type="submit" className="gold-btn rounded-xl px-4 py-2.5 text-xs font-bold cursor-pointer">
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MESSAGE / ONLINE GUESTS SHEET */}
      {activeSheet === 'message' && (
        <div className="fixed inset-0 z-40 flex flex-col justify-end bg-black/55 backdrop-blur-xs">
          <div className="mx-auto w-full max-w-lg rounded-t-3xl border-t border-sky-400/45 bg-[#071126]/95 p-4 max-h-[70dvh] flex flex-col gap-3">
            <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
              <span className="font-display text-base font-bold text-sky-200">
                Room Messages &amp; People ({room.listenerCount})
              </span>
              <button type="button" onClick={() => setActiveSheet(null)} className="text-sky-200 cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  onSendChat(`👋 Hello everyone in ${room.title}!`);
                  setActiveSheet('chat');
                }}
                className="rounded-xl border border-sky-400/35 bg-sky-500/15 py-2 text-xs font-semibold text-sky-100 cursor-pointer"
              >
                Say Hello in Room
              </button>
              <button
                type="button"
                onClick={() => {
                  onSendChat(`👏 Amazing singing by ${room.hostName}!`);
                  setActiveSheet('chat');
                }}
                className="rounded-xl border border-[#F6D57A]/40 bg-[#D4AF37]/15 py-2 text-xs font-semibold text-[#FCE39A] cursor-pointer"
              >
                Cheer Host
              </button>
            </div>
            <div className="flex-1 overflow-y-auto space-y-2">
              {realListeners.map((member) => {
                const seatForMember = room.seats.find((s) => s.userId === member.id) ?? null;
                const memberFrameId =
                  member.frameId ||
                  seatForMember?.frameId ||
                  (member.id === user.id ? user.equippedByCategory?.Frame : undefined);
                const memberHasRoleFrame = isRoyalRoleFrame(memberFrameId);
                return (
                <div
                  key={member.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/5 p-2.5"
                >
                  <button
                    type="button"
                    onClick={() => {
                      openUserProfile({
                        userId: member.id,
                        numericId: member.numericId,
                        userName: member.name,
                        avatarColor: member.avatarColor,
                        photoURL: member.photoURL || seatForMember?.photoURL,
                        frameId: memberFrameId,
                        seat: seatForMember,
                      });
                    }}
                    className="flex items-center gap-3 min-w-0 text-left cursor-pointer group"
                  >
                    {memberHasRoleFrame ? (
                      <RoyalFramedAvatar
                        frameId={memberFrameId}
                        photoURL={member.photoURL || seatForMember?.photoURL}
                        name={member.name}
                        avatarColor={member.avatarColor}
                        className="h-14 w-14 shrink-0"
                        initialsClassName="text-[10px]"
                        showSparkles={false}
                      />
                    ) : (
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full font-display text-xs font-bold text-[#0D0A04] border border-[#F6D57A]/60 ${
                          STORE_ITEMS.find((i) => i.id === memberFrameId)?.ringClass || ''
                        }`}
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
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#FAF5E8] group-hover:text-[#FCE39A] truncate">
                        {member.name}
                      </p>
                      <p className="font-mono text-[10px] text-sky-200/75">ID: {member.numericId}</p>
                    </div>
                  </button>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setChatInput(`@${member.name} `);
                        setActiveSheet('chat');
                      }}
                      className="rounded-lg border border-sky-400/40 px-2.5 py-1 text-[10px] font-bold text-sky-200 cursor-pointer"
                    >
                      Mention
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setGiftTargetId(member.id);
                        setSendToAll(false);
                        setGiftTab('send');
                        setActiveSheet('gift');
                      }}
                      className="gold-btn rounded-lg px-2.5 py-1 text-[10px] font-bold cursor-pointer"
                    >
                      Gift
                    </button>
                  </div>
                </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* LUXURY DARK BLACK & NAVY BLUE GIFT PANEL (6 Tabs + 3D Golden Gifts + Wallet Bar) */}
      {activeSheet === 'gift' && (
        <div
          className="fixed inset-0 z-40 flex flex-col justify-end bg-black/55 backdrop-blur-[2px]"
          onClick={() => setActiveSheet(null)}
        >
          <div
            className="mx-auto w-full max-w-lg rounded-t-3xl border-t border-[#F6D57A]/55 bg-gradient-to-b from-[#0B1734] via-[#060C1D] to-[#03050B] shadow-[0_-16px_48px_rgba(0,0,0,0.85)] max-h-[82dvh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drag handle */}
            <div className="pt-2 pb-1 flex justify-center">
              <div className="h-1 w-10 rounded-full bg-[#F6D57A]/35" />
            </div>

            {/* Header: Recipient selector (with ID) + History switch + Close */}
            <div className="flex items-center justify-between gap-2 px-3.5 pb-2 border-b border-white/10">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <select
                  disabled={sendToAll}
                  value={giftTargetId}
                  onChange={(e) => setGiftTargetId(e.target.value)}
                  aria-label="Gift Recipient"
                  className="min-w-0 flex-1 max-w-[205px] rounded-xl border border-[#F6D57A]/35 bg-[#040814] px-2.5 py-1.5 text-xs font-semibold text-[#FAF5E8] disabled:opacity-50 focus:border-[#FCE39A] focus:outline-none"
                >
                  {giftRecipients.map((r) => (
                    <option key={r.id} value={r.id}>
                      To: {r.name} {r.numericId ? `(ID: ${r.numericId})` : ''}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setSendToAll((prev) => !prev)}
                  className={`rounded-xl px-2.5 py-1.5 text-[11px] font-bold border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    sendToAll
                      ? 'border-[#FCE39A] bg-[#D4AF37]/25 text-[#FCE39A]'
                      : 'border-white/15 bg-white/5 text-sky-200/85 hover:border-[#F6D57A]/40'
                  }`}
                >
                  All Mic
                </button>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setGiftTab(giftTab === 'send' ? 'sent' : 'send')}
                  title="Gift Wallet History"
                  aria-label="Gift Wallet History"
                  className={`flex h-8 w-8 items-center justify-center rounded-xl border cursor-pointer transition-colors ${
                    giftTab !== 'send'
                      ? 'border-[#FCE39A] bg-[#D4AF37]/25 text-[#FCE39A]'
                      : 'border-white/15 bg-white/5 text-sky-200 hover:border-[#F6D57A]/45'
                  }`}
                >
                  <History className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSheet(null)}
                  aria-label="Close Gift Panel"
                  className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-sky-200 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {giftTab === 'send' ? (
              <>
                {/* 6 Separate Gift Tabs: Gifts | Customized | Lucky | Friend | CP | SVIP */}
                <div className="flex items-center justify-between gap-1 px-2.5 pt-2 pb-1.5 overflow-x-auto border-b border-white/8">
                  {ROOM_GIFT_TABS.map((tab) => {
                    const isActive = giftCategory === tab;
                    const isLucky = tab === 'Lucky';
                    return (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => {
                          setGiftCategory(tab);
                          setGiftFeedback(null);
                          if (isLucky) {
                            if (luckyGifts[0]) setSelectedGiftId(luckyGifts[0].id);
                          } else {
                            const firstInTab = GIFT_CATALOG.find((g) =>
                              g.tabs ? g.tabs.includes(tab) : g.category === tab
                            );
                            if (firstInTab) setSelectedGiftId(firstInTab.id);
                          }
                        }}
                        className={`relative px-2.5 py-1.5 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                          isActive
                            ? isLucky
                              ? 'text-[#FACC15]'
                              : 'text-[#FCE39A]'
                            : 'text-sky-200/70 hover:text-white'
                        }`}
                      >
                        {tab}
                        {isActive && (
                          <span
                            className={`absolute left-2 right-2 bottom-0 h-0.5 rounded-full ${
                              isLucky
                                ? 'bg-[#FACC15] shadow-[0_0_8px_rgba(250,204,21,0.8)]'
                                : 'bg-gradient-to-r from-[#D4AF37] via-[#FCE39A] to-[#D4AF37]'
                            }`}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Lucky Tab Header + Rules/Odds Toggle + Admin Manage Shortcut */}
                {isLuckyTab && (
                  <div className="px-3 pt-2 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <Sparkles className="h-3.5 w-3.5 text-[#FACC15] shrink-0" />
                        <span className="text-[11px] font-bold text-[#FACC15] truncate">
                          Lucky Backup System ({luckyGifts.length})
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setShowLuckyRules((prev) => !prev)}
                          className="inline-flex items-center gap-1 rounded-lg border border-sky-400/50 bg-sky-500/15 px-2 py-1 text-[10px] font-bold text-sky-200 hover:bg-sky-500/25 cursor-pointer"
                        >
                          <Info className="h-3 w-3" />
                          {showLuckyRules ? 'Hide Rules' : 'Rules & Odds'}
                        </button>
                        {isHostUser && (
                          <button
                            type="button"
                            onClick={() => {
                              setAdminTab('lucky');
                              setActiveSheet('settings');
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#FACC15]/55 bg-[#FACC15]/15 px-2 py-1 text-[10px] font-bold text-[#FACC15] hover:bg-[#FACC15]/25 cursor-pointer"
                          >
                            <Settings className="h-3 w-3" />
                            Manage
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Mandatory Transparent Risk & No-Guarantee Disclosure Banner */}
                    <div className="rounded-xl border border-amber-400/40 bg-[#1B1304]/90 px-2.5 py-2 text-[10px] leading-snug text-amber-100/95">
                      <p className="font-bold text-[#FACC15] flex items-center gap-1">
                        <AlertTriangle className="h-3 w-3 shrink-0" />
                        No Fixed 70% Return · Loss Risk Warning
                      </p>
                      <p className="text-amber-100/85 mt-0.5">
                        Every round rolls randomly (0% to 250%). No return is guaranteed — up to 100% of spent coins can be lost (35% chance of 0% backup). Only actual won rewards are credited to your wallet.
                      </p>
                    </div>

                    {/* Expandable Transparent Odds Table + Fair Round Audit Ledger */}
                    {showLuckyRules && (
                      <div className="rounded-xl border border-sky-400/35 bg-[#071024] p-2.5 space-y-2.5 max-h-48 overflow-y-auto">
                        <div className="space-y-1">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-sky-300">
                            Fair Outcome Table (Server CSPRNG Roll 0000–9999)
                          </p>
                          <div className="grid grid-cols-3 gap-1.5">
                            {LUCKY_BACKUP_TIERS.map((tier) => (
                              <div
                                key={tier.id}
                                className={`rounded-lg border px-2 py-1 text-[9px] leading-tight ${
                                  tier.tone === 'loss'
                                    ? 'border-rose-500/40 bg-rose-950/40 text-rose-200'
                                    : tier.tone === 'profit'
                                    ? 'border-emerald-400/45 bg-emerald-950/40 text-emerald-200'
                                    : 'border-amber-400/35 bg-amber-950/30 text-amber-100'
                                }`}
                              >
                                <p className="font-bold">{tier.backupPercent}% Backup</p>
                                <p className="opacity-85">{tier.chancePercent}% chance</p>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="space-y-1 border-t border-white/10 pt-2">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-[#FACC15]">
                            Your Recent Fair Round Results ({luckyRoundsHistory.length})
                          </p>
                          {luckyRoundsHistory.length === 0 ? (
                            <p className="text-[10px] text-sky-200/70">
                              No Lucky rounds played yet.
                            </p>
                          ) : (
                            <div className="space-y-1">
                              {luckyRoundsHistory.slice(0, 8).map((r) => (
                                <div
                                  key={r.roundId}
                                  className="flex items-center justify-between gap-2 rounded-lg bg-black/40 px-2 py-1 text-[9px] tabular-nums"
                                >
                                  <div className="min-w-0">
                                    <p className="font-semibold text-white truncate">
                                      {r.giftName} · Roll #{String(r.rollNumber).padStart(4, '0')}/9999
                                    </p>
                                    <p className="text-sky-200/70">
                                      {r.backupPercent}% ({r.tierLabel}) · Spent {r.spentCoins}c
                                    </p>
                                  </div>
                                  <span
                                    className={`font-mono font-bold shrink-0 ${
                                      r.netCoins >= 0
                                        ? 'text-emerald-300'
                                        : r.rewardCoins > 0
                                        ? 'text-amber-300'
                                        : 'text-rose-300'
                                    }`}
                                  >
                                    +{r.rewardCoins}c ({r.netCoins >= 0 ? `+${r.netCoins}` : r.netCoins})
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Transparent Live Lucky Round Result Banner */}
                {isLuckyTab && lastLuckyRound && (
                  <div
                    className={`mx-3 mt-2 rounded-xl border px-3 py-2 text-[11px] space-y-1 ${
                      lastLuckyRound.netCoins >= 0
                        ? 'border-emerald-400/60 bg-emerald-950/60 text-emerald-100'
                        : lastLuckyRound.rewardCoins > 0
                        ? 'border-amber-400/60 bg-amber-950/60 text-amber-100'
                        : 'border-rose-400/60 bg-rose-950/60 text-rose-100'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold">
                        Round Result: {lastLuckyRound.backupPercent}% ({lastLuckyRound.tierLabel})
                      </span>
                      <button
                        type="button"
                        onClick={onDismissLuckyRound}
                        aria-label="Close round result"
                        className="opacity-75 hover:opacity-100 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] tabular-nums">
                      <span>Roll: #{String(lastLuckyRound.rollNumber).padStart(4, '0')} / 9999</span>
                      <span>
                        Spent -{lastLuckyRound.spentCoins}c · Added +{lastLuckyRound.rewardCoins}c (Net{' '}
                        {lastLuckyRound.netCoins >= 0 ? `+${lastLuckyRound.netCoins}` : lastLuckyRound.netCoins}c)
                      </span>
                    </div>
                  </div>
                )}

                {/* Live feedback notice */}
                {giftFeedback && (
                  <div className="mx-3 mt-2 rounded-xl border border-[#F6D57A]/40 bg-[#1B1406]/90 px-3 py-1.5 text-[11px] font-semibold text-[#FCE39A] text-center">
                    {giftFeedback}
                  </div>
                )}

                {/* 4-Column Mobile Gift Grid — Strictly Separated Lucky vs Normal Gifts */}
                <div className="flex-1 overflow-y-auto px-3 py-2.5">
                  {isLuckyTab ? (
                    luckyGifts.length === 0 ? (
                      <div className="py-10 text-center space-y-2">
                        <p className="text-xs text-sky-200/75">
                          No Lucky Gifts available yet.
                        </p>
                        {isHostUser && (
                          <button
                            type="button"
                            onClick={() => {
                              setAdminTab('lucky');
                              setActiveSheet('settings');
                            }}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#FACC15] px-3.5 py-2 text-xs font-bold text-[#0D0A04] cursor-pointer"
                          >
                            <Plus className="h-3.5 w-3.5" /> Add Lucky Gift
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="grid grid-cols-4 gap-2">
                        {luckyGifts.map((gift) => {
                          const isSelected = activeGift?.id === gift.id;
                          return (
                            <button
                              key={gift.id}
                              type="button"
                              onClick={() => {
                                setSelectedGiftId(gift.id);
                                setGiftFeedback(null);
                              }}
                              className={`group flex flex-col items-center gap-1 rounded-2xl p-1.5 transition-all cursor-pointer ${
                                isSelected
                                  ? 'border-2 border-[#FACC15] bg-gradient-to-b from-[#2E2405]/95 to-[#0C1734]/95 shadow-[0_0_20px_rgba(250,204,21,0.52)] scale-[1.02]'
                                  : 'border border-white/10 bg-[#071026]/80 hover:border-[#FACC15]/50'
                              }`}
                            >
                              <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-[#03050B] flex items-center justify-center">
                                <img
                                  src={gift.image}
                                  alt={gift.name}
                                  referrerPolicy="no-referrer"
                                  className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                                />
                              </div>
                              <span className="text-[10px] font-semibold text-[#FAF5E8] text-center leading-tight line-clamp-1 w-full">
                                {gift.name}
                              </span>
                              <span className="inline-flex items-center gap-0.5 font-mono text-[10px] font-bold text-[#FACC15] tabular-nums">
                                <Coins className="h-2.5 w-2.5" />
                                {gift.coinPrice}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )
                  ) : (
                    <div className="grid grid-cols-4 gap-2">
                      {filteredNormalGifts.map((gift) => {
                        const isSelected = activeGift?.id === gift.id;
                        return (
                          <button
                            key={gift.id}
                            type="button"
                            onClick={() => {
                              setSelectedGiftId(gift.id);
                              setGiftFeedback(null);
                            }}
                            className={`group flex flex-col items-center gap-1 rounded-2xl p-1.5 transition-all cursor-pointer ${
                              isSelected
                                ? 'border-2 border-[#FCE39A] bg-gradient-to-b from-[#2A1F0A]/90 to-[#0C1734]/95 shadow-[0_0_20px_rgba(246,213,122,0.48)] scale-[1.02]'
                                : 'border border-white/10 bg-[#071026]/80 hover:border-[#F6D57A]/45'
                            }`}
                          >
                            <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-[#03050B] flex items-center justify-center">
                              {gift.image ? (
                                <img
                                  src={gift.image}
                                  alt={gift.name}
                                  referrerPolicy="no-referrer"
                                  className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                                />
                              ) : (
                                <GiftCatalogIcon
                                  icon={gift.icon}
                                  color={gift.accent}
                                  animation={gift.animation}
                                />
                              )}
                            </div>
                            <span className="text-[10px] font-semibold text-[#FAF5E8] text-center leading-tight line-clamp-1 w-full">
                              {gift.name}
                            </span>
                            <span className="inline-flex items-center gap-0.5 font-mono text-[10px] font-bold text-[#F6D57A] tabular-nums">
                              <Coins className="h-2.5 w-2.5" />
                              {gift.cost === 0 ? 'Free' : gift.cost}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Bottom Wallet Bar: Coin Balance | Recharge | Quantity | Send Button */}
                <div className="flex items-center justify-between gap-2 px-3 pt-2.5 pb-[max(0.85rem,env(safe-area-inset-bottom))] border-t border-[#F6D57A]/25 bg-[#040712]">
                  {/* Coin Balance + Recharge */}
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="leading-tight min-w-0">
                      <p className="inline-flex items-center gap-1 font-display text-sm font-bold text-[#FCE39A] tabular-nums">
                        <Coins className="h-3.5 w-3.5 text-[#F6D57A] shrink-0" />
                        {user.coins.toLocaleString()}
                      </p>
                      <button
                        type="button"
                        onClick={() => onOpenRechargeStore('store')}
                        className="block text-[10px] font-bold text-sky-300 hover:text-sky-200 underline underline-offset-2 cursor-pointer whitespace-nowrap"
                      >
                        Recharge +
                      </button>
                    </div>
                  </div>

                  {/* Quantity + Send */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    <select
                      value={giftQuantity}
                      onChange={(e) => setGiftQuantity(Number(e.target.value))}
                      aria-label="Gift Quantity"
                      className="h-10 rounded-xl border border-[#F6D57A]/45 bg-[#091532] px-2 font-mono text-xs font-bold text-[#FCE39A] tabular-nums cursor-pointer focus:outline-none focus:border-[#FCE39A]"
                    >
                      {GIFT_QUANTITIES.map((q) => (
                        <option key={q} value={q}>
                          ×{q}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={handleConfirmSendGift}
                      className="gold-btn h-10 rounded-xl px-4 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <span>Send</span>
                      <span className="font-mono text-[10px] opacity-85 tabular-nums">
                        {totalGiftCost === 0 ? 'Free' : `${totalGiftCost}`}
                      </span>
                    </button>
                  </div>
                </div>
              </>
            ) : (
              /* REAL WALLET GIFT HISTORY (SENT / RECEIVED) */
              <div className="flex-1 flex flex-col overflow-hidden p-3 gap-2.5">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setGiftTab('sent')}
                    className={`rounded-xl py-2 text-xs font-bold cursor-pointer ${
                      giftTab === 'sent'
                        ? 'gold-btn'
                        : 'border border-white/15 bg-white/5 text-sky-200'
                    }`}
                  >
                    Sent ({sentGiftHistory.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setGiftTab('received')}
                    className={`rounded-xl py-2 text-xs font-bold cursor-pointer ${
                      giftTab === 'received'
                        ? 'gold-btn'
                        : 'border border-white/15 bg-white/5 text-sky-200'
                    }`}
                  >
                    Received ({receivedGiftHistory.length})
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto space-y-2 pb-2">
                  {giftTab === 'sent' ? (
                    sentGiftHistory.length === 0 ? (
                      <p className="py-10 text-center text-xs text-sky-200/70">
                        No gifts sent yet.
                      </p>
                    ) : (
                      sentGiftHistory.map((tx) => (
                        <div
                          key={tx.id}
                          className="rounded-xl bg-[#071026] border border-white/10 px-3 py-2.5 text-xs flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <p className="font-bold text-[#FAF5E8] truncate">
                                {tx.quantity && tx.quantity > 1 ? `${tx.quantity}× ` : ''}
                                {tx.giftName}
                              </p>
                              {tx.isLucky && (
                                <span className="shrink-0 rounded bg-[#FACC15] px-1 py-0.5 text-[8px] font-extrabold uppercase text-[#0D0A04]">
                                  Lucky
                                </span>
                              )}
                            </div>
                            <p className="text-[10px] text-sky-200/75 truncate tabular-nums">
                              To {tx.receiverName}
                              {tx.receiverNumericId ? ` (ID: ${tx.receiverNumericId})` : ''} ·{' '}
                              {formatRelativeTime(tx.timestamp)}
                            </p>
                            {tx.luckyRound && (
                              <p className="font-mono text-[9px] text-[#FACC15] tabular-nums">
                                Roll #{String(tx.luckyRound.rollNumber).padStart(4, '0')} · {tx.luckyRound.backupPercent}% Backup (+{tx.luckyRound.rewardCoins}c)
                              </p>
                            )}
                          </div>
                          <div className="text-right shrink-0">
                            <span className="block font-mono text-[#FCE39A] text-[11px] font-bold tabular-nums">
                              -{tx.cost}c
                            </span>
                            {tx.luckyRound && (
                              <span
                                className={`block font-mono text-[9px] font-bold tabular-nums ${
                                  tx.luckyRound.rewardCoins > 0 ? 'text-emerald-300' : 'text-rose-300'
                                }`}
                              >
                                +{tx.luckyRound.rewardCoins}c
                              </span>
                            )}
                          </div>
                        </div>
                      ))
                    )
                  ) : receivedGiftHistory.length === 0 ? (
                    <p className="py-10 text-center text-xs text-sky-200/70">
                      No gifts received yet.
                    </p>
                  ) : (
                    receivedGiftHistory.map((tx) => (
                      <div
                        key={tx.id}
                        className="rounded-xl bg-[#071026] border border-white/10 px-3 py-2.5 text-xs flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-[#FAF5E8] truncate">
                            {tx.quantity && tx.quantity > 1 ? `${tx.quantity}× ` : ''}
                            {tx.giftName}
                          </p>
                          <p className="text-[10px] text-sky-200/75 truncate">
                            From {tx.senderName} · {formatRelativeTime(tx.timestamp)}
                          </p>
                        </div>
                        <span className="font-mono text-emerald-300 text-[11px] font-bold tabular-nums shrink-0">
                          +{tx.beansCredited} Beans
                        </span>
                      </div>
                    ))
                  )}
                </div>

                <div className="flex items-center justify-between border-t border-white/10 pt-2 text-[11px] text-sky-100/90 tabular-nums">
                  <span>Coins: {user.coins.toLocaleString()}</span>
                  <span>Beans: {user.beans.toLocaleString()}</span>
                </div>
              </div>
            )}

            {/* Pre-Send Lucky Backup Rules & Loss Confirmation Overlay */}
            {luckyConfirmOpen && activeGift?.isLucky && (
              <div
                className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
                onClick={() => setLuckyConfirmOpen(false)}
              >
                <div
                  role="dialog"
                  aria-modal="true"
                  aria-label="Lucky Gift Rules and Risk Confirmation"
                  className="w-full max-w-sm rounded-3xl border border-[#FACC15]/60 bg-[#070E22] p-5 text-[#FAF5E8] shadow-[0_20px_60px_rgba(0,0,0,0.85)] space-y-3.5"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="h-5 w-5 text-[#FACC15] shrink-0" />
                      <h3 className="font-display text-base font-bold text-[#FACC15]">
                        Confirm Lucky Gift
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setLuckyConfirmOpen(false)}
                      className="text-sky-200/75 hover:text-white cursor-pointer"
                    >
                      <X className="h-4.5 w-4.5" />
                    </button>
                  </div>

                  <div className="rounded-2xl border border-white/10 bg-black/40 p-3 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sky-200/80">Lucky Gift</span>
                      <span className="font-bold text-white">
                        {giftQuantity}× {activeGift.name}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sky-200/80">Recipient</span>
                      <span className="font-semibold text-[#FCE39A] truncate max-w-[180px]">
                        {sendToAll
                          ? 'All Seated Users'
                          : `${selectedRecipient?.name || room.hostName}${
                              selectedRecipient?.numericId ? ` (ID:${selectedRecipient.numericId})` : ''
                            }`}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-1.5">
                      <span className="text-sky-200/80">Coins Deducted Now</span>
                      <span className="font-mono font-bold text-[#FACC15] tabular-nums">
                        {totalGiftCost} Coins
                      </span>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-rose-400/45 bg-rose-950/45 p-3 space-y-1.5 text-[11px] leading-snug text-rose-100">
                    <p className="font-bold text-rose-200">
                      Important Rules &amp; Potential Loss:
                    </p>
                    <ul className="list-disc pl-4 space-y-1 text-rose-100/90">
                      <li>
                        <strong>No 70% Fixed Return &amp; No Guarantee:</strong> Outcomes range randomly from 0% to 250%.
                      </li>
                      <li>
                        <strong>Possible Coin Loss:</strong> You can lose up to <strong>{totalGiftCost} Coins (100%)</strong> in this round (35% chance of 0% return).
                      </li>
                      <li>
                        <strong>Fair Server Draw &amp; Real Wallet:</strong> Result uses server RNG (0000–9999); only the actual won reward is added to your wallet.
                      </li>
                    </ul>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 text-center text-[9px]">
                    {LUCKY_BACKUP_TIERS.map((t) => (
                      <div
                        key={t.id}
                        className="rounded-lg border border-white/10 bg-white/5 px-1.5 py-1"
                      >
                        <p className="font-bold text-[#FACC15]">{t.backupPercent}%</p>
                        <p className="text-sky-200/75">{t.chancePercent}% odds</p>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => setLuckyConfirmOpen(false)}
                      className="rounded-xl border border-white/20 bg-white/5 py-2.5 text-xs font-bold text-sky-100 hover:bg-white/10 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setLuckyConfirmOpen(false);
                        executeGiftSend();
                      }}
                      className="gold-btn rounded-xl py-2.5 text-xs font-bold cursor-pointer"
                    >
                      Send ({totalGiftCost}c)
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ACTIVITY SHEET: Games, Live Poll, Audio DJ Beats */}
      {activeSheet === 'activity' && (
        <div className="fixed inset-0 z-40 flex flex-col justify-end bg-black/55 backdrop-blur-xs">
          <div className="mx-auto w-full max-w-lg rounded-t-3xl border-t border-sky-400/50 bg-[#07132C]/96 p-4 max-h-[78dvh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
              <h2 className="font-display text-base font-bold text-sky-200">Room Activity Center</h2>
              <button type="button" onClick={() => setActiveSheet(null)} className="text-sky-200 cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setActiveSheet(null);
                setGamesOpen(true);
              }}
              className="w-full gold-btn rounded-2xl py-3 text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Gamepad2 className="h-5 w-5" />
              Open 3D Games Arcade (6 Games · Free Points)
            </button>

            {/* Audio DJ Beat Deck */}
            <div className="rounded-2xl border border-sky-400/30 bg-black/35 p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#F6D57A] flex items-center gap-1.5">
                  <Music className="h-4 w-4" /> Audio Party DJ
                </span>
                <button
                  type="button"
                  onClick={() => onUpdateDj({ isPlaying: !room.dj.isPlaying })}
                  className="rounded-lg bg-sky-500/25 border border-sky-400/50 px-3 py-1 text-[11px] font-bold text-sky-100 inline-flex items-center gap-1 cursor-pointer"
                >
                  {room.dj.isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  {room.dj.isPlaying ? 'Pause' : 'Play Beat'}
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {DJ_TRACKS.map((track) => (
                  <button
                    key={track.id}
                    type="button"
                    onClick={() =>
                      onUpdateDj({ trackId: track.id as DjTrackId, bpm: track.defaultBpm, isPlaying: true })
                    }
                    className={`rounded-xl border px-2.5 py-2 text-left text-[11px] cursor-pointer ${
                      room.dj.trackId === track.id
                        ? 'border-[#F6D57A] bg-[#D4AF37]/20 text-[#FCE39A]'
                        : 'border-white/10 bg-white/5 text-sky-100'
                    }`}
                  >
                    <p className="font-bold">{track.label}</p>
                    <p className="text-[9px] opacity-75">{track.mood}</p>
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {(['applause', 'airhorn', 'chime', 'sparkle'] as const).map((sfx) => (
                  <button
                    key={sfx}
                    type="button"
                    onClick={() => onTriggerSfx(sfx)}
                    className="rounded-lg border border-white/15 bg-white/5 py-1.5 text-[10px] font-semibold capitalize text-sky-100 cursor-pointer"
                  >
                    {sfx}
                  </button>
                ))}
              </div>
            </div>

            {/* Live Poll */}
            <div className="rounded-2xl border border-white/15 bg-black/35 p-3.5 space-y-3">
              <span className="text-xs font-bold text-[#FAF5E8] flex items-center gap-1.5">
                <BarChart3 className="h-4 w-4 text-sky-300" /> Live Poll
              </span>
              {room.poll && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[#FCE39A]">{room.poll.question}</p>
                  {room.poll.options.map((opt) => {
                    const voted = opt.votes.includes(user.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onVotePoll(room.poll!.id, opt.id)}
                        className={`w-full flex items-center justify-between rounded-xl border px-3 py-2 text-xs cursor-pointer ${
                          voted
                            ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                            : 'border-white/15 bg-white/5 text-white'
                        }`}
                      >
                        <span>{opt.label}</span>
                        <span className="font-mono">{opt.votes.length}</span>
                      </button>
                    );
                  })}
                </div>
              )}
              <form onSubmit={handleCreatePollSubmit} className="space-y-2 pt-1 border-t border-white/10">
                <input
                  type="text"
                  value={pollQuestion}
                  onChange={(e) => setPollQuestion(e.target.value)}
                  placeholder="Start a new poll question..."
                  className="w-full rounded-xl border border-white/15 bg-[#040B1A] px-3 py-2 text-xs text-white"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={pollOpt1}
                    onChange={(e) => setPollOpt1(e.target.value)}
                    placeholder="Option 1"
                    className="rounded-xl border border-white/15 bg-[#040B1A] px-3 py-1.5 text-xs text-white"
                  />
                  <input
                    type="text"
                    value={pollOpt2}
                    onChange={(e) => setPollOpt2(e.target.value)}
                    placeholder="Option 2"
                    className="rounded-xl border border-white/15 bg-[#040B1A] px-3 py-1.5 text-xs text-white"
                  />
                </div>
                <button type="submit" className="w-full rounded-xl border border-sky-400/50 bg-sky-500/20 py-2 text-xs font-bold text-sky-100 cursor-pointer">
                  <Plus className="inline h-3.5 w-3.5 mr-1" /> Create Poll
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* VIP SHEET */}
      {activeSheet === 'vip' && (
        <div className="fixed inset-0 z-40 flex flex-col justify-end bg-black/55 backdrop-blur-xs">
          <div className="mx-auto w-full max-w-lg rounded-t-3xl border-t border-[#F6D57A]/60 bg-[#140F07]/96 p-4 max-h-[76dvh] overflow-y-auto space-y-3">
            <div className="flex items-center justify-between border-b border-[#F6D57A]/20 pb-2.5">
              <div>
                <h2 className="font-display text-base font-bold gold-text">VIP &amp; SVIP Lounge</h2>
                <p className="text-[11px] text-[#B8AD92]">
                  Your status: {user.svipLevel > 0 ? `SVIP ${user.svipLevel} Active` : 'Standard Member'}
                </p>
              </div>
              <button type="button" onClick={() => setActiveSheet(null)} className="text-[#F6D57A] cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>
            {SVIP_TIERS.map((tier) => {
              const active = user.svipLevel >= tier.level;
              return (
                <div
                  key={tier.level}
                  className={`rounded-2xl border p-3.5 flex items-center justify-between gap-3 ${
                    active ? 'border-[#F6D57A]/65 bg-[#D4AF37]/15' : 'border-white/10 bg-white/5'
                  }`}
                >
                  <div>
                    <p className="font-display text-sm font-bold text-[#FAF5E8] flex items-center gap-1.5">
                      <Crown className="h-4 w-4" style={{ color: tier.accent }} />
                      {tier.name}
                    </p>
                    <p className="text-[11px] text-[#B8AD92] mt-0.5">{tier.perks.join(' · ')}</p>
                  </div>
                  <span className="font-mono text-[10px] font-bold text-[#F6D57A] shrink-0">
                    {active ? 'ACTIVE' : tier.costCoins > 0 ? `${tier.costCoins}c` : `${tier.costGems}g`}
                  </span>
                </div>
              );
            })}
            <button
              type="button"
              onClick={() => {
                setActiveSheet(null);
                onOpenProfileSvip();
              }}
              className="gold-btn w-full rounded-xl py-2.5 text-sm font-bold cursor-pointer"
            >
              Manage VIP in Profile
            </button>
          </div>
        </div>
      )}

      {/* SPECIAL EVENTS SHEET */}
      {activeSheet === 'events' && (
        <div className="fixed inset-0 z-40 flex flex-col justify-end bg-black/55 backdrop-blur-xs">
          <div className="mx-auto w-full max-w-lg rounded-t-3xl border-t border-pink-400/50 bg-[#1B0A1B]/96 p-4 max-h-[76dvh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
              <h2 className="font-display text-base font-bold text-pink-200">Special Events &amp; Milestones</h2>
              <button type="button" onClick={() => setActiveSheet(null)} className="text-pink-200 cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="rounded-2xl border border-[#F6D57A]/35 bg-black/35 p-3.5 space-y-1.5">
              <p className="text-xs font-bold text-[#F6D57A]">Current Room Milestone</p>
              <p className="text-sm font-bold text-white">
                {room.totalGifts} / 1000 Gift Coins · Singing Star Lv.{singingStarLevel}
              </p>
              <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-pink-400 via-[#F6D57A] to-sky-400"
                  style={{ width: `${Math.min(100, Math.round((room.totalGifts / 1000) * 100))}%` }}
                />
              </div>
            </div>
            <div className="space-y-2">
              <p className="text-xs font-bold text-pink-200">Upcoming Scheduled Parties</p>
              {schedule.length === 0 ? (
                <p className="rounded-xl bg-white/5 p-4 text-center text-xs text-[#B8AD92]">
                  No upcoming events scheduled yet. Create one from the Schedule tab!
                </p>
              ) : (
                schedule.map((ev) => {
                  const rsvped = ev.rsvps.includes(user.id);
                  return (
                    <div key={ev.id} className="rounded-xl border border-white/10 bg-white/5 p-3 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-white truncate">{ev.title}</p>
                        <p className="text-[10px] text-pink-200/80">{ev.scheduledFor} · {ev.hostName}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void onToggleRsvp(ev.id)}
                        className={`rounded-lg px-3 py-1.5 text-[10px] font-bold shrink-0 cursor-pointer ${
                          rsvped ? 'border border-emerald-400/50 bg-emerald-500/20 text-emerald-200' : 'gold-btn'
                        }`}
                      >
                        {rsvped ? 'Joined' : 'RSVP'}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* ROOM ADMIN SETTINGS SHEET (General | Seats | Admins | Safety) */}
      {activeSheet === 'settings' && isHostUser && (
        <div
          className="fixed inset-0 z-40 flex flex-col justify-end bg-black/60 backdrop-blur-[2px]"
          onClick={() => setActiveSheet(null)}
        >
          <div
            className="mx-auto w-full max-w-lg rounded-t-3xl border-t border-[#F6D57A]/55 bg-gradient-to-b from-[#0B1734] via-[#060C1D] to-[#03050B] p-4 max-h-[84dvh] flex flex-col gap-3 shadow-[0_-16px_48px_rgba(0,0,0,0.85)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <Shield className="h-4.5 w-4.5 text-[#FCE39A] shrink-0" />
                <div className="min-w-0">
                  <h2 className="font-display text-base font-bold gold-text leading-tight">
                    Room Admin Settings
                  </h2>
                  <p className="text-[10px] text-sky-200/75 truncate">
                    {isOwner ? 'Owner Access · Full Control' : 'Appointed Room Admin'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveSheet(null)}
                aria-label="Close Room Admin Settings"
                className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-[#F6D57A] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* 5 Admin Tabs: General | Seats | Lucky | Admins | Safety */}
            <div className="grid grid-cols-5 gap-1 bg-[#040814] p-1 rounded-2xl border border-white/10">
              {([
                { id: 'general', label: 'General' },
                { id: 'seats', label: 'Seats' },
                { id: 'lucky', label: 'Lucky' },
                { id: 'admins', label: `Admins (${adminIds.length})` },
                { id: 'safety', label: 'Safety' },
              ] as const).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setAdminTab(t.id);
                    setConfirmCloseRoom(false);
                  }}
                  className={`rounded-xl py-2 text-[10px] sm:text-[11px] font-bold whitespace-nowrap cursor-pointer transition-colors ${
                    adminTab === t.id
                      ? t.id === 'lucky'
                        ? 'bg-[#FACC15] text-[#0D0A04]'
                        : 'gold-btn'
                      : 'text-sky-200/80 hover:text-white'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {adminNotice && (
              <div className="rounded-xl border border-[#F6D57A]/45 bg-[#1B1406]/90 px-3 py-1.5 text-[11px] font-semibold text-[#FCE39A] text-center">
                {adminNotice}
              </div>
            )}

            <div className="flex-1 overflow-y-auto space-y-4 pr-0.5 pb-2">
              {adminTab === 'general' && (
                <form onSubmit={handleSaveSettings} className="space-y-3.5">
                  <label className="block space-y-1">
                    <span className="text-xs text-sky-200 font-semibold">Room Name</span>
                    <input
                      type="text"
                      maxLength={60}
                      value={draftTitle}
                      onChange={(e) => setDraftTitle(e.target.value)}
                      className="w-full rounded-xl border border-white/15 bg-[#040814] px-3 py-2 text-xs text-white focus:border-[#F6D57A] focus:outline-none"
                    />
                  </label>

                  <div className="space-y-1">
                    <span className="text-xs text-sky-200 font-semibold">Category</span>
                    <div className="flex flex-wrap gap-1.5">
                      {ADMIN_CATEGORIES.map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setDraftCategory(cat)}
                          className={`rounded-xl px-3 py-1.5 text-[11px] font-semibold border cursor-pointer ${
                            draftCategory === cat
                              ? 'border-[#FCE39A] bg-[#D4AF37]/25 text-[#FCE39A]'
                              : 'border-white/15 bg-white/5 text-sky-200/80'
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>
                  </div>

                  <label className="block space-y-1">
                    <span className="text-xs text-sky-200 font-semibold">Welcome Bio</span>
                    <textarea
                      rows={2}
                      maxLength={180}
                      value={draftDescription}
                      onChange={(e) => setDraftDescription(e.target.value)}
                      className="w-full rounded-xl border border-white/15 bg-[#040814] px-3 py-2 text-xs text-white focus:border-[#F6D57A] focus:outline-none resize-none"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs text-sky-200 font-semibold">Welcome Message</span>
                    <input
                      type="text"
                      maxLength={180}
                      value={draftWelcome}
                      onChange={(e) => setDraftWelcome(e.target.value)}
                      className="w-full rounded-xl border border-white/15 bg-[#040814] px-3 py-2 text-xs text-white focus:border-[#F6D57A] focus:outline-none"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs text-sky-200 font-semibold">Room Announcement</span>
                    <input
                      type="text"
                      maxLength={180}
                      value={draftAnn}
                      onChange={(e) => setDraftAnn(e.target.value)}
                      className="w-full rounded-xl border border-white/15 bg-[#040814] px-3 py-2 text-xs text-white focus:border-[#F6D57A] focus:outline-none"
                    />
                  </label>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-sky-200 font-semibold">Room Background Photo</span>
                      <button
                        type="button"
                        onClick={() => coverFileInputRef.current?.click()}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#F6D57A]/45 bg-[#1B1406] px-2.5 py-1 text-[10px] font-bold text-[#FCE39A] cursor-pointer"
                      >
                        <ImagePlus className="h-3.5 w-3.5" />
                        Upload Photo
                      </button>
                      <input
                        ref={coverFileInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handleCoverUpload}
                        className="hidden"
                      />
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {COVER_OPTIONS.map((opt) => (
                        <button
                          key={opt.url}
                          type="button"
                          onClick={() => {
                            onHostSetCover(opt.url);
                            showAdminNotice(`Background: ${opt.label}`);
                          }}
                          className={`overflow-hidden rounded-xl aspect-[16/9] border-2 cursor-pointer ${
                            room.coverImage === opt.url ? 'border-[#FCE39A]' : 'border-transparent opacity-75'
                          }`}
                        >
                          <SafeImage src={opt.url} alt={opt.label} className="h-full w-full object-cover" />
                        </button>
                      ))}
                    </div>
                  </div>

                  <button type="submit" className="gold-btn w-full rounded-xl py-2.5 text-xs font-bold cursor-pointer">
                    Save Room Settings
                  </button>
                </form>
              )}

              {adminTab === 'seats' && (
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <span className="text-xs text-sky-200 font-semibold">Microphone Seat Layout</span>
                    <div className="grid grid-cols-3 gap-2">
                      {([8, 10, 15] as const).map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => {
                            onHostSetLayout(n);
                            showAdminNotice(`Seat layout set to ${n} seats.`);
                          }}
                          className={`rounded-xl py-2.5 text-xs font-bold border cursor-pointer ${
                            room.maxSeats === n
                              ? 'gold-btn border-[#F6D57A]'
                              : 'border-white/15 bg-white/5 text-sky-100'
                          }`}
                        >
                          {n} Seats
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className="text-xs text-sky-200 font-semibold">Bulk Seat Controls</span>
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onHostBulkSeats('muteAll');
                          showAdminNotice('All guest mics muted.');
                        }}
                        className="rounded-xl border border-rose-400/45 bg-rose-950/50 py-2.5 px-2 text-[11px] font-bold text-rose-200 flex flex-col items-center gap-1 cursor-pointer"
                      >
                        <MicOff className="h-4 w-4" />
                        Mute All
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onHostBulkSeats('lockEmpty');
                          showAdminNotice('All empty seats locked.');
                        }}
                        className="rounded-xl border border-amber-400/45 bg-amber-950/45 py-2.5 px-2 text-[11px] font-bold text-amber-200 flex flex-col items-center gap-1 cursor-pointer"
                      >
                        <Lock className="h-4 w-4" />
                        Lock Empty
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onHostBulkSeats('unlockAll');
                          showAdminNotice('All seats unlocked.');
                        }}
                        className="rounded-xl border border-emerald-400/45 bg-emerald-950/45 py-2.5 px-2 text-[11px] font-bold text-emerald-200 flex flex-col items-center gap-1 cursor-pointer"
                      >
                        <Unlock className="h-4 w-4" />
                        Unlock All
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <span className="text-xs text-sky-200 font-semibold">Room Policies</span>
                    {[
                      {
                        label: 'Free Mic Mode',
                        desc: 'Allow guests to hop onto unlocked seats freely.',
                        value: freeMic,
                        toggle: () => {
                          onHostUpdateRoom({ freeMic: !freeMic });
                          showAdminNotice(!freeMic ? 'Free Mic enabled.' : 'Free Mic restricted to admins.');
                        },
                      },
                      {
                        label: 'Room Chat',
                        desc: 'Allow guests to send messages in room chat.',
                        value: chatEnabled,
                        toggle: () => {
                          onHostUpdateRoom({ chatEnabled: !chatEnabled });
                          showAdminNotice(!chatEnabled ? 'Room chat enabled.' : 'Room chat paused for guests.');
                        },
                      },
                      {
                        label: 'Room Gifts',
                        desc: 'Allow virtual gifts inside this room.',
                        value: giftsEnabled,
                        toggle: () => {
                          onHostUpdateRoom({ giftsEnabled: !giftsEnabled });
                          showAdminNotice(!giftsEnabled ? 'Gifts enabled.' : 'Gifts paused.');
                        },
                      },
                    ].map((policy) => (
                      <div
                        key={policy.label}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#071026] px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#FAF5E8]">{policy.label}</p>
                          <p className="text-[10px] text-sky-200/70">{policy.desc}</p>
                        </div>
                        <button
                          type="button"
                          onClick={policy.toggle}
                          aria-pressed={policy.value}
                          className={`rounded-xl px-3 py-1.5 text-[11px] font-bold whitespace-nowrap shrink-0 border cursor-pointer ${
                            policy.value
                              ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                              : 'border-white/15 bg-white/5 text-sky-200/65'
                          }`}
                        >
                          {policy.value ? 'ON' : 'OFF'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {adminTab === 'lucky' && (
                <div className="space-y-4">
                  {/* Add New Lucky Gift */}
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const cleanName = newLuckyName.trim();
                      const priceNum = Math.floor(Number(newLuckyPrice));
                      if (cleanName.length < 2) {
                        showAdminNotice('Enter a Lucky Gift name (at least 2 characters).');
                        return;
                      }
                      if (!Number.isFinite(priceNum) || priceNum < 1) {
                        showAdminNotice('Enter a valid coin price (1 or higher).');
                        return;
                      }
                      setLuckyBusy(true);
                      try {
                        await onAddLuckyGift({
                          roomId: room.id,
                          name: cleanName,
                          coinPrice: priceNum,
                          image: newLuckyImage,
                        });
                        setNewLuckyName('');
                        setNewLuckyPrice('30');
                        showAdminNotice(`Added Lucky Gift "${cleanName}" (${priceNum} Coins).`);
                      } catch (err) {
                        showAdminNotice(
                          err instanceof Error ? err.message : 'Could not add Lucky Gift.'
                        );
                      } finally {
                        setLuckyBusy(false);
                      }
                    }}
                    className="rounded-2xl border border-[#FACC15]/35 bg-[#071026] p-3 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#FACC15] flex items-center gap-1.5">
                        <Plus className="h-3.5 w-3.5" /> Add New Lucky Gift
                      </span>
                      <button
                        type="button"
                        onClick={() => luckyFileInputRef.current?.click()}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#FACC15]/45 bg-[#1B1406] px-2 py-1 text-[10px] font-bold text-[#FACC15] cursor-pointer"
                      >
                        <ImagePlus className="h-3 w-3" />
                        Upload Icon
                      </button>
                      <input
                        ref={luckyFileInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const reader = new FileReader();
                          reader.onload = () => {
                            const img = new Image();
                            img.onload = () => {
                              const canvas = document.createElement('canvas');
                              canvas.width = 256;
                              canvas.height = 256;
                              const ctx = canvas.getContext('2d');
                              if (!ctx) return;
                              ctx.drawImage(img, 0, 0, 256, 256);
                              setNewLuckyImage(canvas.toDataURL('image/jpeg', 0.8));
                            };
                            img.src = String(reader.result);
                          };
                          reader.readAsDataURL(file);
                        }}
                      />
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <input
                        type="text"
                        maxLength={32}
                        value={newLuckyName}
                        onChange={(e) => setNewLuckyName(e.target.value)}
                        placeholder="Gift name..."
                        className="col-span-2 rounded-xl border border-white/15 bg-[#040814] px-3 py-2 text-xs text-white focus:border-[#FACC15] focus:outline-none"
                      />
                      <input
                        type="number"
                        min={1}
                        max={999999}
                        value={newLuckyPrice}
                        onChange={(e) => setNewLuckyPrice(e.target.value)}
                        placeholder="Coins"
                        aria-label="New Lucky Gift Coin Price"
                        className="rounded-xl border border-white/15 bg-[#040814] px-3 py-2 font-mono text-xs text-[#FACC15] tabular-nums focus:border-[#FACC15] focus:outline-none"
                      />
                    </div>

                    <div className="space-y-1">
                      <span className="text-[10px] font-semibold text-sky-200/80">
                        Choose Gift Icon
                      </span>
                      <div className="grid grid-cols-5 gap-1.5">
                        {LUCKY_GIFT_IMAGE_PRESETS.map((preset) => (
                          <button
                            key={preset.url}
                            type="button"
                            onClick={() => setNewLuckyImage(preset.url)}
                            title={preset.label}
                            className={`aspect-square overflow-hidden rounded-xl border-2 bg-[#040814] cursor-pointer ${
                              newLuckyImage === preset.url
                                ? 'border-[#FACC15] shadow-[0_0_10px_rgba(250,204,21,0.45)]'
                                : 'border-white/10 opacity-75 hover:opacity-100'
                            }`}
                          >
                            <img
                              src={preset.url}
                              alt={preset.label}
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover"
                            />
                          </button>
                        ))}
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={luckyBusy}
                      className="w-full rounded-xl bg-[#FACC15] py-2 text-xs font-bold text-[#0D0A04] hover:bg-[#FDE047] disabled:opacity-50 cursor-pointer"
                    >
                      {luckyBusy ? 'Saving...' : 'Add Lucky Gift'}
                    </button>
                  </form>

                  {/* Manage Existing Lucky Gifts (Edit Price / Delete) */}
                  <div className="space-y-2">
                    <span className="text-xs text-sky-200 font-semibold">
                      Manage Lucky Gifts ({luckyGifts.length})
                    </span>
                    {luckyGifts.length === 0 ? (
                      <p className="rounded-xl border border-white/10 bg-[#071026] px-3 py-5 text-center text-xs text-sky-200/65">
                        No Lucky Gifts configured yet.
                      </p>
                    ) : (
                      luckyGifts.map((lg) => {
                        const draftVal = luckyPriceDrafts[lg.id] ?? String(lg.coinPrice);
                        return (
                          <div
                            key={lg.id}
                            className="flex items-center gap-2.5 rounded-2xl border border-white/10 bg-[#071026] p-2.5"
                          >
                            <div className="h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-[#FACC15]/40 bg-[#03050B]">
                              <img
                                src={lg.image}
                                alt={lg.name}
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover"
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-bold text-[#FAF5E8] truncate">
                                {lg.name}
                              </p>
                              <div className="mt-1 flex items-center gap-1.5">
                                <input
                                  type="number"
                                  min={1}
                                  max={999999}
                                  value={draftVal}
                                  onChange={(e) =>
                                    setLuckyPriceDrafts((prev) => ({
                                      ...prev,
                                      [lg.id]: e.target.value,
                                    }))
                                  }
                                  aria-label={`${lg.name} coin price`}
                                  className="w-20 rounded-lg border border-white/15 bg-[#040814] px-2 py-1 font-mono text-[11px] font-bold text-[#FACC15] tabular-nums focus:border-[#FACC15] focus:outline-none"
                                />
                                <button
                                  type="button"
                                  disabled={luckyBusy}
                                  onClick={async () => {
                                    const parsed = Math.floor(Number(draftVal));
                                    if (!Number.isFinite(parsed) || parsed < 1) {
                                      showAdminNotice('Price must be 1 Coin or higher.');
                                      return;
                                    }
                                    setLuckyBusy(true);
                                    try {
                                      await onUpdateLuckyGift(lg.id, {
                                        roomId: room.id,
                                        coinPrice: parsed,
                                      });
                                      showAdminNotice(`${lg.name} updated to ${parsed} Coins.`);
                                    } catch (err) {
                                      showAdminNotice(
                                        err instanceof Error ? err.message : 'Update failed.'
                                      );
                                    } finally {
                                      setLuckyBusy(false);
                                    }
                                  }}
                                  className="rounded-lg border border-[#FACC15]/50 bg-[#FACC15]/15 px-2.5 py-1 text-[10px] font-bold text-[#FACC15] hover:bg-[#FACC15]/25 cursor-pointer"
                                >
                                  Save Price
                                </button>
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={luckyBusy}
                              onClick={async () => {
                                setLuckyBusy(true);
                                try {
                                  await onDeleteLuckyGift(lg.id, room.id);
                                  showAdminNotice(`Deleted "${lg.name}" from Lucky Gifts.`);
                                } catch (err) {
                                  showAdminNotice(
                                    err instanceof Error ? err.message : 'Delete failed.'
                                  );
                                } finally {
                                  setLuckyBusy(false);
                                }
                              }}
                              aria-label={`Delete ${lg.name}`}
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-rose-400/45 bg-rose-950/55 text-rose-200 hover:bg-rose-900/75 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {adminTab === 'admins' && (
                <div className="space-y-4">
                  {isOwner && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const trimmed = adminInputId.trim();
                        if (!trimmed) return;
                        onHostSetAdmin(trimmed, 'add');
                        setAdminInputId('');
                        showAdminNotice('Admin added!');
                      }}
                      className="flex items-center gap-2"
                    >
                      <input
                        type="text"
                        value={adminInputId}
                        onChange={(e) => setAdminInputId(e.target.value)}
                        placeholder="Enter User ID or Numeric ID..."
                        className="flex-1 rounded-xl border border-white/15 bg-[#040814] px-3 py-2 text-xs text-white focus:border-[#F6D57A] focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="gold-btn rounded-xl px-3.5 py-2 text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                      >
                        <UserPlus className="h-3.5 w-3.5" /> Add
                      </button>
                    </form>
                  )}

                  <div className="space-y-1.5">
                    <span className="text-xs text-sky-200 font-semibold">
                      Current Admins ({adminIds.length})
                    </span>
                    {adminIds.length === 0 ? (
                      <p className="rounded-xl border border-white/10 bg-[#071026] px-3 py-4 text-center text-xs text-sky-200/65">
                        No room admins appointed yet.
                      </p>
                    ) : (
                      adminIds.map((aid) => {
                        const match = room.listeners.find((l) => l.id === aid);
                        return (
                          <div
                            key={aid}
                            className="flex items-center justify-between gap-2 rounded-xl border border-[#F6D57A]/30 bg-[#071026] px-3 py-2"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-[#FCE39A] truncate">
                                {match ? match.name : aid}
                              </p>
                              <p className="font-mono text-[10px] text-sky-200/70 truncate">
                                {match ? `ID: ${match.numericId}` : 'Room Admin'}
                              </p>
                            </div>
                            {isOwner && (
                              <button
                                type="button"
                                onClick={() => {
                                  onHostSetAdmin(aid, 'remove');
                                  showAdminNotice('Admin removed.');
                                }}
                                className="rounded-lg border border-rose-400/45 bg-rose-950/55 px-2.5 py-1 text-[10px] font-bold text-rose-200 cursor-pointer"
                              >
                                Remove
                              </button>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>

                  {isOwner && realListeners.filter((l) => l.id !== room.hostId && !adminIds.includes(l.id)).length > 0 && (
                    <div className="space-y-1.5">
                      <span className="text-xs text-sky-200 font-semibold">Online Users in Room</span>
                      {realListeners
                        .filter((l) => l.id !== room.hostId && !adminIds.includes(l.id))
                        .map((member) => (
                          <div
                            key={member.id}
                            className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#071026] px-3 py-2"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-[#FAF5E8] truncate">{member.name}</p>
                              <p className="font-mono text-[10px] text-sky-200/70">ID: {member.numericId}</p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  onHostSetAdmin(member.id, 'add');
                                  showAdminNotice(`${member.name} is now a Room Admin!`);
                                }}
                                className="rounded-lg border border-[#F6D57A]/45 bg-[#1B1406] px-2.5 py-1 text-[10px] font-bold text-[#FCE39A] cursor-pointer"
                              >
                                Make Admin
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  onHostBanUser(member.id, 'ban');
                                  showAdminNotice(`${member.name} removed & blocked.`);
                                }}
                                className="rounded-lg border border-rose-400/45 bg-rose-950/55 px-2.5 py-1 text-[10px] font-bold text-rose-200 cursor-pointer"
                              >
                                Kick
                              </button>
                            </div>
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              )}

              {adminTab === 'safety' && (
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <span className="text-xs text-sky-200 font-semibold">
                      Blocked Users ({bannedIds.length})
                    </span>
                    {bannedIds.length === 0 ? (
                      <p className="rounded-xl border border-white/10 bg-[#071026] px-3 py-4 text-center text-xs text-sky-200/65">
                        No blocked users in this room.
                      </p>
                    ) : (
                      bannedIds.map((bid) => (
                        <div
                          key={bid}
                          className="flex items-center justify-between gap-2 rounded-xl border border-rose-400/30 bg-[#071026] px-3 py-2"
                        >
                          <span className="font-mono text-[11px] text-rose-200 truncate">{bid}</span>
                          <button
                            type="button"
                            onClick={() => {
                              onHostBanUser(bid, 'unban');
                              showAdminNotice('User unblocked.');
                            }}
                            className="rounded-lg border border-emerald-400/45 bg-emerald-950/50 px-2.5 py-1 text-[10px] font-bold text-emerald-200 cursor-pointer"
                          >
                            Unblock
                          </button>
                        </div>
                      ))
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      onHostClearChat();
                      showAdminNotice('Room chat cleared!');
                    }}
                    className="w-full rounded-xl border border-amber-400/45 bg-amber-950/40 py-2.5 text-xs font-bold text-amber-200 inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                    Clear All Room Chat
                  </button>

                  {isOwner && (
                    <div className="pt-2 border-t border-white/10 space-y-2">
                      {!confirmCloseRoom ? (
                        <button
                          type="button"
                          onClick={() => setConfirmCloseRoom(true)}
                          className="w-full rounded-xl border border-rose-400/50 bg-rose-950/55 py-2.5 text-xs font-bold text-rose-200 inline-flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <Ban className="h-4 w-4" />
                          Close Room (Go Offline)
                        </button>
                      ) : (
                        <div className="rounded-2xl border border-rose-400/55 bg-rose-950/60 p-3 space-y-2 text-center">
                          <p className="text-xs font-bold text-rose-100">
                            Close "{room.title}" for now?
                          </p>
                          <p className="text-[10px] text-rose-200/80">
                            Your permanent Room ID, admins, followers &amp; settings stay saved so you can reopen anytime.
                          </p>
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => setConfirmCloseRoom(false)}
                              className="rounded-xl border border-white/20 bg-white/5 py-2 text-xs font-bold text-sky-100 cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmCloseRoom(false);
                                setActiveSheet(null);
                                onHostDeleteRoom();
                              }}
                              className="rounded-xl bg-rose-600 py-2 text-xs font-bold text-white cursor-pointer"
                            >
                              Confirm Close
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* WHITE BOTTOM SHEET — MICROPHONE SEAT MANAGEMENT POPUP (Host & Room Admin only) */}
      {liveSelectedSeat && isHostUser && (() => {
        const seat = liveSelectedSeat;
        const closeSheet = () => {
          setSelectedSeat(null);
          setInviteMode(false);
          setInviteSentTo(null);
          setCopiedInviteInSheet(false);
        };
        const statusLabel = seat.isLocked
          ? 'Locked'
          : seat.userId
          ? seat.isMuted
            ? `${seat.userName || 'Member'} · Muted`
            : `${seat.userName || 'Member'} · Mic On`
          : seat.isMuted
          ? 'Empty · Mic Off'
          : 'Empty · Mic Ready';

        return (
          <div
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-[2px]"
            onClick={closeSheet}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label={`Seat No.${seat.index} controls`}
              className="w-full max-w-md overflow-hidden rounded-t-[26px] bg-white text-[#111827] shadow-[0_-12px_40px_rgba(0,0,0,0.5)] pb-[env(safe-area-inset-bottom)]"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Drag indicator & seat summary */}
              <div className="px-5 pt-2.5 pb-3 border-b border-[#F3F4F6]">
                <div className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-[#D1D5DB]" />
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-[15px] font-bold text-[#111827] truncate">
                      Seat No.{seat.index}
                    </h3>
                    <p className="text-xs text-[#6B7280] truncate">{statusLabel}</p>
                  </div>
                  {lockedSeatCount > 0 && !inviteMode && (
                    <button
                      type="button"
                      onClick={() => {
                        onHostBulkSeats('unlockAll');
                        closeSheet();
                      }}
                      className="shrink-0 text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer"
                    >
                      Unlock All ({lockedSeatCount})
                    </button>
                  )}
                  {inviteMode && (
                    <button
                      type="button"
                      onClick={() => {
                        setInviteMode(false);
                        setInviteSentTo(null);
                      }}
                      className="shrink-0 text-xs font-semibold text-[#6B7280] hover:text-[#111827] cursor-pointer"
                    >
                      Back
                    </button>
                  )}
                </div>

                {/* Compact secondary moderation actions when another guest occupies the seat */}
                {seat.userId && seat.userId !== room.hostId && !inviteMode && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-3 pt-2 border-t border-[#F3F4F6]">
                    <button
                      type="button"
                      onClick={() => {
                        onHostSeatControl(seat.index, 'remove');
                        closeSheet();
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#DC2626] hover:text-[#B91C1C] cursor-pointer"
                    >
                      <UserX className="h-3.5 w-3.5" /> Remove
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onHostBanUser(seat.userId as string, 'ban');
                        closeSheet();
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#991B1B] hover:text-[#7F1D1D] cursor-pointer"
                    >
                      <Ban className="h-3.5 w-3.5" /> Kick &amp; Block
                    </button>
                    {isOwner && !adminIds.includes(seat.userId) && (
                      <button
                        type="button"
                        onClick={() => {
                          onHostSetAdmin(seat.userId as string, 'add');
                          closeSheet();
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#B45309] hover:text-[#92400E] cursor-pointer"
                      >
                        <Shield className="h-3.5 w-3.5" /> Make Admin
                      </button>
                    )}
                  </div>
                )}
                {/* Pending Speak Requests directly inside Seat Management Sheet */}
                {!seat.userId && speakRequests.length > 0 && !inviteMode && (
                  <div className="mt-2.5 pt-2 border-t border-[#F3F4F6] space-y-1.5">
                    <p className="text-[11px] font-bold text-[#B45309]">
                      Speak Requests ({speakRequests.length})
                    </p>
                    <div className="space-y-1.5 max-h-32 overflow-y-auto">
                      {speakRequests.map((req) => (
                        <div
                          key={req.id}
                          className="flex items-center justify-between gap-2 rounded-xl bg-[#F9FAFB] px-2.5 py-1.5"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#111827] truncate">
                              {req.userName}
                            </p>
                            <p className="font-mono text-[10px] text-[#6B7280]">
                              ID: {req.numericId} · Seat No.{req.seatIndex}
                            </p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                onRespondSpeakRequest(req.id, 'approve');
                                closeSheet();
                              }}
                              className="rounded-lg bg-[#16A34A] px-2 py-1 text-[10px] font-bold text-white cursor-pointer"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => onRespondSpeakRequest(req.id, 'reject')}
                              className="rounded-lg bg-[#FEE2E2] px-2 py-1 text-[10px] font-bold text-[#DC2626] cursor-pointer"
                            >
                              Reject
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {inviteMode ? (
                <div className="px-5 py-4 space-y-3">
                  {unseatedListeners.length > 0 ? (
                    <div className="max-h-56 overflow-y-auto divide-y divide-[#F3F4F6]">
                      {unseatedListeners.map((member) => {
                        const alreadySent = inviteSentTo === member.id;
                        return (
                          <div
                            key={member.id}
                            className="flex items-center justify-between gap-3 py-2.5"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-[#0D0A04]"
                                style={{ backgroundColor: member.avatarColor }}
                              >
                                {getInitials(member.name)}
                              </span>
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-[#111827] truncate">
                                  {member.name}
                                </p>
                                <p className="font-mono text-[10px] text-[#6B7280]">
                                  ID: {member.numericId}
                                </p>
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={alreadySent}
                              onClick={() => {
                                onHostInviteToSeat(seat.index, member.id);
                                setInviteSentTo(member.id);
                              }}
                              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                                alreadySent
                                  ? 'bg-[#DCFCE7] text-[#15803D]'
                                  : 'bg-[#111827] text-white hover:bg-[#1F2937]'
                              }`}
                            >
                              {alreadySent ? 'Invited' : 'Invite'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="py-4 text-center space-y-3">
                      <p className="text-sm font-medium text-[#374151]">
                        No other listeners are waiting in the room right now.
                      </p>
                      <div className="flex flex-wrap items-center justify-center gap-2">
                        <a
                          href={buildWhatsAppShareUrl(roomWhatsappText)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
                        >
                          <MessageCircle className="h-4 w-4" />
                          Invite on WhatsApp
                        </a>
                        <button
                          type="button"
                          onClick={async () => {
                            const ok = await copyTextReliable(roomInviteUrl);
                            setCopiedInviteInSheet(ok);
                            if (ok) setTimeout(() => setCopiedInviteInSheet(false), 2200);
                          }}
                          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#111827] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1F2937] cursor-pointer"
                        >
                          {copiedInviteInSheet ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
                          {copiedInviteInSheet ? 'Invite Link Copied!' : 'Copy Invite Link'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="divide-y divide-[#E5E7EB]">
                  {/* Sit Here directly on this numbered seat (for Owner on any empty/locked seat, or Admin on unlocked empty seat) */}
                  {!seat.userId && (isOwner || !seat.isLocked) && (
                    <button
                      type="button"
                      onClick={() => {
                        onTakeSeat(seat.index);
                        closeSheet();
                      }}
                      className="flex w-full items-center justify-center gap-2.5 py-3.5 text-[15px] font-bold text-[#B45309] bg-amber-50/70 active:bg-amber-100 hover:bg-amber-50 transition-colors cursor-pointer"
                    >
                      <Crown className="h-4.5 w-4.5 text-[#D97706]" />
                      Sit on Seat No.{seat.index}
                    </button>
                  )}

                  {/* 1. On Mic */}
                  <button
                    type="button"
                    onClick={() => {
                      onHostSeatControl(seat.index, 'unmute');
                      closeSheet();
                    }}
                    className="flex w-full items-center justify-center gap-2.5 py-3.5 text-[15px] font-medium text-[#111827] active:bg-[#F3F4F6] hover:bg-[#F9FAFB] transition-colors cursor-pointer"
                  >
                    <Mic className="h-4.5 w-4.5 text-[#16A34A]" />
                    On Mic
                  </button>

                  {/* 2. Invite */}
                  <button
                    type="button"
                    onClick={() => {
                      setInviteSentTo(null);
                      setInviteMode(true);
                    }}
                    className="flex w-full items-center justify-center gap-2.5 py-3.5 text-[15px] font-medium text-[#111827] active:bg-[#F3F4F6] hover:bg-[#F9FAFB] transition-colors cursor-pointer"
                  >
                    <UserPlus className="h-4.5 w-4.5 text-[#2563EB]" />
                    Invite
                  </button>

                  {/* 3. Lock / Unlock */}
                  <button
                    type="button"
                    onClick={() => {
                      onHostSeatControl(seat.index, seat.isLocked ? 'unlock' : 'lock');
                      closeSheet();
                    }}
                    className="flex w-full items-center justify-center gap-2.5 py-3.5 text-[15px] font-medium text-[#111827] active:bg-[#F3F4F6] hover:bg-[#F9FAFB] transition-colors cursor-pointer"
                  >
                    {seat.isLocked ? (
                      <Unlock className="h-4.5 w-4.5 text-[#D97706]" />
                    ) : (
                      <Lock className="h-4.5 w-4.5 text-[#D97706]" />
                    )}
                    {seat.isLocked ? 'Unlock' : 'Lock'}
                  </button>

                  {/* 4. Lock All (all empty seats) */}
                  <button
                    type="button"
                    onClick={() => {
                      onHostBulkSeats('lockEmpty');
                      closeSheet();
                    }}
                    className="flex w-full items-center justify-center gap-2.5 py-3.5 text-[15px] font-medium text-[#111827] active:bg-[#F3F4F6] hover:bg-[#F9FAFB] transition-colors cursor-pointer"
                  >
                    <Lock className="h-4.5 w-4.5 text-[#4B5563]" />
                    Lock All
                  </button>

                  {/* 5. Mute */}
                  <button
                    type="button"
                    onClick={() => {
                      onHostSeatControl(seat.index, 'mute');
                      closeSheet();
                    }}
                    className="flex w-full items-center justify-center gap-2.5 py-3.5 text-[15px] font-medium text-[#111827] active:bg-[#F3F4F6] hover:bg-[#F9FAFB] transition-colors cursor-pointer"
                  >
                    <MicOff className="h-4.5 w-4.5 text-[#DC2626]" />
                    Mute
                  </button>
                </div>
              )}

              {/* Soft divider band + 6. Cancel */}
              <div className="h-2 bg-[#F3F4F6]" />
              <button
                type="button"
                onClick={closeSheet}
                className="flex w-full items-center justify-center py-4 text-[15px] font-semibold text-[#6B7280] active:bg-[#F3F4F6] hover:bg-[#F9FAFB] transition-colors cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        );
      })()}

      {/* PREMIUM WHITE BOTTOM SHEET — USER PROFILE POPUP */}
      <RoomUserProfilePopup
        target={profilePopupTarget}
        currentUser={user}
        roomHostId={room.hostId}
        roomAdminIds={adminIds}
        singingStarLevel={singingStarLevel}
        isCurrentUserHostOrAdmin={isHostUser}
        onClose={() => setProfilePopupTarget(null)}
        onLeaveSeat={onLeaveSeat}
        onOpenGiftForUser={(targetUserId) => {
          setGiftTargetId(targetUserId);
          setSendToAll(false);
          setGiftTab('send');
          setActiveSheet('gift');
        }}
        onOpenManageSeat={(seat) => {
          setInviteMode(false);
          setInviteSentTo(null);
          setSelectedSeat(seat);
        }}
        onEditMyProfile={onOpenProfileSvip}
      />

      {/* WHATSAPP ROOM INVITE SHEET */}
      {shareSheetOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          onClick={() => setShareSheetOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Invite Friends on WhatsApp"
        >
          <div
            className="w-full max-w-md rounded-3xl border border-[#F6D57A]/45 bg-[#110822] p-4 space-y-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-extrabold gold-text">
                Invite Friends to {room.title}
              </h3>
              <button
                type="button"
                onClick={() => setShareSheetOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-[#C4B5FD] hover:text-white cursor-pointer"
                aria-label="Close invite dialog"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <WhatsAppInvitePanel
              title="Send Room Invite on WhatsApp"
              subtitle={`Room ID: ${room.numericId} · Tap to invite any friend or group`}
              inviteUrl={roomInviteUrl}
              whatsappMessage={roomWhatsappText}
              shareTitle={`Join ${room.title} on Chinki Party Live`}
              onCopied={() => {
                setCopiedLink(true);
                setTimeout(() => setCopiedLink(false), 2000);
              }}
            />
          </div>
        </div>
      )}

      {/* 3D PARTY GAMES ARCADE INSIDE ROOM */}
      <CasualGamesModal
        isOpen={gamesOpen}
        room={room}
        user={user}
        onClose={() => setGamesOpen(false)}
        onShareToChat={onSendGameEvent}
        onRecordGamePlayed={onRecordGamePlayed}
        onOpenRechargeStore={() => {
          setGamesOpen(false);
          onOpenRechargeStore('store');
        }}
      />
    </div>
  );
}
