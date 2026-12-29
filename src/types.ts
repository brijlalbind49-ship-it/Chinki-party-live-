export type RoomCategory = 'Celebration' | 'Music' | 'Chill' | 'Karaoke' | 'Games';

export type DjTrackId = 'dholak' | 'lofi' | 'house' | 'acoustic';

export type GiftCategory =
  | 'Gifts'
  | 'Customized'
  | 'Lucky'
  | 'Friend'
  | 'CP'
  | 'SVIP'
  | 'Bag'
  | 'Hot'
  | 'Events'
  | 'Luxury'
  | 'Customize';

export type RoomGiftTab =
  | 'Gifts'
  | 'Customized'
  | 'Lucky'
  | 'Friend'
  | 'CP'
  | 'SVIP';

export type StoreCategory =
  | 'Car Entry'
  | 'Frame'
  | 'Theme'
  | 'Special ID'
  | 'Room Special ID'
  | 'Profile Card'
  | 'Mic Voice'
  | 'Dynamic'
  | 'Entry Tag'
  | 'Ring'
  | 'Bubble';

export interface ProfileVisitor {
  userId: string;
  userName: string;
  numericId?: string;
  avatarColor: string;
  visitedAt: number;
}

export interface CpPartner {
  partnerId: string;
  partnerName: string;
  partnerColor: string;
  label: string;
  since: number;
}

export interface FamilyGroup {
  id: string;
  name: string;
  tag: string;
  description: string;
  ownerId: string;
  ownerName: string;
  members: { id: string; name: string; avatarColor: string }[];
  createdAt: number;
}

export interface AgencyApplication {
  id: string;
  name: string;
  ownerId: string;
  ownerName: string;
  contact: string;
  description: string;
  membersCount: number;
  createdAt: number;
}

export interface LuckyGiftItem {
  id: string;
  name: string;
  coinPrice: number;
  image: string;
  createdAt: number;
  updatedAt?: number;
}

export interface LuckyBackupTier {
  id: string;
  label: string;
  backupPercent: number;
  chancePercent: number;
  minRoll: number; // inclusive 0..9999
  maxRoll: number; // inclusive 0..9999
  tone: 'loss' | 'partial' | 'high' | 'profit';
}

export interface LuckyBackupRoundResult {
  roundId: string;
  roomId: string;
  senderId: string;
  senderName: string;
  giftId: string;
  giftName: string;
  quantity: number;
  spentCoins: number;
  rollNumber: number;
  rollOutOf: number;
  tierLabel: string;
  backupPercent: number;
  rewardCoins: number;
  netCoins: number;
  timestamp: number;
}

export interface GiftTransaction {
  id: string;
  roomId: string;
  roomTitle: string;
  giftId: string;
  giftName: string;
  quantity?: number;
  cost: number;
  beansCredited: number;
  senderId: string;
  senderName: string;
  receiverId: string;
  receiverNumericId?: string;
  receiverName: string;
  isLucky?: boolean;
  luckyRound?: LuckyBackupRoundResult;
  sendToAll: boolean;
  timestamp: number;
}

export interface StoreItem {
  id: string;
  name: string;
  category: StoreCategory;
  currency: 'coins' | 'gems';
  cost: number;
  accent: string;
  description: string;
  previewLabel: string;
  ringClass?: string;
  requiredLevel?: number;
  vipRewardOnly?: boolean;
}

export type InventoryFilterCategory =
  | 'All'
  | 'Entry Tags'
  | 'Car Entry'
  | 'Lion Entry'
  | 'Dragon Entry'
  | 'Premium Frames'
  | 'VIP Frames'
  | 'Special Frames'
  | 'VIP'
  | 'Special ID'
  | 'Room Items'
  | 'Themes'
  | 'Rings'
  | 'Gifts';

export type InventorySource =
  | 'purchased'
  | 'vip_reward'
  | 'level_reward'
  | 'task_reward'
  | 'box_reward'
  | 'gift_received'
  | 'daily_login';

