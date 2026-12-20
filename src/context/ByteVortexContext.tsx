import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  AiDifficulty,
  AiMemoryStore,
  BiosEntry,
  CalendarProposal,
  ChampionshipEvent,
  ChampionshipState,
  ControlConfig,
  MatchHistoryRecord,
  NotificationItem,
  NotificationPreferences,
  PageId,
  PlayerProfile,
  PrizeConfig,
  RankingEntry,
  RefereeReport,
  RetroSystemId,
  RomCheckReport,
  RomEntry,
  ReviewStatus,
} from '../types/bytevortex';
import {
  DEFAULT_CONTROL_CONFIG,
  DEFAULT_NOTIFICATION_PREFS,
  INITIAL_CHAMPIONSHIP_STATE,
} from '../data/systems';
import {
  analyzeBiosFile,
  analyzeRomFile,
  isKnownBiosFileName,
  isSupportedRomFileName,
} from '../engine/romAnalyzer';
import {
  deleteBiosBinary,
  deleteRomBinary,
  loadLocalJson,
  saveBiosBinary,
  saveLocalJson,
  saveRomBinary,
} from '../engine/romStorage';
import { createInitialAiMemory, runReinforcementTrainingBatch } from '../engine/aiEngine';
import { retroAudio } from '../engine/audioFx';

export interface ActiveGameSession {
  gameTitle: string;
  system: RetroSystemId;
  coreName: string;
  romId: string;
  isOfficialChampionship?: boolean;
}

export interface RomImportSummary {
  imported: number;
  biosImported: number;
  duplicatesSkipped: number;
  ignoredFiles: number;
  rejected: string[];
}

interface ByteVortexContextValue {
  currentPage: PageId;
  navigate: (page: PageId) => void;
  activeSession: ActiveGameSession | null;
  launchGameSession: (session: ActiveGameSession, targetPage: 'play-solo' | 'play-with-me') => void;
  clearActiveSession: () => void;
  roms: RomEntry[];
  biosVault: BiosEntry[];
  checkReports: RomCheckReport[];
  connectedFolderName: string | null;
  supportsDirectoryPicker: boolean;
  importRomFiles: (
    files: FileList | File[],
    options?: { skipUnsupported?: boolean }
  ) => Promise<RomImportSummary>;
  connectAndScanFolder: () => Promise<RomImportSummary | null>;
  rescanConnectedFolder: () => Promise<RomImportSummary | null>;
  inspectRomWithoutImporting: (file: File) => Promise<RomCheckReport>;
  importBiosFiles: (files: FileList | File[]) => Promise<number>;
  removeRom: (id: string) => Promise<void>;
  removeBios: (id: string) => Promise<void>;
  toggleFavoriteRom: (id: string) => void;
  setRomPreferredCore: (id: string, core: string) => void;
  aiMemory: AiMemoryStore;
  aiDifficulty: AiDifficulty;
  setAiDifficulty: (diff: AiDifficulty) => void;
  runTraining: (episodes: number, difficulty: AiDifficulty, gameTitle: string) => void;
  updateAiHyperparams: (params: {
    learningRate?: number;
    discountFactor?: number;
    epsilon?: number;
  }) => void;
  resetAiMemory: () => void;
  controlConfig: ControlConfig;
  updateControlConfig: (patch: Partial<ControlConfig>) => void;
  resetControlConfig: () => void;
  playerProfile: PlayerProfile;
  updatePlayerProfile: (patch: Partial<PlayerProfile>) => void;
  matchHistory: MatchHistoryRecord[];
  humanRankings: RankingEntry[];
  aiRankings: RankingEntry[];
  recordCompletedMatch: (args: {
    gameTitle: string;
    system: RetroSystemId;
    mode: MatchHistoryRecord['mode'];
    opponentLabel: string;
    playerScore: number;
    opponentScore: number;
    result: MatchHistoryRecord['result'];
    durationSec: number;
    refereeReport: RefereeReport;
    romId?: string;
  }) => void;
  refereeReports: RefereeReport[];
  submitHumanRefereeReview: (reportId: string, status: ReviewStatus, note: string) => void;
  championship: ChampionshipState;
  toggleChampionshipEnrollment: () => void;
  setChampionshipSystems: (systems: RetroSystemId[]) => void;
  generateSmartCalendarProposal: (format: CalendarProposal['format']) => void;
  approveAndPublishProposal: () => void;
  rejectPendingProposal: () => void;
  updateOfficialEventSchedule: (eventId: string, dateIso: string, timeLabel: string) => void;
  updateChampionshipPrizes: (prizes: PrizeConfig) => void;
  closeCurrentSeasonAndPrepareNext: () => void;
  notifications: NotificationItem[];
  notificationPrefs: NotificationPreferences;
  unreadNotificationsCount: number;
  requestNotificationPermission: () => Promise<void>;
  toggleNotificationCategory: (cat: keyof NotificationPreferences['categories']) => void;
  pushNotification: (
    category: keyof NotificationPreferences['categories'],
    title: string,
    body: string
  ) => void;
  markAllNotificationsRead: () => void;
  clearNotifications: () => void;
}

