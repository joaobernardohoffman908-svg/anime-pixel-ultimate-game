import React, { useEffect, useRef, useState } from 'react';
import { CalendarClock, Clover, Crown, Disc, Gem, Lock, ShoppingBag, Sparkles, Star, Swords, Users, X, Zap } from 'lucide-react';
import { HERO_MAP, HERO_TEMPLATES } from '../data/heroes';
import {
  CREST_MAP,
  EVENT_CONFIG,
  EVENT_MISSIONS,
  EVENT_SHOP_ITEMS,
  EventShopItem,
  GEAR_MAP,
  HERO_MUTATIONS,
  PET_MAP,
  PET_TEMPLATES,
  SHOP_BUNDLES,
  SHOP_SKILLS,
  SHOP_SWORDS,
  ShopBundleItem,
  ShopSwordItem,
} from '../data/worldsAndSystems';
import { HeroMutation, Rarity, SaveState } from '../types/game';
import {
  ELEMENT_INFO,
  EVENT_HERO_SPIN_COST_1,
  EVENT_HERO_SPIN_COST_5,
  EVENT_PET_SPIN_COST_1,
  EVENT_PET_SPIN_COST_5,
  formatCompactNumber,
  getLuckMultiplier,
  HERO_SPIN_COST_1,
  HERO_SPIN_COST_5,
  LUCK_UPGRADE_COSTS,
  MAX_LUCK_LEVEL,
  MAX_SQUAD_SLOTS,
  PET_SPIN_COST_1,
  PET_SPIN_COST_5,
  RARITY_COLORS,
  SQUAD_SLOT_COSTS,
} from '../utils/gameMath';
import { sfx } from '../utils/sound';
import { HeroCoverCard, HeroPortrait, PetPixelSprite, PixelItemImage, PixelItemKind, RaritySymbolArt } from './PixelSprite';

interface ShopAndRouletteViewProps {
  saveState: SaveState;
  initialSubTab?: 'hero_wheel' | 'pet_wheel' | 'swords' | 'market' | 'abilities' | 'event';
  onSpinHeroWheel: (
    count: 1 | 5,
    useTickets: boolean
  ) => { instanceId: string; templateId: string; rarity: Rarity; isNew: boolean }[];
  onSpinPetWheel: (
    count: 1 | 5,
    useTickets: boolean
  ) => { instanceId: string; templateId: string; shiny: boolean }[];
  onSpinEventHeroWheel: (
    count: 1 | 5
  ) => { instanceId: string; templateId: string; rarity: Rarity; isNew: boolean }[];
  onSpinEventPetWheel: (
    count: 1 | 5
  ) => { instanceId: string; templateId: string; shiny: boolean }[];
  onEquipPet: (petInstanceId: string) => void;
  onQuickEquipHero: (heroInstanceId: string) => void;
  onBuySquadSlot: () => void;
  onBuyLuckUpgrade: () => void;
  onClaimEventMission: (missionId: string) => void;
  onBuyEventItem: (item: EventShopItem) => void;
  onBuySword: (item: ShopSwordItem) => void;
  onBuyBundle: (bundle: ShopBundleItem) => void;
  onBuyHeroMutation: (mutation: HeroMutation) => void;
  onApplyHeroMutation: (heroInstanceId: string, mutation: HeroMutation) => void;
  onBuyShopSkill: (skillId: string) => void;
  onEquipHeroSkill: (heroInstanceId: string, skillId: string | null) => void;
}

const RARITY_RANK: Record<Rarity, number> = {
  Uncommon: 1,
  Rare: 2,
  Epic: 3,
  Legendary: 4,
  Mythic: 5,
  Secret: 6,
  Divine: 7,
  God: 8,
};

const HERO_WHEEL_WEDGES: { label: string; rarity: Rarity; color: string }[] = [
  { label: 'Incomum 2★', rarity: 'Uncommon', color: '#059669' },
  { label: 'Raro 3★', rarity: 'Rare', color: '#0284C7' },
  { label: 'Épico 4★', rarity: 'Epic', color: '#7C3AED' },
  { label: '1★ DEUS', rarity: 'God', color: '#EC4899' },
  { label: 'Lendário 5★', rarity: 'Legendary', color: '#D97706' },
  { label: 'Mítico 6★', rarity: 'Mythic', color: '#E11D48' },
  { label: 'Secreto 8★', rarity: 'Secret', color: '#0891B2' },
  { label: 'Divino 9★', rarity: 'Divine', color: '#CA8A04' },
];

const PET_WHEEL_WEDGES: { label: string; rarity: Rarity; color: string }[] = [
  { label: 'Pilot Duck', rarity: 'Rare', color: '#334155' },
  { label: 'Sky Cat', rarity: 'Epic', color: '#0284C7' },
  { label: 'Four-Tail Ape', rarity: 'Legendary', color: '#D97706' },
  { label: 'Saitama Pet', rarity: 'God', color: '#EC4899' },
  { label: 'Nine-Tail Fox', rarity: 'Mythic', color: '#EA580C' },
  { label: 'Boss Toad', rarity: 'Epic', color: '#B91C1C' },
  { label: 'Ten-Tails', rarity: 'Secret', color: '#7C3AED' },
  { label: 'Wish Dragon', rarity: 'Divine', color: '#10B981' },
];

const EVENT_HERO_WEDGES: { label: string; rarity: Rarity; color: string }[] = [
  { label: 'Épico 4★', rarity: 'Epic', color: '#6D28D9' },
  { label: 'Sábia Eclipse', rarity: 'Legendary', color: '#D97706' },
  { label: 'Valquíria', rarity: 'Mythic', color: '#E11D48' },
  { label: 'Nebuloso', rarity: 'Mythic', color: '#0284C7' },
  { label: 'Ronin Estelar', rarity: 'Secret', color: '#7C3AED' },
  { label: 'Imperatriz', rarity: 'Divine', color: '#CA8A04' },
];

const EVENT_PET_WEDGES: { label: string; rarity: Rarity; color: string }[] = [
  { label: 'Slime Estelar', rarity: 'Epic', color: '#7C3AED' },
  { label: 'Grifo Glacial', rarity: 'Legendary', color: '#0284C7' },
  { label: 'Kitsune Astral', rarity: 'Mythic', color: '#DB2777' },
  { label: 'Lobo Cyber', rarity: 'Mythic', color: '#0891B2' },
  { label: 'Dragão Vazio', rarity: 'Secret', color: '#4C1D95' },
  { label: 'Fênix Solar', rarity: 'Divine', color: '#EA580C' },
];

