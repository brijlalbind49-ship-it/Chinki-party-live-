import express from 'express';
import cookieParser from 'cookie-parser';
import { createServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import {
  SESSION_COOKIE_NAME,
  STATE_COOKIE_NAME,
  consumeOAuthState,
  createOAuthState,
  createPhoneOtp,
  deleteAuthSession,
  getAuthSession,
  getRedirectUri,
  isAllowedRequestOrigin,
  normalizePhoneNumber,
  renderOAuthCallbackHtml,
  saveAuthSession,
  verifyPhoneOtp,
  type AuthMethod,
  type OAuthProviderId,
} from './server/oauthAuth.ts';
import type {
  AgencyApplication,
  AuthProviderMethod,
  ChatMessage,
  ClientToServerMessage,
  CpPartner,
  DailyLoginRewardItem,
  DirectoryUser,
  DjState,
  DjTrackId,
  EntryItemOverride,
  FamilyGroup,
  GiftTransaction,
  HiringBannerConfig,
  InventoryItemRecord,
  InventorySource,
  LuckyBackupRoundResult,
  LuckyBackupTier,
  LuckyGiftItem,
  ModerationReport,
  NotificationItem,
  PartyRoom,
  PartyRoomSummary,
  PaymentMethod,
  PaymentOrder,
  PaymentReceipt,
  ProfileVisitor,
  ReactionRecord,
  RechargePackage,
  RoomArrivalBurst,
  RoomCategory,
  RoomPoll,
  ScheduledParty,
  SeatSpeakRequest,
  ServerToClientMessage,
  StageSeat,
  StoreCategory,
  StoreItem,
  StoreItemOverride,
  SvipTier,
  ThemeItemOverride,
  UserDailyLoginStatus,
  WalletExchangeDirection,
  WalletExchangeSettings,
  WalletExchangeTransaction,
} from './src/types.ts';
import {
  PREMIUM_ENTRY_ITEMS,
  findPremiumEntryById,
  resolveEntryItemState,
} from './src/lib/entryItems.ts';
import {
  PREMIUM_THEME_ITEMS,
  findPremiumThemeById,
  resolveThemeItemState,
} from './src/lib/themeItems.ts';
import {
  ROOM_GAMES,
  MIN_GAME_ENTRY_COINS,
  computeSkillRewardCoins,
  type RoomGameHistoryEntry,
  type RoomGameId,
} from './src/lib/roomGames.ts';

const LUCKY_BACKUP_TIERS: LuckyBackupTier[] = [
  { id: 'tier-0', label: 'No Return (Loss)', backupPercent: 0, chancePercent: 35, minRoll: 0, maxRoll: 3499, tone: 'loss' },
  { id: 'tier-25', label: 'Small Backup', backupPercent: 25, chancePercent: 25, minRoll: 3500, maxRoll: 5999, tone: 'partial' },
  { id: 'tier-50', label: 'Half Backup', backupPercent: 50, chancePercent: 20, minRoll: 6000, maxRoll: 7999, tone: 'partial' },
  { id: 'tier-90', label: 'High Backup', backupPercent: 90, chancePercent: 12, minRoll: 8000, maxRoll: 9199, tone: 'high' },
  { id: 'tier-140', label: 'Lucky Bonus', backupPercent: 140, chancePercent: 6, minRoll: 9200, maxRoll: 9799, tone: 'profit' },
  { id: 'tier-250', label: 'Mega Jackpot', backupPercent: 250, chancePercent: 2, minRoll: 9800, maxRoll: 9999, tone: 'profit' },
];

function evaluateLuckyBackupRound(params: {
  roomId: string;
  senderId: string;
  senderName: string;
  giftId: string;
  giftName: string;
  quantity: number;
  spentCoins: number;
}): LuckyBackupRoundResult {
  const rollNumber = crypto.randomInt(0, 10000);
  const tier =
    LUCKY_BACKUP_TIERS.find((t) => rollNumber >= t.minRoll && rollNumber <= t.maxRoll) ??
    LUCKY_BACKUP_TIERS[0];
  const rewardCoins = Math.floor((params.spentCoins * tier.backupPercent) / 100);
  const netCoins = rewardCoins - params.spentCoins;
  return {
    roundId: `lkr-${crypto.randomUUID()}`,
    roomId: params.roomId,
    senderId: params.senderId,
    senderName: params.senderName,
    giftId: params.giftId,
    giftName: params.giftName,
    quantity: params.quantity,
    spentCoins: params.spentCoins,
    rollNumber,
    rollOutOf: 10000,
    tierLabel: tier.label,
    backupPercent: tier.backupPercent,
    rewardCoins,
    netCoins,
    timestamp: Date.now(),
  };
}

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'party-state.json');

const PAYMENT_SIGNING_SECRET =
  process.env.PAYMENT_SIGNING_SECRET || crypto.randomBytes(32).toString('hex');

const SERVER_RECHARGE_PACKAGES: RechargePackage[] = [
  {
    id: 'pkg-100',
    amountInr: 100,
    baseCoins: 10000,
    bonusCoins: 0,
    totalCoins: 10000,
    vipLevel: 0,
    rewards: [],
    rewardItemIds: [],
  },
  {
    id: 'pkg-200',
    amountInr: 200,
    baseCoins: 20000,
    bonusCoins: 0,
    totalCoins: 20000,
    vipLevel: 0,
    rewards: [],
    rewardItemIds: [],
  },
  {
    id: 'pkg-300',
    amountInr: 300,
    baseCoins: 30000,
    bonusCoins: 0,
    totalCoins: 30000,
    vipLevel: 0,
    rewards: [],
    rewardItemIds: [],
  },
  {
    id: 'pkg-500',
    amountInr: 500,
    baseCoins: 50000,
    bonusCoins: 250,
    totalCoins: 50250,
    vipLevel: 1,
    vipLabel: 'VIP 1',
    rewards: ['Welcome Frame', 'Car Entry'],
    rewardItemIds: ['frame-welcome', 'car-vip-entry'],
    badge: 'VIP 1 + Bonus',
  },
  {
    id: 'pkg-1000',
    amountInr: 1000,
    baseCoins: 100000,
    bonusCoins: 5000,
    totalCoins: 105000,
    vipLevel: 2,
    vipLabel: 'VIP 2',
    rewards: ['Dragon Frame', 'Lion Entry'],
    rewardItemIds: ['frame-dragon', 'entry-lion'],
    badge: 'VIP 2 + Best Value',
  },
];

const SERVER_DAILY_LOGIN_REWARDS: DailyLoginRewardItem[] = [
  { day: 1, title: 'Day 1', coins: 100, rewardsText: ['100 Coins', 'Frame Entry'], itemIds: ['frame-welcome'], badge: 'Day 1' },
  { day: 2, title: 'Day 2', coins: 200, rewardsText: ['200 Coins', 'Special Frame'], itemIds: ['frame-blue-aurora'], badge: 'Day 2' },
  { day: 3, title: 'Day 3', coins: 400, rewardsText: ['400 Coins', 'Premium Frame'], itemIds: ['frame-royal-gold'], badge: 'Day 3' },
  { day: 4, title: 'Day 4', coins: 600, rewardsText: ['600 Coins', 'VIP 1 Pass'], itemIds: ['frame-welcome', 'car-vip-entry'], vipLevel: 1, badge: 'Day 4 · VIP 1' },
  { day: 5, title: 'Day 5', coins: 800, rewardsText: ['800 Coins', 'VIP 2 Pass', 'Car Entry'], itemIds: ['frame-dragon', 'entry-lion'], vipLevel: 2, badge: 'Day 5 · VIP 2' },
  { day: 6, title: 'Day 6', coins: 1000, rewardsText: ['1,000 Coins', 'SVIP Pass'], itemIds: [], svipLevel: 1, badge: 'Day 6 · SVIP' },
  { day: 7, title: 'Day 7', coins: 1200, rewardsText: ['1,200 Coins', 'SVIP 2 Pass', 'Lion Entry', 'Special Frame'], itemIds: ['entry-lion', 'frame-royal-gold'], svipLevel: 2, badge: 'Day 7 · GRAND' },
];

const VIP_PASS_DURATION_MS = 30 * 24 * 60 * 60 * 1000;

const SERVER_STORE_ITEMS: StoreItem[] = [
  { id: 'car-blue-pegasus', name: 'Sapphire GT Entry', category: 'Car Entry', currency: 'coins', cost: 260, accent: '#38BDF8', description: 'Blue fantasy car banner sweeps across the stage when entering.', previewLabel: 'ARRIVED · SAPPHIRE GT' },
  { id: 'car-gold-phantom', name: 'Royal Gold Phantom', category: 'Car Entry', currency: 'gems', cost: 24, accent: '#F6D57A', description: 'Luxury matte black & gold entrance banner.', previewLabel: 'ARRIVED · GOLD PHANTOM' },
  { id: 'frame-manager', name: 'MANAGER', category: 'Frame', currency: 'coins', cost: 800000, accent: '#FDE047', description: 'Gold Royal 3D animated frame with sovereign crown, golden phoenix wings, neon gold aura & MANAGER ribbon.', previewLabel: 'MANAGER', ringClass: 'ring-[3px] ring-[#FDE047] shadow-[0_0_26px_rgba(250,204,21,0.78)]' },
  { id: 'frame-official', name: 'OFFICIAL', category: 'Frame', currency: 'coins', cost: 700000, accent: '#7DD3FC', description: 'Ice Blue Diamond 3D animated frame with glacial crown, diamond wings, cyan neon border & OFFICIAL ribbon.', previewLabel: 'OFFICIAL', ringClass: 'ring-[3px] ring-[#7DD3FC] shadow-[0_0_26px_rgba(56,189,248,0.82)]' },
  { id: 'frame-super-admin', name: 'SUPER ADMIN', category: 'Frame', currency: 'coins', cost: 600000, accent: '#F87171', description: 'Red Gold Royal 3D animated frame with crimson dragon crown, armored wings, red-gold neon glow & SUPER ADMIN ribbon.', previewLabel: 'SUPER ADMIN', ringClass: 'ring-[3px] ring-[#EF4444] shadow-[0_0_28px_rgba(239,68,68,0.8)]' },
  { id: 'frame-admin', name: 'ADMIN', category: 'Frame', currency: 'coins', cost: 500000, accent: '#C084FC', description: 'Purple Diamond 3D animated frame with amethyst crown, crystal wings, neon violet border & ADMIN ribbon.', previewLabel: 'ADMIN', ringClass: 'ring-[3px] ring-[#C084FC] shadow-[0_0_26px_rgba(168,85,247,0.82)]' },
  { id: 'frame-cs', name: 'CS', category: 'Frame', currency: 'coins', cost: 400000, accent: '#93C5FD', description: 'Silver Blue 3D animated frame with chrome star crown, sapphire wings, electric blue neon rim & CS ribbon.', previewLabel: 'CS', ringClass: 'ring-[3px] ring-[#60A5FA] shadow-[0_0_24px_rgba(59,130,246,0.8)]' },
  { id: 'frame-cs-support', name: 'CS Customer Support', category: 'Frame', currency: 'coins', cost: 400000, accent: '#60A5FA', description: 'Royal Blue & 3D Golden frame with big CS crest, Royal Crown, sparkling diamonds & CUSTOMER SUPPORT ribbon.', previewLabel: 'CS · CUSTOMER SUPPORT', ringClass: 'ring-[3px] ring-[#3B82F6] shadow-[0_0_28px_rgba(37,99,235,0.85)]' },
  { id: 'frame-bd', name: 'BD', category: 'Frame', currency: 'coins', cost: 300000, accent: '#34D399', description: 'Emerald Green Gold 3D animated frame with imperial crown, emerald laurel wings, neon green glow & BD ribbon.', previewLabel: 'BD', ringClass: 'ring-[3px] ring-[#34D399] shadow-[0_0_24px_rgba(16,185,129,0.8)]' },
  { id: 'frame-royal-gold', name: 'Royal Gold Frame', category: 'Frame', currency: 'coins', cost: 120, accent: '#F6D57A', description: 'Glowing 24k gold ring around your avatar.', previewLabel: 'Avatar Ring', ringClass: 'ring-[3px] ring-[#F6D57A] shadow-[0_0_22px_rgba(246,213,122,0.75)]' },
  { id: 'frame-blue-aurora', name: 'Aurora Sapphire Frame', category: 'Frame', currency: 'coins', cost: 150, accent: '#38BDF8', description: 'Celestial blue fantasy halo for stage seats.', previewLabel: 'Avatar Ring', ringClass: 'ring-[3px] ring-[#38BDF8] shadow-[0_0_24px_rgba(56,189,248,0.75)]' },
  { id: 'frame-level-10', name: 'Starlight Tier Frame', category: 'Frame', currency: 'coins', cost: 90, accent: '#60A5FA', description: 'Level 10 cosmetic reward frame.', previewLabel: 'Lv.10 Reward', ringClass: 'ring-[3px] ring-[#60A5FA] shadow-[0_0_20px_rgba(96,165,250,0.7)]', requiredLevel: 10 },
  { id: 'theme-blue-nebula', name: 'Blue Nebula Theme', category: 'Theme', currency: 'coins', cost: 180, accent: '#38BDF8', description: 'Deep sapphire starfield backdrop for your room.', previewLabel: 'Room Theme' },
  { id: 'special-id-888', name: 'Golden Short ID 888', category: 'Special ID', currency: 'gems', cost: 40, accent: '#FDE047', description: 'Showcase prestige flair beside your numeric ID.', previewLabel: 'ID ★ 888' },
  { id: 'room-id-777', name: 'Royal Room ID 777', category: 'Room Special ID', currency: 'gems', cost: 35, accent: '#F6D57A', description: 'Special emblem for your hosted party rooms.', previewLabel: 'ROOM ★ 777' },
  { id: 'card-midnight-velvet', name: 'Midnight Velvet Card', category: 'Profile Card', currency: 'coins', cost: 140, accent: '#818CF8', description: 'Custom sapphire gradient profile header card.', previewLabel: 'Profile Card' },
  { id: 'mic-blue-wave', name: 'Celestial Mic Aura', category: 'Mic Voice', currency: 'coins', cost: 110, accent: '#38BDF8', description: 'Glowing animated wave ring while speaking.', previewLabel: 'Mic Voice Wave' },
  // Royal 3D Entry Tags
  { id: 'tag-manager', name: 'Manager Tag', category: 'Entry Tag', currency: 'coins', cost: 350, accent: '#FDE047', description: 'Royal Gold Crown 3D entry tag with sovereign crest and golden shimmer.', previewLabel: 'MANAGER' },
  { id: 'tag-official', name: 'Official Tag', category: 'Entry Tag', currency: 'coins', cost: 300, accent: '#38BDF8', description: 'Diamond Blue 3D entry tag with ice crystal wings and diamond sparkle.', previewLabel: 'OFFICIAL' },
  { id: 'tag-super-admin', name: 'Super Admin Tag', category: 'Entry Tag', currency: 'coins', cost: 280, accent: '#F97316', description: 'Golden Royal Crown 3D entry tag with fiery gold bevel and crimson crest.', previewLabel: 'SUPER ADMIN' },
  { id: 'tag-admin', name: 'Admin Tag', category: 'Entry Tag', currency: 'coins', cost: 250, accent: '#E2E8F0', description: 'Silver Elite 3D entry tag with polished platinum shield and metallic sheen.', previewLabel: 'ADMIN' },
  { id: 'tag-cs', name: 'CS Tag', category: 'Entry Tag', currency: 'coins', cost: 200, accent: '#10B981', description: 'Emerald Green 3D entry tag with radiant jade jewel and neon emerald glow.', previewLabel: 'CS' },
  { id: 'tag-customer-support', name: 'Customer Support Tag', category: 'Entry Tag', currency: 'coins', cost: 200, accent: '#FBBF24', description: 'Premium Gold 3D entry tag with amber star and embossed support emblem.', previewLabel: 'CUSTOMER SUPPORT' },
  { id: 'tag-bd', name: 'BD Tag', category: 'Entry Tag', currency: 'coins', cost: 180, accent: '#A855F7', description: 'Royal Purple 3D entry tag with amethyst lightning and imperial aura.', previewLabel: 'BD' },
  { id: 'tag-agency', name: 'Agency Tag', category: 'Entry Tag', currency: 'coins', cost: 150, accent: '#CD7F32', description: 'Royal Bronze 3D entry tag with classic guild pillar and polished bronze bevel.', previewLabel: 'AGENCY' },
  { id: 'tag-vip-entry', name: 'VIP Star Entry Tag', category: 'Entry Tag', currency: 'coins', cost: 100, accent: '#F59E0B', description: 'Golden entrance nameplate shown in room chat.', previewLabel: '[VIP STAR]' },
  { id: 'ring-sapphire-band', name: 'Sapphire Promise Ring', category: 'Ring', currency: 'gems', cost: 18, accent: '#38BDF8', description: 'Shining ring emblem for CP & Best Friends.', previewLabel: 'Ring Emblem' },
  { id: 'bubble-aurora-chat', name: 'Aurora Chat Bubble', category: 'Bubble', currency: 'coins', cost: 130, accent: '#60A5FA', description: 'Sapphire-gold bordered chat messages in rooms.', previewLabel: 'Hello Party!' },
  { id: 'frame-welcome', name: 'Welcome Frame', category: 'Frame', currency: 'coins', cost: 0, accent: '#FDE047', description: 'VIP 1 Recharge Store exclusive golden welcome avatar ring.', previewLabel: 'VIP 1 · Welcome Frame', ringClass: 'ring-[3px] ring-[#FDE047] shadow-[0_0_24px_rgba(253,224,71,0.8)]', vipRewardOnly: true },
  { id: 'car-vip-entry', name: 'Car Entry', category: 'Car Entry', currency: 'coins', cost: 0, accent: '#F59E0B', description: 'VIP 1 Recharge Store exclusive VIP Car Entrance effect.', previewLabel: 'ARRIVED · VIP CAR ENTRY', vipRewardOnly: true },
  { id: 'frame-dragon', name: 'Dragon Frame', category: 'Frame', currency: 'coins', cost: 0, accent: '#F97316', description: 'VIP 2 Recharge Store exclusive royal dragon flame avatar ring.', previewLabel: 'VIP 2 · Dragon Frame', ringClass: 'ring-[3px] ring-[#F97316] shadow-[0_0_26px_rgba(249,115,22,0.85)]', vipRewardOnly: true },
  { id: 'entry-lion', name: 'Lion Entry', category: 'Car Entry', currency: 'coins', cost: 0, accent: '#FACC15', description: 'VIP 2 Recharge Store exclusive Royal Lion Entrance effect.', previewLabel: 'ARRIVED · ROYAL LION ENTRY', vipRewardOnly: true },
];

const SERVER_SVIP_TIERS: SvipTier[] = [
  { level: 1, name: 'SVIP 1 · Sapphire Gold', costCoins: 200, costGems: 0, bonusGems: 10, accent: '#38BDF8', perks: ['SVIP 1 profile crown', '+10 bonus Gems', '+10% room XP'] },
  { level: 2, name: 'SVIP 2 · Royal Gold', costCoins: 500, costGems: 0, bonusGems: 25, accent: '#F6D57A', perks: ['Priority stage seat flair', '+25 bonus Gems', 'Custom gold name aura'] },
  { level: 3, name: 'SVIP 3 · Imperial Crown', costCoins: 0, costGems: 40, bonusGems: 0, accent: '#FDE399', perks: ['Imperial badge everywhere', 'Exclusive SVIP gifts', 'Highlighted chat messages'] },
  { level: 4, name: 'SVIP 4 · Black Diamond', costCoins: 0, costGems: 80, bonusGems: 0, accent: '#60A5FA', perks: ['Diamond-blue stage halo', 'Priority agency support', 'Prestige Hall rank'] },
  { level: 5, name: 'SVIP 5 · Sovereign Legend', costCoins: 0, costGems: 150, bonusGems: 0, accent: '#F43F5E', perks: ['Sovereign legend title', 'Max prestige glow', 'Permanent founder badge'] },
];

const SERVER_LEVEL_FRAME_REWARDS: Record<number, { itemId: string; coinBonus: number; title: string }> = {
  1: { itemId: '', coinBonus: 50, title: 'Starlight Starter' },
  11: { itemId: 'frame-level-10', coinBonus: 120, title: 'Silver Melody' },
  26: { itemId: 'frame-royal-gold', coinBonus: 250, title: 'Golden Voice' },
  46: { itemId: 'frame-blue-aurora', coinBonus: 400, title: 'Sapphire Host' },
  66: { itemId: 'tag-vip-entry', coinBonus: 600, title: 'Imperial Patron' },
  86: { itemId: 'dynamic-gold-stars', coinBonus: 1000, title: 'Sovereign Legend' },
};

function computeOrderSignature(params: {
  orderId: string;
  userId: string;
  packageId: string;
  amountInr: number;
  paymentMethod: PaymentMethod;
}): string {
  const payload = `${params.orderId}|${params.userId}|${params.packageId}|${params.amountInr}|${params.paymentMethod}`;
  return crypto.createHmac('sha256', PAYMENT_SIGNING_SECRET).update(payload).digest('hex');
}

function verifyOrderSignature(order: PaymentOrder, providedToken: string): boolean {
  if (!providedToken || typeof providedToken !== 'string') return false;
  const expected = computeOrderSignature({
    orderId: order.orderId,
    userId: order.userId,
    packageId: order.packageId,
    amountInr: order.amountInr,
    paymentMethod: order.paymentMethod,
  });
  const bufA = Buffer.from(expected, 'utf8');
  const bufB = Buffer.from(providedToken.trim(), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function isLivePaytmConfigured(): boolean {
  return Boolean(process.env.PAYTM_MERCHANT_ID?.trim() && process.env.PAYTM_MERCHANT_KEY?.trim());
}

function buildGatewayUpiUrl(params: {
  paymentMethod: PaymentMethod;
  orderId: string;
  amountInr: number;
  packageLabel: string;
}): { upiUrl: string; merchantVpa: string } {
  const merchantVpa = process.env.UPI_MERCHANT_VPA?.trim() || 'chinkipartylive@upi';
  const merchantName = process.env.UPI_MERCHANT_NAME?.trim() || 'Chinki Party Live';
  const gpayMerchantCode = process.env.GOOGLE_PAY_MERCHANT_ID?.trim();
  const q = new URLSearchParams({
    pa: merchantVpa,
    pn: merchantName,
    tr: params.orderId,
    tn: `Chinki Party Live ${params.packageLabel}`,
    am: params.amountInr.toFixed(2),
    cu: 'INR',
  });
  if (params.paymentMethod === 'google_pay' && gpayMerchantCode) {
    q.set('mc', gpayMerchantCode);
  }
  const scheme = params.paymentMethod === 'google_pay' ? 'tez://upi/pay' : 'paytmmp://pay';
  return {
    upiUrl: `${scheme}?${q.toString()}`,
    merchantVpa,
  };
}

function buildPaymentReceipt(order: PaymentOrder): PaymentReceipt {
  return {
    receiptNumber: order.receiptNumber || `RCP-${order.orderId}`,
    orderId: order.orderId,
    userId: order.userId,
    numericId: order.numericId,
    userName: order.userName,
    paymentMethod: order.paymentMethod,
    paymentMethodLabel: order.paymentMethod === 'google_pay' ? 'Google Pay (UPI)' : 'Paytm (UPI / Wallet)',
    transactionRef: order.transactionRef || '',
    amountInr: order.amountInr,
    baseCoins: order.baseCoins,
    bonusCoins: order.bonusCoins,
    totalCoins: order.totalCoins,
    vipLevel: order.vipLevel,
    rewards: order.rewards,
    status: 'paid',
    verifiedAt: order.verifiedAt || order.createdAt,
    createdAt: order.createdAt,
  };
}

const LEGACY_DEMO_ROOM_IDS = new Set([
  'chinki-birthday-bash',
  'bollywood-acoustic-night',
  'midnight-chai-lofi',
  'retro-karaoke-lounge',
]);

const LEGACY_DEMO_SCHEDULE_IDS = new Set(['sched-1', 'sched-2', 'sched-3']);

const ALLOWED_CATEGORIES: RoomCategory[] = ['Celebration', 'Music', 'Chill', 'Karaoke', 'Games'];
const ALLOWED_TRACKS: DjTrackId[] = ['dholak', 'lofi', 'house', 'acoustic'];
const ALLOWED_SFX = new Set(['applause', 'airhorn', 'chime', 'sparkle']);
const ALLOWED_EMOJI_LABELS: Record<string, string> = {
  '👋': 'Welcome',
  '❤️': 'Love',
  '😘': 'Kiss',
  '😂': 'Laugh',
  '😭': 'Cry',
  '😡': 'Angry',
  '👏': 'Clap',
  '👍': 'Like',
  '👎': 'Dislike',
  '🤣': 'Funny',
  '🎉': 'Party',
  '🔥': 'Fire',
  '🎵': 'Music',
  '👑': 'Crown',
  '✨': 'Sparkle',
  '🌹': 'Rose',
};
const ALLOWED_EMOJIS = new Set(Object.keys(ALLOWED_EMOJI_LABELS));
const reactionRateLimits = new Map<string, number[]>();

// Strictly Normal Gifts ONLY (Lucky Gifts live in persisted.luckyGifts collection)
const GIFTS: Record<string, { name: string; cost: number; image?: string }> = {
  'gold-rose': { name: 'Gold Rose', cost: 10, image: '/src/assets/images/gift_3d_rose_1798386026362.jpg' },
  sparkler: { name: 'Gold Sparkler', cost: 15, image: '/src/assets/images/gold_gift_showcase_1798375736754.jpg' },
  'singing-trophy': { name: 'Star Trophy', cost: 50, image: '/src/assets/images/gift_3d_trophy_1798386029229.jpg' },
  'heart-glow': { name: 'Sapphire Heart', cost: 20, image: '/src/assets/images/gift_3d_ring_1798386026680.jpg' },
  confetti: { name: 'Confetti Box', cost: 25, image: '/src/assets/images/gold_gift_showcase_1798375736754.jpg' },
  music: { name: 'Golden Mic', cost: 50, image: '/src/assets/images/gift_3d_trophy_1798386029229.jpg' },
  'royal-car': { name: 'Gold Roadster', cost: 220, image: '/src/assets/images/gift_3d_car_1798386027441.jpg' },
  crown: { name: 'Royal Crown', cost: 250, image: '/src/assets/images/gift_3d_crown_1798386023927.jpg' },
  'custom-sig': { name: 'Custom Crest', cost: 120, image: '/src/assets/images/gift_3d_crown_1798386023927.jpg' },
  'custom-mic': { name: 'Signature Mic', cost: 150, image: '/src/assets/images/gift_3d_trophy_1798386029229.jpg' },
  'custom-car': { name: 'Nameplate GT', cost: 280, image: '/src/assets/images/gift_3d_car_1798386027441.jpg' },
  'custom-rose': { name: 'Eternal Rose', cost: 90, image: '/src/assets/images/gift_3d_rose_1798386026362.jpg' },
  cake: { name: 'Golden Cake', cost: 100, image: '/src/assets/images/gold_gift_showcase_1798375736754.jpg' },
  'friend-rose': { name: 'Bestie Rose', cost: 15, image: '/src/assets/images/gift_3d_rose_1798386026362.jpg' },
  'friend-mic': { name: 'Duet Mic', cost: 45, image: '/src/assets/images/gift_3d_trophy_1798386029229.jpg' },
  flame: { name: 'Encore Flame', cost: 150, image: '/src/assets/images/gold_gift_showcase_1798375736754.jpg' },
  'friend-ring': { name: 'Bond Ring', cost: 110, image: '/src/assets/images/gift_3d_ring_1798386026680.jpg' },
  'cp-ring': { name: 'Promise Ring', cost: 180, image: '/src/assets/images/gift_3d_ring_1798386026680.jpg' },
  'cp-rose': { name: 'Twin Gold Rose', cost: 95, image: '/src/assets/images/gift_3d_rose_1798386026362.jpg' },
  'cp-crown': { name: 'Couple Crown', cost: 260, image: '/src/assets/images/gift_3d_crown_1798386023927.jpg' },
  'cp-car': { name: 'Love Roadster', cost: 350, image: '/src/assets/images/gift_3d_car_1798386027441.jpg' },
  'diamond-castle': { name: 'Sapphire Ring', cost: 400, image: '/src/assets/images/gift_3d_ring_1798386026680.jpg' },
  'svip-gt': { name: 'Imperial GT', cost: 500, image: '/src/assets/images/gift_3d_car_1798386027441.jpg' },
  'svip-trophy': { name: 'Legend Cup', cost: 600, image: '/src/assets/images/gift_3d_trophy_1798386029229.jpg' },
  'bag-rose': { name: 'Welcome Rose', cost: 0, image: '/src/assets/images/gift_3d_rose_1798386026362.jpg' },
};

function createDefaultLuckyGifts(): LuckyGiftItem[] {
  return [
    {
      id: 'lucky-sunglasses',
      name: 'Sunglasses',
      coinPrice: 25,
      image: '/src/assets/images/lucky_sunglasses_1798389779169.jpg',
      createdAt: 1735200001000,
    },
    {
      id: 'lucky-camera',
      name: 'Camera',
      coinPrice: 60,
      image: '/src/assets/images/lucky_camera_1798389780879.jpg',
      createdAt: 1735200002000,
    },
    {
      id: 'lucky-cricket-racket',
      name: 'Cricket Racket',
      coinPrice: 80,
      image: '/src/assets/images/lucky_cricket_racket_1798389781457.jpg',
      createdAt: 1735200003000,
    },
    {
      id: 'lucky-star-jar',
      name: 'Star Jar',
      coinPrice: 45,
      image: '/src/assets/images/lucky_star_jar_1798389782932.jpg',
      createdAt: 1735200004000,
    },
    {
      id: 'lucky-roses',
      name: 'Roses',
      coinPrice: 15,
      image: '/src/assets/images/gift_3d_rose_1798386026362.jpg',
      createdAt: 1735200005000,
    },
    {
      id: 'lucky-perfume',
      name: 'Perfume',
      coinPrice: 120,
      image: '/src/assets/images/lucky_perfume_1798389781507.jpg',
      createdAt: 1735200006000,
    },
    {
      id: 'lucky-cola',
      name: 'Cola',
      coinPrice: 10,
      image: '/src/assets/images/lucky_cola.svg',
      createdAt: 1735200007000,
    },
    {
      id: 'lucky-popcorn',
      name: 'Popcorn',
      coinPrice: 20,
      image: '/src/assets/images/lucky_popcorn_1798389782061.jpg',
      createdAt: 1735200008000,
    },
  ];
}

const COVER_IMAGES = [
  '/src/assets/images/room_blue_fantasy_1798378528644.jpg',
  '/src/assets/images/gold_banner_welcome_1798375737343.jpg',
  '/src/assets/images/gold_banner_sing_1798375740013.jpg',
  '/src/assets/images/profile_cover_royal_1798378528263.jpg',
  '/src/assets/images/room_birthday_bash_1798375089448.jpg',
  '/src/assets/images/room_acoustic_night_1798375088862.jpg',
  '/src/assets/images/room_chai_lofi_1798375089356.jpg',
  '/src/assets/images/room_retro_karaoke_1798375089825.jpg',
  '/src/assets/images/hero_party_stage_1798375089490.jpg',
];

interface ServerWallet {
  coins: number;
  beans: number;
  gems: number;
}

interface PersistedRoom {
  id: string;
  numericId: string;
  title: string;
  description: string;
  announcement: string;
  welcomeMessage: string;
  category: RoomCategory;
  ownerUserId: string;
  isActive: boolean;
  hostId: string;
  hostNumericId: string;
  hostName: string;
  hostColor: string;
  hostPhotoURL?: string;
  coverImage: string;
  createdAt: number;
  totalGifts: number;
  maxSeats: 8 | 10 | 15;
  lockedSeatIndices?: number[];
  followers: string[];
  adminIds?: string[];
  bannedIds?: string[];
  chatEnabled?: boolean;
  giftsEnabled?: boolean;
  freeMic?: boolean;
  messages: ChatMessage[];
  poll: RoomPoll | null;
  dj: DjState;
}

interface PersistedState {
  rooms: PersistedRoom[];
  schedule: ScheduledParty[];
  notifications: NotificationItem[];
  reports: ModerationReport[];
  users: DirectoryUser[];
  visitors: Record<string, ProfileVisitor[]>;
  families: FamilyGroup[];
  agencies: AgencyApplication[];
  cpPairs: Record<string, CpPartner>;
  wallets: Record<string, ServerWallet>;
  giftHistory: GiftTransaction[];
  luckyGifts: LuckyGiftItem[];
  hiringBanner: HiringBannerConfig;
  luckyRounds?: LuckyBackupRoundResult[];
  claimedRewards?: Record<string, string[]>;
  reactionLog?: ReactionRecord[];
  paymentOrders?: PaymentOrder[];
  usedTransactionRefs?: string[];
  userUnlocks?: Record<string, { vipLevel: number; ownedItems: string[] }>;
  userInventory?: Record<string, InventoryItemRecord[]>;
  userEquipped?: Record<string, Partial<Record<StoreCategory | 'VIP' | 'Gift', string>>>;
  dailyLogins?: Record<string, UserDailyLoginStatus>;
  walletExchangeSettings?: WalletExchangeSettings;
  walletExchangeHistory?: WalletExchangeTransaction[];
  walletExchangeIdempotency?: Record<string, string>;
  entryItemOverrides?: Record<string, EntryItemOverride>;
  storeItemOverrides?: Record<string, StoreItemOverride>;
  themeItemOverrides?: Record<string, ThemeItemOverride>;
  activeGameSessions?: Record<string, ActiveRoomGameSession>;
  roomGameHistory?: RoomGameHistoryEntry[];
}

interface ActiveRoomGameSession {
  id: string;
  userId: string;
  gameId: RoomGameId;
  gameTitle: string;
  roomId: string;
  roomTitle: string;
  entryCoins: number;
  createdAt: number;
  settled?: boolean;
}

interface ConnectedClient {
  ws: WebSocket;
  userId: string;
  numericId: string;
  userName: string;
  avatarColor: string;
  photoURL?: string;
  frameId?: string | null;
  carId?: string | null;
  entryTagId?: string | null;
  vipLevel?: number;
  roomId: string | null;
  isAlive: boolean;
}

function makeNumericId(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 9000000;
  }
  return String(1000000 + Math.abs(hash));
}

function generateUniqueNumericId(users: DirectoryUser[]): string {
  const used = new Set(users.map((u) => u.numericId));
  for (let attempt = 0; attempt < 40; attempt++) {
    const candidate = String(crypto.randomInt(1000000, 9999999));
    if (!used.has(candidate)) return candidate;
  }
  return makeNumericId(`u-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`);
}

function makeDefaultSeats(
  maxSeats: 8 | 10 | 15,
  _hostId?: string,
  _hostNumericId?: string,
  _hostName?: string,
  _hostColor?: string,
  _hostPhotoURL?: string
): StageSeat[] {
  const seats: StageSeat[] = [];
  // Numbered circular mic seats only (No.1 to No.8 / 10 / 15) — no separate Owner Seat
  for (let i = 1; i <= maxSeats; i++) {
    seats.push({
      index: i,
      userId: null,
      userName: null,
      numericId: null,
      avatarColor: null,
      photoURL: null,
      isHost: false,
      isMuted: true,
      isLocked: false,
      isSpeaking: false,
      handRaised: false,
    });
  }
  return seats;
}

function resizeSeats(existing: StageSeat[], nextMax: 8 | 10 | 15): StageSeat[] {
  const numbered = existing
    .filter((s) => s.index >= 1 && !s.isHost)
    .sort((a, b) => a.index - b.index);
  if (numbered.length === nextMax) return numbered;
  if (numbered.length > nextMax) return numbered.slice(0, nextMax);
  const copy = [...numbered];
  for (let i = numbered.length + 1; i <= nextMax; i++) {
    copy.push({
      index: i,
      userId: null,
      userName: null,
      numericId: null,
      avatarColor: null,
      photoURL: null,
      isHost: false,
      isMuted: true,
      isLocked: false,
      isSpeaking: false,
      handRaised: false,
    });
  }
  return copy;
}

// Strict zero-demo-data initial state: only real user-created rooms & accounts.
function createInitialState(): PersistedState {
  return {
    rooms: [],
    schedule: [],
    notifications: [],
    reports: [],
    users: [],
    visitors: {},
    families: [],
    agencies: [],
    cpPairs: {},
    wallets: {},
    giftHistory: [],
    luckyGifts: createDefaultLuckyGifts(),
    hiringBanner: {
      title: 'Chinki Party Live Official Hiring',
      subtitle: 'Join our elite team & earn weekly cash rewards!',
      whatsappNumber: '9034364566',
      roles: ['Hiring Manager', 'Official Team', 'Super Admin', 'Customer Support'],
      isActive: true,
      updatedAt: Date.now(),
    },
    luckyRounds: [],
    claimedRewards: {},
    reactionLog: [],
    paymentOrders: [],
    usedTransactionRefs: [],
    userUnlocks: {},
    userInventory: {},
    userEquipped: {},
    dailyLogins: {},
    walletExchangeSettings: createDefaultWalletExchangeSettings(),
    walletExchangeHistory: [],
    walletExchangeIdempotency: {},
    entryItemOverrides: {},
    storeItemOverrides: {},
    themeItemOverrides: {},
    activeGameSessions: {},
    roomGameHistory: [],
  };
}

function createDefaultWalletExchangeSettings(): WalletExchangeSettings {
  return {
    enabled: true,
    allowCoinsToDiamonds: true,
    allowDiamondsToCoins: true,
    coinsPerDiamond: 10,
    coinsReceivedPerDiamond: 10,
    minCoins: 100,
    minDiamonds: 10,
    maxCoins: 1000000,
    maxDiamonds: 100000,
    restrictedMode: false,
    allowedUserIds: [],
    blockedUserIds: [],
    updatedAt: Date.now(),
  };
}

function normalizeWalletExchangeSettings(raw: Partial<WalletExchangeSettings> | undefined): WalletExchangeSettings {
  const defaults = createDefaultWalletExchangeSettings();
  if (!raw || typeof raw !== 'object') return defaults;
  const clampInt = (val: unknown, min: number, max: number, fallback: number): number => {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, Math.floor(n)));
  };
  const cleanIdList = (val: unknown): string[] => {
    if (!Array.isArray(val)) return [];
    const seen = new Set<string>();
    for (const item of val) {
      const cleaned = sanitizeText(String(item ?? ''), 64);
      if (cleaned && !seen.has(cleaned)) {
        seen.add(cleaned);
        if (seen.size >= 100) break;
      }
    }
    return Array.from(seen);
  };
  const minCoins = clampInt(raw.minCoins, 1, 1000000, defaults.minCoins);
  const maxCoins = Math.max(minCoins, clampInt(raw.maxCoins, minCoins, 100000000, defaults.maxCoins));
  const minDiamonds = clampInt(raw.minDiamonds, 1, 100000, defaults.minDiamonds);
  const maxDiamonds = Math.max(minDiamonds, clampInt(raw.maxDiamonds, minDiamonds, 10000000, defaults.maxDiamonds));
  return {
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : defaults.enabled,
    allowCoinsToDiamonds:
      typeof raw.allowCoinsToDiamonds === 'boolean'
        ? raw.allowCoinsToDiamonds
        : defaults.allowCoinsToDiamonds,
    allowDiamondsToCoins:
      typeof raw.allowDiamondsToCoins === 'boolean'
        ? raw.allowDiamondsToCoins
        : defaults.allowDiamondsToCoins,
    coinsPerDiamond: clampInt(raw.coinsPerDiamond, 1, 100000, defaults.coinsPerDiamond),
    coinsReceivedPerDiamond: clampInt(
      raw.coinsReceivedPerDiamond,
      1,
      100000,
      defaults.coinsReceivedPerDiamond
    ),
    minCoins,
    minDiamonds,
    maxCoins,
    maxDiamonds,
    restrictedMode:
      typeof raw.restrictedMode === 'boolean' ? raw.restrictedMode : defaults.restrictedMode,
    allowedUserIds: cleanIdList(raw.allowedUserIds),
    blockedUserIds: cleanIdList(raw.blockedUserIds),
    updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : defaults.updatedAt,
    updatedBy: typeof raw.updatedBy === 'string' ? sanitizeText(raw.updatedBy, 64) : undefined,
  };
}

