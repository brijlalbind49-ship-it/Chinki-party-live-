import type {
  DjTrackId,
  GiftCategory,
  GiftDefinition,
  LevelMilestone,
  LuckyBackupTier,
  LuckyGiftItem,
  MedalItem,
  RechargePackage,
  RoomCategory,
  StoreCategory,
  StoreItem,
  SvipTier,
  TaskItem,
  UserProfile,
} from '../types';

export const LUCKY_BACKUP_TIERS: LuckyBackupTier[] = [
  { id: 'tier-0', label: 'No Return (Loss)', backupPercent: 0, chancePercent: 35, minRoll: 0, maxRoll: 3499, tone: 'loss' },
  { id: 'tier-25', label: 'Small Backup', backupPercent: 25, chancePercent: 25, minRoll: 3500, maxRoll: 5999, tone: 'partial' },
  { id: 'tier-50', label: 'Half Backup', backupPercent: 50, chancePercent: 20, minRoll: 6000, maxRoll: 7999, tone: 'partial' },
  { id: 'tier-90', label: 'High Backup', backupPercent: 90, chancePercent: 12, minRoll: 8000, maxRoll: 9199, tone: 'high' },
  { id: 'tier-140', label: 'Lucky Bonus', backupPercent: 140, chancePercent: 6, minRoll: 9200, maxRoll: 9799, tone: 'profit' },
  { id: 'tier-250', label: 'Mega Jackpot', backupPercent: 250, chancePercent: 2, minRoll: 9800, maxRoll: 9999, tone: 'profit' },
];

export const GOLD_BANNER_WELCOME = '/src/assets/images/gold_banner_welcome_1798375737343.jpg';
export const GOLD_BANNER_SING = '/src/assets/images/gold_banner_sing_1798375740013.jpg';
export const GOLD_GIFT_IMAGE = '/src/assets/images/gold_gift_showcase_1798375736754.jpg';
export const HERO_IMAGE = '/src/assets/images/hero_party_stage_1798375089490.jpg';
export const BLUE_FANTASY_ROOM_BG = '/src/assets/images/room_blue_fantasy_1798378528644.jpg';
export const ROYAL_PROFILE_COVER = '/src/assets/images/profile_cover_royal_1798378528263.jpg';
export const GIFT_EVENT_BANNER = '/src/assets/images/gift_event_banner_1798386026753.jpg';
export const GIFT_IMG_CROWN = '/src/assets/images/gift_3d_crown_1798386023927.jpg';
export const GIFT_IMG_ROSE = '/src/assets/images/gift_3d_rose_1798386026362.jpg';
export const GIFT_IMG_RING = '/src/assets/images/gift_3d_ring_1798386026680.jpg';
export const GIFT_IMG_CAR = '/src/assets/images/gift_3d_car_1798386027441.jpg';
export const GIFT_IMG_TROPHY = '/src/assets/images/gift_3d_trophy_1798386029229.jpg';

export const LUCKY_IMG_SUNGLASSES = '/src/assets/images/lucky_sunglasses_1798389779169.jpg';
export const LUCKY_IMG_CAMERA = '/src/assets/images/lucky_camera_1798389780879.jpg';
export const LUCKY_IMG_CRICKET = '/src/assets/images/lucky_cricket_racket_1798389781457.jpg';
export const LUCKY_IMG_STAR_JAR = '/src/assets/images/lucky_star_jar_1798389782932.jpg';
export const LUCKY_IMG_PERFUME = '/src/assets/images/lucky_perfume_1798389781507.jpg';
export const LUCKY_IMG_COLA = '/src/assets/images/lucky_cola.svg';
export const LUCKY_IMG_POPCORN = '/src/assets/images/lucky_popcorn_1798389782061.jpg';

export const LUCKY_GIFT_IMAGE_PRESETS: { label: string; url: string }[] = [
  { label: 'Sunglasses', url: LUCKY_IMG_SUNGLASSES },
  { label: 'Camera', url: LUCKY_IMG_CAMERA },
  { label: 'Cricket Racket', url: LUCKY_IMG_CRICKET },
  { label: 'Star Jar', url: LUCKY_IMG_STAR_JAR },
  { label: 'Roses', url: GIFT_IMG_ROSE },
  { label: 'Perfume', url: LUCKY_IMG_PERFUME },
  { label: 'Cola', url: LUCKY_IMG_COLA },
  { label: 'Popcorn', url: LUCKY_IMG_POPCORN },
  { label: 'Crown', url: GIFT_IMG_CROWN },
  { label: 'Trophy', url: GIFT_IMG_TROPHY },
];

