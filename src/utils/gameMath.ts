import { HERO_MAP, HERO_TEMPLATES } from '../data/heroes';
import {
  CREST_MAP,
  CREST_TEMPLATES,
  EVENT_CONFIG,
  GEAR_MAP,
  HERO_MUTATION_MAP,
  PET_MAP,
  PET_TEMPLATES,
  SHOP_SKILL_MAP,
  TEAM_UP_BONUSES,
} from '../data/worldsAndSystems';
import {
  ElementType,
  GearGrade,
  HeroMutation,
  OwnedCrest,
  OwnedGear,
  OwnedHero,
  OwnedPet,
  Rarity,
  SaveState,
  TeamUpBonus,
} from '../types/game';

const STORAGE_KEY = 'anime_pixel_legends_save_v3';

export const STORY_STAGES_PER_MAP = 50;
export const MAX_INFINITE_WAVE = 1000;
export const MAX_RAID_STAGE = 1000;

export const MAX_SQUAD_SLOTS = 6;
export const SQUAD_SLOT_COSTS: Record<number, { gems: number; label: string }> = {
  4: { gems: 15000, label: '5º Slot de Herói' },
  5: { gems: 45000, label: '6º Slot de Herói' },
};

export const HERO_SPIN_COST_1 = 200;
export const HERO_SPIN_COST_5 = 900;
export const PET_SPIN_COST_1 = 150;
export const PET_SPIN_COST_5 = 680;
export const EVENT_HERO_SPIN_COST_1 = 100;
export const EVENT_HERO_SPIN_COST_5 = 450;
export const EVENT_PET_SPIN_COST_1 = 80;
export const EVENT_PET_SPIN_COST_5 = 360;

export const MAX_LUCK_LEVEL = 8;
export const LUCK_UPGRADE_COSTS: { level: number; gems: number; bonusLabel: string; mult: number }[] = [
  { level: 1, gems: 25000, bonusLabel: '+35% Sorte', mult: 1.35 },
  { level: 2, gems: 65000, bonusLabel: '+75% Sorte', mult: 1.75 },
  { level: 3, gems: 150000, bonusLabel: '+125% Sorte', mult: 2.25 },
  { level: 4, gems: 350000, bonusLabel: '+190% Sorte', mult: 2.9 },
  { level: 5, gems: 750000, bonusLabel: '+275% Sorte', mult: 3.75 },
  { level: 6, gems: 1600000, bonusLabel: '+380% Sorte', mult: 4.8 },
  { level: 7, gems: 3800000, bonusLabel: '+500% Sorte', mult: 6.0 },
  { level: 8, gems: 9000000, bonusLabel: '+650% Sorte', mult: 7.5 },
];

export function getLuckMultiplier(luckLevel = 0): number {
  const clamped = Math.max(0, Math.min(MAX_LUCK_LEVEL, Math.floor(luckLevel)));
  if (clamped === 0) return 1.0;
  return LUCK_UPGRADE_COSTS[clamped - 1]?.mult ?? 1.0;
}

export function formatCompactNumber(value: number): string {
  if (!Number.isFinite(value)) return '∞';
  const n = Math.round(value);
  const abs = Math.abs(n);
  if (abs >= 1e33) return `${(n / 1e33).toFixed(2).replace('.', ',')} Dc`;
  if (abs >= 1e30) return `${(n / 1e30).toFixed(2).replace('.', ',')} No`;
  if (abs >= 1e27) return `${(n / 1e27).toFixed(2).replace('.', ',')} Oc`;
  if (abs >= 1e24) return `${(n / 1e24).toFixed(2).replace('.', ',')} Sp`;
  if (abs >= 1e21) return `${(n / 1e21).toFixed(2).replace('.', ',')} Sx`;
  if (abs >= 1e18) return `${(n / 1e18).toFixed(2).replace('.', ',')} Qi`;
  if (abs >= 1e15) return `${(n / 1e15).toFixed(2).replace('.', ',')} Qa`;
  if (abs >= 1e12) return `${(n / 1e12).toFixed(2).replace('.', ',')} Tri`;
  if (abs >= 1e9) return `${(n / 1e9).toFixed(2).replace('.', ',')} Bi`;
  if (abs >= 1e6) return `${(n / 1e6).toFixed(2).replace('.', ',')} Mi`;
  if (abs >= 100_000) return `${(n / 1e3).toFixed(1).replace('.', ',')}K`;
  return n.toLocaleString('pt-BR');
}

