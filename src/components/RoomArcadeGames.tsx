import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Crown,
  Diamond,
  Flame,
  RotateCw,
  Sparkles,
  Star,
  Timer,
  Trophy,
  Zap,
} from 'lucide-react';
import { playGameTone } from '../lib/roomGames';

export interface GameFinishPayload {
  score: number;
  stars: 1 | 2 | 3;
  bestCombo: number;
  summary: string;
}

interface CommonGameProps {
  onFinish: (result: GameFinishPayload) => void;
}

// ============================================================================
// 1. 3D FARM ANIMALS GAME (Meadow Pair Match with Tactile 3D Cards)
// ============================================================================
const FARM_CARDS = [
  { key: 'cow', label: 'Golden Cow', bg: 'from-amber-400 to-yellow-600', icon: '🐮' },
  { key: 'sheep', label: 'Fluffy Sheep', bg: 'from-sky-300 to-indigo-500', icon: '🐑' },
  { key: 'rooster', label: 'Sun Rooster', bg: 'from-rose-400 to-red-600', icon: '🐓' },
  { key: 'pig', label: 'Happy Piglet', bg: 'from-pink-400 to-fuchsia-600', icon: '🐷' },
  { key: 'duck', label: 'Pond Duck', bg: 'from-emerald-400 to-teal-600', icon: '🦆' },
  { key: 'horse', label: 'Barn Pony', bg: 'from-orange-400 to-amber-700', icon: '🐴' },
];