export const WELCOME_SLIDES = [
  {
    id: 'welcome',
    eyebrow: 'VIP Audio Lounge',
    title: 'Welcome to Chinki Party Live',
    subtitle: 'Chat, Sing, Party, Friends Forever.',
    image: GOLD_BANNER_WELCOME,
    cta: 'Join Now',
  },
  {
    id: 'sing',
    eyebrow: 'Blue Fantasy Stage',
    title: '10 & 15 Seat Live Voice Rooms',
    subtitle: 'Sing together, play party games, and send animated gifts.',
    image: BLUE_FANTASY_ROOM_BG,
    cta: 'Start Singing',
  },
  {
    id: 'party',
    eyebrow: 'Royal Party Club',
    title: 'Host Your Own Party Room',
    subtitle: 'Spin live beats, earn Beans, and level up to 100.',
    image: GOLD_BANNER_SING,
    cta: 'Explore Rooms',
  },
];

export const COVER_OPTIONS: { url: string; label: string }[] = [
  { url: BLUE_FANTASY_ROOM_BG, label: 'Blue Fantasy' },
  { url: GOLD_BANNER_WELCOME, label: 'Golden Stage' },
  { url: GOLD_BANNER_SING, label: 'Gold Microphone' },
  { url: ROYAL_PROFILE_COVER, label: 'Royal Sapphire' },
  { url: '/src/assets/images/room_birthday_bash_1798375089448.jpg', label: 'Birthday Candles' },
  { url: '/src/assets/images/room_acoustic_night_1798375088862.jpg', label: 'Acoustic Lounge' },
];

export const ROOM_CATEGORIES: ('All' | RoomCategory)[] = [
  'All',
  'Celebration',
  'Music',
  'Chill',
  'Karaoke',
  'Games',
];

export const AVATAR_COLORS = [
  '#D4AF37',
  '#38BDF8',
  '#F43F5E',
  '#10B981',
  '#8B5CF6',
  '#3B82F6',
  '#EC4899',
  '#F97316',
];

export const EMOJI_REACTIONS: { emoji: string; label: string }[] = [
  { emoji: '👋', label: 'Welcome' },
  { emoji: '❤️', label: 'Love' },
  { emoji: '😘', label: 'Kiss' },
  { emoji: '😂', label: 'Laugh' },
  { emoji: '😭', label: 'Cry' },
  { emoji: '😡', label: 'Angry' },
  { emoji: '👏', label: 'Clap' },
  { emoji: '👍', label: 'Like' },
  { emoji: '👎', label: 'Dislike' },
  { emoji: '🤣', label: 'Funny' },
  { emoji: '🎉', label: 'Party' },
  { emoji: '🔥', label: 'Fire' },
  { emoji: '🎵', label: 'Music' },
  { emoji: '👑', label: 'Crown' },
  { emoji: '✨', label: 'Sparkle' },
  { emoji: '🌹', label: 'Rose' },
];

export const QUICK_REACTIONS = EMOJI_REACTIONS.map((item) => item.emoji);

export const GIFT_CATEGORIES: GiftCategory[] = [
  'Bag',
  'Hot',
  'Lucky',
  'Events',
  'Luxury',
  'SVIP',
  'Customize',
];

export const ROOM_GIFT_TABS = [
  'Gifts',
  'Customized',
  'Lucky',
  'Friend',
  'CP',
  'SVIP',
] as const;

export const GIFT_QUANTITIES = [1, 5, 10, 20, 50, 99] as const;

