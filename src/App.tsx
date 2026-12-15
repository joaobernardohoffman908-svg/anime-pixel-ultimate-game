import React, { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Cloud,
  CloudOff,
  Coins,
  Crown,
  Gem,
  Gift,
  KeyRound,
  LogIn,
  LogOut,
  Music,
  Network,
  RefreshCw,
  Shield,
  Sparkles,
  Swords,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  AdminAccountSettingsPayload,
  AdminAdjustResourcePayload,
  AdminForgeHeroPayload,
  AdminGrantCrestPayload,
  AdminGrantGearPayload,
  AdminPanelModal,
  AdminStatusInfo,
  AdminSummonPetPayload,
  AdminUnlockWorldPayload,
  AdminUpdateHeroPayload,
} from './components/AdminPanelModal';
import { BattleArena, BattleRewardPayload, RobloxMenuTab } from './components/BattleArena';
import { CodesModal } from './components/CodesModal';
import { CodexAndQuestsView } from './components/CodexAndQuestsView';
import { ForgeAndCrestsView } from './components/ForgeAndCrestsView';
import { PWAInstallButton, OfflineIndicator } from './components/PWAInstallButton';
import { ShopAndRouletteView } from './components/ShopAndRouletteView';
import { StudioSplashScreen } from './components/StudioSplashScreen';
import { TeamView } from './components/TeamView';
import { TitleLoginScreen } from './components/TitleLoginScreen';
import { HERO_MAP } from './data/heroes';
import {
  EVENT_CONFIG,
  EVENT_MISSIONS,
  EventShopItem,
  GEAR_MAP,
  HERO_MUTATION_MAP,
  PromoCode,
  QUEST_DEFS,
  RAIDS,
  SHOP_SKILL_MAP,
  ShopBundleItem,
  ShopSwordItem,
  STORY_MAPS,
  TEAM_UP_BONUSES,
} from './data/worldsAndSystems';
import {
  auth,
  checkGoogleRedirectResult,
  formatFirebaseAuthError,
  isEmbeddedAndroidWebView,
  signInWithGoogle,
  signOutUser,
} from './firebase';
import {
  BattleMode,
  Difficulty,
  HeroMutation,
  OwnedCrest,
  OwnedGear,
  OwnedHero,
  OwnedPet,
  Rarity,
  SaveState,
} from './types/game';
import {
  fetchServerVersionInfo,
  formatFirestoreUserMessage,
  getLocalSaveModifiedMs,
  getOrCreateDeviceAccountId,
  loadCloudPlayerAccount,
  loadGuestAccountFromServer,
  markLocalSaveModified,
  migrateSaveState,
  pickBestSaveState,
  saveCloudPlayerAccount,
  SERVER_SAVE_VERSION,
  syncGuestAccountToServer,
} from './utils/cloudSync';
import {
  computeHeroStats,
  createInitialSaveState,
  EVENT_HERO_SPIN_COST_1,
  EVENT_HERO_SPIN_COST_5,
  EVENT_PET_SPIN_COST_1,
  EVENT_PET_SPIN_COST_5,
  formatCompactNumber,
  getActiveTeamUps,
  getEffectiveSaiyanStage,
  getHeroSellValue,
  HERO_SPIN_COST_1,
  HERO_SPIN_COST_5,
  loadSaveState,
  LUCK_UPGRADE_COSTS,
  MAX_INFINITE_WAVE,
  MAX_LUCK_LEVEL,
  MAX_RAID_STAGE,
  MAX_SQUAD_SLOTS,
  persistSaveState,
  PET_SPIN_COST_1,
  PET_SPIN_COST_5,
  rollCrest,
  rollEventHero,
  rollEventPet,
  rollGearStats,
  rollPetFromEgg,
  rollSummonHero,
  SAIYAN_STAGES,
  SQUAD_SLOT_COSTS,
  STORY_STAGES_PER_MAP,
  uid,
} from './utils/gameMath';
import { sfx } from './utils/sound';

const MENU_TITLES: Record<RobloxMenuTab, string> = {
  play: 'JOGAR · SELECIONAR MODO & FASE',
  heroes: 'HERÓIS · EQUIPE & DESPERTAR',
  bag: 'BAG · FORJA, ESPADAS & BRASÕES',
  pets: 'MASCOTES · OVOS & EVOLUÇÃO',
  guild: 'GUILDA · SINERGIAS & MISSÕES',
  more: 'MAIS · ÍNDICE, CÓDIGOS & ÁUDIO',
  shop: 'ROLETA, EVENTO & LOJA',
};