export const ShopAndRouletteView: React.FC<ShopAndRouletteViewProps> = ({
  saveState,
  initialSubTab = 'hero_wheel',
  onSpinHeroWheel,
  onSpinPetWheel,
  onSpinEventHeroWheel,
  onSpinEventPetWheel,
  onEquipPet,
  onQuickEquipHero,
  onBuySquadSlot,
  onBuyLuckUpgrade,
  onClaimEventMission,
  onBuyEventItem,
  onBuySword,
  onBuyBundle,
  onBuyHeroMutation,
  onApplyHeroMutation,
  onBuyShopSkill,
  onEquipHeroSkill,
}) => {
  const [subTab, setSubTab] = useState<'hero_wheel' | 'pet_wheel' | 'swords' | 'market' | 'abilities' | 'event'>(
    initialSubTab
  );
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [targetHeroIdForMut, setTargetHeroIdForMut] = useState<string>(
    saveState.squad.find(Boolean) || saveState.heroes[0]?.instanceId || ''
  );
  const [targetHeroIdForSkill, setTargetHeroIdForSkill] = useState<string>(
    saveState.squad.find(Boolean) || saveState.heroes[0]?.instanceId || ''
  );

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  // Hero roulette & card reveal state
  const [heroAngle, setHeroAngle] = useState(0);
  const [heroSpinning, setHeroSpinning] = useState(false);
  const [heroPreviewIdx, setHeroPreviewIdx] = useState(0);
  const [heroPrizes, setHeroPrizes] = useState<
    { instanceId: string; templateId: string; rarity: Rarity; isNew: boolean }[]
  >([]);
  const [selectedHeroIdx, setSelectedHeroIdx] = useState(0);
  const [heroRevealOpen, setHeroRevealOpen] = useState(false);

  // Pet roulette & reveal state
  const [petAngle, setPetAngle] = useState(0);
  const [petSpinning, setPetSpinning] = useState(false);
  const [petPreviewIdx, setPetPreviewIdx] = useState(0);
  const [petPrizes, setPetPrizes] = useState<{ instanceId: string; templateId: string; shiny: boolean }[]>([]);
  const [selectedPetIdx, setSelectedPetIdx] = useState(0);
  const [petRevealOpen, setPetRevealOpen] = useState(false);

  // Event-specific wheels angles
  const [evHeroAngle, setEvHeroAngle] = useState(0);
  const [evPetAngle, setEvPetAngle] = useState(0);

  const [shopNotice, setShopNotice] = useState<string | null>(null);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    const tick = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => {
      clearInterval(tick);
      timersRef.current.forEach((id) => {
        clearInterval(id);
        clearTimeout(id);
      });
    };
  }, []);

  const luckLevel = Math.max(0, Math.min(MAX_LUCK_LEVEL, saveState.progress.luckLevel || 0));
  const luckMult = getLuckMultiplier(luckLevel);
  const nextLuckUpgrade = luckLevel < MAX_LUCK_LEVEL ? LUCK_UPGRADE_COSTS[luckLevel] : null;
  const eventRemainingMs = Math.max(0, EVENT_CONFIG.endsAtMs - nowMs);
  const eventEnded = eventRemainingMs <= 0;
  const evDays = Math.floor(eventRemainingMs / 86400000);
  const evHours = Math.floor((eventRemainingMs % 86400000) / 3600000);
  const evMins = Math.floor((eventRemainingMs % 3600000) / 60000);
  const evSecs = Math.floor((eventRemainingMs % 60000) / 1000);
  const eventCountdownLabel = eventEnded
    ? 'EVENTO ENCERRADO'
    : `${evDays}d ${String(evHours).padStart(2, '0')}h ${String(evMins).padStart(2, '0')}m ${String(evSecs).padStart(2, '0')}s`;

  const triggerHeroSpin = (count: 1 | 5, useTickets: boolean) => {
    if (heroSpinning) return;
    if (useTickets && saveState.resources.heroSpinTickets < count) return;
    if (!useTickets && saveState.resources.gems < (count === 1 ? HERO_SPIN_COST_1 : HERO_SPIN_COST_5)) return;

    sfx.click();
    const won = onSpinHeroWheel(count, useTickets);
    if (won.length === 0) return;

    // Pick best prize to highlight on the wheel & cover reveal
    let bestIdx = 0;
    won.forEach((item, idx) => {
      if (RARITY_RANK[item.rarity] > RARITY_RANK[won[bestIdx].rarity]) {
        bestIdx = idx;
      }
    });

    const topRarity = won[bestIdx].rarity;
    const matchIdx = HERO_WHEEL_WEDGES.findIndex((w) => w.rarity === topRarity);
    const step = 360 / HERO_WHEEL_WEDGES.length;
    const targetSector = matchIdx >= 0 ? matchIdx : 0;
    const targetMod = (360 - (targetSector * step + step / 2) + 360) % 360;

    setHeroPrizes([]);
    setHeroRevealOpen(false);
    setHeroSpinning(true);
    setHeroAngle((prev) => {
      const base = Math.ceil(prev / 360) * 360 + 2160;
      return base + targetMod + Math.floor(Math.random() * 14 - 7);
    });

    // Rapidly cycle candidate hero cards while spinning
    const cycleTimer = window.setInterval(() => {
      sfx.rouletteTick();
      setHeroPreviewIdx((prev) => (prev + 3 + Math.floor(Math.random() * 5)) % HERO_TEMPLATES.length);
    }, 95);
    timersRef.current.push(cycleTimer);

    const endTimer = window.setTimeout(() => {
      clearInterval(cycleTimer);
      setHeroPrizes(won);
      setSelectedHeroIdx(bestIdx);
      setHeroSpinning(false);
      setHeroRevealOpen(true);
      sfx.summon(won.some((w) => ['Epic', 'Legendary', 'Mythic', 'Secret', 'Divine', 'God'].includes(w.rarity)));
    }, 1850);
    timersRef.current.push(endTimer);
  };

  const triggerPetSpin = (count: 1 | 5, useTickets: boolean) => {
    if (petSpinning) return;
    if (useTickets && saveState.resources.petSpinTickets < count) return;
    if (!useTickets && saveState.resources.gems < (count === 1 ? PET_SPIN_COST_1 : PET_SPIN_COST_5)) return;

    sfx.click();
    const won = onSpinPetWheel(count, useTickets);
    if (won.length === 0) return;

    let bestIdx = 0;
    won.forEach((item, idx) => {
      const rItem = RARITY_RANK[PET_MAP[item.templateId]?.rarity || 'Rare'];
      const rBest = RARITY_RANK[PET_MAP[won[bestIdx].templateId]?.rarity || 'Rare'];
      if (rItem > rBest || (item.shiny && !won[bestIdx].shiny)) {
        bestIdx = idx;
      }
    });

    const bestRarity = PET_MAP[won[bestIdx].templateId]?.rarity || 'Rare';
    const matchIdx = PET_WHEEL_WEDGES.findIndex((w) => w.rarity === bestRarity);
    const step = 360 / PET_WHEEL_WEDGES.length;
    const targetSector = matchIdx >= 0 ? matchIdx : 0;
    const targetMod = (360 - (targetSector * step + step / 2) + 360) % 360;

    setPetPrizes([]);
    setPetRevealOpen(false);
    setPetSpinning(true);
    setPetAngle((prev) => {
      const base = Math.ceil(prev / 360) * 360 + 2160;
      return base + targetMod + Math.floor(Math.random() * 14 - 7);
    });

    const cycleTimer = window.setInterval(() => {
      sfx.rouletteTick();
      setPetPreviewIdx((prev) => (prev + 2 + Math.floor(Math.random() * 4)) % PET_TEMPLATES.length);
    }, 95);
    timersRef.current.push(cycleTimer);

    const endTimer = window.setTimeout(() => {
      clearInterval(cycleTimer);
      setPetPrizes(won);
      setSelectedPetIdx(bestIdx);
      setPetSpinning(false);
      setPetRevealOpen(true);
      sfx.summon(won.some((w) => w.shiny || ['Legendary', 'Mythic', 'Secret', 'Divine', 'God'].includes(PET_MAP[w.templateId]?.rarity || '')));
    }, 1850);
    timersRef.current.push(endTimer);
  };

  const triggerEventHeroSpin = (count: 1 | 5) => {
    if (heroSpinning || eventEnded) return;
    const cost = count === 1 ? EVENT_HERO_SPIN_COST_1 : EVENT_HERO_SPIN_COST_5;
    if ((saveState.resources.eventTokens || 0) < cost) return;

    sfx.click();
    const won = onSpinEventHeroWheel(count);
    if (won.length === 0) return;

    let bestIdx = 0;
    won.forEach((item, idx) => {
      if (RARITY_RANK[item.rarity] > RARITY_RANK[won[bestIdx].rarity]) bestIdx = idx;
    });
    const topRarity = won[bestIdx].rarity;
    const matchIdx = EVENT_HERO_WEDGES.findIndex((w) => w.rarity === topRarity);
    const step = 360 / EVENT_HERO_WEDGES.length;
    const targetSector = matchIdx >= 0 ? matchIdx : 0;
    const targetMod = (360 - (targetSector * step + step / 2) + 360) % 360;

    setHeroPrizes([]);
    setHeroRevealOpen(false);
    setHeroSpinning(true);
    setEvHeroAngle((prev) => Math.ceil(prev / 360) * 360 + 2160 + targetMod + Math.floor(Math.random() * 14 - 7));

    const cycleTimer = window.setInterval(() => {
      sfx.rouletteTick();
      setHeroPreviewIdx((prev) => (prev + 1 + Math.floor(Math.random() * 3)) % HERO_TEMPLATES.length);
    }, 95);
    timersRef.current.push(cycleTimer);

    const endTimer = window.setTimeout(() => {
      clearInterval(cycleTimer);
      setHeroPrizes(won);
      setSelectedHeroIdx(bestIdx);
      setHeroSpinning(false);
      setHeroRevealOpen(true);
      sfx.summon(won.some((w) => ['Epic', 'Legendary', 'Mythic', 'Secret', 'Divine', 'God'].includes(w.rarity)));
    }, 1850);
    timersRef.current.push(endTimer);
  };

  const triggerEventPetSpin = (count: 1 | 5) => {
    if (petSpinning || eventEnded) return;
    const cost = count === 1 ? EVENT_PET_SPIN_COST_1 : EVENT_PET_SPIN_COST_5;
    if ((saveState.resources.eventTokens || 0) < cost) return;

    sfx.click();
    const won = onSpinEventPetWheel(count);
    if (won.length === 0) return;

    let bestIdx = 0;
    won.forEach((item, idx) => {
      const rItem = RARITY_RANK[PET_MAP[item.templateId]?.rarity || 'Rare'];
      const rBest = RARITY_RANK[PET_MAP[won[bestIdx].templateId]?.rarity || 'Rare'];
      if (rItem > rBest || (item.shiny && !won[bestIdx].shiny)) bestIdx = idx;
    });
    const bestRarity = PET_MAP[won[bestIdx].templateId]?.rarity || 'Epic';
    const matchIdx = EVENT_PET_WEDGES.findIndex((w) => w.rarity === bestRarity);
    const step = 360 / EVENT_PET_WEDGES.length;
    const targetSector = matchIdx >= 0 ? matchIdx : 0;
    const targetMod = (360 - (targetSector * step + step / 2) + 360) % 360;

    setPetPrizes([]);
    setPetRevealOpen(false);
    setPetSpinning(true);
    setEvPetAngle((prev) => Math.ceil(prev / 360) * 360 + 2160 + targetMod + Math.floor(Math.random() * 14 - 7));

    const cycleTimer = window.setInterval(() => {
      sfx.rouletteTick();
      setPetPreviewIdx((prev) => (prev + 1 + Math.floor(Math.random() * 3)) % PET_TEMPLATES.length);
    }, 95);
    timersRef.current.push(cycleTimer);

    const endTimer = window.setTimeout(() => {
      clearInterval(cycleTimer);
      setPetPrizes(won);
      setSelectedPetIdx(bestIdx);
      setPetSpinning(false);
      setPetRevealOpen(true);
      sfx.summon(won.some((w) => w.shiny || ['Legendary', 'Mythic', 'Secret', 'Divine', 'God'].includes(PET_MAP[w.templateId]?.rarity || '')));
    }, 1850);
    timersRef.current.push(endTimer);
  };

  const eventExclusiveHeroes = HERO_TEMPLATES.filter((h) => h.eventExclusive);
  const cyclingHero = HERO_TEMPLATES[heroPreviewIdx] || HERO_TEMPLATES[0];
  const cyclingPet = PET_TEMPLATES[petPreviewIdx] || PET_TEMPLATES[0];
  const spotlightHeroPrize = heroPrizes[selectedHeroIdx] || heroPrizes[0];
  const spotlightHeroTpl = spotlightHeroPrize ? HERO_MAP[spotlightHeroPrize.templateId] : null;
  const spotlightPetPrize = petPrizes[selectedPetIdx] || petPrizes[0];
  const spotlightPetTpl = spotlightPetPrize ? PET_MAP[spotlightPetPrize.templateId] : null;

  return (
    <div className="space-y-5">
      {/* Organized Shop & Roulette Sub-Menu */}
      <div className="pixel-panel p-3.5 flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-[#1A2138] via-[#171C30] to-[#1A2138]">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              sfx.menuOpen();
              setSubTab('hero_wheel');
            }}
            className={`px-3.5 py-2 text-xs font-pixel flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              subTab === 'hero_wheel'
                ? 'bg-amber-400 text-slate-950 font-bold shadow-[0_2px_0_#78350F]'
                : 'bg-[#1B2236] border border-[#2E3856] text-slate-300 hover:text-white'
            }`}
          >
            <Disc className="w-3.5 h-3.5" />
            Roleta de Heróis
          </button>
          <button
            onClick={() => {
              sfx.menuOpen();
              setSubTab('pet_wheel');
            }}
            className={`px-3.5 py-2 text-xs font-pixel flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              subTab === 'pet_wheel'
                ? 'bg-emerald-400 text-slate-950 font-bold shadow-[0_2px_0_#064E3B]'
                : 'bg-[#1B2236] border border-[#2E3856] text-slate-300 hover:text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            Roleta de Pets
          </button>
          <button
            onClick={() => {
              sfx.menuOpen();
              setSubTab('swords');
            }}
            className={`px-3.5 py-2 text-xs font-pixel flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              subTab === 'swords'
                ? 'bg-rose-500 text-white font-bold shadow-[0_2px_0_#881337]'
                : 'bg-[#1B2236] border border-[#2E3856] text-slate-300 hover:text-white'
            }`}
          >
            <Swords className="w-3.5 h-3.5" />
            Loja de Espadas
          </button>
          <button
            onClick={() => {
              sfx.menuOpen();
              setSubTab('market');
            }}
            className={`px-3.5 py-2 text-xs font-pixel flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
              subTab === 'market'
                ? 'bg-sky-400 text-slate-950 font-bold shadow-[0_2px_0_#0C4A6E]'
                : 'bg-[#1B2236] border border-[#2E3856] text-slate-300 hover:text-white'
            }`}
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            Vários Negócios
          </button>
          <button
            onClick={() => {
              sfx.menuOpen();
              setSubTab('abilities');
            }}
            className={`px-3.5 py-2 text-xs font-pixel flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
              subTab === 'abilities'
                ? 'border-god-rainbow bg-god-rainbow text-white font-bold'
                : 'bg-[#221436] border border-fuchsia-400/60 text-fuchsia-200 hover:text-white'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            Mutações & Habilidades
          </button>
          <button
            onClick={() => {
              sfx.menuOpen();
              setSubTab('event');
            }}
            className={`px-3.5 py-2 text-xs font-pixel flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
              subTab === 'event'
                ? 'bg-fuchsia-400 text-slate-950 font-bold shadow-[0_2px_0_#701A75]'
                : 'bg-[#29173C] border border-fuchsia-400/60 text-fuchsia-200 hover:text-white'
            }`}
          >
            <CalendarClock className="w-3.5 h-3.5" />
            Evento ({evDays}d {evHours}h)
          </button>
        </div>

        <div className="text-xs font-mono-num text-slate-300 flex flex-wrap items-center gap-2">
          <span className="bg-[#0F1424] border border-lime-400/50 px-2.5 py-1 text-lime-300">
            Sorte: <strong>Nv.{luckLevel} (×{luckMult.toFixed(2)})</strong>
          </span>
          <span className="bg-[#0F1424] border border-amber-400/40 px-2.5 py-1">
            Tickets Herói: <strong className="text-amber-300">{saveState.resources.heroSpinTickets}</strong>
          </span>
          <span className="bg-[#0F1424] border border-emerald-400/40 px-2.5 py-1">
            Tickets Pet: <strong className="text-emerald-300">{saveState.resources.petSpinTickets}</strong>
          </span>
          <span className="bg-[#0F1424] border border-fuchsia-400/40 px-2.5 py-1">
            Estrelas Evento: <strong className="text-fuchsia-300">{saveState.resources.eventTokens || 0}</strong>
          </span>
        </div>
      </div>

      {shopNotice && (
        <div className="pixel-panel px-4 py-2.5 border-emerald-400 text-xs text-emerald-300 font-medium">
          {shopNotice}
        </div>
      )}

      {/* ================= ROLETA DE HERÓIS ================= */}
      {subTab === 'hero_wheel' && (
        <div className="space-y-4">
          {/* Destaque Raridade Deus (250★ = 1★ DEUS): Saitama Modo Sério */}
          <div className="relative overflow-hidden border-2 border-god-rainbow bg-god-rainbow shadow-god-rainbow">
            <img
              src="/src/assets/images/banner_god_rarity_1797269909973.jpg"
              alt="Raridade Deus 250 Estrelas = 1 Estrela Deus"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover opacity-35 pixelated pointer-events-none"
            />
            <div className="relative z-10 p-3.5 sm:p-4 flex flex-col sm:flex-row items-center justify-between gap-3 bg-gradient-to-r from-black/80 via-black/55 to-black/75">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src="/src/assets/images/hero_saitama_god_1797269910135.jpg"
                  alt="Saitama (Modo Sério)"
                  referrerPolicy="no-referrer"
                  className="w-16 h-16 sm:w-20 sm:h-20 object-cover border-2 border-god-rainbow pixelated shrink-0 shadow-god-rainbow"
                />
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <RaritySymbolArt
                      rarity="God"
                      size={20}
                      imageUrl="/src/assets/images/symbol_divine_god_1797269909380.jpg"
                    />
                    <span className="font-pixel text-[10px] bg-gradient-to-r from-rose-500 via-amber-400 to-cyan-400 text-slate-950 font-bold px-2 py-0.5 border border-white">
                      1★ DEUS (EQUIVALE A 250★)
                    </span>
                  </div>
                  <div className="font-pixel text-sm sm:text-base text-god-rainbow truncate">
                    Saitama (Modo Sério) · 250★ = 1★ DEUS
                  </div>
                  <p className="text-[11px] text-slate-100 leading-snug">
                    No Nível 1 já dá <strong className="text-amber-300">1 Trilhão (1,00 Tri) de dano</strong> por soco e ainda evolui o dano + <strong className="text-cyan-300">Modo Saiyajin</strong> sem parar!
                  </p>
                </div>
              </div>
              <div className="bg-black/80 border-2 border-god-rainbow px-3 py-2 text-center shrink-0">
                <div className="text-[9px] font-pixel text-god-rainbow">CHANCE (1 EM 1 BILHÃO)</div>
                <div className="font-mono-num text-xs sm:text-sm font-bold text-amber-300">
                  {(0.0000001 * luckMult).toFixed(7)}%
                </div>
                <div className="text-[9px] font-mono-num text-slate-200">
                  1 em {Math.max(1, Math.round(1_000_000_000 / luckMult)).toLocaleString('pt-BR')}
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
            {/* Left: Spinning Wheel + Buttons + Harder Rates */}
            <div className="pixel-panel p-5 sm:p-6 flex flex-col items-center justify-between gap-5">
              <div className="text-center">
                <h2 className="font-pixel text-lg text-amber-300">Roleta Suprema de Heróis</h2>
                <p className="text-xs text-slate-300 mt-1">
                  Raridades mais difíceis! Compre <strong className="text-lime-300">Sorte na Roleta</strong> para multiplicar as chances de Mítico, Secreto, Divino e Deus.
                </p>
              </div>

              <PixelRouletteWheel wedges={HERO_WHEEL_WEDGES} rotationDeg={heroAngle} spinning={heroSpinning} />

              <div className="w-full space-y-3">
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    onClick={() => triggerHeroSpin(1, true)}
                    disabled={heroSpinning || saveState.resources.heroSpinTickets < 1}
                    className="pixel-btn px-4 py-2 text-xs font-pixel bg-emerald-400 text-slate-950 font-bold disabled:opacity-40 cursor-pointer"
                  >
                    Girar 1x (1 Ticket)
                  </button>
                  <button
                    onClick={() => triggerHeroSpin(1, false)}
                    disabled={heroSpinning || saveState.resources.gems < HERO_SPIN_COST_1}
                    className="pixel-btn px-4 py-2 text-xs font-pixel bg-sky-400 text-slate-950 font-bold disabled:opacity-40 cursor-pointer"
                  >
                    Girar 1x ({HERO_SPIN_COST_1} Gemas)
                  </button>
                  <button
                    onClick={() => triggerHeroSpin(5, false)}
                    disabled={heroSpinning || saveState.resources.gems < HERO_SPIN_COST_5}
                    className="pixel-btn px-4 py-2 text-xs font-pixel bg-amber-400 text-slate-950 font-bold disabled:opacity-40 cursor-pointer"
                  >
                    Girar 5x ({HERO_SPIN_COST_5} Gemas)
                  </button>
                </div>

                {/* Drop Rates & Pity Counters + Expensive Luck Shortcut */}
                <div className="bg-[#0B0E18] border border-[#2A334D] p-2.5 text-[10px] font-mono-num text-slate-300 space-y-2">
                  <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1">
                    <span className="text-purple-300">Épico {(5.4 * Math.min(2.2, 1 + (luckMult - 1) * 0.4)).toFixed(1)}%</span>
                    <span className="text-amber-300">Lendário {(1.65 * luckMult).toFixed(2)}%</span>
                    <span className="text-rose-300">Mítico {(0.42 * luckMult).toFixed(2)}%</span>
                    <span className="text-cyan-300">Secreto+ {(0.123 * luckMult).toFixed(3)}%</span>
                    <span className="text-god-rainbow font-bold">1★ DEUS {(0.0000001 * luckMult).toFixed(7)}% (1 em 1 Bi)</span>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-4 text-slate-400 border-t border-white/10 pt-1">
                    <span>Garantia Lendário: <strong className="text-amber-300">{saveState.progress.summonPityLegendary}/50</strong></span>
                    <span>Mítico: <strong className="text-rose-300">{saveState.progress.summonPityMythic}/120</strong></span>
                    <span>Secreto: <strong className="text-cyan-300">{saveState.progress.summonPitySecret}/300</strong></span>
                  </div>
                  <div className="border-t border-white/10 pt-1.5 flex items-center justify-between gap-2">
                    <span className="text-lime-300 flex items-center gap-1">
                      <Clover className="w-3.5 h-3.5" /> Sorte Nv.{luckLevel}/{MAX_LUCK_LEVEL} (×{luckMult.toFixed(2)})
                    </span>
                    {nextLuckUpgrade ? (
                      <button
                        type="button"
                        disabled={saveState.resources.gems < nextLuckUpgrade.gems}
                        onClick={() => {
                          sfx.upgrade();
                          onBuyLuckUpgrade();
                          setShopNotice(`Sorte aumentada para Nível ${nextLuckUpgrade.level} (${nextLuckUpgrade.bonusLabel})!`);
                        }}
                        className="pixel-btn px-2.5 py-1 text-[10px] font-pixel bg-lime-400 text-slate-950 font-bold disabled:opacity-40 cursor-pointer"
                      >
                        Comprar Sorte ({nextLuckUpgrade.gems.toLocaleString('pt-BR')} Gemas)
                      </button>
                    ) : (
                      <span className="text-amber-300 font-pixel">SORTE MÁXIMA!</span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Live Animated Character Cover Selection + Prize Showcase */}
            <div className="pixel-panel p-5 flex flex-col justify-between gap-4 min-h-[420px]">
              <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                <h3 className="font-pixel text-sm text-white flex items-center gap-2">
                  <Crown className="w-4 h-4 text-amber-300" />
                  {heroSpinning
                    ? 'Escolhendo Personagem...'
                    : spotlightHeroTpl
                      ? 'Herói Sorteado'
                      : 'Vitrine da Roleta'}
                </h3>
                {heroPrizes.length > 0 && !heroSpinning && (
                  <span className="text-[11px] font-mono-num text-emerald-300">
                    {heroPrizes.length}x Sorteado{heroPrizes.length > 1 ? 's' : ''}
                  </span>
                )}
              </div>

              {heroSpinning ? (
                <div className="flex-1 flex flex-col items-center justify-center gap-3 py-2">
                  <div className="text-[11px] font-pixel text-amber-300 animate-pulse tracking-wider">
                    GIRANDO CARDS DOS HERÓIS...
                  </div>
                  <div className="w-56 scale-95 transition-transform duration-75 ring-2 ring-amber-400/80 shadow-[0_0_24px_rgba(250,204,21,0.35)]">
                    <HeroCoverCard
                      hero={cyclingHero}
                      rarityLabel={RARITY_COLORS[cyclingHero.rarity].label}
                      rarityTextClass={RARITY_COLORS[cyclingHero.rarity].text}
                      rarityBorderClass={RARITY_COLORS[cyclingHero.rarity].border}
                      badgeText="SORTEANDO..."
                      size="md"
                    />
                  </div>
                </div>
              ) : spotlightHeroTpl && spotlightHeroPrize ? (
                <div className="flex-1 flex flex-col gap-3">
                  <div className="grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-4 items-center">
                    <div className="animate-roulette-pop">
                      <HeroCoverCard
                        hero={spotlightHeroTpl}
                        rarityLabel={RARITY_COLORS[spotlightHeroPrize.rarity].label}
                        rarityTextClass={RARITY_COLORS[spotlightHeroPrize.rarity].text}
                        rarityBorderClass={RARITY_COLORS[spotlightHeroPrize.rarity].border}
                        rarityGlowClass={RARITY_COLORS[spotlightHeroPrize.rarity].glow}
                        badgeText={spotlightHeroPrize.isNew ? 'NOVO!' : '+15 FRAG'}
                        size="md"
                      />
                    </div>
                    <div className="space-y-2 text-xs bg-[#0B0F1B] border border-[#2A334D] p-3.5">
                      <div className="font-pixel text-sm text-amber-300">{spotlightHeroTpl.name}</div>
                      <div className="text-slate-400">
                        Universo: <strong className="text-slate-200">{spotlightHeroTpl.animeOrigin}</strong> ·{' '}
                        <span className={ELEMENT_INFO[spotlightHeroTpl.element].color}>
                          {ELEMENT_INFO[spotlightHeroTpl.element].label}
                        </span>
                      </div>
                      <div className="border-t border-white/10 pt-2">
                        <div className="text-[11px] font-pixel text-sky-300">{spotlightHeroTpl.skill.name}</div>
                        <p className="text-slate-300 text-[11px] mt-0.5 leading-relaxed">
                          {spotlightHeroTpl.skill.description}
                        </p>
                      </div>
                      <div className="text-[11px] text-emerald-300 bg-emerald-950/35 border border-emerald-500/30 px-2 py-1">
                        {spotlightHeroPrize.isNew
                          ? 'Novo herói desbloqueado no seu time e Códex!'
                          : 'Herói repetido convertido em +15 Fragmentos de Vínculo!'}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          sfx.upgrade();
                          onQuickEquipHero(spotlightHeroPrize.instanceId);
                        }}
                        className={`pixel-btn w-full py-1.5 text-[11px] font-pixel font-bold cursor-pointer ${
                          saveState.squad.includes(spotlightHeroPrize.instanceId)
                            ? 'bg-emerald-400 text-slate-950'
                            : 'bg-amber-400 text-slate-950'
                        }`}
                      >
                        {saveState.squad.includes(spotlightHeroPrize.instanceId)
                          ? 'Já Está na Equipe ✓'
                          : 'Colocar na Equipe Agora'}
                      </button>
                    </div>
                  </div>

                  {heroPrizes.length > 1 && (
                    <div className="space-y-1.5 pt-1">
                      <div className="text-[10px] font-pixel text-slate-400">
                        TODOS OS GIROS (CLIQUE NO CARD PARA AMPLIAR):
                      </div>
                      <div className="grid grid-cols-5 gap-2">
                        {heroPrizes.map((p, idx) => {
                          const tpl = HERO_MAP[p.templateId];
                          const rc = RARITY_COLORS[p.rarity];
                          return (
                            <button
                              key={`${p.templateId}_${idx}`}
                              onClick={() => {
                                sfx.click();
                                setSelectedHeroIdx(idx);
                              }}
                              className={`p-1.5 border-2 ${rc.border} ${rc.bg} flex flex-col items-center gap-1 cursor-pointer transition-transform ${
                                selectedHeroIdx === idx ? 'ring-2 ring-amber-300 scale-105' : 'opacity-80 hover:opacity-100'
                              }`}
                            >
                              <HeroPortrait hero={tpl} size={44} />
                              <span className="text-[9px] text-white truncate w-full text-center">{tpl.name}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-center gap-3 py-4">
                  <div className="grid grid-cols-3 gap-2.5 opacity-85">
                    {['soul_king', 'flame_hashira', 'cursed_king'].map((id) => {
                      const tpl = HERO_MAP[id];
                      if (!tpl) return null;
                      const rc = RARITY_COLORS[tpl.rarity];
                      return (
                        <div key={id} className={`p-1.5 border ${rc.border} ${rc.bg} flex flex-col items-center gap-1`}>
                          <HeroPortrait hero={tpl} size={62} />
                          <span className={`text-[9px] font-pixel ${rc.text} truncate max-w-[74px]`}>{tpl.name}</span>
                        </div>
                      );
                    })}
                  </div>
                  <p className="text-xs text-slate-300 max-w-sm leading-relaxed">
                    Gire a roleta para ver a animação escolhendo o personagem e revelar o <strong className="text-amber-300">Card do Herói</strong> conquistado!
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================= ROLETA DE PETS ================= */}
      {subTab === 'pet_wheel' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
          <div className="pixel-panel p-5 sm:p-6 flex flex-col items-center justify-between gap-5">
            <div className="text-center">
              <h2 className="font-pixel text-lg text-emerald-300">Roleta de Mascotes ({PET_TEMPLATES.length} Pets!)</h2>
              <p className="text-xs text-slate-300 mt-1">
                Inclui os novos Mascotes e raridades do Evento de 5 dias! Use Sorte para aumentar Shiny e Divinos.
              </p>
            </div>

            <PixelRouletteWheel wedges={PET_WHEEL_WEDGES} rotationDeg={petAngle} spinning={petSpinning} />

            <div className="w-full space-y-3">
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  onClick={() => triggerPetSpin(1, true)}
                  disabled={petSpinning || saveState.resources.petSpinTickets < 1}
                  className="pixel-btn px-4 py-2 text-xs font-pixel bg-emerald-400 text-slate-950 font-bold disabled:opacity-40 cursor-pointer"
                >
                  Girar 1x (1 Ticket Pet)
                </button>
                <button
                  onClick={() => triggerPetSpin(1, false)}
                  disabled={petSpinning || saveState.resources.gems < PET_SPIN_COST_1}
                  className="pixel-btn px-4 py-2 text-xs font-pixel bg-sky-400 text-slate-950 font-bold disabled:opacity-40 cursor-pointer"
                >
                  Girar 1x ({PET_SPIN_COST_1} Gemas)
                </button>
                <button
                  onClick={() => triggerPetSpin(5, false)}
                  disabled={petSpinning || saveState.resources.gems < PET_SPIN_COST_5}
                  className="pixel-btn px-4 py-2 text-xs font-pixel bg-amber-400 text-slate-950 font-bold disabled:opacity-40 cursor-pointer"
                >
                  Girar 5x ({PET_SPIN_COST_5} Gemas)
                </button>
              </div>

              <div className="bg-[#0B0E18] border border-[#2A334D] p-2.5 text-[10px] font-mono-num text-slate-300 space-y-1.5">
                <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
                  <span className="text-purple-300">Épico {(15.5 * Math.min(1.9, 1 + (luckMult - 1) * 0.35)).toFixed(1)}%</span>
                  <span className="text-amber-300">Lendário {(4.4 * luckMult).toFixed(1)}%</span>
                  <span className="text-rose-300">Mítico {(1.05 * luckMult).toFixed(2)}%</span>
                  <span className="text-cyan-300">Secreto+ {(0.26 * luckMult).toFixed(2)}%</span>
                  <span className="text-god-rainbow font-bold">Saitama Pet (1★ DEUS) {(0.0000001 * luckMult).toFixed(7)}%</span>
                  <span className="text-yellow-300">Shiny {Math.min(32, 4.5 * luckMult).toFixed(1)}%</span>
                </div>
                <div className="border-t border-white/10 pt-1.5 flex items-center justify-between gap-2">
                  <span className="text-lime-300 flex items-center gap-1">
                    <Clover className="w-3.5 h-3.5" /> Sorte Nv.{luckLevel}/{MAX_LUCK_LEVEL} (×{luckMult.toFixed(2)})
                  </span>
                  {nextLuckUpgrade ? (
                    <button
                      type="button"
                      disabled={saveState.resources.gems < nextLuckUpgrade.gems}
                      onClick={() => {
                        sfx.upgrade();
                        onBuyLuckUpgrade();
                        setShopNotice(`Sorte aumentada para Nível ${nextLuckUpgrade.level} (${nextLuckUpgrade.bonusLabel})!`);
                      }}
                      className="pixel-btn px-2.5 py-1 text-[10px] font-pixel bg-lime-400 text-slate-950 font-bold disabled:opacity-40 cursor-pointer"
                    >
                      Comprar Sorte ({nextLuckUpgrade.gems.toLocaleString('pt-BR')} Gemas)
                    </button>
                  ) : (
                    <span className="text-amber-300 font-pixel">SORTE MÁXIMA!</span>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="pixel-panel p-5 flex flex-col justify-between gap-4 min-h-[420px]">
            <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
              <h3 className="font-pixel text-sm text-white flex items-center gap-2">
                <Star className="w-4 h-4 text-emerald-300" />
                {petSpinning
                  ? 'Escolhendo Mascote...'
                  : spotlightPetTpl
                    ? 'Mascote Conquistado'
                    : 'Vitrine de Mascotes'}
              </h3>
            </div>

            {petSpinning ? (
              <div className="flex-1 flex flex-col items-center justify-center gap-4">
                <div className="text-[11px] font-pixel text-emerald-300 animate-pulse">
                  SORTEANDO MASCOTE PIXEL...
                </div>
                <div
                  className={`p-5 border-2 ${RARITY_COLORS[cyclingPet.rarity].border} ${RARITY_COLORS[cyclingPet.rarity].bg} flex flex-col items-center gap-2 w-52`}
                >
                  <PetPixelSprite
                    species={cyclingPet.species}
                    primaryColor={cyclingPet.primaryColor}
                    secondaryColor={cyclingPet.secondaryColor}
                    size={88}
                  />
                  <div className="font-pixel text-xs text-white truncate max-w-full">{cyclingPet.name}</div>
                  <div className={`text-[10px] font-mono-num ${RARITY_COLORS[cyclingPet.rarity].text}`}>
                    {RARITY_COLORS[cyclingPet.rarity].label}
                  </div>
                </div>
              </div>
            ) : spotlightPetTpl && spotlightPetPrize ? (
              <div className="flex-1 flex flex-col gap-3">
                <div
                  className={`p-4 border-2 ${RARITY_COLORS[spotlightPetTpl.rarity].border} ${RARITY_COLORS[spotlightPetTpl.rarity].bg} ${RARITY_COLORS[spotlightPetTpl.rarity].glow} animate-roulette-pop flex flex-col sm:flex-row items-center gap-4`}
                >
                  <div className="p-3 bg-[#090D16] border-2 border-emerald-400/50">
                    <PetPixelSprite
                      species={spotlightPetTpl.species}
                      primaryColor={spotlightPetTpl.primaryColor}
                      secondaryColor={spotlightPetTpl.secondaryColor}
                      shiny={spotlightPetPrize.shiny}
                      size={88}
                    />
                  </div>
                  <div className="space-y-1.5 text-xs flex-1">
                    <div className={`text-[11px] font-mono-num ${RARITY_COLORS[spotlightPetTpl.rarity].text}`}>
                      {RARITY_COLORS[spotlightPetTpl.rarity].label} · {spotlightPetTpl.category}
                    </div>
                    <div className="font-pixel text-base text-white">
                      {spotlightPetPrize.shiny ? '★ Shiny ' : ''}
                      {spotlightPetTpl.name}
                    </div>
                    <div className="font-mono-num text-emerald-300 text-[11px]">
                      +{spotlightPetTpl.atkPct}% ATQ · +{spotlightPetTpl.hpPct}% HP · +{spotlightPetTpl.spdFlat} VEL
                    </div>
                    <p className="text-slate-300 text-[11px]">{spotlightPetTpl.activeSkillDesc}</p>
                    <button
                      type="button"
                      onClick={() => {
                        sfx.upgrade();
                        onEquipPet(spotlightPetPrize.instanceId);
                      }}
                      className={`pixel-btn mt-1 px-3 py-1.5 text-[11px] font-pixel font-bold cursor-pointer ${
                        saveState.equippedPetId === spotlightPetPrize.instanceId
                          ? 'bg-emerald-400 text-slate-950'
                          : 'bg-amber-400 text-slate-950'
                      }`}
                    >
                      {saveState.equippedPetId === spotlightPetPrize.instanceId
                        ? 'Equipado na Arena ✓'
                        : 'Equipar Mascote Agora'}
                    </button>
                  </div>
                </div>

                {petPrizes.length > 1 && (
                  <div className="grid grid-cols-5 gap-2">
                    {petPrizes.map((p, idx) => {
                      const pt = PET_MAP[p.templateId];
                      const rc = RARITY_COLORS[pt.rarity];
                      return (
                        <button
                          key={`${p.templateId}_${idx}`}
                          onClick={() => {
                            sfx.click();
                            setSelectedPetIdx(idx);
                          }}
                          className={`p-2 border-2 ${rc.border} ${rc.bg} flex flex-col items-center gap-1 cursor-pointer ${
                            selectedPetIdx === idx ? 'ring-2 ring-emerald-300' : 'opacity-80 hover:opacity-100'
                          }`}
                        >
                          <PetPixelSprite
                            species={pt.species}
                            primaryColor={pt.primaryColor}
                            secondaryColor={pt.secondaryColor}
                            shiny={p.shiny}
                            size={40}
                          />
                          <span className="text-[9px] text-white truncate w-full text-center">
                            {p.shiny ? '★ ' : ''}
                            {pt.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-center gap-3 py-4">
                <div className="flex items-center gap-4 opacity-85">
                  {['sky_cat', 'nine_tail_fox', 'wish_dragon'].map((pid) => {
                    const pt = PET_MAP[pid];
                    if (!pt) return null;
                    return (
                      <div key={pid} className="p-2.5 bg-[#0D111C] border border-emerald-500/40 flex flex-col items-center gap-1">
                        <PetPixelSprite
                          species={pt.species}
                          primaryColor={pt.primaryColor}
                          secondaryColor={pt.secondaryColor}
                          size={48}
                        />
                        <span className="text-[9px] font-pixel text-emerald-300">{pt.name}</span>
                      </div>
                    );
                  })}
                </div>
                <p className="text-xs text-slate-300 max-w-sm">
                  Gire a Roleta de Mascotes para tentar conquistar companheiros raros e variantes Shiny!
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================= LOJA DE ESPADAS & ARMADURAS ================= */}
      {subTab === 'swords' && (
        <div className="pixel-panel p-5 space-y-4">
          <div className="relative overflow-hidden border-2 border-rose-400/60 bg-[#140B15]">
            <img
              src="/src/assets/images/shop_divine_swords_1797269910009.jpg"
              alt="Arsenal de Espadas e Armaduras Divinas"
              referrerPolicy="no-referrer"
              className="w-full h-28 sm:h-32 object-cover opacity-45 pixelated"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/55 to-transparent p-4 flex flex-col justify-center">
              <h2 className="font-pixel text-base sm:text-lg text-rose-300">
                Arsenal de Espadas & Armaduras Divinas
              </h2>
              <p className="text-xs text-slate-200 mt-1 max-w-xl">
                Cada arma e armadura tem arte pixelada própria! Compre direto e reforje notas até S/X no Ferreiro.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {SHOP_SWORDS.map((item) => {
              const gt = GEAR_MAP[item.templateId];
              if (!gt) return null;
              const rc = RARITY_COLORS[gt.rarity];
              const canAfford =
                item.currency === 'gold'
                  ? saveState.resources.gold >= item.price
                  : saveState.resources.gems >= item.price;

              return (
                <div
                  key={item.templateId}
                  className={`p-4 border-2 ${rc.border} bg-gradient-to-b from-[#13192B] to-[#0B0F1A] flex flex-col justify-between gap-3 shadow-[0_4px_0_#070910]`}
                >
                  <div className="space-y-2 text-xs">
                    <div className="flex items-center gap-3 border-b border-white/10 pb-2">
                      <PixelItemImage
                        kind={gt.slot === 'Relic' ? 'armor' : 'sword'}
                        rarity={gt.rarity}
                        imageUrl={gt.imageUrl}
                        alt={gt.name}
                        size={54}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <RaritySymbolArt rarity={gt.rarity} size={16} />
                          <span className={`font-pixel text-xs sm:text-sm ${rc.text} truncate`}>{gt.name}</span>
                        </div>
                        <div className="text-[11px] text-slate-300 mt-0.5">
                          {rc.label} · {gt.slot === 'Weapon' ? 'Espada/Arma' : 'Armadura/Relíquia'}
                        </div>
                      </div>
                    </div>
                    <p className="text-slate-300">{item.tagline}</p>
                    <div className="font-mono-num text-[11px] text-sky-300 bg-[#090D16] border border-sky-500/25 px-2.5 py-1.5">
                      +{gt.atkBonus} ATQ · +{gt.hpBonus} HP · +{gt.defBonus} DEF · +{gt.critBonus}% CRIT · +{gt.spdBonus} VEL
                    </div>
                  </div>

                  <button
                    disabled={!canAfford}
                    onClick={() => {
                      sfx.purchase();
                      onBuySword(item);
                      setShopNotice(`Você comprou ${gt.name}! Veja no inventário de Heróis ou Forja.`);
                    }}
                    className={`pixel-btn w-full py-2 text-xs font-pixel font-bold cursor-pointer disabled:opacity-40 ${
                      item.currency === 'gold'
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-sky-400 text-slate-950'
                    }`}
                  >
                    Comprar · {item.price.toLocaleString('pt-BR')} {item.currency === 'gold' ? 'Ouro' : 'Gemas'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ================= VÁRIOS NEGÓCIOS (MERCADO) ================= */}
      {subTab === 'market' && (() => {
        const unlockedSlots = Math.min(
          MAX_SQUAD_SLOTS,
          Math.max(4, saveState.progress.unlockedSquadSlots || saveState.squad.length || 4)
        );
        const nextSlotCost = unlockedSlots < MAX_SQUAD_SLOTS ? SQUAD_SLOT_COSTS[unlockedSlots] : null;
        const canBuySlot = nextSlotCost ? saveState.resources.gems >= nextSlotCost.gems : false;

        return (
          <div className="pixel-panel p-5 space-y-4">
            <div className="relative overflow-hidden border-2 border-amber-400/60 bg-[#0E1528]">
              <img
                src="/src/assets/images/shop_treasure_vault_1797269910300.jpg"
                alt="Mercado Geral e Vários Negócios"
                referrerPolicy="no-referrer"
                className="w-full h-28 sm:h-32 object-cover opacity-45 pixelated"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/55 to-transparent p-4 flex flex-col justify-center">
                <h2 className="font-pixel text-base sm:text-lg text-amber-300">
                  Mercado Geral (Vários Negócios & Símbolos Divinos)
                </h2>
                <p className="text-xs text-slate-200 mt-1 max-w-xl">
                  Novos pacotes com Símbolos Divinos, Cofre de Ouro, Kit Despertar, Combo de Pets, Slots e Sorte na Roleta!
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {/* Very Expensive Roulette Luck Upgrade */}
              <div className="p-4 border-2 border-lime-400 bg-gradient-to-b from-[#172C24] to-[#0D1714] flex flex-col justify-between gap-3 shadow-[0_4px_0_#06100D]">
                <div className="space-y-2 text-xs">
                  <div className="flex items-center gap-3 border-b border-white/10 pb-2">
                    <PixelItemImage kind="luck" rarity="Divine" alt="Sorte na Roleta" size={50} />
                    <div className="min-w-0 flex-1">
                      <div className="font-pixel text-sm text-lime-300 truncate">
                        Sorte na Roleta (Nv.{luckLevel}/{MAX_LUCK_LEVEL})
                      </div>
                      <div className="inline-block bg-rose-600 text-white font-pixel text-[9px] px-2 py-0.5 mt-1">
                        INVESTIMENTO MUITO CARO
                      </div>
                    </div>
                  </div>
                  <p className="text-slate-200 leading-relaxed">
                    {nextLuckUpgrade
                      ? `Multiplica as chances de Heróis e Pets raros, Míticos, Secretos, Divinos, Deus e Shiny! Próximo: ${nextLuckUpgrade.bonusLabel} (×${nextLuckUpgrade.mult.toFixed(2)}).`
                      : 'Você alcançou o nível máximo de Sorte Suprema (×7.50) em todas as roletas!'}
                  </p>
                </div>

                {nextLuckUpgrade ? (
                  <button
                    disabled={saveState.resources.gems < nextLuckUpgrade.gems}
                    onClick={() => {
                      sfx.upgrade();
                      onBuyLuckUpgrade();
                      setShopNotice(`Sorte na Roleta subiu para Nv.${nextLuckUpgrade.level} (${nextLuckUpgrade.bonusLabel})!`);
                    }}
                    className="pixel-btn w-full py-2 text-xs font-pixel font-bold bg-lime-400 text-slate-950 disabled:opacity-40 cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <Gem className="w-3.5 h-3.5" />
                    Comprar Sorte · {nextLuckUpgrade.gems.toLocaleString('pt-BR')} Gemas
                  </button>
                ) : (
                  <div className="py-2 text-center text-xs font-pixel text-lime-300 border border-lime-500/40 bg-lime-950/30">
                    SORTE MÁXIMA (×7.50)
                  </div>
                )}
              </div>

              {/* Expensive Extra Squad Slot Upgrade */}
              <div className="p-4 border-2 border-amber-400 bg-gradient-to-b from-[#231936] to-[#110D1B] flex flex-col justify-between gap-3 shadow-[0_4px_0_#07050A]">
                <div className="space-y-2 text-xs">
                  <div className="flex items-center gap-3 border-b border-white/10 pb-2">
                    <PixelItemImage kind="slot" rarity="Legendary" alt="Slot de Equipe" size={50} />
                    <div className="min-w-0 flex-1">
                      <div className="font-pixel text-sm text-amber-300">
                        {nextSlotCost ? `Expandir: ${nextSlotCost.label}` : 'Slots no Máximo (6/6)'}
                      </div>
                      <div className="text-[11px] text-slate-300 mt-0.5">
                        {unlockedSlots}/{MAX_SQUAD_SLOTS} Espaços Ativos
                      </div>
                    </div>
                  </div>
                  <p className="text-slate-300 leading-relaxed">
                    {nextSlotCost
                      ? `Libere mais 1 espaço permanente para lutar com ${unlockedSlots + 1} heróis ao mesmo tempo na arena!`
                      : 'Você já desbloqueou todos os 6 slots de heróis na arena!'}
                  </p>
                </div>

                {nextSlotCost ? (
                  <button
                    disabled={!canBuySlot}
                    onClick={() => {
                      sfx.purchase();
                      onBuySquadSlot();
                      setShopNotice(`Novo slot liberado! Agora você pode lutar com ${unlockedSlots + 1} heróis!`);
                    }}
                    className="pixel-btn w-full py-2 text-xs font-pixel font-bold bg-amber-400 text-slate-950 disabled:opacity-40 cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <Gem className="w-3.5 h-3.5" />
                    Comprar · {nextSlotCost.gems.toLocaleString('pt-BR')} Gemas
                  </button>
                ) : (
                  <div className="py-2 text-center text-xs font-pixel text-emerald-300 border border-emerald-500/40 bg-emerald-950/30 flex items-center justify-center gap-1.5">
                    <Lock className="w-3.5 h-3.5" /> 6/6 Slots Desbloqueados
                  </div>
                )}
              </div>

              {SHOP_BUNDLES.map((bundle) => {
                const canAfford =
                  bundle.currency === 'gold'
                    ? saveState.resources.gold >= bundle.price
                    : saveState.resources.gems >= bundle.price;
                const itemRarity: Rarity =
                  bundle.visualKind === 'divine_symbol'
                    ? 'Divine'
                    : bundle.visualKind === 'medals' || bundle.visualKind === 'gold'
                      ? 'Secret'
                      : bundle.visualKind === 'beast_egg' || bundle.visualKind === 'event_star'
                        ? 'Mythic'
                        : 'Epic';

                return (
                  <div
                    key={bundle.id}
                    className="p-4 border-2 border-[#344166] bg-gradient-to-b from-[#13192B] to-[#0B0F1A] flex flex-col justify-between gap-3 shadow-[0_4px_0_#070910]"
                  >
                    <div className="space-y-2 text-xs">
                      <div className="flex items-center gap-3 border-b border-white/10 pb-2">
                        <PixelItemImage
                          kind={(bundle.visualKind as PixelItemKind) || 'gems'}
                          rarity={itemRarity}
                          imageUrl={bundle.imageUrl}
                          alt={bundle.name}
                          size={50}
                        />
                        <span className="font-pixel text-xs sm:text-sm text-amber-300 leading-snug">
                          {bundle.name}
                        </span>
                      </div>
                      <p className="text-slate-300 leading-relaxed">{bundle.description}</p>
                    </div>

                    <button
                      disabled={!canAfford}
                      onClick={() => {
                        sfx.purchase();
                        onBuyBundle(bundle);
                        setShopNotice(`Compra realizada: ${bundle.name}!`);
                      }}
                      className={`pixel-btn w-full py-2 text-xs font-pixel font-bold cursor-pointer disabled:opacity-40 ${
                        bundle.currency === 'gold'
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-sky-400 text-slate-950'
                      }`}
                    >
                      Comprar · {bundle.price.toLocaleString('pt-BR')} {bundle.currency === 'gold' ? 'Ouro' : 'Gemas'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* ================= MUTAÇÕES DE HERÓIS & HABILIDADES COMPRÁVEIS ================= */}
      {subTab === 'abilities' && (() => {
        const unlockedMuts = saveState.unlockedHeroMutations || [];
        const purchasedSkills = saveState.purchasedSkillIds || [];
        const targetHeroForMut =
          saveState.heroes.find((h) => h.instanceId === targetHeroIdForMut) || saveState.heroes[0] || null;
        const targetHero =
          saveState.heroes.find((h) => h.instanceId === targetHeroIdForSkill) || saveState.heroes[0] || null;

        return (
          <div className="space-y-5">
            {/* Section 1: Hero Mutations (Colorido + Multiplicadores) */}
            <div className="pixel-panel p-5 space-y-4 border-god-rainbow">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-white/10 pb-3">
                <div>
                  <h2 className="font-pixel text-base sm:text-lg text-god-rainbow">
                    Mutações para Heróis (Deixe seu Herói Colorido!)
                  </h2>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Compre mutações para multiplicar o dano e status dos seus heróis! A mutação <strong className="text-amber-300">Colorido Prismático</strong> deixa o herói todo colorido e dá <strong className="text-emerald-300">10x mais dano</strong>.
                  </p>
                </div>

                {saveState.heroes.length > 0 && (
                  <label className="text-xs space-y-1 shrink-0 min-w-[220px]">
                    <span className="text-[10px] font-pixel text-emerald-300 block">
                      Herói Selecionado para Aplicar:
                    </span>
                    <select
                      value={targetHeroForMut?.instanceId || ''}
                      onChange={(e) => setTargetHeroIdForMut(e.target.value)}
                      className="w-full bg-[#090D16] border border-emerald-400/50 px-2.5 py-1.5 text-xs text-white"
                    >
                      {saveState.heroes.map((h) => {
                        const ht = HERO_MAP[h.templateId];
                        return (
                          <option key={h.instanceId} value={h.instanceId}>
                            {ht?.name || h.templateId} (Nv.{h.level}) {h.mutation && h.mutation !== 'none' ? `[${h.mutation}]` : ''}
                          </option>
                        );
                      })}
                    </select>
                  </label>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {HERO_MUTATIONS.map((mut) => {
                  const isUnlocked = unlockedMuts.includes(mut.id);
                  const canAfford =
                    mut.currency === 'gold'
                      ? saveState.resources.gold >= mut.cost
                      : saveState.resources.gems >= mut.cost;
                  const isApplied = targetHeroForMut?.mutation === mut.id;
                  const isColorful = mut.id === 'rainbow' || mut.id === 'saiyan';

                  return (
                    <div
                      key={mut.id}
                      className={`p-4 border-2 flex flex-col justify-between gap-3 ${
                        isColorful
                          ? 'border-god-rainbow bg-god-rainbow shadow-god-rainbow'
                          : 'border-[#38466D] bg-[#0D111D]'
                      }`}
                    >
                      <div className="space-y-2 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className={`font-pixel text-xs sm:text-sm ${isColorful ? 'text-god-rainbow' : 'text-amber-300'}`}>
                            {mut.name}
                          </span>
                          <span className="px-2 py-0.5 text-[10px] font-mono-num bg-black/70 border border-amber-300/60 text-amber-200 shrink-0">
                            {mut.badgeText}
                          </span>
                        </div>
                        {targetHeroForMut && HERO_MAP[targetHeroForMut.templateId] && (
                          <div className="flex items-center gap-3 bg-black/45 border border-white/10 p-2">
                            <HeroPortrait
                              hero={HERO_MAP[targetHeroForMut.templateId]}
                              awakened={targetHeroForMut.awakened}
                              mutation={mut.id}
                              size={46}
                            />
                            <div className="text-[11px] text-slate-200 leading-snug">
                              Prévia no seu herói <strong>{HERO_MAP[targetHeroForMut.templateId].name}</strong>
                            </div>
                          </div>
                        )}
                        <p className="text-slate-200 leading-relaxed">{mut.description}</p>
                      </div>

                      {isUnlocked ? (
                        <button
                          type="button"
                          disabled={!targetHeroForMut || isApplied}
                          onClick={() => {
                            if (!targetHeroForMut) return;
                            sfx.summon(true);
                            onApplyHeroMutation(targetHeroForMut.instanceId, mut.id);
                            setShopNotice(`Mutação ${mut.name} aplicada ao herói!`);
                          }}
                          className={`pixel-btn w-full py-2 text-xs font-pixel font-bold cursor-pointer disabled:opacity-60 ${
                            isApplied ? 'bg-emerald-400 text-slate-950' : 'bg-fuchsia-400 text-slate-950'
                          }`}
                        >
                          {isApplied ? 'Aplicada neste Herói ✓' : 'Colocar no Herói Selecionado'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => {
                            sfx.purchase();
                            onBuyHeroMutation(mut.id);
                            if (targetHeroForMut) onApplyHeroMutation(targetHeroForMut.instanceId, mut.id);
                            setShopNotice(`Você comprou a ${mut.name}!`);
                          }}
                          className={`pixel-btn w-full py-2 text-xs font-pixel font-bold cursor-pointer disabled:opacity-40 ${
                            mut.currency === 'gold'
                              ? 'bg-amber-400 text-slate-950'
                              : 'bg-sky-400 text-slate-950'
                          }`}
                        >
                          Comprar · {formatCompactNumber(mut.cost)} {mut.currency === 'gold' ? 'Ouro' : 'Gemas'}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Section 2: Purchasable Combat Abilities + Saitama Evolving Power */}
            <div className="pixel-panel p-5 space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-white/10 pb-3">
                <div>
                  <h2 className="font-pixel text-base sm:text-lg text-amber-300 flex items-center gap-2">
                    <Zap className="w-5 h-5 text-amber-300" />
                    Loja de Habilidades & Poder Evolutivo do Saitama
                  </h2>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Compre habilidades extras para equipar em qualquer herói. A <strong className="text-god-rainbow">Habilidade do Saitama</strong> evolui o dano +120% a cada soco na batalha!
                  </p>
                </div>

                {saveState.heroes.length > 0 && (
                  <label className="text-xs space-y-1 shrink-0 min-w-[220px]">
                    <span className="text-[10px] font-pixel text-sky-300 block">
                      Herói para Equipar Habilidade:
                    </span>
                    <select
                      value={targetHero?.instanceId || ''}
                      onChange={(e) => setTargetHeroIdForSkill(e.target.value)}
                      className="w-full bg-[#090D16] border border-sky-400/50 px-2.5 py-1.5 text-xs text-white"
                    >
                      {saveState.heroes.map((h) => {
                        const ht = HERO_MAP[h.templateId];
                        return (
                          <option key={h.instanceId} value={h.instanceId}>
                            {ht?.name || h.templateId} (Nv.{h.level})
                          </option>
                        );
                      })}
                    </select>
                  </label>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {SHOP_SKILLS.map((sk) => {
                  const rc = RARITY_COLORS[sk.rarity];
                  const isOwned = purchasedSkills.includes(sk.id);
                  const isEquipped = targetHero?.equippedSkillId === sk.id;
                  const canAfford =
                    sk.currency === 'gold'
                      ? saveState.resources.gold >= sk.price
                      : saveState.resources.gems >= sk.price;

                  return (
                    <div
                      key={sk.id}
                      className={`p-4 border-2 ${rc.border} ${rc.bg} ${rc.glow} flex flex-col justify-between gap-3`}
                    >
                      <div className="space-y-2 text-xs">
                        <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <RaritySymbolArt rarity={sk.rarity} size={18} />
                            <span className={`font-pixel text-xs ${rc.text} truncate`}>{sk.name}</span>
                          </div>
                          {sk.saitamaSignature && (
                            <span className="px-1.5 py-0.5 text-[9px] font-pixel bg-amber-300 text-slate-950 font-bold shrink-0">
                              SAITAMA
                            </span>
                          )}
                        </div>
                        <p className="text-slate-200 leading-relaxed">{sk.description}</p>
                        <div className="font-mono-num text-[11px] text-emerald-300 bg-black/50 border border-white/10 px-2.5 py-1.5 space-y-0.5">
                          <div>
                            +{sk.atkPct}% ATQ · +{sk.hpPct}% HP · +{sk.critBonus}% CRIT · +{sk.spdBonus} VEL
                          </div>
                          <div>
                            Dano em Luta: ×{sk.combatDmgMult.toFixed(2)}
                            {sk.evolvingPowerPctPerHit
                              ? ` · Evolui +${sk.evolvingPowerPctPerHit}%/soco`
                              : ''}
                          </div>
                        </div>
                      </div>

                      {isOwned ? (
                        <button
                          type="button"
                          disabled={!targetHero || isEquipped}
                          onClick={() => {
                            if (!targetHero) return;
                            sfx.upgrade();
                            onEquipHeroSkill(targetHero.instanceId, sk.id);
                            setShopNotice(`${sk.name} equipada em ${HERO_MAP[targetHero.templateId]?.name}!`);
                          }}
                          className={`pixel-btn w-full py-2 text-xs font-pixel font-bold cursor-pointer disabled:opacity-60 ${
                            isEquipped ? 'bg-emerald-400 text-slate-950' : 'bg-amber-400 text-slate-950'
                          }`}
                        >
                          {isEquipped ? 'Equipada neste Herói ✓' : 'Equipar no Herói'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => {
                            sfx.purchase();
                            onBuyShopSkill(sk.id);
                            if (targetHero) onEquipHeroSkill(targetHero.instanceId, sk.id);
                            setShopNotice(`Habilidade adquirida: ${sk.name}!`);
                          }}
                          className={`pixel-btn w-full py-2 text-xs font-pixel font-bold cursor-pointer disabled:opacity-40 ${
                            sk.currency === 'gold'
                              ? 'bg-amber-400 text-slate-950'
                              : 'bg-sky-400 text-slate-950'
                          }`}
                        >
                          Comprar · {formatCompactNumber(sk.price)} {sk.currency === 'gold' ? 'Ouro' : 'Gemas'}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        );
      })()}

      {/* ================= EVENTO DE 5 DIAS: FESTIVAL ESTELAR ================= */}
      {subTab === 'event' && (
        <div className="space-y-4">
          <div className="pixel-panel-gold p-4 sm:p-5 bg-gradient-to-r from-[#2D1446] via-[#1C1236] to-[#3B1242] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <CalendarClock className="w-5 h-5 text-fuchsia-300" />
                <h2 className="font-pixel text-base sm:text-lg text-amber-300">
                  {EVENT_CONFIG.name} · Evento de 5 Dias
                </h2>
              </div>
              <p className="text-xs text-slate-200">
                Novos Heróis Estelares chegaram! Use <strong className="text-fuchsia-300">Estrelas do Evento</strong> nas 2 Roletas Exclusivas (Heróis e Mascotes) ou na Loja antes que o relógio zere.
              </p>
            </div>

            <div className="bg-[#0B0914] border-2 border-fuchsia-400 px-4 py-2 text-center shrink-0">
              <div className="text-[10px] font-pixel text-fuchsia-300">TERMINA EM</div>
              <div className="font-mono-num text-sm sm:text-base font-bold text-amber-300">
                {eventCountdownLabel}
              </div>
            </div>
          </div>

          {/* 5 Novos Heróis Exclusivos do Evento */}
          <div className="pixel-panel p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
              <span className="font-pixel text-sm text-amber-300 flex items-center gap-2">
                <Crown className="w-4 h-4 text-amber-300" />
                Novos Heróis do Evento ({eventExclusiveHeroes.length} Lendas Estelares)
              </span>
              <span className="text-[11px] font-mono-num text-fuchsia-300">
                Suas Estrelas: <strong>{(saveState.resources.eventTokens || 0).toLocaleString('pt-BR')} ★</strong>
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
              {eventExclusiveHeroes.map((h) => {
                const rc = RARITY_COLORS[h.rarity];
                const elem = ELEMENT_INFO[h.element];
                const ownedCount = saveState.heroes.filter((x) => x.templateId === h.id).length;
                return (
                  <div
                    key={h.id}
                    className={`p-2.5 border-2 ${rc.border} ${rc.bg} flex flex-col items-center text-center gap-1.5`}
                  >
                    <div className="relative border border-amber-300/40 bg-[#090D16]">
                      <HeroPortrait hero={h} size={64} />
                      {ownedCount > 0 && (
                        <span className="absolute -top-1 -right-1 bg-emerald-400 text-slate-950 font-pixel text-[8px] px-1">
                          TENHO
                        </span>
                      )}
                    </div>
                    <div className={`font-pixel text-[11px] ${rc.text} truncate w-full`}>{h.name}</div>
                    <div className="text-[10px] font-mono-num text-slate-300">
                      {rc.label} · <span className={elem.color}>{elem.label}</span>
                    </div>
                    <div className="text-[9px] text-sky-200 truncate w-full">{h.skill.name}</div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 2 Roletas Exclusivas do Evento: Heróis do Evento & Mascotes do Evento */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Roleta de Heróis do Evento */}
            <div className="pixel-panel p-4 sm:p-5 flex flex-col items-center justify-between gap-4 border-amber-400/70">
              <div className="text-center space-y-1">
                <div className="font-pixel text-sm sm:text-base text-amber-300 flex items-center justify-center gap-2">
                  <Disc className="w-4 h-4" />
                  Roleta de Heróis do Evento
                </div>
                <p className="text-[11px] text-slate-300">
                  Altíssima chance de sortear os 5 Heróis Exclusivos (Imperatriz Astral, Ronin Estelar, Valquíria Cometa...).
                </p>
              </div>

              <PixelRouletteWheel
                wedges={EVENT_HERO_WEDGES}
                rotationDeg={evHeroAngle}
                spinning={heroSpinning}
              />

              <div className="w-full space-y-2.5">
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    onClick={() => triggerEventHeroSpin(1)}
                    disabled={eventEnded || heroSpinning || (saveState.resources.eventTokens || 0) < EVENT_HERO_SPIN_COST_1}
                    className="pixel-btn px-4 py-2 text-xs font-pixel bg-fuchsia-400 text-slate-950 font-bold disabled:opacity-40 cursor-pointer"
                  >
                    Girar 1x ({EVENT_HERO_SPIN_COST_1} ★)
                  </button>
                  <button
                    onClick={() => triggerEventHeroSpin(5)}
                    disabled={eventEnded || heroSpinning || (saveState.resources.eventTokens || 0) < EVENT_HERO_SPIN_COST_5}
                    className="pixel-btn px-4 py-2 text-xs font-pixel bg-amber-400 text-slate-950 font-bold disabled:opacity-40 cursor-pointer"
                  >
                    Girar 5x ({EVENT_HERO_SPIN_COST_5} ★)
                  </button>
                </div>
                <div className="bg-[#0B0E18] border border-amber-400/25 p-2 text-[10px] font-mono-num text-center text-slate-300">
                  <span className="text-god-rainbow font-bold">1★ DEUS {(0.0000001 * luckMult).toFixed(7)}% (1 em 1 Bi)</span> · Divino {Math.min(5.5, 0.45 * luckMult).toFixed(2)}% · Secreto {Math.min(13, 1.45 * luckMult).toFixed(2)}% · Mítico {Math.min(26, 6.2 * Math.min(2.0, luckMult)).toFixed(1)}%
                </div>
              </div>
            </div>

            {/* Roleta de Mascotes do Evento */}
            <div className="pixel-panel p-4 sm:p-5 flex flex-col items-center justify-between gap-4 border-emerald-400/70">
              <div className="text-center space-y-1">
                <div className="font-pixel text-sm sm:text-base text-emerald-300 flex items-center justify-center gap-2">
                  <Sparkles className="w-4 h-4" />
                  Roleta de Mascotes do Evento
                </div>
                <p className="text-[11px] text-slate-300">
                  Focada em Fênix Celestial, Kitsune Astral, Slime Estelar e Dragão do Vazio com chance extra de Shiny!
                </p>
              </div>

              <PixelRouletteWheel
                wedges={EVENT_PET_WEDGES}
                rotationDeg={evPetAngle}
                spinning={petSpinning}
              />

              <div className="w-full space-y-2.5">
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    onClick={() => triggerEventPetSpin(1)}
                    disabled={eventEnded || petSpinning || (saveState.resources.eventTokens || 0) < EVENT_PET_SPIN_COST_1}
                    className="pixel-btn px-4 py-2 text-xs font-pixel bg-emerald-400 text-slate-950 font-bold disabled:opacity-40 cursor-pointer"
                  >
                    Girar 1x ({EVENT_PET_SPIN_COST_1} ★)
                  </button>
                  <button
                    onClick={() => triggerEventPetSpin(5)}
                    disabled={eventEnded || petSpinning || (saveState.resources.eventTokens || 0) < EVENT_PET_SPIN_COST_5}
                    className="pixel-btn px-4 py-2 text-xs font-pixel bg-sky-400 text-slate-950 font-bold disabled:opacity-40 cursor-pointer"
                  >
                    Girar 5x ({EVENT_PET_SPIN_COST_5} ★)
                  </button>
                </div>
                <div className="bg-[#0B0E18] border border-emerald-400/25 p-2 text-[10px] font-mono-num text-center text-slate-300">
                  <span className="text-god-rainbow font-bold">Saitama Pet (1★ DEUS) {(0.0000001 * luckMult).toFixed(7)}%</span> · Exclusivos 72% · Shiny {Math.min(45, 12 * luckMult).toFixed(1)}%
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Event Missions */}
            <div className="pixel-panel p-4 space-y-3">
              <div className="font-pixel text-sm text-amber-300 border-b border-white/10 pb-2">
                Missões do Evento (5 Dias)
              </div>
              <div className="space-y-2.5">
                {EVENT_MISSIONS.map((m) => {
                  const claimed = (saveState.progress.claimedEventMissions || []).includes(m.id);
                  const current =
                    m.metric === 'alwaysReady' ? 1 : saveState.progress.stats[m.metric] || 0;
                  const ready = !eventEnded && current >= m.target && !claimed;

                  return (
                    <div
                      key={m.id}
                      className={`p-3 border-2 flex items-center justify-between gap-3 ${
                        claimed
                          ? 'bg-[#101521] border-emerald-700/60 opacity-65'
                          : ready
                            ? 'bg-[#211A3A] border-fuchsia-400'
                            : 'bg-[#13192B] border-[#26304A]'
                      }`}
                    >
                      <div className="text-xs space-y-1 min-w-0">
                        <div className="font-pixel text-white">{m.title}</div>
                        <div className="text-slate-300">{m.description}</div>
                        <div className="font-mono-num text-[11px] text-fuchsia-300">
                          {Math.min(current, m.target)}/{m.target} · +{m.rewardEventTokens} Estrelas · +{m.rewardGems.toLocaleString('pt-BR')} Gemas · +{m.rewardPetTickets}P/{m.rewardHeroTickets}H Tickets
                          {m.rewardPetTemplateId ? ` + Pet ${PET_MAP[m.rewardPetTemplateId]?.name}` : ''}
                        </div>
                      </div>
                      <button
                        disabled={!ready}
                        onClick={() => {
                          sfx.victory();
                          onClaimEventMission(m.id);
                          setShopNotice(`Recompensa do Evento resgatada: ${m.title}!`);
                        }}
                        className="pixel-btn px-3 py-1.5 text-xs font-pixel bg-fuchsia-400 text-slate-950 font-bold disabled:opacity-40 cursor-pointer shrink-0"
                      >
                        {claimed ? 'Resgatado' : 'Resgatar'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Event Exclusive Hero & Pet Shop */}
            <div className="pixel-panel p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-white/10 pb-2">
                <span className="font-pixel text-sm text-emerald-300">Loja Exclusiva do Evento</span>
                <span className="font-mono-num text-xs text-fuchsia-300">
                  Suas Estrelas: <strong>{saveState.resources.eventTokens || 0}</strong>
                </span>
              </div>

              <div className="space-y-2.5">
                {EVENT_SHOP_ITEMS.map((item) => {
                  const pt = item.petTemplateId ? PET_MAP[item.petTemplateId] : null;
                  const ht = item.heroTemplateId ? HERO_MAP[item.heroTemplateId] : null;
                  const ct = item.crestTemplateId ? CREST_MAP[item.crestTemplateId] : null;
                  const rc = pt
                    ? RARITY_COLORS[pt.rarity]
                    : ht
                      ? RARITY_COLORS[ht.rarity]
                      : ct
                        ? RARITY_COLORS[ct.rarity]
                        : null;
                  const canBuy = !eventEnded && (saveState.resources.eventTokens || 0) >= item.costEventTokens;

                  return (
                    <div
                      key={item.id}
                      className={`p-3 border-2 flex items-center justify-between gap-3 ${
                        rc ? `${rc.border} ${rc.bg}` : 'border-[#344166] bg-[#13192B]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {ht ? (
                          <div className="p-0.5 bg-[#090D16] border border-amber-300/40 shrink-0">
                            <HeroPortrait hero={ht} size={46} />
                          </div>
                        ) : pt ? (
                          <div className="p-1.5 bg-[#090D16] border border-white/15 shrink-0">
                            <PetPixelSprite
                              species={pt.species}
                              primaryColor={pt.primaryColor}
                              secondaryColor={pt.secondaryColor}
                              shiny={item.shiny}
                              size={42}
                            />
                          </div>
                        ) : (
                          <PixelItemImage
                            kind={(item.visualKind as PixelItemKind) || (ct ? 'divine_symbol' : 'tickets')}
                            rarity={ct ? ct.rarity : 'Epic'}
                            imageUrl={item.imageUrl || ct?.imageUrl}
                            alt={item.name}
                            size={46}
                          />
                        )}
                        <div className="text-xs space-y-0.5 min-w-0">
                          <div className={`font-pixel ${rc ? rc.text : 'text-amber-300'}`}>
                            {item.name}
                          </div>
                          <div className="text-slate-200 text-[11px]">{item.description}</div>
                        </div>
                      </div>

                      <button
                        disabled={!canBuy}
                        onClick={() => {
                          sfx.purchase();
                          onBuyEventItem(item);
                          setShopNotice(`Item do Evento obtido: ${item.name}!`);
                        }}
                        className="pixel-btn px-3 py-1.5 text-xs font-pixel bg-amber-400 text-slate-950 font-bold disabled:opacity-40 cursor-pointer shrink-0"
                      >
                        {item.costEventTokens} ★
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= DRAMATIC COVER REVEAL POPUP FOR HERO SPIN ================= */}
      {heroRevealOpen && spotlightHeroTpl && spotlightHeroPrize && (
        <div
          className="fixed inset-0 z-[70] bg-black/80 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setHeroRevealOpen(false)}
        >
          <div
            className="pixel-panel animate-roulette-pop w-full max-w-md border-2 border-amber-400 p-5 space-y-4 shadow-[0_0_40px_rgba(250,204,21,0.35)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/15 pb-2">
              <div className="font-pixel text-sm text-amber-300 flex items-center gap-2">
                <Sparkles className="w-4 h-4" /> HERÓI CONQUISTADO NA ROLETA!
              </div>
              <button
                onClick={() => setHeroRevealOpen(false)}
                aria-label="Fechar revelação"
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <HeroCoverCard
              hero={spotlightHeroTpl}
              rarityLabel={RARITY_COLORS[spotlightHeroPrize.rarity].label}
              rarityTextClass={RARITY_COLORS[spotlightHeroPrize.rarity].text}
              rarityBorderClass={RARITY_COLORS[spotlightHeroPrize.rarity].border}
              rarityGlowClass={RARITY_COLORS[spotlightHeroPrize.rarity].glow}
              badgeText={spotlightHeroPrize.isNew ? 'NOVO!' : '+15 FRAGMENTOS'}
              size="lg"
            />

            <p className="text-xs text-slate-300 text-center leading-relaxed">
              {spotlightHeroTpl.skill.description}
            </p>

            <div className="flex gap-2">
              <button
                onClick={() => {
                  sfx.upgrade();
                  onQuickEquipHero(spotlightHeroPrize.instanceId);
                  setHeroRevealOpen(false);
                }}
                className="pixel-btn flex-1 py-2.5 text-xs font-pixel bg-emerald-400 text-slate-950 font-bold cursor-pointer"
              >
                {saveState.squad.includes(spotlightHeroPrize.instanceId)
                  ? 'Na Equipe ✓'
                  : 'Colocar na Equipe'}
              </button>
              <button
                onClick={() => {
                  sfx.click();
                  setHeroRevealOpen(false);
                }}
                className="pixel-btn flex-1 py-2.5 text-xs font-pixel bg-amber-400 text-slate-950 font-bold cursor-pointer"
              >
                Continuar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= DRAMATIC COVER REVEAL POPUP FOR PET SPIN ================= */}
      {petRevealOpen && spotlightPetTpl && spotlightPetPrize && (
        <div
          className="fixed inset-0 z-[70] bg-black/80 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setPetRevealOpen(false)}
        >
          <div
            className="pixel-panel animate-roulette-pop w-full max-w-sm border-2 border-emerald-400 p-5 space-y-4 shadow-[0_0_40px_rgba(16,185,129,0.3)] text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/15 pb-2">
              <div className="font-pixel text-sm text-emerald-300 flex items-center gap-2">
                <Sparkles className="w-4 h-4" /> MASCOTE CONQUISTADO!
              </div>
              <button
                onClick={() => setPetRevealOpen(false)}
                aria-label="Fechar revelação de mascote"
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div
              className={`p-5 border-2 ${RARITY_COLORS[spotlightPetTpl.rarity].border} ${RARITY_COLORS[spotlightPetTpl.rarity].bg} flex flex-col items-center gap-2`}
            >
              <PetPixelSprite
                species={spotlightPetTpl.species}
                primaryColor={spotlightPetTpl.primaryColor}
                secondaryColor={spotlightPetTpl.secondaryColor}
                shiny={spotlightPetPrize.shiny}
                size={96}
              />
              <div className={`text-xs font-mono-num ${RARITY_COLORS[spotlightPetTpl.rarity].text}`}>
                {RARITY_COLORS[spotlightPetTpl.rarity].label} · {spotlightPetTpl.category}
              </div>
              <div className="font-pixel text-base text-white">
                {spotlightPetPrize.shiny ? '★ SHINY ' : ''}
                {spotlightPetTpl.name}
              </div>
              <div className="text-[11px] font-mono-num text-emerald-300">
                +{spotlightPetTpl.atkPct}% ATQ · +{spotlightPetTpl.hpPct}% HP · +{spotlightPetTpl.spdFlat} VEL
              </div>
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => {
                  sfx.upgrade();
                  onEquipPet(spotlightPetPrize.instanceId);
                  setPetRevealOpen(false);
                }}
                className="pixel-btn flex-1 py-2.5 text-xs font-pixel bg-amber-400 text-slate-950 font-bold cursor-pointer"
              >
                {saveState.equippedPetId === spotlightPetPrize.instanceId
                  ? 'Equipado ✓'
                  : 'Equipar Mascote'}
              </button>
              <button
                onClick={() => {
                  sfx.click();
                  setPetRevealOpen(false);
                }}
                className="pixel-btn flex-1 py-2.5 text-xs font-pixel bg-emerald-400 text-slate-950 font-bold cursor-pointer"
              >
                Continuar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

interface PixelRouletteWheelProps {
  wedges: { label: string; rarity: Rarity; color: string }[];
  rotationDeg: number;
  spinning?: boolean;
}

const PixelRouletteWheel: React.FC<PixelRouletteWheelProps> = ({
  wedges,
  rotationDeg,
  spinning = false,
}) => {
  const step = 360 / wedges.length;
  const gradientStops = wedges
    .map((w, i) => `${w.color} ${i * step}deg ${(i + 1) * step}deg`)
    .join(', ');

  return (
    <div className="relative w-60 h-60 sm:w-68 sm:h-68 flex items-center justify-center">
      {/* Top Pointer Needle with Tick Bounce */}
      <div
        className={`absolute -top-3 left-1/2 -translate-x-1/2 z-20 w-0 h-0 border-l-[12px] border-l-transparent border-r-[12px] border-r-transparent border-t-[22px] border-t-amber-300 drop-shadow-[0_3px_2px_rgba(0,0,0,0.95)] ${
          spinning ? 'animate-needle-tick' : ''
        }`}
        aria-hidden="true"
      />

      {/* Outer Decorative Rim Studs */}
      <div
        className={`absolute inset-0 rounded-full border-4 border-amber-300/70 pointer-events-none ${
          spinning ? 'animate-roulette-glow' : ''
        }`}
      />

      {/* Spinning Wheel */}
      <div
        className="w-full h-full rounded-full border-4 border-amber-400 shadow-[0_0_24px_rgba(245,158,11,0.35)] relative overflow-hidden"
        style={{
          background: `conic-gradient(${gradientStops})`,
          transform: `rotate(${rotationDeg}deg)`,
          transition: 'transform 1850ms cubic-bezier(0.12, 0.92, 0.2, 1)',
        }}
      >
        {wedges.map((w, idx) => {
          const midAngle = idx * step + step / 2;
          return (
            <div
              key={idx}
              className="absolute inset-0 flex items-start justify-center pt-4 pointer-events-none"
              style={{ transform: `rotate(${midAngle}deg)` }}
            >
              <span className="text-[9px] font-pixel text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] bg-black/60 px-1.5 py-0.5 border border-white/20">
                {w.label}
              </span>
            </div>
          );
        })}

        {/* Center Hub */}
        <div className="absolute inset-0 m-auto w-16 h-16 rounded-full bg-gradient-to-b from-[#1F2742] to-[#0D111E] border-4 border-amber-300 flex items-center justify-center shadow-[0_0_12px_rgba(0,0,0,0.9)]">
          <span className="font-pixel text-[10px] text-amber-300">
            {spinning ? '...' : 'GIRAR'}
          </span>
        </div>
      </div>
    </div>
  );
};