export interface InventoryItemRecord {
  id: string;
  itemId: string;
  name: string;
  category: StoreCategory | 'VIP' | 'Gift';
  source: InventorySource;
  sourceLabel: string;
  acquiredAt: number;
  expiresAt: number | null; // null = Permanent
  quantity?: number;
  vipLevel?: number;
  giftId?: string;
  image?: string;
  accent?: string;
  description?: string;
  previewLabel?: string;
  ringClass?: string;
}

export interface SvipTier {
  level: number;
  name: string;
  costCoins: number;
  costGems: number;
  bonusGems: number;
  perks: string[];
  accent: string;
}

export interface MedalItem {
  id: string;
  name: string;
  requirement: string;
  unlocked: boolean;
  accent: string;
}

export interface LevelMilestone {
  minLevel: number;
  maxLevel: number;
  title: string;
  rewardName: string;
  accent: string;
  coinBonus: number;
  frameRewardId?: string;
}

export interface TaskItem {
  id: string;
  title: string;
  description: string;
  rewardCoins: number;
  rewardXp: number;
  target: number;
}

export type UserGender = 'Male' | 'Female' | 'Other';

export type AuthProviderMethod = 'google' | 'facebook' | 'phone' | 'email' | 'id';

export interface UserProfile {
  id: string;
  numericId: string;
  name: string;
  bio: string;
  avatarColor: string;
  photoURL?: string;
  coverURL?: string;
  birthday?: string;
  gender?: UserGender | '';
  coins: number;
  beans: number;
  gems: number;
  xp: number;
  svipLevel: number;
  giftsSent: number;
  partiesHosted: number;
  messagesSent: number;
  gamesPlayed: number;
  following: string[];
  ownedItems: string[];
  equippedByCategory: Partial<Record<StoreCategory | 'VIP' | 'Gift', string>>;
  claimedTasks: string[];
  claimedLevelRewards: number[];
  cpPartner: CpPartner | null;
  familyId: string | null;
  agencyId: string | null;
  bagGifts: Record<string, number>;
  inventoryItems?: InventoryItemRecord[];
  hasCompletedLogin?: boolean;
  authProvider?: AuthProviderMethod;
  email?: string;
  phone?: string;
  ownedRoomId?: string | null;
}

export interface StageSeat {
  index: number;
  userId: string | null;
  userName: string | null;
  numericId: string | null;
  avatarColor: string | null;
  photoURL?: string | null;
  frameId?: string | null;
  carId?: string | null;
  vipLevel?: number;
  isHost: boolean;
  isMuted: boolean;
  isLocked: boolean;
  isSpeaking: boolean;
  handRaised: boolean;
}

export interface SeatSpeakRequest {
  id: string;
  roomId: string;
  seatIndex: number;
  userId: string;
  numericId: string;
  userName: string;
  avatarColor: string;
  photoURL?: string | null;
  createdAt: number;
}

export interface RoomArrivalBurst {
  id: string;
  roomId: string;
  userId: string;
  numericId: string;
  userName: string;
  avatarColor: string;
  photoURL?: string;
  frameId?: string;
  entryTagId?: string;
  carId?: string;
  carName: string;
  carImage: string;
  animationType?: EntryAnimationType;
  imageFilter?: string;
  accent?: string;
  rarity?: EntryRarity;
  vipLevel?: number;
  svipLevel?: number;
  timestamp: number;
}

export interface ChatMessage {
  id: string;
  roomId: string;
  userId: string;
  userName: string;
  avatarColor: string;
  photoURL?: string;
  frameId?: string;
  entryTagId?: string;
  carId?: string;
  vipLevel?: number;
  text: string;
  kind: 'chat' | 'system' | 'gift' | 'game' | 'arrival';
  timestamp: number;
  giftId?: string;
}

export interface PollOption {
  id: string;
  label: string;
  votes: string[];
}

export interface RoomPoll {
  id: string;
  question: string;
  createdBy: string;
  options: PollOption[];
  createdAt: number;
}

export interface DjState {
  isPlaying: boolean;
  trackId: DjTrackId;
  bpm: number;
  volume: number;
  updatedBy: string;
}