function isFakeOrTestId(id?: string | null): boolean {
  if (!id) return false;
  const val = String(id).trim().toLowerCase();
  return val.startsWith('guest-') || val.startsWith('test-');
}

function isFakeOrTestName(name?: string | null): boolean {
  if (!name) return false;
  const val = String(name).trim();
  return (
    /^Guest(\s+\d+)?$/i.test(val) ||
    /^TestOwner$/i.test(val) ||
    /^Test\s+Owner/i.test(val) ||
    /^Chinki\s*\(Host\)$/i.test(val)
  );
}

function isRealAuthenticatedIdentity(userId?: string | null, userName?: string | null): boolean {
  if (!userId || isFakeOrTestId(userId)) return false;
  if (!userName || isFakeOrTestName(userName)) return false;
  return true;
}

function loadState(): { state: PersistedState; needsSave: boolean } {
  let needsSave = false;
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      const rawRooms = Array.isArray(parsed.rooms)
        ? parsed.rooms
            .filter(
              (r) =>
                r &&
                r.id &&
                !LEGACY_DEMO_ROOM_IDS.has(r.id) &&
                !isFakeOrTestId(r.id) &&
                !isFakeOrTestId(r.hostId) &&
                !isFakeOrTestId(r.ownerUserId) &&
                !isFakeOrTestName(r.hostName) &&
                !/^Test\s+Owner/i.test(r.title || '')
            )
            .map((r) => {
              const hostId = r.hostId || r.ownerUserId || `host-${makeNumericId(r.hostName || r.id)}`;
              const ownerUserId = r.ownerUserId || hostId;
              const rawMsgs = Array.isArray(r.messages) ? r.messages : [];
              const cleanMsgs = rawMsgs.filter(
                (m) =>
                  m &&
                  !isFakeOrTestId(m.userId) &&
                  !isFakeOrTestName(m.userName) &&
                  !/Chinki\s*\(Host\)|Guest\s+\d+|TestOwner/i.test(m.text || '')
              );
              if (cleanMsgs.length !== rawMsgs.length) {
                needsSave = true;
              }
              const nextDj =
                r.dj && typeof r.dj === 'object'
                  ? {
                      ...r.dj,
                      updatedBy: isFakeOrTestName(r.dj.updatedBy)
                        ? r.hostName
                        : r.dj.updatedBy,
                    }
                  : r.dj;
              if (r.dj && isFakeOrTestName(r.dj.updatedBy)) {
                needsSave = true;
              }
              return {
                ...r,
                dj: nextDj,
                messages: cleanMsgs,
                numericId: r.numericId || makeNumericId(r.id),
                ownerUserId,
                isActive: typeof r.isActive === 'boolean' ? r.isActive : true,
                hostId,
                hostNumericId: r.hostNumericId || makeNumericId(hostId || r.hostName),
                announcement: r.announcement || 'Welcome to our live voice party! Be respectful and enjoy the vibe.',
                welcomeMessage: r.welcomeMessage || `Welcome to ${r.title}! Grab an open mic seat or say hello in chat.`,
                maxSeats: r.maxSeats === 15 ? (15 as const) : r.maxSeats === 10 ? (10 as const) : (8 as const),
                lockedSeatIndices: Array.isArray(r.lockedSeatIndices)
                  ? r.lockedSeatIndices.filter((idx) => typeof idx === 'number' && Number.isInteger(idx) && idx > 0)
                  : [],
                followers: Array.isArray(r.followers) ? r.followers : [],
                adminIds: Array.isArray(r.adminIds) ? r.adminIds : [],
                bannedIds: Array.isArray(r.bannedIds) ? r.bannedIds : [],
                chatEnabled: typeof r.chatEnabled === 'boolean' ? r.chatEnabled : true,
                giftsEnabled: typeof r.giftsEnabled === 'boolean' ? r.giftsEnabled : true,
                freeMic: typeof r.freeMic === 'boolean' ? r.freeMic : true,
              };
            })
        : [];

      // Enforce One User One Permanent Room by keeping the highest-engagement room per ownerUserId
      const byOwner = new Map<string, PersistedRoom>();
      for (const room of rawRooms) {
        const existing = byOwner.get(room.ownerUserId);
        if (!existing) {
          byOwner.set(room.ownerUserId, room);
        } else {
          needsSave = true;
          const keepCurrent =
            room.totalGifts > existing.totalGifts ||
            (room.totalGifts === existing.totalGifts && room.createdAt > existing.createdAt);
          if (keepCurrent) {
            byOwner.set(room.ownerUserId, room);
          }
        }
      }
      const rooms = Array.from(byOwner.values());
      if (rooms.length !== rawRooms.length) {
        needsSave = true;
      }

      const loadedUsersRaw = Array.isArray(parsed.users) ? parsed.users : [];
      const roomOwnerIds = new Set(rooms.map((r) => r.ownerUserId || r.hostId));
      const loadedUsers = loadedUsersRaw.filter(
        (u) =>
          u &&
          u.id &&
          !isFakeOrTestId(u.id) &&
          !isFakeOrTestName(u.name) &&
          !(/^Guest\s+\d+$/i.test(u.name || '') && !u.authProvider && !roomOwnerIds.has(u.id))
      );
      if (loadedUsers.length !== loadedUsersRaw.length) {
        needsSave = true;
      }
      for (const room of rooms) {
        const ownerRecord = loadedUsers.find((u) => u && u.id === room.ownerUserId);
        if (ownerRecord && ownerRecord.name && !isFakeOrTestName(ownerRecord.name) && room.hostName !== ownerRecord.name) {
          room.hostName = ownerRecord.name;
          if (ownerRecord.numericId) room.hostNumericId = ownerRecord.numericId;
          if (ownerRecord.avatarColor) room.hostColor = ownerRecord.avatarColor;
          if (ownerRecord.photoURL) room.hostPhotoURL = ownerRecord.photoURL;
          needsSave = true;
        }
      }
      const loadedFamilies = Array.isArray(parsed.families) ? parsed.families : [];
      for (const fam of loadedFamilies) {
        const ownerRecord = loadedUsers.find((u) => u && u.id === fam.ownerId);
        if (ownerRecord && ownerRecord.name && !isFakeOrTestName(ownerRecord.name) && fam.ownerName !== ownerRecord.name) {
          fam.ownerName = ownerRecord.name;
          needsSave = true;
        }
        if (Array.isArray(fam.members)) {
          for (const m of fam.members) {
            if (m && isFakeOrTestName(m.name)) {
              const matched = loadedUsers.find((u) => u && u.id === m.id);
              if (matched?.name) {
                m.name = matched.name;
                needsSave = true;
              }
            }
          }
        }
      }

      const rawNotifications = Array.isArray(parsed.notifications) ? parsed.notifications : [];
      const notifications = rawNotifications.filter(
        (n) =>
          n &&
          !isFakeOrTestId(n.roomId) &&
          !/TestOwner|Test Owner|Guest\s+\d+|Chinki\s*\(Host\)/i.test(`${n.title || ''} ${n.body || ''}`)
      );
      if (notifications.length !== rawNotifications.length) {
        needsSave = true;
      }

      const rawWallets = parsed.wallets && typeof parsed.wallets === 'object' ? parsed.wallets : {};
      const wallets: Record<string, ServerWallet> = {};
      for (const [wid, wval] of Object.entries(rawWallets)) {
        if (isFakeOrTestId(wid)) {
          needsSave = true;
          continue;
        }
        wallets[wid] = wval;
      }

      const rawGiftHistory = Array.isArray(parsed.giftHistory) ? parsed.giftHistory : [];
      const giftHistory = rawGiftHistory.filter(
        (g) =>
          g &&
          !isFakeOrTestId(g.senderId) &&
          !isFakeOrTestId(g.receiverId) &&
          !isFakeOrTestName(g.senderName) &&
          !isFakeOrTestName(g.receiverName)
      );
      if (giftHistory.length !== rawGiftHistory.length) {
        needsSave = true;
      }

      const rawReactionLog = Array.isArray(parsed.reactionLog) ? parsed.reactionLog.slice(-200) : [];
      const reactionLog = rawReactionLog.filter(
        (rx) => rx && !isFakeOrTestId(rx.userId) && !isFakeOrTestName(rx.userName)
      );
      if (reactionLog.length !== rawReactionLog.length) {
        needsSave = true;
      }

      const hasLuckyCollection = Array.isArray(parsed.luckyGifts);
      if (!hasLuckyCollection) {
        needsSave = true;
      }
      const luckyGifts: LuckyGiftItem[] = hasLuckyCollection
        ? parsed.luckyGifts!
            .filter((g) => g && typeof g.id === 'string' && typeof g.name === 'string')
            .map((g) => ({
              id: g.id,
              name: g.name.slice(0, 32),
              coinPrice: Math.max(1, Math.floor(Number(g.coinPrice) || 10)),
              image:
                typeof g.image === 'string' && g.image.trim()
                  ? g.image.trim()
                  : '/src/assets/images/lucky_star_jar_1798389782932.jpg',
              createdAt: typeof g.createdAt === 'number' ? g.createdAt : Date.now(),
              updatedAt: typeof g.updatedAt === 'number' ? g.updatedAt : undefined,
            }))
        : createDefaultLuckyGifts();

      const defaultHiringBanner: HiringBannerConfig = {
        title: 'Chinki Party Live Official Hiring',
        subtitle: 'Join our elite team & earn weekly cash rewards!',
        whatsappNumber: '9034364566',
        roles: ['Hiring Manager', 'Official Team', 'Super Admin', 'Customer Support'],
        isActive: true,
        updatedAt: Date.now(),
      };
      const hiringBanner: HiringBannerConfig =
        parsed.hiringBanner && typeof parsed.hiringBanner === 'object'
          ? {
              title: sanitizeText(parsed.hiringBanner.title, 80) || defaultHiringBanner.title,
              subtitle: sanitizeText(parsed.hiringBanner.subtitle, 120) || defaultHiringBanner.subtitle,
              whatsappNumber: sanitizeText(parsed.hiringBanner.whatsappNumber, 32) || defaultHiringBanner.whatsappNumber,
              roles: Array.isArray(parsed.hiringBanner.roles)
                ? parsed.hiringBanner.roles.map((r: any) => sanitizeText(String(r), 32)).filter(Boolean)
                : defaultHiringBanner.roles,
              isActive: typeof parsed.hiringBanner.isActive === 'boolean' ? parsed.hiringBanner.isActive : true,
              updatedAt: typeof parsed.hiringBanner.updatedAt === 'number' ? parsed.hiringBanner.updatedAt : Date.now(),
            }
          : defaultHiringBanner;

      return {
        needsSave,
        state: {
          rooms,
          schedule: Array.isArray(parsed.schedule)
            ? parsed.schedule.filter((s) => s && s.id && !LEGACY_DEMO_SCHEDULE_IDS.has(s.id))
            : [],
          notifications,
          reports: Array.isArray(parsed.reports) ? parsed.reports : [],
          users: loadedUsers,
          visitors: parsed.visitors && typeof parsed.visitors === 'object' ? parsed.visitors : {},
          families: loadedFamilies,
          agencies: Array.isArray(parsed.agencies) ? parsed.agencies : [],
          cpPairs: parsed.cpPairs && typeof parsed.cpPairs === 'object' ? parsed.cpPairs : {},
          wallets,
          giftHistory,
          luckyGifts,
          hiringBanner,
          luckyRounds: Array.isArray(parsed.luckyRounds) ? parsed.luckyRounds.slice(0, 300) : [],
          claimedRewards:
            parsed.claimedRewards && typeof parsed.claimedRewards === 'object'
              ? parsed.claimedRewards
              : {},
          reactionLog,
          paymentOrders: Array.isArray(parsed.paymentOrders) ? parsed.paymentOrders.slice(0, 500) : [],
          usedTransactionRefs: Array.isArray(parsed.usedTransactionRefs)
            ? parsed.usedTransactionRefs.filter((r) => typeof r === 'string')
            : [],
          userUnlocks:
            parsed.userUnlocks && typeof parsed.userUnlocks === 'object'
              ? parsed.userUnlocks
              : {},
          userInventory:
            parsed.userInventory && typeof parsed.userInventory === 'object'
              ? parsed.userInventory
              : {},
          userEquipped:
            parsed.userEquipped && typeof parsed.userEquipped === 'object'
              ? parsed.userEquipped
              : {},
          dailyLogins:
            parsed.dailyLogins && typeof parsed.dailyLogins === 'object'
              ? parsed.dailyLogins
              : {},
          walletExchangeSettings: normalizeWalletExchangeSettings(parsed.walletExchangeSettings),
          walletExchangeHistory: Array.isArray(parsed.walletExchangeHistory)
            ? parsed.walletExchangeHistory.slice(0, 1000)
            : [],
          walletExchangeIdempotency:
            parsed.walletExchangeIdempotency && typeof parsed.walletExchangeIdempotency === 'object'
              ? parsed.walletExchangeIdempotency
              : {},
          entryItemOverrides:
            parsed.entryItemOverrides && typeof parsed.entryItemOverrides === 'object'
              ? parsed.entryItemOverrides
              : {},
          storeItemOverrides:
            parsed.storeItemOverrides && typeof parsed.storeItemOverrides === 'object'
              ? parsed.storeItemOverrides
              : {},
          themeItemOverrides:
            parsed.themeItemOverrides && typeof parsed.themeItemOverrides === 'object'
              ? parsed.themeItemOverrides
              : {},
          activeGameSessions:
            parsed.activeGameSessions && typeof parsed.activeGameSessions === 'object'
              ? parsed.activeGameSessions
              : {},
          roomGameHistory: Array.isArray(parsed.roomGameHistory)
            ? parsed.roomGameHistory.slice(0, 500)
            : [],
        },
      };
    }
  } catch (err) {
    console.warn('Could not read persisted party state, starting empty:', err);
  }
  return { state: createInitialState(), needsSave: false };
}