const KEYS = {
  roms: 'bv_roms_v1',
  bios: 'bv_bios_v1',
  checks: 'bv_checks_v1',
  aiMemory: 'bv_ai_memory_v1',
  aiDifficulty: 'bv_ai_diff_v1',
  controls: 'bv_controls_v1',
  profile: 'bv_profile_v1',
  history: 'bv_history_v1',
  referee: 'bv_referee_v1',
  championship: 'bv_championship_v1',
  notifPrefs: 'bv_notif_prefs_v1',
  notifs: 'bv_notifs_v1',
};

const INITIAL_PROFILE: PlayerProfile = {
  displayName: 'Jogador ByteVortex',
  gamerTag: 'BVX-01',
  wins: 0,
  losses: 0,
  draws: 0,
  points: 0,
  championshipPoints: 0,
  favoriteSystem: 'arcade',
  createdAt: new Date().toISOString(),
};

const INITIAL_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'ntf-welcome-2026',
    category: 'registrationOpen',
    title: 'Inscrições abertas — ByteVortex Retro Championship 2026',
    body: 'A temporada anual 2026 está aberta para os 7 sistemas retrô clássicos. Acesse Campeonatos para confirmar sua participação.',
    createdAt: new Date().toISOString(),
    read: false,
    channel: 'local',
  },
  {
    id: 'ntf-calendar-2026',
    category: 'calendarPublished',
    title: 'Calendário oficial 2026–2027 publicado',
    body: 'Qualificatórias contra a Champion AI iniciam em 28/12/2026 às 20:00 BRT. Todas as datas podem ser atualizadas sem reinstalar o app.',
    createdAt: new Date().toISOString(),
    read: false,
    channel: 'remote_ready',
  },
];

const ByteVortexContext = createContext<ByteVortexContextValue | null>(null);

interface DirectoryHandleLike {
  name: string;
  values: () => AsyncIterable<{
    kind: 'file' | 'directory';
    name: string;
    getFile?: () => Promise<File>;
    values?: DirectoryHandleLike['values'];
  }>;
}

async function collectFilesFromDirectory(
  handle: DirectoryHandleLike,
  out: File[],
  depth = 0
): Promise<void> {
  if (depth > 5) return;
  for await (const entry of handle.values()) {
    if (entry.kind === 'file' && entry.getFile) {
      try {
        out.push(await entry.getFile());
      } catch {
        // Ignore unreadable system files
      }
    } else if (entry.kind === 'directory' && entry.values) {
      await collectFilesFromDirectory(entry as DirectoryHandleLike, out, depth + 1);
    }
  }
}