export interface PartyRoomSummary {
  id: string;
  numericId: string;
  title: string;
  description: string;
  announcement: string;
  welcomeMessage: string;
  category: RoomCategory;
  ownerUserId?: string;
  isActive?: boolean;
  hostId: string;
  hostNumericId: string;
  hostName: string;
  hostColor: string;
  hostPhotoURL?: string;
  coverImage: string;
  createdAt: number;
  totalGifts: number;
  seatedCount: number;
  maxSeats: 8 | 10 | 15;
  listenerCount: number;
  followersCount: number;
  adminIds?: string[];
  bannedIds?: string[];
  chatEnabled?: boolean;
  giftsEnabled?: boolean;
  freeMic?: boolean;
  country?: string;
}

export interface PartyRoom extends PartyRoomSummary {
  seats: StageSeat[];
  messages: ChatMessage[];
  poll: RoomPoll | null;
  dj: DjState;
  listeners: { id: string; numericId: string; name: string; avatarColor: string; photoURL?: string; frameId?: string; vipLevel?: number }[];
  speakRequests?: SeatSpeakRequest[];
}

export interface ScheduledParty {
  id: string;
  title: string;
  description: string;
  category: RoomCategory;
  hostName: string;
  hostColor: string;
  scheduledFor: string;
  coverImage: string;
  rsvps: string[];
}

export interface HiringBannerConfig {
  title: string;
  subtitle: string;
  whatsappNumber: string;
  roles: string[];
  isActive: boolean;
  updatedAt: number;
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  timestamp: number;
  roomId?: string;
}

export interface ModerationReport {
  id: string;
  reporterId: string;
  reporterName: string;
  targetType: 'room' | 'user' | 'bug';
  targetName: string;
  reason: string;
  timestamp: number;
}

export interface DirectoryUser {
  id: string;
  numericId: string;
  name: string;
  avatarColor: string;
  photoURL?: string;
  bio: string;
  birthday?: string;
  gender?: UserGender | '';
  level: number;
  svipLevel: number;
  beans: number;
  authProvider?: AuthProviderMethod;
  providerAccountId?: string;
  email?: string;
  phone?: string;
}

export interface RoomUserProfileData {
  user: DirectoryUser;
  followerCount: number;
  roomsHosted: number;
  totalGiftsReceived: number;
  totalGiftsSent: number;
  sentGifts: GiftTransaction[];
  receivedGifts: GiftTransaction[];
  achievements: string[];
}

export interface GiftDefinition {
  id: string;
  name: string;
  category: GiftCategory;
  tabs?: RoomGiftTab[];
  cost: number;
  accent: string;
  image?: string;
  animation: 'pulse' | 'bounce' | 'spin' | 'ping';
  icon: 'confetti' | 'cake' | 'flame' | 'music' | 'crown' | 'sparkler' | 'car' | 'heart' | 'diamond' | 'rocket';
}

export interface ReactionBurst {
  id: string;
  emoji: string;
  label?: string;
  userId?: string;
  numericId?: string;
  userName: string;
  avatarColor?: string;
  photoURL?: string;
  offsetX: number;
  driftX: number;
  createdAt: number;
}

export interface ReactionRecord {
  id: string;
  roomId: string;
  userId: string;
  numericId: string;
  userName: string;
  emoji: string;
  label: string;
  timestamp: number;
}

export interface GiftBurst {
  id: string;
  giftId: string;
  giftName: string;
  giftImage?: string;
  quantity?: number;
  senderName: string;
  recipientName: string;
  receiverNumericId?: string;
  isLucky?: boolean;
  luckyRound?: LuckyBackupRoundResult;
  cost: number;
  sendToAll?: boolean;
  createdAt: number;
}