function writeStateAtomically(state: PersistedState): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tempPath = `${DATA_FILE}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(state, null, 2), 'utf-8');
  fs.renameSync(tempPath, DATA_FILE);
}

let saveTimer: ReturnType<typeof setTimeout> | null = null;
function scheduleSave(state: PersistedState): void {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      writeStateAtomically(state);
    } catch (err) {
      console.error('Failed to persist party state:', err);
    }
  }, 250);
}

function saveStateImmediate(state: PersistedState): void {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  writeStateAtomically(state);
}

const loaded = loadState();
const persisted = loaded.state;
if (loaded.needsSave) {
  try {
    saveStateImmediate(persisted);
  } catch (err) {
    console.warn('Could not persist cleaned party state:', err);
  }
}
const liveSeats = new Map<string, StageSeat[]>();
const pendingSeatInvites = new Map<string, { seatIndex: number; expiresAt: number }>();
const liveSpeakRequests = new Map<string, SeatSpeakRequest[]>();

function hasConnectedClientInRoom(roomId: string, userId: string): boolean {
  for (const c of clients) {
    if (
      c.ws.readyState === WebSocket.OPEN &&
      c.roomId === roomId &&
      c.userId === userId &&
      isRealAuthenticatedIdentity(c.userId, c.userName)
    ) {
      return true;
    }
  }
  return false;
}

function ensureRoomSeats(room: PersistedRoom): StageSeat[] {
  const existing = liveSeats.get(room.id);
  if (existing) {
    const normalized = resizeSeats(existing, room.maxSeats);
    if (normalized.length !== existing.length) {
      liveSeats.set(room.id, normalized);
    }
    for (const s of normalized) {
      s.isHost = false;
      const isSeatOwner = Boolean(
        s.userId && (s.userId === room.ownerUserId || s.userId === room.hostId)
      );
      if (s.userId && !hasConnectedClientInRoom(room.id, s.userId)) {
        s.userId = null;
        s.userName = null;
        s.numericId = null;
        s.avatarColor = null;
        s.photoURL = null;
        s.isMuted = true;
        s.isSpeaking = false;
        s.handRaised = false;
      } else if (s.userId && isSeatOwner) {
        s.userName = room.hostName;
        s.numericId = room.hostNumericId;
        s.avatarColor = room.hostColor;
        s.photoURL = room.hostPhotoURL || null;
      }
    }
    return normalized;
  }
  const initialSeats = makeDefaultSeats(
    room.maxSeats,
    room.hostId,
    room.hostNumericId,
    room.hostName,
    room.hostColor,
    room.hostPhotoURL
  );
  if (Array.isArray(room.lockedSeatIndices)) {
    for (const idx of room.lockedSeatIndices) {
      const target = initialSeats.find((s) => s.index === idx);
      if (target) {
        target.isLocked = true;
      }
    }
  }
  liveSeats.set(room.id, initialSeats);
  return initialSeats;
}

function findUserPermanentRoom(userId: string): PersistedRoom | undefined {
  return persisted.rooms.find((r) => r.ownerUserId === userId || r.hostId === userId);
}

function getActiveRooms(): PersistedRoom[] {
  return persisted.rooms.filter((r) => r.isActive !== false);
}

function persistLockedSeats(room: PersistedRoom, seats: StageSeat[]): void {
  room.lockedSeatIndices = seats.filter((s) => !s.isHost && s.isLocked).map((s) => s.index);
  scheduleSave(persisted);
}

for (const room of persisted.rooms) {
  ensureRoomSeats(room);
}

if (loaded.needsSave) {
  scheduleSave(persisted);
}

const clients = new Set<ConnectedClient>();

function ensureWallet(userId: string): ServerWallet {
  if (!persisted.wallets[userId]) {
    persisted.wallets[userId] = { coins: 0, beans: 0, gems: 0 };
  }
  return persisted.wallets[userId];
}

function ensureUserUnlocks(userId: string): { vipLevel: number; ownedItems: string[] } {
  if (!persisted.userUnlocks) persisted.userUnlocks = {};
  if (!persisted.userUnlocks[userId]) {
    persisted.userUnlocks[userId] = { vipLevel: 0, ownedItems: [] };
  }
  return persisted.userUnlocks[userId];
}

function ensureUserEquipped(
  userId: string
): Partial<Record<StoreCategory | 'VIP' | 'Gift', string>> {
  if (!persisted.userEquipped) persisted.userEquipped = {};
  if (!persisted.userEquipped[userId]) {
    persisted.userEquipped[userId] = {};
  }
  return persisted.userEquipped[userId];
}

function isInventoryItemActive(item: InventoryItemRecord, now = Date.now()): boolean {
  return item.expiresAt === null || item.expiresAt > now;
}

function makeInventoryRecordFromStoreItem(
  storeItem: StoreItem,
  source: InventorySource,
  sourceLabel: string,
  acquiredAt: number,
  expiresAt: number | null
): InventoryItemRecord {
  return {
    id: `inv-${storeItem.id}`,
    itemId: storeItem.id,
    name: storeItem.name,
    category: storeItem.category,
    source,
    sourceLabel,
    acquiredAt,
    expiresAt,
    accent: storeItem.accent,
    description: storeItem.description,
    previewLabel: storeItem.previewLabel,
    ringClass: storeItem.ringClass,
  };
}

function makeVipPassRecord(
  vipLevel: number,
  source: InventorySource,
  sourceLabel: string,
  acquiredAt: number,
  expiresAt: number | null,
  isSvip = false
): InventoryItemRecord {
  const tierDef = isSvip ? SERVER_SVIP_TIERS.find((t) => t.level === vipLevel) : null;
  const itemId = isSvip ? `svip-${vipLevel}` : `vip-${vipLevel}`;
  const name = isSvip
    ? tierDef?.name || `SVIP ${vipLevel}`
    : vipLevel === 2
    ? 'VIP 2 Royal Pass'
    : 'VIP 1 Welcome Pass';
  const accent = isSvip ? tierDef?.accent || '#F6D57A' : vipLevel >= 2 ? '#FACC15' : '#F6D57A';
  const description = isSvip
    ? (tierDef?.perks || []).join(' · ')
    : vipLevel >= 2
    ? 'VIP 2 Recharge tier pass with Dragon Frame & Lion Entry privileges.'
    : 'VIP 1 Recharge tier pass with Welcome Frame & Car Entry privileges.';
  return {
    id: `inv-${itemId}`,
    itemId,
    name,
    category: 'VIP',
    source,
    sourceLabel,
    acquiredAt,
    expiresAt,
    vipLevel,
    accent,
    description,
    previewLabel: isSvip ? `SVIP ${vipLevel}` : `VIP ${vipLevel}`,
  };
}

function upsertInventoryItem(userId: string, record: InventoryItemRecord): InventoryItemRecord {
  if (!persisted.userInventory) persisted.userInventory = {};
  if (!persisted.userInventory[userId]) persisted.userInventory[userId] = [];
  const list = persisted.userInventory[userId];
  const idx = list.findIndex((item) => item.itemId === record.itemId);
  if (idx >= 0) {
    const existing = list[idx];
    const nextQty =
      typeof record.quantity === 'number'
        ? (existing.quantity || 1) + record.quantity
        : existing.quantity;
    const nextExpiresAt =
      existing.expiresAt === null || record.expiresAt === null
        ? null
        : Math.max(existing.expiresAt, record.expiresAt);
    list[idx] = {
      ...existing,
      ...record,
      acquiredAt: Math.min(existing.acquiredAt, record.acquiredAt),
      expiresAt: nextExpiresAt,
      quantity: nextQty,
    };
    return list[idx];
  }
  list.unshift(record);
  return record;
}

function recordReceivedGiftInventory(
  receiverId: string,
  giftId: string,
  giftName: string,
  quantity: number,
  image?: string,
  isLucky?: boolean,
  acquiredAt = Date.now()
): void {
  if (!receiverId || !giftId) return;
  const list = ensureUserInventory(receiverId);
  const itemId = `gift-${giftId}`;
  const idx = list.findIndex((i) => i.itemId === itemId);
  if (idx >= 0) {
    list[idx] = {
      ...list[idx],
      quantity: (list[idx].quantity || 1) + quantity,
      image: image || list[idx].image,
    };
    return;
  }
  list.unshift({
    id: `inv-${itemId}`,
    itemId,
    name: giftName,
    category: 'Gift',
    source: 'gift_received',
    sourceLabel: isLucky ? 'Lucky Gift Received' : 'Gift Received',
    acquiredAt,
    expiresAt: null,
    quantity,
    giftId,
    image,
    accent: isLucky ? '#FACC15' : '#F6D57A',
    description: isLucky
      ? `Real Lucky Gift (${giftName}) received in a live party room.`
      : `Real gift (${giftName}) received in a live party room.`,
    previewLabel: isLucky ? 'Lucky Gift' : 'Gift',
  });
}

function ensureUserInventory(userId: string): InventoryItemRecord[] {
  if (!persisted.userInventory) persisted.userInventory = {};
  const firstInit = !Array.isArray(persisted.userInventory[userId]);
  if (firstInit) {
    persisted.userInventory[userId] = [];
  }
  const list = persisted.userInventory[userId];
  const unlocks = ensureUserUnlocks(userId);
  const now = Date.now();

  // Synchronize any store/VIP reward items recorded in userUnlocks without adding demo items
  for (const itemId of unlocks.ownedItems) {
    if (!list.some((item) => item.itemId === itemId)) {
      const storeItem = SERVER_STORE_ITEMS.find((s) => s.id === itemId);
      if (storeItem) {
        const isVipReward = Boolean(storeItem.vipRewardOnly);
        list.push(
          makeInventoryRecordFromStoreItem(
            storeItem,
            isVipReward ? 'vip_reward' : 'purchased',
            isVipReward ? (itemId.includes('dragon') || itemId.includes('lion') ? 'VIP 2 Reward' : 'VIP 1 Reward') : 'Owned Item',
            now,
            null
          )
        );
      } else {
        const entryItem = findPremiumEntryById(itemId);
        if (entryItem) {
          list.push({
            id: `inv-${crypto.randomBytes(4).toString('hex')}`,
            itemId: entryItem.id,
            name: entryItem.name,
            category: 'Car Entry',
            source: 'purchased',
            sourceLabel: 'Car Entry Store',
            acquiredAt: now,
            expiresAt: null,
            image: entryItem.image,
            accent: entryItem.accent,
            description: entryItem.description,
            previewLabel: entryItem.animationLabel,
          });
        } else {
          const themeItem = findPremiumThemeById(itemId);
          if (themeItem) {
            list.push({
              id: `inv-${crypto.randomBytes(4).toString('hex')}`,
              itemId: themeItem.id,
              name: themeItem.name,
              category: 'Theme',
              source: 'purchased',
              sourceLabel: 'Luxury Theme Store',
              acquiredAt: now,
              expiresAt: null,
              image: themeItem.image,
              accent: themeItem.accent,
              description: themeItem.description,
              previewLabel: `${themeItem.collection} · ${themeItem.rarity}`,
            });
          }
        }
      }
    }
    if (!unlocks.ownedItems.includes(itemId)) {
      unlocks.ownedItems.push(itemId);
    }
  }

  // Ensure Recharge VIP 1 / VIP 2 pass item exists if user already earned vipLevel via Recharge
  if (unlocks.vipLevel >= 1) {
    const paidOrders = (persisted.paymentOrders ?? []).filter(
      (o) => o.userId === userId && o.status === 'paid' && o.vipLevel >= 1
    );
    for (const order of paidOrders) {
      const vipItemId = `vip-${order.vipLevel}`;
      if (!list.some((item) => item.itemId === vipItemId)) {
        const acquired = order.verifiedAt || order.createdAt || now;
        list.push(
          makeVipPassRecord(
            order.vipLevel,
            'vip_reward',
            `₹${order.amountInr} Recharge`,
            acquired,
            acquired + VIP_PASS_DURATION_MS,
            false
          )
        );
      }
    }
    if (
      paidOrders.length === 0 &&
      !list.some((item) => item.category === 'VIP' && item.vipLevel === unlocks.vipLevel)
    ) {
      list.push(
        makeVipPassRecord(
          unlocks.vipLevel,
          'vip_reward',
          'VIP Pass',
          now,
          now + VIP_PASS_DURATION_MS,
          false
        )
      );
    }
  }

  // On first migration only, populate real received gifts from giftHistory (strictly real earned gifts)
  if (firstInit) {
    const myReceived = persisted.giftHistory.filter((g) => g.receiverId === userId);
    for (const tx of myReceived) {
      const normalImg = GIFTS[tx.giftId]?.image;
      const luckyImg = persisted.luckyGifts.find((lg) => lg.id === tx.giftId)?.image;
      recordReceivedGiftInventory(
        userId,
        tx.giftId,
        tx.giftName,
        tx.quantity || 1,
        normalImg || luckyImg,
        tx.isLucky,
        tx.timestamp
      );
    }
  }

  return list;
}

function buildUserInventoryPayload(userId: string) {
  const items = ensureUserInventory(userId);
  const equipped = ensureUserEquipped(userId);
  const unlocks = ensureUserUnlocks(userId);
  const now = Date.now();

  // Clean out expired items from equipped slots automatically
  for (const [cat, itemId] of Object.entries(equipped) as [StoreCategory | 'VIP' | 'Gift', string | undefined][]) {
    if (!itemId) continue;
    const inv = items.find((i) => i.itemId === itemId);
    if (!inv || !isInventoryItemActive(inv, now)) {
      delete equipped[cat];
    }
  }

  const ownedStoreIds = items
    .filter((i) => i.category !== 'Gift' && i.category !== 'VIP')
    .map((i) => i.itemId);
  for (const id of ownedStoreIds) {
    if (!unlocks.ownedItems.includes(id)) {
      unlocks.ownedItems.push(id);
    }
  }

  return {
    items,
    equippedByCategory: equipped,
    vipLevel: unlocks.vipLevel,
    ownedItems: unlocks.ownedItems,
  };
}

function sanitizeText(input: unknown, maxLen: number): string {
  if (typeof input !== 'string') return '';
  return input.trim().replace(/\s+/g, ' ').slice(0, maxLen);
}

function sanitizeColor(input: unknown): string {
  if (typeof input === 'string' && /^#[0-9a-fA-F]{6}$/.test(input)) {
    return input;
  }
  return '#D4AF37';
}

function sanitizePhotoUrl(input: unknown): string | undefined {
  if (typeof input !== 'string') return undefined;
  const trimmed = input.trim();
  if (!trimmed) return undefined;
  if (/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed) && trimmed.length <= 260000) {
    return trimmed;
  }
  if (/^(https?:\/\/|\/src\/)/.test(trimmed) && trimmed.length <= 500) {
    return trimmed;
  }
  return undefined;
}

function sanitizeBirthday(input: unknown): string | undefined {
  if (typeof input !== 'string') return undefined;
  const trimmed = input.trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed : undefined;
}

function sanitizeGender(input: unknown): 'Male' | 'Female' | 'Other' | '' {
  if (input === 'Male' || input === 'Female' || input === 'Other') return input;
  return '';
}

function sanitizeEmail(input: unknown): string | undefined {
  if (typeof input !== 'string') return undefined;
  const trimmed = input.trim().toLowerCase();
  if (!trimmed || trimmed.length > 120) return undefined;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed) ? trimmed : undefined;
}

function pushNotification(title: string, body: string, roomId?: string): void {
  persisted.notifications.unshift({
    id: `ntf-${crypto.randomBytes(3).toString('hex')}`,
    title,
    body,
    timestamp: Date.now(),
    roomId,
  });
  if (persisted.notifications.length > 30) {
    persisted.notifications.splice(30);
  }
}

function getRoomListeners(roomId: string): { id: string; numericId: string; name: string; avatarColor: string; photoURL?: string; frameId?: string; vipLevel?: number }[] {
  const map = new Map<string, { id: string; numericId: string; name: string; avatarColor: string; photoURL?: string; frameId?: string; vipLevel?: number }>();
  for (const client of clients) {
    if (
      client.ws.readyState === WebSocket.OPEN &&
      client.roomId === roomId &&
      isRealAuthenticatedIdentity(client.userId, client.userName)
    ) {
      map.set(client.userId, {
        id: client.userId,
        numericId: client.numericId,
        name: client.userName,
        avatarColor: client.avatarColor,
        photoURL: client.photoURL,
        frameId: client.frameId || undefined,
        vipLevel: client.vipLevel,
      });
    }
  }
  return Array.from(map.values());
}

function buildRoomSummary(room: PersistedRoom): PartyRoomSummary {
  const seats = ensureRoomSeats(room);
  const seatedCount = seats.filter((s) => s.userId !== null).length;
  const listeners = getRoomListeners(room.id);
  return {
    id: room.id,
    numericId: room.numericId,
    title: room.title,
    description: room.description,
    announcement: room.announcement,
    welcomeMessage: room.welcomeMessage,
    category: room.category,
    ownerUserId: room.ownerUserId || room.hostId,
    isActive: room.isActive !== false,
    hostId: room.hostId,
    hostNumericId: room.hostNumericId,
    hostName: room.hostName,
    hostColor: room.hostColor,
    hostPhotoURL: room.hostPhotoURL,
    coverImage: room.coverImage,
    createdAt: room.createdAt,
    totalGifts: room.totalGifts,
    seatedCount,
    maxSeats: room.maxSeats,
    listenerCount: listeners.length,
    followersCount: room.followers.length,
    adminIds: room.adminIds ?? [],
    bannedIds: room.bannedIds ?? [],
    chatEnabled: room.chatEnabled !== false,
    giftsEnabled: room.giftsEnabled !== false,
    freeMic: room.freeMic !== false,
  };
}

function isRoomAdmin(room: PersistedRoom, userId: string): boolean {
  return room.ownerUserId === userId || room.hostId === userId || (room.adminIds ?? []).includes(userId);
}

function broadcastRoomSettings(room: PersistedRoom): void {
  broadcastRoom(room.id, {
    type: 'room:settings',
    roomId: room.id,
    title: room.title,
    description: room.description,
    category: room.category,
    announcement: room.announcement,
    welcomeMessage: room.welcomeMessage,
    adminIds: room.adminIds ?? [],
    bannedIds: room.bannedIds ?? [],
    chatEnabled: room.chatEnabled !== false,
    giftsEnabled: room.giftsEnabled !== false,
    freeMic: room.freeMic !== false,
  });
}

function buildFullRoom(room: PersistedRoom): PartyRoom {
  const seats =
    liveSeats.get(room.id) ??
    makeDefaultSeats(room.maxSeats, room.hostId, room.hostNumericId, room.hostName, room.hostColor, room.hostPhotoURL);
  const listeners = getRoomListeners(room.id);
  const speakRequests = getRoomSpeakRequests(room.id);
  return {
    ...buildRoomSummary(room),
    seats,
    messages: room.messages.slice(-100),
    poll: room.poll,
    dj: room.dj,
    listeners,
    speakRequests,
  };
}

function sendJson(ws: WebSocket, payload: ServerToClientMessage): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function syncUserWallet(userId: string): void {
  const wallet = ensureWallet(userId);
  for (const client of clients) {
    if (client.userId === userId) {
      sendJson(client.ws, {
        type: 'wallet:sync',
        coins: wallet.coins,
        beans: wallet.beans,
        gems: wallet.gems,
      });
    }
  }
}

function broadcastAll(payload: ServerToClientMessage): void {
  const data = JSON.stringify(payload);
  for (const client of clients) {
    if (client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(data);
    }
  }
}

function broadcastRoom(roomId: string, payload: ServerToClientMessage): void {
  const data = JSON.stringify(payload);
  for (const client of clients) {
    if (client.roomId === roomId && client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(data);
    }
  }
}

function broadcastLuckyGifts(): void {
  broadcastAll({
    type: 'luckyGifts:sync',
    luckyGifts: persisted.luckyGifts,
  });
}

function broadcastHiringBanner(): void {
  broadcastAll({
    type: 'hiringBanner:sync',
    hiringBanner: persisted.hiringBanner,
  });
}

function ensureWalletExchangeState(): {
  settings: WalletExchangeSettings;
  history: WalletExchangeTransaction[];
  idempotency: Record<string, string>;
} {
  if (!persisted.walletExchangeSettings) {
    persisted.walletExchangeSettings = createDefaultWalletExchangeSettings();
  }
  if (!Array.isArray(persisted.walletExchangeHistory)) {
    persisted.walletExchangeHistory = [];
  }
  if (!persisted.walletExchangeIdempotency || typeof persisted.walletExchangeIdempotency !== 'object') {
    persisted.walletExchangeIdempotency = {};
  }
  return {
    settings: persisted.walletExchangeSettings,
    history: persisted.walletExchangeHistory,
    idempotency: persisted.walletExchangeIdempotency,
  };
}

function broadcastWalletExchangeSettings(): void {
  const { settings } = ensureWalletExchangeState();
  broadcastAll({
    type: 'wallet:exchangeSettings',
    settings,
  });
}

function ensureEntryItemOverrides(): Record<string, EntryItemOverride> {
  if (!persisted.entryItemOverrides || typeof persisted.entryItemOverrides !== 'object') {
    persisted.entryItemOverrides = {};
  }
  return persisted.entryItemOverrides;
}

function broadcastEntryItems(): void {
  broadcastAll({
    type: 'entryItems:sync',
    overrides: ensureEntryItemOverrides(),
  });
}

function ensureStoreItemOverrides(): Record<string, StoreItemOverride> {
  if (!persisted.storeItemOverrides || typeof persisted.storeItemOverrides !== 'object') {
    persisted.storeItemOverrides = {};
  }
  return persisted.storeItemOverrides;
}

function resolveStoreItemState(
  item: StoreItem,
  overrides: Record<string, StoreItemOverride>
): { cost: number; currency: 'coins' | 'gems'; available: boolean } {
  const ov = overrides[item.id];
  const rawCost = typeof ov?.cost === 'number' && Number.isFinite(ov.cost) ? ov.cost : item.cost;
  const currency: 'coins' | 'gems' =
    ov?.currency === 'coins' || ov?.currency === 'gems' ? ov.currency : item.currency;
  const available = typeof ov?.available === 'boolean' ? ov.available : true;
  return { cost: Math.max(0, Math.floor(rawCost)), currency, available };
}

function broadcastStoreItems(): void {
  broadcastAll({
    type: 'storeItems:sync',
    overrides: ensureStoreItemOverrides(),
  });
}

function ensureThemeItemOverrides(): Record<string, ThemeItemOverride> {
  if (!persisted.themeItemOverrides || typeof persisted.themeItemOverrides !== 'object') {
    persisted.themeItemOverrides = {};
  }
  return persisted.themeItemOverrides;
}

function broadcastThemeItems(): void {
  broadcastAll({
    type: 'themeItems:sync',
    overrides: ensureThemeItemOverrides(),
  });
}

function syncUserCarInRooms(userId: string, carId: string | null): void {
  const affectedRooms = new Set<string>();
  for (const c of clients.values()) {
    if (c.userId === userId) {
      c.carId = carId;
      if (c.roomId) affectedRooms.add(c.roomId);
    }
  }
  for (const [rId, seats] of liveSeats.entries()) {
    let changed = false;
    for (const s of seats) {
      if (s.userId === userId) {
        s.carId = carId;
        changed = true;
      }
    }
    if (changed) affectedRooms.add(rId);
  }
  for (const rId of affectedRooms) broadcastRoomSeats(rId);
}

function broadcastRoomsList(): void {
  broadcastAll({
    type: 'rooms:list',
    rooms: getActiveRooms().map(buildRoomSummary),
    schedule: persisted.schedule,
    notifications: persisted.notifications,
    luckyGifts: persisted.luckyGifts,
  });
}

function removeUserFromRoomSeats(roomId: string, userId: string): void {
  const seats = liveSeats.get(roomId);
  if (!seats) return;
  for (const seat of seats) {
    if (seat.userId === userId) {
      seat.userId = null;
      seat.userName = null;
      seat.numericId = null;
      seat.avatarColor = null;
      seat.photoURL = null;
      seat.isMuted = true;
      seat.isSpeaking = false;
      seat.handRaised = false;
    }
  }
}

function getRoomSpeakRequests(roomId: string): SeatSpeakRequest[] {
  const existing = liveSpeakRequests.get(roomId) ?? [];
  const seats = liveSeats.get(roomId) ?? [];
  const seatedIds = new Set(seats.map((s) => s.userId).filter(Boolean) as string[]);
  const filtered = existing.filter(
    (req) => hasConnectedClientInRoom(roomId, req.userId) && !seatedIds.has(req.userId)
  );
  if (filtered.length !== existing.length) {
    if (filtered.length === 0) liveSpeakRequests.delete(roomId);
    else liveSpeakRequests.set(roomId, filtered);
  }
  return filtered;
}

function broadcastRoomSpeakRequests(roomId: string): void {
  const requests = getRoomSpeakRequests(roomId);
  broadcastRoom(roomId, {
    type: 'room:speakRequests',
    roomId,
    requests,
  });
}

function removeUserSpeakRequests(roomId: string, userId: string): boolean {
  const existing = liveSpeakRequests.get(roomId);
  if (!existing || existing.length === 0) return false;
  const next = existing.filter((r) => r.userId !== userId);
  if (next.length === existing.length) return false;
  if (next.length === 0) liveSpeakRequests.delete(roomId);
  else liveSpeakRequests.set(roomId, next);
  return true;
}

function hasOtherClientForUser(userId: string, roomId: string, exclude: ConnectedClient): boolean {
  for (const c of clients) {
    if (c !== exclude && c.userId === userId && c.roomId === roomId) return true;
  }
  return false;
}

function broadcastRoomSeats(roomId: string): void {
  const room = persisted.rooms.find((r) => r.id === roomId);
  const seats = liveSeats.get(roomId);
  if (!room || !seats) return;
  const listeners = getRoomListeners(roomId);
  broadcastRoom(roomId, {
    type: 'room:seats',
    roomId,
    seats,
    maxSeats: room.maxSeats,
    listeners,
    listenerCount: listeners.length,
  });
  broadcastRoomsList();
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '512kb' }));
  app.use(cookieParser());

  app.get('/api/rooms', (_req, res) => {
    res.json({
      rooms: getActiveRooms().map(buildRoomSummary),
      schedule: persisted.schedule,
      notifications: persisted.notifications,
    });
  });

  function isAuthorizedLuckyAdmin(userId: string, roomId?: string): boolean {
    if (!userId) return false;
    if (roomId) {
      const targetRoom = persisted.rooms.find((r) => r.id === roomId);
      return Boolean(targetRoom && isRoomAdmin(targetRoom, userId));
    }
    return persisted.rooms.some((r) => isRoomAdmin(r, userId));
  }

  // Separate Lucky Gifts collection REST API (strictly separated from normal gifts)
  app.get('/api/lucky-gifts', (_req, res) => {
    res.json({ luckyGifts: persisted.luckyGifts });
  });

  app.post('/api/lucky-gifts', (req, res) => {
    const userId = sanitizeText(req.body?.userId, 64);
    const roomId = sanitizeText(req.body?.roomId, 64) || undefined;
    if (!isAuthorizedLuckyAdmin(userId, roomId)) {
      res.status(403).json({ error: 'Admin permission required to add Lucky Gifts.' });
      return;
    }
    const name = sanitizeText(req.body?.name, 32);
    const rawPrice = Number(req.body?.coinPrice);
    const coinPrice = Number.isFinite(rawPrice) ? Math.floor(rawPrice) : NaN;
    const image =
      sanitizePhotoUrl(req.body?.image) || '/src/assets/images/lucky_star_jar_1798389782932.jpg';

    if (name.length < 2) {
      res.status(400).json({ error: 'Lucky gift name must be at least 2 characters.' });
      return;
    }
    if (!Number.isFinite(coinPrice) || coinPrice < 1 || coinPrice > 999999) {
      res.status(400).json({ error: 'Coin price must be between 1 and 999,999.' });
      return;
    }

    const newGift: LuckyGiftItem = {
      id: `lucky-${crypto.randomBytes(4).toString('hex')}`,
      name,
      coinPrice,
      image,
      createdAt: Date.now(),
    };
    persisted.luckyGifts.push(newGift);
    scheduleSave(persisted);
    broadcastLuckyGifts();
    res.status(201).json({ gift: newGift, luckyGifts: persisted.luckyGifts });
  });

  app.patch('/api/lucky-gifts/:giftId', (req, res) => {
    const userId = sanitizeText(req.body?.userId, 64);
    const roomId = sanitizeText(req.body?.roomId, 64) || undefined;
    if (!isAuthorizedLuckyAdmin(userId, roomId)) {
      res.status(403).json({ error: 'Admin permission required to edit Lucky Gifts.' });
      return;
    }
    const gift = persisted.luckyGifts.find((g) => g.id === req.params.giftId);
    if (!gift) {
      res.status(404).json({ error: 'Lucky Gift not found.' });
      return;
    }

    if (typeof req.body?.name === 'string') {
      const nextName = sanitizeText(req.body.name, 32);
      if (nextName.length < 2) {
        res.status(400).json({ error: 'Lucky gift name must be at least 2 characters.' });
        return;
      }
      gift.name = nextName;
    }
    if (req.body?.coinPrice !== undefined) {
      const rawPrice = Number(req.body.coinPrice);
      const nextPrice = Number.isFinite(rawPrice) ? Math.floor(rawPrice) : NaN;
      if (!Number.isFinite(nextPrice) || nextPrice < 1 || nextPrice > 999999) {
        res.status(400).json({ error: 'Coin price must be between 1 and 999,999.' });
        return;
      }
      gift.coinPrice = nextPrice;
    }
    if (typeof req.body?.image === 'string') {
      const nextImg = sanitizePhotoUrl(req.body.image);
      if (nextImg) gift.image = nextImg;
    }

    gift.updatedAt = Date.now();
    scheduleSave(persisted);
    broadcastLuckyGifts();
    res.json({ gift, luckyGifts: persisted.luckyGifts });
  });

  app.delete('/api/lucky-gifts/:giftId', (req, res) => {
    const userId = sanitizeText(req.body?.userId ?? req.query?.userId, 64);
    const roomId = sanitizeText(req.body?.roomId ?? req.query?.roomId, 64) || undefined;
    if (!isAuthorizedLuckyAdmin(userId, roomId)) {
      res.status(403).json({ error: 'Admin permission required to delete Lucky Gifts.' });
      return;
    }
    const beforeCount = persisted.luckyGifts.length;
    persisted.luckyGifts = persisted.luckyGifts.filter((g) => g.id !== req.params.giftId);
    if (persisted.luckyGifts.length === beforeCount) {
      res.status(404).json({ error: 'Lucky Gift not found.' });
      return;
    }
    scheduleSave(persisted);
    broadcastLuckyGifts();
    res.json({ ok: true, luckyGifts: persisted.luckyGifts });
  });

  // Hiring Banner REST API
  app.get('/api/hiring-banner', (_req, res) => {
    res.json({ hiringBanner: persisted.hiringBanner });
  });

  app.patch('/api/hiring-banner', (req, res) => {
    const userId = sanitizeText(req.body?.userId, 64);
    const roomId = sanitizeText(req.body?.roomId, 64) || undefined;
    if (!isAuthorizedLuckyAdmin(userId, roomId)) {
      res.status(403).json({ error: 'Admin permission required to update Hiring Banner.' });
      return;
    }
    if (typeof req.body?.title === 'string') {
      persisted.hiringBanner.title = sanitizeText(req.body.title, 80);
    }
    if (typeof req.body?.subtitle === 'string') {
      persisted.hiringBanner.subtitle = sanitizeText(req.body.subtitle, 120);
    }
    if (typeof req.body?.whatsappNumber === 'string') {
      persisted.hiringBanner.whatsappNumber = sanitizeText(req.body.whatsappNumber, 32);
    }
    if (Array.isArray(req.body?.roles)) {
      persisted.hiringBanner.roles = req.body.roles
        .map((r: any) => sanitizeText(String(r), 32))
        .filter(Boolean);
    }
    if (typeof req.body?.isActive === 'boolean') {
      persisted.hiringBanner.isActive = req.body.isActive;
    }
    persisted.hiringBanner.updatedAt = Date.now();
    scheduleSave(persisted);
    broadcastHiringBanner();
    res.json({ hiringBanner: persisted.hiringBanner });
  });

  // Daily Login Reward System REST API
  function ensureDailyLoginStatus(userId: string): UserDailyLoginStatus {
    if (!persisted.dailyLogins) persisted.dailyLogins = {};
    if (!persisted.dailyLogins[userId]) {
      persisted.dailyLogins[userId] = {
        userId,
        claimedDays: [],
        lastClaimTimestamp: 0,
        totalClaimsCount: 0,
        cycleCount: 0,
      };
    }
    return persisted.dailyLogins[userId];
  }

  app.get('/api/daily-login/:userId', (req, res) => {
    const userId = sanitizeText(req.params.userId, 64);
    if (!userId) {
      res.status(400).json({ error: 'User ID required.' });
      return;
    }
    const status = ensureDailyLoginStatus(userId);
    const now = Date.now();
    const lastClaim = status.lastClaimTimestamp;
    const isSameCalendarDay = lastClaim > 0 && Math.floor(now / 86400000) === Math.floor(lastClaim / 86400000);
    const hoursSinceLastClaim = lastClaim > 0 ? (now - lastClaim) / (1000 * 60 * 60) : 999;
    const canClaimToday = !isSameCalendarDay && hoursSinceLastClaim >= 18;

    res.json({
      rewards: SERVER_DAILY_LOGIN_REWARDS,
      status,
      canClaimToday,
      serverTime: now,
    });
  });

  app.post('/api/daily-login/claim', (req, res) => {
    const userId = sanitizeText(req.body?.userId, 64);
    if (!userId) {
      res.status(400).json({ error: 'User ID required.' });
      return;
    }
    const status = ensureDailyLoginStatus(userId);
    const now = Date.now();
    const lastClaim = status.lastClaimTimestamp;
    const isSameCalendarDay = lastClaim > 0 && Math.floor(now / 86400000) === Math.floor(lastClaim / 86400000);
    const hoursSinceLastClaim = lastClaim > 0 ? (now - lastClaim) / (1000 * 60 * 60) : 999;

    if (isSameCalendarDay || hoursSinceLastClaim < 18) {
      res.status(400).json({ error: 'You have already claimed your daily reward today! Come back tomorrow.' });
      return;
    }

    if (Array.isArray(status.claimedDays) && status.claimedDays.length >= 7) {
      status.claimedDays = [];
      status.cycleCount = (status.cycleCount || 0) + 1;
    }

    const nextDay = (status.claimedDays?.length || 0) + 1;
    const reward = SERVER_DAILY_LOGIN_REWARDS.find((r) => r.day === nextDay);
    if (!reward) {
      res.status(400).json({ error: 'Invalid reward day.' });
      return;
    }

    const wallet = ensureWallet(userId);
    wallet.coins += reward.coins;

    if (!persisted.userUnlocks) persisted.userUnlocks = {};
    if (!persisted.userUnlocks[userId]) persisted.userUnlocks[userId] = { vipLevel: 0, ownedItems: ['bag-rose'] };
    const unlocks = persisted.userUnlocks[userId];

    if (!persisted.userInventory) persisted.userInventory = {};
    if (!persisted.userInventory[userId]) persisted.userInventory[userId] = [];
    const inventory = persisted.userInventory[userId];

    for (const itemId of reward.itemIds) {
      if (!unlocks.ownedItems.includes(itemId)) {
        unlocks.ownedItems.push(itemId);
      }
      const storeItem = SERVER_STORE_ITEMS.find((s) => s.id === itemId);
      if (!inventory.some((i) => i.itemId === itemId)) {
        inventory.push({
          id: `inv-${crypto.randomUUID()}`,
          itemId,
          name: storeItem?.name || itemId,
          category: storeItem?.category || 'Frame',
          source: 'daily_login',
          sourceLabel: `Day ${nextDay} Daily Login`,
          acquiredAt: now,
          expiresAt: null,
        });
      }
    }

    if (reward.vipLevel && reward.vipLevel > unlocks.vipLevel) {
      unlocks.vipLevel = reward.vipLevel;
    }

    status.claimedDays.push(nextDay);
    status.lastClaimTimestamp = now;
    status.totalClaimsCount = (status.totalClaimsCount || 0) + 1;

    scheduleSave(persisted);
    syncUserWallet(userId);

    res.json({
      ok: true,
      claimedDay: nextDay,
      reward,
      status,
      wallet,
      inventory,
    });
  });

  // Transparent Lucky Backup System rules & audit history
  app.get('/api/lucky-backup/rules', (_req, res) => {
    res.json({
      tiers: LUCKY_BACKUP_TIERS,
      guaranteedReturn: false,
      fixed70Percent: false,
      maxLossPercent: 100,
      rngSource: 'crypto.randomInt(0, 10000)',
    });
  });

  app.get('/api/lucky-backup/history', (req, res) => {
    const userId = sanitizeText(req.query?.userId, 64);
    const roomId = sanitizeText(req.query?.roomId, 64);
    const allRounds = persisted.luckyRounds ?? [];
    const filtered = allRounds.filter((r) => {
      if (userId && r.senderId !== userId) return false;
      if (roomId && r.roomId !== roomId) return false;
      return true;
    });
    res.json({
      rounds: filtered.slice(0, 50),
      tiers: LUCKY_BACKUP_TIERS,
    });
  });

  app.get('/api/users/:userId/room', (req, res) => {
    const userId = sanitizeText(req.params.userId, 64);
    if (!userId) {
      res.status(400).json({ error: 'User ID required.' });
      return;
    }
    const room = findUserPermanentRoom(userId);
    res.json({ room: room ? buildRoomSummary(room) : null });
  });

  const BASE_COOKIE_OPTIONS = {
    httpOnly: true,
    secure: true,
    sameSite: 'none' as const,
    path: '/',
  };

  const STATE_COOKIE_BASE = {
    httpOnly: true,
    secure: true,
    sameSite: 'none' as const,
    path: '/auth',
  };

  const createOrLoadProviderAccount = (params: {
    authProvider: AuthProviderMethod;
    providerAccountId?: string;
    name: string;
    avatarColor?: string;
    photoURL?: string;
    email?: string;
    phone?: string;
    gender?: '' | 'Male' | 'Female' | 'Other';
    birthday?: string;
    bio?: string;
    forceNewAccount?: boolean;
  }) => {
    const existingUser =
      !params.forceNewAccount && params.providerAccountId
        ? persisted.users.find(
            (u) =>
              u.authProvider === params.authProvider &&
              u.providerAccountId === params.providerAccountId
          )
        : undefined;

    if (existingUser) {
      if (params.photoURL && !existingUser.photoURL) existingUser.photoURL = params.photoURL;
      if (params.email && !existingUser.email) existingUser.email = params.email;
      const wallet = ensureWallet(existingUser.id);
      const unlocks = ensureUserUnlocks(existingUser.id);
      const inventoryPayload = buildUserInventoryPayload(existingUser.id);
      existingUser.beans = wallet.beans;
      existingUser.svipLevel = Math.max(existingUser.svipLevel, unlocks.vipLevel);
      const permanentRoom = findUserPermanentRoom(existingUser.id);
      scheduleSave(persisted);
      return {
        user: existingUser,
        wallet,
        unlocks,
        inventoryItems: inventoryPayload.items,
        equippedByCategory: inventoryPayload.equippedByCategory,
        room: permanentRoom ? buildRoomSummary(permanentRoom) : null,
        recovered: true,
      };
    }

    const newId = `usr-${Date.now().toString(36)}-${crypto.randomBytes(4).toString('hex')}`;
    const newNumericId = generateUniqueNumericId(persisted.users);
    const wallet = ensureWallet(newId);
    const unlocks = ensureUserUnlocks(newId);
    const inventoryPayload = buildUserInventoryPayload(newId);
    const safeName = sanitizeText(params.name, 28) || `Member ${newNumericId.slice(-4)}`;

    const freshUser: DirectoryUser = {
      id: newId,
      numericId: newNumericId,
      name: safeName,
      avatarColor: sanitizeColor(params.avatarColor),
      photoURL: sanitizePhotoUrl(params.photoURL),
      bio: sanitizeText(params.bio, 140) || 'Here for live voice rooms, music, and friends forever.',
      birthday: sanitizeBirthday(params.birthday),
      gender: sanitizeGender(params.gender),
      level: 0,
      svipLevel: 0,
      beans: wallet.beans,
      authProvider: params.authProvider,
      providerAccountId: params.providerAccountId,
      email: params.email,
      phone: params.phone,
    };
    persisted.users.unshift(freshUser);
    if (persisted.users.length > 500) persisted.users.pop();
    scheduleSave(persisted);

    return {
      user: freshUser,
      wallet,
      unlocks,
      inventoryItems: inventoryPayload.items,
      equippedByCategory: inventoryPayload.equippedByCategory,
      room: null,
      recovered: false,
    };
  };

  app.get('/api/auth/providers', (_req, res) => {
    const googleConfigured = Boolean(
      process.env['GOOGLE_CLIENT_ID']?.trim() && process.env['GOOGLE_CLIENT_SECRET']?.trim()
    );
    const facebookConfigured = Boolean(
      process.env['FACEBOOK_APP_ID']?.trim() && process.env['FACEBOOK_APP_SECRET']?.trim()
    );
    const smsConfigured = Boolean(
      process.env['TWILIO_ACCOUNT_SID']?.trim() &&
        process.env['TWILIO_AUTH_TOKEN']?.trim() &&
        process.env['TWILIO_FROM_NUMBER']?.trim()
    );
    res.json({
      googleConfigured,
      facebookConfigured,
      smsConfigured,
      googleCallbackUrl: getRedirectUri('/auth/google/callback'),
      facebookCallbackUrl: getRedirectUri('/auth/facebook/callback'),
    });
  });

  app.get('/api/auth/url', (req, res) => {
    const providerParam = req.query['provider'] === 'facebook' ? 'facebook' : 'google';

    if (providerParam === 'google') {
      const clientId = process.env['GOOGLE_CLIENT_ID']?.trim();
      const clientSecret = process.env['GOOGLE_CLIENT_SECRET']?.trim();
      if (!clientId || !clientSecret) {
        res.status(503).json({
          error:
            'Google OAuth is not configured yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in Settings > Secrets.',
          missingSecrets: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'],
          callbackUrl: getRedirectUri('/auth/google/callback'),
        });
        return;
      }
      const { state, nonce } = createOAuthState('google');
      res.cookie(STATE_COOKIE_NAME, nonce, {
        ...STATE_COOKIE_BASE,
        maxAge: 10 * 60 * 1000,
      });
      const params = new URLSearchParams({
        client_id: clientId,
        redirect_uri: getRedirectUri('/auth/google/callback'),
        response_type: 'code',
        scope: 'openid email profile',
        access_type: 'online',
        prompt: 'select_account',
        state,
      });
      res.json({ url: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}` });
      return;
    }

    const fbAppId = process.env['FACEBOOK_APP_ID']?.trim();
    const fbAppSecret = process.env['FACEBOOK_APP_SECRET']?.trim();
    if (!fbAppId || !fbAppSecret) {
      res.status(503).json({
        error:
          'Facebook Login is not configured yet. Add FACEBOOK_APP_ID and FACEBOOK_APP_SECRET in Settings > Secrets.',
        missingSecrets: ['FACEBOOK_APP_ID', 'FACEBOOK_APP_SECRET'],
        callbackUrl: getRedirectUri('/auth/facebook/callback'),
      });
      return;
    }
    const { state, nonce } = createOAuthState('facebook');
    res.cookie(STATE_COOKIE_NAME, nonce, {
      ...STATE_COOKIE_BASE,
      maxAge: 10 * 60 * 1000,
    });
    const fbParams = new URLSearchParams({
      client_id: fbAppId,
      redirect_uri: getRedirectUri('/auth/facebook/callback'),
      response_type: 'code',
      scope: 'public_profile,email',
      state,
    });
    res.json({ url: `https://www.facebook.com/v20.0/dialog/oauth?${fbParams.toString()}` });
  });

  const handleOAuthCallback = async (
    req: express.Request,
    res: express.Response,
    forcedProvider?: OAuthProviderId
  ) => {
    const error = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
    const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
    const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
    const stateNonce = req.cookies?.[STATE_COOKIE_NAME] as string | undefined;

    res.clearCookie(STATE_COOKIE_NAME, STATE_COOKIE_BASE);

    const stateCheck = consumeOAuthState(state, stateNonce, forcedProvider);
    const provider: OAuthProviderId = forcedProvider || stateCheck.provider || 'google';
    if (error || !code || !stateCheck.valid) {
      res
        .status(400)
        .type('html')
        .send(renderOAuthCallbackHtml(false, provider, error || 'Invalid or expired OAuth state'));
      return;
    }

    try {
      if (provider === 'google') {
        const redirectUri = getRedirectUri('/auth/google/callback');
        const tokenResp = await fetch('https://oauth2.googleapis.com/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            grant_type: 'authorization_code',
            client_id: process.env['GOOGLE_CLIENT_ID'] || '',
            client_secret: process.env['GOOGLE_CLIENT_SECRET'] || '',
            code,
            redirect_uri: redirectUri,
          }),
        });
        const tokenData = (await tokenResp.json()) as { access_token?: string; error?: string };
        if (!tokenResp.ok || !tokenData.access_token) {
          throw new Error(tokenData.error || 'Google token exchange failed');
        }
        const profileResp = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
          headers: { Authorization: `Bearer ${tokenData.access_token}` },
        });
        const profile = (await profileResp.json()) as {
          sub?: string;
          name?: string;
          picture?: string;
          email?: string;
        };
        if (!profileResp.ok || !profile.sub) {
          throw new Error('Could not read Google user profile');
        }
        const account = createOrLoadProviderAccount({
          authProvider: 'google',
          providerAccountId: profile.sub,
          name: profile.name || profile.email?.split('@')[0] || 'Google User',
          photoURL: profile.picture,
          email: profile.email,
        });
        const sessionId = crypto.randomBytes(32).toString('hex');
        saveAuthSession(sessionId, account.user.id, 'google');
        res.cookie(SESSION_COOKIE_NAME, sessionId, {
          ...BASE_COOKIE_OPTIONS,
          maxAge: 7 * 24 * 60 * 60 * 1000,
        });
        res.type('html').send(renderOAuthCallbackHtml(true, 'google'));
        return;
      }

      const fbRedirectUri = getRedirectUri('/auth/facebook/callback');
      const tokenUrl = new URL('https://graph.facebook.com/v20.0/oauth/access_token');
      tokenUrl.searchParams.set('client_id', process.env['FACEBOOK_APP_ID'] || '');
      tokenUrl.searchParams.set('client_secret', process.env['FACEBOOK_APP_SECRET'] || '');
      tokenUrl.searchParams.set('redirect_uri', fbRedirectUri);
      tokenUrl.searchParams.set('code', code);

      const fbTokenResp = await fetch(tokenUrl.toString());
      const fbTokenData = (await fbTokenResp.json()) as {
        access_token?: string;
        error?: { message?: string };
      };
      if (!fbTokenResp.ok || !fbTokenData.access_token) {
        throw new Error(fbTokenData.error?.message || 'Facebook token exchange failed');
      }

      const fbProfileUrl = new URL('https://graph.facebook.com/me');
      fbProfileUrl.searchParams.set('fields', 'id,name,picture.type(large),email');
      fbProfileUrl.searchParams.set('access_token', fbTokenData.access_token);
      const fbProfileResp = await fetch(fbProfileUrl.toString());
      const fbProfile = (await fbProfileResp.json()) as {
        id?: string;
        name?: string;
        email?: string;
        picture?: { data?: { url?: string } };
      };
      if (!fbProfileResp.ok || !fbProfile.id) {
        throw new Error('Could not read Facebook user profile');
      }
      const account = createOrLoadProviderAccount({
        authProvider: 'facebook',
        providerAccountId: fbProfile.id,
        name: fbProfile.name || 'Facebook User',
        photoURL: fbProfile.picture?.data?.url,
        email: fbProfile.email,
      });
      const sessionId = crypto.randomBytes(32).toString('hex');
      saveAuthSession(sessionId, account.user.id, 'facebook');
      res.cookie(SESSION_COOKIE_NAME, sessionId, {
        ...BASE_COOKIE_OPTIONS,
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });
      res.type('html').send(renderOAuthCallbackHtml(true, 'facebook'));
    } catch (err) {
      console.error('OAuth callback error:', err);
      res
        .status(500)
        .type('html')
        .send(
          renderOAuthCallbackHtml(
            false,
            provider,
            err instanceof Error ? err.message : 'Authentication failed'
          )
        );
    }
  };

  app.get(['/auth/google/callback', '/auth/google/callback/'], (req, res) => {
    void handleOAuthCallback(req, res, 'google');
  });

  app.get(['/auth/facebook/callback', '/auth/facebook/callback/'], (req, res) => {
    void handleOAuthCallback(req, res, 'facebook');
  });

  app.get(['/auth/callback', '/auth/callback/'], (req, res) => {
    void handleOAuthCallback(req, res);
  });

  app.get('/api/auth/session', (req, res) => {
    const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    const session = getAuthSession(sid);
    if (!session) {
      res.json({ authenticated: false });
      return;
    }
    const matchedUser = persisted.users.find((u) => u.id === session.userId);
    if (!matchedUser) {
      res.json({ authenticated: false });
      return;
    }
    const wallet = ensureWallet(matchedUser.id);
    const unlocks = ensureUserUnlocks(matchedUser.id);
    const inventoryPayload = buildUserInventoryPayload(matchedUser.id);
    const permanentRoom = findUserPermanentRoom(matchedUser.id);
    res.json({
      authenticated: true,
      authProvider: matchedUser.authProvider || session.provider,
      user: { ...matchedUser, beans: wallet.beans },
      wallet,
      unlocks,
      inventoryItems: inventoryPayload.items,
      equippedByCategory: inventoryPayload.equippedByCategory,
      room: permanentRoom ? buildRoomSummary(permanentRoom) : null,
      recovered: Boolean(permanentRoom || matchedUser.level > 0 || wallet.coins > 0),
    });
  });

  app.post('/api/auth/phone/send-otp', async (req, res) => {
    const countryCode = String(req.body?.countryCode ?? '91');
    const phoneInput = String(req.body?.phone ?? '');
    const normalized = normalizePhoneNumber(countryCode, phoneInput);
    if (!normalized) {
      res.status(400).json({ error: 'Enter a valid mobile number (7–14 digits).' });
      return;
    }

    const otpResult = createPhoneOtp(normalized);
    if (otpResult.retryAfterSec) {
      res.status(429).json({
        error: `Please wait ${otpResult.retryAfterSec}s before requesting a new OTP.`,
      });
      return;
    }

    const code = otpResult.code!;
    const sid = process.env['TWILIO_ACCOUNT_SID']?.trim();
    const token = process.env['TWILIO_AUTH_TOKEN']?.trim();
    const fromNumber = process.env['TWILIO_FROM_NUMBER']?.trim();

    if (sid && token && fromNumber) {
      try {
        const twilioUrl = `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`;
        const smsRes = await fetch(twilioUrl, {
          method: 'POST',
          headers: {
            Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString('base64')}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: new URLSearchParams({
            To: normalized,
            From: fromNumber,
            Body: `Your Chinki Party Live verification code is ${code}. Valid for 5 minutes.`,
          }),
        });
        if (!smsRes.ok) {
          throw new Error('SMS gateway rejected the request.');
        }
        res.json({
          ok: true,
          phone: normalized,
          smsDelivered: true,
          message: `Verification OTP sent via SMS to ${normalized}.`,
        });
        return;
      } catch (err) {
        res.status(500).json({
          error: err instanceof Error ? err.message : 'Failed to deliver SMS OTP.',
        });
        return;
      }
    }

    res.json({
      ok: true,
      phone: normalized,
      smsDelivered: false,
      previewOtp: code,
      message: `SMS gateway not configured — verification code issued for ${normalized}.`,
    });
  });

  app.post('/api/auth/phone/verify-otp', (req, res) => {
    const countryCode = String(req.body?.countryCode ?? '91');
    const phoneInput = String(req.body?.phone ?? '');
    const code = String(req.body?.code ?? '');
    const displayName = sanitizeText(req.body?.name, 28);
    const forceNewAccount = Boolean(req.body?.forceNewAccount);

    const normalized = normalizePhoneNumber(countryCode, phoneInput);
    if (!normalized) {
      res.status(400).json({ error: 'Invalid mobile number.' });
      return;
    }

    const check = verifyPhoneOtp(normalized, code);
    if (!check.ok) {
      res.status(400).json({ error: check.error || 'OTP verification failed.' });
      return;
    }

    const account = createOrLoadProviderAccount({
      authProvider: 'phone',
      providerAccountId: normalized,
      name: displayName || `User ${normalized.slice(-4)}`,
      avatarColor: sanitizeColor(req.body?.avatarColor),
      photoURL: sanitizePhotoUrl(req.body?.photoURL),
      gender: sanitizeGender(req.body?.gender),
      birthday: sanitizeBirthday(req.body?.birthday),
      email: sanitizeEmail(req.body?.email),
      phone: normalized,
      forceNewAccount,
    });

    const sessionId = crypto.randomBytes(32).toString('hex');
    saveAuthSession(sessionId, account.user.id, 'phone');
    res.cookie(SESSION_COOKIE_NAME, sessionId, {
      ...BASE_COOKIE_OPTIONS,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    res.json({
      ...account,
      authProvider: 'phone' as AuthMethod,
    });
  });

  app.post('/api/auth/email-login', (req, res) => {
    const email = sanitizeEmail(req.body?.email);
    if (!email) {
      res.status(400).json({ error: 'Please enter a valid Gmail or email address.' });
      return;
    }
    const displayName = sanitizeText(req.body?.name, 28) || email.split('@')[0] || 'Member';
    const forceNewAccount = req.body?.forceNewAccount !== false;

    const account = createOrLoadProviderAccount({
      authProvider: 'email',
      providerAccountId: email,
      name: displayName,
      avatarColor: sanitizeColor(req.body?.avatarColor),
      photoURL: sanitizePhotoUrl(req.body?.photoURL),
      email,
      forceNewAccount,
    });

    const sessionId = crypto.randomBytes(32).toString('hex');
    saveAuthSession(sessionId, account.user.id, 'email');
    res.cookie(SESSION_COOKIE_NAME, sessionId, {
      ...BASE_COOKIE_OPTIONS,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    res.json({
      ...account,
      authProvider: 'email' as AuthMethod,
    });
  });

  app.post('/api/auth/provider-login', (req, res) => {
    const providerRaw = req.body?.provider;
    const provider: 'google' | 'facebook' = providerRaw === 'facebook' ? 'facebook' : 'google';
    const email = sanitizeEmail(req.body?.email);
    const cleanName = sanitizeText(req.body?.name, 28);
    const forceNewAccount = req.body?.forceNewAccount !== false;

    if (provider === 'google' && !email) {
      res.status(400).json({ error: 'Please enter your Google / Gmail address.' });
      return;
    }
    if (provider === 'facebook' && !cleanName && !email) {
      res.status(400).json({ error: 'Please enter your Facebook name or email address.' });
      return;
    }

    const displayName =
      cleanName || (email ? email.split('@')[0] : provider === 'facebook' ? 'Facebook User' : 'Google User');

    const account = createOrLoadProviderAccount({
      authProvider: provider,
      providerAccountId: email || `${provider}:${displayName.toLowerCase()}`,
      name: displayName,
      avatarColor: sanitizeColor(req.body?.avatarColor),
      photoURL: sanitizePhotoUrl(req.body?.photoURL),
      email,
      forceNewAccount,
    });

    const sessionId = crypto.randomBytes(32).toString('hex');
    saveAuthSession(sessionId, account.user.id, provider);
    res.cookie(SESSION_COOKIE_NAME, sessionId, {
      ...BASE_COOKIE_OPTIONS,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    res.json({
      ...account,
      authProvider: provider as AuthMethod,
    });
  });

  app.post('/api/auth/logout', (req, res) => {
    const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    if (sid && !isAllowedRequestOrigin(req.headers.origin)) {
      res.status(403).json({ error: 'Forbidden origin' });
      return;
    }
    deleteAuthSession(sid);
    res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
    res.json({ ok: true });
  });

  app.post('/api/auth/login', (req, res) => {
    const recoverId = sanitizeText(req.body?.recoverId, 64);
    if (recoverId) {
      const matchedUser = persisted.users.find(
        (u) => u.numericId === recoverId || u.id === recoverId
      );
      const matchedRoom = persisted.rooms.find(
        (r) =>
          r.ownerUserId === recoverId ||
          r.hostId === recoverId ||
          r.hostNumericId === recoverId
      );
      if (!matchedUser && !matchedRoom) {
        res.status(404).json({ error: 'No account found with that Numeric ID.' });
        return;
      }
      const userId = matchedUser?.id || matchedRoom!.ownerUserId || matchedRoom!.hostId;
      const wallet = ensureWallet(userId);
      const resolvedUser: DirectoryUser = matchedUser
        ? { ...matchedUser, beans: wallet.beans }
        : {
            id: userId,
            numericId: matchedRoom!.hostNumericId,
            name: matchedRoom!.hostName,
            avatarColor: matchedRoom!.hostColor,
            photoURL: matchedRoom!.hostPhotoURL,
            bio: 'Here for live voice rooms, music, and friends forever.',
            birthday: '',
            gender: '',
            level: 0,
            svipLevel: 0,
            beans: wallet.beans,
            authProvider: 'id',
          };
      if (!matchedUser) {
        persisted.users.unshift(resolvedUser);
      }
      const permanentRoom = findUserPermanentRoom(userId);
      const unlocks = ensureUserUnlocks(userId);
      const inventoryPayload = buildUserInventoryPayload(userId);
      if (unlocks.vipLevel > resolvedUser.svipLevel) {
        resolvedUser.svipLevel = unlocks.vipLevel;
      }
      scheduleSave(persisted);
      res.json({
        user: resolvedUser,
        wallet,
        unlocks,
        inventoryItems: inventoryPayload.items,
        equippedByCategory: inventoryPayload.equippedByCategory,
        room: permanentRoom ? buildRoomSummary(permanentRoom) : null,
        recovered: true,
        authProvider: resolvedUser.authProvider || 'id',
      });
      return;
    }

    const name = sanitizeText(req.body?.name, 28);
    if (name.length < 2) {
      res.status(400).json({ error: 'Please enter your display name (at least 2 characters).' });
      return;
    }
    const account = createOrLoadProviderAccount({
      authProvider: 'id',
      name,
      avatarColor: sanitizeColor(req.body?.avatarColor),
      photoURL: sanitizePhotoUrl(req.body?.photoURL),
      gender: sanitizeGender(req.body?.gender),
      birthday: sanitizeBirthday(req.body?.birthday),
      bio: req.body?.bio,
      forceNewAccount: true,
    });
    res.json({
      ...account,
      authProvider: 'id',
    });
  });

  app.get('/api/rooms/:id', (req, res) => {
    const room = persisted.rooms.find((r) => r.id === req.params.id);
    if (!room) {
      res.status(404).json({ error: 'Party room not found.' });
      return;
    }
    if (room.isActive === false) {
      const requesterId = sanitizeText(req.query?.userId, 64);
      if (requesterId && (room.ownerUserId === requesterId || room.hostId === requesterId)) {
        room.isActive = true;
        ensureRoomSeats(room);
        scheduleSave(persisted);
        broadcastRoomsList();
      } else {
        res.status(403).json({ error: 'This room is currently closed by the owner.' });
        return;
      }
    }
    res.json({ room: buildFullRoom(room) });
  });

  app.post('/api/rooms/:id/status', (req, res) => {
    const room = persisted.rooms.find((r) => r.id === req.params.id);
    if (!room) {
      res.status(404).json({ error: 'Party room not found.' });
      return;
    }
    const userId = sanitizeText(req.body?.userId, 64);
    if (!userId || (room.ownerUserId !== userId && room.hostId !== userId)) {
      res.status(403).json({ error: 'Only the room owner can turn this room ON or OFF.' });
      return;
    }
    const nextActive = Boolean(req.body?.isActive);
    room.isActive = nextActive;

    if (nextActive) {
      const ownerRecord = persisted.users.find((u) => u.id === userId);
      if (ownerRecord) {
        if (ownerRecord.name && !/^Guest\s+\d+$/i.test(ownerRecord.name)) {
          room.hostName = ownerRecord.name;
        }
        if (ownerRecord.numericId) room.hostNumericId = ownerRecord.numericId;
        if (ownerRecord.avatarColor) room.hostColor = ownerRecord.avatarColor;
        if (ownerRecord.photoURL) room.hostPhotoURL = ownerRecord.photoURL;
      }
      ensureRoomSeats(room);
    } else {
      const seats = liveSeats.get(room.id);
      if (seats) {
        for (const seat of seats) {
          seat.userId = null;
          seat.userName = null;
          seat.numericId = null;
          seat.avatarColor = null;
          seat.photoURL = null;
          seat.isMuted = true;
          seat.isSpeaking = false;
          seat.handRaised = false;
        }
      }
      for (const c of clients) {
        if (c.roomId === room.id) {
          c.roomId = null;
          sendJson(c.ws, { type: 'room:deleted', roomId: room.id });
        }
      }
    }

    scheduleSave(persisted);
    broadcastRoomsList();
    res.json({ ok: true, room: buildRoomSummary(room) });
  });

  // Authoritative One-User-One-Permanent-Room endpoint: never creates a duplicate room for the same ownerUserId
  app.post('/api/rooms', (req, res) => {
    const title = sanitizeText(req.body?.title, 60);
    const description = sanitizeText(req.body?.description, 180);
    const hostId = sanitizeText(req.body?.hostId, 64);
    const hostNumericId = sanitizeText(req.body?.hostNumericId, 16) || (hostId ? makeNumericId(hostId) : '');
    const hostName = sanitizeText(req.body?.hostName, 32);
    if (!isRealAuthenticatedIdentity(hostId, hostName) || /^Test\s+Owner/i.test(title)) {
      res.status(401).json({ error: 'Please sign in with a valid account before creating a room.' });
      return;
    }
    const hostColor = sanitizeColor(req.body?.hostColor);
    const hostPhotoURL = sanitizePhotoUrl(req.body?.hostPhotoURL);
    const categoryInput = req.body?.category as RoomCategory;
    const category: RoomCategory = ALLOWED_CATEGORIES.includes(categoryInput) ? categoryInput : 'Celebration';
    const trackInput = req.body?.trackId as DjTrackId;
    const trackId: DjTrackId = ALLOWED_TRACKS.includes(trackInput) ? trackInput : 'dholak';
    const requestedCover = typeof req.body?.coverImage === 'string' ? req.body.coverImage : '';
    const coverImage =
      COVER_IMAGES.includes(requestedCover)
        ? requestedCover
        : sanitizePhotoUrl(requestedCover) || COVER_IMAGES[0];
    const maxSeats: 8 | 10 | 15 =
      req.body?.maxSeats === 15 ? 15 : req.body?.maxSeats === 10 ? 10 : 8;

    // One User One Room rule: if this user already owns a permanent room, reactivate & return it instead of creating a duplicate
    const existingPermanentRoom = findUserPermanentRoom(hostId);
    if (existingPermanentRoom) {
      existingPermanentRoom.isActive = true;
      existingPermanentRoom.hostName = hostName;
      existingPermanentRoom.hostColor = hostColor;
      if (hostPhotoURL) existingPermanentRoom.hostPhotoURL = hostPhotoURL;
      ensureRoomSeats(existingPermanentRoom);
      scheduleSave(persisted);
      broadcastRoomsList();
      res.status(200).json({ room: buildFullRoom(existingPermanentRoom), existingRoom: true });
      return;
    }

    if (title.length < 2) {
      res.status(400).json({ error: 'Please enter a room title.' });
      return;
    }

    const slug = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 32);
    const id = `${slug || 'party'}-${crypto.randomBytes(2).toString('hex')}`;
    const numericId = makeNumericId(`${id}-${Date.now()}`);
    const now = Date.now();
    const announcement =
      sanitizeText(req.body?.announcement, 180) ||
      'Be respectful on the mic, enjoy the music, and welcome every guest!';
    const welcomeMessage =
      sanitizeText(req.body?.welcomeMessage, 180) ||
      description ||
      `Welcome to ${title}! Take an open mic seat or tap Go to Chat.`;

    const newRoom: PersistedRoom = {
      id,
      numericId,
      title,
      description: description || welcomeMessage,
      announcement,
      welcomeMessage,
      category,
      ownerUserId: hostId,
      isActive: true,
      hostId,
      hostNumericId,
      hostName,
      hostColor,
      hostPhotoURL,
      coverImage,
      createdAt: now,
      totalGifts: 0,
      maxSeats,
      followers: [],
      poll: null,
      dj: {
        isPlaying: false,
        trackId,
        bpm: trackId === 'lofi' ? 78 : trackId === 'acoustic' ? 92 : trackId === 'house' ? 120 : 112,
        volume: 0.65,
        updatedBy: hostName,
      },
      messages: [
        {
          id: `sys-${crypto.randomUUID()}`,
          roomId: id,
          userId: 'system',
          userName: hostName,
          avatarColor: hostColor,
          text: welcomeMessage,
          kind: 'system',
          timestamp: now,
        },
      ],
    };

    persisted.rooms.unshift(newRoom);
    liveSeats.set(newRoom.id, makeDefaultSeats(maxSeats, hostId, hostNumericId, hostName, hostColor, hostPhotoURL));
    pushNotification(`${hostName} went live`, `${newRoom.title} · ID ${numericId}`, newRoom.id);
    scheduleSave(persisted);
    broadcastRoomsList();

    res.status(201).json({ room: buildFullRoom(newRoom), existingRoom: false });
  });

  app.post('/api/rooms/:id/follow', (req, res) => {
    const room = persisted.rooms.find((r) => r.id === req.params.id);
    const userId = sanitizeText(req.body?.userId, 64);
    const userName = sanitizeText(req.body?.userName, 32) || 'Guest';
    if (!room || !userId) {
      res.status(404).json({ error: 'Room not found.' });
      return;
    }
    const idx = room.followers.indexOf(userId);
    let following = false;
    if (idx >= 0) {
      room.followers.splice(idx, 1);
    } else {
      room.followers.push(userId);
      following = true;
      pushNotification('New follower', `${userName} followed ${room.hostName}`, room.id);
    }
    scheduleSave(persisted);
    broadcastRoomsList();
    res.json({ following, followersCount: room.followers.length });
  });

  // Authoritative Recharge Store & Server-Side Payment Verification Endpoints
  app.get('/api/recharge/packages', (_req, res) => {
    res.json({
      packages: SERVER_RECHARGE_PACKAGES,
      paymentMethods: ['google_pay', 'paytm'],
      gatewayMode: isLivePaytmConfigured() ? 'live_paytm' : 'upi_intent',
    });
  });

  app.post('/api/recharge/create-order', (req, res) => {
    const userId = sanitizeText(req.body?.userId, 64);
    const numericId = sanitizeText(req.body?.numericId, 16) || makeNumericId(userId || 'guest');
    const userName = sanitizeText(req.body?.userName, 32) || 'Member';
    const packageId = sanitizeText(req.body?.packageId, 32);
    const paymentMethod: PaymentMethod | null =
      req.body?.paymentMethod === 'google_pay'
        ? 'google_pay'
        : req.body?.paymentMethod === 'paytm'
        ? 'paytm'
        : null;

    if (!userId || !paymentMethod) {
      res.status(400).json({ error: 'Valid userId and payment method (Google Pay or Paytm) required.' });
      return;
    }
    const pkg = SERVER_RECHARGE_PACKAGES.find((p) => p.id === packageId);
    if (!pkg) {
      res.status(400).json({ error: 'Invalid recharge package selected.' });
      return;
    }

    const orderId = `ORD-${Date.now().toString(36).toUpperCase()}-${crypto
      .randomBytes(3)
      .toString('hex')
      .toUpperCase()}`;
    const orderToken = computeOrderSignature({
      orderId,
      userId,
      packageId: pkg.id,
      amountInr: pkg.amountInr,
      paymentMethod,
    });
    const { upiUrl, merchantVpa } = buildGatewayUpiUrl({
      paymentMethod,
      orderId,
      amountInr: pkg.amountInr,
      packageLabel: `INR ${pkg.amountInr}`,
    });

    const newOrder: PaymentOrder = {
      orderId,
      receiptNumber: null,
      userId,
      numericId,
      userName,
      packageId: pkg.id,
      amountInr: pkg.amountInr,
      baseCoins: pkg.baseCoins,
      bonusCoins: pkg.bonusCoins,
      totalCoins: pkg.totalCoins,
      vipLevel: pkg.vipLevel,
      rewards: [...pkg.rewards],
      rewardItemIds: [...pkg.rewardItemIds],
      paymentMethod,
      status: 'pending',
      transactionRef: null,
      orderToken,
      upiUrl,
      merchantVpa,
      gatewayMode: isLivePaytmConfigured() ? 'live_paytm' : 'upi_intent',
      createdAt: Date.now(),
      verifiedAt: null,
    };

    if (!persisted.paymentOrders) persisted.paymentOrders = [];
    persisted.paymentOrders.unshift(newOrder);
    if (persisted.paymentOrders.length > 500) persisted.paymentOrders.splice(500);
    scheduleSave(persisted);

    res.status(201).json({ order: newOrder });
  });

  app.post('/api/recharge/verify-payment', async (req, res) => {
    const orderId = sanitizeText(req.body?.orderId, 64);
    const userId = sanitizeText(req.body?.userId, 64);
    const orderToken = typeof req.body?.orderToken === 'string' ? req.body.orderToken.trim() : '';
    const rawRef = sanitizeText(req.body?.transactionRef, 48).replace(/[^A-Za-z0-9]/g, '');

    if (!orderId || !userId || !orderToken) {
      res.status(400).json({ error: 'Order ID, user ID, and server order token are required.' });
      return;
    }

    const order = (persisted.paymentOrders ?? []).find((o) => o.orderId === orderId);
    if (!order) {
      res.status(404).json({ error: 'Recharge order not found.' });
      return;
    }
    if (order.userId !== userId) {
      res.status(403).json({ error: 'You are not authorized to verify this order.' });
      return;
    }
    if (!verifyOrderSignature(order, orderToken)) {
      res.status(403).json({ error: 'Payment signature verification failed.' });
      return;
    }

    // Strict Duplicate Order Lock: never credit the same order twice
    if (order.status === 'paid') {
      res.status(409).json({
        error: 'Duplicate payment rejected: coins and rewards for this order were already credited.',
        duplicate: true,
        order,
      });
      return;
    }

    // Authoritative package lookup (never trust client coin or amount fields)
    const pkg = SERVER_RECHARGE_PACKAGES.find((p) => p.id === order.packageId);
    if (!pkg || pkg.amountInr !== order.amountInr) {
      order.status = 'failed';
      order.failureReason = 'Package amount mismatch';
      scheduleSave(persisted);
      res.status(400).json({ error: 'Package verification failed.' });
      return;
    }

    if (
      req.body?.paidAmountInr !== undefined &&
      Math.abs(Number(req.body.paidAmountInr) - pkg.amountInr) > 0.01
    ) {
      order.status = 'failed';
      order.failureReason = 'Amount mismatch';
      scheduleSave(persisted);
      res.status(400).json({ error: `Paid amount must match ₹${pkg.amountInr}.` });
      return;
    }

    let verifiedRef = rawRef.toUpperCase();

    // If Paytm live merchant credentials are configured, verify directly with Paytm Order Status API
    if (order.paymentMethod === 'paytm' && isLivePaytmConfigured()) {
      try {
        const paytmMid = process.env.PAYTM_MERCHANT_ID!.trim();
        const paytmKey = process.env.PAYTM_MERCHANT_KEY!.trim();
        const statusBodyObj = { mid: paytmMid, orderId: order.orderId };
        const checksum = crypto
          .createHmac('sha256', paytmKey)
          .update(JSON.stringify(statusBodyObj))
          .digest('hex');

        const paytmResp = await fetch('https://securegw.paytm.in/v3/order/status', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            body: statusBodyObj,
            head: { signature: checksum },
          }),
        });
        const paytmData = (await paytmResp.json()) as {
          body?: {
            resultInfo?: { resultStatus?: string; resultMsg?: string };
            txnId?: string;
            bankTxnId?: string;
            txnAmount?: string;
          };
        };
        const status = paytmData?.body?.resultInfo?.resultStatus;
        const paidAmt = Number(paytmData?.body?.txnAmount || 0);
        if (status !== 'TXN_SUCCESS' || Math.abs(paidAmt - pkg.amountInr) > 0.01) {
          order.status = 'failed';
          order.failureReason = paytmData?.body?.resultInfo?.resultMsg || 'Paytm verification failed';
          scheduleSave(persisted);
          res.status(402).json({ error: order.failureReason });
          return;
        }
        const gatewayTxn = (paytmData.body?.txnId || paytmData.body?.bankTxnId || '').replace(
          /[^A-Za-z0-9]/g,
          ''
        );
        if (gatewayTxn.length >= 8) {
          verifiedRef = gatewayTxn.toUpperCase();
        }
      } catch {
        res.status(502).json({ error: 'Could not reach Paytm verification gateway.' });
        return;
      }
    }

    if (verifiedRef.length < 8 || verifiedRef.length > 32) {
      res.status(400).json({
        error: 'Enter a valid 8–32 character UPI / Transaction Reference (UTR) to verify payment.',
      });
      return;
    }

    // Strict Duplicate UTR / Transaction Reference Lock across all orders
    if (!persisted.usedTransactionRefs) persisted.usedTransactionRefs = [];
    if (persisted.usedTransactionRefs.includes(verifiedRef)) {
      res.status(409).json({
        error: `Duplicate transaction reference (${verifiedRef}) blocked. Coins were already credited for this payment.`,
        duplicate: true,
      });
      return;
    }

    // Atomic credit ONLY AFTER all server-side verification checks pass
    const wallet = ensureWallet(userId);
    wallet.coins += pkg.totalCoins;

    const now = Date.now();
    const unlocks = ensureUserUnlocks(userId);
    const equipped = ensureUserEquipped(userId);
    ensureUserInventory(userId);

    if (pkg.vipLevel > unlocks.vipLevel) {
      unlocks.vipLevel = pkg.vipLevel;
    }
    if (pkg.vipLevel > 0) {
      const vipSourceLabel = `₹${pkg.amountInr} ${order.paymentMethod === 'google_pay' ? 'Google Pay' : 'Paytm'}`;
      const vipPass = makeVipPassRecord(
        pkg.vipLevel,
        'vip_reward',
        vipSourceLabel,
        now,
        now + VIP_PASS_DURATION_MS,
        false
      );
      upsertInventoryItem(userId, vipPass);
      equipped.VIP = vipPass.itemId;
    }
    for (const itemId of pkg.rewardItemIds) {
      if (!unlocks.ownedItems.includes(itemId)) {
        unlocks.ownedItems.push(itemId);
      }
      const storeItem = SERVER_STORE_ITEMS.find((s) => s.id === itemId);
      if (storeItem) {
        upsertInventoryItem(
          userId,
          makeInventoryRecordFromStoreItem(
            storeItem,
            'vip_reward',
            `VIP ${pkg.vipLevel} Reward`,
            now,
            null
          )
        );
        equipped[storeItem.category] = storeItem.id;
      }
    }

    const dirUser = persisted.users.find((u) => u.id === userId);
    if (dirUser && unlocks.vipLevel > dirUser.svipLevel) {
      dirUser.svipLevel = unlocks.vipLevel;
    }

    const receiptNumber = `RCP-${Date.now().toString(36).toUpperCase()}-${crypto
      .randomBytes(2)
      .toString('hex')
      .toUpperCase()}`;

    order.status = 'paid';
    order.transactionRef = verifiedRef;
    order.receiptNumber = receiptNumber;
    order.verifiedAt = now;
    order.failureReason = undefined;
    persisted.usedTransactionRefs.push(verifiedRef);

    const inventoryPayload = buildUserInventoryPayload(userId);

    pushNotification(
      'Recharge Verified',
      `₹${pkg.amountInr} via ${
        order.paymentMethod === 'google_pay' ? 'Google Pay' : 'Paytm'
      } credited +${pkg.totalCoins.toLocaleString()} Coins${
        pkg.vipLevel > 0 ? ` + VIP ${pkg.vipLevel}` : ''
      }.`
    );

    scheduleSave(persisted);
    syncUserWallet(userId);

    res.json({
      ok: true,
      order,
      receipt: buildPaymentReceipt(order),
      wallet,
      unlocks,
      inventoryItems: inventoryPayload.items,
      equippedByCategory: inventoryPayload.equippedByCategory,
    });
  });

  app.get('/api/recharge/history', (req, res) => {
    const userId = sanitizeText(req.query?.userId, 64);
    if (!userId) {
      res.status(400).json({ error: 'User ID required.' });
      return;
    }
    const orders = (persisted.paymentOrders ?? [])
      .filter((o) => o.userId === userId)
      .slice(0, 60)
      .map((o) => ({
        ...o,
        orderToken: undefined,
      }));
    res.json({ orders });
  });

  app.get('/api/recharge/receipt/:orderId', (req, res) => {
    const userId = sanitizeText(req.query?.userId, 64);
    const orderId = sanitizeText(req.params.orderId, 64);
    if (!userId || !orderId) {
      res.status(400).json({ error: 'Order ID and User ID required.' });
      return;
    }
    const order = (persisted.paymentOrders ?? []).find((o) => o.orderId === orderId);
    if (!order) {
      res.status(404).json({ error: 'Receipt not found.' });
      return;
    }
    if (order.userId !== userId) {
      res.status(403).json({ error: 'Access denied for this receipt.' });
      return;
    }
    if (order.status !== 'paid') {
      res.status(400).json({ error: 'Receipt is available only after payment verification.' });
      return;
    }
    res.json({ receipt: buildPaymentReceipt(order) });
  });

  const activeWalletExchangeLocks = new Set<string>();

  function getUserIdentifiers(userId: string): { id: string; numericId: string; name: string } {
    const dirUser = persisted.users.find((u) => u.id === userId || u.numericId === userId);
    const liveClient = Array.from(clients).find((c) => c.userId === userId);
    const numericId = dirUser?.numericId || liveClient?.numericId || '';
    const name = dirUser?.name || liveClient?.userName || userId.slice(0, 12);
    return { id: userId, numericId, name };
  }

  function isWalletExchangeAdmin(userId: string): boolean {
    if (!userId) return false;
    const envOwner = process.env.OWNER_USER_ID ? sanitizeText(process.env.OWNER_USER_ID, 64) : '';
    if (envOwner && userId === envOwner) return true;
    return isAuthorizedLuckyAdmin(userId);
  }

  function evaluateWalletExchangeAccess(
    userId: string,
    settings: WalletExchangeSettings
  ): { allowed: boolean; reason?: string } {
    const isAdmin = isWalletExchangeAdmin(userId);
    const { numericId } = getUserIdentifiers(userId);
    const matchesList = (list: string[]) =>
      list.includes(userId) || Boolean(numericId && list.includes(numericId));

    if (!settings.enabled && !isAdmin) {
      return { allowed: false, reason: 'Wallet exchange is currently paused by the Owner.' };
    }
    if (!settings.enabled && isAdmin) {
      return { allowed: false, reason: 'Wallet exchange is paused (turn it ON in Owner Settings).' };
    }
    if (!isAdmin && matchesList(settings.blockedUserIds)) {
      return { allowed: false, reason: 'Exchange permission is disabled for your account.' };
    }
    if (!isAdmin && settings.restrictedMode && !matchesList(settings.allowedUserIds)) {
      return {
        allowed: false,
        reason: 'Exchange is restricted to approved users only. Contact the Owner.',
      };
    }
    return { allowed: true };
  }

  app.get('/api/wallet/exchange', (req, res) => {
    const userId = sanitizeText(req.query?.userId, 64);
    if (!userId) {
      res.status(400).json({ error: 'User ID required.' });
      return;
    }
    const wallet = ensureWallet(userId);
    const { settings, history } = ensureWalletExchangeState();
    const canManage = isWalletExchangeAdmin(userId);
    const access = evaluateWalletExchangeAccess(userId, settings);
    const userHistory = history.filter((tx) => tx.userId === userId).slice(0, 100);
    res.json({
      wallet: {
        coins: Math.max(0, Math.floor(wallet.coins)),
        beans: Math.max(0, Math.floor(wallet.beans)),
        gems: Math.max(0, Math.floor(wallet.gems)),
      },
      settings,
      history: userHistory,
      ...(canManage ? { allHistory: history.slice(0, 200) } : {}),
      canManage,
      userCanExchange: access.allowed,
      blockReason: access.reason,
    });
  });

  app.post('/api/wallet/exchange', (req, res) => {
    const userId = sanitizeText(req.body?.userId, 64);
    const directionRaw = req.body?.direction;
    const idempotencyKey = sanitizeText(req.body?.idempotencyKey, 128);
    const rawAmount = Number(req.body?.amount);

    if (!userId) {
      res.status(400).json({ error: 'User ID required.' });
      return;
    }
    if (directionRaw !== 'coins_to_diamonds' && directionRaw !== 'diamonds_to_coins') {
      res.status(400).json({ error: 'Invalid exchange direction.' });
      return;
    }
    const direction: WalletExchangeDirection = directionRaw;
    if (!idempotencyKey || idempotencyKey.length < 8) {
      res.status(400).json({ error: 'Missing valid transaction key.' });
      return;
    }
    if (!Number.isFinite(rawAmount) || !Number.isInteger(rawAmount) || rawAmount <= 0) {
      res.status(400).json({ error: 'Enter a valid positive whole amount.' });
      return;
    }

    const { settings, history, idempotency } = ensureWalletExchangeState();

    // Double-exchange protection: check existing idempotency key first
    const existingTxId = idempotency[idempotencyKey];
    if (existingTxId) {
      const existingTx = history.find((t) => t.txId === existingTxId) || null;
      res.status(409).json({
        ok: false,
        duplicate: true,
        error: 'Duplicate exchange request blocked. This transaction was already completed.',
        tx: existingTx,
      });
      return;
    }

    // Per-user re-entrancy lock
    if (activeWalletExchangeLocks.has(userId)) {
      res.status(429).json({
        ok: false,
        duplicate: true,
        error: 'Another exchange is already processing. Please wait.',
      });
      return;
    }

    activeWalletExchangeLocks.add(userId);
    try {
      // Permission validation
      const access = evaluateWalletExchangeAccess(userId, settings);
      if (!access.allowed) {
        res.status(403).json({ error: access.reason || 'Exchange is not allowed right now.' });
        return;
      }

      if (direction === 'coins_to_diamonds' && !settings.allowCoinsToDiamonds) {
        res.status(403).json({ error: 'Coins to Diamonds exchange is currently disabled.' });
        return;
      }
      if (direction === 'diamonds_to_coins' && !settings.allowDiamondsToCoins) {
        res.status(403).json({ error: 'Diamonds to Coins exchange is currently disabled.' });
        return;
      }

      // Atomic synchronous critical section (no awaits between read, validate, debit/credit, persist)
      const wallet = ensureWallet(userId);
      const coinsBefore = Math.floor(wallet.coins);
      const diamondsBefore = Math.floor(wallet.gems);

      // Guard against corrupted negative values
      if (coinsBefore < 0 || diamondsBefore < 0) {
        res.status(409).json({ error: 'Wallet balance integrity check failed. Contact support.' });
        return;
      }

      let fromAmount = 0;
      let toAmount = 0;
      let coinsAfter = coinsBefore;
      let diamondsAfter = diamondsBefore;
      let rateLabel = '';

      if (direction === 'coins_to_diamonds') {
        if (rawAmount < settings.minCoins) {
          res.status(400).json({
            error: `Minimum ${settings.minCoins.toLocaleString()} Coins required for exchange.`,
          });
          return;
        }
        if (rawAmount > settings.maxCoins) {
          res.status(400).json({
            error: `Maximum ${settings.maxCoins.toLocaleString()} Coins allowed per exchange.`,
          });
          return;
        }
        const rate = Math.max(1, Math.floor(settings.coinsPerDiamond));
        const diamondsOut = Math.floor(rawAmount / rate);
        if (diamondsOut <= 0) {
          res.status(400).json({
            error: `Need at least ${rate.toLocaleString()} Coins to get 1 Diamond.`,
          });
          return;
        }
        fromAmount = diamondsOut * rate;
        toAmount = diamondsOut;
        if (coinsBefore < fromAmount) {
          res.status(400).json({
            error: `Insufficient Coins balance. You have ${coinsBefore.toLocaleString()} Coins.`,
          });
          return;
        }
        coinsAfter = coinsBefore - fromAmount;
        diamondsAfter = diamondsBefore + toAmount;
        rateLabel = `${rate.toLocaleString()} Coins = 1 Diamond`;
      } else {
        if (rawAmount < settings.minDiamonds) {
          res.status(400).json({
            error: `Minimum ${settings.minDiamonds.toLocaleString()} Diamonds required for exchange.`,
          });
          return;
        }
        if (rawAmount > settings.maxDiamonds) {
          res.status(400).json({
            error: `Maximum ${settings.maxDiamonds.toLocaleString()} Diamonds allowed per exchange.`,
          });
          return;
        }
        const rate = Math.max(1, Math.floor(settings.coinsReceivedPerDiamond));
        fromAmount = rawAmount;
        toAmount = rawAmount * rate;
        if (diamondsBefore < fromAmount) {
          res.status(400).json({
            error: `Insufficient Diamonds balance. You have ${diamondsBefore.toLocaleString()} Diamonds.`,
          });
          return;
        }
        diamondsAfter = diamondsBefore - fromAmount;
        coinsAfter = coinsBefore + toAmount;
        rateLabel = `1 Diamond = ${rate.toLocaleString()} Coins`;
      }

      // Final strict negative balance invariant check
      if (coinsAfter < 0 || diamondsAfter < 0 || !Number.isSafeInteger(coinsAfter) || !Number.isSafeInteger(diamondsAfter)) {
        res.status(400).json({ error: 'Exchange blocked to prevent invalid balance.' });
        return;
      }

      const txId = `EX-${Date.now().toString(36).toUpperCase()}-${crypto
        .randomBytes(3)
        .toString('hex')
        .toUpperCase()}`;
      const userInfo = getUserIdentifiers(userId);
      const tx: WalletExchangeTransaction = {
        txId,
        idempotencyKey,
        userId,
        numericId: userInfo.numericId || undefined,
        userName: userInfo.name,
        direction,
        fromAmount,
        toAmount,
        rateLabel,
        coinsBefore,
        coinsAfter,
        diamondsBefore,
        diamondsAfter,
        status: 'completed',
        timestamp: Date.now(),
      };

      // Mutate balances & log atomically
      wallet.coins = coinsAfter;
      wallet.gems = diamondsAfter;
      history.unshift(tx);
      if (history.length > 1000) {
        history.length = 1000;
      }
      idempotency[idempotencyKey] = txId;
      // Bound idempotency map size (keep latest 2,000 keys)
      const idemKeys = Object.keys(idempotency);
      if (idemKeys.length > 2000) {
        for (const oldKey of idemKeys.slice(0, idemKeys.length - 2000)) {
          delete idempotency[oldKey];
        }
      }

      // Atomic disk write before replying
      try {
        saveStateImmediate(persisted);
      } catch (diskErr) {
        // Rollback in-memory state if disk commit fails
        wallet.coins = coinsBefore;
        wallet.gems = diamondsBefore;
        history.shift();
        delete idempotency[idempotencyKey];
        console.error('Wallet exchange atomic commit failed:', diskErr);
        res.status(500).json({ error: 'Transaction could not be saved. No balance was changed.' });
        return;
      }

      syncUserWallet(userId);
      const userHistory = history.filter((item) => item.userId === userId).slice(0, 100);
      res.json({
        ok: true,
        tx,
        wallet: {
          coins: wallet.coins,
          beans: wallet.beans,
          gems: wallet.gems,
        },
        history: userHistory,
      });
    } finally {
      activeWalletExchangeLocks.delete(userId);
    }
  });

  app.patch('/api/wallet/exchange/settings', (req, res) => {
    const userId = sanitizeText(req.body?.userId, 64);
    if (!isWalletExchangeAdmin(userId)) {
      res.status(403).json({
        error: 'Only the Owner or authorized Admin can update Wallet Exchange settings.',
      });
      return;
    }

    const { settings } = ensureWalletExchangeState();
    const merged = normalizeWalletExchangeSettings({
      ...settings,
      ...(typeof req.body?.enabled === 'boolean' ? { enabled: req.body.enabled } : {}),
      ...(typeof req.body?.allowCoinsToDiamonds === 'boolean'
        ? { allowCoinsToDiamonds: req.body.allowCoinsToDiamonds }
        : {}),
      ...(typeof req.body?.allowDiamondsToCoins === 'boolean'
        ? { allowDiamondsToCoins: req.body.allowDiamondsToCoins }
        : {}),
      ...(req.body?.coinsPerDiamond !== undefined
        ? { coinsPerDiamond: req.body.coinsPerDiamond }
        : {}),
      ...(req.body?.coinsReceivedPerDiamond !== undefined
        ? { coinsReceivedPerDiamond: req.body.coinsReceivedPerDiamond }
        : {}),
      ...(req.body?.minCoins !== undefined ? { minCoins: req.body.minCoins } : {}),
      ...(req.body?.maxCoins !== undefined ? { maxCoins: req.body.maxCoins } : {}),
      ...(req.body?.minDiamonds !== undefined ? { minDiamonds: req.body.minDiamonds } : {}),
      ...(req.body?.maxDiamonds !== undefined ? { maxDiamonds: req.body.maxDiamonds } : {}),
      ...(typeof req.body?.restrictedMode === 'boolean'
        ? { restrictedMode: req.body.restrictedMode }
        : {}),
      ...(Array.isArray(req.body?.allowedUserIds)
        ? { allowedUserIds: req.body.allowedUserIds }
        : {}),
      ...(Array.isArray(req.body?.blockedUserIds)
        ? { blockedUserIds: req.body.blockedUserIds }
        : {}),
      updatedAt: Date.now(),
      updatedBy: userId,
    });

    persisted.walletExchangeSettings = merged;
    try {
      saveStateImmediate(persisted);
    } catch (diskErr) {
      console.error('Failed to persist wallet exchange settings:', diskErr);
      res.status(500).json({ error: 'Could not save exchange settings.' });
      return;
    }
    broadcastWalletExchangeSettings();
    res.json({ ok: true, settings: merged });
  });

  app.post('/api/wallet/convert', (req, res) => {
    const userId = sanitizeText(req.body?.userId, 64);
    const mode = req.body?.mode === 'beans_to_coins' ? 'beans_to_coins' : 'coins_to_gems';
    if (!userId) {
      res.status(400).json({ error: 'User ID required.' });
      return;
    }
    const wallet = ensureWallet(userId);
    if (mode === 'beans_to_coins') {
      if (wallet.beans < 50) {
        res.status(400).json({ error: 'Need at least 50 Beans to convert.' });
        return;
      }
      wallet.beans = Math.max(0, wallet.beans - 50);
      wallet.coins += 50;
    } else {
      const { settings } = ensureWalletExchangeState();
      if (!settings.enabled || !settings.allowCoinsToDiamonds) {
        res.status(403).json({ error: 'Coins to Diamonds exchange is paused by the Owner.' });
        return;
      }
      const rate = Math.max(1, Math.floor(settings.coinsPerDiamond));
      const costCoins = 10 * rate;
      if (wallet.coins < costCoins) {
        res.status(400).json({ error: `Need at least ${costCoins} Coins to convert.` });
        return;
      }
      wallet.coins = Math.max(0, wallet.coins - costCoins);
      wallet.gems += 10;
    }
    scheduleSave(persisted);
    syncUserWallet(userId);
    res.json(wallet);
  });

  app.post('/api/wallet/claim-reward', (req, res) => {
    const userId = sanitizeText(req.body?.userId, 64);
    const rewardKey = sanitizeText(req.body?.rewardKey, 64);
    const rawCoins = Number(req.body?.coins);
    const coins = Number.isFinite(rawCoins) ? Math.max(0, Math.min(500, Math.floor(rawCoins))) : 0;
    if (!userId || !rewardKey || coins <= 0) {
      res.status(400).json({ error: 'Invalid reward claim request.' });
      return;
    }
    if (!persisted.claimedRewards) persisted.claimedRewards = {};
    const claimed = persisted.claimedRewards[userId] ?? [];
    if (claimed.includes(rewardKey)) {
      const wallet = ensureWallet(userId);
      res.json({ ...wallet, alreadyClaimed: true });
      return;
    }
    const wallet = ensureWallet(userId);
    wallet.coins += coins;
    persisted.claimedRewards[userId] = [...claimed, rewardKey];
    scheduleSave(persisted);
    syncUserWallet(userId);
    res.json({ ...wallet, added: coins });
  });

  // Personal Inventory APIs (strictly owned items only; zero demo items)
  const activeStorePurchaseLocks = new Set<string>();

  app.get('/api/inventory/:userId', (req, res) => {
    const userId = sanitizeText(req.params.userId, 64);
    if (!userId) {
      res.status(400).json({ error: 'User ID required.' });
      return;
    }
    const payload = buildUserInventoryPayload(userId);
    scheduleSave(persisted);
    res.json({
      ...payload,
      inventoryItems: payload.items,
      storeOverrides: ensureStoreItemOverrides(),
      entryOverrides: ensureEntryItemOverrides(),
      themeOverrides: ensureThemeItemOverrides(),
      canManage: isEntryAdmin(userId),
    });
  });

  app.post('/api/inventory/acquire', (req, res) => {
    const userId = sanitizeText(req.body?.userId, 64);
    const action = req.body?.action as 'buy_store' | 'claim_box' | 'claim_level' | 'upgrade_svip';
    if (!userId || !action) {
      res.status(400).json({ error: 'Invalid inventory acquisition request.' });
      return;
    }

    const wallet = ensureWallet(userId);
    const unlocks = ensureUserUnlocks(userId);
    const equipped = ensureUserEquipped(userId);
    ensureUserInventory(userId);
    const dirUser = persisted.users.find((u) => u.id === userId);
    const userLevel = Math.max(1, Number(req.body?.userLevel) || dirUser?.level || 1);
    const now = Date.now();

    if (action === 'buy_store') {
      const itemId = sanitizeText(req.body?.itemId, 64);
      const item = SERVER_STORE_ITEMS.find((s) => s.id === itemId);
      if (!item) {
        res.status(404).json({ error: 'Store item not found.' });
        return;
      }
      if (item.vipRewardOnly) {
        res.status(403).json({
          error: `${item.name} unlocks only through a verified VIP 1 / VIP 2 Recharge Store purchase.`,
        });
        return;
      }
      if (activeStorePurchaseLocks.has(userId)) {
        res.status(429).json({ error: 'Purchase already in progress. Please wait.' });
        return;
      }
      activeStorePurchaseLocks.add(userId);
      try {
        const inv = ensureUserInventory(userId);
        if (
          unlocks.ownedItems.includes(item.id) ||
          inv.some((r) => r.itemId === item.id && isInventoryItemActive(r))
        ) {
          const payload = buildUserInventoryPayload(userId);
          res.status(409).json({
            ok: false,
            alreadyOwned: true,
            error: `${item.name} is already owned and saved in My Items! Duplicate purchase blocked.`,
            wallet,
            inventoryItems: payload.items,
            ...payload,
          });
          return;
        }
        const resolved = resolveStoreItemState(item, ensureStoreItemOverrides());
        if (!resolved.available) {
          res.status(403).json({
            error: `${item.name} is currently paused by Owner Admin settings.`,
          });
          return;
        }
        if (item.requiredLevel && userLevel < item.requiredLevel) {
          res.status(400).json({ error: `Reach Level ${item.requiredLevel} to unlock ${item.name}.` });
          return;
        }
        if (resolved.currency === 'coins' && wallet.coins < resolved.cost) {
          res.status(400).json({ error: `Need ${resolved.cost.toLocaleString()} Coins to buy ${item.name}.` });
          return;
        }
        if (resolved.currency === 'gems' && wallet.gems < resolved.cost) {
          res.status(400).json({ error: `Need ${resolved.cost.toLocaleString()} Diamonds to buy ${item.name}.` });
          return;
        }
        const coinsBefore = wallet.coins;
        const gemsBefore = wallet.gems;
        if (resolved.currency === 'coins') wallet.coins -= resolved.cost;
        else wallet.gems -= resolved.cost;

        unlocks.ownedItems.push(item.id);
        upsertInventoryItem(
          userId,
          makeInventoryRecordFromStoreItem(item, 'purchased', 'Store Purchase', now, null)
        );
        equipped[item.category] = item.id;
        try {
          saveStateImmediate(persisted);
        } catch (diskErr) {
          wallet.coins = coinsBefore;
          wallet.gems = gemsBefore;
          unlocks.ownedItems = unlocks.ownedItems.filter((id) => id !== item.id);
          console.error('Failed to save store purchase atomically:', diskErr);
          res.status(500).json({ error: 'Could not save purchase. No balance was charged.' });
          return;
        }

        if (item.category === 'Frame') {
          const affectedRooms = new Set<string>();
          for (const c of clients.values()) {
            if (c.userId === userId) {
              c.frameId = item.id;
              if (c.roomId) affectedRooms.add(c.roomId);
            }
          }
          for (const [rId, seats] of liveSeats.entries()) {
            let changed = false;
            for (const s of seats) {
              if (s.userId === userId) {
                s.frameId = item.id;
                changed = true;
              }
            }
            if (changed) affectedRooms.add(rId);
          }
          for (const rId of affectedRooms) broadcastRoomSeats(rId);
        }
        if (item.category === 'Car Entry') {
          syncUserCarInRooms(userId, item.id);
        }
        syncUserWallet(userId);
        const payload = buildUserInventoryPayload(userId);
        res.json({
          ok: true,
          message: `Purchased & activated ${item.name}! Saved permanently in My Items.`,
          wallet,
          inventoryItems: payload.items,
          ...payload,
        });
        return;
      } finally {
        activeStorePurchaseLocks.delete(userId);
      }
    }

    if (action === 'claim_box') {
      const itemId = sanitizeText(req.body?.itemId, 64);
      const item = SERVER_STORE_ITEMS.find((s) => s.id === itemId && Boolean(s.requiredLevel));
      if (!item) {
        res.status(404).json({ error: 'Reward box item not found.' });
        return;
      }
      if (unlocks.ownedItems.includes(item.id)) {
        const payload = buildUserInventoryPayload(userId);
        res.json({ ok: true, message: 'Already claimed.', wallet, ...payload });
        return;
      }
      if (item.requiredLevel && userLevel < item.requiredLevel) {
        res.status(400).json({ error: `Reach Level ${item.requiredLevel} first.` });
        return;
      }
      unlocks.ownedItems.push(item.id);
      upsertInventoryItem(
        userId,
        makeInventoryRecordFromStoreItem(item, 'box_reward', `Lv.${item.requiredLevel || 1} Box`, now, null)
      );
      equipped[item.category] = item.id;
      scheduleSave(persisted);
      const payload = buildUserInventoryPayload(userId);
      res.json({
        ok: true,
        message: `Claimed ${item.name} from Reward Box!`,
        wallet,
        ...payload,
      });
      return;
    }

    if (action === 'claim_level') {
      const minLevel = Number(req.body?.minLevel);
      const milestone = SERVER_LEVEL_FRAME_REWARDS[minLevel];
      if (!milestone) {
        res.status(404).json({ error: 'Level milestone not found.' });
        return;
      }
      if (userLevel < minLevel) {
        res.status(400).json({ error: `Reach Level ${minLevel} to claim.` });
        return;
      }
      if (!persisted.claimedRewards) persisted.claimedRewards = {};
      const claimed = persisted.claimedRewards[userId] ?? [];
      const rewardKey = `level:${minLevel}`;
      if (claimed.includes(rewardKey)) {
        const payload = buildUserInventoryPayload(userId);
        res.json({ ok: true, alreadyClaimed: true, message: 'Milestone reward already claimed.', wallet, ...payload });
        return;
      }
      wallet.coins += milestone.coinBonus;
      persisted.claimedRewards[userId] = [...claimed, rewardKey];
      if (milestone.itemId) {
        const storeItem = SERVER_STORE_ITEMS.find((s) => s.id === milestone.itemId);
        if (storeItem) {
          if (!unlocks.ownedItems.includes(storeItem.id)) {
            unlocks.ownedItems.push(storeItem.id);
          }
          upsertInventoryItem(
            userId,
            makeInventoryRecordFromStoreItem(storeItem, 'level_reward', `Level ${minLevel} Reward`, now, null)
          );
        }
      }
      scheduleSave(persisted);
      syncUserWallet(userId);
      const payload = buildUserInventoryPayload(userId);
      res.json({
        ok: true,
        message: `Claimed ${milestone.title} reward (+${milestone.coinBonus} Coins)!`,
        wallet,
        ...payload,
      });
      return;
    }

    if (action === 'upgrade_svip') {
      const tierLevel = Number(req.body?.tierLevel);
      const tier = SERVER_SVIP_TIERS.find((t) => t.level === tierLevel);
      if (!tier) {
        res.status(404).json({ error: 'SVIP tier not found.' });
        return;
      }
      const alreadyOwned = ensureUserInventory(userId).some((i) => i.itemId === `svip-${tier.level}`);
      if (alreadyOwned && unlocks.vipLevel >= tier.level) {
        const payload = buildUserInventoryPayload(userId);
        res.json({ ok: true, message: 'Already active.', wallet, ...payload });
        return;
      }
      if (tier.costCoins > 0 && wallet.coins < tier.costCoins) {
        res.status(400).json({ error: `Need ${tier.costCoins} Coins to activate ${tier.name}.` });
        return;
      }
      if (tier.costGems > 0 && wallet.gems < tier.costGems) {
        res.status(400).json({ error: `Need ${tier.costGems} Gems to activate ${tier.name}.` });
        return;
      }
      wallet.coins -= tier.costCoins;
      wallet.gems = wallet.gems - tier.costGems + tier.bonusGems;
      if (tier.level > unlocks.vipLevel) unlocks.vipLevel = tier.level;
      if (dirUser && unlocks.vipLevel > dirUser.svipLevel) dirUser.svipLevel = unlocks.vipLevel;
      const svipPass = makeVipPassRecord(
        tier.level,
        'purchased',
        'SVIP Membership',
        now,
        now + VIP_PASS_DURATION_MS,
        true
      );
      upsertInventoryItem(userId, svipPass);
      equipped.VIP = svipPass.itemId;
      saveStateImmediate(persisted);
      syncUserWallet(userId);
      const payload = buildUserInventoryPayload(userId);
      res.json({
        ok: true,
        message: `Activated ${tier.name}! Added to My Items.`,
        wallet,
        ...payload,
      });
      return;
    }

    res.status(400).json({ error: 'Unsupported acquisition action.' });
  });

  app.post('/api/inventory/equip', (req, res) => {
    const userId = sanitizeText(req.body?.userId, 64);
    const itemId = sanitizeText(req.body?.itemId, 64);
    const mode = req.body?.mode === 'unequip' ? 'unequip' : req.body?.mode === 'equip' ? 'equip' : 'toggle';
    if (!userId || !itemId) {
      res.status(400).json({ error: 'User ID and item ID required.' });
      return;
    }
    const items = ensureUserInventory(userId);
    const item = items.find((i) => i.itemId === itemId);
    if (!item) {
      res.status(403).json({ error: 'Purchase this item first before activating it.' });
      return;
    }
    if (mode !== 'unequip' && !isInventoryItemActive(item)) {
      res.status(400).json({ error: `${item.name} has expired and cannot be equipped.` });
      return;
    }
    const equipped = ensureUserEquipped(userId);
    const currentlyEquipped = equipped[item.category] === item.itemId;
    if (mode === 'unequip' || (mode === 'toggle' && currentlyEquipped)) {
      if (currentlyEquipped) {
        delete equipped[item.category];
        if (item.category === 'Frame') {
          const affectedRooms = new Set<string>();
          for (const c of clients.values()) {
            if (c.userId === userId) {
              c.frameId = null;
              if (c.roomId) affectedRooms.add(c.roomId);
            }
          }
          for (const [rId, seats] of liveSeats.entries()) {
            let changed = false;
            for (const s of seats) {
              if (s.userId === userId) {
                s.frameId = null;
                changed = true;
              }
            }
            if (changed) affectedRooms.add(rId);
          }
          for (const rId of affectedRooms) broadcastRoomSeats(rId);
        }
        if (item.category === 'Car Entry') {
          syncUserCarInRooms(userId, null);
        }
        if (item.category === 'Entry Tag') {
          for (const c of clients.values()) {
            if (c.userId === userId) c.entryTagId = null;
          }
        }
      }
      saveStateImmediate(persisted);
      const payload = buildUserInventoryPayload(userId);
      res.json({ ok: true, equipped: false, message: `Removed ${item.name}.`, inventoryItems: payload.items, ...payload });
      return;
    }

    equipped[item.category] = item.itemId;
    if (item.category === 'Car Entry') {
      syncUserCarInRooms(userId, item.itemId);
    }
    if (item.category === 'Entry Tag') {
      for (const c of clients.values()) {
        if (c.userId === userId) c.entryTagId = item.itemId;
      }
    }
    if (item.category === 'Frame') {
      const affectedRooms = new Set<string>();
      for (const c of clients.values()) {
        if (c.userId === userId) {
          c.frameId = item.itemId;
          if (c.roomId) affectedRooms.add(c.roomId);
        }
      }
      for (const [rId, seats] of liveSeats.entries()) {
        let changed = false;
        for (const s of seats) {
          if (s.userId === userId) {
            s.frameId = item.itemId;
            changed = true;
          }
        }
        if (changed) affectedRooms.add(rId);
      }
      for (const rId of affectedRooms) broadcastRoomSeats(rId);
    }
    saveStateImmediate(persisted);
    const payload = buildUserInventoryPayload(userId);
    res.json({ ok: true, equipped: true, message: `Equipped ${item.name}!`, inventoryItems: payload.items, ...payload });
  });

  app.post('/api/inventory/use', (req, res) => {
    const userId = sanitizeText(req.body?.userId, 64);
    const itemId = sanitizeText(req.body?.itemId, 64);
    const roomId = sanitizeText(req.body?.roomId, 64);
    if (!userId || !itemId) {
      res.status(400).json({ error: 'User ID and item ID required.' });
      return;
    }
    const items = ensureUserInventory(userId);
    const item = items.find((i) => i.itemId === itemId);
    if (!item) {
      res.status(404).json({ error: 'You do not own this item.' });
      return;
    }
    if (!isInventoryItemActive(item)) {
      res.status(400).json({ error: `${item.name} has expired and cannot be used.` });
      return;
    }

    const equipped = ensureUserEquipped(userId);
    equipped[item.category] = item.itemId;
    if (item.category === 'Car Entry') {
      syncUserCarInRooms(userId, item.itemId);
    }

    let roomBroadcasted = false;
    if (roomId) {
      const room = persisted.rooms.find((r) => r.id === roomId && r.isActive !== false);
      if (room) {
        const dirUser = persisted.users.find((u) => u.id === userId);
        const senderName = dirUser?.name || 'Member';
        const senderColor = dirUser?.avatarColor || '#F6D57A';
        const effectText =
          item.category === 'Car Entry'
            ? `arrived in style with ${item.name}!`
            : item.category === 'Theme'
            ? `activated ${item.name} theme!`
            : item.category === 'Gift'
            ? `showcased ${item.name} (${item.quantity || 1} owned)!`
            : `equipped ${item.name} (${item.category})!`;
        const sysMsg: ChatMessage = {
          id: `sys-${crypto.randomBytes(4).toString('hex')}`,
          roomId: room.id,
          userId,
          userName: senderName,
          avatarColor: senderColor,
          text: effectText,
          kind: 'system',
          timestamp: Date.now(),
        };
        room.messages.push(sysMsg);
        if (room.messages.length > 120) room.messages.splice(0, room.messages.length - 120);
        broadcastRoom(room.id, { type: 'room:chat', message: sysMsg });
        roomBroadcasted = true;
      }
    }

    scheduleSave(persisted);
    const payload = buildUserInventoryPayload(userId);
    res.json({
      ok: true,
      roomBroadcasted,
      message: roomBroadcasted
        ? `Used ${item.name} live in the room!`
        : `Activated & equipped ${item.name}!`,
      ...payload,
    });
  });

  // =========================================================================
  // 40 PREMIUM ENTRY ITEMS API (atomic Coins buy, real ownership, Admin ctrl)
  // =========================================================================
  const activeEntryPurchaseLocks = new Set<string>();

  function isEntryAdmin(userId: string): boolean {
    if (!userId) return false;
    const envOwner = process.env.OWNER_USER_ID ? sanitizeText(process.env.OWNER_USER_ID, 64) : '';
    if (envOwner && userId === envOwner) return true;
    return isAuthorizedLuckyAdmin(userId);
  }

  app.get('/api/entry-items', (req, res) => {
    const userId = sanitizeText(req.query?.userId, 64);
    const overrides = ensureEntryItemOverrides();
    const items = PREMIUM_ENTRY_ITEMS.map((entry) => {
      const resolved = resolveEntryItemState(entry, overrides);
      return {
        ...entry,
        priceCoins: resolved.priceCoins,
        available: resolved.available,
      };
    });
    if (!userId) {
      res.json({
        items,
        overrides,
        ownedIds: [],
        activeEntryId: null,
        canManage: false,
      });
      return;
    }
    const wallet = ensureWallet(userId);
    const unlocks = ensureUserUnlocks(userId);
    const inv = ensureUserInventory(userId);
    const equipped = ensureUserEquipped(userId);
    const ownedSet = new Set<string>();
    for (const id of unlocks.ownedItems) {
      if (findPremiumEntryById(id)) ownedSet.add(id);
    }
    for (const rec of inv) {
      if (rec.category === 'Car Entry' && isInventoryItemActive(rec)) {
        ownedSet.add(rec.itemId);
      }
    }
    res.json({
      items,
      overrides,
      ownedIds: Array.from(ownedSet),
      activeEntryId: equipped['Car Entry'] || null,
      wallet: {
        coins: Math.max(0, Math.floor(wallet.coins)),
        beans: Math.max(0, Math.floor(wallet.beans)),
        gems: Math.max(0, Math.floor(wallet.gems)),
      },
      canManage: isEntryAdmin(userId),
    });
  });

  app.post('/api/entry-items/buy', (req, res) => {
    const userId = sanitizeText(req.body?.userId, 64);
    const entryId = sanitizeText(req.body?.entryId, 64);
    const autoEquip = req.body?.autoEquip !== false;
    if (!userId || !entryId) {
      res.status(400).json({ error: 'User ID and Entry ID required.' });
      return;
    }
    const entry = findPremiumEntryById(entryId);
    if (!entry) {
      res.status(404).json({ error: 'Premium Entry Item not found.' });
      return;
    }
    if (activeEntryPurchaseLocks.has(userId)) {
      res.status(429).json({ error: 'Purchase already in progress. Please wait.' });
      return;
    }

    activeEntryPurchaseLocks.add(userId);
    try {
      const overrides = ensureEntryItemOverrides();
      const resolved = resolveEntryItemState(entry, overrides);
      const wallet = ensureWallet(userId);
      const unlocks = ensureUserUnlocks(userId);
      const equipped = ensureUserEquipped(userId);
      const inv = ensureUserInventory(userId);

      const alreadyOwned =
        unlocks.ownedItems.includes(entry.id) ||
        inv.some((r) => r.itemId === entry.id && isInventoryItemActive(r));

      if (alreadyOwned) {
        if (autoEquip) {
          equipped['Car Entry'] = entry.id;
          syncUserCarInRooms(userId, entry.id);
          saveStateImmediate(persisted);
        }
        const payload = buildUserInventoryPayload(userId);
        res.json({
          ok: true,
          alreadyOwned: true,
          message: `${entry.name} is already in your My Items!`,
          wallet: { coins: wallet.coins, beans: wallet.beans, gems: wallet.gems },
          activeEntryId: equipped['Car Entry'] || null,
          inventoryItems: payload.items,
          ...payload,
        });
        return;
      }

      if (!resolved.available) {
        res.status(403).json({ error: `${entry.name} is currently unavailable by Owner settings.` });
        return;
      }

      const coinsBefore = Math.floor(wallet.coins);
      const priceCoins = Math.max(0, Math.floor(resolved.priceCoins));
      if (coinsBefore < priceCoins) {
        res.status(400).json({
          error: `Need ${priceCoins.toLocaleString()} Coins to buy ${entry.name} (You have ${coinsBefore.toLocaleString()}).`,
        });
        return;
      }

      const coinsAfter = coinsBefore - priceCoins;
      if (coinsAfter < 0 || !Number.isSafeInteger(coinsAfter)) {
        res.status(400).json({ error: 'Invalid balance calculation blocked.' });
        return;
      }

      // Atomic commit of real Coins deduction + permanent ownership in My Items
      wallet.coins = coinsAfter;
      if (!unlocks.ownedItems.includes(entry.id)) {
        unlocks.ownedItems.push(entry.id);
      }
      const record: InventoryItemRecord = {
        id: `inv-${crypto.randomBytes(4).toString('hex')}`,
        itemId: entry.id,
        name: entry.name,
        category: 'Car Entry',
        source: 'purchased',
        sourceLabel: 'Premium Entry Store',
        acquiredAt: Date.now(),
        expiresAt: null,
        image: entry.image,
        accent: entry.accent,
        description: entry.description,
        previewLabel: entry.animationLabel,
      };
      upsertInventoryItem(userId, record);
      if (autoEquip) {
        equipped['Car Entry'] = entry.id;
      }

      try {
        saveStateImmediate(persisted);
      } catch (diskErr) {
        wallet.coins = coinsBefore;
        console.error('Failed to save entry purchase atomically:', diskErr);
        res.status(500).json({ error: 'Could not save purchase. No Coins were charged.' });
        return;
      }

      if (autoEquip) {
        syncUserCarInRooms(userId, entry.id);
      }
      syncUserWallet(userId);
      const payload = buildUserInventoryPayload(userId);
      res.json({
        ok: true,
        message: `Unlocked ${entry.name}! Saved permanently in My Items.`,
        wallet: { coins: wallet.coins, beans: wallet.beans, gems: wallet.gems },
        activeEntryId: equipped['Car Entry'] || null,
        inventoryItems: payload.items,
        ...payload,
      });
    } finally {
      activeEntryPurchaseLocks.delete(userId);
    }
  });

  app.post('/api/entry-items/use', (req, res) => {
    const userId = sanitizeText(req.body?.userId, 64);
    const entryId = sanitizeText(req.body?.entryId, 64);
    if (!userId || !entryId) {
      res.status(400).json({ error: 'User ID and Entry ID required.' });
      return;
    }
    const entry = findPremiumEntryById(entryId);
    if (!entry) {
      res.status(404).json({ error: 'Entry item not found.' });
      return;
    }
    const unlocks = ensureUserUnlocks(userId);
    const inv = ensureUserInventory(userId);
    const owned =
      unlocks.ownedItems.includes(entry.id) ||
      inv.some((r) => r.itemId === entry.id && isInventoryItemActive(r));
    if (!owned) {
      res.status(403).json({ error: `Buy ${entry.name} first to activate it.` });
      return;
    }
    const equipped = ensureUserEquipped(userId);
    equipped['Car Entry'] = entry.id;
    syncUserCarInRooms(userId, entry.id);
    saveStateImmediate(persisted);
    const payload = buildUserInventoryPayload(userId);
    res.json({
      ok: true,
      activeEntryId: entry.id,
      message: `${entry.name} activated! It will play when you enter any room.`,
      inventoryItems: payload.items,
      ...payload,
    });
  });

  app.patch('/api/entry-items/admin', (req, res) => {
    const userId = sanitizeText(req.body?.userId, 64);
    if (!isEntryAdmin(userId)) {
      res.status(403).json({ error: 'Only Owner/Admin can update Entry prices or availability.' });
      return;
    }
    const overrides = ensureEntryItemOverrides();
    const updates = Array.isArray(req.body?.updates)
      ? req.body.updates
      : req.body?.entryId
        ? [req.body]
        : [];
    if (updates.length === 0) {
      res.status(400).json({ error: 'No entry updates provided.' });
      return;
    }
    let changed = 0;
    for (const raw of updates.slice(0, 40)) {
      const entryId = sanitizeText(String(raw?.entryId ?? ''), 64);
      const entry = findPremiumEntryById(entryId);
      if (!entry) continue;
      const existing = overrides[entry.id] ?? { updatedAt: Date.now() };
      const next: EntryItemOverride = {
        ...existing,
        updatedAt: Date.now(),
        updatedBy: userId,
      };
      if (raw?.priceCoins !== undefined) {
        const p = Number(raw.priceCoins);
        if (Number.isFinite(p) && p >= 0 && p <= 10000000) {
          next.priceCoins = Math.floor(p);
        }
      }
      if (typeof raw?.available === 'boolean') {
        next.available = raw.available;
      }
      overrides[entry.id] = next;
      changed++;
    }
    if (changed === 0) {
      res.status(400).json({ error: 'No valid entry items found to update.' });
      return;
    }
    saveStateImmediate(persisted);
    broadcastEntryItems();
    res.json({
      ok: true,
      overrides,
      items: PREMIUM_ENTRY_ITEMS.map((entry) => {
        const resolved = resolveEntryItemState(entry, overrides);
        return { ...entry, priceCoins: resolved.priceCoins, available: resolved.available };
      }),
    });
  });

  // Owner Admin Control APIs for ALL Store Items & Profile Frames
  app.get('/api/store-items', (req, res) => {
    const userId = sanitizeText(req.query?.userId, 64);
    const overrides = ensureStoreItemOverrides();
    res.json({
      items: SERVER_STORE_ITEMS.map((item) => {
        const resolved = resolveStoreItemState(item, overrides);
        return {
          ...item,
          cost: resolved.cost,
          currency: resolved.currency,
          available: resolved.available,
        };
      }),
      overrides,
      canManage: isEntryAdmin(userId),
    });
  });

  app.patch('/api/store-items/admin', (req, res) => {
    const userId = sanitizeText(req.body?.userId, 64);
    if (!isEntryAdmin(userId)) {
      res.status(403).json({ error: 'Only Owner/Admin can control Store item prices and availability.' });
      return;
    }
    const overrides = ensureStoreItemOverrides();
    const updates = Array.isArray(req.body?.updates)
      ? req.body.updates
      : req.body?.itemId
        ? [req.body]
        : [];
    if (updates.length === 0) {
      res.status(400).json({ error: 'No store item updates provided.' });
      return;
    }
    let changed = 0;
    for (const raw of updates.slice(0, 60)) {
      const itemId = sanitizeText(String(raw?.itemId ?? ''), 64);
      const item = SERVER_STORE_ITEMS.find((s) => s.id === itemId);
      if (!item) continue;
      const existing = overrides[item.id] ?? { updatedAt: Date.now() };
      const next: StoreItemOverride = {
        ...existing,
        updatedAt: Date.now(),
        updatedBy: userId,
      };
      if (raw?.cost !== undefined) {
        const c = Number(raw.cost);
        if (Number.isFinite(c) && c >= 0 && c <= 100000000) {
          next.cost = Math.floor(c);
        }
      }
      if (raw?.currency === 'coins' || raw?.currency === 'gems') {
        next.currency = raw.currency;
      }
      if (typeof raw?.available === 'boolean') {
        next.available = raw.available;
      }
      overrides[item.id] = next;
      changed++;
    }
    if (changed === 0) {
      res.status(400).json({ error: 'No valid store items found to update.' });
      return;
    }
    saveStateImmediate(persisted);
    broadcastStoreItems();
    res.json({
      ok: true,
      overrides,
      items: SERVER_STORE_ITEMS.map((item) => {
        const resolved = resolveStoreItemState(item, overrides);
        return {
          ...item,
          cost: resolved.cost,
          currency: resolved.currency,
          available: resolved.available,
        };
      }),
    });
  });

  // =========================================================================
  // 40 LUXURY THEMES API (atomic Coins buy, permanent My Items, Admin ctrl)
  // =========================================================================
  const activeThemePurchaseLocks = new Set<string>();

  app.get('/api/theme-items', (req, res) => {
    const userId = sanitizeText(req.query?.userId, 64);
    const overrides = ensureThemeItemOverrides();
    const items = PREMIUM_THEME_ITEMS.map((theme) => {
      const resolved = resolveThemeItemState(theme, overrides);
      return {
        ...theme,
        priceCoins: resolved.priceCoins,
        available: resolved.available,
      };
    });
    if (!userId) {
      res.json({
        items,
        overrides,
        ownedIds: [],
        activeThemeId: null,
        canManage: false,
      });
      return;
    }
    const wallet = ensureWallet(userId);
    const unlocks = ensureUserUnlocks(userId);
    const inv = ensureUserInventory(userId);
    const equipped = ensureUserEquipped(userId);
    const ownedSet = new Set<string>();
    for (const id of unlocks.ownedItems) {
      if (findPremiumThemeById(id)) ownedSet.add(id);
    }
    for (const rec of inv) {
      if (rec.category === 'Theme' && isInventoryItemActive(rec)) {
        ownedSet.add(rec.itemId);
      }
    }
    res.json({
      items,
      overrides,
      ownedIds: Array.from(ownedSet),
      activeThemeId: equipped.Theme || null,
      wallet: {
        coins: Math.max(0, Math.floor(wallet.coins)),
        beans: Math.max(0, Math.floor(wallet.beans)),
        gems: Math.max(0, Math.floor(wallet.gems)),
      },
      canManage: isEntryAdmin(userId),
    });
  });

  app.post('/api/theme-items/buy', (req, res) => {
    const userId = sanitizeText(req.body?.userId, 64);
    const themeId = sanitizeText(req.body?.themeId, 64);
    const autoEquip = req.body?.autoEquip !== false;
    if (!userId || !themeId) {
      res.status(400).json({ error: 'User ID and Theme ID required.' });
      return;
    }
    const theme = findPremiumThemeById(themeId);
    if (!theme) {
      res.status(404).json({ error: 'Luxury Theme not found.' });
      return;
    }
    if (activeThemePurchaseLocks.has(userId)) {
      res.status(429).json({ error: 'Theme purchase already in progress. Please wait.' });
      return;
    }

    activeThemePurchaseLocks.add(userId);
    try {
      const overrides = ensureThemeItemOverrides();
      const resolved = resolveThemeItemState(theme, overrides);
      const wallet = ensureWallet(userId);
      const unlocks = ensureUserUnlocks(userId);
      const equipped = ensureUserEquipped(userId);
      const inv = ensureUserInventory(userId);

      const alreadyOwned =
        unlocks.ownedItems.includes(theme.id) ||
        inv.some((r) => r.itemId === theme.id && isInventoryItemActive(r));

      if (alreadyOwned) {
        const payload = buildUserInventoryPayload(userId);
        res.status(409).json({
          ok: false,
          alreadyOwned: true,
          error: `${theme.name} is already owned in your My Items!`,
          wallet: { coins: wallet.coins, beans: wallet.beans, gems: wallet.gems },
          activeThemeId: equipped.Theme || null,
          inventoryItems: payload.items,
          ...payload,
        });
        return;
      }

      if (!resolved.available) {
        res.status(403).json({ error: `${theme.name} is currently paused by Owner Admin.` });
        return;
      }

      const coinsBefore = Math.floor(wallet.coins);
      const priceCoins = Math.max(0, Math.floor(resolved.priceCoins));
      if (coinsBefore < priceCoins) {
        res.status(400).json({
          error: `Need ${priceCoins.toLocaleString()} Coins to buy ${theme.name} (You have ${coinsBefore.toLocaleString()}).`,
        });
        return;
      }

      const coinsAfter = coinsBefore - priceCoins;
      if (coinsAfter < 0 || !Number.isSafeInteger(coinsAfter)) {
        res.status(400).json({ error: 'Invalid balance calculation blocked.' });
        return;
      }

      wallet.coins = coinsAfter;
      if (!unlocks.ownedItems.includes(theme.id)) {
        unlocks.ownedItems.push(theme.id);
      }
      const record: InventoryItemRecord = {
        id: `inv-${crypto.randomBytes(4).toString('hex')}`,
        itemId: theme.id,
        name: theme.name,
        category: 'Theme',
        source: 'purchased',
        sourceLabel: 'Luxury Theme Store',
        acquiredAt: Date.now(),
        expiresAt: null,
        image: theme.image,
        accent: theme.accent,
        description: theme.description,
        previewLabel: `${theme.collection} · ${theme.rarity}`,
      };
      upsertInventoryItem(userId, record);
      if (autoEquip) {
        equipped.Theme = theme.id;
      }

      try {
        saveStateImmediate(persisted);
      } catch (diskErr) {
        wallet.coins = coinsBefore;
        console.error('Failed to save theme purchase atomically:', diskErr);
        res.status(500).json({ error: 'Could not save theme purchase. No Coins were charged.' });
        return;
      }

      syncUserWallet(userId);
      const payload = buildUserInventoryPayload(userId);
      res.json({
        ok: true,
        message: `Unlocked & applied ${theme.name}! Saved permanently in My Items.`,
        wallet: { coins: wallet.coins, beans: wallet.beans, gems: wallet.gems },
        activeThemeId: equipped.Theme || null,
        inventoryItems: payload.items,
        ...payload,
      });
    } finally {
      activeThemePurchaseLocks.delete(userId);
    }
  });

  app.post('/api/theme-items/use', (req, res) => {
    const userId = sanitizeText(req.body?.userId, 64);
    const themeId = sanitizeText(req.body?.themeId, 64);
    if (!userId || !themeId) {
      res.status(400).json({ error: 'User ID and Theme ID required.' });
      return;
    }
    const theme = findPremiumThemeById(themeId);
    if (!theme) {
      res.status(404).json({ error: 'Luxury Theme not found.' });
      return;
    }
    const unlocks = ensureUserUnlocks(userId);
    const inv = ensureUserInventory(userId);
    const owned =
      unlocks.ownedItems.includes(theme.id) ||
      inv.some((r) => r.itemId === theme.id && isInventoryItemActive(r));
    if (!owned) {
      res.status(403).json({ error: `Buy ${theme.name} first before applying it.` });
      return;
    }
    const equipped = ensureUserEquipped(userId);
    equipped.Theme = theme.id;
    saveStateImmediate(persisted);
    const payload = buildUserInventoryPayload(userId);
    res.json({
      ok: true,
      activeThemeId: theme.id,
      message: `${theme.name} applied! Active across your Profile & Voice Room.`,
      inventoryItems: payload.items,
      ...payload,
    });
  });

  app.patch('/api/theme-items/admin', (req, res) => {
    const userId = sanitizeText(req.body?.userId, 64);
    if (!isEntryAdmin(userId)) {
      res.status(403).json({ error: 'Only Owner/Admin can update Theme prices or availability.' });
      return;
    }
    const overrides = ensureThemeItemOverrides();
    const updates = Array.isArray(req.body?.updates)
      ? req.body.updates
      : req.body?.themeId
        ? [req.body]
        : [];
    if (updates.length === 0) {
      res.status(400).json({ error: 'No theme updates provided.' });
      return;
    }
    let changed = 0;
    for (const raw of updates.slice(0, 40)) {
      const themeId = sanitizeText(String(raw?.themeId ?? ''), 64);
      const theme = findPremiumThemeById(themeId);
      if (!theme) continue;
      const existing = overrides[theme.id] ?? { updatedAt: Date.now() };
      const next: ThemeItemOverride = {
        ...existing,
        updatedAt: Date.now(),
        updatedBy: userId,
      };
      if (raw?.priceCoins !== undefined) {
        const p = Number(raw.priceCoins);
        if (Number.isFinite(p) && p >= 0 && p <= 10000000) {
          next.priceCoins = Math.floor(p);
        }
      }
      if (typeof raw?.available === 'boolean') {
        next.available = raw.available;
      }
      overrides[theme.id] = next;
      changed++;
    }
    if (changed === 0) {
      res.status(400).json({ error: 'No valid themes found to update.' });
      return;
    }
    saveStateImmediate(persisted);
    broadcastThemeItems();
    res.json({
      ok: true,
      overrides,
      items: PREMIUM_THEME_ITEMS.map((theme) => {
        const resolved = resolveThemeItemState(theme, overrides);
        return { ...theme, priceCoins: resolved.priceCoins, available: resolved.available };
      }),
    });
  });

  // =========================================================================
  // ROOM 3D GAMES (Coin-based skill rounds starting from 100 Coins)
  // =========================================================================
  const activeRoomGameLocks = new Set<string>();

  app.get('/api/room-games/history', (req, res) => {
    const userId = sanitizeText(String(req.query?.userId ?? ''), 64);
    if (!userId) {
      res.status(400).json({ error: 'User ID required.' });
      return;
    }
    const wallet = ensureWallet(userId);
    const allHistory = Array.isArray(persisted.roomGameHistory) ? persisted.roomGameHistory : [];
    const userHistory = allHistory
      .filter((entry) => (entry as RoomGameHistoryEntry & { userId?: string }).userId === userId)
      .slice(0, 60);
    res.json({
      ok: true,
      wallet: { ...wallet },
      history: userHistory,
    });
  });

  app.post('/api/room-games/start', (req, res) => {
    const userId = sanitizeText(req.body?.userId, 64);
    const gameId = sanitizeText(req.body?.gameId, 64) as RoomGameId;
    const roomId = sanitizeText(req.body?.roomId, 64) || 'room';
    const roomTitle = sanitizeText(req.body?.roomTitle, 64) || 'Party Room';
    const rawEntryCoins = Number(req.body?.entryCoins ?? MIN_GAME_ENTRY_COINS);
    const entryCoins = Number.isFinite(rawEntryCoins) ? Math.floor(rawEntryCoins) : 0;

    if (!userId || !gameId) {
      res.status(400).json({ error: 'User ID and Game ID required.' });
      return;
    }
    const gameMeta = ROOM_GAMES.find((g) => g.id === gameId);
    if (!gameMeta) {
      res.status(404).json({ error: 'Game not found.' });
      return;
    }
    if (entryCoins < MIN_GAME_ENTRY_COINS || entryCoins > 50000) {
      res.status(400).json({
        error: `Game entry starts at ${MIN_GAME_ENTRY_COINS} Coins (max 50,000 Coins).`,
      });
      return;
    }
    if (activeRoomGameLocks.has(userId)) {
      res.status(429).json({ error: 'Game round starting, please wait a moment.' });
      return;
    }
    activeRoomGameLocks.add(userId);
    try {
      const wallet = ensureWallet(userId);
      if (wallet.coins < entryCoins) {
        res.status(400).json({
          error: `Need ${entryCoins.toLocaleString()} Coins to play (you have ${wallet.coins.toLocaleString()} Coins).`,
          insufficientCoins: true,
          wallet: { ...wallet },
        });
        return;
      }

      wallet.coins -= entryCoins;
      if (!persisted.activeGameSessions) persisted.activeGameSessions = {};

      // Clean old unsettled sessions older than 2 hours
      const cutoff = Date.now() - 2 * 60 * 60 * 1000;
      for (const [k, s] of Object.entries(persisted.activeGameSessions)) {
        if (s.createdAt < cutoff || s.settled) {
          delete persisted.activeGameSessions[k];
        }
      }

      const sessionId = `rgs-${crypto.randomUUID()}`;
      persisted.activeGameSessions[sessionId] = {
        id: sessionId,
        userId,
        gameId: gameMeta.id,
        gameTitle: gameMeta.title,
        roomId,
        roomTitle,
        entryCoins,
        createdAt: Date.now(),
        settled: false,
      };

      saveStateImmediate(persisted);
      syncUserWallet(userId);

      res.json({
        ok: true,
        sessionId,
        entryCoins,
        wallet: { ...wallet },
      });
    } finally {
      activeRoomGameLocks.delete(userId);
    }
  });

  app.post('/api/room-games/finish', (req, res) => {
    const userId = sanitizeText(req.body?.userId, 64);
    const sessionId = sanitizeText(req.body?.sessionId, 80);
    const rawScore = Number(req.body?.score ?? 0);
    const rawStars = Number(req.body?.stars ?? 1);
    const summary = sanitizeText(req.body?.summary, 160) || 'Skill round completed';

    if (!userId || !sessionId) {
      res.status(400).json({ error: 'User ID and Session ID required.' });
      return;
    }

    const stars: 1 | 2 | 3 = rawStars === 3 ? 3 : rawStars === 2 ? 2 : 1;
    const score = Number.isFinite(rawScore) ? Math.max(0, Math.min(100000, Math.floor(rawScore))) : 0;

    if (activeRoomGameLocks.has(userId)) {
      res.status(429).json({ error: 'Settling previous round, please retry.' });
      return;
    }
    activeRoomGameLocks.add(userId);
    try {
      const sessions = persisted.activeGameSessions ?? {};
      const session = sessions[sessionId];
      if (!session || session.userId !== userId) {
        res.status(404).json({ error: 'Game session expired or not found.' });
        return;
      }
      if (session.settled) {
        res.status(409).json({ error: 'Reward already claimed for this round.' });
        return;
      }

      session.settled = true;
      delete sessions[sessionId];

      const rewardCoins = computeSkillRewardCoins(session.entryCoins, stars);
      const netCoins = rewardCoins - session.entryCoins;
      const wallet = ensureWallet(userId);
      wallet.coins += rewardCoins;

      const historyEntry: RoomGameHistoryEntry & { userId: string } = {
        id: `gh-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`,
        userId,
        gameId: session.gameId,
        gameTitle: session.gameTitle,
        roomId: session.roomId,
        roomTitle: session.roomTitle,
        entryCoins: session.entryCoins,
        rewardCoins,
        netCoins,
        score,
        stars,
        summary,
        timestamp: Date.now(),
      };

      if (!persisted.roomGameHistory) persisted.roomGameHistory = [];
      persisted.roomGameHistory.unshift(historyEntry);
      if (persisted.roomGameHistory.length > 500) {
        persisted.roomGameHistory = persisted.roomGameHistory.slice(0, 500);
      }

      saveStateImmediate(persisted);
      syncUserWallet(userId);

      res.json({
        ok: true,
        entryCoins: session.entryCoins,
        rewardCoins,
        netCoins,
        wallet: { ...wallet },
        historyEntry,
      });
    } finally {
      activeRoomGameLocks.delete(userId);
    }
  });

  app.post('/api/profile/sync', (req, res) => {
    const id = sanitizeText(req.body?.id, 64);
    const name = sanitizeText(req.body?.name, 28);
    if (!isRealAuthenticatedIdentity(id, name)) {
      res.status(400).json({ error: 'Valid authenticated user ID and name required.' });
      return;
    }
    const wallet = ensureWallet(id);
    const unlocks = ensureUserUnlocks(id);
    const numericId = sanitizeText(req.body?.numericId, 16) || makeNumericId(id);
    const rawPhoto = typeof req.body?.photoURL === 'string' ? req.body.photoURL.trim() : '';
    const safePhotoURL =
      rawPhoto &&
      rawPhoto.length <= 220_000 &&
      (rawPhoto.startsWith('https://') || rawPhoto.startsWith('http://') || rawPhoto.startsWith('data:image/'))
        ? rawPhoto
        : undefined;
    const existingIdx = persisted.users.findIndex((u) => u.id === id);
    const existingUser = existingIdx >= 0 ? persisted.users[existingIdx] : undefined;
    const existingPhoto = existingUser?.photoURL;
    const incomingEmail = req.body?.email !== undefined ? sanitizeEmail(req.body?.email) : existingUser?.email;
    const incomingPhone =
      typeof req.body?.phone === 'string' && req.body.phone.trim()
        ? sanitizeText(req.body.phone, 24)
        : existingUser?.phone;
    const incomingAuthProvider =
      req.body?.authProvider === 'google' ||
      req.body?.authProvider === 'facebook' ||
      req.body?.authProvider === 'phone' ||
      req.body?.authProvider === 'email' ||
      req.body?.authProvider === 'id'
        ? req.body.authProvider
        : existingUser?.authProvider;
    const entry: DirectoryUser = {
      id,
      numericId,
      name,
      avatarColor: sanitizeColor(req.body?.avatarColor),
      photoURL: safePhotoURL ?? existingPhoto,
      bio: sanitizeText(req.body?.bio, 140),
      birthday: sanitizeBirthday(req.body?.birthday),
      gender: sanitizeGender(req.body?.gender),
      level: Number.isFinite(Number(req.body?.level))
        ? Math.max(0, Math.min(100, Number(req.body?.level)))
        : 0,
      svipLevel: Math.max(0, Math.min(5, Number(req.body?.svipLevel) || 0), unlocks.vipLevel),
      beans: wallet.beans,
      authProvider: incomingAuthProvider,
      email: incomingEmail,
      phone: incomingPhone,
    };
    if (existingIdx >= 0) {
      persisted.users[existingIdx] = {
        ...persisted.users[existingIdx],
        ...entry,
      };
    } else {
      persisted.users.unshift(entry);
      if (persisted.users.length > 500) persisted.users.pop();
    }
    let roomsUpdated = false;
    for (const room of persisted.rooms) {
      if (room.ownerUserId === id || room.hostId === id) {
        room.hostName = entry.name;
        room.hostNumericId = entry.numericId;
        room.hostColor = entry.avatarColor;
        if (entry.photoURL) room.hostPhotoURL = entry.photoURL;
        roomsUpdated = true;
      }
      const seats = liveSeats.get(room.id);
      if (seats) {
        let seatChanged = false;
        for (const s of seats) {
          if (s.userId === id) {
            s.userName = entry.name;
            s.numericId = entry.numericId;
            s.avatarColor = entry.avatarColor;
            if (entry.photoURL) s.photoURL = entry.photoURL;
            seatChanged = true;
          }
        }
        if (seatChanged) broadcastRoomSeats(room.id);
      }
    }
    if (roomsUpdated) broadcastRoomsList();
    scheduleSave(persisted);
    res.json({ ok: true, wallet, unlocks });
  });

  app.get('/api/users/:userId/profile', (req, res) => {
    const rawId = sanitizeText(req.params.userId, 64);
    if (!rawId) {
      res.status(400).json({ error: 'Invalid user ID.' });
      return;
    }
    const directoryMatch = persisted.users.find((u) => u.id === rawId || u.numericId === rawId);
    const userId = directoryMatch?.id || rawId;
    const hostedRooms = persisted.rooms.filter((r) => r.hostId === userId || r.hostNumericId === rawId);
    const connectedClient = Array.from(clients).find((c) => c.userId === userId || c.numericId === rawId);

    const followerSet = new Set<string>();
    for (const room of hostedRooms) {
      for (const fid of room.followers) followerSet.add(fid);
    }

    const wallet = ensureWallet(userId);
    const sentGifts = persisted.giftHistory.filter((g) => g.senderId === userId).slice(0, 25);
    const receivedGifts = persisted.giftHistory.filter((g) => g.receiverId === userId).slice(0, 25);
    const totalGiftsReceived = persisted.giftHistory
      .filter((g) => g.receiverId === userId)
      .reduce((sum, g) => sum + (g.cost || 0), 0);
    const totalGiftsSent = persisted.giftHistory
      .filter((g) => g.senderId === userId)
      .reduce((sum, g) => sum + (g.cost || 0), 0);

    const fallbackRoomHost = hostedRooms[0];
    const resolvedUser: DirectoryUser = directoryMatch
      ? {
          ...directoryMatch,
          beans: wallet.beans,
          photoURL: directoryMatch.photoURL || connectedClient?.photoURL || fallbackRoomHost?.hostPhotoURL,
        }
      : {
          id: connectedClient?.userId || fallbackRoomHost?.hostId || userId,
          numericId: connectedClient?.numericId || fallbackRoomHost?.hostNumericId || makeNumericId(userId),
          name: connectedClient?.userName || fallbackRoomHost?.hostName || 'Party Member',
          avatarColor: connectedClient?.avatarColor || fallbackRoomHost?.hostColor || '#D4AF37',
          photoURL: connectedClient?.photoURL || fallbackRoomHost?.hostPhotoURL,
          bio: '',
          birthday: '',
          gender: '',
          level: Math.max(0, Math.min(100, Math.floor(totalGiftsReceived / 120))),
          svipLevel: 0,
          beans: wallet.beans,
        };

    const achievements: string[] = [];
    if (hostedRooms.length > 0) achievements.push('Room Host');
    if (totalGiftsReceived >= 200) achievements.push('Star Receiver');
    if (totalGiftsSent >= 200) achievements.push('Generous Giver');
    if (followerSet.size >= 5) achievements.push('Rising Popularity');
    if (resolvedUser.level >= 10) achievements.push('Veteran');
    if (resolvedUser.svipLevel > 0) achievements.push(`SVIP ${resolvedUser.svipLevel}`);

    res.json({
      user: resolvedUser,
      followerCount: followerSet.size,
      roomsHosted: hostedRooms.length,
      totalGiftsReceived,
      totalGiftsSent,
      sentGifts,
      receivedGifts,
      achievements,
    });
  });

  app.get('/api/social/:userId', (req, res) => {
    const userId = sanitizeText(req.params.userId, 64);
    if (!userId) {
      res.status(400).json({ error: 'Invalid user ID.' });
      return;
    }
    const followerSet = new Set<string>();
    for (const room of persisted.rooms) {
      if (room.hostId === userId) {
        for (const fid of room.followers) followerSet.add(fid);
      }
    }
    const wallet = ensureWallet(userId);
    const unlocks = ensureUserUnlocks(userId);
    const inventoryPayload = buildUserInventoryPayload(userId);
    const sentGifts = persisted.giftHistory.filter((g) => g.senderId === userId).slice(0, 30);
    const receivedGifts = persisted.giftHistory.filter((g) => g.receiverId === userId).slice(0, 30);

    res.json({
      followerCount: followerSet.size,
      wallet,
      unlocks,
      inventoryItems: inventoryPayload.items,
      equippedByCategory: inventoryPayload.equippedByCategory,
      visitors: (persisted.visitors[userId] || []).slice(0, 25),
      families: persisted.families,
      agencies: persisted.agencies,
      cpPartner: persisted.cpPairs[userId] || null,
      users: persisted.users
        .filter((u) => u.id !== userId && !(/^Guest\s+\d+$/i.test(u.name || '') && !u.authProvider))
        .slice(0, 40),
      sentGifts,
      receivedGifts,
    });
  });

  app.get('/api/gifts/history/:userId', (req, res) => {
    const userId = sanitizeText(req.params.userId, 64);
    res.json({
      sent: persisted.giftHistory.filter((g) => g.senderId === userId).slice(0, 40),
      received: persisted.giftHistory.filter((g) => g.receiverId === userId).slice(0, 40),
    });
  });

  app.get('/api/config', (_req, res) => {
    const rawAppUrl = typeof process.env.APP_URL === 'string' ? process.env.APP_URL.trim() : '';
    const shareBaseUrl = rawAppUrl
      ? rawAppUrl.replace(/\/+$/, '').replace('://ais-dev-', '://ais-pre-')
      : '';
    res.json({ shareBaseUrl });
  });

  app.get('/api/invite/:code', (req, res) => {
    const code = sanitizeText(req.params.code, 64);
    if (!code) {
      res.status(404).json({ error: 'Invite code missing.' });
      return;
    }
    const directRoom = getActiveRooms().find((r) => r.id === code || r.numericId === code);
    if (directRoom) {
      res.json({ room: buildRoomSummary(directRoom) });
      return;
    }
    const matchedUser = persisted.users.find((u) => u.id === code || u.numericId === code);
    const hostId = matchedUser?.id || code;
    const hostRoom = getActiveRooms().find((r) => r.ownerUserId === hostId || r.hostId === hostId || r.hostNumericId === code);
    res.json({
      inviter: matchedUser || null,
      room: hostRoom ? buildRoomSummary(hostRoom) : null,
    });
  });

  app.post('/api/profile/:targetId/visit', (req, res) => {
    const rawTarget = sanitizeText(req.params.targetId, 64);
    const visitorId = sanitizeText(req.body?.visitorId, 64);
    const visitorName = sanitizeText(req.body?.visitorName, 28) || 'Guest';
    const numericId = sanitizeText(req.body?.numericId, 16) || makeNumericId(visitorId);
    const avatarColor = sanitizeColor(req.body?.avatarColor);

    const matchedUser = persisted.users.find((u) => u.id === rawTarget || u.numericId === rawTarget);
    const targetId = matchedUser?.id || rawTarget;
    const activeRoom = getActiveRooms().find((r) => r.ownerUserId === targetId || r.hostId === targetId || r.hostNumericId === rawTarget) || null;

    if (!targetId || !visitorId || targetId === visitorId) {
      res.json({
        ok: true,
        inviter: matchedUser || null,
        activeRoom: activeRoom ? buildRoomSummary(activeRoom) : null,
      });
      return;
    }
    const list = persisted.visitors[targetId] || [];
    const filtered = list.filter((v) => v.userId !== visitorId);
    filtered.unshift({ userId: visitorId, userName: visitorName, numericId, avatarColor, visitedAt: Date.now() });
    persisted.visitors[targetId] = filtered.slice(0, 30);
    pushNotification(
      'Friend Joined via Invite',
      `${visitorName} (ID ${numericId}) opened your invite link.`,
      activeRoom?.id
    );
    scheduleSave(persisted);
    broadcastRoomsList();
    res.json({
      ok: true,
      visitors: persisted.visitors[targetId],
      inviter: matchedUser || null,
      activeRoom: activeRoom ? buildRoomSummary(activeRoom) : null,
    });
  });

  app.post('/api/agencies', (req, res) => {
    const name = sanitizeText(req.body?.name, 40);
    const contact = sanitizeText(req.body?.contact, 60);
    const description = sanitizeText(req.body?.description, 160);
    const ownerId = sanitizeText(req.body?.ownerId, 64);
    const ownerName = sanitizeText(req.body?.ownerName, 28) || 'Host';
    if (name.length < 2 || !ownerId) {
      res.status(400).json({ error: 'Agency name is required.' });
      return;
    }
    const agency: AgencyApplication = {
      id: `agc-${crypto.randomBytes(3).toString('hex')}`,
      name,
      ownerId,
      ownerName,
      contact: contact || 'In-app contact',
      description: description || 'Live voice host & creator agency.',
      membersCount: 1,
      createdAt: Date.now(),
    };
    persisted.agencies.unshift(agency);
    if (persisted.agencies.length > 30) persisted.agencies.pop();
    pushNotification('Agency Created', `${ownerName} registered agency "${name}".`);
    scheduleSave(persisted);
    broadcastRoomsList();
    res.status(201).json({ agency, agencies: persisted.agencies });
  });

  app.post('/api/families', (req, res) => {
    const name = sanitizeText(req.body?.name, 36);
    const tag = sanitizeText(req.body?.tag, 10).toUpperCase() || 'VIP';
    const description = sanitizeText(req.body?.description, 120) || 'Chinki Party Live family group.';
    const ownerId = sanitizeText(req.body?.ownerId, 64);
    const ownerName = sanitizeText(req.body?.ownerName, 28) || 'Host';
    const ownerColor = sanitizeColor(req.body?.ownerColor);
    if (name.length < 2 || !ownerId) {
      res.status(400).json({ error: 'Family name is required.' });
      return;
    }
    const family: FamilyGroup = {
      id: `fam-${crypto.randomBytes(3).toString('hex')}`,
      name,
      tag,
      description,
      ownerId,
      ownerName,
      members: [{ id: ownerId, name: ownerName, avatarColor: ownerColor }],
      createdAt: Date.now(),
    };
    persisted.families.unshift(family);
    if (persisted.families.length > 40) persisted.families.pop();
    pushNotification('New Family', `${ownerName} created family "${name}" [${tag}]`);
    scheduleSave(persisted);
    broadcastRoomsList();
    res.status(201).json({ family, families: persisted.families });
  });

  app.post('/api/families/:id/join', (req, res) => {
    const fam = persisted.families.find((f) => f.id === req.params.id);
    const userId = sanitizeText(req.body?.userId, 64);
    const userName = sanitizeText(req.body?.userName, 28) || 'Guest';
    const avatarColor = sanitizeColor(req.body?.avatarColor);
    if (!fam || !userId) {
      res.status(404).json({ error: 'Family not found.' });
      return;
    }
    for (const f of persisted.families) f.members = f.members.filter((m) => m.id !== userId);
    fam.members.push({ id: userId, name: userName, avatarColor });
    scheduleSave(persisted);
    res.json({ family: fam, families: persisted.families });
  });

  app.post('/api/families/:id/leave', (req, res) => {
    const fam = persisted.families.find((f) => f.id === req.params.id);
    const userId = sanitizeText(req.body?.userId, 64);
    if (!fam || !userId) {
      res.status(404).json({ error: 'Family not found.' });
      return;
    }
    fam.members = fam.members.filter((m) => m.id !== userId);
    if (fam.members.length === 0) persisted.families = persisted.families.filter((f) => f.id !== fam.id);
    scheduleSave(persisted);
    res.json({ families: persisted.families });
  });

  app.post('/api/cp/pair', (req, res) => {
    const userId = sanitizeText(req.body?.userId, 64);
    const userName = sanitizeText(req.body?.userName, 28) || 'Guest';
    const userColor = sanitizeColor(req.body?.userColor);
    const partnerInput = sanitizeText(req.body?.partnerId, 64);
    const label = sanitizeText(req.body?.label, 20) || 'Best Friend';
    if (!userId || !partnerInput || userId === partnerInput) {
      res.status(400).json({ error: 'Enter another valid User ID or Numeric ID.' });
      return;
    }
    const found = persisted.users.find((u) => u.id === partnerInput || u.numericId === partnerInput);
    const partnerId = found?.id || partnerInput;
    const partnerName = found?.name || sanitizeText(req.body?.partnerName, 28) || `User ${partnerInput.slice(-4)}`;
    const partnerColor = found?.avatarColor || '#38BDF8';
    const now = Date.now();
    const myCp: CpPartner = { partnerId, partnerName, partnerColor, label, since: now };
    persisted.cpPairs[userId] = myCp;
    persisted.cpPairs[partnerId] = { partnerId: userId, partnerName: userName, partnerColor: userColor, label, since: now };
    pushNotification('CP / Friend Paired', `${userName} paired with ${partnerName} (${label})`);
    scheduleSave(persisted);
    broadcastRoomsList();
    res.json({ cpPartner: myCp });
  });

  app.post('/api/cp/remove', (req, res) => {
    const userId = sanitizeText(req.body?.userId, 64);
    const existing = persisted.cpPairs[userId];
    if (existing) {
      delete persisted.cpPairs[existing.partnerId];
      delete persisted.cpPairs[userId];
      scheduleSave(persisted);
    }
    res.json({ ok: true });
  });

  app.post('/api/reports', (req, res) => {
    const reporterId = sanitizeText(req.body?.reporterId, 64) || 'anonymous';
    const reporterName = sanitizeText(req.body?.reporterName, 32) || 'Guest';
    const targetType =
      req.body?.targetType === 'room' || req.body?.targetType === 'user' || req.body?.targetType === 'bug'
        ? req.body.targetType
        : 'room';
    const targetName = sanitizeText(req.body?.targetName, 60);
    const reason = sanitizeText(req.body?.reason, 280);
    if (!reason || reason.length < 4) {
      res.status(400).json({ error: 'Please describe the issue before submitting.' });
      return;
    }
    const report: ModerationReport = {
      id: `rpt-${crypto.randomBytes(3).toString('hex')}`,
      reporterId,
      reporterName,
      targetType,
      targetName: targetName || 'General',
      reason,
      timestamp: Date.now(),
    };
    persisted.reports.unshift(report);
    if (persisted.reports.length > 50) persisted.reports.pop();
    pushNotification('Report received', `Report on "${report.targetName}" logged for review.`);
    scheduleSave(persisted);
    broadcastRoomsList();
    res.status(201).json({ report });
  });

  app.post('/api/schedule', (req, res) => {
    const title = sanitizeText(req.body?.title, 60);
    const description = sanitizeText(req.body?.description, 160);
    const scheduledFor = sanitizeText(req.body?.scheduledFor, 40);
    const hostName = sanitizeText(req.body?.hostName, 32) || 'Host';
    const hostColor = sanitizeColor(req.body?.hostColor);
    const categoryInput = req.body?.category as RoomCategory;
    const category: RoomCategory = ALLOWED_CATEGORIES.includes(categoryInput) ? categoryInput : 'Celebration';
    const requestedCover = typeof req.body?.coverImage === 'string' ? req.body.coverImage : '';
    const coverImage = COVER_IMAGES.includes(requestedCover) ? requestedCover : COVER_IMAGES[0];
    if (title.length < 2 || !scheduledFor) {
      res.status(400).json({ error: 'Title and schedule time are required.' });
      return;
    }
    const item: ScheduledParty = {
      id: `sched-${crypto.randomBytes(3).toString('hex')}`,
      title,
      description: description || 'Upcoming live party hangout.',
      category,
      hostName,
      hostColor,
      scheduledFor,
      coverImage,
      rsvps: [sanitizeText(req.body?.userId, 64) || 'creator'],
    };
    persisted.schedule.unshift(item);
    if (persisted.schedule.length > 20) persisted.schedule.pop();
    pushNotification('Party scheduled', `${hostName} scheduled "${title}" (${scheduledFor}).`);
    scheduleSave(persisted);
    broadcastRoomsList();
    res.status(201).json({ item });
  });

  app.post('/api/schedule/:id/rsvp', (req, res) => {
    const item = persisted.schedule.find((s) => s.id === req.params.id);
    const userId = sanitizeText(req.body?.userId, 64);
    if (!item || !userId) {
      res.status(404).json({ error: 'Scheduled party not found.' });
      return;
    }
    const existingIdx = item.rsvps.indexOf(userId);
    if (existingIdx >= 0) item.rsvps.splice(existingIdx, 1);
    else item.rsvps.push(userId);
    scheduleSave(persisted);
    broadcastRoomsList();
    res.json({ item });
  });

  const httpServer = createServer(app);
  const wss = new WebSocketServer({ noServer: true });
  const devFallbackWss = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', (req, socket, head) => {
    let pathname = '';
    try {
      pathname = new URL(req.url || '', `http://${req.headers.host || 'localhost'}`).pathname;
    } catch {
      pathname = req.url || '';
    }

    if (pathname === '/ws') {
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req);
      });
      return;
    }

    devFallbackWss.handleUpgrade(req, socket, head, (ws) => {
      ws.on('message', () => {});
      const keepAlive = setInterval(() => {
        if (ws.readyState === ws.OPEN) {
          try { ws.ping(); } catch {}
        } else {
          clearInterval(keepAlive);
        }
      }, 20000);
      ws.on('close', () => clearInterval(keepAlive));
    });
  });

  const wsHeartbeat = setInterval(() => {
    for (const c of clients) {
      if (!c.isAlive || c.ws.readyState !== WebSocket.OPEN) {
        clients.delete(c);
        try {
          c.ws.terminate();
        } catch {}
        if (c.roomId) {
          if (!hasOtherClientForUser(c.userId, c.roomId, c)) {
            removeUserFromRoomSeats(c.roomId, c.userId);
            if (removeUserSpeakRequests(c.roomId, c.userId)) {
              broadcastRoomSpeakRequests(c.roomId);
            }
          }
          broadcastRoomSeats(c.roomId);
        }
        continue;
      }
      c.isAlive = false;
      try {
        c.ws.ping();
      } catch {}
    }
  }, 25000);
  wss.on('close', () => clearInterval(wsHeartbeat));

  wss.on('connection', (ws) => {
    const client: ConnectedClient = {
      ws,
      userId: '',
      numericId: '',
      userName: '',
      avatarColor: '#D4AF37',
      roomId: null,
      isAlive: true,
    };
    clients.add(client);
    ws.on('pong', () => {
      client.isAlive = true;
    });

    sendJson(ws, {
      type: 'rooms:list',
      rooms: getActiveRooms().map(buildRoomSummary),
      schedule: persisted.schedule,
      notifications: persisted.notifications,
      luckyGifts: persisted.luckyGifts,
    });
    sendJson(ws, {
      type: 'luckyGifts:sync',
      luckyGifts: persisted.luckyGifts,
    });

    ws.on('message', (raw) => {
      let msg: ClientToServerMessage;
      try {
        msg = JSON.parse(raw.toString()) as ClientToServerMessage;
      } catch {
        sendJson(ws, { type: 'error', message: 'Invalid message format.' });
        return;
      }
      if (!msg || typeof msg.type !== 'string') return;

      if (msg.type === 'profile:update') {
        const nextId = sanitizeText(msg.user?.id, 64);
        const nextNumeric = sanitizeText(msg.user?.numericId, 16);
        const nextName = sanitizeText(msg.user?.name, 28);
        if (!isRealAuthenticatedIdentity(nextId, nextName)) return;
        client.userId = nextId;
        if (nextNumeric) client.numericId = nextNumeric;
        client.userName = nextName;
        client.avatarColor = sanitizeColor(msg.user?.avatarColor);
        client.photoURL = sanitizePhotoUrl(msg.user?.photoURL);
        syncUserWallet(client.userId);
        if (client.roomId) {
          const room = persisted.rooms.find((r) => r.id === client.roomId);
          const seats = liveSeats.get(client.roomId);
          if (room && (room.ownerUserId === client.userId || room.hostId === client.userId)) {
            room.hostName = client.userName;
            room.hostNumericId = client.numericId;
            room.hostColor = client.avatarColor;
            if (client.photoURL) room.hostPhotoURL = client.photoURL;
            scheduleSave(persisted);
          }
          if (seats) {
            for (const seat of seats) {
              if (seat.userId === client.userId) {
                seat.userName = client.userName;
                seat.numericId = client.numericId;
                seat.avatarColor = client.avatarColor;
                seat.photoURL = client.photoURL || null;
              }
            }
            broadcastRoomSeats(client.roomId);
          }
        }
        return;
      }

      if (msg.type === 'room:join') {
        const room = persisted.rooms.find((r) => r.id === msg.roomId || r.numericId === msg.roomId);
        if (!room) {
          sendJson(ws, { type: 'error', message: 'Party room not found.' });
          return;
        }
        const prevRoomId = client.roomId;
        const nextId = sanitizeText(msg.user?.id, 64);
        const effectiveId = nextId || client.userId;
        const dirUser = persisted.users.find((u) => u.id === effectiveId);
        const nextNumeric = sanitizeText(msg.user?.numericId, 16) || dirUser?.numericId || client.numericId;
        const rawIncomingName = sanitizeText(msg.user?.name, 28);
        const nextName =
          (rawIncomingName && !isFakeOrTestName(rawIncomingName) ? rawIncomingName : '') ||
          (dirUser?.name && !isFakeOrTestName(dirUser.name) ? dirUser.name : '') ||
          (client.userName && !isFakeOrTestName(client.userName) ? client.userName : '');
        if (!isRealAuthenticatedIdentity(effectiveId, nextName)) {
          sendJson(ws, { type: 'error', message: 'Please sign in first to join a room.' });
          return;
        }
        client.userId = effectiveId;
        if (nextNumeric) client.numericId = nextNumeric;
        client.userName = nextName;
        client.avatarColor = sanitizeColor(msg.user?.avatarColor || dirUser?.avatarColor);
        client.photoURL = sanitizePhotoUrl(msg.user?.photoURL || dirUser?.photoURL);

        const userEquipped = (persisted.userEquipped && persisted.userEquipped[client.userId]) || {};
        const userUnlocks = (persisted.userUnlocks && persisted.userUnlocks[client.userId]) || { vipLevel: 0, ownedItems: [] };
        const rawFrame = sanitizeText(msg.user?.frameId, 64) || userEquipped.Frame || null;
        const frameId = rawFrame || null;

        const rawCar = sanitizeText(msg.user?.carId, 64) || userEquipped['Car Entry'] || null;
        const carId = rawCar || null;

        const rawEntryTag = sanitizeText(msg.user?.entryTagId, 64) || userEquipped['Entry Tag'] || null;
        const entryTagId = rawEntryTag || null;

        const vipLevel = typeof msg.user?.vipLevel === 'number' ? msg.user.vipLevel : userUnlocks.vipLevel || 0;
        const svipLevel = typeof msg.user?.svipLevel === 'number' ? msg.user.svipLevel : 0;

        client.frameId = frameId;
        client.carId = carId;
        client.entryTagId = entryTagId;
        client.vipLevel = vipLevel;

        const isRoomOwner = room.ownerUserId === client.userId || room.hostId === client.userId;
        if (room.isActive === false) {
          if (isRoomOwner) {
            room.isActive = true;
            room.hostName = client.userName;
            room.hostNumericId = client.numericId;
            room.hostColor = client.avatarColor;
            if (client.photoURL) room.hostPhotoURL = client.photoURL;
            ensureRoomSeats(room);
            scheduleSave(persisted);
            broadcastRoomsList();
          } else {
            sendJson(ws, { type: 'error', message: 'This room is currently closed by the owner.' });
            return;
          }
        }

        if ((room.bannedIds ?? []).includes(client.userId) && !isRoomOwner) {
          sendJson(ws, { type: 'room:kicked', roomId: room.id, reason: 'You are blocked from entering this room.' });
          return;
        }

        if (prevRoomId && prevRoomId !== room.id) {
          client.roomId = null;
          if (!hasOtherClientForUser(client.userId, prevRoomId, client)) {
            removeUserFromRoomSeats(prevRoomId, client.userId);
            if (removeUserSpeakRequests(prevRoomId, client.userId)) {
              broadcastRoomSpeakRequests(prevRoomId);
            }
          }
          broadcastRoomSeats(prevRoomId);
        }

        client.roomId = room.id;
        ensureRoomSeats(room);
        if (isRoomOwner) {
          room.hostName = client.userName;
          room.hostNumericId = client.numericId;
          room.hostColor = client.avatarColor;
          if (client.photoURL) room.hostPhotoURL = client.photoURL;
        }

        if (carId) {
          // Resolve car / premium entry details & broadcast arrival
          const premiumEntry = findPremiumEntryById(carId);
          const carStoreItem = SERVER_STORE_ITEMS.find((s) => s.id === carId);
          const carName =
            premiumEntry?.name ||
            carStoreItem?.name ||
            (carId === 'entry-lion' ? 'Lion Entry' : 'Car Entry');
          const carImage =
            premiumEntry?.image || '/src/assets/images/vip_car_entrance_1798447368729.jpg';

          const arrivalBurst: RoomArrivalBurst = {
            id: `arr-${crypto.randomUUID()}`,
            roomId: room.id,
            userId: client.userId,
            numericId: client.numericId,
            userName: client.userName,
            avatarColor: client.avatarColor,
            photoURL: client.photoURL,
            frameId: frameId || undefined,
            entryTagId: entryTagId || undefined,
            carId,
            carName,
            carImage,
            animationType: premiumEntry?.animationType || 'sweep-right',
            imageFilter: premiumEntry?.imageFilter || 'none',
            accent: premiumEntry?.accent || '#F6D57A',
            rarity: premiumEntry?.rarity || 'VIP',
            vipLevel,
            svipLevel,
            timestamp: Date.now(),
          };

          const arrivalMessage: ChatMessage = {
            id: `msg-${crypto.randomUUID()}`,
            roomId: room.id,
            userId: client.userId,
            userName: client.userName,
            avatarColor: client.avatarColor,
            photoURL: client.photoURL,
            frameId: frameId || undefined,
            entryTagId: entryTagId || undefined,
            carId,
            vipLevel,
            text: `${client.userName} arrived in style with ${carName}!`,
            kind: 'arrival',
            timestamp: Date.now(),
          };
          room.messages.push(arrivalMessage);
          if (room.messages.length > 100) room.messages.shift();

          sendJson(ws, { type: 'room:state', room: buildFullRoom(room) });
          syncUserWallet(client.userId);
          broadcastRoomSeats(room.id);

          broadcastRoom(room.id, {
            type: 'room:arrival',
            roomId: room.id,
            arrival: arrivalBurst,
          });

          broadcastRoom(room.id, {
            type: 'room:chat',
            message: arrivalMessage,
          });
        } else {
          const plainJoinMsg: ChatMessage = {
            id: `msg-${crypto.randomUUID()}`,
            roomId: room.id,
            userId: client.userId,
            userName: client.userName,
            avatarColor: client.avatarColor,
            photoURL: client.photoURL,
            frameId: frameId || undefined,
            entryTagId: entryTagId || undefined,
            vipLevel,
            text: `${client.userName} joined the room.`,
            kind: 'system',
            timestamp: Date.now(),
          };
          room.messages.push(plainJoinMsg);
          if (room.messages.length > 100) room.messages.shift();

          sendJson(ws, { type: 'room:state', room: buildFullRoom(room) });
          syncUserWallet(client.userId);
          broadcastRoomSeats(room.id);

          broadcastRoom(room.id, {
            type: 'room:chat',
            message: plainJoinMsg,
          });
        }
        for (const peer of clients) {
          if (peer !== client && peer.roomId === room.id) {
            sendJson(peer.ws, {
              type: 'rtc:peerReady',
              roomId: room.id,
              userId: client.userId,
            });
          }
        }
        return;
      }

      if (msg.type === 'room:leave') {
        const roomId = client.roomId;
        if (!roomId) return;
        client.roomId = null;
        if (!hasOtherClientForUser(client.userId, roomId, client)) {
          removeUserFromRoomSeats(roomId, client.userId);
          if (removeUserSpeakRequests(roomId, client.userId)) {
            broadcastRoomSpeakRequests(roomId);
          }
        }
        broadcastRoomSeats(roomId);
        return;
      }

      if (msg.type === 'chat:send' || msg.type === 'game:event') {
        if (!isRealAuthenticatedIdentity(client.userId, client.userName)) return;
        const room = persisted.rooms.find((r) => r.id === msg.roomId);
        const text = sanitizeText(msg.text, 280);
        const messageId =
          msg.type === 'chat:send'
            ? sanitizeText(msg.messageId, 64) || `msg-${crypto.randomUUID()}`
            : `game-${crypto.randomUUID()}`;
        if (!room || !text) return;
        if (msg.type === 'chat:send' && room.chatEnabled === false && !isRoomAdmin(room, client.userId)) {
          sendJson(ws, { type: 'error', message: 'Room chat is currently paused by the admin.' });
          return;
        }
        if (room.messages.some((m) => m.id === messageId)) return;

        const chatMessage: ChatMessage = {
          id: messageId,
          roomId: room.id,
          userId: client.userId,
          userName: client.userName,
          avatarColor: client.avatarColor,
          photoURL: client.photoURL,
          frameId: client.frameId || undefined,
          entryTagId: client.entryTagId || undefined,
          vipLevel: client.vipLevel || undefined,
          text,
          kind: msg.type === 'game:event' ? 'game' : 'chat',
          timestamp: Date.now(),
        };
        room.messages.push(chatMessage);
        if (room.messages.length > 120) room.messages.splice(0, room.messages.length - 120);
        scheduleSave(persisted);
        broadcastRoom(room.id, { type: 'room:chat', message: chatMessage });
        return;
      }

      if (msg.type === 'seat:take') {
        if (!isRealAuthenticatedIdentity(client.userId, client.userName)) return;
        const room = persisted.rooms.find((r) => r.id === msg.roomId);
        const seats = liveSeats.get(msg.roomId);
        if (!room || !seats) return;
        const idx = Number(msg.seatIndex);
        const target = seats.find((s) => s.index === idx);
        if (!Number.isInteger(idx) || !target) return;
        const isOwner = room.ownerUserId === client.userId || room.hostId === client.userId;
        const inviteKey = `${room.id}:${client.userId}`;
        const invite = pendingSeatInvites.get(inviteKey);
        const hasValidInvite = Boolean(invite && invite.seatIndex === idx && invite.expiresAt > Date.now());
        if (invite && invite.expiresAt <= Date.now()) {
          pendingSeatInvites.delete(inviteKey);
        }
        if (!isOwner && room.freeMic === false && !isRoomAdmin(room, client.userId) && !hasValidInvite) {
          sendJson(ws, { type: 'error', message: 'Free mic is off. Only the host or admins can assign seats.' });
          return;
        }
        if (target.isLocked && !isOwner && !hasValidInvite) {
          sendJson(ws, { type: 'error', message: 'This seat is locked by the room host.' });
          return;
        }
        if (target.userId && target.userId !== client.userId) {
          sendJson(ws, { type: 'error', message: 'That seat is already occupied.' });
          return;
        }
        if (target.isLocked && (isOwner || hasValidInvite)) {
          target.isLocked = false;
          persistLockedSeats(room, seats);
        }
        if (hasValidInvite) {
          pendingSeatInvites.delete(inviteKey);
        }
        const prevSeat = seats.find((s) => s.userId === client.userId);
        const nextMuted = prevSeat ? prevSeat.isMuted : false;
        removeUserFromRoomSeats(msg.roomId, client.userId);
        target.userId = client.userId;
        target.userName = client.userName;
        target.numericId = client.numericId;
        target.avatarColor = client.avatarColor;
        target.photoURL = client.photoURL || null;
        target.frameId = client.frameId || null;
        target.vipLevel = client.vipLevel || 0;
        target.isMuted = nextMuted;
        target.isSpeaking = false;
        target.handRaised = false;
        if (removeUserSpeakRequests(msg.roomId, client.userId)) {
          broadcastRoomSpeakRequests(msg.roomId);
        }
        broadcastRoomSeats(msg.roomId);
        return;
      }

      if (msg.type === 'seat:requestSpeak') {
        if (!isRealAuthenticatedIdentity(client.userId, client.userName)) return;
        const room = persisted.rooms.find((r) => r.id === msg.roomId);
        const seats = liveSeats.get(msg.roomId);
        if (!room || !seats) return;
        if (client.roomId !== room.id) return;
        const isOwner = room.ownerUserId === client.userId || room.hostId === client.userId;
        if ((room.bannedIds ?? []).includes(client.userId) && !isOwner) {
          sendJson(ws, { type: 'error', message: 'You cannot request a mic in this room.' });
          return;
        }
        const alreadySeated = seats.find((s) => s.userId === client.userId);
        if (alreadySeated) {
          sendJson(ws, { type: 'error', message: `You are already on Seat No.${alreadySeated.index}.` });
          return;
        }
        const idx = Number(msg.seatIndex);
        const target =
          (Number.isInteger(idx) ? seats.find((s) => s.index === idx) : undefined) ??
          seats.find((s) => !s.userId && !s.isLocked);
        if (!target) {
          sendJson(ws, { type: 'error', message: 'No open microphone seat is available right now.' });
          return;
        }
        if (target.isLocked && !isOwner) {
          sendJson(ws, { type: 'error', message: `Seat No.${target.index} is locked by the host.` });
          return;
        }
        if (target.userId) {
          sendJson(ws, { type: 'error', message: `Seat No.${target.index} is already occupied.` });
          return;
        }
        const current = getRoomSpeakRequests(room.id).filter((r) => r.userId !== client.userId);
        const reqItem: SeatSpeakRequest = {
          id: `req-${crypto.randomUUID()}`,
          roomId: room.id,
          seatIndex: target.index,
          userId: client.userId,
          numericId: client.numericId,
          userName: client.userName,
          avatarColor: client.avatarColor,
          photoURL: client.photoURL || null,
          createdAt: Date.now(),
        };
        current.push(reqItem);
        liveSpeakRequests.set(room.id, current.slice(-30));
        broadcastRoomSpeakRequests(room.id);
        return;
      }

      if (msg.type === 'seat:cancelRequest') {
        if (removeUserSpeakRequests(msg.roomId, client.userId)) {
          broadcastRoomSpeakRequests(msg.roomId);
        }
        return;
      }

      if (msg.type === 'host:respondSpeakRequest') {
        const room = persisted.rooms.find((r) => r.id === msg.roomId);
        const seats = liveSeats.get(msg.roomId);
        if (!room || !seats) return;
        if (!isRoomAdmin(room, client.userId)) {
          sendJson(ws, { type: 'error', message: 'Only the room host or admin can approve or reject mic requests.' });
          return;
        }
        const list = getRoomSpeakRequests(room.id);
        const reqItem = list.find((r) => r.id === msg.requestId);
        if (!reqItem) {
          broadcastRoomSpeakRequests(room.id);
          return;
        }
        const remaining = list.filter((r) => r.id !== reqItem.id);
        if (remaining.length === 0) liveSpeakRequests.delete(room.id);
        else liveSpeakRequests.set(room.id, remaining);

        if (msg.action === 'reject') {
          broadcastRoomSpeakRequests(room.id);
          for (const targetClient of clients) {
            if (targetClient.roomId === room.id && targetClient.userId === reqItem.userId) {
              sendJson(targetClient.ws, {
                type: 'room:requestRejected',
                roomId: room.id,
                byName: client.userName,
              });
            }
          }
          return;
        }

        if (!hasConnectedClientInRoom(room.id, reqItem.userId)) {
          broadcastRoomSpeakRequests(room.id);
          sendJson(ws, { type: 'error', message: `${reqItem.userName} left the room.` });
          return;
        }

        const targetSeat =
          seats.find((s) => s.index === reqItem.seatIndex && !s.userId && !s.isLocked) ??
          seats.find((s) => !s.userId && !s.isLocked);
        if (!targetSeat) {
          broadcastRoomSpeakRequests(room.id);
          sendJson(ws, { type: 'error', message: 'All unlocked seats are currently full.' });
          return;
        }

        const requesterClient = Array.from(clients).find(
          (c) => c.roomId === room.id && c.userId === reqItem.userId && c.ws.readyState === WebSocket.OPEN
        );
        removeUserFromRoomSeats(room.id, reqItem.userId);
        targetSeat.userId = reqItem.userId;
        targetSeat.userName = requesterClient?.userName || reqItem.userName;
        targetSeat.numericId = requesterClient?.numericId || reqItem.numericId;
        targetSeat.avatarColor = requesterClient?.avatarColor || reqItem.avatarColor;
        targetSeat.photoURL = (requesterClient?.photoURL ?? reqItem.photoURL) || null;
        targetSeat.frameId = requesterClient?.frameId || null;
        targetSeat.vipLevel = requesterClient?.vipLevel || 0;
        targetSeat.isMuted = false;
        targetSeat.isSpeaking = false;
        targetSeat.handRaised = false;

        const approvedMsg: ChatMessage = {
          id: `msg-${crypto.randomUUID()}`,
          roomId: room.id,
          userId: reqItem.userId,
          userName: targetSeat.userName,
          avatarColor: targetSeat.avatarColor,
          photoURL: targetSeat.photoURL || undefined,
          text: `took Mic Seat No.${targetSeat.index} (Approved by ${client.userName}).`,
          kind: 'system',
          timestamp: Date.now(),
        };
        room.messages.push(approvedMsg);
        if (room.messages.length > 100) room.messages.shift();

        broadcastRoomSpeakRequests(room.id);
        broadcastRoomSeats(room.id);
        broadcastRoom(room.id, { type: 'room:chat', message: approvedMsg });
        return;
      }

      if (msg.type === 'seat:leave') {
        removeUserFromRoomSeats(msg.roomId, client.userId);
        broadcastRoomSeats(msg.roomId);
        return;
      }

      if (msg.type === 'seat:toggleMute') {
        const seats = liveSeats.get(msg.roomId);
        if (!seats) return;
        const mine = seats.find((s) => s.userId === client.userId);
        if (!mine) return;
        mine.isMuted = !mine.isMuted;
        if (mine.isMuted) mine.isSpeaking = false;
        broadcastRoomSeats(msg.roomId);
        return;
      }

      if (msg.type === 'seat:toggleHand') {
        const seats = liveSeats.get(msg.roomId);
        if (!seats) return;
        const mine = seats.find((s) => s.userId === client.userId);
        if (!mine) return;
        mine.handRaised = !mine.handRaised;
        broadcastRoomSeats(msg.roomId);
        return;
      }

      if (msg.type === 'seat:speaking') {
        const seats = liveSeats.get(msg.roomId);
        if (!seats) return;
        const mine = seats.find((s) => s.userId === client.userId);
        if (!mine || mine.isMuted) return;
        const nextSpeaking = Boolean(msg.isSpeaking);
        if (mine.isSpeaking !== nextSpeaking) {
          mine.isSpeaking = nextSpeaking;
          broadcastRoomSeats(msg.roomId);
        }
        return;
      }

      // Host & Room Admin authoritative seat controls: mute / unmute / lock / unlock / remove
      if (msg.type === 'host:seatControl') {
        const room = persisted.rooms.find((r) => r.id === msg.roomId);
        const seats = liveSeats.get(msg.roomId);
        if (!room || !seats) return;
        if (!isRoomAdmin(room, client.userId)) {
          sendJson(ws, { type: 'error', message: 'Only the room host or admin can manage seats.' });
          return;
        }
        const target = seats.find((s) => s.index === Number(msg.seatIndex));
        if (!target) return;
        const isTargetRoomOwner = Boolean(
          target.userId && (target.userId === room.ownerUserId || target.userId === room.hostId)
        );
        const isSelfOwner = room.ownerUserId === client.userId || room.hostId === client.userId;
        if (isTargetRoomOwner && !isSelfOwner) {
          sendJson(ws, { type: 'error', message: 'Admins cannot remove or mute the room owner.' });
          return;
        }
        if (msg.action === 'mute') {
          target.isMuted = true;
          target.isSpeaking = false;
        } else if (msg.action === 'unmute') {
          if (!target.userId && target.isLocked) {
            target.isLocked = false;
            persistLockedSeats(room, seats);
          }
          target.isMuted = false;
        } else if (msg.action === 'lock') {
          target.isLocked = true;
          target.userId = null;
          target.userName = null;
          target.numericId = null;
          target.avatarColor = null;
          target.photoURL = null;
          target.isSpeaking = false;
          target.handRaised = false;
          persistLockedSeats(room, seats);
        } else if (msg.action === 'unlock') {
          target.isLocked = false;
          persistLockedSeats(room, seats);
        } else if (msg.action === 'remove') {
          target.userId = null;
          target.userName = null;
          target.numericId = null;
          target.avatarColor = null;
          target.photoURL = null;
          target.isMuted = true;
          target.isSpeaking = false;
          target.handRaised = false;
        }
        broadcastRoomSeats(msg.roomId);
        return;
      }

      if (msg.type === 'host:inviteToSeat') {
        const room = persisted.rooms.find((r) => r.id === msg.roomId);
        const seats = liveSeats.get(msg.roomId);
        if (!room || !seats) return;
        if (!isRoomAdmin(room, client.userId)) {
          sendJson(ws, { type: 'error', message: 'Only the room host or admin can invite users to seats.' });
          return;
        }
        const idx = Number(msg.seatIndex);
        const targetSeat = seats.find((s) => s.index === idx);
        if (!Number.isInteger(idx) || !targetSeat) return;
        const targetUserId = sanitizeText(msg.targetUserId, 80);
        if (!targetUserId) return;
        const matchingClients = Array.from(clients).filter(
          (c) => c.roomId === room.id && c.userId === targetUserId
        );
        if (matchingClients.length === 0) {
          sendJson(ws, { type: 'error', message: 'That user is no longer in the room.' });
          return;
        }
        pendingSeatInvites.set(`${room.id}:${targetUserId}`, {
          seatIndex: idx,
          expiresAt: Date.now() + 90_000,
        });
        for (const targetClient of matchingClients) {
          sendJson(targetClient.ws, {
            type: 'room:seatInvite',
            roomId: room.id,
            roomTitle: room.title,
            seatIndex: idx,
            inviterName: client.userName,
          });
        }
        return;
      }

      if (msg.type === 'host:bulkSeats') {
        const room = persisted.rooms.find((r) => r.id === msg.roomId);
        const seats = liveSeats.get(msg.roomId);
        if (!room || !seats) return;
        if (!isRoomAdmin(room, client.userId)) {
          sendJson(ws, { type: 'error', message: 'Only the room host or admin can manage seats.' });
          return;
        }
        for (const s of seats) {
          if (s.isHost) continue;
          if (msg.action === 'muteAll') {
            if (s.userId) {
              s.isMuted = true;
              s.isSpeaking = false;
            }
          } else if (msg.action === 'lockEmpty') {
            if (!s.userId) s.isLocked = true;
          } else if (msg.action === 'unlockAll') {
            s.isLocked = false;
          }
        }
        if (msg.action === 'lockEmpty' || msg.action === 'unlockAll') {
          persistLockedSeats(room, seats);
        }
        broadcastRoomSeats(room.id);
        return;
      }

      if (msg.type === 'host:setLayout') {
        const room = persisted.rooms.find((r) => r.id === msg.roomId);
        const seats = liveSeats.get(msg.roomId);
        if (!room || !seats || !isRoomAdmin(room, client.userId)) return;
        const nextMax: 8 | 10 | 15 =
          msg.maxSeats === 15 ? 15 : msg.maxSeats === 10 ? 10 : 8;
        room.maxSeats = nextMax;
        const resized = resizeSeats(seats, nextMax);
        liveSeats.set(room.id, resized);
        persistLockedSeats(room, resized);
        broadcastRoomSeats(room.id);
        broadcastRoomsList();
        return;
      }

      if (msg.type === 'host:setAnnouncement') {
        const room = persisted.rooms.find((r) => r.id === msg.roomId);
        if (!room || !isRoomAdmin(room, client.userId)) return;
        const announcement = sanitizeText(msg.announcement, 180);
        const welcomeMessage = sanitizeText(msg.welcomeMessage, 180);
        if (announcement) room.announcement = announcement;
        if (welcomeMessage) room.welcomeMessage = welcomeMessage;
        scheduleSave(persisted);
        broadcastRoom(room.id, {
          type: 'room:meta',
          roomId: room.id,
          announcement: room.announcement,
          welcomeMessage: room.welcomeMessage,
        });
        broadcastRoomSettings(room);
        return;
      }

      if (msg.type === 'host:updateRoom') {
        const room = persisted.rooms.find((r) => r.id === msg.roomId);
        if (!room || !isRoomAdmin(room, client.userId) || !msg.patch) return;
        if (typeof msg.patch.title === 'string') {
          const t = sanitizeText(msg.patch.title, 60);
          if (t.length >= 2) room.title = t;
        }
        if (typeof msg.patch.description === 'string') {
          const d = sanitizeText(msg.patch.description, 180);
          if (d) room.description = d;
        }
        if (msg.patch.category && ALLOWED_CATEGORIES.includes(msg.patch.category)) {
          room.category = msg.patch.category;
        }
        if (typeof msg.patch.announcement === 'string') {
          const a = sanitizeText(msg.patch.announcement, 180);
          if (a) room.announcement = a;
        }
        if (typeof msg.patch.welcomeMessage === 'string') {
          const w = sanitizeText(msg.patch.welcomeMessage, 180);
          if (w) room.welcomeMessage = w;
        }
        if (typeof msg.patch.chatEnabled === 'boolean') room.chatEnabled = msg.patch.chatEnabled;
        if (typeof msg.patch.giftsEnabled === 'boolean') room.giftsEnabled = msg.patch.giftsEnabled;
        if (typeof msg.patch.freeMic === 'boolean') room.freeMic = msg.patch.freeMic;
        scheduleSave(persisted);
        broadcastRoomSettings(room);
        broadcastRoomsList();
        return;
      }

      if (msg.type === 'host:setCover') {
        const room = persisted.rooms.find((r) => r.id === msg.roomId);
        if (!room || !isRoomAdmin(room, client.userId)) return;
        const nextCover = sanitizePhotoUrl(msg.coverImage);
        if (!nextCover) return;
        room.coverImage = nextCover;
        scheduleSave(persisted);
        broadcastRoom(room.id, {
          type: 'room:cover',
          roomId: room.id,
          coverImage: nextCover,
        });
        broadcastRoomsList();
        return;
      }

      if (msg.type === 'host:setAdmin') {
        const room = persisted.rooms.find((r) => r.id === msg.roomId);
        if (!room || room.hostId !== client.userId) {
          sendJson(ws, { type: 'error', message: 'Only the room owner can appoint or remove admins.' });
          return;
        }
        const rawTarget = sanitizeText(msg.targetUserId, 64);
        if (!rawTarget) return;
        const matched = persisted.users.find((u) => u.id === rawTarget || u.numericId === rawTarget);
        const resolvedId = matched?.id || rawTarget;
        if (resolvedId === room.hostId) return;
        const admins = new Set(room.adminIds ?? []);
        if (msg.action === 'add') admins.add(resolvedId);
        else admins.delete(resolvedId);
        room.adminIds = Array.from(admins).slice(0, 12);
        scheduleSave(persisted);
        broadcastRoomSettings(room);
        broadcastRoomsList();
        return;
      }

      if (msg.type === 'host:banUser') {
        const room = persisted.rooms.find((r) => r.id === msg.roomId);
        if (!room || !isRoomAdmin(room, client.userId)) return;
        const targetId = sanitizeText(msg.targetUserId, 64);
        if (!targetId || targetId === room.hostId) return;
        if ((room.adminIds ?? []).includes(targetId) && room.hostId !== client.userId) {
          sendJson(ws, { type: 'error', message: 'Only the room owner can ban an admin.' });
          return;
        }
        const bans = new Set(room.bannedIds ?? []);
        if (msg.action === 'ban') {
          bans.add(targetId);
          room.adminIds = (room.adminIds ?? []).filter((id) => id !== targetId);
          removeUserFromRoomSeats(room.id, targetId);
          if (removeUserSpeakRequests(room.id, targetId)) {
            broadcastRoomSpeakRequests(room.id);
          }
          for (const c of clients) {
            if (c.roomId === room.id && c.userId === targetId) {
              c.roomId = null;
              sendJson(c.ws, {
                type: 'room:kicked',
                roomId: room.id,
                reason: 'You were removed from this room by an admin.',
              });
            }
          }
          broadcastRoomSeats(room.id);
        } else {
          bans.delete(targetId);
        }
        room.bannedIds = Array.from(bans).slice(0, 50);
        scheduleSave(persisted);
        broadcastRoomSettings(room);
        return;
      }

      if (msg.type === 'host:clearChat') {
        const room = persisted.rooms.find((r) => r.id === msg.roomId);
        if (!room || !isRoomAdmin(room, client.userId)) return;
        room.messages = [];
        scheduleSave(persisted);
        broadcastRoom(room.id, { type: 'room:chatCleared', roomId: room.id });
        return;
      }

      if (msg.type === 'host:deleteRoom') {
        const room = persisted.rooms.find((r) => r.id === msg.roomId);
        if (!room) return;
        if (room.ownerUserId !== client.userId && room.hostId !== client.userId) {
          sendJson(ws, { type: 'error', message: 'Only the room owner can close this room.' });
          return;
        }
        // Soft-close permanent room: remove from Active Rooms list while preserving Room ID, settings, admins, followers, and locked seats
        room.isActive = false;
        liveSpeakRequests.delete(room.id);
        const seats = liveSeats.get(room.id);
        if (seats) {
          for (const seat of seats) {
            seat.userId = null;
            seat.userName = null;
            seat.numericId = null;
            seat.avatarColor = null;
            seat.photoURL = null;
            seat.isMuted = true;
            seat.isSpeaking = false;
            seat.handRaised = false;
          }
        }
        for (const c of clients) {
          if (c.roomId === room.id) {
            c.roomId = null;
            sendJson(c.ws, { type: 'room:deleted', roomId: room.id });
          }
        }
        scheduleSave(persisted);
        broadcastRoomsList();
        return;
      }

      if (msg.type === 'reaction:send') {
        if (!isRealAuthenticatedIdentity(client.userId, client.userName)) return;
        const room = persisted.rooms.find((r) => r.id === msg.roomId);
        if (!room) return;
        const now = Date.now();
        const rateKey = `${room.id}:${client.userId}`;
        const history = (reactionRateLimits.get(rateKey) ?? []).filter((ts) => now - ts < 10_000);
        const lastSent = history[history.length - 1] ?? 0;
        // Anti-spam limits: minimum 600ms cooldown, max 6 emojis per 10 seconds per user
        if (now - lastSent < 600 || history.length >= 6) {
          sendJson(ws, {
            type: 'error',
            message: 'Please wait a moment before sending another emoji.',
          });
          return;
        }
        history.push(now);
        reactionRateLimits.set(rateKey, history);

        const emoji = ALLOWED_EMOJIS.has(msg.emoji) ? msg.emoji : '🎉';
        const label = ALLOWED_EMOJI_LABELS[emoji] ?? 'Party';
        const record: ReactionRecord = {
          id: `rx-${crypto.randomUUID()}`,
          roomId: room.id,
          userId: client.userId,
          numericId: client.numericId,
          userName: client.userName,
          emoji,
          label,
          timestamp: now,
        };
        if (!Array.isArray(persisted.reactionLog)) persisted.reactionLog = [];
        persisted.reactionLog.push(record);
        if (persisted.reactionLog.length > 200) {
          persisted.reactionLog.splice(0, persisted.reactionLog.length - 200);
        }
        scheduleSave(persisted);

        broadcastRoom(msg.roomId, {
          type: 'room:reaction',
          roomId: msg.roomId,
          burst: {
            id: record.id,
            emoji,
            label,
            userId: client.userId,
            numericId: client.numericId,
            userName: client.userName,
            avatarColor: client.avatarColor,
            photoURL: client.photoURL,
            offsetX: 12 + Math.floor(Math.random() * 68),
            driftX: Math.floor(Math.random() * 44) - 22,
            createdAt: now,
          },
        });
        return;
      }

      // Server-validated gift balance transfer: Coins deducted ONLY with explicit gift send & sufficient balance
      if (msg.type === 'gift:send') {
        if (!isRealAuthenticatedIdentity(client.userId, client.userName)) return;
        const room = persisted.rooms.find((r) => r.id === msg.roomId);
        const normalGift = GIFTS[msg.giftId];
        const luckyGift = !normalGift
          ? persisted.luckyGifts.find((g) => g.id === msg.giftId)
          : undefined;
        const resolvedGift = normalGift
          ? { name: normalGift.name, cost: normalGift.cost, image: normalGift.image, isLucky: false }
          : luckyGift
          ? { name: luckyGift.name, cost: luckyGift.coinPrice, image: luckyGift.image, isLucky: true }
          : null;
        if (!room || !resolvedGift) return;
        if (room.giftsEnabled === false && !isRoomAdmin(room, client.userId)) {
          sendJson(ws, { type: 'error', message: 'Gifts are currently paused in this room.' });
          return;
        }
        const rawQty = Number(msg.quantity);
        const quantity = Number.isFinite(rawQty) ? Math.max(1, Math.min(99, Math.floor(rawQty))) : 1;
        const seats = liveSeats.get(room.id) ?? [];
        const sendToAll = Boolean(msg.sendToAll);

        const resolveNumericId = (uid: string): string => {
          const seatMatch = seats.find((s) => s.userId === uid);
          if (seatMatch?.numericId) return seatMatch.numericId;
          const listenerMatch = getRoomListeners(room.id).find((l) => l.id === uid);
          if (listenerMatch?.numericId) return listenerMatch.numericId;
          const dirMatch = persisted.users.find((u) => u.id === uid || u.numericId === uid);
          if (dirMatch?.numericId) return dirMatch.numericId;
          if (uid === room.hostId) return room.hostNumericId;
          return makeNumericId(uid);
        };

        const recipients = sendToAll
          ? seats
              .filter((s) => s.userId && s.userId !== client.userId)
              .map((s) => ({
                id: s.userId!,
                numericId: s.numericId || resolveNumericId(s.userId!),
                name: s.userName || 'Guest',
              }))
          : (() => {
              const targetId = sanitizeText(msg.recipientId, 64) || room.hostId;
              return [
                {
                  id: targetId,
                  numericId: resolveNumericId(targetId),
                  name: sanitizeText(msg.recipientName, 32) || room.hostName,
                },
              ];
            })();

        if (recipients.length === 0) {
          recipients.push({
            id: room.hostId,
            numericId: room.hostNumericId,
            name: room.hostName,
          });
        }

        const unitCost = Math.max(0, Math.floor(resolvedGift.cost));
        const totalCost = unitCost * quantity * recipients.length;
        const senderWallet = ensureWallet(client.userId);
        if (senderWallet.coins < totalCost) {
          sendJson(ws, {
            type: 'wallet:sync',
            coins: senderWallet.coins,
            beans: senderWallet.beans,
            gems: senderWallet.gems,
            error: `Need ${totalCost} Coins (${quantity}× to ${recipients.length} recipient${recipients.length === 1 ? '' : 's'}). Your coins were not deducted.`,
          });
          return;
        }

        senderWallet.coins -= totalCost;
        const luckyRound = resolvedGift.isLucky
          ? evaluateLuckyBackupRound({
              roomId: room.id,
              senderId: client.userId,
              senderName: client.userName,
              giftId: msg.giftId,
              giftName: resolvedGift.name,
              quantity,
              spentCoins: totalCost,
            })
          : undefined;
        if (luckyRound && luckyRound.rewardCoins > 0) {
          senderWallet.coins += luckyRound.rewardCoins;
        }
        if (luckyRound) {
          if (!persisted.luckyRounds) persisted.luckyRounds = [];
          persisted.luckyRounds.unshift(luckyRound);
          if (persisted.luckyRounds.length > 300) persisted.luckyRounds.pop();
        }
        const beansPerRecipient = Math.floor(unitCost * quantity * 0.8);
        for (const rec of recipients) {
          const recWallet = ensureWallet(rec.id);
          recWallet.beans += beansPerRecipient;
          recordReceivedGiftInventory(
            rec.id,
            msg.giftId,
            resolvedGift.name,
            quantity,
            resolvedGift.image,
            resolvedGift.isLucky
          );
          syncUserWallet(rec.id);
        }
        syncUserWallet(client.userId);
        if (luckyRound) {
          sendJson(ws, {
            type: 'lucky:roundResult',
            round: luckyRound,
            wallet: {
              coins: senderWallet.coins,
              beans: senderWallet.beans,
              gems: senderWallet.gems,
            },
          });
        }

        room.totalGifts += totalCost;
        const recipientLabel = sendToAll ? `All in Room (${recipients.length})` : recipients[0].name;
        const receiverNumericId = sendToAll ? undefined : recipients[0].numericId;
        const tx: GiftTransaction = {
          id: `gtx-${crypto.randomUUID()}`,
          roomId: room.id,
          roomTitle: room.title,
          giftId: msg.giftId,
          giftName: resolvedGift.name,
          quantity,
          cost: totalCost,
          beansCredited: beansPerRecipient * recipients.length,
          senderId: client.userId,
          senderName: client.userName,
          receiverId: sendToAll ? room.hostId : recipients[0].id,
          receiverNumericId,
          receiverName: recipientLabel,
          isLucky: resolvedGift.isLucky,
          luckyRound,
          sendToAll,
          timestamp: Date.now(),
        };
        persisted.giftHistory.unshift(tx);
        if (persisted.giftHistory.length > 250) persisted.giftHistory.pop();

        const qtyLabel = quantity > 1 ? `${quantity}× ` : '';
        const luckyTag = luckyRound
          ? ` (Lucky · ${luckyRound.backupPercent}% Backup: +${luckyRound.rewardCoins}c)`
          : resolvedGift.isLucky
          ? ' (Lucky Gift)'
          : '';
        const idTag = receiverNumericId ? ` [ID: ${receiverNumericId}]` : '';
        const giftMessage: ChatMessage = {
          id: tx.id,
          roomId: room.id,
          userId: client.userId,
          userName: client.userName,
          avatarColor: client.avatarColor,
          text: `sent ${qtyLabel}${resolvedGift.name}${luckyTag} to ${recipientLabel}${idTag}`,
          kind: 'gift',
          giftId: msg.giftId,
          timestamp: tx.timestamp,
        };
        room.messages.push(giftMessage);
        if (room.messages.length > 120) room.messages.splice(0, room.messages.length - 120);
        pushNotification(
          resolvedGift.isLucky ? 'Lucky Gift sent' : 'Gift sent',
          `${client.userName} sent ${qtyLabel}${resolvedGift.name} to ${recipientLabel}${idTag}`,
          room.id
        );
        scheduleSave(persisted);

        broadcastRoom(room.id, {
          type: 'room:gift',
          roomId: room.id,
          totalGifts: room.totalGifts,
          message: giftMessage,
          tx,
          luckyRound,
          burst: {
            id: tx.id,
            giftId: msg.giftId,
            giftName: resolvedGift.name,
            giftImage: resolvedGift.image,
            quantity,
            senderName: client.userName,
            recipientName: recipientLabel,
            receiverNumericId,
            isLucky: resolvedGift.isLucky,
            luckyRound,
            cost: totalCost,
            sendToAll,
            createdAt: tx.timestamp,
          },
        });
        broadcastRoomsList();
        return;
      }

      if (msg.type === 'poll:create') {
        if (!isRealAuthenticatedIdentity(client.userId, client.userName)) return;
        const room = persisted.rooms.find((r) => r.id === msg.roomId);
        const question = sanitizeText(msg.question, 90);
        const rawOptions = Array.isArray(msg.options) ? msg.options : [];
        const cleanOptions = rawOptions.map((o) => sanitizeText(o, 48)).filter(Boolean).slice(0, 4);
        if (!room || !question || cleanOptions.length < 2) {
          sendJson(ws, { type: 'error', message: 'Poll needs a question and at least 2 options.' });
          return;
        }
        const poll: RoomPoll = {
          id: `poll-${crypto.randomBytes(3).toString('hex')}`,
          question,
          createdBy: client.userName,
          createdAt: Date.now(),
          options: cleanOptions.map((label, i) => ({
            id: `opt-${i}-${crypto.randomBytes(2).toString('hex')}`,
            label,
            votes: [],
          })),
        };
        room.poll = poll;
        scheduleSave(persisted);
        broadcastRoom(room.id, { type: 'room:poll', roomId: room.id, poll });
        return;
      }

      if (msg.type === 'poll:vote') {
        if (!isRealAuthenticatedIdentity(client.userId, client.userName)) return;
        const room = persisted.rooms.find((r) => r.id === msg.roomId);
        if (!room || !room.poll || room.poll.id !== msg.pollId) return;
        const targetOption = room.poll.options.find((o) => o.id === msg.optionId);
        if (!targetOption) return;
        for (const opt of room.poll.options) {
          const idx = opt.votes.indexOf(client.userId);
          if (idx >= 0) opt.votes.splice(idx, 1);
        }
        targetOption.votes.push(client.userId);
        scheduleSave(persisted);
        broadcastRoom(room.id, { type: 'room:poll', roomId: room.id, poll: room.poll });
        return;
      }

      if (msg.type === 'dj:update') {
        if (!isRealAuthenticatedIdentity(client.userId, client.userName)) return;
        const room = persisted.rooms.find((r) => r.id === msg.roomId);
        if (!room || !msg.patch) return;
        if (typeof msg.patch.isPlaying === 'boolean') room.dj.isPlaying = msg.patch.isPlaying;
        if (msg.patch.trackId && ALLOWED_TRACKS.includes(msg.patch.trackId)) room.dj.trackId = msg.patch.trackId;
        if (typeof msg.patch.bpm === 'number' && Number.isFinite(msg.patch.bpm)) {
          room.dj.bpm = Math.max(68, Math.min(140, Math.round(msg.patch.bpm)));
        }
        if (typeof msg.patch.volume === 'number' && Number.isFinite(msg.patch.volume)) {
          room.dj.volume = Math.max(0, Math.min(1, Number(msg.patch.volume.toFixed(2))));
        }
        room.dj.updatedBy = client.userName;
        scheduleSave(persisted);
        broadcastRoom(room.id, { type: 'room:dj', roomId: room.id, dj: room.dj });
        return;
      }

      if (msg.type === 'dj:sfx') {
        if (!ALLOWED_SFX.has(msg.sfxId)) return;
        broadcastRoom(msg.roomId, {
          type: 'room:sfx',
          roomId: msg.roomId,
          sfxId: msg.sfxId,
          byName: client.userName,
        });
        return;
      }

      if (msg.type === 'rtc:ready') {
        if (client.roomId !== msg.roomId) return;
        for (const peer of clients) {
          if (peer !== client && peer.roomId === msg.roomId) {
            sendJson(peer.ws, {
              type: 'rtc:peerReady',
              roomId: msg.roomId,
              userId: client.userId,
            });
            sendJson(ws, {
              type: 'rtc:peerReady',
              roomId: msg.roomId,
              userId: peer.userId,
            });
          }
        }
        return;
      }

      if (msg.type === 'rtc:offer' || msg.type === 'rtc:answer' || msg.type === 'rtc:ice') {
        if (client.roomId !== msg.roomId) return;
        const targetUserId = sanitizeText(msg.targetUserId, 64);
        if (!targetUserId) return;
        for (const peer of clients) {
          if (peer.roomId === msg.roomId && peer.userId === targetUserId) {
            if (msg.type === 'rtc:offer') {
              sendJson(peer.ws, {
                type: 'rtc:offer',
                roomId: msg.roomId,
                fromUserId: client.userId,
                sdp: msg.sdp,
              });
            } else if (msg.type === 'rtc:answer') {
              sendJson(peer.ws, {
                type: 'rtc:answer',
                roomId: msg.roomId,
                fromUserId: client.userId,
                sdp: msg.sdp,
              });
            } else {
              sendJson(peer.ws, {
                type: 'rtc:ice',
                roomId: msg.roomId,
                fromUserId: client.userId,
                candidate: msg.candidate,
              });
            }
          }
        }
        return;
      }

      if (msg.type === 'voice:pcm') {
        if (client.roomId !== msg.roomId) return;
        const seats = liveSeats.get(msg.roomId);
        const senderSeat = seats?.find((s) => s.userId === client.userId);
        if (!senderSeat || senderSeat.isMuted) return;
        if (typeof msg.pcmBase64 !== 'string' || msg.pcmBase64.length === 0 || msg.pcmBase64.length > 32768) {
          return;
        }
        const sampleRate = Number.isFinite(Number(msg.sampleRate))
          ? Math.max(8000, Math.min(48000, Math.floor(Number(msg.sampleRate))))
          : 16000;
        for (const peer of clients) {
          if (peer !== client && peer.roomId === msg.roomId) {
            sendJson(peer.ws, {
              type: 'voice:pcm',
              roomId: msg.roomId,
              fromUserId: client.userId,
              sampleRate,
              pcmBase64: msg.pcmBase64,
            });
          }
        }
      }
    });

    ws.on('close', () => {
      clients.delete(client);
      if (client.roomId) {
        if (!hasOtherClientForUser(client.userId, client.roomId, client)) {
          removeUserFromRoomSeats(client.roomId, client.userId);
          if (removeUserSpeakRequests(client.roomId, client.userId)) {
            broadcastRoomSpeakRequests(client.roomId);
          }
        }
        broadcastRoomSeats(client.roomId);
      }
    });
  });

  // Google Play Store (TWA Digital Asset Links), Google Search SEO & App Install metadata
  app.get('/.well-known/assetlinks.json', (_req, res) => {
    const packageName =
      sanitizeText(process.env.PLAY_STORE_PACKAGE_NAME || '', 128) || 'com.chinkipartylive.app';
    const rawFingerprints = process.env.PLAY_STORE_SHA256_FINGERPRINTS || '';
    const fingerprints = rawFingerprints
      .split(',')
      .map((s) => s.trim().toUpperCase())
      .filter((s) => /^[0-9A-F:]{20,}$/.test(s));

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.json([
      {
        relation: ['delegate_permission/common.handle_all_urls'],
        target: {
          namespace: 'android_app',
          package_name: packageName,
          sha256_cert_fingerprints: fingerprints,
        },
      },
    ]);
  });

  app.get('/robots.txt', (req, res) => {
    const baseUrl =
      process.env.APP_URL || `${req.protocol}://${req.get('host') || 'localhost:3000'}`;
    res.type('text/plain').send(
      [
        'User-agent: *',
        'Allow: /',
        'Disallow: /api/',
        `Sitemap: ${baseUrl.replace(/\/$/, '')}/sitemap.xml`,
      ].join('\n')
    );
  });

  app.get('/sitemap.xml', (req, res) => {
    const baseUrl =
      (process.env.APP_URL || `${req.protocol}://${req.get('host') || 'localhost:3000'}`).replace(
        /\/$/,
        ''
      );
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${baseUrl}/</loc>
    <changefreq>daily</changefreq>
    <priority>1.0</priority>
  </url>
</urlset>`;
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.send(xml);
  });

  app.get('/api/app-distribution', (req, res) => {
    const packageName =
      sanitizeText(process.env.PLAY_STORE_PACKAGE_NAME || '', 128) || 'com.chinkipartylive.app';
    const rawFingerprints = process.env.PLAY_STORE_SHA256_FINGERPRINTS || '';
    const hasFingerprints = rawFingerprints
      .split(',')
      .some((s) => /^[0-9A-Fa-f:]{20,}$/.test(s.trim()));
    const playStoreUrl = sanitizeText(process.env.PLAY_STORE_URL || '', 240);
    const appUrl =
      (process.env.APP_URL || `${req.protocol}://${req.get('host') || ''}`).replace(/\/$/, '');

    res.json({
      ok: true,
      appName: 'Chinki Party Live',
      packageName,
      playStoreUrl: playStoreUrl || null,
      assetLinksConfigured: hasFingerprints,
      manifestUrl: '/manifest.webmanifest',
      assetLinksUrl: '/.well-known/assetlinks.json',
      appUrl,
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Chinki Party Live running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