export const ByteVortexProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentPage, setCurrentPage] = useState<PageId>('home');
  const [activeSession, setActiveSession] = useState<ActiveGameSession | null>(null);
  const directoryHandleRef = React.useRef<DirectoryHandleLike | null>(null);
  const [connectedFolderName, setConnectedFolderName] = useState<string | null>(null);
  const supportsDirectoryPicker =
    typeof window !== 'undefined' &&
    typeof (window as unknown as { showDirectoryPicker?: unknown }).showDirectoryPicker ===
      'function';

  const [roms, setRoms] = useState<RomEntry[]>(() => loadLocalJson<RomEntry[]>(KEYS.roms, []));
  const [biosVault, setBiosVault] = useState<BiosEntry[]>(() =>
    loadLocalJson<BiosEntry[]>(KEYS.bios, [])
  );
  const [checkReports, setCheckReports] = useState<RomCheckReport[]>(() =>
    loadLocalJson<RomCheckReport[]>(KEYS.checks, [])
  );
  const [aiMemory, setAiMemory] = useState<AiMemoryStore>(() =>
    loadLocalJson<AiMemoryStore>(KEYS.aiMemory, createInitialAiMemory())
  );
  const [aiDifficulty, setAiDifficultyState] = useState<AiDifficulty>(() =>
    loadLocalJson<AiDifficulty>(KEYS.aiDifficulty, 'intermediario')
  );
  const [controlConfig, setControlConfig] = useState<ControlConfig>(() =>
    loadLocalJson<ControlConfig>(KEYS.controls, DEFAULT_CONTROL_CONFIG)
  );
  const [playerProfile, setPlayerProfile] = useState<PlayerProfile>(() =>
    loadLocalJson<PlayerProfile>(KEYS.profile, INITIAL_PROFILE)
  );
  const [matchHistory, setMatchHistory] = useState<MatchHistoryRecord[]>(() =>
    loadLocalJson<MatchHistoryRecord[]>(KEYS.history, [])
  );
  const [refereeReports, setRefereeReports] = useState<RefereeReport[]>(() =>
    loadLocalJson<RefereeReport[]>(KEYS.referee, [])
  );
  const [championship, setChampionship] = useState<ChampionshipState>(() =>
    loadLocalJson<ChampionshipState>(KEYS.championship, INITIAL_CHAMPIONSHIP_STATE)
  );
  const [notificationPrefs, setNotificationPrefs] = useState<NotificationPreferences>(() => {
    const saved = loadLocalJson<NotificationPreferences>(KEYS.notifPrefs, DEFAULT_NOTIFICATION_PREFS);
    let browserPerm: NotificationPreferences['permissionStatus'] = 'unsupported';
    try {
      if (typeof window !== 'undefined' && 'Notification' in window) {
        browserPerm = Notification.permission as NotificationPreferences['permissionStatus'];
      }
    } catch {
      browserPerm = 'unsupported';
    }
    return { ...saved, permissionStatus: browserPerm };
  });
  const [notifications, setNotifications] = useState<NotificationItem[]>(() =>
    loadLocalJson<NotificationItem[]>(KEYS.notifs, INITIAL_NOTIFICATIONS)
  );

  useEffect(() => {
    retroAudio.enabled = controlConfig.audioEnabled;
    retroAudio.volume = controlConfig.audioVolume;
  }, [controlConfig.audioEnabled, controlConfig.audioVolume]);

  useEffect(() => saveLocalJson(KEYS.roms, roms), [roms]);
  useEffect(() => saveLocalJson(KEYS.bios, biosVault), [biosVault]);
  useEffect(() => saveLocalJson(KEYS.checks, checkReports.slice(0, 30)), [checkReports]);
  useEffect(() => saveLocalJson(KEYS.aiMemory, aiMemory), [aiMemory]);
  useEffect(() => saveLocalJson(KEYS.aiDifficulty, aiDifficulty), [aiDifficulty]);
  useEffect(() => saveLocalJson(KEYS.controls, controlConfig), [controlConfig]);
  useEffect(() => saveLocalJson(KEYS.profile, playerProfile), [playerProfile]);
  useEffect(() => saveLocalJson(KEYS.history, matchHistory.slice(0, 100)), [matchHistory]);
  useEffect(() => saveLocalJson(KEYS.referee, refereeReports.slice(0, 60)), [refereeReports]);
  useEffect(() => saveLocalJson(KEYS.championship, championship), [championship]);
  useEffect(() => saveLocalJson(KEYS.notifPrefs, notificationPrefs), [notificationPrefs]);
  useEffect(() => saveLocalJson(KEYS.notifs, notifications.slice(0, 50)), [notifications]);

  const navigate = (page: PageId) => {
    setCurrentPage(page);
    try {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      // ignore
    }
  };

  const launchGameSession = (
    session: ActiveGameSession,
    targetPage: 'play-solo' | 'play-with-me'
  ) => {
    setActiveSession(session);
    navigate(targetPage);
  };

  const clearActiveSession = () => setActiveSession(null);

  const pushNotification = (
    category: keyof NotificationPreferences['categories'],
    title: string,
    body: string
  ) => {
    if (!notificationPrefs.categories[category]) return;
    const item: NotificationItem = {
      id: `ntf-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      category,
      title,
      body,
      createdAt: new Date().toISOString(),
      read: false,
      channel: 'local',
    };
    setNotifications((prev) => [item, ...prev].slice(0, 50));

    try {
      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted'
      ) {
        new Notification(title, { body });
      }
    } catch {
      // Ignore restricted iframe notification context
    }
  };

  const importRomFiles = async (
    files: FileList | File[],
    options?: { skipUnsupported?: boolean }
  ): Promise<RomImportSummary> => {
    const list = Array.from(files);
    const rejected: string[] = [];
    const newlyImported: RomEntry[] = [];
    const newlyAddedBios: BiosEntry[] = [];
    const newReports: RomCheckReport[] = [];
    let duplicatesSkipped = 0;
    let ignoredFiles = 0;

    for (const file of list) {
      if (isKnownBiosFileName(file.name)) {
        const lowerName = file.name.toLowerCase().trim();
        const existsBios =
          biosVault.some((b) => b.normalizedName === lowerName && b.fileSize === file.size) ||
          newlyAddedBios.some((b) => b.normalizedName === lowerName && b.fileSize === file.size);
        if (existsBios) {
          duplicatesSkipped++;
          continue;
        }
        const { bios, buffer } = await analyzeBiosFile(file);
        await saveBiosBinary(bios.id, buffer);
        newlyAddedBios.push(bios);
        continue;
      }

      if (options?.skipUnsupported && !isSupportedRomFileName(file.name)) {
        ignoredFiles++;
        continue;
      }

      const activeBiosVault = [...newlyAddedBios, ...biosVault];
      const { report, buffer } = await analyzeRomFile(file, activeBiosVault, [
        ...roms,
        ...newlyImported,
      ]);
      newReports.push(report);

      if (!report.detectedSystem) {
        rejected.push(`${file.name} (formato não suportado ou fora dos 7 sistemas retrô)`);
        continue;
      }

      const alreadyExists =
        roms.some((r) => r.crc32 === report.crc32 && r.fileSize === file.size) ||
        newlyImported.some((r) => r.crc32 === report.crc32 && r.fileSize === file.size);
      if (alreadyExists) {
        duplicatesSkipped++;
        continue;
      }

      const id = `rom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const savedBinary = await saveRomBinary(id, buffer);

      newlyImported.push({
        id,
        fileName: file.name,
        displayName: report.detectedTitle,
        system: report.detectedSystem,
        fileSize: file.size,
        extension: report.extension,
        crc32: report.crc32,
        sha1: report.sha1,
        importedAt: new Date().toISOString(),
        lastPlayedAt: null,
        playCount: 0,
        favorite: false,
        preferredCore: report.recommendedCore,
        integrityStatus: report.integrityStatus,
        lastReport: report,
        hasBinaryStored: savedBinary,
      });
    }

    if (newlyAddedBios.length > 0) {
      const nextVault = [...newlyAddedBios, ...biosVault];
      setBiosVault(nextVault);
      if (nextVault.some((b) => b.normalizedName === 'neogeo.zip')) {
        setRoms((prev) =>
          prev.map((rom) => {
            if (rom.lastReport.missingBios.includes('neogeo.zip')) {
              const updatedMissing = rom.lastReport.missingBios.filter((b) => b !== 'neogeo.zip');
              const updatedStatus =
                updatedMissing.length === 0 && !rom.lastReport.missingParentRom
                  ? 'valid'
                  : rom.integrityStatus;
              return {
                ...rom,
                integrityStatus: updatedStatus,
                lastReport: {
                  ...rom.lastReport,
                  missingBios: updatedMissing,
                  integrityStatus: updatedStatus,
                },
              };
            }
            return rom;
          })
        );
      }
    }

    if (newReports.length > 0) setCheckReports((prev) => [...newReports, ...prev].slice(0, 30));
    if (newlyImported.length > 0) {
      setRoms((prev) => [...newlyImported, ...prev]);
      setActiveSession((prev) =>
        prev ?? {
          gameTitle: newlyImported[0].displayName,
          system: newlyImported[0].system,
          coreName: newlyImported[0].preferredCore,
          romId: newlyImported[0].id,
          isOfficialChampionship: false,
        }
      );
    }

    return {
      imported: newlyImported.length,
      biosImported: newlyAddedBios.length,
      duplicatesSkipped,
      ignoredFiles,
      rejected,
    };
  };

  const connectAndScanFolder = async (): Promise<RomImportSummary | null> => {
    const picker = (
      window as unknown as {
        showDirectoryPicker?: (opts?: { mode?: 'read' }) => Promise<DirectoryHandleLike>;
      }
    ).showDirectoryPicker;
    if (typeof picker !== 'function') return null;

    try {
      const dirHandle = await picker({ mode: 'read' });
      directoryHandleRef.current = dirHandle;
      setConnectedFolderName(dirHandle.name);
      const collected: File[] = [];
      await collectFilesFromDirectory(dirHandle, collected);
      return await importRomFiles(collected, { skipUnsupported: true });
    } catch {
      return null;
    }
  };

  const rescanConnectedFolder = async (): Promise<RomImportSummary | null> => {
    const dirHandle = directoryHandleRef.current;
    if (!dirHandle) return null;
    try {
      const collected: File[] = [];
      await collectFilesFromDirectory(dirHandle, collected);
      return await importRomFiles(collected, { skipUnsupported: true });
    } catch {
      return null;
    }
  };

  const inspectRomWithoutImporting = async (file: File): Promise<RomCheckReport> => {
    const { report } = await analyzeRomFile(file, biosVault, roms);
    setCheckReports((prev) => [report, ...prev].slice(0, 30));
    return report;
  };

  const importBiosFiles = async (files: FileList | File[]): Promise<number> => {
    const list = Array.from(files);
    const added: BiosEntry[] = [];
    for (const file of list) {
      const { bios, buffer } = await analyzeBiosFile(file);
      await saveBiosBinary(bios.id, buffer);
      added.push(bios);
    }
    if (added.length > 0) {
      const nextVault = [...added, ...biosVault];
      setBiosVault(nextVault);
      const hasNeoGeo = nextVault.some((b) => b.normalizedName === 'neogeo.zip');
      if (hasNeoGeo) {
        setRoms((prev) =>
          prev.map((rom) => {
            if (rom.lastReport.missingBios.includes('neogeo.zip')) {
              const updatedMissing = rom.lastReport.missingBios.filter((b) => b !== 'neogeo.zip');
              const updatedStatus =
                updatedMissing.length === 0 && !rom.lastReport.missingParentRom
                  ? 'valid'
                  : rom.integrityStatus;
              return {
                ...rom,
                integrityStatus: updatedStatus,
                lastReport: {
                  ...rom.lastReport,
                  missingBios: updatedMissing,
                  integrityStatus: updatedStatus,
                },
              };
            }
            return rom;
          })
        );
      }
    }
    return added.length;
  };

  const removeRom = async (id: string) => {
    await deleteRomBinary(id);
    setRoms((prev) => prev.filter((r) => r.id !== id));
    setActiveSession((prev) => (prev?.romId === id ? null : prev));
  };

  const removeBios = async (id: string) => {
    await deleteBiosBinary(id);
    setBiosVault((prev) => prev.filter((b) => b.id !== id));
  };

  const toggleFavoriteRom = (id: string) => {
    setRoms((prev) => prev.map((r) => (r.id === id ? { ...r, favorite: !r.favorite } : r)));
  };

  const setRomPreferredCore = (id: string, core: string) => {
    setRoms((prev) => prev.map((r) => (r.id === id ? { ...r, preferredCore: core } : r)));
  };

  const setAiDifficulty = (diff: AiDifficulty) => setAiDifficultyState(diff);

  const runTraining = (episodes: number, difficulty: AiDifficulty, gameTitle: string) => {
    setAiMemory((prev) => runReinforcementTrainingBatch(prev, episodes, difficulty, gameTitle));
  };

  const updateAiHyperparams = (params: {
    learningRate?: number;
    discountFactor?: number;
    epsilon?: number;
  }) => {
    setAiMemory((prev) => ({
      ...prev,
      learningRate: params.learningRate ?? prev.learningRate,
      discountFactor: params.discountFactor ?? prev.discountFactor,
      epsilon: params.epsilon ?? prev.epsilon,
      lastUpdated: new Date().toISOString(),
    }));
  };

  const resetAiMemory = () => setAiMemory(createInitialAiMemory());
  const updateControlConfig = (patch: Partial<ControlConfig>) =>
    setControlConfig((prev) => ({ ...prev, ...patch }));
  const resetControlConfig = () => setControlConfig(DEFAULT_CONTROL_CONFIG);
  const updatePlayerProfile = (patch: Partial<PlayerProfile>) =>
    setPlayerProfile((prev) => ({ ...prev, ...patch }));

  const recordCompletedMatch: ByteVortexContextValue['recordCompletedMatch'] = ({
    gameTitle,
    system,
    mode,
    opponentLabel,
    playerScore,
    opponentScore,
    result,
    durationSec,
    refereeReport,
    romId,
  }) => {
    const record: MatchHistoryRecord = {
      id: refereeReport.matchId,
      playedAt: new Date().toISOString(),
      gameTitle,
      system,
      mode,
      opponentLabel,
      playerScore,
      opponentScore,
      result,
      durationSec,
      refereeReportId: refereeReport.id,
    };

    setMatchHistory((prev) => [record, ...prev].slice(0, 100));
    setRefereeReports((prev) => [refereeReport, ...prev].slice(0, 60));

    if (romId) {
      setRoms((prev) =>
        prev.map((r) =>
          r.id === romId
            ? { ...r, playCount: r.playCount + 1, lastPlayedAt: new Date().toISOString() }
            : r
        )
      );
    }

    const earnedPoints = result === 'win' ? 100 : result === 'draw' ? 40 : 15;
    setPlayerProfile((prev) => ({
      ...prev,
      wins: prev.wins + (result === 'win' ? 1 : 0),
      losses: prev.losses + (result === 'loss' ? 1 : 0),
      draws: prev.draws + (result === 'draw' ? 1 : 0),
      points: prev.points + earnedPoints,
      championshipPoints: prev.championshipPoints + (mode === 'championship' ? earnedPoints : 0),
    }));

    if (mode === 'championship') {
      pushNotification(
        'results',
        `Resultado oficial registrado (${result === 'win' ? 'Vitória' : result === 'loss' ? 'Derrota' : 'Empate'})`,
        `${gameTitle}: ${playerScore} x ${opponentScore} contra ${opponentLabel}. Relatório auditado pelo ByteVortex Referee.`
      );
    }
  };

  const submitHumanRefereeReview = (reportId: string, status: ReviewStatus, note: string) => {
    setRefereeReports((prev) =>
      prev.map((rep) => {
        if (rep.id !== reportId) return rep;
        return {
          ...rep,
          reviewStatus: status,
          humanReviewNote: note.trim() || 'Revisão humana registrada sem observações adicionais.',
          eventLedger: [
            ...rep.eventLedger,
            {
              timestampMs: Date.now(),
              elapsedSec: rep.durationSec,
              type: 'HUMAN_REVIEW',
              description: `Revisão humana concluída: ${status}`,
              evidenceValue: note.trim() || 'Decisão auditada',
            },
          ],
        };
      })
    );
  };

  const toggleChampionshipEnrollment = () => {
    setChampionship((prev) => {
      const nextEnrolled = !prev.isUserEnrolled;
      if (nextEnrolled) {
        pushNotification(
          'registrationOpen',
          `Inscrição confirmada — Temporada ${prev.seasonYear}`,
          `${playerProfile.displayName} está inscrito no BYTEVORTEX RETRO CHAMPIONSHIP ${prev.seasonYear}.`
        );
      }
      return {
        ...prev,
        isUserEnrolled: nextEnrolled,
        enrolledAt: nextEnrolled ? new Date().toISOString() : null,
      };
    });
  };

  const setChampionshipSystems = (systems: RetroSystemId[]) => {
    if (systems.length === 0) return;
    setChampionship((prev) => ({ ...prev, selectedSystems: systems }));
  };

  const generateSmartCalendarProposal = (format: CalendarProposal['format']) => {
    const year = championship.seasonYear;
    const baseMonth = championship.seasonStatus === 'encerrada' ? `${year + 1}-03` : `${year + 1}-01`;
    const targetYear = championship.seasonStatus === 'encerrada' ? year + 1 : year;

    const proposedEvents: ChampionshipEvent[] = [
      {
        id: `prop-reg-${Date.now()}`,
        title: `Abertura de Inscrições — ${format}`,
        phase: 'inscricoes',
        dateIso: `${baseMonth}-05`,
        timeLabel: '19:00 BRT',
        systems: championship.selectedSystems,
        featuredGames: ['The King of Fighters 2002 Magic Plus II', 'Metal Slug 3'],
        status: 'agendado',
      },
      {
        id: `prop-qual-${Date.now() + 1}`,
        title: 'Rodada Classificatória vs Champion AI',
        phase: 'qualificatorias',
        dateIso: `${baseMonth}-12`,
        timeLabel: '20:00 BRT',
        systems: championship.selectedSystems,
        featuredGames: ['The King of Fighters 2002', 'Clássicos SNES & Mega Drive'],
        status: 'agendado',
      },
      {
        id: `prop-play-${Date.now() + 2}`,
        title: `Playoffs Oficiais (${format})`,
        phase: 'playoffs',
        dateIso: `${baseMonth}-19`,
        timeLabel: '19:30 BRT',
        systems: championship.selectedSystems,
        featuredGames: ['Metal Slug 3', 'The King of Fighters 2002 Magic Plus II'],
        status: 'agendado',
      },
      {
        id: `prop-fin-${Date.now() + 3}`,
        title: `Grande Final & Encerramento — Temporada ${targetYear}`,
        phase: 'final',
        dateIso: `${baseMonth}-26`,
        timeLabel: '21:00 BRT',
        systems: championship.selectedSystems,
        featuredGames: ['The King of Fighters 2002 Magic Plus II', 'Final Multi-Sistema'],
        status: 'agendado',
      },
    ];

    setChampionship((prev) => ({
      ...prev,
      pendingProposal: {
        id: `calprop-${Date.now()}`,
        proposedAt: new Date().toISOString(),
        seasonYear: targetYear,
        format,
        proposedEvents,
        rationale: `Proposta otimizada para horário nobre (19h–21h BRT), cobrindo ${championship.selectedSystems.length} sistema(s) retrô selecionados com janelas de auditoria do ByteVortex Referee.`,
        status: 'pending_admin',
      },
    }));
  };

  const approveAndPublishProposal = () => {
    setChampionship((prev) => {
      if (!prev.pendingProposal) return prev;
      pushNotification(
        'calendarPublished',
        `Calendário oficial ${prev.pendingProposal.seasonYear} aprovado e publicado`,
        `Formato ${prev.pendingProposal.format} aprovado pelo administrador com ${prev.pendingProposal.proposedEvents.length} etapas oficiais.`
      );
      return {
        ...prev,
        seasonYear: prev.pendingProposal.seasonYear,
        seasonStatus: 'inscricoes_abertas',
        officialCalendar: prev.pendingProposal.proposedEvents,
        pendingProposal: null,
      };
    });
  };

  const rejectPendingProposal = () =>
    setChampionship((prev) => ({ ...prev, pendingProposal: null }));

  const updateOfficialEventSchedule = (eventId: string, dateIso: string, timeLabel: string) => {
    setChampionship((prev) => ({
      ...prev,
      officialCalendar: prev.officialCalendar.map((ev) =>
        ev.id === eventId ? { ...ev, dateIso, timeLabel } : ev
      ),
    }));
    pushNotification(
      'matchSchedules',
      'Horário do calendário atualizado dinamicamente',
      `Nova data programada: ${dateIso} às ${timeLabel} (atualização sem reinstalar o aplicativo).`
    );
  };

  const updateChampionshipPrizes = (prizes: PrizeConfig) =>
    setChampionship((prev) => ({ ...prev, prizes }));

  const closeCurrentSeasonAndPrepareNext = () => {
    setChampionship((prev) => {
      const closedYear = prev.seasonYear;
      const nextYear = closedYear + 1;
      const officialMatchesCount = matchHistory.filter((m) => m.mode === 'championship').length;
      pushNotification(
        'nextSeason',
        `Temporada ${closedYear} encerrada · Temporada ${nextYear} preparada`,
        `Resultados oficiais arquivados. A estrutura da Temporada ${nextYear} já está pronta para aprovação de calendário.`
      );
      return {
        ...prev,
        seasonStatus: 'encerrada',
        nextSeasonYear: nextYear,
        nextSeasonPrepared: true,
        isUserEnrolled: false,
        seasonArchive: [
          {
            year: closedYear,
            championHuman: playerProfile.displayName,
            championAi: `Champion AI (${aiMemory.totalEpisodes} ep.)`,
            totalMatches: officialMatchesCount,
            closedAt: new Date().toISOString(),
          },
          ...prev.seasonArchive,
        ],
      };
    });
  };

  const requestNotificationPermission = async () => {
    try {
      if (typeof window === 'undefined' || !('Notification' in window)) {
        setNotificationPrefs((prev) => ({ ...prev, permissionStatus: 'unsupported' }));
        return;
      }
      const perm = await Notification.requestPermission();
      setNotificationPrefs((prev) => ({
        ...prev,
        permissionStatus: perm as NotificationPreferences['permissionStatus'],
      }));
      if (perm === 'granted') {
        pushNotification(
          'officialDate',
          'Notificações ByteVortex ativadas',
          'Você receberá avisos locais sobre inscrições, calendário, horários de partidas e resultados oficiais.'
        );
      }
    } catch {
      setNotificationPrefs((prev) => ({ ...prev, permissionStatus: 'unsupported' }));
    }
  };

  const toggleNotificationCategory = (cat: keyof NotificationPreferences['categories']) => {
    setNotificationPrefs((prev) => ({
      ...prev,
      categories: { ...prev.categories, [cat]: !prev.categories[cat] },
    }));
  };

  const markAllNotificationsRead = () =>
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  const clearNotifications = () => setNotifications([]);

  const humanRankings = useMemo<RankingEntry[]>(() => {
    const userTotal = playerProfile.wins + playerProfile.losses;
    const userRate = userTotal > 0 ? Math.round((playerProfile.wins / userTotal) * 100) : 0;

    return [
      {
        id: 'human-current-user',
        name: playerProfile.displayName,
        tag: playerProfile.gamerTag,
        entityType: 'human' as const,
        points: playerProfile.championshipPoints + playerProfile.points,
        wins: playerProfile.wins,
        losses: playerProfile.losses,
        winRate: userRate,
        preferredSystem: playerProfile.favoriteSystem,
        isCurrentUser: true,
      },
    ];
  }, [playerProfile]);

  const aiRankings = useMemo<RankingEntry[]>(() => {
    const aiMatches = matchHistory.filter((m) => m.mode !== 'ai_vs_ai');
    const aiWinsVsHuman = aiMatches.filter((m) => m.result === 'loss').length;
    const aiLossesVsHuman = aiMatches.filter((m) => m.result === 'win').length;
    const totalAi = aiMemory.wins + aiMemory.losses + aiWinsVsHuman + aiLossesVsHuman;
    const trainedWinRate =
      totalAi > 0 ? Math.round(((aiMemory.wins + aiWinsVsHuman) / totalAi) * 100) : 0;

    return [
      {
        id: 'ai-local-trained',
        name: 'Champion AI (Sua Instância Local)',
        tag: 'RL-QTABLE',
        entityType: 'champion_ai' as const,
        points: aiMemory.wins * 12 + aiWinsVsHuman * 120,
        wins: aiMemory.wins + aiWinsVsHuman,
        losses: aiMemory.losses + aiLossesVsHuman,
        winRate: trainedWinRate,
        preferredSystem: 'arcade' as const,
        trainedEpisodes: aiMemory.totalEpisodes,
      },
    ];
  }, [aiMemory, matchHistory]);

  const unreadNotificationsCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  return (
    <ByteVortexContext.Provider
      value={{
        currentPage,
        navigate,
        activeSession,
        launchGameSession,
        clearActiveSession,
        roms,
        biosVault,
        checkReports,
        connectedFolderName,
        supportsDirectoryPicker,
        importRomFiles,
        connectAndScanFolder,
        rescanConnectedFolder,
        inspectRomWithoutImporting,
        importBiosFiles,
        removeRom,
        removeBios,
        toggleFavoriteRom,
        setRomPreferredCore,
        aiMemory,
        aiDifficulty,
        setAiDifficulty,
        runTraining,
        updateAiHyperparams,
        resetAiMemory,
        controlConfig,
        updateControlConfig,
        resetControlConfig,
        playerProfile,
        updatePlayerProfile,
        matchHistory,
        humanRankings,
        aiRankings,
        recordCompletedMatch,
        refereeReports,
        submitHumanRefereeReview,
        championship,
        toggleChampionshipEnrollment,
        setChampionshipSystems,
        generateSmartCalendarProposal,
        approveAndPublishProposal,
        rejectPendingProposal,
        updateOfficialEventSchedule,
        updateChampionshipPrizes,
        closeCurrentSeasonAndPrepareNext,
        notifications,
        notificationPrefs,
        unreadNotificationsCount,
        requestNotificationPermission,
        toggleNotificationCategory,
        pushNotification,
        markAllNotificationsRead,
        clearNotifications,
      }}
    >
      {children}
    </ByteVortexContext.Provider>
  );
};

export function useByteVortex() {
  const ctx = useContext(ByteVortexContext);
  if (!ctx) throw new Error('useByteVortex deve ser usado dentro de ByteVortexProvider');
  return ctx;
}
