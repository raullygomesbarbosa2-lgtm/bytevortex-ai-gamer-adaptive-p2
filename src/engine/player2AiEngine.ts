import type { Nostalgist } from 'nostalgist';
import { RetroSystemId } from '../types/bytevortex';
import { FighterDistance, P2VisionAnalyzer } from './p2VisionAnalyzer';

export type P2AiTier = 'desafiante' | 'champion' | 'apelao' | 'monstro' | 'omega' | 'competitivo';
export type P2Facing = 'left' | 'right';
export type P2GenreProfile = 'auto' | 'luta' | 'arcade_acao' | 'esporte_corrida' | 'plataforma_geral';

export type P2StrategyId =
  | 'cacar_magia'
  | 'anti_aereo'
  | 'quebra_defesa'
  | 'pressao_total'
  | 'fechar_tela';

export type P1StyleId =
  | 'estudando'
  | 'zoner_magia'
  | 'porrada'
  | 'pulador'
  | 'retranca';

export interface P2AutoState {
  facing: P2Facing;
  distance: FighterDistance;
  strategy: P2StrategyId;
  strategyLabel: string;
  p1Style: P1StyleId;
  p1StyleLabel: string;
  activeButtonsText: string;
  visionActive: boolean;
  sideConfidence: number;
  projectileAlert: boolean;
  fireballThreat: number;
  moveLabel: string;
}

export const P1_STYLE_LABELS: Record<P1StyleId, string> = {
  estudando: 'Estudando P1',
  zoner_magia: 'Magia/Zoner',
  porrada: 'Porrada',
  pulador: 'Pulador',
  retranca: 'Retranca',
};

export interface P2ActionStep {
  buttons: string[];
  /** Duração exata em ms (preservada para que os núcleos 60fps NÃO percam nenhum comando de especial!) */
  holdMs: number;
  waitAfterMs: number;
}

export interface P2MoveMeta {
  id: string;
  label: string;
  role: P2StrategyId;
  priority: 1 | 2 | 3; // 1 = avanço, 2 = especial/combo protegido, 3 = pulo diagonal protegido
  usesJump?: boolean;
  weight: Record<P2AiTier, number>;
  steps: (fwd: string, back: string) => P2ActionStep[];
}

interface P1InputEvent {
  button: string;
  at: number;
}

type P1ActionClass = 'attack' | 'jump' | 'guard' | 'left' | 'right' | 'other';
type P1TransitionTable = Record<string, Partial<Record<P1ActionClass, number>>>;
type CompetitionResult = 'win' | 'loss';
type CompetitionRecord = {
  wins: number;
  losses: number;
  byStrategy: Partial<Record<P2StrategyId, { wins: number; losses: number }>>;
  byMove: Record<string, { wins: number; losses: number }>;
  seasons: Record<string, { wins: number; losses: number }>;
  recent: Array<{ at: string; result: CompetitionResult; strategies: P2StrategyId[] }>;
};

const DEFAULT_COMPETITION_RECORD: CompetitionRecord = { wins: 0, losses: 0, byStrategy: {}, byMove: {}, seasons: {}, recent: [] };
const COMPETITION_PREFIX = 'bytevortex_p2_competition_v1';

function makeGameScope(genre: Exclude<P2GenreProfile, 'auto'>, gameTitle: string, coreLabel = '', romSignature = ''): string {
  const slug = gameTitle
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
  const core = coreLabel.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 24);
  const signature = romSignature.toLowerCase().replace(/[^a-f0-9]/g, '').slice(0, 8);
  return `${genre}_${slug || 'jogo'}${core ? `_${core}` : ''}${signature ? `_${signature}` : ''}`;
}

function loadCompetitionRecord(scope: string): CompetitionRecord {
  try {
    const raw = window.localStorage.getItem(`${COMPETITION_PREFIX}_${scope}`);
    if (!raw) return { ...DEFAULT_COMPETITION_RECORD, byStrategy: {} };
    const parsed = JSON.parse(raw) as Partial<CompetitionRecord>;
    return {
      wins: Math.max(0, Number(parsed.wins) || 0),
      losses: Math.max(0, Number(parsed.losses) || 0),
      byStrategy: parsed.byStrategy && typeof parsed.byStrategy === 'object' ? parsed.byStrategy : {},
      byMove: parsed.byMove && typeof parsed.byMove === 'object' ? parsed.byMove : {},
      seasons: parsed.seasons && typeof parsed.seasons === 'object' ? parsed.seasons : {},
      recent: Array.isArray(parsed.recent) ? parsed.recent.slice(-200) : [],
    };
  } catch {
    return { ...DEFAULT_COMPETITION_RECORD, byStrategy: {}, seasons: {}, recent: [] };
  }
}

const P1_LEARNING_PREFIX = 'bytevortex_p2_p1_patterns_v1';

function classifyP1Input(button: string): P1ActionClass {
  if (ATTACK_BUTTONS.has(button)) return 'attack';
  if (button === 'UP') return 'jump';
  if (button === 'DOWN') return 'guard';
  if (button === 'LEFT') return 'left';
  if (button === 'RIGHT') return 'right';
  return 'other';
}

function loadP1Transitions(scope: string): P1TransitionTable {
  try {
    const raw = window.localStorage.getItem(`${P1_LEARNING_PREFIX}_${scope}`);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as P1TransitionTable)
      : {};
  } catch {
    return {};
  }
}

interface P1Profile {
  fireballSpam: number; // 0..100
  jumpTendency: number; // 0..100
  turtleDefense: number; // 0..100
  mashPressure: number; // 0..100
}

type CounterReason = 'visual_projectile' | 'fireball_input' | 'attack' | 'jump' | 'guard';

const ATTACK_BUTTONS = new Set(['SQUARE', 'TRIANGLE', 'CIRCLE', 'CROSS', 'R1', 'R2', 'L1']);

export const P2_STRATEGY_LABELS: Record<P2StrategyId, string> = {
  cacar_magia: 'Anti-Magia',
  anti_aereo: 'Anti-Aéreo',
  quebra_defesa: 'Quebra-Defesa',
  pressao_total: 'Pressão Colada',
  fechar_tela: 'Caça Total',
};

export function detectRomGenre(
  title: string,
  system: RetroSystemId,
  coreLabel = ''
): Exclude<P2GenreProfile, 'auto'> {
  const t = title.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ' ');
  // Prioriza beat 'em ups e ação lateral mesmo quando o nome contém um
  // personagem/marca que também aparece em jogos de luta (ex.: X-Men).
  if (
    /(final\s*fight|ffight(?:u|j|a)?|streets\s*of\s*rage|bare\s*knuckle|cadillac|dino|tmnt|turtles|sunset\s*riders|double\s*dragon|captain\s*commando|punisher|golden\s*axe|battle\s*circuit|knights?\s*of\s*valour|warriors?\s*of\s*fate|dungeons?\s*(?:&|and)\s*dragons|simpsons|vendetta|violent\s*storm|battletoads|brawl\s*brothers)/i.test(t)
  ) {
    return 'arcade_acao';
  }
  if (
    /(street\s*fighter|ssf2(?:t|x)?|sf2(?:ce|hf|t)?|sfiii(?:2|3)?|sfa\d?|sftm|kof|king\s*of\s*fighters|kf2k|mortal\s*kombat|mk\d|fatal\s*fury|rbff|garou|samurai\s*shodown|samsho|art\s*of\s*fighting|\baof\d?|marvel\s*vs|mvsc|msh|xmvsf|darkstalkers|vsav|killer\s*instinct|tekken|virtua\s*fighter|world\s*heroes|\bwh2|\bwhp|last\s*blade|lastblad|guilty\s*gear|power\s*instinct|primal\s*rage|clayfighter|dragon\s*ball\s*(?:z|gt)|yuyu|gundam\s*(?:wing|battle)|waku|jojo|svc|rotd|matrim|kizuna|karnovr)/i.test(t)
  ) {
    return 'luta';
  }
  if (
    /(metal\s*slug|mslug|contra|shock\s*troopers|r-?type|gradius|raiden|dodonpachi|194\d|aero\s*fighters|strikers|gunstar|mega\s*man)/i.test(t)
  ) {
    return 'arcade_acao';
  }
  if (
    /(fifa|iss|superstar|soccer|futebol|pes|nba|jam|nfl|top\s*gear|mario\s*kart|f-?zero|outrun|rad\s*racer|rock\s*n\s*roll|micro\s*machines|windjammers|tennis|baseball|racing|rally|drift|gran|indy|speed)/i.test(t)
  ) {
    return 'esporte_corrida';
  }
  // Arcade sem título reconhecível usa controles de ação como fallback; não há
  // leitura semântica universal do código interno de uma ROM.
  if (system === 'arcade') {
    // O núcleo confirma plataforma, não a lógica do jogo; fallback neutro de ação.
    void coreLabel;
    return 'arcade_acao';
  }
  return 'plataforma_geral';
}