export type ClientToServerMessage =
  | {
      type: 'room:join';
      roomId: string;
      user: {
        id: string;
        numericId: string;
        name: string;
        avatarColor: string;
        photoURL?: string;
        frameId?: string;
        carId?: string;
        entryTagId?: string;
        vipLevel?: number;
        svipLevel?: number;
      };
    }
  | { type: 'room:leave'; roomId: string }
  | { type: 'profile:update'; user: { id: string; numericId: string; name: string; avatarColor: string; photoURL?: string } }
  | { type: 'chat:send'; roomId: string; messageId: string; text: string }
  | { type: 'game:event'; roomId: string; text: string }
  | { type: 'seat:take'; roomId: string; seatIndex: number }
  | { type: 'seat:requestSpeak'; roomId: string; seatIndex: number }
  | { type: 'seat:cancelRequest'; roomId: string }
  | { type: 'seat:leave'; roomId: string }
  | { type: 'seat:toggleMute'; roomId: string }
  | { type: 'seat:toggleHand'; roomId: string }
  | { type: 'seat:speaking'; roomId: string; isSpeaking: boolean }
  | { type: 'host:seatControl'; roomId: string; seatIndex: number; action: 'mute' | 'unmute' | 'lock' | 'unlock' | 'remove' }
  | { type: 'host:respondSpeakRequest'; roomId: string; requestId: string; action: 'approve' | 'reject' }
  | { type: 'host:inviteToSeat'; roomId: string; seatIndex: number; targetUserId: string }
  | { type: 'host:bulkSeats'; roomId: string; action: 'muteAll' | 'lockEmpty' | 'unlockAll' }
  | { type: 'host:setLayout'; roomId: string; maxSeats: 8 | 10 | 15 }
  | { type: 'host:setAnnouncement'; roomId: string; announcement: string; welcomeMessage: string }
  | { type: 'host:updateRoom'; roomId: string; patch: { title?: string; description?: string; category?: RoomCategory; announcement?: string; welcomeMessage?: string; chatEnabled?: boolean; giftsEnabled?: boolean; freeMic?: boolean } }
  | { type: 'host:setCover'; roomId: string; coverImage: string }
  | { type: 'host:setAdmin'; roomId: string; targetUserId: string; action: 'add' | 'remove' }
  | { type: 'host:banUser'; roomId: string; targetUserId: string; action: 'ban' | 'unban' }
  | { type: 'host:clearChat'; roomId: string }
  | { type: 'host:deleteRoom'; roomId: string }
  | { type: 'reaction:send'; roomId: string; emoji: string }
  | { type: 'gift:send'; roomId: string; giftId: string; recipientId?: string; recipientName: string; sendToAll?: boolean; quantity?: number }
  | { type: 'poll:create'; roomId: string; question: string; options: string[] }
  | { type: 'poll:vote'; roomId: string; pollId: string; optionId: string }
  | { type: 'dj:update'; roomId: string; patch: Partial<Pick<DjState, 'isPlaying' | 'trackId' | 'bpm' | 'volume'>> }
  | { type: 'dj:sfx'; roomId: string; sfxId: 'applause' | 'airhorn' | 'chime' | 'sparkle' }
  | { type: 'rtc:ready'; roomId: string }
  | { type: 'rtc:offer'; roomId: string; targetUserId: string; sdp: { type: RTCSdpType; sdp?: string } }
  | { type: 'rtc:answer'; roomId: string; targetUserId: string; sdp: { type: RTCSdpType; sdp?: string } }
  | { type: 'rtc:ice'; roomId: string; targetUserId: string; candidate: RTCIceCandidateInit }
  | { type: 'voice:pcm'; roomId: string; sampleRate: number; pcmBase64: string };

