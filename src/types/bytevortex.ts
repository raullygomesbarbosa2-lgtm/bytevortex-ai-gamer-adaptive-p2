export type RetroSystemId =
  | 'snes'
  | 'megadrive'
  | 'gba'
  | 'arcade'
  | 'nes'
  | 'gameboy'
  | 'mastersystem';

export type ArcadeCoreId =
  | 'fbneo'
  | 'mame2000'
  | 'mame2003'
  | 'mame2003plus'
  | 'mame2010'
  | 'mame2013'
  | 'mame2013plus';

export type PageId =
  | 'home'
  | 'library'
  | 'arcade'
  | 'play-with-me'
  | 'play-solo'
  | 'champion-ai'
  | 'training-lab'
  | 'rom-checker'
  | 'championship'
  | 'referee'
  | 'ranking'
  | 'notifications'
  | 'settings';

export interface RetroSystemSpec {
  id: RetroSystemId;
  name: string;
  shortName: string;
  manufacturer: string;
  releaseYear: number;
  extensions: string[];
  defaultCore: string;
  supportedCores: string[];
  requiredBios?: string[];
  description: string;
  nativeResolution: string;
}

export interface ArcadeCoreSpec {
  id: ArcadeCoreId;
  name: string;
  romsetVersion: string;
  status: 'ready_profile' | 'conditional_integration';
  license: string;
  bestFor: string[];
  neogeoSupport: 'Excelente' | 'Bom' | 'Parcial' | 'Condicional';
  notes: string;
}

export interface ZipEntryMeta {
  fileName: string;
  crc32: string;
  compressedSize: number;
  uncompressedSize: number;
  compressionMethod: number;
}

export type IntegrityStatus = 'valid' | 'warning' | 'missing_dependency' | 'corrupted';

export interface RomCheckIssue {
  severity: 'info' | 'warning' | 'error';
  code: string;
  title: string;
  detail: string;
}

export interface RomCheckReport {
  id: string;
  checkedAt: string;
  fileName: string;
  fileSize: number;
  extension: string;
  detectedSystem: RetroSystemId | null;
  detectedTitle: string;
  internalHeaderTitle: string | null;
  formatLabel: string;
  crc32: string;
  sha1: string;
  integrityStatus: IntegrityStatus;
  recommendedCore: string;
  alternativeCores: string[];
  romsetDetected: string | null;
  requiredBios: string[];
  missingBios: string[];
  parentRomRequired: string | null;
  missingParentRom: boolean;
  missingInternalFiles: string[];
  zipEntries: ZipEntryMeta[];
  issues: RomCheckIssue[];
  isPriorityNeoGeoTitle: boolean;
  readOnlyVerified: true;
}

export interface RomEntry {
  id: string;
  fileName: string;
  displayName: string;
  system: RetroSystemId;
  fileSize: number;
  extension: string;
  crc32: string;
  sha1: string;
  importedAt: string;
  lastPlayedAt: string | null;
  playCount: number;
  favorite: boolean;
  preferredCore: string;
  integrityStatus: IntegrityStatus;
  lastReport: RomCheckReport;
  hasBinaryStored: boolean;
}

export interface BiosEntry {
  id: string;
  fileName: string;
  normalizedName: string;
  fileSize: number;
  crc32: string;
  sha1: string;
  importedAt: string;
  zipEntries: ZipEntryMeta[];
  targetSystems: RetroSystemId[];
}

export type AiPersonality = 'champion' | 'partner' | 'training';
export type AiDifficulty = 'iniciante' | 'intermediario' | 'avancado' | 'competitivo';
export type ControlMode = 'human' | 'partner_ai' | 'full_ai';

export type GamepadButton =
  | 'UP'
  | 'DOWN'
  | 'LEFT'
  | 'RIGHT'
  | 'A'
  | 'B'
  | 'X'
  | 'Y'
  | 'L'
  | 'R'
  | 'START'
  | 'SELECT';

export type AiAction =
  | 'IDLE'
  | 'APPROACH'
  | 'RETREAT'
  | 'JUMP_FORWARD'
  | 'GUARD'
  | 'LIGHT_STRIKE'
  | 'HEAVY_STRIKE'
  | 'SPECIAL_WAVE'
  | 'COUNTER_BURST';

export interface GameVisionSnapshot {
  timestamp: number;
  p1PixelX: number;
  p2PixelX: number;
  distancePx: number;
  p1HpRatio: number;
  p2HpRatio: number;
  p1EnergyRatio: number;
  p2EnergyRatio: number;
  incomingProjectileThreat: boolean;
  opponentAttacking: boolean;
  activeLuminanceMean: number;
  stateKey: string;
}

export interface QStatePolicy {
  stateKey: string;
  visits: number;
  qValues: Record<AiAction, number>;
  bestAction: AiAction;
}

export interface TrainingEpisodeRecord {
  episode: number;
  timestamp: string;
  totalReward: number;
  won: boolean;
  damageDealt: number;
  damageTaken: number;
  combosLanded: number;
  guardsSuccessful: number;
  epsilonUsed: number;
  primaryError: string;
}

