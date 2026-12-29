export type RoomGameId =
  | 'farm-animals'
  | 'fruit-collection'
  | 'vegetable-collection'
  | 'colorful-treasure'
  | 'royal-wheel'
  | 'fruit-puzzle';

export interface RoomGameMeta {
  id: RoomGameId;
  title: string;
  subtitle: string;
  howToPlay: string;
  image: string;
  accentHex: string;
  gradientBg: string;
  badgeText: string;
}

export const MIN_GAME_ENTRY_COINS = 100;
export const GAME_COIN_TIERS = [100, 200, 500, 1000] as const;

export function computeSkillRewardCoins(entryCoins: number, stars: 1 | 2 | 3): number {
  const safeEntry = Math.max(MIN_GAME_ENTRY_COINS, Math.floor(entryCoins));
  const multiplier = stars === 3 ? 1.8 : stars === 2 ? 1.3 : 0.6;
  return Math.round(safeEntry * multiplier);
}

export interface RoomGameHistoryEntry {
  id: string;
  gameId: RoomGameId;
  gameTitle: string;
  roomId: string;
  roomTitle: string;
  entryCoins: number;
  rewardCoins: number;
  netCoins: number;
  score: number;
  stars: 1 | 2 | 3;
  summary: string;
  timestamp: number;
}

export interface RoomGameScoreStats {
  totalScore: number;
  gamesPlayed: number;
  bestCombo: number;
  threeStarWins: number;
}

export const ROOM_GAMES: RoomGameMeta[] = [
  {
    id: 'farm-animals',
    title: '3D Farm Animals',
    subtitle: 'Memory & Meadow Pair Roundup',
    howToPlay: 'Flip pasture tiles to match cute 3D farm animal pairs in minimal turns for high stars.',
    image: '/src/assets/images/game_3d_farm_animals_1798455120023.jpg',
    accentHex: '#FACC15',
    gradientBg: 'from-[#166534] via-[#0F4D2A] to-[#082917]',
    badgeText: 'Animal Pair',
  },
  {
    id: 'fruit-collection',
    title: 'Fruit Collection',
    subtitle: 'Fast 3D Orchard Basket Sprint',
    howToPlay: 'Tap ripe 3D fruits as they pop to stack orchard combos before the 25s harvest timer ends.',
    image: '/src/assets/images/game_3d_fruit_collection_1798455118967.jpg',
    accentHex: '#FB7185',
    gradientBg: 'from-[#7C2D12] via-[#581C0C] to-[#270D06]',
    badgeText: 'Combo Sprint',
  },
  {
    id: 'vegetable-collection',
    title: 'Vegetable Collection',
    subtitle: 'Garden Chef Harvest Orders',
    howToPlay: 'Pick exact requested fresh garden veggies to fulfill 5 chef crates cleanly.',
    image: '/src/assets/images/game_3d_vegetable_collection_1798455120359.jpg',
    accentHex: '#4ADE80',
    gradientBg: 'from-[#14532D] via-[#0E3F24] to-[#071E13]',
    badgeText: 'Garden Order',
  },
  {
    id: 'colorful-treasure',
    title: 'Colorful Treasure',
    subtitle: 'Gem Vault Clue Explorer',
    howToPlay: 'Open royal velvet chests for Sapphires & Rubies using radar hints while avoiding locked traps.',
    image: '/src/assets/images/game_3d_colorful_treasure_1798455120755.jpg',
    accentHex: '#C084FC',
    gradientBg: 'from-[#4C1D95] via-[#2E1065] to-[#13062B]',
    badgeText: 'Gem Vault',
  },
  {
    id: 'royal-wheel',
    title: 'Royal Wheel',
    subtitle: 'Precision Skill Multiplier Spin',
    howToPlay: 'Time your tap when the moving crown cursor hits the golden zone to multiply Royal Points!',
    image: '/src/assets/images/game_3d_royal_wheel_1798455119556.jpg',
    accentHex: '#FDE047',
    gradientBg: 'from-[#78350F] via-[#451A03] to-[#1C0B02]',
    badgeText: 'Skill Spin',
  },
  {
    id: 'fruit-puzzle',
    title: 'Fruit Puzzle',
    subtitle: 'Colorful 3D Match-3 Cascade',
    howToPlay: 'Swap adjacent fruit gems to match 3 or more in a row within 15 strategic moves.',
    image: '/src/assets/images/game_3d_fruit_puzzle_1798455122165.jpg',
    accentHex: '#38BDF8',
    gradientBg: 'from-[#1E3A8A] via-[#172554] to-[#0B122E]',
    badgeText: 'Match-3',
  },
];

// Soft Web Audio chime synthesis for responsive tactile gameplay feedback
let sharedCtx: AudioContext | null = null;

export function playGameTone(kind: 'tap' | 'match' | 'bonus' | 'miss' | 'win'): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedCtx) sharedCtx = new AudioCtx();
    if (sharedCtx.state === 'suspended') {
      void sharedCtx.resume();
    }
    const ctx = sharedCtx;
    const now = ctx.currentTime;

    const notes =
      kind === 'tap'
        ? [520]
        : kind === 'match'
          ? [523.25, 659.25]
          : kind === 'bonus'
            ? [587.33, 783.99, 1046.5]
            : kind === 'win'
              ? [523.25, 659.25, 783.99, 1046.5]
              : [260, 196];

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = kind === 'miss' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.065);
      gain.gain.setValueAtTime(0.08, now + idx * 0.065);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.065 + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.065);
      osc.stop(now + idx * 0.065 + 0.17);
    });
  } catch {
    // Ignore blocked audio contexts cleanly
  }
}

export function getRoomGameStorageKey(userId: string): string {
  return `chinki-room-games-v1-${userId}`;
}

export function loadRoomGameData(userId: string): {
  stats: RoomGameScoreStats;
  history: RoomGameHistoryEntry[];
} {
  const defaultStats: RoomGameScoreStats = {
    totalScore: 0,
    gamesPlayed: 0,
    bestCombo: 0,
    threeStarWins: 0,
  };
  try {
    const raw = localStorage.getItem(getRoomGameStorageKey(userId));
    if (!raw) return { stats: defaultStats, history: [] };
    const parsed = JSON.parse(raw) as {
      stats?: Partial<RoomGameScoreStats>;
      history?: RoomGameHistoryEntry[];
    };
    return {
      stats: {
        totalScore: Number(parsed.stats?.totalScore) || 0,
        gamesPlayed: Number(parsed.stats?.gamesPlayed) || 0,
        bestCombo: Number(parsed.stats?.bestCombo) || 0,
        threeStarWins: Number(parsed.stats?.threeStarWins) || 0,
      },
      history: Array.isArray(parsed.history) ? parsed.history.slice(0, 60) : [],
    };
  } catch {
    return { stats: defaultStats, history: [] };
  }
}

export function saveRoomGameData(
  userId: string,
  stats: RoomGameScoreStats,
  history: RoomGameHistoryEntry[]
): void {
  try {
    localStorage.setItem(
      getRoomGameStorageKey(userId),
      JSON.stringify({ stats, history: history.slice(0, 60) })
    );
  } catch {
    // Ignore storage quota issues
  }
}