export function App() {
  const [screenPhase, setScreenPhase] = useState<'studio_splash' | 'login' | 'playing'>('studio_splash');
  const [saveState, setSaveState] = useState<SaveState>(() => migrateSaveState(loadSaveState()));
  const [activeModal, setActiveModal] = useState<RobloxMenuTab | null>(null);
  const [shopInitialTab, setShopInitialTab] = useState<
    'hero_wheel' | 'pet_wheel' | 'swords' | 'market' | 'abilities' | 'event'
  >('hero_wheel');
  const [codesOpen, setCodesOpen] = useState(false);
  const [bgmEnabled, setBgmEnabled] = useState(true);

  // IP-Gated Admin State
  const [adminStatus, setAdminStatus] = useState<AdminStatusInfo | null>(null);
  const [adminOpen, setAdminOpen] = useState(false);
  const [adminPasscodeInput, setAdminPasscodeInput] = useState('');
  const [adminAuthMsg, setAdminAuthMsg] = useState<string | null>(null);
  const [adminAuthBusy, setAdminAuthBusy] = useState(false);

  // Cloud Account & Small Server Sync State
  const deviceAccountId = useMemo(() => getOrCreateDeviceAccountId(), []);
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<'synced' | 'syncing' | 'local' | 'error'>('local');
  const [cloudMessage, setCloudMessage] = useState<string | null>(null);
  const [serverVersion, setServerVersion] = useState<number>(SERVER_SAVE_VERSION);
  const hasCloudDocRef = useRef<boolean>(false);
  const saveStateRef = useRef<SaveState>(saveState);
  const bgmEnabledRef = useRef<boolean>(bgmEnabled);
  saveStateRef.current = saveState;
  bgmEnabledRef.current = bgmEnabled;

  // Arena Mode & Stage State (controlled via JOGAR window and seamless auto-advance, up to 1,000 stages)
  const [mode, setMode] = useState<BattleMode>('story');
  const [selectedMapIdx, setSelectedMapIdx] = useState<number>(() =>
    Math.min(STORY_MAPS.length - 1, Math.floor(loadSaveState().progress.highestStoryStage / STORY_STAGES_PER_MAP))
  );
  const [selectedStageInMap, setSelectedStageInMap] = useState<number>(
    () => (loadSaveState().progress.highestStoryStage % STORY_STAGES_PER_MAP) + 1
  );
  const [storyStageRange, setStoryStageRange] = useState<number>(0);
  const [infiniteStartWave, setInfiniteStartWave] = useState<number>(1);
  const [difficulty, setDifficulty] = useState<Difficulty>('Normal');
  const [selectedRaidId, setSelectedRaidId] = useState<'gun_devil' | 'twin_devils' | 'siege_golem'>('gun_devil');
  const [selectedRaidStage, setSelectedRaidStage] = useState<number>(1);

  // Check small server version, IP Admin status & recover device account backup on startup/mobile reload
  const refreshAdminStatus = async (): Promise<AdminStatusInfo | null> => {
    try {
      const res = await fetch('/api/admin/status');
      if (!res.ok) return null;
      const data = (await res.json()) as AdminStatusInfo;
      setAdminStatus(data);
      return data;
    } catch {
      return null;
    }
  };

  useEffect(() => {
    let active = true;
    (async () => {
      const verInfo = await fetchServerVersionInfo();
      if (active && verInfo?.serverVersion) {
        setServerVersion(verInfo.serverVersion);
      }
      await refreshAdminStatus();
      const remoteGuest = await loadGuestAccountFromServer(deviceAccountId);
      if (active && remoteGuest?.saveState) {
        const best = pickBestSaveState(
          saveStateRef.current,
          getLocalSaveModifiedMs(),
          remoteGuest.saveState,
          remoteGuest.updatedAt
        );
        setSaveState(migrateSaveState(best));
      }
    })();
    return () => {
      active = false;
    };
  }, [deviceAccountId]);

  // Complete any pending mobile redirect login & listen to Firebase Auth state
  useEffect(() => {
    checkGoogleRedirectResult().then(({ errorMessage }) => {
      if (errorMessage) {
        setCloudSyncStatus('error');
        setCloudMessage(errorMessage);
      }
    });

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setCloudUser(null);
        hasCloudDocRef.current = false;
        setCloudSyncStatus('local');
        return;
      }

      setCloudUser(user);
      setCloudSyncStatus('syncing');
      setCloudMessage(null);

      try {
        const loaded = await loadCloudPlayerAccount(user.uid);
        if (loaded.exists && loaded.saveState) {
          hasCloudDocRef.current = true;
          const best = pickBestSaveState(
            saveStateRef.current,
            getLocalSaveModifiedMs(),
            loaded.saveState,
            loaded.clientUpdatedAtMs
          );
          const migrated = migrateSaveState(best);
          setSaveState(migrated);
          setBgmEnabled(loaded.bgmEnabled);
          persistSaveState(migrated);
          setCloudSyncStatus('synced');
        } else {
          hasCloudDocRef.current = false;
          await saveCloudPlayerAccount(user, saveStateRef.current, bgmEnabledRef.current, false);
          hasCloudDocRef.current = true;
          setCloudSyncStatus('synced');
        }
      } catch (err) {
        setCloudSyncStatus('error');
        setCloudMessage(formatFirestoreUserMessage(err));
      }
    });

    return () => unsubscribe();
  }, []);

  // Debounce localStorage serialization + Express/Firestore sync so combat never stutters on mobile
  useEffect(() => {
    sfx.sfxEnabled = saveState.soundEnabled;
    markLocalSaveModified();

    const localTimer = window.setTimeout(() => {
      persistSaveState(saveStateRef.current);
    }, 450);

    const cloudTimer = window.setTimeout(async () => {
      await syncGuestAccountToServer(deviceAccountId, saveStateRef.current);
      if (cloudUser) {
        setCloudSyncStatus('syncing');
        try {
          await saveCloudPlayerAccount(cloudUser, saveStateRef.current, bgmEnabledRef.current, hasCloudDocRef.current);
          hasCloudDocRef.current = true;
          setCloudSyncStatus('synced');
        } catch (err) {
          setCloudSyncStatus('error');
          setCloudMessage(formatFirestoreUserMessage(err));
        }
      }
    }, 1500);

    return () => {
      clearTimeout(localTimer);
      clearTimeout(cloudTimer);
    };
  }, [saveState, bgmEnabled, cloudUser, deviceAccountId]);

  useEffect(() => {
    const flushSave = () => persistSaveState(saveStateRef.current);
    window.addEventListener('beforeunload', flushSave);
    window.addEventListener('pagehide', flushSave);
    return () => {
      flushSave();
      window.removeEventListener('beforeunload', flushSave);
      window.removeEventListener('pagehide', flushSave);
    };
  }, []);

  useEffect(() => {
    const canPlayBgm = bgmEnabled && screenPhase === 'playing';
    sfx.bgmAutoStartAllowed = screenPhase === 'playing';
    sfx.setBgmEnabled(canPlayBgm);
  }, [bgmEnabled, screenPhase]);

  useEffect(() => {
    return () => {
      sfx.stopMusic();
    };
  }, []);

  const handleGoogleSignIn = async () => {
    sfx.click();
    setCloudMessage(null);
    setCloudSyncStatus('syncing');
    try {
      const cred = await signInWithGoogle();
      if (!cred) {
        setCloudMessage('Redirecionando para o login Google...');
      }
    } catch (err) {
      setCloudSyncStatus(cloudUser ? 'synced' : 'local');
      setCloudMessage(formatFirebaseAuthError(err));
    }
  };

  const handleGoogleSignOut = async () => {
    sfx.click();
    await signOutUser();
    setCloudMessage('Você desconectou sua conta Google. O progresso local e do servidor continua salvo.');
  };

  const handleManualSyncNow = async () => {
    sfx.click();
    setCloudMessage(null);
    setCloudSyncStatus('syncing');
    const serverOk = await syncGuestAccountToServer(deviceAccountId, saveStateRef.current);
    if (cloudUser) {
      try {
        await saveCloudPlayerAccount(
          cloudUser,
          saveStateRef.current,
          bgmEnabledRef.current,
          hasCloudDocRef.current
        );
        hasCloudDocRef.current = true;
        setCloudSyncStatus('synced');
        setCloudMessage('Conta sincronizada no Firebase e no servidor com sucesso!');
      } catch (err) {
        setCloudSyncStatus('error');
        setCloudMessage(formatFirestoreUserMessage(err));
      }
    } else {
      setCloudSyncStatus('local');
      setCloudMessage(
        serverOk
          ? 'Salvo no servidor local! Entre com Google para salvar também no Firebase entre dispositivos.'
          : 'Salvo no navegador local.'
      );
    }
  };

  const activeTeamUps = useMemo(
    () => getActiveTeamUps(saveState.squad, saveState.heroes),
    [saveState.squad, saveState.heroes]
  );

  const handleApplyBattleRewards = (rewards: BattleRewardPayload) => {
    setSaveState((prev) => {
      let nextXp = prev.progress.playerXp + rewards.playerXp;
      let nextLvl = prev.progress.playerLevel;
      while (nextXp >= nextLvl * 150) {
        nextXp -= nextLvl * 150;
        nextLvl += 1;
      }

      const nextFragments = { ...prev.resources.fragments };
      if (rewards.fragmentMapId && rewards.fragments) {
        nextFragments[rewards.fragmentMapId] =
          (nextFragments[rewards.fragmentMapId] || 0) + rewards.fragments;
      }

      const nextStars = { ...prev.progress.stageStars };
      if (rewards.storyStarsKey) {
        nextStars[rewards.storyStarsKey] = 3;
      }

      const nextHighestStory =
        rewards.storyStageClearedIndex !== undefined
          ? Math.min(
              STORY_MAPS.length * STORY_STAGES_PER_MAP,
              Math.max(prev.progress.highestStoryStage, rewards.storyStageClearedIndex + 1)
            )
          : prev.progress.highestStoryStage;

      const nextInfBest =
        rewards.infiniteWaveReached !== undefined
          ? Math.min(
              MAX_INFINITE_WAVE,
              Math.max(prev.progress.infiniteBestWave, rewards.infiniteWaveReached)
            )
          : prev.progress.infiniteBestWave;

      const nextRaidBest = { ...(prev.progress.raidBestStages || {}) };
      if (rewards.raidMedalType && rewards.raidStageCleared !== undefined) {
        nextRaidBest[rewards.raidMedalType] = Math.min(
          MAX_RAID_STAGE,
          Math.max(nextRaidBest[rewards.raidMedalType] || 0, rewards.raidStageCleared)
        );
      }

      return {
        ...prev,
        resources: {
          ...prev.resources,
          gems: prev.resources.gems + rewards.gems,
          gold: prev.resources.gold + rewards.gold,
          ore: prev.resources.ore + rewards.ore,
          crestTokens: prev.resources.crestTokens + rewards.crestTokens,
          mythicTokens: prev.resources.mythicTokens + rewards.mythicTokens,
          xpScrollsSmall: prev.resources.xpScrollsSmall + rewards.xpScrollsSmall,
          xpScrollsLarge: prev.resources.xpScrollsLarge + rewards.xpScrollsLarge,
          petEggs: prev.resources.petEggs + rewards.petEggs,
          beastEggs: prev.resources.beastEggs + rewards.beastEggs,
          petEvoStones: prev.resources.petEvoStones + (rewards.petEvoStones || 0),
          heroSpinTickets: prev.resources.heroSpinTickets + (rewards.heroSpinTickets || 0),
          petSpinTickets: prev.resources.petSpinTickets + (rewards.petSpinTickets || 0),
          eventTokens: (prev.resources.eventTokens || 0) + (rewards.eventTokens || 0),
          gunDevilMedals:
            prev.resources.gunDevilMedals + (rewards.raidMedalType === 'gun_devil' ? rewards.raidMedals || 0 : 0),
          twinDevilsMedals:
            prev.resources.twinDevilsMedals + (rewards.raidMedalType === 'twin_devils' ? rewards.raidMedals || 0 : 0),
          siegeGolemMedals:
            prev.resources.siegeGolemMedals + (rewards.raidMedalType === 'siege_golem' ? rewards.raidMedals || 0 : 0),
          fragments: nextFragments,
        },
        gearInventory: rewards.newGear ? [rewards.newGear, ...prev.gearInventory] : prev.gearInventory,
        progress: {
          ...prev.progress,
          playerLevel: nextLvl,
          playerXp: nextXp,
          highestStoryStage: nextHighestStory,
          stageStars: nextStars,
          infiniteBestWave: nextInfBest,
          raidBestStages: nextRaidBest,
          stats: {
            ...prev.progress.stats,
            battlesWon: prev.progress.stats.battlesWon + 1,
            raidsCleared: prev.progress.stats.raidsCleared + (rewards.isRaidClear ? 1 : 0),
          },
        },
      };
    });
  };

  const handleSpinHeroWheel = (
    count: 1 | 5,
    useTickets: boolean
  ): { instanceId: string; templateId: string; rarity: Rarity; isNew: boolean }[] => {
    const costGems = count === 1 ? HERO_SPIN_COST_1 : HERO_SPIN_COST_5;
    if (useTickets && saveState.resources.heroSpinTickets < count) return [];
    if (!useTickets && saveState.resources.gems < costGems) return [];

    let pLeg = saveState.progress.summonPityLegendary;
    let pMyth = saveState.progress.summonPityMythic;
    let pSec = saveState.progress.summonPitySecret;
    const luckLevel = saveState.progress.luckLevel || 0;
    const known = new Set(saveState.discoveredHeroIds);
    const templateToInstance = new Map<string, string>(
      saveState.heroes.map((h) => [h.templateId, h.instanceId])
    );
    const items: { instanceId: string; templateId: string; rarity: Rarity; isNew: boolean }[] = [];

    for (let i = 0; i < count; i++) {
      const pull = rollSummonHero(pLeg, pMyth, pSec, undefined, luckLevel);
      const isNew = !known.has(pull.templateId);
      known.add(pull.templateId);
      let instanceId = templateToInstance.get(pull.templateId);
      if (!instanceId) {
        instanceId = uid('hero');
        templateToInstance.set(pull.templateId, instanceId);
      }
      items.push({ instanceId, templateId: pull.templateId, rarity: pull.rarity, isNew });
      pLeg = pull.resetLeg ? 0 : pLeg + 1;
      pMyth = pull.resetMythic ? 0 : pMyth + 1;
      pSec = pull.resetSecret ? 0 : pSec + 1;
    }

    setSaveState((prev) => {
      const updatedHeroes = [...prev.heroes];
      items.forEach((res) => {
        const existingIdx = updatedHeroes.findIndex((h) => h.templateId === res.templateId);
        if (existingIdx >= 0) {
          updatedHeroes[existingIdx] = {
            ...updatedHeroes[existingIdx],
            shards: updatedHeroes[existingIdx].shards + 15,
          };
        } else {
          updatedHeroes.push({
            instanceId: res.instanceId,
            templateId: res.templateId,
            level: 1,
            xp: 0,
            awakened: false,
            bondLevel: 1,
            shards: 0,
            mutation: 'none',
            weaponGearId: null,
            relicGearId: null,
            crestId: null,
          });
        }
      });

      return {
        ...prev,
        resources: {
          ...prev.resources,
          gems: useTickets ? prev.resources.gems : prev.resources.gems - costGems,
          heroSpinTickets: useTickets
            ? prev.resources.heroSpinTickets - count
            : prev.resources.heroSpinTickets,
        },
        heroes: updatedHeroes,
        discoveredHeroIds: Array.from(known),
        progress: {
          ...prev.progress,
          summonPityLegendary: pLeg,
          summonPityMythic: pMyth,
          summonPitySecret: pSec,
          stats: {
            ...prev.progress.stats,
            summonsDone: prev.progress.stats.summonsDone + count,
          },
        },
      };
    });

    return items;
  };

  const handleSpinPetWheel = (
    count: 1 | 5,
    useTickets: boolean
  ): { instanceId: string; templateId: string; shiny: boolean }[] => {
    const costGems = count === 1 ? PET_SPIN_COST_1 : PET_SPIN_COST_5;
    if (useTickets && saveState.resources.petSpinTickets < count) return [];
    if (!useTickets && saveState.resources.gems < costGems) return [];

    const luckLevel = saveState.progress.luckLevel || 0;
    const created: OwnedPet[] = [];
    for (let i = 0; i < count; i++) {
      const rolled = rollPetFromEgg(Math.random() < 0.48, luckLevel);
      created.push({
        instanceId: uid('pet'),
        templateId: rolled.templateId,
        shiny: rolled.shiny,
        level: 1,
        evolutionStage: 1,
      });
    }

    setSaveState((prev) => ({
      ...prev,
      resources: {
        ...prev.resources,
        gems: useTickets ? prev.resources.gems : prev.resources.gems - costGems,
        petSpinTickets: useTickets
          ? prev.resources.petSpinTickets - count
          : prev.resources.petSpinTickets,
      },
      pets: [...created, ...prev.pets],
      discoveredPetIds: Array.from(
        new Set([...prev.discoveredPetIds, ...created.map((p) => p.templateId)])
      ),
    }));

    return created.map((p) => ({
      instanceId: p.instanceId,
      templateId: p.templateId,
      shiny: p.shiny,
    }));
  };

  const handleSpinEventHeroWheel = (
    count: 1 | 5
  ): { instanceId: string; templateId: string; rarity: Rarity; isNew: boolean }[] => {
    if (Date.now() >= EVENT_CONFIG.endsAtMs) return [];
    const cost = count === 1 ? EVENT_HERO_SPIN_COST_1 : EVENT_HERO_SPIN_COST_5;
    if ((saveState.resources.eventTokens || 0) < cost) return [];

    const luckLevel = saveState.progress.luckLevel || 0;
    const known = new Set(saveState.discoveredHeroIds);
    const templateToInstance = new Map<string, string>(
      saveState.heroes.map((h) => [h.templateId, h.instanceId])
    );
    const items: { instanceId: string; templateId: string; rarity: Rarity; isNew: boolean }[] = [];

    for (let i = 0; i < count; i++) {
      const pull = rollEventHero(luckLevel);
      const isNew = !known.has(pull.templateId);
      known.add(pull.templateId);
      let instanceId = templateToInstance.get(pull.templateId);
      if (!instanceId) {
        instanceId = uid('hero');
        templateToInstance.set(pull.templateId, instanceId);
      }
      items.push({ instanceId, templateId: pull.templateId, rarity: pull.rarity, isNew });
    }

    setSaveState((prev) => {
      const updatedHeroes = [...prev.heroes];
      items.forEach((res) => {
        const existingIdx = updatedHeroes.findIndex((h) => h.templateId === res.templateId);
        if (existingIdx >= 0) {
          updatedHeroes[existingIdx] = {
            ...updatedHeroes[existingIdx],
            shards: updatedHeroes[existingIdx].shards + 15,
          };
        } else {
          updatedHeroes.push({
            instanceId: res.instanceId,
            templateId: res.templateId,
            level: 1,
            xp: 0,
            awakened: false,
            bondLevel: 1,
            shards: 0,
            mutation: 'none',
            weaponGearId: null,
            relicGearId: null,
            crestId: null,
          });
        }
      });

      return {
        ...prev,
        resources: {
          ...prev.resources,
          eventTokens: (prev.resources.eventTokens || 0) - cost,
        },
        heroes: updatedHeroes.slice(0, 300),
        discoveredHeroIds: Array.from(known),
        progress: {
          ...prev.progress,
          stats: {
            ...prev.progress.stats,
            summonsDone: prev.progress.stats.summonsDone + count,
          },
        },
      };
    });

    return items;
  };

  const handleSpinEventPetWheel = (
    count: 1 | 5
  ): { instanceId: string; templateId: string; shiny: boolean }[] => {
    if (Date.now() >= EVENT_CONFIG.endsAtMs) return [];
    const cost = count === 1 ? EVENT_PET_SPIN_COST_1 : EVENT_PET_SPIN_COST_5;
    if ((saveState.resources.eventTokens || 0) < cost) return [];

    const luckLevel = saveState.progress.luckLevel || 0;
    const created: OwnedPet[] = [];
    for (let i = 0; i < count; i++) {
      const rolled = rollEventPet(luckLevel);
      created.push({
        instanceId: uid('pet'),
        templateId: rolled.templateId,
        shiny: rolled.shiny,
        level: 1,
        evolutionStage: 1,
      });
    }

    setSaveState((prev) => ({
      ...prev,
      resources: {
        ...prev.resources,
        eventTokens: (prev.resources.eventTokens || 0) - cost,
      },
      pets: [...created, ...prev.pets].slice(0, 300),
      discoveredPetIds: Array.from(
        new Set([...prev.discoveredPetIds, ...created.map((p) => p.templateId)])
      ),
    }));

    return created.map((p) => ({
      instanceId: p.instanceId,
      templateId: p.templateId,
      shiny: p.shiny,
    }));
  };

  const handleBuySword = (item: ShopSwordItem) => {
    setSaveState((prev) => {
      if (item.currency === 'gold' && prev.resources.gold < item.price) return prev;
      if (item.currency === 'gems' && prev.resources.gems < item.price) return prev;

      const rolled = rollGearStats();
      const newGear: OwnedGear = {
        instanceId: uid('gear'),
        templateId: item.templateId,
        grade: rolled.grade,
        rollPct: Math.max(45, rolled.rollPct),
        upgradeLevel: 0,
      };
      return {
        ...prev,
        resources: {
          ...prev.resources,
          gold: item.currency === 'gold' ? prev.resources.gold - item.price : prev.resources.gold,
          gems: item.currency === 'gems' ? prev.resources.gems - item.price : prev.resources.gems,
        },
        gearInventory: [newGear, ...prev.gearInventory],
      };
    });
  };

  const handleBuyBundle = (bundle: ShopBundleItem) => {
    setSaveState((prev) => {
      if (bundle.currency === 'gold' && prev.resources.gold < bundle.price) return prev;
      if (bundle.currency === 'gems' && prev.resources.gems < bundle.price) return prev;
      const g = bundle.grant;
      const baseGold = bundle.currency === 'gold' ? prev.resources.gold - bundle.price : prev.resources.gold;
      const baseGems = bundle.currency === 'gems' ? prev.resources.gems - bundle.price : prev.resources.gems;
      const grantedCrest: OwnedCrest[] = g.crestTemplateId
        ? [{ instanceId: uid('crest'), templateId: g.crestTemplateId }]
        : [];
      return {
        ...prev,
        resources: {
          ...prev.resources,
          gold: baseGold + (g.gold || 0),
          gems: baseGems + (g.gems || 0),
          petEvoStones: prev.resources.petEvoStones + (g.petEvoStones || 0),
          heroSpinTickets: prev.resources.heroSpinTickets + (g.heroSpinTickets || 0),
          petSpinTickets: prev.resources.petSpinTickets + (g.petSpinTickets || 0),
          petEggs: prev.resources.petEggs + (g.petEggs || 0),
          beastEggs: prev.resources.beastEggs + (g.beastEggs || 0),
          xpScrollsLarge: prev.resources.xpScrollsLarge + (g.xpScrollsLarge || 0),
          ore: prev.resources.ore + (g.ore || 0),
          crestTokens: prev.resources.crestTokens + (g.crestTokens || 0),
          mythicTokens: prev.resources.mythicTokens + (g.mythicTokens || 0),
          eventTokens: (prev.resources.eventTokens || 0) + (g.eventTokens || 0),
          gunDevilMedals: prev.resources.gunDevilMedals + (g.gunDevilMedals || 0),
          twinDevilsMedals: prev.resources.twinDevilsMedals + (g.twinDevilsMedals || 0),
          siegeGolemMedals: prev.resources.siegeGolemMedals + (g.siegeGolemMedals || 0),
        },
        crestInventory: grantedCrest.length > 0 ? [...grantedCrest, ...prev.crestInventory] : prev.crestInventory,
      };
    });
  };

  const handleAssignSquadSlot = (slotIdx: number, heroInstanceId: string | null) => {
    setSaveState((prev) => {
      const unlockedSlots = Math.min(
        MAX_SQUAD_SLOTS,
        Math.max(4, prev.progress.unlockedSquadSlots || prev.squad.length || 4)
      );
      if (slotIdx < 0 || slotIdx >= unlockedSlots) return prev;

      const nextSquad = [...prev.squad].slice(0, unlockedSlots);
      while (nextSquad.length < unlockedSlots) nextSquad.push(null);

      if (heroInstanceId === null) {
        const remainingCount = nextSquad.filter((id, i) => Boolean(id) && i !== slotIdx).length;
        if (remainingCount < 1) return prev;
        nextSquad[slotIdx] = null;
        return { ...prev, squad: nextSquad };
      }

      const existingSlot = nextSquad.indexOf(heroInstanceId);
      if (existingSlot >= 0) {
        nextSquad[existingSlot] = nextSquad[slotIdx];
      }
      nextSquad[slotIdx] = heroInstanceId;
      return { ...prev, squad: nextSquad };
    });
  };

  const handleQuickEquipHero = (heroInstanceId: string) => {
    setSaveState((prev) => {
      const unlockedSlots = Math.min(
        MAX_SQUAD_SLOTS,
        Math.max(4, prev.progress.unlockedSquadSlots || prev.squad.length || 4)
      );
      const nextSquad = [...prev.squad].slice(0, unlockedSlots);
      while (nextSquad.length < unlockedSlots) nextSquad.push(null);

      if (nextSquad.includes(heroInstanceId)) return prev;

      const emptyIdx = nextSquad.findIndex((id) => !id);
      if (emptyIdx >= 0) {
        nextSquad[emptyIdx] = heroInstanceId;
        return { ...prev, squad: nextSquad };
      }

      let weakestIdx = 0;
      let weakestPower = Infinity;
      nextSquad.forEach((id, idx) => {
        const hero = prev.heroes.find((h) => h.instanceId === id);
        if (!hero) {
          weakestIdx = idx;
          weakestPower = -1;
          return;
        }
        const pwr = computeHeroStats(hero, prev.gearInventory, prev.crestInventory, null, []).power;
        if (pwr < weakestPower) {
          weakestPower = pwr;
          weakestIdx = idx;
        }
      });

      nextSquad[weakestIdx] = heroInstanceId;
      return { ...prev, squad: nextSquad };
    });
  };

  const handleAutoEquipStrongest = () => {
    setSaveState((prev) => {
      const unlockedSlots = Math.min(
        MAX_SQUAD_SLOTS,
        Math.max(4, prev.progress.unlockedSquadSlots || prev.squad.length || 4)
      );
      const sorted = [...prev.heroes].sort(
        (a, b) =>
          computeHeroStats(b, prev.gearInventory, prev.crestInventory, null, []).power -
          computeHeroStats(a, prev.gearInventory, prev.crestInventory, null, []).power
      );
      const nextSquad: (string | null)[] = Array.from(
        { length: unlockedSlots },
        (_, i) => sorted[i]?.instanceId ?? null
      );
      return { ...prev, squad: nextSquad };
    });
  };

  const handleBuySquadSlot = () => {
    setSaveState((prev) => {
      const unlockedSlots = Math.min(
        MAX_SQUAD_SLOTS,
        Math.max(4, prev.progress.unlockedSquadSlots || prev.squad.length || 4)
      );
      const cost = SQUAD_SLOT_COSTS[unlockedSlots];
      if (unlockedSlots >= MAX_SQUAD_SLOTS || !cost || prev.resources.gems < cost.gems) {
        return prev;
      }

      const nextUnlocked = unlockedSlots + 1;
      const nextSquad = [...prev.squad].slice(0, unlockedSlots);
      while (nextSquad.length < nextUnlocked) nextSquad.push(null);

      return {
        ...prev,
        resources: {
          ...prev.resources,
          gems: prev.resources.gems - cost.gems,
        },
        squad: nextSquad,
        progress: {
          ...prev.progress,
          unlockedSquadSlots: nextUnlocked,
        },
      };
    });
  };

  const handleLevelUpHero = (heroInstanceId: string, scrollType: 'small' | 'large') => {
    setSaveState((prev) => {
      if (scrollType === 'small' && prev.resources.xpScrollsSmall < 1) return prev;
      if (scrollType === 'large' && prev.resources.xpScrollsLarge < 1) return prev;
      const gain = scrollType === 'small' ? 1 : 5;
      return {
        ...prev,
        resources: {
          ...prev.resources,
          xpScrollsSmall: prev.resources.xpScrollsSmall - (scrollType === 'small' ? 1 : 0),
          xpScrollsLarge: prev.resources.xpScrollsLarge - (scrollType === 'large' ? 1 : 0),
        },
        heroes: prev.heroes.map((h) =>
          h.instanceId === heroInstanceId ? { ...h, level: h.level + gain } : h
        ),
      };
    });
  };

  const handleAwakenHero = (heroInstanceId: string) => {
    setSaveState((prev) => {
      const hero = prev.heroes.find((h) => h.instanceId === heroInstanceId);
      if (!hero || hero.awakened || hero.level < 20) return prev;
      const tpl = HERO_MAP[hero.templateId];
      if (!tpl) return prev;

      const needsMedal = ['Mythic', 'Secret', 'Divine', 'God'].includes(tpl.rarity);
      const medalType = tpl.raidMedalType || 'gun_devil';
      const gemCost = tpl.rarity === 'Legendary' ? 3000 : tpl.rarity === 'Epic' ? 1500 : 800;

      if (needsMedal) {
        if (medalType === 'gun_devil' && prev.resources.gunDevilMedals < 5) return prev;
        if (medalType === 'twin_devils' && prev.resources.twinDevilsMedals < 5) return prev;
        if (medalType === 'siege_golem' && prev.resources.siegeGolemMedals < 5) return prev;
      } else if (prev.resources.gems < gemCost) {
        return prev;
      }

      return {
        ...prev,
        resources: {
          ...prev.resources,
          gems: needsMedal ? prev.resources.gems : prev.resources.gems - gemCost,
          gunDevilMedals:
            needsMedal && medalType === 'gun_devil'
              ? prev.resources.gunDevilMedals - 5
              : prev.resources.gunDevilMedals,
          twinDevilsMedals:
            needsMedal && medalType === 'twin_devils'
              ? prev.resources.twinDevilsMedals - 5
              : prev.resources.twinDevilsMedals,
          siegeGolemMedals:
            needsMedal && medalType === 'siege_golem'
              ? prev.resources.siegeGolemMedals - 5
              : prev.resources.siegeGolemMedals,
        },
        heroes: prev.heroes.map((h) =>
          h.instanceId === heroInstanceId ? { ...h, awakened: true } : h
        ),
      };
    });
  };

  const handleUpgradeBond = (heroInstanceId: string) => {
    setSaveState((prev) => {
      const hero = prev.heroes.find((h) => h.instanceId === heroInstanceId);
      if (!hero) return prev;
      const cost = hero.bondLevel * 10;
      if (hero.shards < cost) return prev;
      return {
        ...prev,
        heroes: prev.heroes.map((h) =>
          h.instanceId === heroInstanceId
            ? { ...h, bondLevel: h.bondLevel + 1, shards: h.shards - cost }
            : h
        ),
      };
    });
  };

  const handleEquipGear = (
    heroInstanceId: string,
    slot: 'Weapon' | 'Relic',
    gearInstanceId: string | null
  ) => {
    setSaveState((prev) => ({
      ...prev,
      heroes: prev.heroes.map((h) => {
        if (h.instanceId === heroInstanceId) {
          return slot === 'Weapon'
            ? { ...h, weaponGearId: gearInstanceId }
            : { ...h, relicGearId: gearInstanceId };
        }
        if (gearInstanceId) {
          if (slot === 'Weapon' && h.weaponGearId === gearInstanceId) return { ...h, weaponGearId: null };
          if (slot === 'Relic' && h.relicGearId === gearInstanceId) return { ...h, relicGearId: null };
        }
        return h;
      }),
    }));
  };

  const handleEquipCrest = (heroInstanceId: string, crestInstanceId: string | null) => {
    setSaveState((prev) => ({
      ...prev,
      heroes: prev.heroes.map((h) => {
        if (h.instanceId === heroInstanceId) return { ...h, crestId: crestInstanceId };
        if (crestInstanceId && h.crestId === crestInstanceId) return { ...h, crestId: null };
        return h;
      }),
    }));
  };

  const handleCraftGear = (templateId: string) => {
    const gt = GEAR_MAP[templateId];
    if (!gt?.craftCost) return;
    const cost = gt.craftCost;
    setSaveState((prev) => {
      const fragOwned = cost.mapId ? prev.resources.fragments[cost.mapId] || 0 : 0;
      if (cost.fragments && fragOwned < cost.fragments) return prev;
      if (cost.mythicTokens && prev.resources.mythicTokens < cost.mythicTokens) return prev;
      if (prev.resources.gold < cost.gold) return prev;

      const rolled = rollGearStats();
      const newGear: OwnedGear = {
        instanceId: uid('gear'),
        templateId,
        grade: rolled.grade,
        rollPct: rolled.rollPct,
        upgradeLevel: 0,
      };
      const nextFrags = { ...prev.resources.fragments };
      if (cost.mapId && cost.fragments) {
        nextFrags[cost.mapId] = fragOwned - cost.fragments;
      }

      return {
        ...prev,
        resources: {
          ...prev.resources,
          gold: prev.resources.gold - cost.gold,
          mythicTokens: prev.resources.mythicTokens - (cost.mythicTokens || 0),
          fragments: nextFrags,
        },
        gearInventory: [newGear, ...prev.gearInventory],
      };
    });
  };

  const handleReforgeGear = (gearInstanceId: string) => {
    setSaveState((prev) => {
      if (prev.resources.ore < 40) return prev;
      const rolled = rollGearStats();
      return {
        ...prev,
        resources: { ...prev.resources, ore: prev.resources.ore - 40 },
        gearInventory: prev.gearInventory.map((g) =>
          g.instanceId === gearInstanceId ? { ...g, grade: rolled.grade, rollPct: rolled.rollPct } : g
        ),
        progress: {
          ...prev.progress,
          stats: { ...prev.progress.stats, gearReforged: prev.progress.stats.gearReforged + 1 },
        },
      };
    });
  };

  const handleUpgradeGear = (gearInstanceId: string) => {
    setSaveState((prev) => {
      const gear = prev.gearInventory.find((g) => g.instanceId === gearInstanceId);
      if (!gear || gear.upgradeLevel >= 10) return prev;
      const costGold = (gear.upgradeLevel + 1) * 800;
      if (prev.resources.gold < costGold) return prev;
      return {
        ...prev,
        resources: { ...prev.resources, gold: prev.resources.gold - costGold },
        gearInventory: prev.gearInventory.map((g) =>
          g.instanceId === gearInstanceId ? { ...g, upgradeLevel: g.upgradeLevel + 1 } : g
        ),
      };
    });
  };

  const handleSellLowGradeGear = () => {
    setSaveState((prev) => {
      const equippedIds = new Set(
        prev.heroes.flatMap((h) => [h.weaponGearId, h.relicGearId].filter(Boolean))
      );
      let soldCount = 0;
      const kept = prev.gearInventory.filter((g) => {
        if ((g.grade === 'D' || g.grade === 'C') && !equippedIds.has(g.instanceId)) {
          soldCount += 1;
          return false;
        }
        return true;
      });
      if (soldCount === 0) return prev;
      return {
        ...prev,
        resources: {
          ...prev.resources,
          gold: prev.resources.gold + soldCount * 350,
          ore: prev.resources.ore + soldCount * 20,
        },
        gearInventory: kept,
      };
    });
  };

  const handleRollCrests = (count: 1 | 5): OwnedCrest[] => {
    const cost = count * 20;
    if (saveState.resources.crestTokens < cost) return [];

    let pity = saveState.progress.crestPity;
    const created: OwnedCrest[] = [];
    for (let i = 0; i < count; i++) {
      const res = rollCrest(pity);
      created.push({ instanceId: uid('crest'), templateId: res.templateId });
      pity = res.resetPity ? 0 : pity + 1;
    }

    setSaveState((prev) => ({
      ...prev,
      resources: { ...prev.resources, crestTokens: prev.resources.crestTokens - cost },
      crestInventory: [...created, ...prev.crestInventory],
      progress: {
        ...prev.progress,
        crestPity: pity,
        stats: { ...prev.progress.stats, crestsRolled: prev.progress.stats.crestsRolled + count },
      },
    }));
    return created;
  };

  const handleHatchEgg = (type: 'pet' | 'beast'): OwnedPet | null => {
    if (type === 'pet' && saveState.resources.petEggs < 1) return null;
    if (type === 'beast' && saveState.resources.beastEggs < 1) return null;

    const rolled = rollPetFromEgg(type === 'beast', saveState.progress.luckLevel || 0);
    const newPet: OwnedPet = {
      instanceId: uid('pet'),
      templateId: rolled.templateId,
      shiny: rolled.shiny,
      level: 1,
      evolutionStage: 1,
    };

    setSaveState((prev) => ({
      ...prev,
      resources: {
        ...prev.resources,
        petEggs: prev.resources.petEggs - (type === 'pet' ? 1 : 0),
        beastEggs: prev.resources.beastEggs - (type === 'beast' ? 1 : 0),
      },
      pets: [newPet, ...prev.pets],
      discoveredPetIds: Array.from(new Set([...prev.discoveredPetIds, newPet.templateId])),
    }));
    return newPet;
  };

  const handleEquipPet = (petInstanceId: string | null) => {
    setSaveState((prev) => ({ ...prev, equippedPetId: petInstanceId }));
  };

  const handleLevelUpPet = (petInstanceId: string) => {
    setSaveState((prev) => {
      const pet = prev.pets.find((p) => p.instanceId === petInstanceId);
      if (!pet) return prev;
      const cost = pet.level * 600;
      if (prev.resources.gold < cost) return prev;
      return {
        ...prev,
        resources: { ...prev.resources, gold: prev.resources.gold - cost },
        pets: prev.pets.map((p) =>
          p.instanceId === petInstanceId ? { ...p, level: p.level + 1 } : p
        ),
      };
    });
  };

  const handleEvolvePet = (petInstanceId: string) => {
    setSaveState((prev) => {
      const pet = prev.pets.find((p) => p.instanceId === petInstanceId);
      if (!pet) return prev;
      const stage = pet.evolutionStage || 1;
      if (stage >= 3) return prev;
      const stoneCost = stage === 1 ? 2 : 4;
      const goldCost = stage === 1 ? 1500 : 4000;
      if (prev.resources.petEvoStones < stoneCost || prev.resources.gold < goldCost) return prev;

      return {
        ...prev,
        resources: {
          ...prev.resources,
          petEvoStones: prev.resources.petEvoStones - stoneCost,
          gold: prev.resources.gold - goldCost,
        },
        pets: prev.pets.map((p) =>
          p.instanceId === petInstanceId
            ? { ...p, evolutionStage: (stage + 1) as 2 | 3 }
            : p
        ),
      };
    });
  };

  const handleBuyHeroMutation = (mutation: HeroMutation) => {
    const def = HERO_MUTATION_MAP[mutation];
    if (!def) return;
    setSaveState((prev) => {
      const unlocked = prev.unlockedHeroMutations || [];
      if (unlocked.includes(mutation)) return prev;
      if (def.currency === 'gold' && prev.resources.gold < def.cost) return prev;
      if (def.currency === 'gems' && prev.resources.gems < def.cost) return prev;
      return {
        ...prev,
        resources: {
          ...prev.resources,
          gold: def.currency === 'gold' ? prev.resources.gold - def.cost : prev.resources.gold,
          gems: def.currency === 'gems' ? prev.resources.gems - def.cost : prev.resources.gems,
        },
        unlockedHeroMutations: [...unlocked, mutation],
      };
    });
  };

  const handleApplyHeroMutation = (heroInstanceId: string, mutation: HeroMutation) => {
    setSaveState((prev) => {
      const unlocked = prev.unlockedHeroMutations || [];
      if (mutation !== 'none' && !unlocked.includes(mutation)) return prev;
      return {
        ...prev,
        heroes: prev.heroes.map((h) =>
          h.instanceId === heroInstanceId ? { ...h, mutation } : h
        ),
      };
    });
  };

  const handleSellHero = (heroInstanceId: string) => {
    setSaveState((prev) => {
      if (prev.heroes.length <= 1) return prev;
      const target = prev.heroes.find((h) => h.instanceId === heroInstanceId);
      if (!target) return prev;

      const unlockedSlots = Math.min(
        MAX_SQUAD_SLOTS,
        Math.max(4, prev.progress.unlockedSquadSlots || prev.squad.length || 4)
      );
      const isInSquad = prev.squad.slice(0, unlockedSlots).includes(heroInstanceId);
      const remainingInSquad = prev.squad
        .slice(0, unlockedSlots)
        .filter((id) => Boolean(id) && id !== heroInstanceId).length;
      if (isInSquad && remainingInSquad < 1) return prev;

      const goldGain = getHeroSellValue(target);
      return {
        ...prev,
        resources: {
          ...prev.resources,
          gold: prev.resources.gold + goldGain,
        },
        heroes: prev.heroes.filter((h) => h.instanceId !== heroInstanceId),
        squad: prev.squad.map((id) => (id === heroInstanceId ? null : id)),
      };
    });
  };

  const handleBulkSellWeakHeroes = () => {
    setSaveState((prev) => {
      const unlockedSlots = Math.min(
        MAX_SQUAD_SLOTS,
        Math.max(4, prev.progress.unlockedSquadSlots || prev.squad.length || 4)
      );
      const activeSquadSet = new Set(prev.squad.slice(0, unlockedSlots).filter(Boolean));
      const candidates = prev.heroes.filter((h) => {
        if (activeSquadSet.has(h.instanceId)) return false;
        if (h.mutation && h.mutation !== 'none') return false;
        const tpl = HERO_MAP[h.templateId];
        if (!tpl) return false;
        return tpl.rarity === 'Uncommon' || tpl.rarity === 'Rare';
      });
      const maxSellable = Math.max(0, prev.heroes.length - 1);
      const toSell = candidates.slice(0, maxSellable);
      if (toSell.length === 0) return prev;

      const sellIds = new Set(toSell.map((h) => h.instanceId));
      const goldGain = toSell.reduce((sum, h) => sum + getHeroSellValue(h), 0);
      return {
        ...prev,
        resources: {
          ...prev.resources,
          gold: prev.resources.gold + goldGain,
        },
        heroes: prev.heroes.filter((h) => !sellIds.has(h.instanceId)),
      };
    });
  };

  const handleBuyShopSkill = (skillId: string) => {
    const sk = SHOP_SKILL_MAP[skillId];
    if (!sk) return;
    setSaveState((prev) => {
      const purchased = prev.purchasedSkillIds || [];
      if (purchased.includes(skillId)) return prev;
      if (sk.currency === 'gold' && prev.resources.gold < sk.price) return prev;
      if (sk.currency === 'gems' && prev.resources.gems < sk.price) return prev;
      return {
        ...prev,
        resources: {
          ...prev.resources,
          gold: sk.currency === 'gold' ? prev.resources.gold - sk.price : prev.resources.gold,
          gems: sk.currency === 'gems' ? prev.resources.gems - sk.price : prev.resources.gems,
        },
        purchasedSkillIds: [...purchased, skillId],
      };
    });
  };

  const handleEquipHeroSkill = (heroInstanceId: string, skillId: string | null) => {
    setSaveState((prev) => {
      if (skillId && !(prev.purchasedSkillIds || []).includes(skillId)) return prev;
      return {
        ...prev,
        heroes: prev.heroes.map((h) =>
          h.instanceId === heroInstanceId ? { ...h, equippedSkillId: skillId } : h
        ),
      };
    });
  };

  const handleEvolveSaiyanMode = (heroInstanceId: string) => {
    setSaveState((prev) => {
      const hero = prev.heroes.find((h) => h.instanceId === heroInstanceId);
      if (!hero) return prev;
      const curStage = getEffectiveSaiyanStage(hero);
      if (curStage >= 4) return prev;
      const nextStageInfo = SAIYAN_STAGES[curStage + 1];
      if (!nextStageInfo || prev.resources.gems < nextStageInfo.costGems) return prev;
      return {
        ...prev,
        resources: {
          ...prev.resources,
          gems: prev.resources.gems - nextStageInfo.costGems,
        },
        heroes: prev.heroes.map((h) =>
          h.instanceId === heroInstanceId ? { ...h, saiyanStage: nextStageInfo.stage } : h
        ),
      };
    });
  };

  const handleRedeemCode = (promo: PromoCode) => {
    setSaveState((prev) => ({
      ...prev,
      resources: {
        ...prev.resources,
        gems: prev.resources.gems + promo.gems,
        ore: prev.resources.ore + promo.ore,
        crestTokens: prev.resources.crestTokens + promo.crestTokens,
        petEggs: prev.resources.petEggs + promo.petEggs,
      },
      progress: {
        ...prev.progress,
        redeemedCodes: [...prev.progress.redeemedCodes, promo.code],
      },
    }));
  };

  const handleClaimQuest = (questId: string) => {
    const q = QUEST_DEFS.find((x) => x.id === questId);
    if (!q) return;
    setSaveState((prev) => {
      if (prev.progress.claimedQuests.includes(questId)) return prev;
      return {
        ...prev,
        resources: {
          ...prev.resources,
          gems: prev.resources.gems + q.rewardGems,
          ore: prev.resources.ore + q.rewardOre,
          crestTokens: prev.resources.crestTokens + q.rewardCrestTokens,
          petEggs: prev.resources.petEggs + q.rewardEggs,
        },
        progress: {
          ...prev.progress,
          claimedQuests: [...prev.progress.claimedQuests, questId],
        },
      };
    });
  };

  const handleClaimIndexMilestone = (milestoneCount: number) => {
    const rewardMap: Record<number, { gems: number; eggs: number }> = {
      8: { gems: 1500, eggs: 1 },
      15: { gems: 3000, eggs: 2 },
      25: { gems: 5500, eggs: 3 },
      35: { gems: 10000, eggs: 5 },
      45: { gems: 15000, eggs: 6 },
      60: { gems: 25000, eggs: 10 },
    };
    const rew = rewardMap[milestoneCount];
    if (!rew) return;
    setSaveState((prev) => {
      if (prev.progress.claimedIndexMilestones.includes(milestoneCount)) return prev;
      return {
        ...prev,
        resources: {
          ...prev.resources,
          gems: prev.resources.gems + rew.gems,
          petEggs: prev.resources.petEggs + rew.eggs,
        },
        progress: {
          ...prev.progress,
          claimedIndexMilestones: [...prev.progress.claimedIndexMilestones, milestoneCount],
        },
      };
    });
  };

  const handleBuyLuckUpgrade = () => {
    setSaveState((prev) => {
      const currentLuck = prev.progress.luckLevel || 0;
      if (currentLuck >= MAX_LUCK_LEVEL) return prev;
      const nextTier = LUCK_UPGRADE_COSTS[currentLuck];
      if (!nextTier || prev.resources.gems < nextTier.gems) return prev;
      return {
        ...prev,
        resources: {
          ...prev.resources,
          gems: prev.resources.gems - nextTier.gems,
        },
        progress: {
          ...prev.progress,
          luckLevel: currentLuck + 1,
        },
      };
    });
  };

  const handleClaimEventMission = (missionId: string) => {
    if (Date.now() >= EVENT_CONFIG.endsAtMs) return;
    const mission = EVENT_MISSIONS.find((m) => m.id === missionId);
    if (!mission) return;
    setSaveState((prev) => {
      const claimed = prev.progress.claimedEventMissions || [];
      if (claimed.includes(missionId)) return prev;
      const currentProgress =
        mission.metric === 'alwaysReady'
          ? 1
          : prev.progress.stats[mission.metric];
      if (currentProgress < mission.target) return prev;

      let nextPets = prev.pets;
      let nextDiscoveredPets = prev.discoveredPetIds;
      if (mission.rewardPetTemplateId) {
        const giftPet: OwnedPet = {
          instanceId: uid('pet'),
          templateId: mission.rewardPetTemplateId,
          shiny: false,
          level: 1,
          evolutionStage: 1,
        };
        nextPets = [giftPet, ...prev.pets];
        nextDiscoveredPets = Array.from(new Set([...prev.discoveredPetIds, mission.rewardPetTemplateId]));
      }

      return {
        ...prev,
        resources: {
          ...prev.resources,
          eventTokens: (prev.resources.eventTokens || 0) + mission.rewardEventTokens,
          gems: prev.resources.gems + mission.rewardGems,
          petSpinTickets: prev.resources.petSpinTickets + mission.rewardPetTickets,
          heroSpinTickets: prev.resources.heroSpinTickets + mission.rewardHeroTickets,
        },
        pets: nextPets,
        discoveredPetIds: nextDiscoveredPets,
        progress: {
          ...prev.progress,
          claimedEventMissions: [...claimed, missionId],
        },
      };
    });
  };

  const handleBuyEventItem = (item: EventShopItem) => {
    if (Date.now() >= EVENT_CONFIG.endsAtMs) return;
    setSaveState((prev) => {
      const ownedTokens = prev.resources.eventTokens || 0;
      if (ownedTokens < item.costEventTokens) return prev;

      if (item.heroTemplateId) {
        const existingIdx = prev.heroes.findIndex((h) => h.templateId === item.heroTemplateId);
        let nextHeroes = prev.heroes;
        if (existingIdx >= 0) {
          nextHeroes = prev.heroes.map((h, i) =>
            i === existingIdx ? { ...h, shards: h.shards + 25 } : h
          );
        } else {
          const newHero: OwnedHero = {
            instanceId: uid('hero'),
            templateId: item.heroTemplateId,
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
          nextHeroes = [newHero, ...prev.heroes].slice(0, 300);
        }
        return {
          ...prev,
          resources: {
            ...prev.resources,
            eventTokens: ownedTokens - item.costEventTokens,
          },
          heroes: nextHeroes,
          discoveredHeroIds: Array.from(new Set([...prev.discoveredHeroIds, item.heroTemplateId])),
        };
      }

      if (item.petTemplateId) {
        const newPet: OwnedPet = {
          instanceId: uid('pet'),
          templateId: item.petTemplateId,
          shiny: Boolean(item.shiny),
          level: 1,
          evolutionStage: 1,
        };
        return {
          ...prev,
          resources: {
            ...prev.resources,
            eventTokens: ownedTokens - item.costEventTokens,
          },
          pets: [newPet, ...prev.pets].slice(0, 300),
          discoveredPetIds: Array.from(new Set([...prev.discoveredPetIds, item.petTemplateId])),
        };
      }

      if (item.crestTemplateId) {
        const newCrest: OwnedCrest = {
          instanceId: uid('crest'),
          templateId: item.crestTemplateId,
        };
        return {
          ...prev,
          resources: {
            ...prev.resources,
            eventTokens: ownedTokens - item.costEventTokens,
          },
          crestInventory: [newCrest, ...prev.crestInventory].slice(0, 350),
        };
      }

      const g = item.grant || {};
      return {
        ...prev,
        resources: {
          ...prev.resources,
          eventTokens: ownedTokens - item.costEventTokens,
          gems: prev.resources.gems + (g.gems || 0),
          heroSpinTickets: prev.resources.heroSpinTickets + (g.heroSpinTickets || 0),
          petSpinTickets: prev.resources.petSpinTickets + (g.petSpinTickets || 0),
          petEvoStones: prev.resources.petEvoStones + (g.petEvoStones || 0),
        },
      };
    });
  };

  // Server-Verified IP Admin Actions
  const verifyServerAdminAction = async (action: string): Promise<void> => {
    const res = await fetch('/api/admin/authorize-action', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    });
    if (!res.ok) {
      await refreshAdminStatus();
      const errJson = (await res.json().catch(() => null)) as { error?: string } | null;
      throw new Error(errJson?.error || 'Seu IP não tem permissão de Administrador.');
    }
  };

  const handleClaimAdminIp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminPasscodeInput.trim()) return;
    sfx.click();
    setAdminAuthBusy(true);
    setAdminAuthMsg(null);
    try {
      const res = await fetch('/api/admin/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: adminPasscodeInput.trim() }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string; currentIp?: string };
      if (!res.ok || !data.ok) {
        setAdminAuthMsg(data.error || 'Falha ao autorizar IP.');
      } else {
        setAdminPasscodeInput('');
        setAdminAuthMsg(`IP ${data.currentIp || ''} autorizado! Botão ADM liberado.`);
        await refreshAdminStatus();
        sfx.victory();
      }
    } catch {
      setAdminAuthMsg('Erro de comunicação com o servidor.');
    } finally {
      setAdminAuthBusy(false);
    }
  };

  const handleManageAdminIp = async (action: 'add' | 'remove', ip: string): Promise<string | null> => {
    try {
      const res = await fetch('/api/admin/manage-ip', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ip }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string; allowedIps?: string[]; isAdmin?: boolean };
      if (!res.ok || !data.ok) {
        return data.error || 'Erro ao gerenciar IPs.';
      }
      await refreshAdminStatus();
      return null;
    } catch {
      return 'Erro de rede ao gerenciar IPs.';
    }
  };

  // Exclusive Choice-Based Server-Verified IP Admin Actions (NO blind "get all" grants)
  const handleAdminForgeHero = async (payload: AdminForgeHeroPayload) => {
    await verifyServerAdminAction(`forge_hero:${payload.templateId}`);
    const qty = Math.max(1, Math.min(25, Math.floor(payload.quantity)));
    const lvl = Math.max(1, Math.floor(payload.level));
    const dmgBonus = Math.max(0, Math.floor(payload.customAtkBonus));
    const bond = Math.max(1, Math.min(25, Math.floor(payload.bondLevel)));
    const mut: HeroMutation = payload.mutation && payload.mutation !== 'none' ? payload.mutation : 'none';

    setSaveState((prev) => {
      const created: OwnedHero[] = Array.from({ length: qty }, () => ({
        instanceId: uid('hero'),
        templateId: payload.templateId,
        level: lvl,
        xp: 0,
        awakened: payload.awakened,
        bondLevel: bond,
        customAtkBonus: dmgBonus > 0 ? dmgBonus : undefined,
        mutation: mut,
        shards: 0,
        weaponGearId: null,
        relicGearId: null,
        crestId: null,
      }));

      const unlockedSlots = Math.min(
        MAX_SQUAD_SLOTS,
        Math.max(4, prev.progress.unlockedSquadSlots || prev.squad.length || 4)
      );
      const nextSquad = [...prev.squad].slice(0, unlockedSlots);
      while (nextSquad.length < unlockedSlots) nextSquad.push(null);

      if (payload.equipInSquad && created[0]) {
        const emptyIdx = nextSquad.findIndex((id) => !id);
        if (emptyIdx >= 0) nextSquad[emptyIdx] = created[0].instanceId;
        else nextSquad[0] = created[0].instanceId;
      }

      const prevMuts = prev.unlockedHeroMutations || [];
      const nextUnlockedMuts =
        mut !== 'none' && !prevMuts.includes(mut) ? [...prevMuts, mut] : prevMuts;

      return {
        ...prev,
        heroes: [...created, ...prev.heroes].slice(0, 300),
        squad: nextSquad,
        discoveredHeroIds: Array.from(new Set([...prev.discoveredHeroIds, payload.templateId])),
        unlockedHeroMutations: nextUnlockedMuts,
      };
    });
  };

  const handleAdminUpdateOwnedHero = async (payload: AdminUpdateHeroPayload) => {
    await verifyServerAdminAction(`update_hero:${payload.instanceId}`);
    const lvl = Math.max(1, Math.floor(payload.level));
    const dmgBonus = Math.max(0, Math.floor(payload.customAtkBonus));
    const bond = Math.max(1, Math.min(25, Math.floor(payload.bondLevel)));
    const mut: HeroMutation | undefined = payload.mutation;

    setSaveState((prev) => {
      const prevMuts = prev.unlockedHeroMutations || [];
      const nextUnlockedMuts =
        mut && mut !== 'none' && !prevMuts.includes(mut) ? [...prevMuts, mut] : prevMuts;
      return {
        ...prev,
        heroes: prev.heroes.map((h) =>
          h.instanceId === payload.instanceId
            ? {
                ...h,
                level: lvl,
                customAtkBonus: dmgBonus > 0 ? dmgBonus : undefined,
                awakened: payload.awakened,
                bondLevel: bond,
                mutation: mut ?? h.mutation ?? 'none',
              }
            : h
        ),
        unlockedHeroMutations: nextUnlockedMuts,
      };
    });
  };

  const handleAdminSummonPet = async (payload: AdminSummonPetPayload) => {
    await verifyServerAdminAction(`summon_pet:${payload.templateId}`);
    const qty = Math.max(1, Math.min(20, Math.floor(payload.quantity)));
    const lvl = Math.max(1, Math.floor(payload.level));

    setSaveState((prev) => {
      const created: OwnedPet[] = Array.from({ length: qty }, () => ({
        instanceId: uid('pet'),
        templateId: payload.templateId,
        shiny: payload.shiny,
        level: lvl,
        evolutionStage: payload.evolutionStage,
      }));
      return {
        ...prev,
        pets: [...created, ...prev.pets].slice(0, 300),
        equippedPetId: payload.equipNow && created[0] ? created[0].instanceId : prev.equippedPetId,
        discoveredPetIds: Array.from(new Set([...prev.discoveredPetIds, payload.templateId])),
      };
    });
  };

  const handleAdminGrantGear = async (payload: AdminGrantGearPayload) => {
    await verifyServerAdminAction(`grant_gear:${payload.templateId}`);
    const qty = Math.max(1, Math.min(10, Math.floor(payload.quantity)));
    const rollPct = Math.max(10, Math.min(100, Math.floor(payload.rollPct)));
    const upgradeLevel = Math.max(0, Math.min(10, Math.floor(payload.upgradeLevel)));
    const tpl = GEAR_MAP[payload.templateId];
    if (!tpl) return;

    setSaveState((prev) => {
      const created: OwnedGear[] = Array.from({ length: qty }, () => ({
        instanceId: uid('gear'),
        templateId: payload.templateId,
        grade: payload.grade,
        rollPct,
        upgradeLevel,
      }));
      const firstId = created[0]?.instanceId || null;
      const nextHeroes =
        payload.equipHeroId && firstId
          ? prev.heroes.map((h) => {
              if (h.instanceId !== payload.equipHeroId) return h;
              return tpl.slot === 'Weapon'
                ? { ...h, weaponGearId: firstId }
                : { ...h, relicGearId: firstId };
            })
          : prev.heroes;

      return {
        ...prev,
        heroes: nextHeroes,
        gearInventory: [...created, ...prev.gearInventory].slice(0, 350),
      };
    });
  };

  const handleAdminGrantCrest = async (payload: AdminGrantCrestPayload) => {
    await verifyServerAdminAction(`grant_crest:${payload.templateId}`);
    const qty = Math.max(1, Math.min(10, Math.floor(payload.quantity)));

    setSaveState((prev) => {
      const created: OwnedCrest[] = Array.from({ length: qty }, () => ({
        instanceId: uid('crest'),
        templateId: payload.templateId,
      }));
      const firstId = created[0]?.instanceId || null;
      const nextHeroes =
        payload.equipHeroId && firstId
          ? prev.heroes.map((h) =>
              h.instanceId === payload.equipHeroId ? { ...h, crestId: firstId } : h
            )
          : prev.heroes;

      return {
        ...prev,
        heroes: nextHeroes,
        crestInventory: [...created, ...prev.crestInventory].slice(0, 350),
      };
    });
  };

  const handleAdminUnlockWorld = async (payload: AdminUnlockWorldPayload) => {
    await verifyServerAdminAction(`unlock_world:${payload.mapIdx}:${payload.stageInMap}`);
    const mapIdx = Math.max(0, Math.min(STORY_MAPS.length - 1, Math.floor(payload.mapIdx)));
    const stageInMap = Math.max(1, Math.min(STORY_STAGES_PER_MAP, Math.floor(payload.stageInMap)));
    const targetMap = STORY_MAPS[mapIdx];
    if (!targetMap) return;

    setSaveState((prev) => {
      const nextStars = { ...prev.progress.stageStars };
      for (let st = 1; st <= stageInMap; st++) {
        nextStars[`${targetMap.id}-${st}-Normal`] = 3;
      }
      const nextFrags = { ...prev.resources.fragments };
      if (payload.grantFragments > 0) {
        nextFrags[targetMap.id] = (nextFrags[targetMap.id] || 0) + Math.floor(payload.grantFragments);
      }
      const targetStageAbsolute = mapIdx * STORY_STAGES_PER_MAP + stageInMap;
      return {
        ...prev,
        resources: {
          ...prev.resources,
          fragments: nextFrags,
        },
        progress: {
          ...prev.progress,
          highestStoryStage: Math.max(prev.progress.highestStoryStage, targetStageAbsolute),
          stageStars: nextStars,
        },
      };
    });

    setMode('story');
    setSelectedMapIdx(mapIdx);
    setSelectedStageInMap(stageInMap);
  };

  const handleAdminAdjustResource = async (payload: AdminAdjustResourcePayload) => {
    await verifyServerAdminAction(`adjust_resource:${payload.resourceKey}`);
    const amt = Math.max(0, Math.floor(payload.amount));

    setSaveState((prev) => {
      const curVal = Number(prev.resources[payload.resourceKey] || 0);
      const nextVal = payload.mode === 'set' ? amt : curVal + amt;
      return {
        ...prev,
        resources: {
          ...prev.resources,
          [payload.resourceKey]: nextVal,
        },
      };
    });
  };

  const handleAdminUpdateAccountSettings = async (payload: AdminAccountSettingsPayload) => {
    await verifyServerAdminAction('update_account_settings');
    const safeLvl = Math.max(1, Math.floor(payload.playerLevel));
    const safeSlots = Math.max(4, Math.min(MAX_SQUAD_SLOTS, Math.floor(payload.unlockedSquadSlots)));
    const safeLuck = Math.max(0, Math.min(MAX_LUCK_LEVEL, Math.floor(payload.luckLevel)));

    setSaveState((prev) => {
      const nextSquad = [...prev.squad].slice(0, safeSlots);
      while (nextSquad.length < safeSlots) nextSquad.push(null);
      return {
        ...prev,
        squad: nextSquad,
        progress: {
          ...prev.progress,
          playerLevel: safeLvl,
          unlockedSquadSlots: safeSlots,
          luckLevel: safeLuck,
        },
      };
    });
  };

  const getQuestProgress = (metric: (typeof QUEST_DEFS)[number]['metric']) => {
    if (metric === 'infiniteWave') return saveState.progress.infiniteBestWave;
    return saveState.progress.stats[metric];
  };

  if (screenPhase === 'studio_splash') {
    return (
      <div className="fixed inset-0 w-full h-[100dvh] bg-black text-white overflow-hidden select-none">
        <StudioSplashScreen onComplete={() => setScreenPhase('login')} />
      </div>
    );
  }

  if (screenPhase === 'login') {
    return (
      <div className="fixed inset-0 w-full h-[100dvh] bg-[#0B0E17] text-slate-100 overflow-hidden select-none touch-manipulation">
        <TitleLoginScreen
          cloudUser={cloudUser}
          cloudSyncStatus={cloudSyncStatus}
          cloudMessage={cloudMessage}
          isEmbeddedWebView={isEmbeddedAndroidWebView()}
          serverVersion={serverVersion}
          playerLevel={saveState.progress.playerLevel}
          heroesCount={saveState.heroes.length}
          petsCount={saveState.pets.length}
          gemsCount={saveState.resources.gems}
          bgmEnabled={bgmEnabled}
          soundEnabled={saveState.soundEnabled}
          onToggleBgm={() => setBgmEnabled((v) => !v)}
          onToggleSound={() =>
            setSaveState((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))
          }
          onGoogleSignIn={handleGoogleSignIn}
          onGoogleSignOut={handleGoogleSignOut}
          onManualSyncNow={handleManualSyncNow}
          onEnterBattle={() => setScreenPhase('playing')}
        />
        <OfflineIndicator />
      </div>
    );
  }

  return (
    <div className="fixed inset-0 w-full h-[100dvh] bg-[#120A10] text-slate-100 overflow-hidden select-none touch-manipulation">
      {/* Full-Viewport Live Roblox Battle Arena */}
      <BattleArena
        saveState={saveState}
        mode={mode}
        selectedMapIdx={selectedMapIdx}
        selectedStageInMap={selectedStageInMap}
        difficulty={difficulty}
        selectedRaidId={selectedRaidId}
        selectedRaidStage={selectedRaidStage}
        initialInfiniteWave={infiniteStartWave}
        bgmEnabled={bgmEnabled}
        cloudUserEmail={cloudUser?.email || cloudUser?.displayName || null}
        cloudSyncStatus={cloudSyncStatus}
        isIpAdmin={Boolean(adminStatus?.isAdmin)}
        onChangeStage={(mIdx, stInMap) => {
          setSelectedMapIdx(mIdx);
          setSelectedStageInMap(stInMap);
        }}
        onChangeRaidStage={(stage) => setSelectedRaidStage(stage)}
        onApplyRewards={handleApplyBattleRewards}
        onOpenMenu={(menu) => {
          if (menu === 'shop') setShopInitialTab('hero_wheel');
          setActiveModal(menu);
        }}
        onOpenEvent={() => {
          setShopInitialTab('event');
          setActiveModal('shop');
        }}
        onOpenAdmin={() => setAdminOpen(true)}
        onToggleSound={() =>
          setSaveState((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))
        }
        onToggleBgm={() => setBgmEnabled((v) => !v)}
        onOpenAccount={() => setActiveModal('more')}
      />

      {/* ================= ROBLOX PIXEL MODAL WINDOWS OVER ARENA ================= */}
      {activeModal && (
        <div
          className="fixed inset-0 z-50 bg-[#06040B]/85 flex items-center justify-center p-2 sm:p-4 touch-manipulation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveModal(null);
          }}
        >
          <div className="pixel-panel-gold animate-modal-enter w-full max-w-6xl max-h-[92dvh] flex flex-col overflow-hidden">
            {/* Ornate 16-bit Modal Title Bar */}
            <div className="bg-gradient-to-r from-[#28183D] via-[#1C1432] to-[#28183D] border-b-4 border-[#090C14] px-3 sm:px-5 py-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-3 h-3 bg-amber-300 border border-[#090C14] shrink-0" />
                <h2 className="font-pixel text-xs sm:text-base text-amber-300 drop-shadow-[0_2px_0_#000] truncate">
                  {MENU_TITLES[activeModal]}
                </h2>
              </div>

              {/* Compact Pixel Resource Chips */}
              <div className="hidden lg:flex items-center gap-2 text-xs font-mono-num shrink-0">
                <div className="bg-[#0B0F1B] border-2 border-[#3A4870] px-2.5 py-1 flex items-center gap-1.5">
                  <Gem className="w-3.5 h-3.5 text-sky-400" />
                  <strong className="text-sky-200">{formatCompactNumber(saveState.resources.gems)}</strong>
                </div>
                <div className="bg-[#0B0F1B] border-2 border-[#4F3B1B] px-2.5 py-1 flex items-center gap-1.5">
                  <Coins className="w-3.5 h-3.5 text-amber-400" />
                  <strong className="text-amber-200">{formatCompactNumber(saveState.resources.gold)}</strong>
                </div>
                <div className="bg-[#0B0F1B] border-2 border-[#4F351F] px-2.5 py-1 text-orange-200">
                  Minério <strong>{formatCompactNumber(saveState.resources.ore)}</strong>
                </div>
                <div className="bg-[#0B0F1B] border-2 border-[#1E4A3B] px-2.5 py-1 text-emerald-200">
                  Tickets <strong>{saveState.resources.heroSpinTickets}H/{saveState.resources.petSpinTickets}P</strong>
                </div>
              </div>

              <button
                onClick={() => {
                  sfx.click();
                  setActiveModal(null);
                }}
                aria-label="Fechar janela"
                className="pixel-btn bg-rose-600 hover:bg-rose-500 text-white p-1.5 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Quick-Switch Pixel Tab Bar */}
            <div className="bg-[#121728] border-b-2 border-[#2A3556] px-3 sm:px-4 py-2 flex items-center gap-1.5 overflow-x-auto pixel-scroll shrink-0">
              {(
                [
                  ['play', 'Jogar'],
                  ['heroes', 'Heróis'],
                  ['bag', 'Bag'],
                  ['pets', 'Mascotes'],
                  ['guild', 'Guilda'],
                  ['shop', 'Roleta & Loja'],
                  ['more', 'Mais'],
                ] as [RobloxMenuTab, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => {
                    sfx.menuOpen();
                    setActiveModal(id);
                  }}
                  className={`px-3 py-1.5 text-[11px] font-pixel whitespace-nowrap shrink-0 cursor-pointer border-2 transition-colors ${
                    activeModal === id
                      ? 'bg-amber-400 text-slate-950 font-bold border-[#FFF3B0] shadow-[inset_0_-2px_0_rgba(0,0,0,0.3)]'
                      : 'bg-[#1B2239] text-slate-300 hover:text-white border-[#2E3858]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Modal Scrollable Body */}
            <div className="pixel-scroll pixel-grid-bg p-3.5 sm:p-5 overflow-y-auto flex-1 space-y-5 bg-[#0D111E]">
              {/* -------- JOGAR: Modo História, Infinito, Raids & Dificuldade -------- */}
              {activeModal === 'play' && (
                <div className="space-y-5">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <button
                      onClick={() => {
                        sfx.click();
                        setMode('story');
                      }}
                      className={`p-4 border-2 text-left cursor-pointer transition-colors ${
                        mode === 'story'
                          ? 'bg-amber-500/20 border-amber-400'
                          : 'bg-[#171E31] border-[#2B3554] hover:border-slate-400'
                      }`}
                    >
                      <div className="font-pixel text-sm text-amber-300 flex items-center gap-2">
                        <Swords className="w-4 h-4" /> Modo História
                      </div>
                      <p className="text-xs text-slate-300 mt-1">
                        {STORY_MAPS.length} Mundos de Anime ({(STORY_MAPS.length * STORY_STAGES_PER_MAP).toLocaleString('pt-BR')} Fases) com avanço automático e fragmentos.
                      </p>
                    </button>

                    <button
                      onClick={() => {
                        sfx.click();
                        setMode('infinite');
                      }}
                      className={`p-4 border-2 text-left cursor-pointer transition-colors ${
                        mode === 'infinite'
                          ? 'bg-sky-500/20 border-sky-400'
                          : 'bg-[#171E31] border-[#2B3554] hover:border-slate-400'
                      }`}
                    >
                      <div className="font-pixel text-sm text-sky-300 flex items-center gap-2">
                        <Sparkles className="w-4 h-4" /> Modo Infinito (1.000 Ondas)
                      </div>
                      <p className="text-xs text-slate-300 mt-1">
                        Ondas 1 a {MAX_INFINITE_WAVE.toLocaleString('pt-BR')}! Recorde atual: Onda {saveState.progress.infiniteBestWave}.
                      </p>
                    </button>

                    <button
                      onClick={() => {
                        sfx.click();
                        setMode('raid');
                      }}
                      className={`p-4 border-2 text-left cursor-pointer transition-colors ${
                        mode === 'raid'
                          ? 'bg-rose-500/20 border-rose-400'
                          : 'bg-[#171E31] border-[#2B3554] hover:border-slate-400'
                      }`}
                    >
                      <div className="font-pixel text-sm text-rose-300 flex items-center gap-2">
                        <Shield className="w-4 h-4" /> Chefes de Raid (1.000 Fases)
                      </div>
                      <p className="text-xs text-slate-300 mt-1">
                        1.000 fases por Raid! Enfrente Gun Devil, Twin Devils e Siege Golem por Medalhas & Armas Secretas.
                      </p>
                    </button>
                  </div>

                  {mode !== 'infinite' && (
                    <div className="pixel-panel p-4 flex flex-wrap items-center justify-between gap-3">
                      <span className="font-pixel text-xs text-slate-200">Dificuldade:</span>
                      <div className="flex flex-wrap gap-2">
                        {(['Normal', 'Hard', 'Nightmare', 'Abyss'] as Difficulty[]).map((d) => (
                          <button
                            key={d}
                            onClick={() => {
                              sfx.click();
                              setDifficulty(d);
                            }}
                            className={`px-3 py-1.5 text-xs font-pixel cursor-pointer ${
                              difficulty === d
                                ? 'bg-amber-500 text-slate-950 font-bold'
                                : 'bg-[#1A2136] border border-[#2E3856] text-slate-300'
                            }`}
                          >
                            {d === 'Hard' ? 'Difícil' : d === 'Nightmare' ? 'Pesadelo' : d === 'Abyss' ? 'Abismo' : 'Normal'}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {mode === 'story' && (
                    <div className="space-y-3">
                      <div className="pixel-panel p-3 flex flex-wrap items-center justify-between gap-2">
                        <span className="font-pixel text-xs text-amber-300">
                          Faixa de Fases por Mundo (1 a {STORY_STAGES_PER_MAP}):
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {[0, 1, 2, 3, 4].map((grp) => {
                            const start = grp * 10 + 1;
                            const end = grp * 10 + 10;
                            return (
                              <button
                                key={grp}
                                onClick={() => {
                                  sfx.click();
                                  setStoryStageRange(grp);
                                }}
                                className={`px-2.5 py-1 text-[11px] font-mono-num border cursor-pointer ${
                                  storyStageRange === grp
                                    ? 'bg-amber-400 text-slate-950 font-bold border-amber-200'
                                    : 'bg-[#171E31] text-slate-300 border-[#2B3554] hover:border-amber-400/50'
                                }`}
                              >
                                F{start}–{end}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                        {STORY_MAPS.map((m, idx) => {
                          const stageStart = storyStageRange * 10 + 1;
                          const stageSlice = Array.from({ length: 10 }, (_, k) => stageStart + k);
                          return (
                            <div
                              key={m.id}
                              className={`p-3.5 border-2 bg-[#141A2B] space-y-2.5 ${
                                selectedMapIdx === idx ? 'border-amber-400' : 'border-[#27314D]'
                              }`}
                            >
                              <div className="flex items-center justify-between text-xs">
                                <span className="font-pixel text-amber-300">
                                  M{m.world} · {m.index}. {m.name}
                                </span>
                                <span className="text-[10px] font-mono-num text-slate-400">
                                  Fases {idx * STORY_STAGES_PER_MAP + 1}–{(idx + 1) * STORY_STAGES_PER_MAP}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-400">
                                Chefe: <strong className="text-slate-200">{m.bossName}</strong> · Rec:{' '}
                                <span className="font-mono-num">{formatCompactNumber(m.recommendedPower)}</span>
                              </div>
                              <div className="grid grid-cols-5 gap-1">
                                {stageSlice.map((st) => {
                                  const active = selectedMapIdx === idx && selectedStageInMap === st;
                                  const isBoss = st % 5 === 0;
                                  return (
                                    <button
                                      key={st}
                                      onClick={() => {
                                        sfx.click();
                                        setSelectedMapIdx(idx);
                                        setSelectedStageInMap(st);
                                        setActiveModal(null);
                                      }}
                                      className={`py-1.5 text-[10px] font-mono-num cursor-pointer border ${
                                        active
                                          ? 'bg-amber-400 text-slate-950 font-bold border-amber-200'
                                          : isBoss
                                            ? 'bg-rose-950/60 text-amber-300 border-rose-500/50 hover:bg-rose-900/70'
                                            : 'bg-[#1D253C] text-slate-300 border-[#2B3554] hover:bg-[#283352]'
                                      }`}
                                      title={isBoss ? `Fase ${st} (Chefe)` : `Fase ${st}`}
                                    >
                                      {isBoss ? `B${st}` : `F${st}`}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {mode === 'raid' && (
                    <div className="space-y-4">
                      <div className="pixel-panel p-4 flex flex-wrap items-center justify-between gap-3">
                        <div className="text-xs text-slate-200 space-y-0.5">
                          <div className="font-pixel text-rose-300">
                            Fase da Raid (1 até {MAX_RAID_STAGE.toLocaleString('pt-BR')})
                          </div>
                          <div className="text-[11px] text-slate-400">
                            Avança automaticamente após derrotar o chefe da Raid atual.
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              sfx.click();
                              setSelectedRaidStage((s) => Math.max(1, s - 10));
                            }}
                            className="px-2.5 py-1.5 text-xs font-mono-num bg-[#171E31] border border-[#2D3A5C] text-slate-200 cursor-pointer"
                          >
                            -10
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              sfx.click();
                              setSelectedRaidStage((s) => Math.max(1, s - 1));
                            }}
                            className="px-2.5 py-1.5 text-xs font-mono-num bg-[#171E31] border border-[#2D3A5C] text-slate-200 cursor-pointer"
                          >
                            -1
                          </button>
                          <input
                            type="number"
                            min={1}
                            max={MAX_RAID_STAGE}
                            value={selectedRaidStage}
                            onChange={(e) =>
                              setSelectedRaidStage(
                                Math.max(1, Math.min(MAX_RAID_STAGE, Math.floor(Number(e.target.value) || 1)))
                              )
                            }
                            className="w-20 bg-[#080B14] border border-rose-400/60 px-2 py-1.5 text-center font-mono-num text-xs text-white"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              sfx.click();
                              setSelectedRaidStage((s) => Math.min(MAX_RAID_STAGE, s + 1));
                            }}
                            className="px-2.5 py-1.5 text-xs font-mono-num bg-[#171E31] border border-[#2D3A5C] text-slate-200 cursor-pointer"
                          >
                            +1
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              sfx.click();
                              setSelectedRaidStage((s) => Math.min(MAX_RAID_STAGE, s + 10));
                            }}
                            className="px-2.5 py-1.5 text-xs font-mono-num bg-[#171E31] border border-[#2D3A5C] text-slate-200 cursor-pointer"
                          >
                            +10
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        {RAIDS.map((r) => {
                          const bestRaid = saveState.progress.raidBestStages?.[r.id] || 0;
                          return (
                            <div
                              key={r.id}
                              className={`p-4 border-2 bg-[#141A2B] flex flex-col justify-between gap-3 ${
                                selectedRaidId === r.id ? 'border-rose-400' : 'border-[#27314D]'
                              }`}
                            >
                              <div className="space-y-1.5 text-xs">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-pixel text-sm text-rose-300">{r.name}</span>
                                  <span className="text-[10px] font-mono-num text-emerald-300">
                                    Rec: F{bestRaid}/1.000
                                  </span>
                                </div>
                                <div className="text-slate-400">
                                  Chefe: {r.bossName} · Poder Rec: {r.recommendedPower.toLocaleString('pt-BR')}
                                </div>
                                <p className="text-slate-300">{r.description}</p>
                                <div className="text-amber-300 text-[11px]">
                                  Drop Secreto: {r.secretWeaponName}
                                </div>
                              </div>
                              <button
                                onClick={() => {
                                  sfx.click();
                                  setSelectedRaidId(r.id);
                                  setActiveModal(null);
                                }}
                                className="pixel-btn w-full py-2 text-xs font-pixel bg-rose-600 text-white font-bold cursor-pointer"
                              >
                                Entrar na Fase {selectedRaidStage}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {mode === 'infinite' && (
                    <div className="pixel-panel p-5 flex flex-wrap items-center justify-between gap-4">
                      <div className="space-y-2 text-xs text-slate-300">
                        <div className="font-pixel text-sky-300">
                          Escolha a Onda Inicial (1 até {MAX_INFINITE_WAVE.toLocaleString('pt-BR')})
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              sfx.click();
                              setInfiniteStartWave(1);
                            }}
                            className={`px-2.5 py-1 font-mono-num border cursor-pointer ${
                              infiniteStartWave === 1
                                ? 'bg-sky-400 text-slate-950 font-bold border-sky-200'
                                : 'bg-[#171E31] text-slate-300 border-[#2B3554]'
                            }`}
                          >
                            Onda 1
                          </button>
                          {saveState.progress.infiniteBestWave > 1 && (
                            <button
                              type="button"
                              onClick={() => {
                                sfx.click();
                                setInfiniteStartWave(
                                  Math.min(MAX_INFINITE_WAVE, saveState.progress.infiniteBestWave)
                                );
                              }}
                              className={`px-2.5 py-1 font-mono-num border cursor-pointer ${
                                infiniteStartWave === saveState.progress.infiniteBestWave
                                  ? 'bg-sky-400 text-slate-950 font-bold border-sky-200'
                                  : 'bg-[#171E31] text-slate-300 border-[#2B3554]'
                              }`}
                            >
                              Recorde (Onda {saveState.progress.infiniteBestWave})
                            </button>
                          )}
                          <input
                            type="number"
                            min={1}
                            max={MAX_INFINITE_WAVE}
                            value={infiniteStartWave}
                            onChange={(e) =>
                              setInfiniteStartWave(
                                Math.max(
                                  1,
                                  Math.min(MAX_INFINITE_WAVE, Math.floor(Number(e.target.value) || 1))
                                )
                              )
                            }
                            className="w-24 bg-[#080B14] border border-sky-400/60 px-2.5 py-1 font-mono-num text-white text-center"
                          />
                        </div>
                      </div>
                      <button
                        onClick={() => {
                          sfx.click();
                          setActiveModal(null);
                        }}
                        className="pixel-btn px-5 py-2.5 text-xs font-pixel bg-sky-500 text-slate-950 font-bold cursor-pointer shrink-0"
                      >
                        Ir para Arena (Onda {infiniteStartWave})
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* -------- HERÓIS -------- */}
              {activeModal === 'heroes' && (
                <TeamView
                  saveState={saveState}
                  onAssignSquadSlot={handleAssignSquadSlot}
                  onQuickEquipHero={handleQuickEquipHero}
                  onAutoEquipStrongest={handleAutoEquipStrongest}
                  onBuySquadSlot={handleBuySquadSlot}
                  onLevelUpHero={handleLevelUpHero}
                  onAwakenHero={handleAwakenHero}
                  onUpgradeBond={handleUpgradeBond}
                  onEquipGear={handleEquipGear}
                  onEquipCrest={handleEquipCrest}
                  onEquipHeroSkill={handleEquipHeroSkill}
                  onEvolveSaiyanMode={handleEvolveSaiyanMode}
                  onApplyHeroMutation={handleApplyHeroMutation}
                  onSellHero={handleSellHero}
                  onBulkSellWeakHeroes={handleBulkSellWeakHeroes}
                />
              )}

              {/* -------- BAG (FORJA, ESPADAS & BRASÕES) -------- */}
              {activeModal === 'bag' && (
                <ForgeAndCrestsView
                  saveState={saveState}
                  initialSubTab="forge"
                  onCraftGear={handleCraftGear}
                  onReforgeGear={handleReforgeGear}
                  onUpgradeGear={handleUpgradeGear}
                  onSellLowGradeGear={handleSellLowGradeGear}
                  onRollCrests={handleRollCrests}
                  onHatchEgg={handleHatchEgg}
                  onEquipPet={handleEquipPet}
                  onLevelUpPet={handleLevelUpPet}
                  onEvolvePet={handleEvolvePet}
                />
              )}

              {/* -------- MASCOTES (OVOS & EVOLUÇÃO) -------- */}
              {activeModal === 'pets' && (
                <ForgeAndCrestsView
                  saveState={saveState}
                  initialSubTab="pets"
                  onCraftGear={handleCraftGear}
                  onReforgeGear={handleReforgeGear}
                  onUpgradeGear={handleUpgradeGear}
                  onSellLowGradeGear={handleSellLowGradeGear}
                  onRollCrests={handleRollCrests}
                  onHatchEgg={handleHatchEgg}
                  onEquipPet={handleEquipPet}
                  onLevelUpPet={handleLevelUpPet}
                  onEvolvePet={handleEvolvePet}
                />
              )}

              {/* -------- GUILDA (SINERGIAS & MISSÕES) -------- */}
              {activeModal === 'guild' && (
                <div className="space-y-5">
                  <div className="pixel-panel p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-pixel text-sm text-amber-300 flex items-center gap-2">
                        <Shield className="w-4 h-4" /> Sinergias de Guilda ({activeTeamUps.length} Ativas)
                      </h3>
                      <span className="text-xs text-slate-400">
                        Combine heróis do mesmo universo na equipe para bônus permanentes!
                      </span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                      {TEAM_UP_BONUSES.map((syn) => {
                        const isActive = activeTeamUps.some((a) => a.id === syn.id);
                        return (
                          <div
                            key={syn.id}
                            className={`p-3.5 border-2 text-xs space-y-1 ${
                              isActive
                                ? 'bg-emerald-500/15 border-emerald-400'
                                : 'bg-[#13192B] border-[#26304A] opacity-80'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-pixel text-white">{syn.name}</span>
                              <span
                                className={`text-[10px] font-mono-num px-1.5 py-0.5 ${
                                  isActive ? 'bg-emerald-500 text-slate-950 font-bold' : 'bg-slate-800 text-slate-400'
                                }`}
                              >
                                {isActive ? 'ATIVA' : `${syn.requiredCount} Heróis`}
                              </span>
                            </div>
                            <p className="text-slate-300">{syn.description}</p>
                            <div className="text-[11px] font-mono-num text-amber-300">
                              +{syn.atkPct}% ATQ · +{syn.hpPct}% HP · +{syn.spdFlat} VEL
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="pixel-panel p-4 space-y-3">
                    <h3 className="font-pixel text-sm text-sky-300 flex items-center gap-2">
                      <Award className="w-4 h-4" /> Missões da Guilda
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {QUEST_DEFS.map((q) => {
                        const cur = getQuestProgress(q.metric);
                        const done = cur >= q.target;
                        const claimed = saveState.progress.claimedQuests.includes(q.id);
                        return (
                          <div
                            key={q.id}
                            className={`p-3.5 border-2 flex items-center justify-between gap-3 ${
                              claimed
                                ? 'bg-[#101521] border-emerald-700/60 opacity-65'
                                : done
                                  ? 'bg-[#172133] border-amber-400'
                                  : 'bg-[#13192B] border-[#26304A]'
                            }`}
                          >
                            <div className="text-xs space-y-1">
                              <div className="font-pixel text-white">{q.title}</div>
                              <div className="text-slate-400">{q.description}</div>
                              <div className="font-mono-num text-[11px] text-sky-300">
                                {Math.min(cur, q.target)} / {q.target} · +{q.rewardGems} Gemas
                              </div>
                            </div>
                            {claimed ? (
                              <span className="text-emerald-400 text-xs font-pixel flex items-center gap-1 shrink-0">
                                <CheckCircle2 className="w-4 h-4" /> Resgatado
                              </span>
                            ) : (
                              <button
                                disabled={!done}
                                onClick={() => {
                                  sfx.victory();
                                  handleClaimQuest(q.id);
                                }}
                                className="pixel-btn px-3 py-1.5 text-xs font-pixel bg-amber-500 text-slate-950 font-bold disabled:opacity-40 cursor-pointer shrink-0"
                              >
                                Resgatar
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* -------- MAIS (CONTA NA NUVEM, ÍNDICE, CÓDIGOS & ÁUDIO) -------- */}
              {activeModal === 'more' && (
                <div className="space-y-5">
                  {/* Cloud Account & Server Migration Panel */}
                  <div className="pixel-panel p-4 border-2 border-sky-400/50 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="font-pixel text-xs sm:text-sm text-sky-300 flex items-center gap-2">
                          {cloudSyncStatus === 'error' ? (
                            <CloudOff className="w-4 h-4 text-rose-400" />
                          ) : (
                            <Cloud className="w-4 h-4 text-emerald-400" />
                          )}
                          Conta do Servidor & Salvamento na Nuvem (v{serverVersion})
                        </div>
                        <p className="text-xs text-slate-300">
                          {cloudUser
                            ? `Conectado como ${cloudUser.displayName || cloudUser.email}. Sua conta e heróis são atualizados automaticamente no servidor sempre que você entra pelo celular ou PC.`
                            : 'Seu progresso já é salvo automaticamente neste servidor local. Entre com Google para vincular sua conta na nuvem e não perder nada ao atualizar ou trocar de celular!'}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`px-2.5 py-1 text-[10px] font-pixel border ${
                            cloudSyncStatus === 'synced'
                              ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                              : cloudSyncStatus === 'syncing'
                                ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                                : cloudSyncStatus === 'error'
                                  ? 'bg-rose-500/20 border-rose-400 text-rose-300'
                                  : 'bg-sky-500/20 border-sky-400 text-sky-200'
                          }`}
                        >
                          {cloudSyncStatus === 'synced'
                            ? 'NUVEM SINCRONIZADA'
                            : cloudSyncStatus === 'syncing'
                              ? 'SINCRONIZANDO...'
                              : cloudSyncStatus === 'error'
                                ? 'ERRO NA NUVEM'
                                : 'SERVIDOR LOCAL ATIVO'}
                        </span>

                        {!cloudUser ? (
                          <button
                            onClick={handleGoogleSignIn}
                            className="pixel-btn px-3.5 py-2 text-xs font-pixel bg-sky-500 text-slate-950 font-bold flex items-center gap-1.5 cursor-pointer"
                          >
                            <LogIn className="w-4 h-4" /> Entrar com Google
                          </button>
                        ) : (
                          <>
                            <button
                              onClick={handleManualSyncNow}
                              className="pixel-btn px-3 py-2 text-xs font-pixel bg-emerald-500 text-slate-950 font-bold flex items-center gap-1.5 cursor-pointer"
                            >
                              <RefreshCw className="w-3.5 h-3.5" /> Sincronizar
                            </button>
                            <button
                              onClick={handleGoogleSignOut}
                              className="pixel-btn px-3 py-2 text-xs font-pixel bg-rose-600 text-white font-bold flex items-center gap-1.5 cursor-pointer"
                            >
                              <LogOut className="w-3.5 h-3.5" /> Sair
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                    {cloudMessage && (
                      <div className="text-xs text-amber-200 bg-black/40 border border-amber-400/30 px-3 py-2">
                        {cloudMessage}
                      </div>
                    )}
                    {isEmbeddedAndroidWebView() && (
                      <div className="text-[11px] text-rose-200 bg-rose-950/50 border border-rose-400/50 px-3 py-2">
                        Aviso APK: O Google bloqueia login dentro de WebView simples de APK. Para login Google em APK, use TWA/PWABuilder ou Google Sign-In nativo. Seu progresso no servidor local continua salvo neste aparelho.
                      </div>
                    )}
                  </div>

                  {/* IP-Based Admin Verification / Panel Access */}
                  <div className="pixel-panel p-4 border-2 border-amber-400/50 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-pixel text-xs sm:text-sm text-amber-300 flex items-center gap-2">
                        <Crown className="w-4 h-4" />
                        Sistema Administrador por IP
                      </div>
                      <span className="text-[11px] font-mono-num text-slate-300 flex items-center gap-1.5">
                        <Network className="w-3.5 h-3.5 text-sky-400" />
                        Seu IP: {adminStatus?.currentIp || adminStatus?.currentIpMasked || 'verificando...'}
                      </span>
                    </div>

                    {adminStatus?.isAdmin ? (
                      <div className="flex flex-wrap items-center justify-between gap-3 bg-emerald-500/10 border border-emerald-400/40 p-3">
                        <div className="text-xs text-emerald-200">
                          IP autorizado! Todos os jogadores conectados no seu endereço IP têm acesso completo ao Painel Administrador (Pets, Animes, Heróis, Nível Infinito, Armaduras e Tudo).
                        </div>
                        <button
                          onClick={() => {
                            sfx.menuOpen();
                            setActiveModal(null);
                            setAdminOpen(true);
                          }}
                          className="pixel-btn px-4 py-2 text-xs font-pixel bg-amber-400 text-slate-950 font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
                        >
                          <Crown className="w-4 h-4" /> Abrir Painel ADM
                        </button>
                      </div>
                    ) : (
                      <form onSubmit={handleClaimAdminIp} className="space-y-2">
                        <p className="text-xs text-slate-300">
                          {adminStatus?.needsFirstSetup
                            ? 'Primeiro acesso do criador: defina uma senha secreta de Administrador para vincular automaticamente o seu endereço IP atual.'
                            : 'Conectado de um IP não autorizado. Caso você seja o dono do jogo em outro Wi-Fi/4G, digite a senha de Administrador para autorizar este IP:'}
                        </p>
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="password"
                            minLength={6}
                            maxLength={128}
                            value={adminPasscodeInput}
                            onChange={(e) => setAdminPasscodeInput(e.target.value)}
                            placeholder={
                              adminStatus?.needsFirstSetup
                                ? 'Crie sua senha Admin (mín. 6 caracteres)...'
                                : 'Senha secreta do Administrador...'
                            }
                            className="flex-1 min-w-[210px] bg-[#080B14] border-2 border-[#3A4870] px-3 py-2 text-xs text-white"
                          />
                          <button
                            type="submit"
                            disabled={adminAuthBusy || adminPasscodeInput.trim().length < 6}
                            className="pixel-btn px-4 py-2 text-xs font-pixel bg-amber-500 text-slate-950 font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                            {adminStatus?.needsFirstSetup ? 'Registrar Meu IP Admin' : 'Autorizar Este IP'}
                          </button>
                        </div>
                        {adminAuthMsg && (
                          <div className="text-xs text-amber-200 bg-black/40 border border-amber-400/30 px-3 py-1.5">
                            {adminAuthMsg}
                          </div>
                        )}
                      </form>
                    )}
                  </div>

                  <div className="pixel-panel p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs font-pixel text-amber-300">
                      <BookOpen className="w-4 h-4" />
                      Opções do Cliente, APK & Códigos
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <PWAInstallButton variant="compact" />

                      <button
                        onClick={() => {
                          sfx.menuOpen();
                          setCodesOpen(true);
                        }}
                        className="pixel-btn px-3.5 py-2 text-xs font-pixel bg-amber-500 text-slate-950 font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Gift className="w-4 h-4" /> Códigos VIP
                      </button>

                      <button
                        onClick={() => setBgmEnabled((v) => !v)}
                        className={`pixel-btn px-3.5 py-2 text-xs font-pixel flex items-center gap-1.5 cursor-pointer ${
                          bgmEnabled ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        <Music className="w-4 h-4" /> Música: {bgmEnabled ? 'ON' : 'OFF'}
                      </button>

                      <button
                        onClick={() =>
                          setSaveState((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))
                        }
                        className={`pixel-btn px-3.5 py-2 text-xs font-pixel flex items-center gap-1.5 cursor-pointer ${
                          saveState.soundEnabled ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {saveState.soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                        Efeitos: {saveState.soundEnabled ? 'ON' : 'OFF'}
                      </button>

                      <button
                        onClick={() => {
                          sfx.click();
                          setActiveModal(null);
                          setScreenPhase('login');
                        }}
                        className="pixel-btn px-3.5 py-2 text-xs font-pixel bg-[#1D2842] text-sky-200 flex items-center gap-1.5 cursor-pointer"
                      >
                        <LogIn className="w-4 h-4" /> Tela Inicial
                      </button>
                    </div>
                  </div>

                  <CodexAndQuestsView
                    saveState={saveState}
                    onClaimQuest={handleClaimQuest}
                    onClaimIndexMilestone={handleClaimIndexMilestone}
                  />
                </div>
              )}

              {/* -------- LOJA (ROLETAS DE HERÓIS, PETS, EVENTO, ESPADAS & VÁRIOS NEGÓCIOS) -------- */}
              {activeModal === 'shop' && (
                <ShopAndRouletteView
                  saveState={saveState}
                  initialSubTab={shopInitialTab}
                  onSpinHeroWheel={handleSpinHeroWheel}
                  onSpinPetWheel={handleSpinPetWheel}
                  onSpinEventHeroWheel={handleSpinEventHeroWheel}
                  onSpinEventPetWheel={handleSpinEventPetWheel}
                  onEquipPet={handleEquipPet}
                  onQuickEquipHero={handleQuickEquipHero}
                  onBuySquadSlot={handleBuySquadSlot}
                  onBuyLuckUpgrade={handleBuyLuckUpgrade}
                  onClaimEventMission={handleClaimEventMission}
                  onBuyEventItem={handleBuyEventItem}
                  onBuySword={handleBuySword}
                  onBuyBundle={handleBuyBundle}
                  onBuyHeroMutation={handleBuyHeroMutation}
                  onApplyHeroMutation={handleApplyHeroMutation}
                  onBuyShopSkill={handleBuyShopSkill}
                  onEquipHeroSkill={handleEquipHeroSkill}
                />
              )}
            </div>
          </div>
        </div>
      )}

      {codesOpen && (
        <CodesModal
          saveState={saveState}
          onClose={() => setCodesOpen(false)}
          onRedeemCode={handleRedeemCode}
          onResetSave={() => setSaveState(createInitialSaveState())}
        />
      )}

      {adminOpen && adminStatus?.isAdmin && (
        <AdminPanelModal
          saveState={saveState}
          adminStatus={adminStatus}
          onClose={() => setAdminOpen(false)}
          onForgeHero={handleAdminForgeHero}
          onUpdateOwnedHero={handleAdminUpdateOwnedHero}
          onSummonPet={handleAdminSummonPet}
          onGrantGear={handleAdminGrantGear}
          onGrantCrest={handleAdminGrantCrest}
          onUnlockWorld={handleAdminUnlockWorld}
          onAdjustResource={handleAdminAdjustResource}
          onUpdateAccountSettings={handleAdminUpdateAccountSettings}
          onManageIp={handleManageAdminIp}
        />
      )}

      <OfflineIndicator />
    </div>
  );
}

export default App;