export function calcStageScaling(stageZeroBased: number): number {
  const clamped = Math.max(0, Math.min(1150, stageZeroBased));
  return Math.pow(1.026, clamped);
}

export const SAIYAN_STAGES: { stage: number; name: string; mult: number; costGems: number }[] = [
  { stage: 0, name: 'Modo Sério Base', mult: 1.0, costGems: 0 },
  { stage: 1, name: 'Modo Saiyajin I', mult: 1.8, costGems: 8000 },
  { stage: 2, name: 'Super Saiyajin II', mult: 3.2, costGems: 25000 },
  { stage: 3, name: 'Saiyajin Deus', mult: 6.0, costGems: 75000 },
  { stage: 4, name: 'Saiyajin Colorido Infinito', mult: 12.5, costGems: 200000 },
];

export function getEffectiveSaiyanStage(owned: OwnedHero): number {
  const manual = Math.max(0, Math.min(4, owned.saiyanStage || 0));
  if (owned.templateId === 'saitama_serious') {
    const autoFromLevel = Math.min(4, Math.floor(Math.max(0, owned.level - 1) / 25));
    return Math.max(manual, autoFromLevel);
  }
  return manual;
}

export function getHeroMutationMultiplier(mutation?: HeroMutation): number {
  if (!mutation || mutation === 'none') return 1.0;
  return HERO_MUTATION_MAP[mutation]?.dmgMultiplier ?? 1.0;
}

const HERO_SELL_BASE: Record<Rarity, number> = {
  Uncommon: 350,
  Rare: 850,
  Epic: 2200,
  Legendary: 6500,
  Mythic: 18000,
  Secret: 55000,
  Divine: 160000,
  God: 1000000,
};

export function getHeroSellValue(owned: OwnedHero): number {
  const tpl = HERO_MAP[owned.templateId];
  const rarity: Rarity = tpl?.rarity || 'Uncommon';
  const base = HERO_SELL_BASE[rarity] || 350;
  const lvlMult = 1 + Math.max(0, owned.level - 1) * 0.22;
  const awakenMult = owned.awakened ? 1.45 : 1.0;
  const bondMult = 1 + Math.max(0, owned.bondLevel - 1) * 0.12;
  const mutMult = owned.mutation && owned.mutation !== 'none' ? 1.5 : 1.0;
  return Math.max(250, Math.round(base * lvlMult * awakenMult * bondMult * mutMult));
}

export const RARITY_COLORS: Record<
  Rarity,
  { text: string; border: string; bg: string; glow: string; label: string }
> = {
  Uncommon: {
    text: 'text-emerald-300',
    border: 'border-emerald-500/60',
    bg: 'bg-emerald-950/55',
    glow: '',
    label: 'Incomum 2★',
  },
  Rare: {
    text: 'text-sky-300',
    border: 'border-sky-500/60',
    bg: 'bg-sky-950/60',
    glow: '',
    label: 'Raro 3★',
  },
  Epic: {
    text: 'text-purple-300',
    border: 'border-purple-500/70',
    bg: 'bg-purple-950/60',
    glow: '',
    label: 'Épico 4★',
  },
  Legendary: {
    text: 'text-amber-300',
    border: 'border-amber-400/80',
    bg: 'bg-amber-950/50',
    glow: '',
    label: 'Lendário 5★',
  },
  Mythic: {
    text: 'text-rose-300',
    border: 'border-rose-500',
    bg: 'bg-rose-950/55',
    glow: 'shadow-[0_0_12px_rgba(244,63,94,0.28)]',
    label: 'Mítico 6★',
  },
  Secret: {
    text: 'text-cyan-200',
    border: 'border-cyan-400',
    bg: 'bg-cyan-950/60',
    glow: 'shadow-[0_0_16px_rgba(34,211,238,0.35)]',
    label: 'Secreto 8★',
  },
  Divine: {
    text: 'text-yellow-200',
    border: 'border-yellow-300',
    bg: 'bg-yellow-950/60',
    glow: 'shadow-[0_0_20px_rgba(253,224,71,0.45)]',
    label: 'Divino 9★',
  },
  God: {
    text: 'text-god-rainbow font-bold',
    border: 'border-god-rainbow',
    bg: 'bg-god-rainbow',
    glow: 'shadow-god-rainbow',
    label: '1★ DEUS (250★)',
  },
};

export const ELEMENT_INFO: Record<
  ElementType,
  { label: string; color: string; bg: string; beats: ElementType | null }