// Strictly Normal Gifts ONLY (no Lucky Gifts mixed into GIFT_CATALOG)
export const GIFT_CATALOG: GiftDefinition[] = [
  // Gifts (primary tab)
  { id: 'gold-rose', name: 'Gold Rose', category: 'Gifts', tabs: ['Gifts', 'Friend', 'CP'], cost: 10, accent: '#F6D57A', image: GIFT_IMG_ROSE, animation: 'pulse', icon: 'heart' },
  { id: 'sparkler', name: 'Gold Sparkler', category: 'Hot', tabs: ['Gifts'], cost: 15, accent: '#F6D57A', image: GOLD_GIFT_IMAGE, animation: 'pulse', icon: 'sparkler' },
  { id: 'singing-trophy', name: 'Star Trophy', category: 'Gifts', tabs: ['Gifts', 'Customized'], cost: 50, accent: '#FDE399', image: GIFT_IMG_TROPHY, animation: 'pulse', icon: 'crown' },
  { id: 'heart-glow', name: 'Sapphire Heart', category: 'Hot', tabs: ['Gifts', 'Friend'], cost: 20, accent: '#38BDF8', image: GIFT_IMG_RING, animation: 'bounce', icon: 'heart' },
  { id: 'confetti', name: 'Confetti Box', category: 'Events', tabs: ['Gifts'], cost: 25, accent: '#F6D57A', image: GOLD_GIFT_IMAGE, animation: 'bounce', icon: 'confetti' },
  { id: 'music', name: 'Golden Mic', category: 'Hot', tabs: ['Gifts', 'Friend'], cost: 50, accent: '#D4AF37', image: GIFT_IMG_TROPHY, animation: 'spin', icon: 'music' },
  { id: 'royal-car', name: 'Gold Roadster', category: 'Luxury', tabs: ['Gifts', 'SVIP'], cost: 220, accent: '#F6D57A', image: GIFT_IMG_CAR, animation: 'bounce', icon: 'car' },
  { id: 'crown', name: 'Royal Crown', category: 'SVIP', tabs: ['Gifts', 'SVIP'], cost: 250, accent: '#FDE399', image: GIFT_IMG_CROWN, animation: 'spin', icon: 'crown' },

  // Customized
  { id: 'custom-sig', name: 'Custom Crest', category: 'Customized', tabs: ['Customized'], cost: 120, accent: '#F6D57A', image: GIFT_IMG_CROWN, animation: 'pulse', icon: 'crown' },
  { id: 'custom-mic', name: 'Signature Mic', category: 'Customized', tabs: ['Customized'], cost: 150, accent: '#FDE399', image: GIFT_IMG_TROPHY, animation: 'pulse', icon: 'music' },
  { id: 'custom-car', name: 'Nameplate GT', category: 'Customized', tabs: ['Customized'], cost: 280, accent: '#F6D57A', image: GIFT_IMG_CAR, animation: 'bounce', icon: 'car' },
  { id: 'custom-rose', name: 'Eternal Rose', category: 'Customized', tabs: ['Customized', 'CP'], cost: 90, accent: '#F6D57A', image: GIFT_IMG_ROSE, animation: 'pulse', icon: 'heart' },
  { id: 'cake', name: 'Golden Cake', category: 'Events', tabs: ['Gifts', 'Customized'], cost: 100, accent: '#F6D57A', image: GOLD_GIFT_IMAGE, animation: 'pulse', icon: 'cake' },

  // Friend
  { id: 'friend-rose', name: 'Bestie Rose', category: 'Friend', tabs: ['Friend'], cost: 15, accent: '#F6D57A', image: GIFT_IMG_ROSE, animation: 'bounce', icon: 'heart' },
  { id: 'friend-mic', name: 'Duet Mic', category: 'Friend', tabs: ['Friend'], cost: 45, accent: '#38BDF8', image: GIFT_IMG_TROPHY, animation: 'pulse', icon: 'music' },
  { id: 'flame', name: 'Encore Flame', category: 'Luxury', tabs: ['Friend'], cost: 150, accent: '#F6D57A', image: GOLD_GIFT_IMAGE, animation: 'pulse', icon: 'flame' },
  { id: 'friend-ring', name: 'Bond Ring', category: 'Friend', tabs: ['Friend'], cost: 110, accent: '#38BDF8', image: GIFT_IMG_RING, animation: 'pulse', icon: 'diamond' },

  // CP
  { id: 'cp-ring', name: 'Promise Ring', category: 'CP', tabs: ['CP'], cost: 180, accent: '#38BDF8', image: GIFT_IMG_RING, animation: 'pulse', icon: 'diamond' },
  { id: 'cp-rose', name: 'Twin Gold Rose', category: 'CP', tabs: ['CP'], cost: 95, accent: '#F6D57A', image: GIFT_IMG_ROSE, animation: 'bounce', icon: 'heart' },
  { id: 'cp-crown', name: 'Couple Crown', category: 'CP', tabs: ['CP'], cost: 260, accent: '#FDE399', image: GIFT_IMG_CROWN, animation: 'spin', icon: 'crown' },
  { id: 'cp-car', name: 'Love Roadster', category: 'CP', tabs: ['CP'], cost: 350, accent: '#F6D57A', image: GIFT_IMG_CAR, animation: 'bounce', icon: 'car' },

  // SVIP
  { id: 'diamond-castle', name: 'Sapphire Ring', category: 'SVIP', tabs: ['SVIP'], cost: 400, accent: '#38BDF8', image: GIFT_IMG_RING, animation: 'pulse', icon: 'diamond' },
  { id: 'svip-gt', name: 'Imperial GT', category: 'SVIP', tabs: ['SVIP'], cost: 500, accent: '#F6D57A', image: GIFT_IMG_CAR, animation: 'bounce', icon: 'car' },
  { id: 'svip-trophy', name: 'Legend Cup', category: 'SVIP', tabs: ['SVIP'], cost: 600, accent: '#FDE399', image: GIFT_IMG_TROPHY, animation: 'spin', icon: 'crown' },
  { id: 'bag-rose', name: 'Welcome Rose', category: 'Bag', tabs: ['Gifts', 'Friend'], cost: 0, accent: '#F6D57A', image: GIFT_IMG_ROSE, animation: 'bounce', icon: 'heart' },
];

