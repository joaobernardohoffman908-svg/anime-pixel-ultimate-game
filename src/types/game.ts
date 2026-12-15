export type Rarity = 'Uncommon' | 'Rare' | 'Epic' | 'Legendary' | 'Mythic' | 'Secret' | 'Divine' | 'God';

export type ElementType = 'Fire' | 'Water' | 'Nature' | 'Light' | 'Dark';

export type RoleType = 'Tank' | 'Fighter' | 'Ranged' | 'Support';

export type GearGrade = 'D' | 'C' | 'B' | 'A' | 'S' | 'X';

export type GearSlotType = 'Weapon' | 'Relic';

export type Difficulty = 'Normal' | 'Hard' | 'Nightmare' | 'Abyss';

export type BattleMode = 'story' | 'infinite' | 'raid';

export type HairStyle =
  | 'spiky'
  | 'tufts'
  | 'longDark'
  | 'mane'
  | 'skullMask'
  | 'hood'
  | 'crown'
  | 'slick'
  | 'bob'
  | 'slime'
  | 'helmet'
  | 'ponytail'
  | 'bandana'
  | 'wild'
  | 'bald';

export type WeaponStyle =
  | 'spiritKatana'
  | 'gauntlets'
  | 'crescentBlade'
  | 'flameClaws'
  | 'dualKatana'
  | 'greatsword'
  | 'staff'
  | 'scythe'
  | 'orb'
  | 'shield'
  | 'gun'
  | 'daggers'
  | 'seriousFist';

export interface PixelSpriteRecipe {
  skin: string;
  hairStyle: HairStyle;
  hairColor: string;
  outfitPrimary: string;
  outfitSecondary: string;
  eyeColor: string;
  weapon: WeaponStyle;
  auraColor?: string;
  capeColor?: string;
  generatedPortrait?: string;
}

export interface HeroSkill {
  name: string;
  description: string;
  multiplier: number;
  targetType: 'single' | 'aoe' | 'teamHeal' | 'teamBuff' | 'frontline';
  effect?: 'timeStop' | 'stun' | 'burn' | 'moonless' | 'energyDrain' | 'shield' | 'armorBreak' | 'cleanse';
}

export interface HeroTemplate {
  id: string;
  name: string;
  awakenedName: string;
  animeOrigin: string;
  rarity: Rarity;
  stars: number;
  role: RoleType;
  element: ElementType;
  baseHp: number;
  baseAtk: number;
  baseDef: number;
  baseSpd: number;
  baseCrit: number; // percentage e.g. 15
  skill: HeroSkill;
  passiveDesc: string;
  teamUpTags: string[];
  raidMedalType?: 'gun_devil' | 'twin_devils' | 'siege_golem';
  eventExclusive?: boolean;
  sprite: PixelSpriteRecipe;
}

export interface OwnedHero {
  instanceId: string;
  templateId: string;
  level: number;
  xp: number;
  awakened: boolean;
  bondLevel: number;
  shards: number;
  customAtkBonus?: number;
  equippedSkillId?: string | null;
  saiyanStage?: number; // 0 = Base, 1..4 = Evolução Modo Saiyajin
  mutation?: HeroMutation;
  weaponGearId: string | null;
  relicGearId: string | null;
  crestId: string | null;
}

export interface GearTemplate {
  id: string;
  name: string;
  slot: GearSlotType;
  rarity: Rarity;
  hpBonus: number;
  atkBonus: number;
  defBonus: number;
  critBonus: number;
  spdBonus: number;
  passiveName?: string;
  passiveDesc?: string;
  imageUrl?: string;
  craftCost?: {
    mapId?: string;
    fragments?: number;
    mythicTokens?: number;
    gold: number;
  };
}

export interface OwnedGear {
  instanceId: string;
  templateId: string;
  grade: GearGrade;
  rollPct: number; // 10 to 100
  upgradeLevel: number; // 0 to 10
}

export interface CrestTemplate {
  id: string;
  name: string;
  rarity: Rarity;
  atkPct: number;
  hpPct: number;
  defPct: number;
  critPct: number;
  spdFlat: number;
  specialDesc: string;
  imageUrl?: string;
}

export interface OwnedCrest {
  instanceId: string;
  templateId: string;
}

export type HeroMutation = 'none' | 'flame' | 'void' | 'golden' | 'rainbow' | 'saiyan';

export interface HeroMutationDef {
  id: HeroMutation;
  name: string;
  description: string;
  dmgMultiplier: number; // multiplies hero stats & combat damage
  currency: 'gold' | 'gems';
  cost: number;
  badgeText: string;
}