export type ServerToClientMessage =
  | { type: 'rooms:list'; rooms: PartyRoomSummary[]; schedule: ScheduledParty[]; notifications: NotificationItem[]; luckyGifts?: LuckyGiftItem[] }
  | { type: 'luckyGifts:sync'; luckyGifts: LuckyGiftItem[] }
  | { type: 'room:state'; room: PartyRoom }
  | { type: 'room:chat'; message: ChatMessage }
  | { type: 'room:chatCleared'; roomId: string }
  | { type: 'room:seats'; roomId: string; seats: StageSeat[]; maxSeats: 8 | 10 | 15; listeners: { id: string; numericId: string; name: string; avatarColor: string; photoURL?: string; frameId?: string; vipLevel?: number }[]; listenerCount: number }
  | { type: 'room:speakRequests'; roomId: string; requests: SeatSpeakRequest[] }
  | { type: 'room:requestRejected'; roomId: string; byName: string }
  | { type: 'room:arrival'; roomId: string; arrival: RoomArrivalBurst }
  | { type: 'room:seatInvite'; roomId: string; roomTitle: string; seatIndex: number; inviterName: string }
  | { type: 'room:meta'; roomId: string; announcement: string; welcomeMessage: string }
  | { type: 'room:settings'; roomId: string; title: string; description: string; category: RoomCategory; announcement: string; welcomeMessage: string; adminIds: string[]; bannedIds: string[]; chatEnabled: boolean; giftsEnabled: boolean; freeMic: boolean }
  | { type: 'room:cover'; roomId: string; coverImage: string }
  | { type: 'room:kicked'; roomId: string; reason: string }
  | { type: 'room:deleted'; roomId: string }
  | { type: 'room:reaction'; roomId: string; burst: ReactionBurst }
  | { type: 'room:gift'; roomId: string; burst: GiftBurst; totalGifts: number; message: ChatMessage; tx?: GiftTransaction; luckyRound?: LuckyBackupRoundResult }
  | { type: 'lucky:roundResult'; round: LuckyBackupRoundResult; wallet: { coins: number; beans: number; gems: number } }
  | { type: 'room:poll'; roomId: string; poll: RoomPoll | null }
  | { type: 'room:dj'; roomId: string; dj: DjState }
  | { type: 'room:sfx'; roomId: string; sfxId: 'applause' | 'airhorn' | 'chime' | 'sparkle'; byName: string }
  | { type: 'wallet:sync'; coins: number; beans: number; gems: number; error?: string }
  | { type: 'wallet:exchangeSettings'; settings: WalletExchangeSettings }
  | { type: 'entryItems:sync'; overrides: Record<string, EntryItemOverride> }
  | { type: 'storeItems:sync'; overrides: Record<string, StoreItemOverride> }
  | { type: 'themeItems:sync'; overrides: Record<string, ThemeItemOverride> }
  | { type: 'hiringBanner:sync'; hiringBanner: HiringBannerConfig }
  | { type: 'rtc:peerReady'; roomId: string; userId: string }
  | { type: 'rtc:offer'; roomId: string; fromUserId: string; sdp: { type: RTCSdpType; sdp?: string } }
  | { type: 'rtc:answer'; roomId: string; fromUserId: string; sdp: { type: RTCSdpType; sdp?: string } }
  | { type: 'rtc:ice'; roomId: string; fromUserId: string; candidate: RTCIceCandidateInit }
  | { type: 'voice:pcm'; roomId: string; fromUserId: string; sampleRate: number; pcmBase64: string }
  | { type: 'error'; message: string };

export type PaymentMethod = 'google_pay' | 'paytm';

export interface RechargePackage {
  id: string;
  amountInr: number;
  baseCoins: number;
  bonusCoins: number;
  totalCoins: number;
  vipLevel: number;
  vipLabel?: string;
  rewards: string[];
  rewardItemIds: string[];
  badge?: string;
}

export type PaymentOrderStatus = 'pending' | 'paid' | 'failed';

export interface PaymentOrder {
  orderId: string;
  receiptNumber: string | null;
  userId: string;
  numericId: string;
  userName: string;
  packageId: string;
  amountInr: number;
  baseCoins: number;
  bonusCoins: number;
  totalCoins: number;
  vipLevel: number;
  rewards: string[];
  rewardItemIds: string[];
  paymentMethod: PaymentMethod;
  status: PaymentOrderStatus;
  transactionRef: string | null;
  orderToken?: string;
  upiUrl?: string;
  merchantVpa?: string;
  gatewayMode: 'live_paytm' | 'upi_intent';
  failureReason?: string;
  createdAt: number;
  verifiedAt: number | null;
}

export interface PaymentReceipt {
  receiptNumber: string;
  orderId: string;
  userId: string;
  numericId: string;
  userName: string;
  paymentMethod: PaymentMethod;
  paymentMethodLabel: string;
  transactionRef: string;
  amountInr: number;
  baseCoins: number;
  bonusCoins: number;
  totalCoins: number;
  vipLevel: number;
  rewards: string[];
  status: 'paid';
  verifiedAt: number;
  createdAt: number;
}