// =========================================================================
// BLOCOS EXATOS DE 60FPS (3 frames = ~50ms por direção! NUNCA mais perde especial!)
// =========================================================================
const M = 50; // ~3 frames a 60Hz — janela perfeita para SNES, Neo Geo, CPS2, Mega Drive, GBA

const chaseSteps = (fwd: string, runMs = 500): P2ActionStep[] => [
  { buttons: [fwd], holdMs: runMs, waitAfterMs: 0 },
];

// Meia-lua pra frente (QCF): ↓ → ↘ → → + botão (Hadouken / Power Wave / Burning / Fireball)
const qcfSpecial = (fwd: string, atk: string[]): P2ActionStep[] => [
  { buttons: ['down'], holdMs: M, waitAfterMs: 0 },
  { buttons: ['down', fwd], holdMs: M, waitAfterMs: 0 },
  { buttons: [fwd], holdMs: M, waitAfterMs: 0 },
  { buttons: [fwd, ...atk], holdMs: 105, waitAfterMs: 16 },
];

// Meia-lua pra trás (QCB): ↓ → ↙ → ← + botão (Tatsumaki / Hurricane / Passa por magia!)
const qcbSpecial = (back: string, atk: string[]): P2ActionStep[] => [
  { buttons: ['down'], holdMs: M, waitAfterMs: 0 },
  { buttons: ['down', back], holdMs: M, waitAfterMs: 0 },
  { buttons: [back], holdMs: M, waitAfterMs: 0 },
  { buttons: [back, ...atk], holdMs: 110, waitAfterMs: 16 },
];

// Z-Motion / Dragon Punch (DP): → → ↓ → ↘ + botão (Shoryuken / Anti-Aéreo invencível!)
const dpSpecial = (fwd: string, atk: string[]): P2ActionStep[] => [
  { buttons: [fwd], holdMs: M, waitAfterMs: 0 },
  { buttons: ['down'], holdMs: M, waitAfterMs: 0 },
  { buttons: ['down', fwd], holdMs: 46, waitAfterMs: 0 },
  { buttons: ['down', fwd, ...atk], holdMs: 115, waitAfterMs: 16 },
];

// Half-Circle Back (HCB): → ↘ ↓ ↙ ← + botão (Agarrão especial / Quebra-defesa)
const hcbGrab = (fwd: string, back: string, atk: string[]): P2ActionStep[] => [
  { buttons: [fwd], holdMs: 46, waitAfterMs: 0 },
  { buttons: ['down', fwd], holdMs: 46, waitAfterMs: 0 },
  { buttons: ['down'], holdMs: 46, waitAfterMs: 0 },
  { buttons: ['down', back], holdMs: 46, waitAfterMs: 0 },
  { buttons: [back, ...atk], holdMs: 115, waitAfterMs: 16 },
];

// Salto DIAGONAL GARANTIDO (frente segurado ANTES de subir e durante toda a descida!)
const diagonalJumpIn = (fwd: string, airMs = 235): P2ActionStep[] => [
  { buttons: [fwd], holdMs: 90, waitAfterMs: 0 },
  { buttons: [fwd, 'up'], holdMs: airMs, waitAfterMs: 0 },
  { buttons: [fwd, 'a'], holdMs: 140, waitAfterMs: 0 },
  { buttons: [fwd, 'x'], holdMs: 95, waitAfterMs: 0 },
  { buttons: [fwd], holdMs: 130, waitAfterMs: 0 },
];

// =========================================================================
// 1. PLAYBOOK: LUTA — ESTRATEGISTA CAMPEÃO (SNES, Arcade, Mega Drive, GBA)
// =========================================================================
const FIGHTER_MOVES: P2MoveMeta[] = [
  {
    id: 'master_qcf_trap_chase',
    label: 'Especial (↓↘→) + Avança Atrás da Magia',
    role: 'cacar_magia',
    priority: 2,
    weight: { desafiante: 20, champion: 36, apelao: 52, monstro: 72, omega: 92, competitivo: 100 },
    steps: (fwd) => [
      ...qcfSpecial(fwd, ['x']),
      ...chaseSteps(fwd, 440),
      { buttons: [fwd, 'b'], holdMs: 65, waitAfterMs: 10 },
      { buttons: ['down', fwd, 'a'], holdMs: 95, waitAfterMs: 16 },
    ],
  },
  {
    id: 'master_diagonal_jump_combo',
    label: 'Pula Diagonal + Voadora + Combo + Especial',
    role: 'cacar_magia',
    priority: 3,
    usesJump: true,
    weight: { desafiante: 18, champion: 32, apelao: 48, monstro: 68, omega: 90, competitivo: 98 },
    steps: (fwd) => [
      ...diagonalJumpIn(fwd, 235),
      { buttons: [fwd, 'y'], holdMs: 70, waitAfterMs: 0 },
      { buttons: [fwd, 'x'], holdMs: 85, waitAfterMs: 0 },
      ...qcfSpecial(fwd, ['x']),
    ],
  },
  {
    id: 'master_qcb_hurricane_rush',
    label: 'Especial Giratório (↓↙←) Fura-Magia',
    role: 'cacar_magia',
    priority: 2,
    weight: { desafiante: 14, champion: 26, apelao: 40, monstro: 56, omega: 74, competitivo: 82 },
    steps: (fwd, back) => [
      ...qcbSpecial(back, ['a']),
      ...chaseSteps(fwd, 320),
      { buttons: ['down', fwd, 'a'], holdMs: 95, waitAfterMs: 16 },
    ],
  },
  {
    id: 'master_sprint_blind_mixup',
    label: 'Corre + Mixup Alto/Baixo + DP',
    role: 'fechar_tela',
    priority: 1,
    weight: { desafiante: 24, champion: 38, apelao: 54, monstro: 76, omega: 96, competitivo: 100 },
    steps: (fwd) => [
      ...chaseSteps(fwd, 520),
      { buttons: [fwd, 'b'], holdMs: 65, waitAfterMs: 8 },
      { buttons: ['down', fwd, 'y'], holdMs: 70, waitAfterMs: 8 },
      { buttons: ['down', fwd, 'a'], holdMs: 95, waitAfterMs: 0 },
      ...dpSpecial(fwd, ['x']),
    ],
  },
  {
    id: 'master_charge_punish',
    label: 'Bloqueio + Golpe de Carga (Sonic/Psycho/Flash)',
    role: 'cacar_magia',
    priority: 2,
    weight: { desafiante: 12, champion: 22, apelao: 32, monstro: 44, omega: 58, competitivo: 66 },
    steps: (fwd, back) => [
      { buttons: ['down', back], holdMs: 560, waitAfterMs: 0 },
      { buttons: [fwd, 'x'], holdMs: 110, waitAfterMs: 12 },
      ...chaseSteps(fwd, 280),
      { buttons: ['up', fwd, 'a'], holdMs: 170, waitAfterMs: 14 },
    ],
  },
  {
    id: 'master_dp_anti_air',
    label: 'Avança + Shoryuken / DP Invencível',
    role: 'anti_aereo',
    priority: 2,
    weight: { desafiante: 18, champion: 30, apelao: 44, monstro: 62, omega: 82, competitivo: 90 },
    steps: (fwd) => [
      ...chaseSteps(fwd, 260),
      ...dpSpecial(fwd, ['x', 'y']),
      ...chaseSteps(fwd, 200),
    ],
  },
  {
    id: 'master_tick_throw_hcb',
    label: 'Corre + Jab + Quebra-Defesa / Agarrão HCB',
    role: 'quebra_defesa',
    priority: 2,
    weight: { desafiante: 14, champion: 26, apelao: 40, monstro: 58, omega: 78, competitivo: 86 },
    steps: (fwd, back) => [
      ...chaseSteps(fwd, 460),
      { buttons: ['down', fwd, 'b'], holdMs: 65, waitAfterMs: 12 },
      ...hcbGrab(fwd, back, ['x', 'r']),
    ],
  },
  {
    id: 'master_overhead_low_blind',
    label: 'Cega Defesa: Voadora + Rasteira + Especial',
    role: 'quebra_defesa',
    priority: 3,
    usesJump: true,
    weight: { desafiante: 14, champion: 26, apelao: 40, monstro: 58, omega: 76, competitivo: 84 },
    steps: (fwd) => [
      ...diagonalJumpIn(fwd, 215),
      { buttons: ['down', fwd, 'b'], holdMs: 68, waitAfterMs: 0 },
      { buttons: ['down', fwd, 'a'], holdMs: 95, waitAfterMs: 0 },
      ...qcfSpecial(fwd, ['a']),
    ],
  },
  {
    id: 'master_pointblank_super',
    label: 'Hit-Confirm + SUPER COMBO (2x ↓↘→)',
    role: 'pressao_total',
    priority: 2,
    weight: { desafiante: 14, champion: 26, apelao: 42, monstro: 62, omega: 84, competitivo: 92 },
    steps: (fwd) => [
      ...chaseSteps(fwd, 280),
      { buttons: [fwd, 'y'], holdMs: 70, waitAfterMs: 0 },
      { buttons: [fwd, 'x'], holdMs: 85, waitAfterMs: 0 },
      { buttons: ['down'], holdMs: 46, waitAfterMs: 0 },
      { buttons: ['down', fwd], holdMs: 46, waitAfterMs: 0 },
      { buttons: [fwd], holdMs: 44, waitAfterMs: 0 },
      { buttons: ['down'], holdMs: 46, waitAfterMs: 0 },
      { buttons: ['down', fwd], holdMs: 46, waitAfterMs: 0 },
      { buttons: [fwd, 'x', 'y', 'a'], holdMs: 120, waitAfterMs: 16 },
    ],
  },
  {
    id: 'master_pressure_chain',
    label: 'Pressão Colada: Jab → Forte → Cancel DP',
    role: 'pressao_total',
    priority: 2,
    weight: { desafiante: 22, champion: 34, apelao: 48, monstro: 66, omega: 88, competitivo: 96 },
    steps: (fwd) => [
      ...chaseSteps(fwd, 180),
      { buttons: [fwd, 'b'], holdMs: 62, waitAfterMs: 8 },
      { buttons: [fwd, 'y'], holdMs: 68, waitAfterMs: 8 },
      { buttons: [fwd, 'x'], holdMs: 85, waitAfterMs: 0 },
      ...dpSpecial(fwd, ['x']),
    ],
  },
];