// Separate Lucky Gifts default collection (kept strictly apart from Normal Gifts)
export const DEFAULT_LUCKY_GIFTS: LuckyGiftItem[] = [
  { id: 'lucky-sunglasses', name: 'Sunglasses', coinPrice: 25, image: LUCKY_IMG_SUNGLASSES, createdAt: 1735200001000 },
  { id: 'lucky-camera', name: 'Camera', coinPrice: 60, image: LUCKY_IMG_CAMERA, createdAt: 1735200002000 },
  { id: 'lucky-cricket-racket', name: 'Cricket Racket', coinPrice: 80, image: LUCKY_IMG_CRICKET, createdAt: 1735200003000 },
  { id: 'lucky-star-jar', name: 'Star Jar', coinPrice: 45, image: LUCKY_IMG_STAR_JAR, createdAt: 1735200004000 },
  { id: 'lucky-roses', name: 'Roses', coinPrice: 15, image: GIFT_IMG_ROSE, createdAt: 1735200005000 },
  { id: 'lucky-perfume', name: 'Perfume', coinPrice: 120, image: LUCKY_IMG_PERFUME, createdAt: 1735200006000 },
  { id: 'lucky-cola', name: 'Cola', coinPrice: 10, image: LUCKY_IMG_COLA, createdAt: 1735200007000 },
  { id: 'lucky-popcorn', name: 'Popcorn', coinPrice: 20, image: LUCKY_IMG_POPCORN, createdAt: 1735200008000 },
];

export const DJ_TRACKS: { id: DjTrackId; label: string; mood: string; defaultBpm: number }[] = [
  { id: 'dholak', label: 'Dholak Groove', mood: 'Warm festive percussion', defaultBpm: 112 },
  { id: 'lofi', label: 'Chai Lo-Fi', mood: 'Vinyl keys & soft swing', defaultBpm: 78 },
  { id: 'house', label: 'Rooftop House', mood: 'Four-on-the-floor pulse', defaultBpm: 120 },
  { id: 'acoustic', label: 'Acoustic Pluck', mood: 'Gentle evening arpeggio', defaultBpm: 92 },
];

export const STORE_CATEGORIES: StoreCategory[] = [
  'Car Entry',
  'Frame',
  'Theme',
  'Special ID',
  'Room Special ID',
  'Profile Card',
  'Mic Voice',
  'Dynamic',
  'Entry Tag',
  'Ring',
  'Bubble',
];

export const STORE_ITEMS: StoreItem[] = [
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
  // VIP 1 & VIP 2 Recharge Store Exclusive Rewards
  { id: 'frame-welcome', name: 'Welcome Frame', category: 'Frame', currency: 'coins', cost: 0, accent: '#FDE047', description: 'VIP 1 Recharge Store exclusive golden welcome avatar ring.', previewLabel: 'VIP 1 · Welcome Frame', ringClass: 'ring-[3px] ring-[#FDE047] shadow-[0_0_24px_rgba(253,224,71,0.8)]', vipRewardOnly: true },
  { id: 'car-vip-entry', name: 'Car Entry', category: 'Car Entry', currency: 'coins', cost: 0, accent: '#F59E0B', description: 'VIP 1 Recharge Store exclusive VIP Car Entrance effect.', previewLabel: 'ARRIVED · VIP CAR ENTRY', vipRewardOnly: true },
  { id: 'frame-dragon', name: 'Dragon Frame', category: 'Frame', currency: 'coins', cost: 0, accent: '#F97316', description: 'VIP 2 Recharge Store exclusive royal dragon flame avatar ring.', previewLabel: 'VIP 2 · Dragon Frame', ringClass: 'ring-[3px] ring-[#F97316] shadow-[0_0_26px_rgba(249,115,22,0.85)]', vipRewardOnly: true },
  { id: 'entry-lion', name: 'Lion Entry', category: 'Car Entry', currency: 'coins', cost: 0, accent: '#FACC15', description: 'VIP 2 Recharge Store exclusive Royal Lion Entrance effect.', previewLabel: 'ARRIVED · ROYAL LION ENTRY', vipRewardOnly: true },
];