> = {
  Fire: { label: 'Fogo', color: 'text-orange-400', bg: 'bg-orange-500/15', beats: 'Nature' },
  Nature: { label: 'Natureza', color: 'text-emerald-400', bg: 'bg-emerald-500/15', beats: 'Water' },
  Water: { label: 'Água', color: 'text-sky-400', bg: 'bg-sky-500/15', beats: 'Fire' },
  Light: { label: 'Luz', color: 'text-yellow-300', bg: 'bg-yellow-500/15', beats: 'Dark' },
  Dark: { label: 'Trevas', color: 'text-violet-400', bg: 'bg-violet-500/15', beats: 'Light' },
};

export function getElementMultiplier(attacker: ElementType, defender: ElementType): number {
  if (ELEMENT_INFO[attacker].beats === defender) return 1.35;
  if (ELEMENT_INFO[defender].beats === attacker) return 0.78;
  return 1.0;
}

export function uid(prefix = 'id'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}_${Date.now().toString(36)}`;
}

export function getGradeFromRoll(rollPct: number): GearGrade {
  if (rollPct >= 98) return 'X';
  if (rollPct >= 90) return 'S';
  if (rollPct >= 70) return 'A';
  if (rollPct >= 45) return 'B';
  if (rollPct >= 25) return 'C';
  return 'D';
}

export function rollGearStats(): { grade: GearGrade; rollPct: number } {
  const r = Math.random();
  let rollPct: number;
  if (r < 0.03) rollPct = 98 + Math.floor(Math.random() * 3); // X
  else if (r < 0.14) rollPct = 90 + Math.floor(Math.random() * 8); // S
  else if (r < 0.36) rollPct = 70 + Math.floor(Math.random() * 20); // A
  else if (r < 0.65) rollPct = 45 + Math.floor(Math.random() * 25); // B
  else if (r < 0.85) rollPct = 25 + Math.floor(Math.random() * 20); // C
  else rollPct = 10 + Math.floor(Math.random() * 15); // D

  return { grade: getGradeFromRoll(rollPct), rollPct };
}

export function getGearComputedBonuses(gear: OwnedGear) {
  const tpl = GEAR_MAP[gear.templateId];
  if (!tpl) return { hp: 0, atk: 0, def: 0, crit: 0, spd: 0 };
  const rollMult = 0.55 + (gear.rollPct / 100) * 0.65;
  const upgradeMult = 1 + gear.upgradeLevel * 0.12;
  const mult = rollMult * upgradeMult;
  return {
    hp: Math.round(tpl.hpBonus * mult),
    atk: Math.round(tpl.atkBonus * mult),
    def: Math.round(tpl.defBonus * mult),
    crit: Math.round(tpl.critBonus * (0.7 + (gear.rollPct / 100) * 0.4) * (1 + gear.upgradeLevel * 0.04)),
    spd: Math.round(tpl.spdBonus * (0.75 + (gear.rollPct / 100) * 0.35)),
  };
}

export function getActiveTeamUps(squad: (string | null)[], heroes: OwnedHero[]): TeamUpBonus[] {
  const tagCounts: Record<string, number> = {};
  squad.forEach((instId) => {
    if (!instId) return;
    const owned = heroes.find((h) => h.instanceId === instId);
    if (!owned) return;
    const tpl = HERO_MAP[owned.templateId];
    if (!tpl) return;
    tpl.teamUpTags.forEach((tag) => {
      tagCounts[tag] = (tagCounts[tag] || 0) + 1;
    });
  });

  return TEAM_UP_BONUSES.filter((b) => (tagCounts[b.tag] || 0) >= b.requiredCount);
}

export interface ComputedHeroStats {
  hp: number;
  atk: number;
  def: number;
  spd: number;
  crit: number;
  power: number;
}

export function computeHeroStats(
  owned: OwnedHero,
  gearInventory: OwnedGear[],
  crestInventory: OwnedCrest[],
  equippedPet: OwnedPet | null,
  activeTeamUps: TeamUpBonus[],
  gearById?: Map<string, OwnedGear>,
  crestById?: Map<string, OwnedCrest>
): ComputedHeroStats {
  const tpl = HERO_MAP[owned.templateId];
  if (!tpl) {
    return { hp: 500, atk: 100, def: 50, spd: 100, crit: 10, power: 1000 };
  }

  const lvlMult = 1 + (owned.level - 1) * 0.065;
  const awakenMult = owned.awakened ? 1.38 : 1.0;
  const bondMult = 1 + (owned.bondLevel - 1) * 0.04;
  const saiyanStage = getEffectiveSaiyanStage(owned);
  const saiyanMult = SAIYAN_STAGES[saiyanStage]?.mult ?? 1.0;
  const baseScale = lvlMult * awakenMult * bondMult;

  let hp = tpl.baseHp * baseScale * (saiyanStage > 0 ? 1 + saiyanStage * 0.35 : 1);
  let atk = tpl.baseAtk * baseScale * saiyanMult;
  let def = tpl.baseDef * baseScale * (saiyanStage > 0 ? 1 + saiyanStage * 0.25 : 1);
  let spd = tpl.baseSpd + (owned.awakened ? 8 : 0) + saiyanStage * 10;
  let crit = tpl.baseCrit + (owned.awakened ? 4 : 0) + saiyanStage * 5;

  // Gear (O(1) lookup via Map when provided)
  const gearIds = [owned.weaponGearId, owned.relicGearId];
  for (let i = 0; i < gearIds.length; i++) {
    const gid = gearIds[i];
    if (!gid) continue;
    const gear = gearById ? gearById.get(gid) : gearInventory.find((g) => g.instanceId === gid);
    if (!gear) continue;
    const bonus = getGearComputedBonuses(gear);
    hp += bonus.hp;
    atk += bonus.atk;
    def += bonus.def;
    spd += bonus.spd;
    crit += bonus.crit;
  }

  // Crest (O(1) lookup via Map when provided)
  if (owned.crestId) {
    const crestInst = crestById
      ? crestById.get(owned.crestId)
      : crestInventory.find((c) => c.instanceId === owned.crestId);
    const crestTpl = crestInst ? CREST_MAP[crestInst.templateId] : null;
    if (crestTpl) {
      hp *= 1 + crestTpl.hpPct / 100;
      atk *= 1 + crestTpl.atkPct / 100;
      def *= 1 + crestTpl.defPct / 100;
      crit += crestTpl.critPct;
      spd += crestTpl.spdFlat;
    }
  }

  // Purchased & Equipped Combat Skill
  if (owned.equippedSkillId) {
    const sk = SHOP_SKILL_MAP[owned.equippedSkillId];
    if (sk) {
      hp *= 1 + sk.hpPct / 100;
      atk *= 1 + sk.atkPct / 100;
      crit += sk.critBonus;
      spd += sk.spdBonus;
    }
  }

  // Pet (sem mutação — mutações agora pertencem aos Heróis!)
  if (equippedPet) {
    const petTpl = PET_MAP[equippedPet.templateId];
    if (petTpl) {
      const shinyMult = equippedPet.shiny ? 1.25 : 1.0;
      const evoStage = equippedPet.evolutionStage || 1;
      const evoMult = evoStage === 3 ? 2.0 : evoStage === 2 ? 1.45 : 1.0;
      const lvlBonus = 1 + (equippedPet.level - 1) * 0.06;
      hp *= 1 + (petTpl.hpPct * shinyMult * evoMult * lvlBonus) / 100;
      atk *= 1 + (petTpl.atkPct * shinyMult * evoMult * lvlBonus) / 100;
      spd += Math.round(petTpl.spdFlat * shinyMult * evoMult);
    }
  }

  // Hero Mutation (Colorido / Ouro / Saiyajin multiplica o poder do Herói!)
  const heroMutMult = getHeroMutationMultiplier(owned.mutation);
  if (heroMutMult > 1) {
    atk *= heroMutMult;
    hp *= 1 + (heroMutMult - 1) * 0.55;
    spd += Math.round(Math.min(45, (heroMutMult - 1) * 2.5));
  }

  // Team-ups
  activeTeamUps.forEach((tu) => {
    hp *= 1 + tu.hpPct / 100;
    atk *= 1 + tu.atkPct / 100;
    spd += tu.spdFlat;
  });

  if (owned.customAtkBonus && owned.customAtkBonus > 0) {
    atk += owned.customAtkBonus;
  }

  const finalHp = Math.round(hp);
  const finalAtk = Math.round(atk);
  const finalDef = Math.round(def);
  const finalSpd = Math.round(spd);
  const finalCrit = Math.min(95, Math.round(crit));
  const power = Math.round(finalHp * 0.65 + finalAtk * 3.8 + finalDef * 2.2 + finalSpd * 3 + finalCrit * 18);

  return { hp: finalHp, atk: finalAtk, def: finalDef, spd: finalSpd, crit: finalCrit, power };
}

export function getSquadPower(state: SaveState): number {
  const activeTeamUps = getActiveTeamUps(state.squad, state.heroes);
  const pet = state.equippedPetId ? state.pets.find((p) => p.instanceId === state.equippedPetId) || null : null;
  const heroById = new Map(state.heroes.map((h) => [h.instanceId, h]));
  const gearById = new Map(state.gearInventory.map((g) => [g.instanceId, g]));
  const crestById = new Map(state.crestInventory.map((c) => [c.instanceId, c]));
  let total = 0;
  for (let i = 0; i < state.squad.length; i++) {
    const instId = state.squad[i];
    if (!instId) continue;
    const h = heroById.get(instId);
    if (!h) continue;
    total += computeHeroStats(h, state.gearInventory, state.crestInventory, pet, activeTeamUps, gearById, crestById).power;
  }
  return total;
}

export function rollSummonHero(
  pityLeg: number,
  pityMythic: number,
  pitySecret: number,
  featuredRateUpId?: string,
  luckLevel = 0
): { templateId: string; rarity: Rarity; resetLeg: boolean; resetMythic: boolean; resetSecret: boolean } {
  let rarity: Rarity;
  let resetLeg = false;
  let resetMythic = false;
  let resetSecret = false;
  const luckMult = getLuckMultiplier(luckLevel);

  if (pitySecret >= 299) {
    rarity = Math.random() < Math.min(0.28, 0.14 * Math.sqrt(luckMult)) ? 'Divine' : 'Secret';
    resetSecret = true;
    resetMythic = true;
    resetLeg = true;
  } else if (pityMythic >= 119) {
    rarity = 'Mythic';
    resetMythic = true;
    resetLeg = true;
  } else if (pityLeg >= 49) {
    rarity = 'Legendary';
    resetLeg = true;
  } else {
    // Deus (Saitama Modo Sério · 250★ = 1★ DEUS): 1 em 1.000.000.000 (0,0000001% base), sem garantia no Pity normal!
    const godRate = 0.0000001 * luckMult;
    const divineRate = 0.028 * luckMult;
    const secretRate = 0.095 * luckMult;
    const mythicRate = 0.42 * luckMult;
    const legRate = 1.65 * luckMult;
    const epicRate = 5.4 * Math.min(2.2, 1 + (luckMult - 1) * 0.4);
    const rareRate = 17.5;

    const r = Math.random() * 100;
    if (r < godRate) {
      rarity = 'God';
      resetSecret = true;
      resetMythic = true;
      resetLeg = true;
    } else if (r < godRate + divineRate) {
      rarity = 'Divine';
      resetSecret = true;
      resetMythic = true;
      resetLeg = true;
    } else if (r < godRate + divineRate + secretRate) {
      rarity = 'Secret';
      resetSecret = true;
      resetMythic = true;
      resetLeg = true;
    } else if (r < godRate + divineRate + secretRate + mythicRate) {
      rarity = 'Mythic';
      resetMythic = true;
      resetLeg = true;
    } else if (r < godRate + divineRate + secretRate + mythicRate + legRate) {
      rarity = 'Legendary';
      resetLeg = true;
    } else if (r < godRate + divineRate + secretRate + mythicRate + legRate + epicRate) {
      rarity = 'Epic';
    } else if (r < godRate + divineRate + secretRate + mythicRate + legRate + epicRate + rareRate) {
      rarity = 'Rare';
    } else {
      rarity = 'Uncommon';
    }
  }

  const eventActive = Date.now() < EVENT_CONFIG.endsAtMs;
  const eligiblePool = HERO_TEMPLATES.filter((h) => !h.eventExclusive || eventActive);
  let pool = eligiblePool.filter((h) => h.rarity === rarity);
  if (pool.length === 0) pool = HERO_TEMPLATES.filter((h) => h.rarity === rarity);
  let chosen = pool[Math.floor(Math.random() * pool.length)] || HERO_TEMPLATES[HERO_TEMPLATES.length - 1];

  if (featuredRateUpId) {
    const feat = HERO_MAP[featuredRateUpId];
    if (feat && feat.rarity === rarity && Math.random() < 0.55) {
      chosen = feat;
    }
  }

  return {
    templateId: chosen.id,
    rarity,
    resetLeg,
    resetMythic,
    resetSecret,
  };
}

export function rollEventHero(luckLevel = 0): { templateId: string; rarity: Rarity } {
  const luckMult = getLuckMultiplier(luckLevel);
  const eventHeroes = HERO_TEMPLATES.filter((h) => h.eventExclusive);
  const r = Math.random() * 100;
  // 1 em 1 bilhão base para Saitama (1★ DEUS / 250★)
  const godRate = 0.0000001 * luckMult;
  const divineRate = Math.min(5.5, 0.45 * luckMult);
  const secretRate = Math.min(13, 1.45 * luckMult);
  const mythicRate = Math.min(26, 6.2 * Math.min(2.0, luckMult));
  const legRate = Math.min(36, 16.0 * Math.min(1.5, luckMult));

  let targetRarity: Rarity = 'Epic';
  if (r < godRate) targetRarity = 'God';
  else if (r < godRate + divineRate) targetRarity = 'Divine';
  else if (r < godRate + divineRate + secretRate) targetRarity = 'Secret';
  else if (r < godRate + divineRate + secretRate + mythicRate) targetRarity = 'Mythic';
  else if (r < godRate + divineRate + secretRate + mythicRate + legRate) targetRarity = 'Legendary';

  const exactEvent = eventHeroes.filter((h) => h.rarity === targetRarity);
  if (exactEvent.length > 0 && Math.random() < 0.78) {
    const pick = exactEvent[Math.floor(Math.random() * exactEvent.length)];
    return { templateId: pick.id, rarity: pick.rarity };
  }
  const anyPool = HERO_TEMPLATES.filter((h) => h.rarity === targetRarity);
  const fallbackPool = anyPool.length > 0 ? anyPool : eventHeroes;
  const chosen = fallbackPool[Math.floor(Math.random() * fallbackPool.length)] || HERO_TEMPLATES[0];
  return { templateId: chosen.id, rarity: chosen.rarity };
}

export function rollEventPet(luckLevel = 0): { templateId: string; shiny: boolean } {
  const luckMult = getLuckMultiplier(luckLevel);
  const shiny = Math.random() < Math.min(0.45, 0.12 * luckMult);
  // 1 em 1 bilhão (1e-9 * luckMult) para o Saitama Pet raridade Deus!
  if (Math.random() * 100 < 0.0000001 * luckMult) {
    return { templateId: 'saitama_pet', shiny: true };
  }
  const eventPets = PET_TEMPLATES.filter((p) => p.eventExclusive);
  if (eventPets.length > 0 && Math.random() < 0.72) {
    const divineChance = Math.min(10, 1.1 * luckMult);
    const r = Math.random() * 100;
    const pickedPool =
      r < divineChance
        ? eventPets.filter((p) => p.rarity === 'Divine' || p.rarity === 'Secret')
        : eventPets;
    const pool = pickedPool.length > 0 ? pickedPool : eventPets;
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    return { templateId: chosen.id, shiny };
  }
  return rollPetFromEgg(true, luckLevel);
}

export function rollCrest(crestPity: number): { templateId: string; resetPity: boolean } {
  if (crestPity >= 119) {
    const highPool = CREST_TEMPLATES.filter((c) => c.rarity === 'Divine' || c.rarity === 'Secret');
    const chosen = highPool[Math.floor(Math.random() * highPool.length)] || CREST_TEMPLATES[1];
    return { templateId: chosen.id, resetPity: true };
  }

  const r = Math.random() * 100;
  let rarity: Rarity = 'Rare';
  let resetPity = false;
  if (r < 0.05) {
    rarity = 'God';
    resetPity = true;
  } else if (r < 0.6) {
    rarity = 'Divine';
    resetPity = true;
  } else if (r < 1.65) {
    rarity = 'Secret';
    resetPity = true;
  } else if (r < 6.8) {
    rarity = 'Mythic';
  } else if (r < 19.5) {
    rarity = 'Legendary';
  } else if (r < 46.0) {
    rarity = 'Epic';
  }

  const pool = CREST_TEMPLATES.filter((c) => c.rarity === rarity);
  const fallback = pool.length > 0 ? pool : CREST_TEMPLATES;
  const chosen = fallback[Math.floor(Math.random() * fallback.length)];
  return { templateId: chosen.id, resetPity };
}

export function rollPetFromEgg(
  isBeastEgg: boolean,
  luckLevel = 0
): { templateId: string; shiny: boolean } {
  const luckMult = getLuckMultiplier(luckLevel);
  const shiny = Math.random() < Math.min(0.32, 0.045 * luckMult);
  const r = Math.random() * 100;
  const eventActive = Date.now() < EVENT_CONFIG.endsAtMs;
  const eligiblePets = PET_TEMPLATES.filter((p) => !p.eventExclusive || eventActive);
  let pool = eligiblePets;

  const godPetRate = 0.0000001 * luckMult; // 1 em 1.000.000.000 base para Pet Deus!
  if (r < godPetRate) {
    return { templateId: 'saitama_pet', shiny: true };
  }

  if (isBeastEgg) {
    const divChance = Math.min(2.2, 0.25 * luckMult);
    const secChance = Math.min(11, 1.8 * luckMult);
    const mythChance = Math.min(38, 16.5 * Math.min(2.0, luckMult));
    if (r < divChance) {
      pool = eligiblePets.filter((p) => p.rarity === 'Divine');
    } else if (r < divChance + secChance) {
      pool = eligiblePets.filter((p) =>
        [
          'ten_tails',
          'void_wyrm',
          'eclipse_leviathan',
          'shinigami_reaper_pet',
          'amaterasu_kitsune',
          'celestial_kirin',
          'abyssal_kraken',
        ].includes(p.id)
      );
    } else if (r < divChance + secChance + mythChance) {
      pool = eligiblePets.filter((p) =>
        [
          'nine_tail_fox',
          'five_tail_horse',
          'six_tail_slug',
          'seven_tail_beetle',
          'eight_tail_ox',
          'cyber_wolf',
          'kitsune_astral',
          'crimson_oni',
          'phantom_panther',
          'emerald_basilisk',
          'frost_valkyrie_owl',
          'golden_tanuki_mythic',
          'shadow_monarch_hound',
        ].includes(p.id)
      );
    } else {
      pool = eligiblePets.filter((p) =>
        [
          'four_tail_ape',
          'monkey_king',
          'one_tail_tanuki',
          'two_tail_cat',
          'three_tail_turtle',
          'frost_griffin',
          'thunder_tiger',
        ].includes(p.id)
      );
    }
  } else {
    const divineRate = 0.04 * luckMult;
    const secretRate = 0.22 * luckMult;
    const mythicRate = 1.05 * luckMult;
    const legRate = 4.4 * luckMult;
    const epicRate = 15.5 * Math.min(1.9, 1 + (luckMult - 1) * 0.35);

    if (r < godPetRate + divineRate) pool = eligiblePets.filter((p) => p.rarity === 'Divine');
    else if (r < godPetRate + divineRate + secretRate) pool = eligiblePets.filter((p) => p.rarity === 'Secret');
    else if (r < godPetRate + divineRate + secretRate + mythicRate) pool = eligiblePets.filter((p) => p.rarity === 'Mythic');
    else if (r < godPetRate + divineRate + secretRate + mythicRate + legRate) pool = eligiblePets.filter((p) => p.rarity === 'Legendary');
    else if (r < godPetRate + divineRate + secretRate + mythicRate + legRate + epicRate) pool = eligiblePets.filter((p) => p.rarity === 'Epic');
    else pool = eligiblePets.filter((p) => p.rarity === 'Rare');
  }

  if (pool.length === 0) pool = eligiblePets;
  const chosen = pool[Math.floor(Math.random() * pool.length)] || eligiblePets[eligiblePets.length - 1];
  return { templateId: chosen.id, shiny };
}

export function createInitialSaveState(): SaveState {
  // Começa com 4 personagens INCOMUNS (2★) fracos no Nível 1 — igual ao início difícil de Anime Pixel Ultimate!
  const starter1: OwnedHero = {
    instanceId: uid('hero'),
    templateId: 'dojo_swordsman',
    level: 1,
    xp: 0,
    awakened: false,
    bondLevel: 1,
    shards: 0,
    mutation: 'none',
    weaponGearId: null,
    relicGearId: null,
    crestId: null,
  };
  const starter2: OwnedHero = {
    instanceId: uid('hero'),
    templateId: 'rookie_genin',
    level: 1,
    xp: 0,
    awakened: false,
    bondLevel: 1,
    shards: 0,
    mutation: 'none',
    weaponGearId: null,
    relicGearId: null,
    crestId: null,
  };
  const starter3: OwnedHero = {
    instanceId: uid('hero'),
    templateId: 'ember_apprentice',
    level: 1,
    xp: 0,
    awakened: false,
    bondLevel: 1,
    shards: 0,
    mutation: 'none',
    weaponGearId: null,
    relicGearId: null,
    crestId: null,
  };
  const starter4: OwnedHero = {
    instanceId: uid('hero'),
    templateId: 'village_acolyte',
    level: 1,
    xp: 0,
    awakened: false,
    bondLevel: 1,
    shards: 0,
    mutation: 'none',
    weaponGearId: null,
    relicGearId: null,
    crestId: null,
  };

  const starterGear: OwnedGear = {
    instanceId: uid('gear'),
    templateId: 'iron_blade_common',
    grade: 'D',
    rollPct: 20,
    upgradeLevel: 0,
  };
  starter1.weaponGearId = starterGear.instanceId;

  const starterPet: OwnedPet = {
    instanceId: uid('pet'),
    templateId: 'sky_cat',
    shiny: false,
    level: 1,
    evolutionStage: 1,
  };

  return {
    resources: {
      gems: 300,
      gold: 1000,
      ore: 50,
      crestTokens: 20,
      mythicTokens: 0,
      petEggs: 0,
      beastEggs: 0,
      petEvoStones: 1,
      heroSpinTickets: 1,
      petSpinTickets: 1,
      xpScrollsSmall: 3,
      xpScrollsLarge: 0,
      gunDevilMedals: 0,
      twinDevilsMedals: 0,
      siegeGolemMedals: 0,
      eventTokens: 0,
      fragments: {},
    },
    heroes: [starter1, starter2, starter3, starter4],
    squad: [starter1.instanceId, starter2.instanceId, starter3.instanceId, starter4.instanceId],
    gearInventory: [starterGear],
    crestInventory: [],
    pets: [starterPet],
    equippedPetId: starterPet.instanceId,
    unlockedHeroMutations: [],
    purchasedSkillIds: [],
    progress: {
      playerLevel: 1,
      playerXp: 0,
      highestStoryStage: 0,
      stageStars: {},
      infiniteBestWave: 0,
      raidBestStages: {},
      summonPityLegendary: 0,
      summonPityMythic: 0,
      summonPitySecret: 0,
      crestPity: 0,
      redeemedCodes: [],
      claimedQuests: [],
      claimedIndexMilestones: [],
      unlockedSquadSlots: 4,
      luckLevel: 0,
      claimedEventMissions: [],
      stats: {
        battlesWon: 0,
        summonsDone: 0,
        gearReforged: 0,
        crestsRolled: 0,
        raidsCleared: 0,
      },
    },
    discoveredHeroIds: [
      starter1.templateId,
      starter2.templateId,
      starter3.templateId,
      starter4.templateId,
    ],
    discoveredPetIds: [starterPet.templateId],
    soundEnabled: true,
  };
}

export function loadSaveState(): SaveState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialSaveState();
    const parsed = JSON.parse(raw) as SaveState & { unlockedPetMutations?: HeroMutation[] };
    if (!parsed.heroes || !parsed.resources || !parsed.progress) {
      return createInitialSaveState();
    }
    const base = createInitialSaveState();
    const legacyMutList = Array.isArray(parsed.unlockedHeroMutations)
      ? parsed.unlockedHeroMutations
      : Array.isArray(parsed.unlockedPetMutations)
      ? parsed.unlockedPetMutations
      : [];
    return {
      ...base,
      ...parsed,
      resources: {
        ...base.resources,
        ...parsed.resources,
        petEvoStones: parsed.resources.petEvoStones ?? base.resources.petEvoStones,
        heroSpinTickets: parsed.resources.heroSpinTickets ?? base.resources.heroSpinTickets,
        petSpinTickets: parsed.resources.petSpinTickets ?? base.resources.petSpinTickets,
        eventTokens: parsed.resources.eventTokens ?? 0,
      },
      heroes: (parsed.heroes || []).map((h) => ({
        ...h,
        mutation: h.mutation || 'none',
      })),
      pets: (parsed.pets || []).map((p) => ({
        instanceId: p.instanceId,
        templateId: p.templateId,
        shiny: Boolean(p.shiny),
        level: p.level || 1,
        evolutionStage: p.evolutionStage || 1,
      })),
      unlockedHeroMutations: legacyMutList,
      purchasedSkillIds: Array.isArray(parsed.purchasedSkillIds) ? parsed.purchasedSkillIds : [],
      progress: {
        ...base.progress,
        ...parsed.progress,
        raidBestStages: parsed.progress.raidBestStages || {},
        unlockedSquadSlots: Math.min(
          MAX_SQUAD_SLOTS,
          Math.max(4, parsed.progress?.unlockedSquadSlots ?? (parsed.squad?.length || 4))
        ),
        luckLevel: Math.max(0, Math.min(MAX_LUCK_LEVEL, parsed.progress?.luckLevel ?? 0)),
        claimedEventMissions: Array.isArray(parsed.progress?.claimedEventMissions)
          ? parsed.progress.claimedEventMissions
          : [],
      },
    };
  } catch {
    return createInitialSaveState();
  }
}

export function persistSaveState(state: SaveState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}