// =========================================================================
// 2. PLAYBOOK: ARCADE AÇÃO (Metal Slug, Contra, Final Fight, Beat 'em Up)
// =========================================================================
const ARCADE_ACTION_MOVES: P2MoveMeta[] = [
  {
    id: 'action_rush_fire',
    label: 'Corre + Rajada + Especial Queima-Roupa',
    role: 'fechar_tela',
    priority: 1,
    weight: { desafiante: 28, champion: 40, apelao: 54, monstro: 72, omega: 92, competitivo: 100 },
    steps: (fwd) => [
      ...chaseSteps(fwd, 460),
      { buttons: [fwd, 'y', 'b'], holdMs: 85, waitAfterMs: 10 },
      { buttons: [fwd, 'x', 'a'], holdMs: 95, waitAfterMs: 10 },
      { buttons: [fwd, 'r', 'l'], holdMs: 95, waitAfterMs: 12 },
    ],
  },
  {
    id: 'action_diag_jump_bomb',
    label: 'Pula Diagonal + Tiro + Granada',
    role: 'cacar_magia',
    priority: 3,
    usesJump: true,
    weight: { desafiante: 22, champion: 34, apelao: 48, monstro: 64, omega: 82, competitivo: 90 },
    steps: (fwd) => [
      { buttons: [fwd], holdMs: 85, waitAfterMs: 0 },
      { buttons: [fwd, 'up', 'y'], holdMs: 220, waitAfterMs: 0 },
      { buttons: [fwd, 'a', 'r'], holdMs: 110, waitAfterMs: 0 },
      { buttons: [fwd, 'x', 'b'], holdMs: 95, waitAfterMs: 14 },
    ],
  },
  {
    id: 'action_crouch_spray',
    label: 'Avança Agachado + Especial',
    role: 'pressao_total',
    priority: 2,
    weight: { desafiante: 22, champion: 28, apelao: 36, monstro: 48, omega: 60, competitivo: 68 },
    steps: (fwd) => [
      { buttons: ['down', fwd, 'y'], holdMs: 85, waitAfterMs: 10 },
      { buttons: ['down', fwd, 'a', 'x'], holdMs: 95, waitAfterMs: 10 },
      { buttons: [fwd, 'b', 'r'], holdMs: 85, waitAfterMs: 14 },
    ],
  },
];

// =========================================================================
// 3. PLAYBOOK: ESPORTES / CORRIDA
// =========================================================================
const SPORTS_RACING_MOVES: P2MoveMeta[] = [
  {
    id: 'max_turbo_drive',
    label: 'Turbo Máximo + Pressão Total',
    role: 'fechar_tela',
    priority: 1,
    weight: { desafiante: 30, champion: 40, apelao: 52, monstro: 68, omega: 88, competitivo: 96 },
    steps: (fwd) => [
      { buttons: [fwd, 'a', 'b', 'r'], holdMs: 280, waitAfterMs: 0 },
      { buttons: [fwd, 'a', 'x', 'y'], holdMs: 180, waitAfterMs: 0 },
      { buttons: [fwd, 'a', 'b', 'l'], holdMs: 180, waitAfterMs: 10 },
    ],
  },
  {
    id: 'power_shot_tackle',
    label: 'Persegue + Carrinho / Chute Bomba',
    role: 'pressao_total',
    priority: 2,
    weight: { desafiante: 24, champion: 32, apelao: 44, monstro: 60, omega: 80, competitivo: 88 },
    steps: (fwd) => [
      ...chaseSteps(fwd, 320),
      { buttons: [fwd, 'x', 'r'], holdMs: 105, waitAfterMs: 10 },
      { buttons: [fwd, 'a', 'y'], holdMs: 105, waitAfterMs: 10 },
      { buttons: [fwd, 'b', 'l'], holdMs: 95, waitAfterMs: 12 },
    ],
  },
];

// =========================================================================
// 4. PLAYBOOK: UNIVERSAL (Funciona em qualquer ROM / qualquer núcleo!)
// =========================================================================
const UNIVERSAL_MOVES: P2MoveMeta[] = [
  {
    id: 'omni_sprint_attack',
    label: 'Caça Total + Especial Universal',
    role: 'fechar_tela',
    priority: 1,
    weight: { desafiante: 28, champion: 38, apelao: 52, monstro: 72, omega: 92, competitivo: 100 },
    steps: (fwd) => [
      ...chaseSteps(fwd, 460),
      { buttons: [fwd, 'y', 'b'], holdMs: 85, waitAfterMs: 10 },
      { buttons: [fwd, 'x', 'a'], holdMs: 95, waitAfterMs: 10 },
      ...qcfSpecial(fwd, ['x']),
    ],
  },
  {
    id: 'omni_diag_jump_special',
    label: 'Pula Diagonal + Ataque Aéreo + Especial',
    role: 'cacar_magia',
    priority: 3,
    usesJump: true,
    weight: { desafiante: 22, champion: 30, apelao: 42, monstro: 58, omega: 78, competitivo: 86 },
    steps: (fwd) => [
      ...diagonalJumpIn(fwd, 215),
      { buttons: [fwd, 'a', 'x'], holdMs: 95, waitAfterMs: 10 },
    ],
  },
  {
    id: 'omni_qcf_pressure',
    label: 'Especial Direto + Pressão Colada',
    role: 'pressao_total',
    priority: 2,
    weight: { desafiante: 20, champion: 30, apelao: 42, monstro: 58, omega: 76, competitivo: 84 },
    steps: (fwd) => [
      ...qcfSpecial(fwd, ['x', 'a']),
      ...chaseSteps(fwd, 320),
      { buttons: [fwd, 'r', 'l'], holdMs: 95, waitAfterMs: 12 },
    ],
  },
];