export const RECHARGE_PACKAGES: RechargePackage[] = [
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

export const SVIP_TIERS: SvipTier[] = [
  { level: 1, name: 'SVIP 1 · Sapphire Gold', costCoins: 200, costGems: 0, bonusGems: 10, accent: '#38BDF8', perks: ['SVIP 1 profile crown', '+10 bonus Gems', '+10% room XP'] },
  { level: 2, name: 'SVIP 2 · Royal Gold', costCoins: 500, costGems: 0, bonusGems: 25, accent: '#F6D57A', perks: ['Priority stage seat flair', '+25 bonus Gems', 'Custom gold name aura'] },
  { level: 3, name: 'SVIP 3 · Imperial Crown', costCoins: 0, costGems: 40, bonusGems: 0, accent: '#FDE399', perks: ['Imperial badge everywhere', 'Exclusive SVIP gifts', 'Highlighted chat messages'] },
  { level: 4, name: 'SVIP 4 · Black Diamond', costCoins: 0, costGems: 80, bonusGems: 0, accent: '#60A5FA', perks: ['Diamond-blue stage halo', 'Priority agency support', 'Prestige Hall rank'] },
  { level: 5, name: 'SVIP 5 · Sovereign Legend', costCoins: 0, costGems: 150, bonusGems: 0, accent: '#F43F5E', perks: ['Sovereign legend title', 'Max prestige glow', 'Permanent founder badge'] },
];

export const LEVEL_MILESTONES: LevelMilestone[] = [
  { minLevel: 1, maxLevel: 10, title: 'Starlight Starter', rewardName: 'Bronze Star Badge + 50 Coins', accent: '#B45309', coinBonus: 50 },
  { minLevel: 11, maxLevel: 25, title: 'Silver Melody', rewardName: 'Starlight Frame + 120 Coins', accent: '#94A3B8', coinBonus: 120, frameRewardId: 'frame-level-10' },
  { minLevel: 26, maxLevel: 45, title: 'Golden Voice', rewardName: 'Royal Gold Frame + 250 Coins', accent: '#F6D57A', coinBonus: 250, frameRewardId: 'frame-royal-gold' },
  { minLevel: 46, maxLevel: 65, title: 'Sapphire Host', rewardName: 'Aurora Frame + 400 Coins', accent: '#38BDF8', coinBonus: 400, frameRewardId: 'frame-blue-aurora' },
  { minLevel: 66, maxLevel: 85, title: 'Imperial Patron', rewardName: 'VIP Entry Tag + 600 Coins', accent: '#A78BFA', coinBonus: 600, frameRewardId: 'tag-vip-entry' },
  { minLevel: 86, maxLevel: 100, title: 'Sovereign Legend', rewardName: 'Gold Stardust + 1000 Coins', accent: '#F43F5E', coinBonus: 1000, frameRewardId: 'dynamic-gold-stars' },
];

export const DAILY_TASKS: TaskItem[] = [
  { id: 'task-chat', title: 'Send a Room Message', description: 'Chat once in any live party room.', rewardCoins: 40, rewardXp: 25, target: 1 },
  { id: 'task-host', title: 'Host a Live Room', description: 'Create your own live party stage.', rewardCoins: 80, rewardXp: 50, target: 1 },
  { id: 'task-gift', title: 'Send a Virtual Gift', description: 'Support any host or room guest.', rewardCoins: 60, rewardXp: 35, target: 1 },
  { id: 'task-game', title: 'Play a Casual Game', description: 'Try Truth or Dare, Wheel, Quiz, or Dice.', rewardCoins: 50, rewardXp: 30, target: 1 },
  { id: 'task-item', title: 'Visit Store & Own 1 Item', description: 'Equip a cosmetic frame, ring, or bubble.', rewardCoins: 70, rewardXp: 40, target: 1 },
];

export const TRUTH_PROMPTS = [
  'Which Bollywood song do you sing when nobody is listening?',
  'Who in your friend group makes you laugh the hardest?',
  'What is your favorite childhood festival memory?',
  'Which movie scene do you know completely by heart?',
  'What is the best compliment a friend has ever given you?',
  'If you could host a dream rooftop concert anywhere, where would it be?',
];

export const DARE_PROMPTS = [
  'Hum or sing 1 line of your favorite classic song!',
  'Give a warm shoutout in chat to the room host.',
  'Send 3 music or applause reactions in a row.',
  'Drop your funniest one-line joke in room chat.',
  'Pick the next DJ beat groove for the room.',
  'Thank the last person who spoke in the room.',
];

export const WHEEL_CHALLENGES = [
  'Sing 1 Chorus',
  'Shoutout a Friend',
  'Tell a Joke',
  'Pick Next Beat',
  '3× Applause',
  'Movie Dialogue',
  'Share Good News',
  'Wave on Mic',
];

export const TRIVIA_QUESTIONS = [
  {
    q: 'Which city is famously known as the Pink City of India?',
    options: ['Jaipur', 'Udaipur', 'Jodhpur', 'Bhopal'],
    answerIndex: 0,
  },
  {
    q: 'How many keys are on a standard full-size piano?',
    options: ['64', '76', '88', '96'],
    answerIndex: 2,
  },
  {
    q: 'Which classic instrument is often played alongside tabla in folk parties?',
    options: ['Sitar', 'Dholak', 'Flute', 'Santoor'],
    answerIndex: 1,
  },
  {
    q: 'What is the largest ocean on Earth?',
    options: ['Atlantic', 'Indian', 'Arctic', 'Pacific'],
    answerIndex: 3,
  },
  {
    q: 'Which planet is known as the Morning Star?',
    options: ['Mars', 'Venus', 'Jupiter', 'Mercury'],
    answerIndex: 1,
  },
];

export function computeUserLevel(xp: number): {
  level: number;
  currentXp: number;
  nextLevelXp: number;
  progressPct: number;
  milestone: LevelMilestone;
} {
  const safeXp = Math.max(0, Math.floor(xp || 0));
  const level = Math.min(100, Math.floor(safeXp / 100));
  const milestone =
    LEVEL_MILESTONES.find((m) => level >= m.minLevel && level <= m.maxLevel) ||
    LEVEL_MILESTONES[0];
  if (level >= 100) {
    return { level: 100, currentXp: safeXp, nextLevelXp: safeXp, progressPct: 100, milestone };
  }
  const intoLevel = safeXp - level * 100;
  return {
    level,
    currentXp: intoLevel,
    nextLevelXp: 100,
    progressPct: Math.min(100, Math.round((intoLevel / 100) * 100)),
    milestone,
  };
}

export function computeUserMedals(user: UserProfile, followerCount: number): MedalItem[] {
  return [
    { id: 'medal-host', name: 'First Stage', requirement: 'Host 1 live room', unlocked: user.partiesHosted >= 1, accent: '#F6D57A' },
    { id: 'medal-supporter', name: 'Sapphire Heart', requirement: 'Send 1 gift', unlocked: user.giftsSent >= 1, accent: '#38BDF8' },
    { id: 'medal-chatter', name: 'Voice of Party', requirement: 'Send 5 messages', unlocked: user.messagesSent >= 5, accent: '#D4AF37' },
    { id: 'medal-gamer', name: 'Party Gamer', requirement: 'Play 1 casual game', unlocked: user.gamesPlayed >= 1, accent: '#A78BFA' },
    { id: 'medal-collector', name: 'Royal Collector', requirement: 'Own 1 Store item', unlocked: user.ownedItems.length >= 1, accent: '#F43F5E' },
    { id: 'medal-social', name: 'Rising Star', requirement: '1 follower or CP', unlocked: followerCount >= 1 || Boolean(user.cpPartner), accent: '#10B981' },
  ];
}

export function generateNumericId(seed?: string): string {
  if (seed) {
    let hash = 0;
    for (let i = 0; i < seed.length; i++) {
      hash = (hash * 31 + seed.charCodeAt(i)) % 9000000;
    }
    return String(1000000 + Math.abs(hash));
  }
  return String(1000000 + Math.floor(Math.random() * 8999999));
}

export function formatRelativeTime(timestamp: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 45) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return new Date(timestamp).toLocaleDateString();
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'G';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}