export interface AiMemoryStore {
  totalEpisodes: number;
  wins: number;
  losses: number;
  draws: number;
  epsilon: number;
  learningRate: number;
  discountFactor: number;
  qTable: Record<string, Record<AiAction, number>>;
  stateVisits: Record<string, number>;
  recentEpisodes: TrainingEpisodeRecord[];
  gameStrategies: Record<string, string>;
  lastUpdated: string;
}

export interface ControlConfig {
  keyMap: Record<GamepadButton, string>;
  gamepadScale: number;
  gamepadOpacity: number;
  aiActionIntervalMs: number;
  crtScanlines: boolean;
  audioEnabled: boolean;
  audioVolume: number;
  arcadeAspect: '4:3' | '16:9' | 'pixel-perfect';
  arcadeRegion: 'USA' | 'Japan' | 'Europe' | 'World';
}

export interface MatchHistoryRecord {
  id: string;
  playedAt: string;
  gameTitle: string;
  system: RetroSystemId;
  mode: 'solo' | 'partner_ai' | 'championship' | 'ai_vs_ai';
  opponentLabel: string;
  playerScore: number;
  opponentScore: number;
  result: 'win' | 'loss' | 'draw' | 'interrupted';
  durationSec: number;
  refereeReportId?: string;
}

export interface RefereeEventLog {
  timestampMs: number;
  elapsedSec: number;
  type:
    | 'MATCH_START'
    | 'ROUND_SCORE'
    | 'PAUSE_DETECTED'
    | 'INPUT_SPIKE'
    | 'CONTROL_SWITCH'
    | 'AI_STOP_EMERGENCY'
    | 'INTERRUPTION'
    | 'MATCH_END'
    | 'HUMAN_REVIEW';
  description: string;
  evidenceValue: string;
}

export type ReviewStatus =
  | 'verified_auto'
  | 'under_human_review'
  | 'human_confirmed'
  | 'flagged_irregularity';

export interface RefereeReport {
  id: string;
  matchId: string;
  createdAt: string;
  gameTitle: string;
  system: RetroSystemId;
  competitionType: 'BYTEVORTEX RETRO CHAMPIONSHIP' | 'Partida Oficial de Treino' | 'Desafio Livre';
  humanPlayer: string;
  aiOpponent: string;
  humanScore: number;
  aiScore: number;
  winner: 'human' | 'ai' | 'draw' | 'interrupted';
  durationSec: number;
  pauseCount: number;
  interruptionsDetected: number;
  irregularitiesDetected: string[];
  rulesChecked: {
    rule: string;
    passed: boolean;
    evidence: string;
  }[];
  eventLedger: RefereeEventLog[];
  reviewStatus: ReviewStatus;
  humanReviewNote: string | null;
}

export interface ChampionshipEvent {
  id: string;
  title: string;
  phase: 'inscricoes' | 'qualificatorias' | 'fase_grupos' | 'playoffs' | 'final' | 'encerramento';
  dateIso: string;
  timeLabel: string;
  systems: RetroSystemId[];
  featuredGames: string[];
  status: 'agendado' | 'em_andamento' | 'concluido';
}

export interface CalendarProposal {
  id: string;
  proposedAt: string;
  seasonYear: number;
  format: 'Pontos Corridos + Playoffs' | 'Eliminação Dupla' | 'Fase de Grupos + Final';
  proposedEvents: ChampionshipEvent[];
  rationale: string;
  status: 'pending_admin' | 'approved_published' | 'rejected';
}

export interface PrizeConfig {
  firstPlace: string;
  secondPlace: string;
  thirdPlace: string;
  mvpAiChallenger: string;
}

export interface ChampionshipState {
  seasonYear: number;
  seasonStatus: 'inscricoes_abertas' | 'em_andamento' | 'encerrada';
  isUserEnrolled: boolean;
  enrolledAt: string | null;
  selectedSystems: RetroSystemId[];
  officialCalendar: ChampionshipEvent[];
  pendingProposal: CalendarProposal | null;
  prizes: PrizeConfig;
  nextSeasonYear: number;
  nextSeasonPrepared: boolean;
  seasonArchive: {
    year: number;
    championHuman: string;
    championAi: string;
    totalMatches: number;
    closedAt: string;
  }[];
}

export interface NotificationPreferences {
  permissionStatus: 'default' | 'granted' | 'denied' | 'unsupported';
  remotePushPrepared: boolean;
  categories: {
    registrationOpen: boolean;
    calendarPublished: boolean;
    officialDate: boolean;
    countdown: boolean;
    competitionStart: boolean;
    matchSchedules: boolean;
    results: boolean;
    standings: boolean;
    nextSeason: boolean;
  };
}

export interface NotificationItem {
  id: string;
  category: keyof NotificationPreferences['categories'];
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
  channel: 'local' | 'remote_ready';
}

export interface PlayerProfile {
  displayName: string;
  gamerTag: string;
  wins: number;
  losses: number;
  draws: number;
  points: number;
  championshipPoints: number;
  favoriteSystem: RetroSystemId;
  createdAt: string;
}

export interface RankingEntry {
  id: string;
  name: string;
  tag: string;
  entityType: 'human' | 'champion_ai';
  points: number;
  wins: number;
  losses: number;
  winRate: number;
  preferredSystem: RetroSystemId;
  isCurrentUser?: boolean;
  trainedEpisodes?: number;
}