function getPlaybook(genre: Exclude<P2GenreProfile, 'auto'>): P2MoveMeta[] {
  switch (genre) {
    case 'luta':
      return FIGHTER_MOVES;
    case 'arcade_acao':
      return ARCADE_ACTION_MOVES;
    case 'esporte_corrida':
      return SPORTS_RACING_MOVES;
    case 'plataforma_geral':
    default:
      return UNIVERSAL_MOVES;
  }
}

function pickStrategicMove(
  moves: P2MoveMeta[],
  tier: P2AiTier,
  strategy: P2StrategyId,
  lastId: string | null,
  allowJump: boolean,
  strategyMultiplier: (strategy: P2StrategyId) => number,
  moveMultiplier: (move: P2MoveMeta) => number,
  contextMultiplier: (move: P2MoveMeta) => number
): P2MoveMeta {
  const valid = moves.filter((m) => m.weight[tier] > 0 && (allowJump || !m.usesJump));
  const pool = valid.length > 0 ? valid : moves.filter((m) => !m.usesJump);
  const finalPool = pool.length > 0 ? pool : moves;
  const candidates = finalPool.length > 1 ? finalPool.filter((m) => m.id !== lastId) : finalPool;

  const weighted = candidates.map((m) => ({
    move: m,
    score:
      m.weight[tier] *
      (m.role === strategy ? (tier === 'competitivo' ? 8.2 : 6.4) : tier === 'omega' ? 0.72 : 1.0) *
      (tier === 'omega' && m.role === 'fechar_tela' ? 0.82 : 1.0) *
      strategyMultiplier(m.role) * moveMultiplier(m) * contextMultiplier(m),
  }));
  const total = weighted.reduce((acc, item) => acc + item.score, 0);
  let r = Math.random() * total;
  for (const item of weighted) {
    r -= item.score;
    if (r <= 0) return item.move;
  }
  return candidates[0];
}

export class Player2AiController {
  private timers: number[] = [];
  private visionTimer: number | null = null;
  private heldButtons = new Set<string>();
  private running = false;
  private currentPriority = 0;
  private pendingCounter: CounterReason | null = null;
  private lastCounterAt = 0;
  private inAirUntil = 0;
  private jumpCooldownUntil = 0;
  private lastMoveId: string | null = null;
  private lastPlayedStrategy: P2StrategyId = 'fechar_tela';
  private lastP1HorizontalDirection: 'left' | 'right' | null = null;
  private lastP1HorizontalAt = 0;
  private lastP1VerticalDirection: 'up' | 'down' | null = null;
  private lastP1VerticalAt = 0;
  private lastP1AttackAt = 0;
  private movesUsedThisMatch = new Set<string>();
  private strategiesUsedThisMatch = new Set<P2StrategyId>();
  private matchResultRecorded = false;
  private lastMoveLabel = 'IA Mestre pronta (Auto-Estratégia)';

  private activeTier: P2AiTier = 'competitivo';
  private activeFacing: P2Facing = 'left'; // 100% automático (P2 na Direita atacando para ←)
  private activeGenre: Exclude<P2GenreProfile, 'auto'> = 'luta';
  private activeGameScope = 'luta_jogo';
  private activeDistance: FighterDistance = 'medio';
  private activeStrategy: P2StrategyId = 'fechar_tela';
  private activeP1Style: P1StyleId = 'estudando';
  private visionActive = false;
  private sideConfidence = 60;
  private projectileAlert = false;

  private p1History: P1InputEvent[] = [];
  private p1Transitions: P1TransitionTable = {};
  private p1TransitionsSinceSave = 0;
  private profile: P1Profile = {
    fireballSpam: 0,
    jumpTendency: 0,
    turtleDefense: 0,
    mashPressure: 0,
  };

  private vision = new P2VisionAnalyzer();
  private getInstance: () => Nostalgist | null;
  private getCanvas: () => HTMLCanvasElement | null;
  private onAutoStateChange?: (state: P2AutoState) => void;

  constructor(
    getInstance: () => Nostalgist | null,
    getCanvas: () => HTMLCanvasElement | null,
    onAutoStateChange?: (state: P2AutoState) => void
  ) {
    this.getInstance = getInstance;
    this.getCanvas = getCanvas;
    this.onAutoStateChange = onAutoStateChange;
  }

  private formatHeldButtons(): string {
    if (this.heldButtons.size === 0) return '—';
    const map: Record<string, string> = {
      left: '←',
      right: '→',
      up: '↑',
      down: '↓',
      a: 'HK',
      b: 'LK',
      x: 'HP',
      y: 'LP',
      l: 'MP',
      r: 'MK',
      start: 'ST',
      select: 'CO',
    };
    return Array.from(this.heldButtons)
      .map((b) => map[b] ?? b.toUpperCase())
      .join('+');
  }

  private computeP1Style(): P1StyleId {
    const { fireballSpam, jumpTendency, turtleDefense, mashPressure } = this.profile;
    const max = Math.max(fireballSpam, jumpTendency, turtleDefense, mashPressure);
    if (max < 22) return 'estudando';
    if (fireballSpam >= max - 6 && fireballSpam >= 24) return 'zoner_magia';
    if (jumpTendency >= max && jumpTendency >= 30) return 'pulador';
    if (turtleDefense >= max && turtleDefense >= 30) return 'retranca';
    return 'porrada';
  }

  private emitState(moveLabel?: string): void {
    if (moveLabel) this.lastMoveLabel = moveLabel;
    this.activeP1Style = this.computeP1Style();
    this.onAutoStateChange?.({
      facing: this.activeFacing,
      distance: this.activeDistance,
      strategy: this.activeStrategy,
      strategyLabel: P2_STRATEGY_LABELS[this.activeStrategy],
      p1Style: this.activeP1Style,
      p1StyleLabel: P1_STYLE_LABELS[this.activeP1Style],
      activeButtonsText: this.formatHeldButtons(),
      visionActive: this.visionActive,
      sideConfidence: this.sideConfidence,
      projectileAlert: this.projectileAlert,
      fireballThreat: Math.round(this.profile.fireballSpam),
      moveLabel: this.lastMoveLabel,
    });
  }

  private schedule(fn: () => void, ms: number): void {
    const id = window.setTimeout(() => {
      this.timers = this.timers.filter((t) => t !== id);
      fn();
    }, ms);
    this.timers.push(id);
  }

  private clearTimers(): void {
    this.timers.forEach((id) => window.clearTimeout(id));
    this.timers = [];
  }

  private stopVisionLoop(): void {
    if (this.visionTimer !== null) {
      window.clearInterval(this.visionTimer);
      this.visionTimer = null;
    }
  }

  private startVisionLoop(): void {
    this.stopVisionLoop();
    this.visionTimer = window.setInterval(() => {
      if (!this.running) return;
      this.tickVisionAndStrategy();
    }, 220);
  }

  private decayProfile(): void {
    this.profile.fireballSpam = Math.max(0, this.profile.fireballSpam - 1.8);
    this.profile.jumpTendency = Math.max(0, this.profile.jumpTendency - 2.2);
    this.profile.turtleDefense = Math.max(0, this.profile.turtleDefense - 2.0);
    this.profile.mashPressure = Math.max(0, this.profile.mashPressure - 2.4);
  }

