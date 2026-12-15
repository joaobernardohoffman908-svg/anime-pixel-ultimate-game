import React, { useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Coins,
  Crown,
  Egg,
  Globe2,
  KeyRound,
  Network,
  Plus,
  Search,
  Shield,
  Sparkles,
  Swords,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { HERO_MAP, HERO_TEMPLATES } from '../data/heroes';
import {
  CREST_MAP,
  CREST_TEMPLATES,
  GEAR_MAP,
  GEAR_TEMPLATES,
  HERO_MUTATIONS,
  PET_MAP,
  PET_TEMPLATES,
  STORY_MAPS,
} from '../data/worldsAndSystems';
import { GearGrade, HeroMutation, Rarity, SaveState } from '../types/game';
import {
  computeHeroStats,
  ELEMENT_INFO,
  formatCompactNumber,
  MAX_LUCK_LEVEL,
  MAX_SQUAD_SLOTS,
  RARITY_COLORS,
  STORY_STAGES_PER_MAP,
} from '../utils/gameMath';
import { sfx } from '../utils/sound';
import { HeroPortrait, PetPixelSprite, PixelItemImage } from './PixelSprite';

export interface AdminStatusInfo {
  isAdmin: boolean;
  needsFirstSetup: boolean;
  currentIpMasked: string;
  currentIp?: string;
  allowedIps?: string[];
  allowedIpsCount: number;
}

export interface AdminForgeHeroPayload {
  templateId: string;
  quantity: number;
  level: number;
  customAtkBonus: number;
  awakened: boolean;
  bondLevel: number;
  mutation?: HeroMutation;
  equipInSquad: boolean;
}

export interface AdminUpdateHeroPayload {
  instanceId: string;
  level: number;
  customAtkBonus: number;
  awakened: boolean;
  bondLevel: number;
  mutation?: HeroMutation;
}

export interface AdminSummonPetPayload {
  templateId: string;
  quantity: number;
  level: number;
  evolutionStage: 1 | 2 | 3;
  shiny: boolean;
  equipNow: boolean;
}

export interface AdminGrantGearPayload {
  templateId: string;
  grade: GearGrade;
  rollPct: number;
  upgradeLevel: number;
  quantity: number;
  equipHeroId: string | null;
}

export interface AdminGrantCrestPayload {
  templateId: string;
  quantity: number;
  equipHeroId: string | null;
}

export interface AdminUnlockWorldPayload {
  mapIdx: number;
  stageInMap: number;
  grantFragments: number;
}

export type AdminResourceKey =
  | 'gems'
  | 'gold'
  | 'eventTokens'
  | 'ore'
  | 'crestTokens'
  | 'mythicTokens'
  | 'heroSpinTickets'
  | 'petSpinTickets'
  | 'petEvoStones'
  | 'petEggs'
  | 'beastEggs'
  | 'xpScrollsSmall'
  | 'xpScrollsLarge'
  | 'gunDevilMedals'
  | 'twinDevilsMedals'
  | 'siegeGolemMedals';

export interface AdminAdjustResourcePayload {
  resourceKey: AdminResourceKey;
  amount: number;
  mode: 'add' | 'set';
}

export interface AdminAccountSettingsPayload {
  playerLevel: number;
  unlockedSquadSlots: number;
  luckLevel: number;
}

interface AdminPanelModalProps {
  saveState: SaveState;
  adminStatus: AdminStatusInfo;
  onClose: () => void;
  onForgeHero: (payload: AdminForgeHeroPayload) => Promise<void>;
  onUpdateOwnedHero: (payload: AdminUpdateHeroPayload) => Promise<void>;
  onSummonPet: (payload: AdminSummonPetPayload) => Promise<void>;
  onGrantGear: (payload: AdminGrantGearPayload) => Promise<void>;
  onGrantCrest: (payload: AdminGrantCrestPayload) => Promise<void>;
  onUnlockWorld: (payload: AdminUnlockWorldPayload) => Promise<void>;
  onAdjustResource: (payload: AdminAdjustResourcePayload) => Promise<void>;
  onUpdateAccountSettings: (payload: AdminAccountSettingsPayload) => Promise<void>;
  onManageIp: (action: 'add' | 'remove', ip: string) => Promise<string | null>;
}

type AdminTab = 'heroes' | 'pets' | 'gear' | 'world' | 'security';

const RESOURCE_OPTIONS: { key: AdminResourceKey; label: string }[] = [
  { key: 'gems', label: 'Gemas Azuis' },
  { key: 'gold', label: 'Ouro' },
  { key: 'eventTokens', label: 'Estrelas do Evento' },
  { key: 'ore', label: 'Minério de Forja' },
  { key: 'heroSpinTickets', label: 'Tickets Roleta de Heróis' },
  { key: 'petSpinTickets', label: 'Tickets Roleta de Pets' },
  { key: 'petEvoStones', label: 'Pedras de Evolução Pet' },
  { key: 'crestTokens', label: 'Tokens de Brasão' },
  { key: 'mythicTokens', label: 'Tokens Míticos' },
  { key: 'petEggs', label: 'Ovos Clássicos' },
  { key: 'beastEggs', label: 'Ovos Bestiais' },
  { key: 'xpScrollsSmall', label: 'Pergaminhos XP P' },
  { key: 'xpScrollsLarge', label: 'Pergaminhos XP G' },
  { key: 'gunDevilMedals', label: 'Medalhas Gun Devil' },
  { key: 'twinDevilsMedals', label: 'Medalhas Twin Devils' },
  { key: 'siegeGolemMedals', label: 'Medalhas Siege Golem' },
];

const RARITY_FILTERS: ('ALL' | Rarity)[] = ['ALL', 'God', 'Divine', 'Secret', 'Mythic', 'Legendary', 'Epic', 'Rare', 'Uncommon'];

export const AdminPanelModal: React.FC<AdminPanelModalProps> = ({
  saveState,
  adminStatus,
  onClose,
  onForgeHero,
  onUpdateOwnedHero,
  onSummonPet,
  onGrantGear,
  onGrantCrest,
  onUnlockWorld,
  onAdjustResource,
  onUpdateAccountSettings,
  onManageIp,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('heroes');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // ---- TAB 1: HEROES ----
  const [heroSearch, setHeroSearch] = useState('');
  const [heroRarityFilter, setHeroRarityFilter] = useState<'ALL' | Rarity>('ALL');
  const [selectedHeroTplId, setSelectedHeroTplId] = useState<string>(HERO_TEMPLATES[0]?.id || 'astral_empress');
  const [heroQtyInput, setHeroQtyInput] = useState('1');
  const [heroLevelInput, setHeroLevelInput] = useState('100');
  const [heroCustomDmgInput, setHeroCustomDmgInput] = useState('0');
  const [heroBondInput, setHeroBondInput] = useState('1');
  const [heroAwakened, setHeroAwakened] = useState(true);
  const [heroMutation, setHeroMutation] = useState<HeroMutation>('none');
  const [heroEquipInSquad, setHeroEquipInSquad] = useState(true);

  const [editOwnedHeroId, setEditOwnedHeroId] = useState<string>(saveState.heroes[0]?.instanceId || '');
  const selectedOwnedHero = useMemo(
    () => saveState.heroes.find((h) => h.instanceId === editOwnedHeroId) || saveState.heroes[0] || null,
    [saveState.heroes, editOwnedHeroId]
  );
  const [editHeroLvlInput, setEditHeroLvlInput] = useState<string>(String(selectedOwnedHero?.level || 1));
  const [editHeroDmgInput, setEditHeroDmgInput] = useState<string>(String(selectedOwnedHero?.customAtkBonus || 0));
  const [editHeroBondInput, setEditHeroBondInput] = useState<string>(String(selectedOwnedHero?.bondLevel || 1));
  const [editHeroAwakened, setEditHeroAwakened] = useState<boolean>(Boolean(selectedOwnedHero?.awakened));
  const [editHeroMutation, setEditHeroMutation] = useState<HeroMutation>(selectedOwnedHero?.mutation || 'none');

  // ---- TAB 2: PETS ----
  const [petSearch, setPetSearch] = useState('');
  const [petRarityFilter, setPetRarityFilter] = useState<'ALL' | Rarity>('ALL');
  const [selectedPetTplId, setSelectedPetTplId] = useState<string>(PET_TEMPLATES[0]?.id || 'wish_dragon');
  const [petQtyInput, setPetQtyInput] = useState('1');
  const [petLevelInput, setPetLevelInput] = useState('25');
  const [petEvoStage, setPetEvoStage] = useState<1 | 2 | 3>(3);
  const [petShiny, setPetShiny] = useState(true);
  const [petEquipNow, setPetEquipNow] = useState(true);

  // ---- TAB 3: GEAR & CRESTS ----
  const [gearSearch, setGearSearch] = useState('');
  const [selectedGearTplId, setSelectedGearTplId] = useState<string>(GEAR_TEMPLATES[0]?.id || 'gun_devils_maw');
  const [gearGrade, setGearGrade] = useState<GearGrade>('X');
  const [gearRollPct, setGearRollPct] = useState('100');
  const [gearUpgradeLvl, setGearUpgradeLvl] = useState('10');
  const [gearQtyInput, setGearQtyInput] = useState('1');
  const [gearEquipHeroId, setGearEquipHeroId] = useState<string>(saveState.squad.find(Boolean) || '');

  const [selectedCrestTplId, setSelectedCrestTplId] = useState<string>(CREST_TEMPLATES[0]?.id || 'drums_of_liberation');
  const [crestQtyInput, setCrestQtyInput] = useState('1');
  const [crestEquipHeroId, setCrestEquipHeroId] = useState<string>(saveState.squad.find(Boolean) || '');

  // ---- TAB 4: ANIMES, RESOURCES & ACCOUNT ----
  const [selectedMapIdx, setSelectedMapIdx] = useState(0);
  const [selectedStageInMap, setSelectedStageInMap] = useState(5);
  const [worldFragsInput, setWorldFragsInput] = useState('100');

  const [selectedResourceKey, setSelectedResourceKey] = useState<AdminResourceKey>('gems');
  const [resourceAmountInput, setResourceAmountInput] = useState('50000');
  const [resourceMode, setResourceMode] = useState<'add' | 'set'>('add');

  const [accountLvlInput, setAccountLvlInput] = useState(String(saveState.progress.playerLevel || 1));
  const [accountSlotsInput, setAccountSlotsInput] = useState(
    String(Math.min(MAX_SQUAD_SLOTS, Math.max(4, saveState.progress.unlockedSquadSlots || 4)))
  );
  const [accountLuckInput, setAccountLuckInput] = useState(String(saveState.progress.luckLevel || 0));

  // ---- TAB 5: IP SECURITY ----
  const [newIpInput, setNewIpInput] = useState('');

  const runAction = async (label: string, fn: () => Promise<void>) => {
    sfx.click();
    setBusyAction(label);
    setFeedback(null);
    try {
      await fn();
      sfx.victory();
      setFeedback(`${label} aplicado com sucesso!`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Erro ao executar comando Admin.');
    } finally {
      setBusyAction(null);
    }
  };

  const filteredHeroes = useMemo(() => {
    const q = heroSearch.trim().toLowerCase();
    return HERO_TEMPLATES.filter((h) => {
      if (heroRarityFilter !== 'ALL' && h.rarity !== heroRarityFilter) return false;
      if (!q) return true;
      return (
        h.name.toLowerCase().includes(q) ||
        h.animeOrigin.toLowerCase().includes(q) ||
        h.skill.name.toLowerCase().includes(q)
      );
    });
  }, [heroSearch, heroRarityFilter]);

  const filteredPets = useMemo(() => {
    const q = petSearch.trim().toLowerCase();
    return PET_TEMPLATES.filter((p) => {
      if (petRarityFilter !== 'ALL' && p.rarity !== petRarityFilter) return false;
      if (!q) return true;
      return p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q);
    });
  }, [petSearch, petRarityFilter]);

  const filteredGear = useMemo(() => {
    const q = gearSearch.trim().toLowerCase();
    return GEAR_TEMPLATES.filter((g) => !q || g.name.toLowerCase().includes(q) || (g.passiveName || '').toLowerCase().includes(q));
  }, [gearSearch]);

  const selectedHeroTpl = HERO_MAP[selectedHeroTplId] || HERO_TEMPLATES[0];
  const parsedHeroQty = Math.max(1, Math.min(25, Math.floor(Number(heroQtyInput) || 1)));
  const parsedHeroLvl = Math.max(1, Math.floor(Number(heroLevelInput) || 1));
  const parsedHeroDmg = Math.max(0, Math.floor(Number(heroCustomDmgInput) || 0));
  const parsedHeroBond = Math.max(1, Math.min(25, Math.floor(Number(heroBondInput) || 1)));

  const heroPreviewStats = useMemo(() => {
    return computeHeroStats(
      {
        instanceId: 'preview',
        templateId: selectedHeroTpl.id,
        level: parsedHeroLvl,
        xp: 0,
        awakened: heroAwakened,
        bondLevel: parsedHeroBond,
        customAtkBonus: parsedHeroDmg,
        mutation: heroMutation,
        shards: 0,
        weaponGearId: null,
        relicGearId: null,
        crestId: null,
      },
      [],
      [],
      null,
      []
    );
  }, [selectedHeroTpl.id, parsedHeroLvl, heroAwakened, parsedHeroBond, parsedHeroDmg, heroMutation]);

  const selectedPetTpl = PET_MAP[selectedPetTplId] || PET_TEMPLATES[0];
  const parsedPetQty = Math.max(1, Math.min(20, Math.floor(Number(petQtyInput) || 1)));
  const parsedPetLvl = Math.max(1, Math.floor(Number(petLevelInput) || 1));

  const selectedGearTpl = GEAR_MAP[selectedGearTplId] || GEAR_TEMPLATES[0];
  const selectedCrestTpl = CREST_MAP[selectedCrestTplId] || CREST_TEMPLATES[0];

  const handleSelectOwnedHero = (instId: string) => {
    setEditOwnedHeroId(instId);
    const found = saveState.heroes.find((h) => h.instanceId === instId);
    if (found) {
      setEditHeroLvlInput(String(found.level));
      setEditHeroDmgInput(String(found.customAtkBonus || 0));
      setEditHeroBondInput(String(found.bondLevel));
      setEditHeroAwakened(found.awakened);
      setEditHeroMutation(found.mutation || 'none');
    }
  };

  const handleAddIp = async () => {
    const trimmed = newIpInput.trim();
    if (!trimmed) return;
    sfx.click();
    setBusyAction('ip');
    const err = await onManageIp('add', trimmed);
    setBusyAction(null);
    if (err) {
      setFeedback(err);
    } else {
      setNewIpInput('');
      setFeedback(`IP ${trimmed} autorizado no Santuário ADM!`);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] bg-[#040308]/92 flex items-center justify-center p-2 sm:p-4 touch-manipulation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-5xl max-h-[93dvh] flex flex-col overflow-hidden bg-[#0A0D16] border-2 border-amber-400/90 shadow-[0_0_40px_rgba(245,158,11,0.18),0_10px_0_#040508]">
        {/* Exclusive Sovereign Obsidian & Gold Header */}
        <div className="bg-gradient-to-r from-[#1A1308] via-[#261B0D] to-[#1A1308] border-b-2 border-amber-400/70 px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 bg-amber-400/15 border border-amber-300 flex items-center justify-center shrink-0">
              <Crown className="w-5 h-5 text-amber-300" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="font-pixel text-xs sm:text-base text-amber-200 tracking-wide truncate">
                  CÂMARA EXCLUSIVA DO ADMINISTRADOR
                </h2>
                <span className="hidden sm:inline-block text-[9px] font-pixel bg-amber-400 text-slate-950 font-bold px-1.5 py-0.5">
                  SELEÇÃO PRECISA
                </span>
              </div>
              <div className="text-[10px] font-mono-num text-amber-300/80 truncate">
                IP Autorizado: {adminStatus.currentIp || adminStatus.currentIpMasked} · Forja Sob Medida (Sem Botões Automáticos)
              </div>
            </div>
          </div>

          <button
            onClick={() => {
              sfx.click();
              onClose();
            }}
            aria-label="Fechar Painel Admin"
            className="pixel-btn bg-rose-700 hover:bg-rose-600 text-white p-1.5 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Exclusive Navigation Tabs */}
        <div className="bg-[#0E121E] border-b border-amber-500/30 px-3 sm:px-4 py-2 flex items-center gap-1.5 overflow-x-auto pixel-scroll shrink-0">
          {(
            [
              { id: 'heroes', label: 'Heróis Sob Medida', icon: <Users className="w-3.5 h-3.5" /> },
              { id: 'pets', label: 'Mascotes', icon: <Egg className="w-3.5 h-3.5" /> },
              { id: 'gear', label: 'Armaduras & Brasões', icon: <Shield className="w-3.5 h-3.5" /> },
              { id: 'world', label: 'Animes & Recursos', icon: <Globe2 className="w-3.5 h-3.5" /> },
              { id: 'security', label: 'IPs & Acesso', icon: <KeyRound className="w-3.5 h-3.5" /> },
            ] as { id: AdminTab; label: string; icon: React.ReactNode }[]
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => {
                sfx.menuOpen();
                setActiveTab(t.id);
              }}
              className={`px-3.5 py-2 text-[11px] font-pixel flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                activeTab === t.id
                  ? 'bg-amber-400 text-slate-950 font-bold border-amber-200'
                  : 'bg-[#141A2B] text-slate-300 border-[#283250] hover:border-amber-400/50 hover:text-white'
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="pixel-scroll p-4 sm:p-5 space-y-4 overflow-y-auto flex-1 bg-[#090C14]">
          {feedback && (
            <div className="border border-emerald-400/70 bg-emerald-950/40 px-3.5 py-2.5 text-xs text-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
              <span>{feedback}</span>
            </div>
          )}

          {/* ================= TAB 1: HERÓIS SOB MEDIDA ================= */}
          {activeTab === 'heroes' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                {/* Left Picker: Choose Exact Hero */}
                <div className="lg:col-span-6 bg-[#101422] border border-amber-400/30 p-3.5 space-y-3 flex flex-col">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-pixel text-xs text-amber-300">
                      1. Escolha o Herói ({filteredHeroes.length})
                    </span>
                    <div className="relative flex-1 max-w-[200px]">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={heroSearch}
                        onChange={(e) => setHeroSearch(e.target.value)}
                        placeholder="Buscar herói..."
                        className="w-full bg-[#080B12] border border-[#2B3654] pl-8 pr-2 py-1.5 text-xs text-white"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1">
                    {RARITY_FILTERS.map((rf) => (
                      <button
                        key={rf}
                        onClick={() => setHeroRarityFilter(rf)}
                        className={`px-2 py-1 text-[10px] font-pixel cursor-pointer border ${
                          heroRarityFilter === rf
                            ? 'bg-amber-400 text-slate-950 font-bold border-amber-200'
                            : 'bg-[#161D30] text-slate-300 border-[#283250]'
                        }`}
                      >
                        {rf === 'ALL' ? 'Todos' : RARITY_COLORS[rf].label.split(' ')[0]}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-[320px] overflow-y-auto pixel-scroll pr-1">
                    {filteredHeroes.map((h) => {
                      const rc = RARITY_COLORS[h.rarity];
                      const active = h.id === selectedHeroTpl.id;
                      return (
                        <button
                          key={h.id}
                          onClick={() => {
                            sfx.click();
                            setSelectedHeroTplId(h.id);
                          }}
                          className={`p-2 border text-left flex items-center gap-2 cursor-pointer transition-colors ${
                            active
                              ? 'bg-amber-500/20 border-amber-300 ring-1 ring-amber-300'
                              : `${rc.bg} ${rc.border} opacity-85 hover:opacity-100`
                          }`}
                        >
                          <HeroPortrait hero={h} size={36} className="shrink-0" />
                          <div className="min-w-0">
                            <div className={`font-pixel text-[10px] ${rc.text} truncate`}>{h.name}</div>
                            <div className="text-[9px] text-slate-300 truncate">
                              {h.eventExclusive ? 'EVENTO · ' : ''}
                              {h.stars}★
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Right Configurator: Quantity, Level (∞) & Custom Damage */}
                <div className="lg:col-span-6 bg-[#101422] border border-amber-400/50 p-4 space-y-3.5">
                  <div className="flex items-center gap-3 border-b border-white/10 pb-3">
                    <div className="border border-amber-300/60 bg-[#080B12] shrink-0">
                      <HeroPortrait hero={selectedHeroTpl} size={64} awakened={heroAwakened} mutation={heroMutation} />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className={`font-pixel text-sm ${RARITY_COLORS[selectedHeroTpl.rarity].text} truncate`}>
                          {selectedHeroTpl.name}
                        </span>
                        <span className="text-[10px] font-mono-num text-amber-300 shrink-0">
                          {selectedHeroTpl.rarity === 'God' ? '1★ DEUS (250★)' : `${selectedHeroTpl.stars}★`}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-300 truncate">
                        {selectedHeroTpl.animeOrigin} ·{' '}
                        <span className={ELEMENT_INFO[selectedHeroTpl.element].color}>
                          {ELEMENT_INFO[selectedHeroTpl.element].label}
                        </span>
                      </div>
                      <div className="text-[11px] font-mono-num text-emerald-300">
                        Prévia: ATQ {formatCompactNumber(heroPreviewStats.atk)} · Poder{' '}
                        {formatCompactNumber(heroPreviewStats.power)}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <label className="space-y-1">
                      <span className="text-[10px] font-pixel text-slate-300 block">Quantidade (1-25)</span>
                      <input
                        type="number"
                        min={1}
                        max={25}
                        value={heroQtyInput}
                        onChange={(e) => setHeroQtyInput(e.target.value)}
                        className="w-full bg-[#070A11] border border-[#344369] px-3 py-2 font-mono-num text-white"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] font-pixel text-cyan-300 block">Nível (1 até ∞)</span>
                      <input
                        type="number"
                        min={1}
                        value={heroLevelInput}
                        onChange={(e) => setHeroLevelInput(e.target.value)}
                        className="w-full bg-[#070A11] border border-cyan-400/50 px-3 py-2 font-mono-num text-white"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <label className="sm:col-span-2 space-y-1">
                      <span className="text-[10px] font-pixel text-rose-300 block">
                        Dano / ATQ Customizado Extra
                      </span>
                      <input
                        type="number"
                        min={0}
                        value={heroCustomDmgInput}
                        onChange={(e) => setHeroCustomDmgInput(e.target.value)}
                        className="w-full bg-[#070A11] border border-rose-400/50 px-3 py-2 font-mono-num text-white"
                        placeholder="Ex: 50000"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] font-pixel text-amber-300 block">Vínculo Nv.</span>
                      <input
                        type="number"
                        min={1}
                        max={25}
                        value={heroBondInput}
                        onChange={(e) => setHeroBondInput(e.target.value)}
                        className="w-full bg-[#070A11] border border-[#344369] px-3 py-2 font-mono-num text-white"
                      />
                    </label>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {[0, 10000, 100000, 1000000, 50000000].map((dmgPreset) => (
                      <button
                        key={dmgPreset}
                        type="button"
                        onClick={() => setHeroCustomDmgInput(String(dmgPreset))}
                        className="px-2 py-1 text-[10px] font-mono-num bg-[#171F36] border border-[#2D3A5E] text-rose-200 hover:border-rose-400 cursor-pointer"
                      >
                        {dmgPreset === 0
                          ? 'Dano Normal'
                          : `+${dmgPreset >= 1_000_000 ? `${dmgPreset / 1_000_000}M` : `${dmgPreset / 1000}K`} ATQ`}
                      </button>
                    ))}
                  </div>

                  <label className="block space-y-1 text-xs">
                    <span className="text-[10px] font-pixel text-fuchsia-300 block">Mutação do Herói</span>
                    <select
                      value={heroMutation}
                      onChange={(e) => setHeroMutation(e.target.value as HeroMutation)}
                      className="w-full bg-[#070A11] border border-fuchsia-400/50 px-2.5 py-2 text-xs text-white"
                    >
                      <option value="none">Nenhuma (Normal)</option>
                      {HERO_MUTATIONS.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} ({m.badgeText})
                        </option>
                      ))}
                    </select>
                  </label>

                  <div className="flex flex-wrap items-center gap-4 text-xs pt-1">
                    <label className="flex items-center gap-2 cursor-pointer text-slate-200">
                      <input
                        type="checkbox"
                        checked={heroAwakened}
                        onChange={(e) => setHeroAwakened(e.target.checked)}
                        className="accent-amber-400"
                      />
                      Despertado
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer text-slate-200">
                      <input
                        type="checkbox"
                        checked={heroEquipInSquad}
                        onChange={(e) => setHeroEquipInSquad(e.target.checked)}
                        className="accent-emerald-400"
                      />
                      Colocar na Equipe Agora
                    </label>
                  </div>

                  <button
                    disabled={busyAction !== null}
                    onClick={() =>
                      runAction(`Forjar ${parsedHeroQty}x ${selectedHeroTpl.name}`, () =>
                        onForgeHero({
                          templateId: selectedHeroTpl.id,
                          quantity: parsedHeroQty,
                          level: parsedHeroLvl,
                          customAtkBonus: parsedHeroDmg,
                          awakened: heroAwakened,
                          bondLevel: parsedHeroBond,
                          mutation: heroMutation,
                          equipInSquad: heroEquipInSquad,
                        })
                      )
                    }
                    className="pixel-btn w-full py-2.5 text-xs font-pixel bg-gradient-to-b from-amber-300 to-amber-500 text-slate-950 font-bold cursor-pointer disabled:opacity-50"
                  >
                    FORJAR HERÓI ESCOLHIDO ({parsedHeroQty}x · Nv.{parsedHeroLvl.toLocaleString('pt-BR')})
                  </button>
                </div>
              </div>

              {/* Edit Existing Owned Hero */}
              {selectedOwnedHero && (
                <div className="bg-[#101422] border border-cyan-400/40 p-4 space-y-3">
                  <div className="font-pixel text-xs text-cyan-300">
                    2. Ajustar Nível, Dano & Mutação de Herói que Você Já Tem ({saveState.heroes.length})
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 items-end text-xs">
                    <label className="sm:col-span-2 space-y-1">
                      <span className="text-[10px] text-slate-300 block">Herói no Inventário</span>
                      <select
                        value={selectedOwnedHero.instanceId}
                        onChange={(e) => handleSelectOwnedHero(e.target.value)}
                        className="w-full bg-[#070A11] border border-[#344369] px-2.5 py-2 text-xs text-white"
                      >
                        {saveState.heroes.map((h) => {
                          const tpl = HERO_MAP[h.templateId];
                          return (
                            <option key={h.instanceId} value={h.instanceId}>
                              {tpl?.name || h.templateId} (Nv.{h.level} · +{formatCompactNumber(h.customAtkBonus || 0)} ATQ)
                            </option>
                          );
                        })}
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-300 block">Novo Nível (∞)</span>
                      <input
                        type="number"
                        min={1}
                        value={editHeroLvlInput}
                        onChange={(e) => setEditHeroLvlInput(e.target.value)}
                        className="w-full bg-[#070A11] border border-[#344369] px-2.5 py-2 font-mono-num text-white"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-300 block">Dano Extra (ATQ)</span>
                      <input
                        type="number"
                        min={0}
                        value={editHeroDmgInput}
                        onChange={(e) => setEditHeroDmgInput(e.target.value)}
                        className="w-full bg-[#070A11] border border-rose-400/40 px-2.5 py-2 font-mono-num text-white"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] text-fuchsia-300 block">Mutação</span>
                      <select
                        value={editHeroMutation}
                        onChange={(e) => setEditHeroMutation(e.target.value as HeroMutation)}
                        className="w-full bg-[#070A11] border border-fuchsia-400/40 px-2 py-2 text-xs text-white"
                      >
                        <option value="none">Normal</option>
                        {HERO_MUTATIONS.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <div className="flex items-center gap-2">
                      <label className="flex items-center gap-1.5 text-[11px] text-slate-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={editHeroAwakened}
                          onChange={(e) => setEditHeroAwakened(e.target.checked)}
                          className="accent-amber-400"
                        />
                        Desperto
                      </label>
                      <button
                        disabled={busyAction !== null}
                        onClick={() =>
                          runAction('Atualizar Herói', () =>
                            onUpdateOwnedHero({
                              instanceId: selectedOwnedHero.instanceId,
                              level: Math.max(1, Math.floor(Number(editHeroLvlInput) || 1)),
                              customAtkBonus: Math.max(0, Math.floor(Number(editHeroDmgInput) || 0)),
                              awakened: editHeroAwakened,
                              bondLevel: Math.max(1, Math.floor(Number(editHeroBondInput) || 1)),
                              mutation: editHeroMutation,
                            })
                          )
                        }
                        className="pixel-btn flex-1 py-2 px-3 text-xs font-pixel bg-cyan-400 text-slate-950 font-bold cursor-pointer disabled:opacity-50"
                      >
                        Aplicar
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ================= TAB 2: MASCOTES ESCOLHIDOS ================= */}
          {activeTab === 'pets' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-6 bg-[#101422] border border-emerald-400/30 p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-pixel text-xs text-emerald-300">
                    Escolha o Mascote ({filteredPets.length})
                  </span>
                  <div className="relative flex-1 max-w-[200px]">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={petSearch}
                      onChange={(e) => setPetSearch(e.target.value)}
                      placeholder="Buscar mascote..."
                      className="w-full bg-[#080B12] border border-[#2B3654] pl-8 pr-2 py-1.5 text-xs text-white"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-1">
                  {RARITY_FILTERS.filter((r) => r !== 'Uncommon').map((rf) => (
                    <button
                      key={rf}
                      onClick={() => setPetRarityFilter(rf)}
                      className={`px-2 py-1 text-[10px] font-pixel cursor-pointer border ${
                        petRarityFilter === rf
                          ? 'bg-emerald-400 text-slate-950 font-bold border-emerald-200'
                          : 'bg-[#161D30] text-slate-300 border-[#283250]'
                      }`}
                    >
                      {rf === 'ALL' ? 'Todos' : RARITY_COLORS[rf].label.split(' ')[0]}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-[340px] overflow-y-auto pixel-scroll pr-1">
                  {filteredPets.map((p) => {
                    const rc = RARITY_COLORS[p.rarity];
                    const active = p.id === selectedPetTpl.id;
                    return (
                      <button
                        key={p.id}
                        onClick={() => {
                          sfx.click();
                          setSelectedPetTplId(p.id);
                        }}
                        className={`p-2 border text-left flex items-center gap-2 cursor-pointer ${
                          active
                            ? 'bg-emerald-500/20 border-emerald-300 ring-1 ring-emerald-300'
                            : `${rc.bg} ${rc.border} opacity-85 hover:opacity-100`
                        }`}
                      >
                        <PetPixelSprite
                          species={p.species}
                          primaryColor={p.primaryColor}
                          secondaryColor={p.secondaryColor}
                          size={34}
                          className="shrink-0"
                        />
                        <div className="min-w-0">
                          <div className={`font-pixel text-[10px] ${rc.text} truncate`}>{p.name}</div>
                          <div className="text-[9px] text-slate-300 truncate">
                            {p.eventExclusive ? 'EVENTO · ' : ''}
                            {p.category}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="lg:col-span-6 bg-[#101422] border border-emerald-400/50 p-4 space-y-4">
                <div className="flex items-center gap-3.5 border-b border-white/10 pb-3">
                  <div className="p-2 bg-[#070A11] border border-emerald-400/50 shrink-0">
                    <PetPixelSprite
                      species={selectedPetTpl.species}
                      primaryColor={selectedPetTpl.primaryColor}
                      secondaryColor={selectedPetTpl.secondaryColor}
                      shiny={petShiny}
                      evolutionStage={petEvoStage}
                      size={68}
                    />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className={`font-pixel text-sm ${RARITY_COLORS[selectedPetTpl.rarity].text}`}>
                      {petShiny ? '★ Shiny ' : ''}
                      {selectedPetTpl.name}
                    </div>
                    <div className="text-[11px] font-mono-num text-emerald-300">
                      +{selectedPetTpl.atkPct}% ATQ · +{selectedPetTpl.hpPct}% HP · +{selectedPetTpl.spdFlat} VEL
                    </div>
                    <p className="text-[11px] text-slate-300">{selectedPetTpl.activeSkillDesc}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <label className="space-y-1">
                    <span className="text-[10px] font-pixel text-slate-300 block">Quantidade (1-20)</span>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={petQtyInput}
                      onChange={(e) => setPetQtyInput(e.target.value)}
                      className="w-full bg-[#070A11] border border-[#344369] px-3 py-2 font-mono-num text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[10px] font-pixel text-emerald-300 block">Nível (1 até ∞)</span>
                    <input
                      type="number"
                      min={1}
                      value={petLevelInput}
                      onChange={(e) => setPetLevelInput(e.target.value)}
                      className="w-full bg-[#070A11] border border-emerald-400/50 px-3 py-2 font-mono-num text-white"
                    />
                  </label>
                </div>

                <div className="space-y-1.5">
                  <span className="text-[10px] font-pixel text-slate-300 block">Estágio de Evolução</span>
                  <div className="grid grid-cols-3 gap-2">
                    {([1, 2, 3] as (1 | 2 | 3)[]).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setPetEvoStage(st)}
                        className={`py-2 text-xs font-pixel border cursor-pointer ${
                          petEvoStage === st
                            ? 'bg-emerald-400 text-slate-950 font-bold border-emerald-200'
                            : 'bg-[#161D30] text-slate-300 border-[#283250]'
                        }`}
                      >
                        Estágio {st}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4 text-xs">
                  <label className="flex items-center gap-2 cursor-pointer text-amber-200">
                    <input
                      type="checkbox"
                      checked={petShiny}
                      onChange={(e) => setPetShiny(e.target.checked)}
                      className="accent-amber-400"
                    />
                    Variante Shiny (+25% Status)
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer text-emerald-200">
                    <input
                      type="checkbox"
                      checked={petEquipNow}
                      onChange={(e) => setPetEquipNow(e.target.checked)}
                      className="accent-emerald-400"
                    />
                    Equipar na Arena
                  </label>
                </div>

                <button
                  disabled={busyAction !== null}
                  onClick={() =>
                    runAction(`Invocar ${parsedPetQty}x ${selectedPetTpl.name}`, () =>
                      onSummonPet({
                        templateId: selectedPetTpl.id,
                        quantity: parsedPetQty,
                        level: parsedPetLvl,
                        evolutionStage: petEvoStage,
                        shiny: petShiny,
                        equipNow: petEquipNow,
                      })
                    )
                  }
                  className="pixel-btn w-full py-2.5 text-xs font-pixel bg-emerald-400 text-slate-950 font-bold cursor-pointer disabled:opacity-50"
                >
                  INVOCAR MASCOTE ESCOLHIDO ({parsedPetQty}x)
                </button>
              </div>
            </div>
          )}

          {/* ================= TAB 3: ARMADURAS, ESPADAS & BRASÕES ================= */}
          {activeTab === 'gear' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Armaduras & Espadas */}
              <div className="bg-[#101422] border border-amber-400/40 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
                  <span className="font-pixel text-xs text-amber-300 flex items-center gap-1.5">
                    <Swords className="w-4 h-4" /> Escolher Armadura ou Espada
                  </span>
                  <input
                    type="text"
                    value={gearSearch}
                    onChange={(e) => setGearSearch(e.target.value)}
                    placeholder="Filtrar..."
                    className="w-36 bg-[#070A11] border border-[#2B3654] px-2 py-1 text-xs text-white"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-[180px] overflow-y-auto pixel-scroll pr-1">
                  {filteredGear.map((g) => {
                    const rc = RARITY_COLORS[g.rarity];
                    const active = g.id === selectedGearTpl.id;
                    return (
                      <button
                        key={g.id}
                        onClick={() => {
                          sfx.click();
                          setSelectedGearTplId(g.id);
                        }}
                        className={`p-2 border text-left cursor-pointer flex items-center gap-2 ${
                          active
                            ? 'bg-amber-500/20 border-amber-300'
                            : `${rc.bg} ${rc.border} opacity-85 hover:opacity-100`
                        }`}
                      >
                        <PixelItemImage
                          kind={g.slot === 'Relic' ? 'armor' : 'sword'}
                          rarity={g.rarity}
                          imageUrl={g.imageUrl}
                          alt={g.name}
                          size={32}
                        />
                        <div className="min-w-0">
                          <div className={`font-pixel text-[10px] ${rc.text} truncate`}>{g.name}</div>
                          <div className="text-[9px] text-slate-300 truncate">
                            {g.slot === 'Relic' ? 'Armadura / Relíquia' : 'Espada / Arma'} · +{g.atkBonus} ATQ
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <label className="space-y-1">
                    <span className="text-[10px] text-slate-300 block">Grau</span>
                    <select
                      value={gearGrade}
                      onChange={(e) => setGearGrade(e.target.value as GearGrade)}
                      className="w-full bg-[#070A11] border border-[#344369] px-2 py-1.5 font-pixel text-amber-300"
                    >
                      {(['D', 'C', 'B', 'A', 'S', 'X'] as GearGrade[]).map((gr) => (
                        <option key={gr} value={gr}>
                          Grau {gr}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-[10px] text-slate-300 block">Qualidade %</span>
                    <input
                      type="number"
                      min={10}
                      max={100}
                      value={gearRollPct}
                      onChange={(e) => setGearRollPct(e.target.value)}
                      className="w-full bg-[#070A11] border border-[#344369] px-2 py-1.5 font-mono-num text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[10px] text-slate-300 block">Melhoria (+0..10)</span>
                    <input
                      type="number"
                      min={0}
                      max={10}
                      value={gearUpgradeLvl}
                      onChange={(e) => setGearUpgradeLvl(e.target.value)}
                      className="w-full bg-[#070A11] border border-[#344369] px-2 py-1.5 font-mono-num text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[10px] text-slate-300 block">Quantidade</span>
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={gearQtyInput}
                      onChange={(e) => setGearQtyInput(e.target.value)}
                      className="w-full bg-[#070A11] border border-[#344369] px-2 py-1.5 font-mono-num text-white"
                    />
                  </label>
                </div>

                <label className="block space-y-1 text-xs">
                  <span className="text-[10px] text-slate-300 block">Equipar Direto em Herói (Opcional)</span>
                  <select
                    value={gearEquipHeroId}
                    onChange={(e) => setGearEquipHeroId(e.target.value)}
                    className="w-full bg-[#070A11] border border-[#344369] px-2.5 py-2 text-xs text-white"
                  >
                    <option value="">Apenas enviar para Bag</option>
                    {saveState.heroes.map((h) => (
                      <option key={h.instanceId} value={h.instanceId}>
                        {HERO_MAP[h.templateId]?.name || h.templateId} (Nv.{h.level})
                      </option>
                    ))}
                  </select>
                </label>

                <button
                  disabled={busyAction !== null}
                  onClick={() =>
                    runAction(`Forjar ${selectedGearTpl.name}`, () =>
                      onGrantGear({
                        templateId: selectedGearTpl.id,
                        grade: gearGrade,
                        rollPct: Math.max(10, Math.min(100, Math.floor(Number(gearRollPct) || 100))),
                        upgradeLevel: Math.max(0, Math.min(10, Math.floor(Number(gearUpgradeLvl) || 10))),
                        quantity: Math.max(1, Math.min(10, Math.floor(Number(gearQtyInput) || 1))),
                        equipHeroId: gearEquipHeroId || null,
                      })
                    )
                  }
                  className="pixel-btn w-full py-2.5 text-xs font-pixel bg-amber-400 text-slate-950 font-bold cursor-pointer disabled:opacity-50"
                >
                  FORJAR EQUIPAMENTO ESCOLHIDO
                </button>
              </div>

              {/* Brasões */}
              <div className="bg-[#101422] border border-violet-400/40 p-4 space-y-3 flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="font-pixel text-xs text-violet-300 flex items-center gap-1.5 border-b border-white/10 pb-2">
                    <Award className="w-4 h-4" /> Escolher Brasão Exclusivo
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-[210px] overflow-y-auto pixel-scroll pr-1">
                    {CREST_TEMPLATES.map((c) => {
                      const rc = RARITY_COLORS[c.rarity];
                      const active = c.id === selectedCrestTpl.id;
                      return (
                        <button
                          key={c.id}
                          onClick={() => {
                            sfx.click();
                            setSelectedCrestTplId(c.id);
                          }}
                          className={`p-2 border text-left cursor-pointer flex items-center gap-2 ${
                            active
                              ? 'bg-violet-500/25 border-violet-300'
                              : `${rc.bg} ${rc.border} opacity-85 hover:opacity-100`
                          }`}
                        >
                          <PixelItemImage
                            kind={c.rarity === 'Divine' || c.rarity === 'God' ? 'divine_symbol' : 'crest'}
                            rarity={c.rarity}
                            imageUrl={c.imageUrl}
                            alt={c.name}
                            size={32}
                          />
                          <div className="min-w-0">
                            <div className={`font-pixel text-[10px] ${rc.text} truncate`}>{c.name}</div>
                            <div className="text-[9px] text-slate-300 truncate">{c.specialDesc}</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-300 block">Quantidade (1-10)</span>
                      <input
                        type="number"
                        min={1}
                        max={10}
                        value={crestQtyInput}
                        onChange={(e) => setCrestQtyInput(e.target.value)}
                        className="w-full bg-[#070A11] border border-[#344369] px-2.5 py-2 font-mono-num text-white"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-300 block">Equipar em Herói</span>
                      <select
                        value={crestEquipHeroId}
                        onChange={(e) => setCrestEquipHeroId(e.target.value)}
                        className="w-full bg-[#070A11] border border-[#344369] px-2.5 py-2 text-xs text-white"
                      >
                        <option value="">Enviar para Bag</option>
                        {saveState.heroes.map((h) => (
                          <option key={h.instanceId} value={h.instanceId}>
                            {HERO_MAP[h.templateId]?.name || h.templateId}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                </div>

                <button
                  disabled={busyAction !== null}
                  onClick={() =>
                    runAction(`Conceder Brasão ${selectedCrestTpl.name}`, () =>
                      onGrantCrest({
                        templateId: selectedCrestTpl.id,
                        quantity: Math.max(1, Math.min(10, Math.floor(Number(crestQtyInput) || 1))),
                        equipHeroId: crestEquipHeroId || null,
                      })
                    )
                  }
                  className="pixel-btn w-full py-2.5 text-xs font-pixel bg-violet-400 text-slate-950 font-bold cursor-pointer disabled:opacity-50"
                >
                  CONCEDER BRASÃO ESCOLHIDO
                </button>
              </div>
            </div>
          )}

          {/* ================= TAB 4: ANIMES, RECURSOS & CONTA ================= */}
          {activeTab === 'world' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Specific Anime World & Stage Unlock */}
                <div className="bg-[#101422] border border-sky-400/40 p-4 space-y-3">
                  <div className="font-pixel text-xs text-sky-300 flex items-center gap-1.5 border-b border-white/10 pb-2">
                    <Globe2 className="w-4 h-4" /> Escolher Mundo de Anime & Fase
                  </div>
                  <label className="block space-y-1 text-xs">
                    <span className="text-[10px] text-slate-300 block">Anime / Mapa</span>
                    <select
                      value={selectedMapIdx}
                      onChange={(e) => setSelectedMapIdx(Number(e.target.value))}
                      className="w-full bg-[#070A11] border border-[#344369] px-2.5 py-2 text-xs text-white"
                    >
                      {STORY_MAPS.map((m, idx) => (
                        <option key={m.id} value={idx}>
                          Mundo {m.world} · {m.index}. {m.name} (Boss: {m.bossName})
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-300 block">
                        Fase no Mapa (1-{STORY_STAGES_PER_MAP})
                      </span>
                      <select
                        value={selectedStageInMap}
                        onChange={(e) => setSelectedStageInMap(Number(e.target.value))}
                        className="w-full bg-[#070A11] border border-[#344369] px-2.5 py-2 text-xs text-white"
                      >
                        {Array.from({ length: STORY_STAGES_PER_MAP }, (_, i) => i + 1).map((st) => (
                          <option key={st} value={st}>
                            {st % 5 === 0 ? `Fase ${st} (Chefe)` : `Fase ${st}`}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-300 block">Fragmentos deste Mapa</span>
                      <input
                        type="number"
                        min={0}
                        max={99999}
                        value={worldFragsInput}
                        onChange={(e) => setWorldFragsInput(e.target.value)}
                        className="w-full bg-[#070A11] border border-[#344369] px-2.5 py-2 font-mono-num text-white"
                      />
                    </label>
                  </div>
                  <button
                    disabled={busyAction !== null}
                    onClick={() =>
                      runAction(`Liberar ${STORY_MAPS[selectedMapIdx]?.name}`, () =>
                        onUnlockWorld({
                          mapIdx: selectedMapIdx,
                          stageInMap: selectedStageInMap,
                          grantFragments: Math.max(0, Math.floor(Number(worldFragsInput) || 0)),
                        })
                      )
                    }
                    className="pixel-btn w-full py-2.5 text-xs font-pixel bg-sky-400 text-slate-950 font-bold cursor-pointer disabled:opacity-50"
                  >
                    DESBLOQUEAR ANIME ESCOLHIDO
                  </button>
                </div>

                {/* Specific Resource & Amount */}
                <div className="bg-[#101422] border border-amber-400/40 p-4 space-y-3">
                  <div className="font-pixel text-xs text-amber-300 flex items-center gap-1.5 border-b border-white/10 pb-2">
                    <Coins className="w-4 h-4" /> Escolher Recurso & Quantidade Exata
                  </div>
                  <label className="block space-y-1 text-xs">
                    <span className="text-[10px] text-slate-300 block">Recurso / Moeda</span>
                    <select
                      value={selectedResourceKey}
                      onChange={(e) => setSelectedResourceKey(e.target.value as AdminResourceKey)}
                      className="w-full bg-[#070A11] border border-[#344369] px-2.5 py-2 text-xs text-white"
                    >
                      {RESOURCE_OPTIONS.map((opt) => (
                        <option key={opt.key} value={opt.key}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-300 block">Quantidade</span>
                      <input
                        type="number"
                        min={0}
                        value={resourceAmountInput}
                        onChange={(e) => setResourceAmountInput(e.target.value)}
                        className="w-full bg-[#070A11] border border-[#344369] px-2.5 py-2 font-mono-num text-white"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-300 block">Operação</span>
                      <select
                        value={resourceMode}
                        onChange={(e) => setResourceMode(e.target.value as 'add' | 'set')}
                        className="w-full bg-[#070A11] border border-[#344369] px-2.5 py-2 text-xs text-white"
                      >
                        <option value="add">Adicionar (+)</option>
                        <option value="set">Definir Valor (=)</option>
                      </select>
                    </label>
                  </div>
                  <button
                    disabled={busyAction !== null}
                    onClick={() =>
                      runAction('Ajustar Recurso', () =>
                        onAdjustResource({
                          resourceKey: selectedResourceKey,
                          amount: Math.max(0, Math.floor(Number(resourceAmountInput) || 0)),
                          mode: resourceMode,
                        })
                      )
                    }
                    className="pixel-btn w-full py-2.5 text-xs font-pixel bg-amber-400 text-slate-950 font-bold cursor-pointer disabled:opacity-50"
                  >
                    APLICAR RECURSO ESCOLHIDO
                  </button>
                </div>
              </div>

              {/* Account Level (∞), Squad Slots & Roulette Luck */}
              <div className="bg-[#101422] border border-fuchsia-400/40 p-4 space-y-3">
                <div className="font-pixel text-xs text-fuchsia-300 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4" /> Nível da Conta (∞), Slots & Sorte na Roleta
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end text-xs">
                  <label className="space-y-1">
                    <span className="text-[10px] text-slate-300 block">Nível da Conta (1 até ∞)</span>
                    <input
                      type="number"
                      min={1}
                      value={accountLvlInput}
                      onChange={(e) => setAccountLvlInput(e.target.value)}
                      className="w-full bg-[#070A11] border border-cyan-400/40 px-2.5 py-2 font-mono-num text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[10px] text-slate-300 block">Slots da Equipe (4-6)</span>
                    <select
                      value={accountSlotsInput}
                      onChange={(e) => setAccountSlotsInput(e.target.value)}
                      className="w-full bg-[#070A11] border border-[#344369] px-2.5 py-2 text-xs text-white"
                    >
                      <option value="4">4 Slots</option>
                      <option value="5">5 Slots</option>
                      <option value="6">6 Slots</option>
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-[10px] text-slate-300 block">Nível de Sorte (0-{MAX_LUCK_LEVEL})</span>
                    <input
                      type="number"
                      min={0}
                      max={MAX_LUCK_LEVEL}
                      value={accountLuckInput}
                      onChange={(e) => setAccountLuckInput(e.target.value)}
                      className="w-full bg-[#070A11] border border-lime-400/40 px-2.5 py-2 font-mono-num text-white"
                    />
                  </label>
                  <button
                    disabled={busyAction !== null}
                    onClick={() =>
                      runAction('Configurações da Conta', () =>
                        onUpdateAccountSettings({
                          playerLevel: Math.max(1, Math.floor(Number(accountLvlInput) || 1)),
                          unlockedSquadSlots: Math.max(4, Math.min(MAX_SQUAD_SLOTS, Math.floor(Number(accountSlotsInput) || 4))),
                          luckLevel: Math.max(0, Math.min(MAX_LUCK_LEVEL, Math.floor(Number(accountLuckInput) || 0))),
                        })
                      )
                    }
                    className="pixel-btn py-2.5 px-4 text-xs font-pixel bg-fuchsia-400 text-slate-950 font-bold cursor-pointer disabled:opacity-50"
                  >
                    Aplicar Conta
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ================= TAB 5: IP SECURITY ================= */}
          {activeTab === 'security' && (
            <div className="bg-[#101422] border border-amber-400/40 p-4 space-y-3">
              <div className="font-pixel text-xs text-amber-300 flex items-center gap-2">
                <Network className="w-4 h-4" /> Endereços IP com Acesso Administrativo ({adminStatus.allowedIps?.length || 1})
              </div>
              <p className="text-xs text-slate-300">
                Apenas quem entra a partir dos endereços IP abaixo enxerga e pode executar comandos deste painel exclusivo.
              </p>
              <div className="flex flex-wrap gap-2">
                {(adminStatus.allowedIps || []).map((ip) => (
                  <div
                    key={ip}
                    className="bg-[#070A11] border border-emerald-400/50 px-3 py-1.5 text-xs font-mono-num text-emerald-200 flex items-center gap-2"
                  >
                    <span>{ip}</span>
                    {(adminStatus.allowedIps?.length || 0) > 1 && (
                      <button
                        onClick={() =>
                          runAction(`Remover IP ${ip}`, async () => {
                            const err = await onManageIp('remove', ip);
                            if (err) throw new Error(err);
                          })
                        }
                        title="Remover IP"
                        className="text-rose-400 hover:text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <input
                  type="text"
                  value={newIpInput}
                  onChange={(e) => setNewIpInput(e.target.value)}
                  placeholder="Ex: 177.20.45.10"
                  className="flex-1 min-w-[200px] bg-[#070A11] border border-[#344369] px-3 py-2 text-xs font-mono-num text-white"
                />
                <button
                  disabled={busyAction !== null || !newIpInput.trim()}
                  onClick={handleAddIp}
                  className="pixel-btn px-4 py-2 text-xs font-pixel bg-emerald-400 text-slate-950 font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5" /> Autorizar IP
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