export interface DailyLoginRewardItem {
  day: number;
  title: string;
  coins: number;
  rewardsText: string[];
  itemIds: string[];
  vipLevel?: number;
  svipLevel?: number;
  badge?: string;
}

export interface UserDailyLoginStatus {
  userId: string;
  claimedDays: number[]; // [1, 2, ...]
  lastClaimTimestamp: number;
  totalClaimsCount: number;
  cycleCount: number;
}

export type WalletExchangeDirection = 'coins_to_diamonds' | 'diamonds_to_coins';

export interface WalletExchangeSettings {
  enabled: boolean;
  allowCoinsToDiamonds: boolean;
  allowDiamondsToCoins: boolean;
  coinsPerDiamond: number;
  coinsReceivedPerDiamond: number;
  minCoins: number;
  minDiamonds: number;
  maxCoins: number;
  maxDiamonds: number;
  restrictedMode: boolean;
  allowedUserIds: string[];
  blockedUserIds: string[];
  updatedAt: number;
  updatedBy?: string;
}

export interface WalletExchangeTransaction {
  txId: string;
  idempotencyKey: string;
  userId: string;
  numericId?: string;
  userName: string;
  direction: WalletExchangeDirection;
  fromAmount: number;
  toAmount: number;
  rateLabel: string;
  coinsBefore: number;
  coinsAfter: number;
  diamondsBefore: number;
  diamondsAfter: number;
  status: 'completed';
  timestamp: number;
}

export interface WalletExchangePayload {
  wallet: { coins: number; beans: number; gems: number };
  settings: WalletExchangeSettings;
  history: WalletExchangeTransaction[];
  allHistory?: WalletExchangeTransaction[];
  canManage: boolean;
  userCanExchange: boolean;
  blockReason?: string;
}

export type EntryAnimationType =
  | 'sweep-right'
  | 'nitro-zoom'
  | 'lion-roar'
  | 'wing-soar'
  | 'diamond-shatter'
  | 'portal-spin'
  | 'lightning-strike'
  | 'fire-burst'
  | 'imperial-rise'
  | 'galaxy-warp';

export type EntryItemCategory =
  | 'Supercars'
  | 'Lions & Beasts'
  | 'Dragons & Phoenix'
  | 'Air & Sea'
  | 'Mythic'
  | 'Entry Tags';

export type EntryRarity = 'VIP' | 'Luxury' | 'Royal' | 'Mythic';

export interface EntryItemOverride {
  priceCoins?: number;
  available?: boolean;
  updatedAt: number;
  updatedBy?: string;
}

export interface StoreItemOverride {
  cost?: number;
  currency?: 'coins' | 'gems';
  available?: boolean;
  updatedAt: number;
  updatedBy?: string;
}

export interface PremiumEntryItem {
  id: string;
  name: string;
  category: EntryItemCategory;
  rarity: EntryRarity;
  image: string;
  imageFilter: string;
  animationType: EntryAnimationType;
  animationLabel: string;
  defaultPriceCoins: number;
  accent: string;
  glowColor: string;
  description: string;
}

export type ThemeCollection =
  | 'Royal Gold'
  | 'Diamond & Silver'
  | 'Amethyst Neon'
  | 'Crimson & Emerald'
  | 'Celestial Aurora';

export type ThemeBorderStyle =
  | 'gold-3d'
  | 'silver-3d'
  | 'diamond-prism'
  | 'neon-gold'
  | 'platinum-crown';

export type ThemeEffectStyle =
  | 'diamond-shimmer'
  | 'stardust-rise'
  | 'neon-aurora'
  | 'royal-embers'
  | 'crystal-prism';

export interface ThemeItemOverride {
  priceCoins?: number;
  available?: boolean;
  updatedAt: number;
  updatedBy?: string;
}

export interface PremiumThemeItem {
  id: string;
  name: string;
  collection: ThemeCollection;
  rarity: EntryRarity;
  image: string;
  imageFilter: string;
  gradientOverlay: string;
  borderStyle: ThemeBorderStyle;
  effectStyle: ThemeEffectStyle;
  borderHex: string;
  secondaryBorderHex: string;
  glowRgba: string;
  accent: string;
  particleHex: string;
  defaultPriceCoins: number;
  description: string;
}