  private learnP1Transition(button: string): void {
    const next = classifyP1Input(button);
    const prior = this.p1History.slice(-2).map((event) => classifyP1Input(event.button));
    const context = prior.length === 2 ? `${prior[0]}>${prior[1]}` : prior.length === 1 ? `START>${prior[0]}` : 'START>START';
    const row = (this.p1Transitions[context] ??= {});
    row[next] = Math.min(100, (row[next] ?? 0) + 1);
    this.p1TransitionsSinceSave += 1;
    if (this.p1TransitionsSinceSave >= 4) this.saveP1Transitions();
  }

  private saveP1Transitions(): void {
    try {
      window.localStorage.setItem(
        `${P1_LEARNING_PREFIX}_${this.activeGameScope}`,
        JSON.stringify(this.p1Transitions)
      );
      this.p1TransitionsSinceSave = 0;
    } catch {
      // IA continua funcionando na partida atual se o armazenamento estiver bloqueado/cheio.
    }
  }

  private predictP1NextAction(): { action: P1ActionClass; confidence: number } | null {
    if (this.p1History.length < 2) return null;
    const recent = this.p1History.slice(-2).map((event) => classifyP1Input(event.button));
    const row = this.p1Transitions[`${recent[0]}>${recent[1]}`];
    if (!row) return null;
    const ranked = Object.entries(row).sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0));
    const [action, count] = ranked[0] ?? [];
    const total = Object.values(row).reduce((sum, value) => sum + (value ?? 0), 0);
    const confidence = total > 0 ? (count ?? 0) / total : 0;
    if (!action || total < 2 || confidence < 0.5) return null;
    return { action: action as P1ActionClass, confidence };
  }

  private chooseBestStrategy(): P2StrategyId {
    // Beat 'em up: seguir a rolagem horizontal do jogador e manter pressão de avanço;
    // contra-jogo de projétil/pulo/defesa é reservado aos jogos de luta.
    if (this.activeGenre === 'arcade_acao') return 'fechar_tela';
    // Aprende transições repetidas do P1 por estilo de jogo, sem rede ou serviço externo.
    this.activeP1Style = this.computeP1Style();
    if (this.projectileAlert || this.activeP1Style === 'zoner_magia' || this.profile.fireballSpam >= 24) {
      return 'cacar_magia';
    }
    const prediction = this.predictP1NextAction();
    if (prediction?.action === 'jump' && prediction.confidence >= 0.52) return 'anti_aereo';
    if (prediction?.action === 'guard' && prediction.confidence >= 0.52) return 'quebra_defesa';
    if (prediction?.action === 'attack' && prediction.confidence >= 0.52) return 'pressao_total';
    if (this.activeP1Style === 'pulador' || this.profile.jumpTendency >= 34) {
      return 'anti_aereo';
    }
    if (this.activeP1Style === 'retranca' || this.profile.turtleDefense >= 34) {
      return 'quebra_defesa';
    }
    if (
      this.activeDistance === 'colado' ||
      this.activeP1Style === 'porrada' ||
      this.profile.mashPressure >= 30
    ) {
      return 'pressao_total';
    }
    return 'fechar_tela';
  }

  private tickVisionAndStrategy(): void {
    this.decayProfile();
    const snap = this.vision.sample(this.getCanvas());
    this.visionActive = snap.valid;
    this.sideConfidence = snap.sideConfidence;
    this.activeDistance = snap.distance;
    this.projectileAlert = snap.projectileIncoming;

    const now = performance.now();
    // Protege salto diagonal no ar E especiais em andamento para NÃO perder golpe!
    if (now < this.inAirUntil) {
      this.emitState();
      return;
    }

    const facingChanged = this.activeGenre === 'luta' && snap.detectedFacing !== this.activeFacing;
    if (this.activeGenre === 'luta') this.activeFacing = snap.detectedFacing;

    if (this.activeGenre === 'luta' && snap.projectileIncoming) {
      this.profile.fireballSpam = Math.min(100, this.profile.fireballSpam + 34);
    }

    this.activeStrategy = this.chooseBestStrategy();

    if (this.activeGenre === 'luta' && (facingChanged || snap.crossoverDetected)) {
      this.pendingCounter = null;
      this.currentPriority = 0;
      this.clearTimers();
      this.releaseAll();
      this.emitState(
        `AUTO virou → P2 na ${this.activeFacing === 'left' ? 'Direita' : 'Esquerda'}!`
      );
      this.scheduleNextCycle();
      return;
    }

    if (
      this.activeGenre === 'luta' &&
      snap.projectileIncoming &&
      (this.activeTier === 'competitivo' ||
        this.activeTier === 'omega' ||
        this.activeTier === 'monstro' ||
        this.activeTier === 'apelao' ||
        this.activeTier === 'champion') &&
      now - this.lastCounterAt >= 280
    ) {
      this.requestCounter('visual_projectile');
      return;
    }

    this.emitState();
  }

  private pressP2(btn: string, down: boolean): void {
    const inst = this.getInstance();
    if (!inst) return;
    try {
      if (down) {
        if (!this.heldButtons.has(btn)) {
          this.heldButtons.add(btn);
          inst.pressDown({ button: btn, player: 2 });
        }
      } else {
        if (this.heldButtons.has(btn)) {
          this.heldButtons.delete(btn);
          inst.pressUp({ button: btn, player: 2 });
        }
      }
    } catch {
      // ignora se núcleo reiniciou ou encerrou
    }
  }

  public releaseAll(): void {
    const buttons = Array.from(this.heldButtons);
    this.heldButtons.clear();
    const inst = this.getInstance();
    if (!inst) return;
    buttons.forEach((btn) => {
      try {
        inst.pressUp({ button: btn, player: 2 });
      } catch {
        // ignore
      }
    });
  }

  public stop(): void {
    this.saveP1Transitions();
    this.running = false;
    this.currentPriority = 0;
    this.pendingCounter = null;
    this.inAirUntil = 0;
    this.jumpCooldownUntil = 0;
    this.p1History = [];
    this.projectileAlert = false;
    this.stopVisionLoop();
    this.clearTimers();
    this.releaseAll();
    this.emitState('P2 parado');
  }

  public isRunning(): boolean {
    return this.running;
  }

  private getFacingDirections(): { fwd: string; back: string } {
    if (this.activeGenre === 'arcade_acao') {
      const followsRecentInput =
        this.lastP1HorizontalDirection && performance.now() - this.lastP1HorizontalAt <= 2600;
      const fwd = followsRecentInput ? this.lastP1HorizontalDirection : 'right';
      return { fwd, back: fwd === 'right' ? 'left' : 'right' };
    }
    const lookingLeft = this.activeFacing === 'left';
    return {
      fwd: lookingLeft ? 'left' : 'right',
      back: lookingLeft ? 'right' : 'left',
    };
  }

  private getPauseBetweenMs(): number {
    switch (this.activeTier) {
      case 'competitivo':
        return 2 + Math.floor(Math.random() * 5);
      case 'omega':
        return 0;
      case 'monstro':
        return 4 + Math.floor(Math.random() * 7);
      case 'apelao':
        return 12 + Math.floor(Math.random() * 18);
      case 'champion':
        return 35 + Math.floor(Math.random() * 45);
      case 'desafiante':
        return 140 + Math.floor(Math.random() * 120);
      default:
        return 140 + Math.floor(Math.random() * 100);
    }
  }

  /** Detecta se o P1 soltou magia (↓ →/← + atk) ou spam repetido de golpes */
  private didP1CastFireball(now: number): boolean {
    const recent = this.p1History.filter((e) => now - e.at <= 820);
    const hasDown = recent.some((e) => e.button === 'DOWN');
    const hasHorizontal = recent.some((e) => e.button === 'RIGHT' || e.button === 'LEFT');
    const hasAttack = recent.some((e) => ATTACK_BUTTONS.has(e.button));
    if (hasDown && hasHorizontal && hasAttack) return true;
    const recentAttacks = recent.filter((e) => ATTACK_BUTTONS.has(e.button));
    return recentAttacks.length >= 2;
  }

  /**
   * Executor exato de 60fps: NÃO encolhe direcionais de especial para 22ms!
   * Assim Hadouken, Shoryuken, Tatsumaki, Super Combo e Agarrão HCB SEMPRE saem na tela!
   */
  private executeSequence(
    steps: P2ActionStep[],
    label: string,
    priority: 1 | 2 | 3,
    onDone: () => void
  ): void {
    this.currentPriority = priority;
    this.emitState(label);
    const startAt = performance.now();
    let cursorMs = 0;

    const hasJumpStep = steps.some((s) => s.buttons.includes('up'));

    for (let i = 0; i < steps.length; i += 1) {
      const step = steps[i];
      const nextStep = i + 1 < steps.length ? steps[i + 1] : null;
      const hold = Math.max(40, step.holdMs);
      const wait = Math.max(0, step.waitAfterMs);
      const btns = step.buttons;
      const keepOverlap = wait === 0 && nextStep !== null;

      this.schedule(() => {
        if (!this.running) return;
        Array.from(this.heldButtons).forEach((held) => {
          if (!btns.includes(held)) this.pressP2(held, false);
        });
        btns.forEach((b) => this.pressP2(b, true));
      }, cursorMs);

      if (!keepOverlap) {
        this.schedule(() => {
          btns.forEach((b) => this.pressP2(b, false));
        }, cursorMs + hold);
      } else if (nextStep) {
        const toRelease = btns.filter((b) => !nextStep.buttons.includes(b));
        if (toRelease.length > 0) {
          this.schedule(() => {
            toRelease.forEach((b) => this.pressP2(b, false));
          }, cursorMs + hold);
        }
      }

      cursorMs += hold + wait;
    }

    if (hasJumpStep) {
      this.inAirUntil = Math.max(this.inAirUntil, startAt + Math.min(cursorMs, 680));
      this.jumpCooldownUntil = Math.max(this.jumpCooldownUntil, startAt + 1150);
    }

    this.schedule(() => {
      this.releaseAll();
      this.currentPriority = 0;
      onDone();
    }, cursorMs + 4);
  }

  private getCounterPriority(reason: CounterReason): 2 | 3 {
    if (reason === 'fireball_input' || reason === 'visual_projectile' || reason === 'jump') {
      return 3;
    }
    return 2;
  }

  /**
   * Nunca destrói um especial/pulo no meio da execução!
   * Se estiver em avanço comum (prio 1), interrompe e pune na hora.
   * Se estiver no meio de um especial/pulo (prio 2/3), guarda na fila para punir no frame seguinte!
   */
  private requestCounter(reason: CounterReason): void {
    const now = performance.now();
    const desiredPrio = this.getCounterPriority(reason);

    if (this.currentPriority >= 2 || now < this.inAirUntil) {
      // Guarda a reação mais urgente para soltar assim que o golpe atual terminar!
      if (!this.pendingCounter || desiredPrio >= this.getCounterPriority(this.pendingCounter)) {
        this.pendingCounter = reason;
      }
      return;
    }

    this.runCounter(reason);
  }

  private runCounter(reason: CounterReason): void {
    const now = performance.now();
    const { fwd, back } = this.getFacingDirections();
    const canJumpNow = now >= this.jumpCooldownUntil;
    let steps: P2ActionStep[] | null = null;
    let label = '';
    let priority: 2 | 3 = 2;

    if (reason === 'visual_projectile' || reason === 'fireball_input') {
      this.activeStrategy = 'cacar_magia';
      if (this.activeGenre === 'luta') {
        if (canJumpNow) {
          priority = 3;
          label = 'MESTRE: Pulou Diagonal sobre Magia + Combo + Especial!';
          steps = [
            ...diagonalJumpIn(fwd, 235),
            { buttons: [fwd, 'y'], holdMs: 70, waitAfterMs: 0 },
            { buttons: [fwd, 'x'], holdMs: 85, waitAfterMs: 0 },
            ...qcfSpecial(fwd, ['x']),
          ];
        } else if (Math.random() < 0.5) {
          priority = 2;
          label = 'MESTRE: Contra-Especial (↓↘→) + Avanço Total!';
          steps = [
            ...qcfSpecial(fwd, ['x']),
            ...chaseSteps(fwd, 440),
            { buttons: ['down', fwd, 'a'], holdMs: 95, waitAfterMs: 12 },
          ];
        } else {
          priority = 2;
          label = 'MESTRE: Giratório (↓↙←) Fura-Magia!';
          steps = [
            ...qcbSpecial(back, ['a']),
            ...chaseSteps(fwd, 320),
            ...dpSpecial(fwd, ['x']),
          ];
        }
      } else if (this.activeGenre === 'arcade_acao') {
        if (canJumpNow) {
          priority = 3;
          label = 'MESTRE: Pulou Diagonal + Tiro/Granada!';
          steps = [
            { buttons: [fwd], holdMs: 85, waitAfterMs: 0 },
            { buttons: [fwd, 'up', 'y'], holdMs: 220, waitAfterMs: 0 },
            { buttons: [fwd, 'a', 'r', 'x'], holdMs: 115, waitAfterMs: 12 },
          ];
        } else {
          priority = 2;
          label = 'MESTRE: Avanço + Rajada Queima-Roupa!';
          steps = [
            ...chaseSteps(fwd, 380),
            { buttons: [fwd, 'y', 'x', 'a'], holdMs: 100, waitAfterMs: 12 },
          ];
        }
      } else {
        if (canJumpNow) {
          priority = 3;
          label = 'MESTRE: Pulou Diagonal + Golpe!';
          steps = [...diagonalJumpIn(fwd, 210), ...qcfSpecial(fwd, ['x'])];
        } else {
          priority = 2;
          label = 'MESTRE: Especial Direto + Corrida!';
          steps = [...qcfSpecial(fwd, ['x']), ...chaseSteps(fwd, 380)];
        }
      }
    } else if (reason === 'jump') {
      this.activeStrategy = 'anti_aereo';
      priority = 2;
      if (this.activeGenre === 'luta') {
        label = 'MESTRE: Leu Pulo → Shoryuken / DP Anti-Aéreo!';
        steps = [
          ...chaseSteps(fwd, this.activeDistance === 'colado' ? 90 : 200),
          ...dpSpecial(fwd, ['x', 'y']),
        ];
      } else {
        label = 'MESTRE: Interceptação Aérea!';
        steps = [...chaseSteps(fwd, 240), { buttons: [fwd, 'x', 'a'], holdMs: 105, waitAfterMs: 12 }];
      }
    } else if (reason === 'guard') {
      this.activeStrategy = 'quebra_defesa';
      priority = 2;
      label = 'MESTRE: Cegou Defesa → Jab + Agarrão HCB!';
      steps = [
        ...chaseSteps(fwd, 320),
        { buttons: ['down', fwd, 'b'], holdMs: 65, waitAfterMs: 10 },
        ...hcbGrab(fwd, back, ['x', 'r']),
      ];
    } else if (reason === 'attack') {
      this.activeStrategy = 'pressao_total';
      priority = 2;
      if (this.activeGenre === 'luta') {
        if (this.activeDistance === 'longe' && canJumpNow) {
          priority = 3;
          label = 'MESTRE: Voadora Diagonal + Especial!';
          steps = [...diagonalJumpIn(fwd, 225), ...qcfSpecial(fwd, ['x'])];
        } else {
          label = 'MESTRE: Counter DP + Especial Colado!';
          steps = [
            ...chaseSteps(fwd, this.activeDistance === 'colado' ? 80 : 240),
            ...dpSpecial(fwd, ['x']),
            ...qcfSpecial(fwd, ['a']),
          ];
        }
      } else {
        label = 'MESTRE: Contra-Ataque Total!';
        steps = [
          ...chaseSteps(fwd, 280),
          { buttons: [fwd, 'x', 'y', 'a'], holdMs: 105, waitAfterMs: 12 },
        ];
      }
    }

    if (!steps) return;
    this.lastCounterAt = now;
    this.pendingCounter = null;
    this.clearTimers();
    this.releaseAll();

    this.executeSequence(steps, label, priority, () => {
      if (!this.running) return;
      this.afterMoveFinished();
    });
  }

  private afterMoveFinished(): void {
    if (this.pendingCounter) {
      const nextReason = this.pendingCounter;
      this.pendingCounter = null;
      this.runCounter(nextReason);
      return;
    }
    this.schedule(() => this.scheduleNextCycle(), this.getPauseBetweenMs());
  }

  /**
   * AUTO-LEITURA SEMPRE LIGADA:
   * Lê magia, pulo, defesa e spam do P1 (toque DS4, teclado ou Bluetooth).
   */
  public notifyPlayer1Input(ds4Button: string, pressed: boolean): void {
    if (!this.running || !pressed) return;

    this.vision.notifyPlayer1Action(ds4Button);
    const now = performance.now();
    this.learnP1Transition(ds4Button);
    this.p1History.push({ button: ds4Button, at: now });
    if (this.p1History.length > 14) this.p1History.shift();

    if (ds4Button === 'UP') {
      this.profile.jumpTendency = Math.min(100, this.profile.jumpTendency + 24);
    } else if (ds4Button === 'DOWN') {
      this.profile.turtleDefense = Math.min(100, this.profile.turtleDefense + 18);
    } else if (ATTACK_BUTTONS.has(ds4Button)) {
      this.profile.mashPressure = Math.min(100, this.profile.mashPressure + 20);
      if (this.activeGenre === 'luta' && this.didP1CastFireball(now)) {
        this.profile.fireballSpam = Math.min(100, this.profile.fireballSpam + 38);
      }
    }

    if (ds4Button === 'LEFT' || ds4Button === 'RIGHT') {
      this.lastP1HorizontalDirection = ds4Button.toLowerCase() as 'left' | 'right';
      this.lastP1HorizontalAt = now;
    }
    if (ds4Button === 'UP' || ds4Button === 'DOWN') {
      this.lastP1VerticalDirection = ds4Button.toLowerCase() as 'up' | 'down';
      this.lastP1VerticalAt = now;
    }

    // Só o perfil de luta usa contras de projétil/pulo/bloqueio, que não
    // fazem sentido em Final Fight, Metal Slug ou outros beat 'em ups.
    if (this.activeGenre !== 'luta') return;

    if (
      this.activeTier !== 'competitivo' &&
      this.activeTier !== 'omega' &&
      this.activeTier !== 'monstro' &&
      this.activeTier !== 'apelao' &&
      this.activeTier !== 'champion'
    ) {
      return;
    }

    const storedLosses = loadCompetitionRecord(this.activeGameScope).losses;
    const adaptivePressure = Math.min(5, Math.floor(storedLosses / 2));
    const minCooldown = Math.max(
      70,
      (this.activeTier === 'competitivo'
        ? 45
        : this.activeTier === 'omega'
          ? 115
          : this.activeTier === 'monstro'
            ? 170
            : this.activeTier === 'apelao'
              ? 240
              : 330) - adaptivePressure * 8
    );
    if (now - this.lastCounterAt < minCooldown) return;

    if (ATTACK_BUTTONS.has(ds4Button) && this.didP1CastFireball(now)) {
      this.p1History = [];
      this.requestCounter('fireball_input');
      return;
    }

    if (ds4Button === 'UP' && this.activeGenre === 'luta') {
      this.requestCounter('jump');
      return;
    }

    if (
      ds4Button === 'DOWN' &&
      this.activeGenre === 'luta'
    ) {
      this.requestCounter('guard');
      return;
    }

    if (ATTACK_BUTTONS.has(ds4Button)) {
      this.requestCounter('attack');
    }
  }

  /** Resultado informado pelo usuário; ajusta a seleção de estratégias entre partidas. */
  public recordCompetitionResult(result: CompetitionResult): string {
    if (this.matchResultRecorded) return 'Já registrei o resultado desta sessão. Inicie outra partida antes de lançar o próximo resultado.';
    const record = loadCompetitionRecord(this.activeGameScope);
    const season = String(new Date().getFullYear());
    const seasonRecord = (record.seasons[season] ??= { wins: 0, losses: 0 });
    if (result === 'win') {
      record.wins += 1;
      seasonRecord.wins += 1;
    } else {
      record.losses += 1;
      seasonRecord.losses += 1;
    }

    // Atualiza os papéis que o P2 realmente usou durante esta sessão, não apenas
    // o último movimento antes do botão de resultado.
    const used = this.strategiesUsedThisMatch.size > 0
      ? Array.from(this.strategiesUsedThisMatch)
      : [this.lastPlayedStrategy];
    const movesUsed = Array.from(this.movesUsedThisMatch);
    record.recent = [...record.recent, { at: new Date().toISOString(), result, strategies: used }].slice(-200);
    for (const moveId of movesUsed) {
      const row = (record.byMove[moveId] ??= { wins: 0, losses: 0 });
      if (result === 'win') row.wins += 1;
      else row.losses += 1;
    }
    used.forEach((strategy) => {
      const row = (record.byStrategy[strategy] ??= { wins: 0, losses: 0 });
      if (result === 'win') row.wins += 1;
      else row.losses += 1;
    });

    try {
      window.localStorage.setItem(`${COMPETITION_PREFIX}_${this.activeGameScope}`, JSON.stringify(record));
    } catch {
      // Resultado em memória não bloqueia o restante da partida.
    }
    this.matchResultRecorded = true;
    const total = record.wins + record.losses;
    const rate = total > 0 ? Math.round((record.wins / total) * 100) : 0;
    const resultText = result === 'win' ? 'vitória' : 'derrota';
    this.emitState(`Resultado anotado (${resultText}) · ${record.wins}V/${record.losses}D · ${rate}%`);
    if (result === 'loss') {
      // A derrota já é registrada explicitamente na interface; aproveita esse
      // sinal para tentar avançar para outro personagem sem outro toque.
      this.pickDifferentFighterAfterLoss();
    }
    const switchNote = result === 'loss'
      ? ' Tentei avançar o cursor para outro personagem; isso depende da tela de seleção desta ROM.'
      : '';
    return `Resultado da temporada ${season} salvo para ${this.activeGameScope}: ${seasonRecord.wins} vitórias, ${seasonRecord.losses} derrotas. Histórico geral: ${record.wins}V/${record.losses}D (${rate}%). Ajustei os pesos de ${used.length} estratégias e ${movesUsed.length} movimentos usados.${switchNote}`;
  }

  private strategyMultiplier(strategy: P2StrategyId): number {
    const record = loadCompetitionRecord(this.activeGameScope);
    const row = record.byStrategy[strategy];
    const samples = row ? row.wins + row.losses : 0;
    const smoothedWinRate = row && samples >= 2 ? (row.wins + 2) / (samples + 4) : 0.5;
    const resultAdjustment = row && samples >= 2 ? 0.72 + smoothedWinRate * 0.56 : 1;
    // Se o P2 perdeu partidas registradas, reduz hesitação e amplia o peso de
    // contra-ataques aprendidos nesse jogo. O limite evita multiplicadores infinitos.
    const tournamentPressure = Math.min(0.9, record.losses * 0.09);
    const counterBonus = strategy === 'fechar_tela' ? 0 : tournamentPressure;
    return resultAdjustment * (1 + counterBonus);
  }

  private fightContextMultiplier(move: P2MoveMeta): number {
    if (this.activeGenre !== 'luta') return 1;
    let factor = 1;
    const id = move.id;
    const close = this.activeDistance === 'colado';
    const far = this.activeDistance === 'longe';
    const prediction = this.predictP1NextAction();

    // Em longa distância, evita agarrões e supers de proximidade; perto,
    // favorece punições curtas e anti-aéreas quando a leitura indica pulo.
    if (far && /tick_throw|pointblank_super|overhead_low/.test(id)) factor *= 0.28;
    if (close && /qcf_trap_chase|sprint_blind|charge_punish/.test(id)) factor *= 0.5;
    if (far && /sprint_blind|diagonal_jump_combo|qcf_trap_chase/.test(id)) factor *= 1.65;
    if (close && /pointblank_super|tick_throw|dp_anti_air/.test(id)) factor *= 1.4;
    if (prediction?.action === 'jump' && prediction.confidence >= 0.62) {
      factor *= move.role === 'anti_aereo' ? 2.1 : 0.72;
    } else if (prediction?.action === 'guard' && prediction.confidence >= 0.62) {
      factor *= move.role === 'quebra_defesa' ? 1.8 : 0.82;
    }
    if (this.projectileAlert && move.role === 'cacar_magia') factor *= 1.35;
    return factor;
  }

  private moveOutcomeMultiplier(move: P2MoveMeta): number {
    const row = loadCompetitionRecord(this.activeGameScope).byMove[move.id];
    if (!row) return 1;
    const samples = row.wins + row.losses;
    if (samples === 0) return 1;
    // Prior de Beta(2,2): começa neutro; apenas resultados de sessões
    // registrados pelo usuário ajustam o peso deste movimento e desta ROM.
    const winRate = (row.wins + 2) / (samples + 4);
    return 0.65 + winRate * 0.7;
  }

  public getCompetitionRecordText(): string {
    const record = loadCompetitionRecord(this.activeGameScope);
    const season = record.seasons[String(new Date().getFullYear())] ?? { wins: 0, losses: 0 };
    const total = season.wins + season.losses;
    const rate = total > 0 ? Math.round((season.wins / total) * 100) : 0;
    return `COMP ${new Date().getFullYear()} · ${season.wins}V/${season.losses}D · ${rate}%`;
  }

  /** Insere ficha / SELECT exclusivamente no Player 2 (Arcade / Neo Geo) */
  public insertCoinP2(): void {
    this.emitState('P2 inseriu ficha (COIN/SELECT)');
    this.pressP2('select', true);
    this.schedule(() => this.pressP2('select', false), 140);
  }

  /** Pressiona START exclusivamente no Player 2 para entrar no modo Versus / 2P */
  public joinAsPlayer2(): void {
    this.emitState('P2 pressionou START para entrar');
    this.pressP2('start', true);
    this.schedule(() => this.pressP2('start', false), 150);
  }

  /**
   * Troca o lutador do P2 depois de uma derrota: move o cursor uma posição
   * desde o personagem anterior e confirma. Exige que o jogo tenha aberto sua
   * tela de seleção e mantenha o cursor; menus/grades variam por ROM.
   */
  public pickDifferentFighterAfterLoss(): void {
    const directions = ['right', 'down', 'left', 'up'] as const;
    const key = `bytevortex_p2_last_roster_step_${this.activeGameScope}`;
    let last = -1;
    try {
      const value = Number(window.localStorage.getItem(key));
      if (Number.isInteger(value) && value >= 0 && value < directions.length) last = value;
    } catch {
      // Se localStorage estiver indisponível, usa o primeiro passo nesta sessão.
    }
    const next = (last + 1) % directions.length;
    const direction = directions[next];
    try {
      window.localStorage.setItem(key, String(next));
    } catch {
      // A seleção continua sem persistência entre partidas.
    }

    this.emitState(`P2 perdeu: avançando para outro lutador (${direction.toUpperCase()})...`);
    this.pressP2(direction, true);
    this.schedule(() => this.pressP2(direction, false), 140);
    this.schedule(() => this.pressP2('a', true), 220);
    this.schedule(() => this.pressP2('a', false), 340);
    this.schedule(() => this.pressP2('start', true), 420);
    this.schedule(() => this.pressP2('start', false), 560);
    this.schedule(() => this.emitState('P2 confirmou o próximo lutador.'), 620);
  }

  /** Alias para seleção manual inicial do personagem P2. */
  public pickRandomFighter(): void {
    this.pickDifferentFighterAfterLoss();
  }

  private coopBeatEmUpAction(): { steps: P2ActionStep[]; label: string } {
    const now = performance.now();
    const followedDirection = this.lastP1HorizontalDirection && now - this.lastP1HorizontalAt <= 2200
      ? this.lastP1HorizontalDirection
      : 'right';
    const lane = this.lastP1VerticalDirection && now - this.lastP1VerticalAt <= 850
      ? this.lastP1VerticalDirection
      : null;
    const approach = lane ? [followedDirection, lane] : [followedDirection];
    const attackWithPartner = now - this.lastP1AttackAt <= 900;
    return {
      // P2 acompanha o P1 e sincroniza ataques básicos com a ação recente do
      // humano. Sem essa ação, só se reposiciona: não fica socando sem parar.
      steps: attackWithPartner
        ? [
            { buttons: [...approach, 'b'], holdMs: 115, waitAfterMs: 18 },
            { buttons: [followedDirection], holdMs: 125, waitAfterMs: 16 },
            { buttons: [...approach, 'b'], holdMs: 115, waitAfterMs: 22 },
          ]
        : [
            { buttons: approach, holdMs: 170, waitAfterMs: 14 },
            { buttons: [followedDirection], holdMs: 160, waitAfterMs: 18 },
          ],
      label: `Co-op: acompanha P1 ${followedDirection === 'right' ? '→' : '←'}${lane ? ` + faixa ${lane === 'up' ? '↑' : '↓'}` : ''} · ${attackWithPartner ? 'ataque sincronizado' : 'reposicionamento'}`,
    };
  }

  private scheduleNextCycle(): void {
    if (!this.running || !this.getInstance()) {
      this.stop();
      return;
    }

    if (this.activeGenre === 'arcade_acao') {
      const coop = this.coopBeatEmUpAction();
      this.activeStrategy = 'fechar_tela';
      this.executeSequence(coop.steps, coop.label, 1, () => {
        if (!this.running) return;
        this.afterMoveFinished();
      });
      return;
    }

    const now = performance.now();
    this.activeStrategy = this.chooseBestStrategy();
    const moves = getPlaybook(this.activeGenre);
    const { fwd, back } = this.getFacingDirections();
    const allowJump = now >= this.jumpCooldownUntil;
    const move = pickStrategicMove(
      moves,
      this.activeTier,
      this.activeStrategy,
      this.lastMoveId,
      allowJump,
      (moveStrategy) => this.strategyMultiplier(moveStrategy),
      (candidate) => this.moveOutcomeMultiplier(candidate),
      (candidate) => this.fightContextMultiplier(candidate)
    );
    this.lastMoveId = move.id;
    this.lastPlayedStrategy = move.role;
    this.strategiesUsedThisMatch.add(move.role);
    this.movesUsedThisMatch.add(move.id);

    this.executeSequence(
      move.steps(fwd, back),
      `[${P2_STRATEGY_LABELS[this.activeStrategy]}] ${move.label}`,
      move.priority,
      () => {
        if (!this.running) return;
        this.afterMoveFinished();
      }
    );
  }

  public start(
    tier: P2AiTier = 'competitivo',
    resolvedGenre: Exclude<P2GenreProfile, 'auto'> = 'luta',
    gameTitle = 'Jogo retrô',
    coreLabel = '',
    romSignature = ''
  ): void {
    this.stop();
    this.vision.reset();
    this.activeTier = tier;
    this.activeFacing = this.vision.getCurrentFacing();
    this.lastP1HorizontalDirection = null;
    this.lastP1HorizontalAt = 0;
    this.lastP1VerticalDirection = null;
    this.lastP1VerticalAt = 0;
    this.lastP1AttackAt = 0;
    this.activeGenre = resolvedGenre;
    this.activeGameScope = makeGameScope(resolvedGenre, gameTitle, coreLabel, romSignature);
    this.activeDistance = 'medio';
    this.activeStrategy = 'fechar_tela';
    this.currentPriority = 0;
    this.pendingCounter = null;
    this.inAirUntil = 0;
    this.jumpCooldownUntil = 0;
    this.profile = { fireballSpam: 0, jumpTendency: 0, turtleDefense: 0, mashPressure: 0 };
    this.p1History = [];
    this.strategiesUsedThisMatch.clear();
    this.movesUsedThisMatch.clear();
    this.matchResultRecorded = false;
    this.p1Transitions = loadP1Transitions(this.activeGameScope);
    this.p1TransitionsSinceSave = 0;
    this.running = true;
    this.startVisionLoop();
    this.scheduleNextCycle();
  }
}