export function FarmAnimalsGame({ onFinish }: CommonGameProps) {
  const createDeck = useCallback(() => {
    const doubled = [...FARM_CARDS, ...FARM_CARDS].map((item, idx) => ({
      ...item,
      uid: `${item.key}-${idx}`,
    }));
    for (let i = doubled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [doubled[i], doubled[j]] = [doubled[j], doubled[i]];
    }
    return doubled;
  }, []);

  const [deck, setDeck] = useState(createDeck);
  const [flipped, setFlipped] = useState<number[]>([]);
  const [matched, setMatched] = useState<string[]>([]);
  const [moves, setMoves] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [score, setScore] = useState(0);
  const [locked, setLocked] = useState(false);
  const [completed, setCompleted] = useState(false);

  const handleFlip = (index: number) => {
    if (completed || locked || flipped.includes(index)) return;
    const card = deck[index];
    if (matched.includes(card.key)) return;

    playGameTone('tap');
    const nextFlipped = [...flipped, index];
    setFlipped(nextFlipped);

    if (nextFlipped.length === 2) {
      const nextMoves = moves + 1;
      setMoves(nextMoves);
      const first = deck[nextFlipped[0]];
      const second = deck[nextFlipped[1]];
      if (first.key === second.key) {
        const nextStreak = streak + 1;
        const nextBest = Math.max(bestCombo, nextStreak);
        const pts = 80 + nextStreak * 30;
        const nextScore = score + pts;
        const nextMatched = [...matched, first.key];
        setStreak(nextStreak);
        setBestCombo(nextBest);
        setScore(nextScore);
        setMatched(nextMatched);
        setFlipped([]);
        playGameTone('match');

        if (nextMatched.length === FARM_CARDS.length) {
          setCompleted(true);
          const stars: 1 | 2 | 3 = nextMoves <= 10 ? 3 : nextMoves <= 14 ? 2 : 1;
          const total = nextScore + stars * 60;
          setScore(total);
          playGameTone('win');
          onFinish({
            score: total,
            stars,
            bestCombo: nextBest,
            summary: `Rounded up all 6 farm pairs in ${nextMoves} moves (${stars}★)`,
          });
        }
      } else {
        setStreak(0);
        setLocked(true);
        playGameTone('miss');
        setTimeout(() => {
          setFlipped([]);
          setLocked(false);
        }, 560);
      }
    }
  };

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#F6D57A]/40 bg-gradient-to-r from-[#123D24] to-[#0B2617] px-3.5 py-2.5 text-xs">
        <div className="flex items-center gap-3 tabular-nums">
          <span className="font-bold text-[#FCE79E]">Score: {score}</span>
          <span className="text-emerald-200">Pairs: {matched.length}/6</span>
          <span className="text-sky-200">Moves: {moves}</span>
        </div>
        <span className="inline-flex items-center gap-1 rounded-xl border border-[#F6D57A]/35 bg-black/30 px-2.5 py-1 text-[10px] font-bold text-[#FCE79E]">
          <Sparkles className="h-3 w-3" />
          {completed ? 'Completed' : '≤10 Moves = 3★'}
        </span>
      </div>

      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 rounded-3xl border-2 border-[#F6D57A]/45 bg-gradient-to-b from-[#166534]/50 to-[#062313] p-3 shadow-inner">
        {deck.map((card, idx) => {
          const isOpen = flipped.includes(idx) || matched.includes(card.key);
          const isMatched = matched.includes(card.key);
          return (
            <button
              key={card.uid}
              type="button"
              onClick={() => handleFlip(idx)}
              className={`group relative flex aspect-square flex-col items-center justify-center rounded-2xl border-2 transition-transform duration-150 active:scale-95 cursor-pointer ${
                isMatched
                  ? `border-[#FDE047] bg-gradient-to-br ${card.bg} shadow-[0_6px_0_rgba(0,0,0,0.35),0_0_18px_rgba(253,224,71,0.4)]`
                  : isOpen
                    ? `border-white/80 bg-gradient-to-br ${card.bg} shadow-[0_5px_0_rgba(0,0,0,0.35)]`
                    : 'border-[#D4AF37]/60 bg-gradient-to-b from-[#2E7D32] to-[#14532D] shadow-[0_5px_0_#0A2E19] hover:brightness-110'
              }`}
            >
              {isOpen ? (
                <>
                  <span className="text-3xl sm:text-4xl drop-shadow-[0_3px_4px_rgba(0,0,0,0.45)]">
                    {card.icon}
                  </span>
                  <span className="mt-1 text-[10px] font-extrabold text-white drop-shadow">
                    {card.label}
                  </span>
                </>
              ) : (
                <>
                  <Sparkles className="h-6 w-6 text-[#FCE79E]" />
                  <span className="mt-1 text-[9px] font-bold text-[#FCE79E]/85">Meadow</span>
                </>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ============================================================================
// 2. FRUIT COLLECTION GAME (Timed 3D Orchard Basket Sprint)
// ============================================================================
const FRUIT_NODES = [
  { key: 'strawberry', label: 'Berry', icon: '🍓', pts: 25, bg: 'from-rose-500 to-red-700' },
  { key: 'pineapple', label: 'Pine', icon: '🍍', pts: 50, bg: 'from-amber-400 to-yellow-600' },
  { key: 'grapes', label: 'Grapes', icon: '🍇', pts: 35, bg: 'from-purple-500 to-indigo-700' },
  { key: 'watermelon', label: 'Melon', icon: '🍉', pts: 30, bg: 'from-emerald-500 to-green-700' },
  { key: 'mango', label: 'Mango', icon: '🥭', pts: 40, bg: 'from-orange-400 to-amber-600' },
  { key: 'bug', label: 'Bug!', icon: '🐛', pts: -20, bg: 'from-slate-600 to-slate-800' },
];

export function FruitCollectionGame({ onFinish }: CommonGameProps) {
  const [running, setRunning] = useState(false);
  const [timeLeft, setTimeLeft] = useState(25);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [collectedCount, setCollectedCount] = useState(0);
  const [slots, setSlots] = useState<(typeof FRUIT_NODES[number] | null)[]>(
    () => Array.from({ length: 9 }, () => null)
  );
  const scoreRef = useRef(0);
  const bestComboRef = useRef(0);
  const collectedRef = useRef(0);

  useEffect(() => {
    scoreRef.current = score;
  }, [score]);
  useEffect(() => {
    bestComboRef.current = bestCombo;
  }, [bestCombo]);
  useEffect(() => {
    collectedRef.current = collectedCount;
  }, [collectedCount]);

  const spawnBoard = useCallback(() => {
    const next: (typeof FRUIT_NODES[number] | null)[] = Array.from({ length: 9 }, () => null);
    const activeCount = 3 + Math.floor(Math.random() * 2);
    for (let i = 0; i < activeCount; i++) {
      const idx = Math.floor(Math.random() * 9);
      const isBug = Math.random() < 0.16;
      const pool = isBug ? FRUIT_NODES[5] : FRUIT_NODES[Math.floor(Math.random() * 5)];
      next[idx] = pool;
    }
    setSlots(next);
  }, []);

  const [completed, setCompleted] = useState(false);

  useEffect(() => {
    if (!running) return;
    spawnBoard();
    const spawnTimer = setInterval(spawnBoard, 920);
    const countdown = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(spawnTimer);
          clearInterval(countdown);
          setRunning(false);
          setCompleted(true);
          setSlots(Array.from({ length: 9 }, () => null));
          const finalScore = Math.max(0, scoreRef.current);
          const stars: 1 | 2 | 3 = finalScore >= 550 ? 3 : finalScore >= 280 ? 2 : 1;
          playGameTone('win');
          onFinish({
            score: finalScore,
            stars,
            bestCombo: bestComboRef.current,
            summary: `Collected ${collectedRef.current} orchard fruits (${stars}★ · Max ×${bestComboRef.current} streak)`,
          });
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => {
      clearInterval(spawnTimer);
      clearInterval(countdown);
    };
  }, [running, spawnBoard, onFinish]);

  const startRound = () => {
    if (completed || running) return;
    setScore(0);
    setCombo(0);
    setBestCombo(0);
    setCollectedCount(0);
    setTimeLeft(25);
    setRunning(true);
    playGameTone('tap');
  };

  const handleTapSlot = (idx: number) => {
    if (!running) return;
    const item = slots[idx];
    if (!item) return;

    setSlots((prev) => prev.map((v, i) => (i === idx ? null : v)));
    if (item.pts < 0) {
      setCombo(0);
      setScore((s) => Math.max(0, s + item.pts));
      playGameTone('miss');
      return;
    }
    const nextCombo = combo + 1;
    const mult = nextCombo >= 8 ? 3 : nextCombo >= 4 ? 2 : 1;
    setCombo(nextCombo);
    setBestCombo((b) => Math.max(b, nextCombo));
    setCollectedCount((c) => c + 1);
    setScore((s) => s + item.pts * mult);
    playGameTone(mult > 1 ? 'bonus' : 'match');
  };

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#F6D57A]/40 bg-gradient-to-r from-[#581C0C] to-[#2B0C05] px-3.5 py-2.5 text-xs tabular-nums">
        <div className="flex items-center gap-3">
          <span className="font-bold text-[#FCE79E]">Basket: {score}</span>
          <span className="inline-flex items-center gap-1 font-semibold text-amber-200">
            <Flame className="h-3.5 w-3.5 text-orange-400" />
            ×{combo >= 8 ? 3 : combo >= 4 ? 2 : 1} Streak
          </span>
        </div>
        <span className="inline-flex items-center gap-1 font-mono font-bold text-rose-200">
          <Timer className="h-3.5 w-3.5" />
          {timeLeft}s
        </span>
      </div>

      {!running ? (
        <div className="rounded-3xl border-2 border-[#F6D57A]/45 bg-gradient-to-b from-[#6C2710]/65 to-[#250C05] p-6 text-center space-y-4">
          <div className="flex justify-center gap-3 text-4xl">
            <span>🍓</span>
            <span>🍍</span>
            <span>🍇</span>
            <span>🍉</span>
          </div>
          <div className="space-y-1">
            <p className="font-display text-base font-extrabold text-[#FCE79E]">
              25-Second Orchard Harvest
            </p>
            <p className="text-xs text-amber-100/80">
              Tap bright 3D fruits to fill your basket and build ×2 / ×3 combos. Skip bugs!
            </p>
          </div>
          <button
            type="button"
            disabled={completed}
            onClick={startRound}
            className="gold-btn rounded-2xl px-6 py-3 text-sm font-extrabold disabled:opacity-45 cursor-pointer"
          >
            {completed ? 'Harvest Finished' : 'Start Fruit Harvest'}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-2.5 rounded-3xl border-2 border-[#F6D57A]/50 bg-gradient-to-b from-[#5E210E]/75 to-[#220B05] p-3">
          {slots.map((slot, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleTapSlot(idx)}
              className={`flex aspect-square flex-col items-center justify-center rounded-2xl border-2 transition-all duration-100 active:scale-90 cursor-pointer ${
                slot
                  ? `border-[#FCE79E] bg-gradient-to-br ${slot.bg} shadow-[0_5px_0_rgba(0,0,0,0.4)]`
                  : 'border-white/10 bg-black/25'
              }`}
            >
              {slot ? (
                <>
                  <span className="text-4xl drop-shadow-[0_3px_4px_rgba(0,0,0,0.4)]">
                    {slot.icon}
                  </span>
                  <span className="text-[10px] font-extrabold text-white">
                    {slot.pts > 0 ? `+${slot.pts}` : `${slot.pts}`}
                  </span>
                </>
              ) : (
                <span className="text-xs text-amber-200/25">Orchard</span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 3. VEGETABLE COLLECTION GAME (Garden Chef Order Crates)
// ============================================================================
const VEGGIE_ITEMS = [
  { key: 'carrot', label: 'Carrot', icon: '🥕', bg: 'from-orange-400 to-orange-700' },
  { key: 'corn', label: 'Corn', icon: '🌽', bg: 'from-yellow-400 to-amber-600' },
  { key: 'broccoli', label: 'Broccoli', icon: '🥦', bg: 'from-emerald-400 to-green-700' },
  { key: 'tomato', label: 'Tomato', icon: '🍅', bg: 'from-rose-500 to-red-700' },
  { key: 'eggplant', label: 'Eggplant', icon: '🍆', bg: 'from-purple-500 to-violet-800' },
  { key: 'pepper', label: 'Pepper', icon: '🫑', bg: 'from-lime-500 to-emerald-700' },
];

export function VegetableCollectionGame({ onFinish }: CommonGameProps) {
  const TOTAL_ORDERS = 5;
  const makeOrder = () =>
    Array.from({ length: 3 }, () => VEGGIE_ITEMS[Math.floor(Math.random() * VEGGIE_ITEMS.length)]);

  const [orderNum, setOrderNum] = useState(1);
  const [targetOrder, setTargetOrder] = useState<typeof VEGGIE_ITEMS[number][]>(makeOrder);
  const [pickedIndices, setPickedIndices] = useState<number[]>([]);
  const [score, setScore] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [completed, setCompleted] = useState(false);

  const handlePickVeggie = (veg: typeof VEGGIE_ITEMS[number]) => {
    if (completed) return;
    const nextMatchIdx = targetOrder.findIndex(
      (item, idx) => item.key === veg.key && !pickedIndices.includes(idx)
    );
    if (nextMatchIdx === -1) {
      setMistakes((m) => m + 1);
      setScore((s) => Math.max(0, s - 15));
      playGameTone('miss');
      return;
    }

    const updatedPicked = [...pickedIndices, nextMatchIdx];
    const nextScore = score + 45;
    setPickedIndices(updatedPicked);
    setScore(nextScore);
    playGameTone('match');

    if (updatedPicked.length === targetOrder.length) {
      const orderBonus = 70;
      const afterOrderScore = nextScore + orderBonus;
      setScore(afterOrderScore);
      playGameTone('bonus');

      if (orderNum >= TOTAL_ORDERS) {
        setCompleted(true);
        const stars: 1 | 2 | 3 = mistakes <= 1 ? 3 : mistakes <= 3 ? 2 : 1;
        playGameTone('win');
        onFinish({
          score: afterOrderScore,
          stars,
          bestCombo: TOTAL_ORDERS,
          summary: `Completed all ${TOTAL_ORDERS} fresh veggie crates (${stars}★ · ${mistakes} misses)`,
        });
      } else {
        setTimeout(() => {
          setOrderNum((n) => n + 1);
          setTargetOrder(makeOrder());
          setPickedIndices([]);
        }, 280);
      }
    }
  };

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#F6D57A]/40 bg-gradient-to-r from-[#14532D] to-[#0A2E1A] px-3.5 py-2.5 text-xs tabular-nums">
        <div className="flex items-center gap-3">
          <span className="font-bold text-[#FCE79E]">Score: {score}</span>
          <span className="text-emerald-200">
            Crate: {orderNum}/{TOTAL_ORDERS}
          </span>
        </div>
        <span className="rounded-xl border border-[#F6D57A]/35 bg-black/30 px-2.5 py-1 text-[10px] font-bold text-[#FCE79E]">
          {completed ? 'Completed' : '≤1 Miss = 3★'}
        </span>
      </div>

      {/* Chef Target Crate */}
      <div className="rounded-2xl border border-[#F6D57A]/50 bg-black/35 p-3 text-center space-y-2">
        <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
          Harvest Crate Order #{orderNum}
        </p>
        <div className="flex items-center justify-center gap-3">
          {targetOrder.map((veg, idx) => {
            const done = pickedIndices.includes(idx);
            return (
              <div
                key={`${veg.key}-${idx}`}
                className={`flex h-16 w-16 flex-col items-center justify-center rounded-2xl border-2 transition-all ${
                  done
                    ? 'border-emerald-400 bg-emerald-500/25 opacity-60 scale-95'
                    : 'border-[#FDE047] bg-white/10 shadow-[0_0_16px_rgba(253,224,71,0.28)]'
                }`}
              >
                <span className="text-3xl">{veg.icon}</span>
                {done ? (
                  <Check className="h-3.5 w-3.5 text-emerald-300" />
                ) : (
                  <span className="text-[9px] font-bold text-[#FCE79E]">{veg.label}</span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 3D Garden Crate Buttons */}
      <div className="grid grid-cols-3 gap-2.5 rounded-3xl border-2 border-[#F6D57A]/45 bg-gradient-to-b from-[#166534]/55 to-[#062313] p-3">
        {VEGGIE_ITEMS.map((veg) => (
          <button
            key={veg.key}
            type="button"
            onClick={() => handlePickVeggie(veg)}
            className={`flex flex-col items-center justify-center rounded-2xl border-2 border-[#FCE79E]/75 bg-gradient-to-br ${veg.bg} py-3.5 shadow-[0_5px_0_rgba(0,0,0,0.4)] active:translate-y-0.5 active:scale-95 transition-all cursor-pointer`}
          >
            <span className="text-3xl sm:text-4xl drop-shadow">{veg.icon}</span>
            <span className="mt-1 text-xs font-extrabold text-white">{veg.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

// ============================================================================
// 4. COLORFUL TREASURE GAME (Royal Gem Vault Explorer)
// ============================================================================
interface VaultCell {
  kind: 'ruby' | 'sapphire' | 'emerald' | 'crown' | 'cobweb';
  pts: number;
  icon: string;
  label: string;
  bg: string;
}

const VAULT_LOOT: VaultCell[] = [
  { kind: 'sapphire', pts: 90, icon: '💎', label: 'Sapphire', bg: 'from-sky-400 to-blue-700' },
  { kind: 'ruby', pts: 110, icon: '♦️', label: 'Ruby', bg: 'from-rose-400 to-red-700' },
  { kind: 'emerald', pts: 130, icon: '💚', label: 'Emerald', bg: 'from-emerald-400 to-green-700' },
  { kind: 'crown', pts: 200, icon: '👑', label: 'Royal Crown', bg: 'from-amber-300 to-yellow-600' },
];
const VAULT_TRAP: VaultCell = {
  kind: 'cobweb',
  pts: 0,
  icon: '🕸️',
  label: 'Locked Trap',
  bg: 'from-slate-700 to-slate-900',
};

export function ColorfulTreasureGame({ onFinish }: CommonGameProps) {
  const buildBoard = useCallback(() => {
    const items: VaultCell[] = [
      VAULT_LOOT[0],
      VAULT_LOOT[0],
      VAULT_LOOT[1],
      VAULT_LOOT[1],
      VAULT_LOOT[2],
      VAULT_LOOT[3],
      VAULT_LOOT[0],
      VAULT_TRAP,
      VAULT_TRAP,
    ];
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [items[i], items[j]] = [items[j], items[i]];
    }
    return items;
  }, []);

  const [cells, setCells] = useState<VaultCell[]>(buildBoard);
  const [opened, setOpened] = useState<number[]>([]);
  const [vaultScore, setVaultScore] = useState(0);
  const [finished, setFinished] = useState(false);

  const trapsNearby = useMemo(
    () =>
      cells.filter((c, i) => c.kind === 'cobweb' && !opened.includes(i)).length,
    [cells, opened]
  );

  const handleOpenChest = (idx: number) => {
    if (finished || opened.includes(idx)) return;
    const cell = cells[idx];
    const nextOpened = [...opened, idx];
    setOpened(nextOpened);

    if (cell.kind === 'cobweb') {
      playGameTone('miss');
      const salvaged = Math.max(40, Math.floor(vaultScore * 0.5));
      setFinished(true);
      onFinish({
        score: salvaged,
        stars: 1,
        bestCombo: opened.length,
        summary: `Hit a locked trap — salvaged ${salvaged} vault points!`,
      });
      return;
    }

    const nextScore = vaultScore + cell.pts;
    setVaultScore(nextScore);
    playGameTone(cell.kind === 'crown' ? 'bonus' : 'match');

    const gemsFound = nextOpened.filter((i) => cells[i].kind !== 'cobweb').length;
    if (gemsFound >= 7) {
      setFinished(true);
      const grand = nextScore + 200;
      setVaultScore(grand);
      playGameTone('win');
      onFinish({
        score: grand,
        stars: 3,
        bestCombo: 7,
        summary: `Cleared every Royal Gem Chest without hitting a trap! (3★)`,
      });
    }
  };

  const handleBankScore = () => {
    if (finished || vaultScore <= 0) return;
    setFinished(true);
    const stars: 1 | 2 | 3 = vaultScore >= 300 ? 3 : vaultScore >= 180 ? 2 : 1;
    playGameTone('win');
    onFinish({
      score: vaultScore,
      stars,
      bestCombo: opened.length,
      summary: `Banked ${vaultScore} Treasure Points safely across ${opened.length} chests!`,
    });
  };

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#F6D57A]/40 bg-gradient-to-r from-[#3B0764] to-[#1E0538] px-3.5 py-2.5 text-xs tabular-nums">
        <div className="flex items-center gap-3">
          <span className="font-bold text-[#FCE79E]">Vault: {vaultScore}</span>
          <span className="text-purple-200">
            Chests: {opened.length}/7 Gems · {trapsNearby} Traps
          </span>
        </div>
        <span className="rounded-xl border border-[#F6D57A]/35 bg-black/30 px-2.5 py-1 text-[10px] font-bold text-[#FCE79E]">
          {finished ? 'Banked' : '300+ Pts = 3★'}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2.5 rounded-3xl border-2 border-[#F6D57A]/50 bg-gradient-to-b from-[#4C1D95]/65 to-[#160630] p-3">
        {cells.map((cell, idx) => {
          const isOpen = opened.includes(idx);
          return (
            <button
              key={idx}
              type="button"
              onClick={() => handleOpenChest(idx)}
              className={`flex aspect-square flex-col items-center justify-center rounded-2xl border-2 transition-all active:scale-95 cursor-pointer ${
                isOpen
                  ? `border-[#FCE79E] bg-gradient-to-br ${cell.bg} shadow-[0_5px_0_rgba(0,0,0,0.4)]`
                  : 'border-[#D4AF37]/75 bg-gradient-to-b from-[#7E22CE] to-[#4C1D95] shadow-[0_5px_0_#240B47] hover:brightness-110'
              }`}
            >
              {isOpen ? (
                <>
                  <span className="text-3xl sm:text-4xl drop-shadow">{cell.icon}</span>
                  <span className="mt-0.5 text-[10px] font-extrabold text-white">
                    {cell.pts > 0 ? `+${cell.pts}` : 'Trap'}
                  </span>
                </>
              ) : (
                <>
                  <Diamond className="h-7 w-7 text-[#FCE79E]" />
                  <span className="mt-1 text-[10px] font-bold text-[#FCE79E]">Chest #{idx + 1}</span>
                </>
              )}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        disabled={finished || vaultScore <= 0}
        onClick={handleBankScore}
        className="w-full gold-btn rounded-2xl py-2.5 text-sm font-extrabold disabled:opacity-45 cursor-pointer"
      >
        Collect Treasure Score ({vaultScore} Pts)
      </button>
    </div>
  );
}

// ============================================================================
// 5. ROYAL WHEEL THEMED SKILL GAME (Precision Timing Multiplier Spin)
// ============================================================================
const WHEEL_WEDGES = [
  { label: '+100', pts: 100, color: '#EF4444' },
  { label: '+250', pts: 250, color: '#F59E0B' },
  { label: '+150', pts: 150, color: '#10B981' },
  { label: '+500 Crown', pts: 500, color: '#8B5CF6' },
  { label: '+120', pts: 120, color: '#0EA5E9' },
  { label: '+300 Star', pts: 300, color: '#EC4899' },
  { label: '+180', pts: 180, color: '#EAB308' },
  { label: '+400 Royal', pts: 400, color: '#6366F1' },
];

export function RoyalWheelSkillGame({ onFinish }: CommonGameProps) {
  const [gauge, setGauge] = useState(50);
  const [spinning, setSpinning] = useState(false);
  const [angle, setAngle] = useState(0);
  const [totalScore, setTotalScore] = useState(0);
  const [spinsLeft, setSpinsLeft] = useState(3);
  const [lastCallout, setLastCallout] = useState<string>('Time your tap in the green zone for ×2 or ×3 multiplier!');
  const gaugeDirRef = useRef(1);

  useEffect(() => {
    if (spinning || spinsLeft <= 0) return;
    const id = setInterval(() => {
      setGauge((prev) => {
        let next = prev + gaugeDirRef.current * 4.5;
        if (next >= 98) {
          next = 98;
          gaugeDirRef.current = -1;
        } else if (next <= 2) {
          next = 2;
          gaugeDirRef.current = 1;
        }
        return next;
      });
    }, 30);
    return () => clearInterval(id);
  }, [spinning, spinsLeft]);

  const handleSkillSpin = () => {
    if (spinning || spinsLeft <= 0) return;
    setSpinning(true);
    playGameTone('tap');

    const distFromCenter = Math.abs(gauge - 50);
    const skillMult = distFromCenter <= 8 ? 3 : distFromCenter <= 20 ? 2 : 1;
    const wedgeIdx = Math.floor(Math.random() * WHEEL_WEDGES.length);
    const wedge = WHEEL_WEDGES[wedgeIdx];
    const targetRot = angle + 1080 + wedgeIdx * (360 / WHEEL_WEDGES.length);
    setAngle(targetRot);

    setTimeout(() => {
      const gained = wedge.pts * skillMult;
      const nextTotal = totalScore + gained;
      const remaining = spinsLeft - 1;
      setTotalScore(nextTotal);
      setSpinsLeft(remaining);
      setSpinning(false);
      setLastCallout(
        `${wedge.label} × ${skillMult} Skill Bonus = +${gained} Pts!`
      );
      playGameTone(skillMult >= 2 ? 'bonus' : 'match');

      if (remaining === 0) {
        const stars: 1 | 2 | 3 = nextTotal >= 1100 ? 3 : nextTotal >= 650 ? 2 : 1;
        playGameTone('win');
        onFinish({
          score: nextTotal,
          stars,
          bestCombo: skillMult,
          summary: `Scored ${nextTotal} Royal Wheel points over 3 precision spins (${stars}★)`,
        });
      }
    }, 1050);
  };

  return (
    <div className="space-y-3.5 text-center">
      <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#F6D57A]/40 bg-gradient-to-r from-[#451A03] to-[#1F0C03] px-3.5 py-2.5 text-xs tabular-nums">
        <div className="flex items-center gap-3">
          <span className="font-bold text-[#FCE79E]">Royal Score: {totalScore}</span>
          <span className="text-amber-200">Spins Left: {spinsLeft}/3</span>
        </div>
        <span className="rounded-xl border border-[#F6D57A]/35 bg-black/30 px-2.5 py-1 text-[10px] font-bold text-[#FCE79E]">
          {spinsLeft === 0 ? 'Completed' : '1,100+ = 3★'}
        </span>
      </div>

      {/* Ornate Multi-colored 3D Gold Wheel */}
      <div className="relative mx-auto flex h-48 w-48 items-center justify-center">
        {/* Top Sapphire Pointer */}
        <div className="absolute -top-2 left-1/2 z-20 -translate-x-1/2 drop-shadow-[0_3px_6px_rgba(0,0,0,0.65)]">
          <div className="h-0 w-0 border-x-[10px] border-t-[18px] border-x-transparent border-t-[#38BDF8]" />
        </div>

        <div
          className="relative h-44 w-44 rounded-full border-4 border-[#FDE047] shadow-[0_0_28px_rgba(253,224,71,0.4)] transition-transform duration-1000 ease-out"
          style={{
            transform: `rotate(${angle}deg)`,
            background: `conic-gradient(${WHEEL_WEDGES.map(
              (w, i) => `${w.color} ${i * 45}deg ${(i + 1) * 45}deg`
            ).join(', ')})`,
          }}
        >
          {WHEEL_WEDGES.map((w, i) => (
            <span
              key={w.label + i}
              className="absolute left-1/2 top-1/2 text-[10px] font-black text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]"
              style={{
                transform: `translate(-50%, -50%) rotate(${i * 45 + 22.5}deg) translateY(-56px)`,
              }}
            >
              {w.label}
            </span>
          ))}
          <div className="absolute left-1/2 top-1/2 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-[#FCE79E] bg-[#1E0A3B] shadow-lg">
            <Crown className="h-6 w-6 text-[#FDE047]" />
          </div>
        </div>
      </div>

      {/* Skill Precision Bar */}
      <div className="space-y-1.5 rounded-2xl border border-[#F6D57A]/35 bg-black/35 p-3">
        <div className="flex items-center justify-between text-[10px] font-bold text-[#FCE79E]">
          <span>Skill Timing Meter</span>
          <span>Center Gold = ×3!</span>
        </div>
        <div className="relative h-4 w-full overflow-hidden rounded-full border border-white/15 bg-[#090314]">
          <div className="absolute inset-y-0 left-[30%] w-[40%] bg-emerald-500/40" />
          <div className="absolute inset-y-0 left-[42%] w-[16%] bg-[#FDE047]/70" />
          <div
            className="absolute inset-y-0 w-2 -translate-x-1/2 rounded-full bg-white shadow-[0_0_8px_#fff]"
            style={{ left: `${gauge}%` }}
          />
        </div>
        <p className="text-xs font-semibold text-white">{lastCallout}</p>
      </div>

      <button
        type="button"
        disabled={spinning || spinsLeft <= 0}
        onClick={handleSkillSpin}
        className="w-full gold-btn inline-flex items-center justify-center gap-2 rounded-2xl py-3 text-sm font-extrabold disabled:opacity-45 cursor-pointer"
      >
        <RotateCw className={`h-4 w-4 ${spinning ? 'animate-spin' : ''}`} />
        {spinning ? 'Spinning...' : spinsLeft > 0 ? 'Tap & Spin Now' : 'Round Complete'}
      </button>
    </div>
  );
}

// ============================================================================
// 6. FRUIT PUZZLE GAME (Colorful 5x5 Match-3 Cascade)
// ============================================================================
const PUZZLE_TILES = [
  { id: 0, icon: '🍋', bg: 'from-yellow-300 to-amber-500' },
  { id: 1, icon: '🍒', bg: 'from-rose-400 to-red-600' },
  { id: 2, icon: '🫐', bg: 'from-sky-400 to-blue-600' },
  { id: 3, icon: '🥝', bg: 'from-lime-400 to-green-600' },
  { id: 4, icon: '🍇', bg: 'from-purple-400 to-violet-700' },
];

const SIZE = 5;

function findMatchIndices(board: number[]): Set<number> {
  const matched = new Set<number>();
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE - 2; c++) {
      const i = r * SIZE + c;
      if (board[i] === board[i + 1] && board[i] === board[i + 2]) {
        matched.add(i);
        matched.add(i + 1);
        matched.add(i + 2);
      }
    }
  }
  for (let c = 0; c < SIZE; c++) {
    for (let r = 0; r < SIZE - 2; r++) {
      const i = r * SIZE + c;
      if (board[i] === board[i + SIZE] && board[i] === board[i + SIZE * 2]) {
        matched.add(i);
        matched.add(i + SIZE);
        matched.add(i + SIZE * 2);
      }
    }
  }
  return matched;
}

function generateCleanBoard(): number[] {
  const board = Array.from({ length: SIZE * SIZE }, () =>
    Math.floor(Math.random() * PUZZLE_TILES.length)
  );
  let tries = 0;
  while (findMatchIndices(board).size > 0 && tries < 25) {
    for (const idx of findMatchIndices(board)) {
      board[idx] = Math.floor(Math.random() * PUZZLE_TILES.length);
    }
    tries++;
  }
  return board;
}

export function FruitPuzzleMatchGame({ onFinish }: CommonGameProps) {
  const [board, setBoard] = useState<number[]>(generateCleanBoard);
  const [selected, setSelected] = useState<number | null>(null);
  const [movesLeft, setMovesLeft] = useState(12);
  const [score, setScore] = useState(0);
  const [bestMatchCount, setBestMatchCount] = useState(0);

  const handleTileTap = (idx: number) => {
    if (movesLeft <= 0) return;
    if (selected === null) {
      setSelected(idx);
      playGameTone('tap');
      return;
    }
    if (selected === idx) {
      setSelected(null);
      return;
    }

    const r1 = Math.floor(selected / SIZE);
    const c1 = selected % SIZE;
    const r2 = Math.floor(idx / SIZE);
    const c2 = idx % SIZE;
    const isAdjacent = Math.abs(r1 - r2) + Math.abs(c1 - c2) === 1;

    if (!isAdjacent) {
      setSelected(idx);
      playGameTone('tap');
      return;
    }

    const swapped = [...board];
    [swapped[selected], swapped[idx]] = [swapped[idx], swapped[selected]];

    let working = swapped;
    let totalCleared = 0;
    let cascadeLoops = 0;

    while (cascadeLoops < 6) {
      const hits = findMatchIndices(working);
      if (hits.size === 0) break;
      totalCleared += hits.size;
      for (const hitIdx of hits) {
        working[hitIdx] = -1;
      }
      // Drop gravity per column
      for (let c = 0; c < SIZE; c++) {
        const colVals: number[] = [];
        for (let r = SIZE - 1; r >= 0; r--) {
          const val = working[r * SIZE + c];
          if (val !== -1) colVals.push(val);
        }
        for (let r = SIZE - 1; r >= 0; r--) {
          const val = colVals.shift();
          working[r * SIZE + c] =
            val !== undefined ? val : Math.floor(Math.random() * PUZZLE_TILES.length);
        }
      }
      cascadeLoops++;
    }

    if (totalCleared === 0) {
      setSelected(null);
      playGameTone('miss');
      return;
    }

    const gained = totalCleared * 35 * (cascadeLoops > 1 ? 2 : 1);
    const nextScore = score + gained;
    const nextMoves = movesLeft - 1;
    const nextBest = Math.max(bestMatchCount, totalCleared);

    setBoard(working);
    setSelected(null);
    setScore(nextScore);
    setMovesLeft(nextMoves);
    setBestMatchCount(nextBest);
    playGameTone(cascadeLoops > 1 ? 'bonus' : 'match');

    if (nextMoves === 0) {
      const stars: 1 | 2 | 3 = nextScore >= 650 ? 3 : nextScore >= 320 ? 2 : 1;
      playGameTone('win');
      onFinish({
        score: nextScore,
        stars,
        bestCombo: nextBest,
        summary: `Cleared fruit cascades for ${nextScore} Puzzle Points (${stars}★)`,
      });
    }
  };

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#F6D57A]/40 bg-gradient-to-r from-[#1E3A8A] to-[#0F172A] px-3.5 py-2.5 text-xs tabular-nums">
        <div className="flex items-center gap-3">
          <span className="font-bold text-[#FCE79E]">Puzzle: {score}</span>
          <span className="text-sky-200">Moves: {movesLeft}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={movesLeft <= 0}
            onClick={() => {
              setBoard(generateCleanBoard());
              setSelected(null);
              playGameTone('tap');
            }}
            className="inline-flex items-center gap-1 rounded-xl border border-sky-300/40 bg-black/30 px-2.5 py-1 text-[11px] font-bold text-sky-200 disabled:opacity-45 cursor-pointer"
          >
            <Zap className="h-3 w-3" />
            Shuffle
          </button>
          <span className="rounded-xl border border-[#F6D57A]/35 bg-black/30 px-2 py-1 text-[10px] font-bold text-[#FCE79E]">
            650+ = 3★
          </span>
        </div>
      </div>

      <p className="text-center text-[11px] text-sky-200/85">
        Tap two adjacent 3D fruit tiles to swap and match 3 or more!
      </p>

      <div className="grid grid-cols-5 gap-2 rounded-3xl border-2 border-[#F6D57A]/50 bg-gradient-to-b from-[#172554]/80 to-[#090E23] p-2.5">
        {board.map((tileId, idx) => {
          const tile = PUZZLE_TILES[tileId] ?? PUZZLE_TILES[0];
          const isSel = selected === idx;
          return (
            <button
              key={idx}
              type="button"
              onClick={() => handleTileTap(idx)}
              className={`flex aspect-square items-center justify-center rounded-xl border-2 bg-gradient-to-br ${tile.bg} transition-all active:scale-90 cursor-pointer ${
                isSel
                  ? 'border-white ring-2 ring-[#FDE047] scale-105 shadow-[0_0_16px_#FDE047]'
                  : 'border-[#FCE79E]/55 shadow-[0_4px_0_rgba(0,0,0,0.35)] hover:brightness-110'
              }`}
            >
              <span className="text-2xl sm:text-3xl drop-shadow">{tile.icon}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function GameStarsDisplay({ stars }: { stars: 1 | 2 | 3 }) {
  return (
    <div className="inline-flex items-center gap-1">
      {[1, 2, 3].map((n) => (
        <Star
          key={n}
          className={`h-5 w-5 ${
            n <= stars ? 'fill-[#FDE047] text-[#FDE047]' : 'text-white/20'
          }`}
        />
      ))}
    </div>
  );
}

export { Trophy };