export interface ShopSkillDef {
  id: string;
  name: string;
  description: string;
  rarity: Rarity;
  currency: 'gold' | 'gems';
  price: number;
  atkPct: number;
  hpPct: number;
  critBonus: number;
  spdBonus: number;
  combatDmgMult: number;
  evolvingPowerPctPerHit?: number; // stacks power on every punch/cast in battle
  saitamaSignature?: boolean;
}

export type PetSpecies =
  | 'saitama'
  | 'seraph'
  | 'leviathan'
  | 'dragon'
  | 'tentails'
  | 'cursed'
  | 'wheel'
  | 'fox'
  | 'horse'
  | 'slug'
  | 'beetle'
  | 'ox'
  | 'ape'
  | 'monkey'
  | 'tanuki'
  | 'cat'
  | 'turtle'
  | 'toad'
  | 'duck'
  | 'phoenix'
  | 'wolf'
  | 'griffin'
  | 'tiger'
  | 'crow'
  | 'panda'
  | 'koi'
  | 'owl'
  | 'slime';

export interface PetTemplate {
  id: string;
  name: string;
  rarity: Rarity;
  category: 'Attack' | 'Support' | 'Defense';
  atkPct: number;
  hpPct: number;
  spdFlat: number;
  activeSkillName: string;
  activeSkillDesc: string;
  species: PetSpecies;
  primaryColor: string;
  secondaryColor: string;
  eventExclusive?: boolean;
  isExclusive?: boolean;
  imageUrl?: string;
}

export interface OwnedPet {
  instanceId: string;
  templateId: string;
  shiny: boolean;
  level: number;
  evolutionStage?: 1 | 2 | 3;
}

export interface StoryMap {
  id: string;
  world: 1 | 2;
  index: number;
  name: string;
  themeColor: string;
  fragmentName: string;
  recommendedPower: number;
  bossName: string;
  bossElement: ElementType;
  enemies: { name: string; element: ElementType; role: RoleType }[];
}

export interface RaidConfig {
  id: 'gun_devil' | 'twin_devils' | 'siege_golem';
  name: string;
  bossName: string;
  element: ElementType;
  medalName: string;
  secretWeaponId: string;
  secretWeaponName: string;
  recommendedPower: number;
  description: string;
}

export interface TeamUpBonus {
  id: string;
  name: string;
  tag: string;
  requiredCount: number;
  atkPct: number;
  hpPct: number;
  spdFlat: number;
  description: string;
}

export interface QuestDef {
  id: string;
  title: string;
  description: string;
  target: number;
  metric: 'battlesWon' | 'summonsDone' | 'gearReforged' | 'crestsRolled' | 'raidsCleared' | 'infiniteWave';
  rewardGems: number;
  rewardOre: number;
  rewardCrestTokens: number;
  rewardEggs: number;
}

export interface GameResources {
  gems: number;
  gold: number;
  ore: number;
  crestTokens: number;
  mythicTokens: number;
  petEggs: number;
  beastEggs: number;
  petEvoStones: number;
  heroSpinTickets: number;
  petSpinTickets: number;
  xpScrollsSmall: number;
  xpScrollsLarge: number;
  gunDevilMedals: number;
  twinDevilsMedals: number;
  siegeGolemMedals: number;
  eventTokens?: number;
  fragments: Record<string, number>;
}

export interface PlayerProgress {
  playerLevel: number;
  playerXp: number;
  highestStoryStage: number; // 0 to 999 (20 maps * 50 stages)
  stageStars: Record<string, number>; // key: `${mapId}-${stage}-${difficulty}`
  infiniteBestWave: number;
  raidBestStages?: Record<string, number>; // best cleared stage 1..1000 per raid id
  summonPityLegendary: number;
  summonPityMythic: number;
  summonPitySecret: number;
  crestPity: number;
  redeemedCodes: string[];
  claimedQuests: string[];
  claimedIndexMilestones: number[];
  unlockedSquadSlots?: number;
  luckLevel?: number;
  claimedEventMissions?: string[];
  stats: {
    battlesWon: number;
    summonsDone: number;
    gearReforged: number;
    crestsRolled: number;
    raidsCleared: number;
  };
}

export interface SaveState {
  resources: GameResources;
  heroes: OwnedHero[];
  squad: (string | null)[]; // 4 to 6 active formation instanceIds
  gearInventory: OwnedGear[];
  crestInventory: OwnedCrest[];
  pets: OwnedPet[];
  equippedPetId: string | null;
  unlockedHeroMutations?: HeroMutation[];
  purchasedSkillIds?: string[];
  progress: PlayerProgress;
  discoveredHeroIds: string[];
  discoveredPetIds: string[];
  soundEnabled: boolean;
}
