import {
  AiAction,
  AiDifficulty,
  AiMemoryStore,
  AiPersonality,
  GamepadButton,
  GameVisionSnapshot,
  QStatePolicy,
  TrainingEpisodeRecord,
} from '../types/bytevortex';
import { ARENA_WIDTH, ArenaState, createArenaState, stepArenaTick } from './retroArenaEngine';

export const ALL_AI_ACTIONS: AiAction[] = [
  'IDLE',
  'APPROACH',
  'RETREAT',
  'JUMP_FORWARD',
  'GUARD',
  'LIGHT_STRIKE',
  'HEAVY_STRIKE',
  'SPECIAL_WAVE',
  'COUNTER_BURST',
];

export const AI_ACTION_LABELS: Record<AiAction, string> = {
  IDLE: 'Manter Posição',
  APPROACH: 'Avançar',
  RETREAT: 'Recuar',
  JUMP_FORWARD: 'Salto Ofensivo',
  GUARD: 'Defesa Ativa',
  LIGHT_STRIKE: 'Golpe Rápido (A)',
  HEAVY_STRIKE: 'Golpe Pesado (X)',
  SPECIAL_WAVE: 'Onda Especial (Y)',
  COUNTER_BURST: 'Contra-Ataque (R)',
};

export function createInitialAiMemory(): AiMemoryStore {
  return {
    totalEpisodes: 0,
    wins: 0,
    losses: 0,
    draws: 0,
    epsilon: 0.35,
    learningRate: 0.18,
    discountFactor: 0.9,
    qTable: {},
    stateVisits: {},
    recentEpisodes: [],
    gameStrategies: {
      'Arena ByteVortex': 'Nenhuma estratégia treinada ainda. Execute episódios no Laboratório de Treinamento.',
    },
    lastUpdated: new Date().toISOString(),
  };
}

function createEmptyActionRow(): Record<AiAction, number> {
  return {
    IDLE: 0,
    APPROACH: 0.1,
    RETREAT: 0,
    JUMP_FORWARD: 0,
    GUARD: 0.1,
    LIGHT_STRIKE: 0.1,
    HEAVY_STRIKE: 0.05,
    SPECIAL_WAVE: 0.15,
    COUNTER_BURST: 0.1,
  };
}

function buildStateKey(
  distancePx: number,
  selfHp: number,
  oppHp: number,
  selfEnergy: number,
  oppAttacking: boolean,
  projectileThreat: boolean
): string {
  const distBand = distancePx < 74 ? 'CLOSE' : distancePx < 165 ? 'MID' : 'FAR';
  const hpBand = selfHp - oppHp > 18 ? 'LEAD' : oppHp - selfHp > 18 ? 'BEHIND' : 'EVEN';
  const meter = selfEnergy >= 35 ? 'FULL' : selfEnergy >= 25 ? 'CTR' : 'LOW';
  const threat = projectileThreat ? 'PROJ' : oppAttacking ? 'ATK' : 'NEUT';
  return `${distBand}|${hpBand}|${meter}|${threat}`;
}

export function analyzeFrameWithGameVision(
  canvas: HTMLCanvasElement | null,
  state: ArenaState,
  perspective: 'p1' | 'p2'
): GameVisionSnapshot {
  let activeLuminanceMean = 0;

  if (canvas) {
    const ctx = canvas.getContext('2d');
    if (ctx) {
      try {
        const sample = ctx.getImageData(0, 120, ARENA_WIDTH, 180).data;
        let lumSum = 0;
        let count = 0;
        for (let i = 0; i < sample.length; i += 64) {
          lumSum += 0.299 * sample[i] + 0.587 * sample[i + 1] + 0.114 * sample[i + 2];
          count++;
        }
        activeLuminanceMean = count > 0 ? Math.round((lumSum / count) * 10) / 10 : 0;
      } catch {
        activeLuminanceMean = 18.4;
      }
    }
  }

  const self = perspective === 'p1' ? state.p1 : state.p2;
  const opp = perspective === 'p1' ? state.p2 : state.p1;
  const distancePx = Math.round(Math.abs(self.x - opp.x));
  const incomingProjectileThreat = state.projectiles.some(
    (p) => p.owner !== perspective && Math.abs(p.x - self.x) < 175 && Math.sign(p.vx) === Math.sign(self.x - p.x)
  );
  const opponentAttacking =
    opp.pose === 'light' || opp.pose === 'heavy' || opp.pose === 'special' || opp.pose === 'counter';

  const stateKey = buildStateKey(
    distancePx,
    self.hp,
    opp.hp,
    self.energy,
    opponentAttacking,
    incomingProjectileThreat
  );

  return {
    timestamp: Date.now(),
    p1PixelX: Math.round(state.p1.x),
    p2PixelX: Math.round(state.p2.x),
    distancePx,
    p1HpRatio: Math.round((state.p1.hp / state.p1.maxHp) * 100) / 100,
    p2HpRatio: Math.round((state.p2.hp / state.p2.maxHp) * 100) / 100,
    p1EnergyRatio: Math.round((state.p1.energy / state.p1.maxEnergy) * 100) / 100,
    p2EnergyRatio: Math.round((state.p2.energy / state.p2.maxEnergy) * 100) / 100,
    incomingProjectileThreat,
    opponentAttacking,
    activeLuminanceMean,
    stateKey,
  };
}

export function decideActionWithGameBrain(
  vision: GameVisionSnapshot,
  memory: AiMemoryStore,
  personality: AiPersonality,
  difficulty: AiDifficulty,
  perspective: 'p1' | 'p2',
  requestedPartnerAction?: AiAction | null
): { action: AiAction; source: 'q_table' | 'tactical' | 'exploration' | 'partner_request' } {
  if (requestedPartnerAction) {
    return { action: requestedPartnerAction, source: 'partner_request' };
  }

  const selfEnergy = perspective === 'p1' ? vision.p1EnergyRatio * 100 : vision.p2EnergyRatio * 100;
  const availableActions = ALL_AI_ACTIONS.filter((a) => {
    if (a === 'SPECIAL_WAVE' && selfEnergy < 35) return false;
    if (a === 'COUNTER_BURST' && selfEnergy < 25) return false;
    return true;
  });

  const difficultyNoise: Record<AiDifficulty, number> = {
    iniciante: 0.48,
    intermediario: 0.24,
    avancado: 0.1,
    competitivo: 0.03,
  };

  const explorationProb =
    personality === 'training' ? Math.max(0.12, memory.epsilon) : difficultyNoise[difficulty];

  if (Math.random() < explorationProb) {
    return {
      action: availableActions[Math.floor(Math.random() * availableActions.length)],
      source: 'exploration',
    };
  }

  const learnedRow = memory.qTable[vision.stateKey];
  const visits = memory.stateVisits[vision.stateKey] ?? 0;

  if (learnedRow && visits >= 3) {
    let bestAction = availableActions[0];
    let bestQ = -Infinity;
    for (const act of availableActions) {
      const val = learnedRow[act] ?? 0;
      if (val > bestQ) {
        bestQ = val;
        bestAction = act;
      }
    }
    if (bestQ > 0.15) return { action: bestAction, source: 'q_table' };
  }

  if (personality === 'partner') {
    if (vision.incomingProjectileThreat || (vision.opponentAttacking && vision.distancePx < 92)) {
      return { action: 'GUARD', source: 'tactical' };
    }
    if (vision.distancePx < 72) {
      return {
        action: selfEnergy >= 25 && vision.opponentAttacking ? 'COUNTER_BURST' : 'LIGHT_STRIKE',
        source: 'tactical',
      };
    }
    if (vision.distancePx > 175 && selfEnergy >= 35) return { action: 'SPECIAL_WAVE', source: 'tactical' };
    return { action: 'APPROACH', source: 'tactical' };
  }

  if (vision.incomingProjectileThreat) {
    return { action: Math.random() < 0.65 ? 'GUARD' : 'JUMP_FORWARD', source: 'tactical' };
  }
  if (vision.opponentAttacking && vision.distancePx < 86) {
    if (selfEnergy >= 25 && (difficulty === 'avancado' || difficulty === 'competitivo')) {
      return { action: 'COUNTER_BURST', source: 'tactical' };
    }
    return { action: 'GUARD', source: 'tactical' };
  }
  if (vision.distancePx < 68) {
    const roll = Math.random();
    if (roll < 0.52) return { action: 'LIGHT_STRIKE', source: 'tactical' };
    if (roll < 0.85) return { action: 'HEAVY_STRIKE', source: 'tactical' };
    return { action: 'RETREAT', source: 'tactical' };
  }
  if (vision.distancePx > 165 && selfEnergy >= 35 && Math.random() < 0.55) {
    return { action: 'SPECIAL_WAVE', source: 'tactical' };
  }
  return { action: 'APPROACH', source: 'tactical' };
}

export function translateActionToButtons(action: AiAction, facing: 1 | -1): Set<GamepadButton> {
  const buttons = new Set<GamepadButton>();
  const forward: GamepadButton = facing === 1 ? 'RIGHT' : 'LEFT';
  const backward: GamepadButton = facing === 1 ? 'LEFT' : 'RIGHT';

  switch (action) {
    case 'APPROACH':
      buttons.add(forward);
      break;
    case 'RETREAT':
      buttons.add(backward);
      break;
    case 'JUMP_FORWARD':
      buttons.add('UP');
      buttons.add(forward);
      break;
    case 'GUARD':
      buttons.add('B');
      break;
    case 'LIGHT_STRIKE':
      buttons.add('A');
      break;
    case 'HEAVY_STRIKE':
      buttons.add('X');
      break;
    case 'SPECIAL_WAVE':
      buttons.add('Y');
      break;
    case 'COUNTER_BURST':
      buttons.add('R');
      break;
    default:
      break;
  }

  return buttons;
}

export function applyBellmanUpdate(
  memory: AiMemoryStore,
  prevStateKey: string,
  action: AiAction,
  reward: number,
  nextStateKey: string
): void {
  if (!memory.qTable[prevStateKey]) memory.qTable[prevStateKey] = createEmptyActionRow();
  if (!memory.qTable[nextStateKey]) memory.qTable[nextStateKey] = createEmptyActionRow();

  const currentQ = memory.qTable[prevStateKey][action] ?? 0;
  const maxNextQ = Math.max(...Object.values(memory.qTable[nextStateKey]));
  const updatedQ = currentQ + memory.learningRate * (reward + memory.discountFactor * maxNextQ - currentQ);

  memory.qTable[prevStateKey][action] = Math.round(updatedQ * 1000) / 1000;
  memory.stateVisits[prevStateKey] = (memory.stateVisits[prevStateKey] ?? 0) + 1;
}

export function extractTopLearnedPolicies(memory: AiMemoryStore, limit = 12): QStatePolicy[] {
  return Object.entries(memory.qTable)
    .map(([stateKey, qValues]) => {
      let bestAction: AiAction = 'IDLE';
      let bestScore = -Infinity;
      for (const act of ALL_AI_ACTIONS) {
        if ((qValues[act] ?? 0) > bestScore) {
          bestScore = qValues[act] ?? 0;
          bestAction = act;
        }
      }
      return { stateKey, visits: memory.stateVisits[stateKey] ?? 0, qValues, bestAction };
    })
    .sort((a, b) => b.visits - a.visits)
    .slice(0, limit);
}

export function runReinforcementTrainingBatch(
  baseMemory: AiMemoryStore,
  episodesCount: number,
  opponentDifficulty: AiDifficulty,
  targetGameTitle: string
): AiMemoryStore {
  const memory: AiMemoryStore = {
    ...baseMemory,
    qTable: Object.fromEntries(Object.entries(baseMemory.qTable).map(([k, v]) => [k, { ...v }])),
    stateVisits: { ...baseMemory.stateVisits },
    recentEpisodes: [...baseMemory.recentEpisodes],
    gameStrategies: { ...baseMemory.gameStrategies },
  };

  for (let ep = 0; ep < episodesCount; ep++) {
    const sim = createArenaState('Training AI', 'Sparring Bot', 1);
    let totalReward = 0;
    let prevStateKey: string | null = null;
    let prevAction: AiAction = 'IDLE';
    let currentP1Buttons = new Set<GamepadButton>();
    let currentP2Buttons = new Set<GamepadButton>();

    const decisionStride = 8;
    let ticks = 0;
    const maxTicks = 60 * 40;

    while (sim.status === 'playing' && ticks < maxTicks) {
      if (ticks % decisionStride === 0) {
        const visionP1 = analyzeFrameWithGameVision(null, sim, 'p1');
        const visionP2 = analyzeFrameWithGameVision(null, sim, 'p2');
        // A política aprendida é a do P2, que corresponde ao agente adversário.
        // P1 atua como sparring controlado com a dificuldade escolhida.
        const decisionP1 = decideActionWithGameBrain(visionP1, memory, 'champion', opponentDifficulty, 'p1');
        const decisionP2 = decideActionWithGameBrain(visionP2, memory, 'training', 'competitivo', 'p2');

        prevStateKey = visionP2.stateKey;
        prevAction = decisionP2.action;
        currentP1Buttons = translateActionToButtons(decisionP1.action, sim.p1.facing);
        currentP2Buttons = translateActionToButtons(decisionP2.action, sim.p2.facing);
      }

      const ev = stepArenaTick(sim, currentP1Buttons, currentP2Buttons);

      let stepReward = -0.02;
      // Recompensa na perspectiva do P2 que está sendo treinado.
      if (ev.p2HitP1 > 0) stepReward += ev.p2HitP1 * 0.45;
      if (ev.p1HitP2 > 0) stepReward -= ev.p1HitP2 * 0.4;
      if (ev.p2Blocked) stepReward += 2.2;
      if (ev.roundEnded === 'p2') stepReward += 35;
      if (ev.roundEnded === 'p1') stepReward -= 30;
      totalReward += stepReward;

      if (prevStateKey && (ticks % decisionStride === decisionStride - 1 || ev.roundEnded !== null)) {
        const nextVision = analyzeFrameWithGameVision(null, sim, 'p2');
        applyBellmanUpdate(memory, prevStateKey, prevAction, stepReward, nextVision.stateKey);
      }

      ticks++;
    }

    const won = sim.p2.hp > sim.p1.hp;
    const draw = sim.p1.hp === sim.p2.hp;
    memory.totalEpisodes += 1;
    if (won) memory.wins += 1;
    else if (draw) memory.draws += 1;
    else memory.losses += 1;

    let primaryError = 'Boa execução tática no episódio';
    if (!won) {
      if (sim.p2.guardsSuccessful === 0 && sim.p2.damageTakenTotal > 50) {
        primaryError = 'P2: defesa insuficiente sob pressão; reforçar GUARD/COUNTER';
      } else if (sim.p2.damageDealtTotal < 25) {
        primaryError = 'P2: baixa conversão ofensiva; melhorar aproximação e janela de golpe';
      } else {
        primaryError = 'Trocas desfavoráveis no fim do round; otimizar gestão de energia';
      }
    }

    const record: TrainingEpisodeRecord = {
      episode: memory.totalEpisodes,
      timestamp: new Date().toISOString(),
      totalReward: Math.round(totalReward * 10) / 10,
      won,
      damageDealt: sim.p2.damageDealtTotal,
      damageTaken: sim.p2.damageTakenTotal,
      combosLanded: sim.p2.combosLanded,
      guardsSuccessful: sim.p2.guardsSuccessful,
      epsilonUsed: Math.round(memory.epsilon * 1000) / 1000,
      primaryError,
    };

    memory.recentEpisodes = [...memory.recentEpisodes.slice(-49), record];
    memory.epsilon = Math.max(0.05, Math.round(memory.epsilon * 0.985 * 1000) / 1000);
  }

  const winPct = memory.totalEpisodes > 0 ? Math.round((memory.wins / memory.totalEpisodes) * 100) : 0;
  memory.gameStrategies[targetGameTitle] =
    `Arena Q-Learning simulada (não ligada à IA P2 das ROMs): ${Object.keys(memory.qTable).length} estados Q após ${memory.totalEpisodes} episódios (${winPct}% vitórias no sparring simulado; não é taxa de torneio).`;
  memory.lastUpdated = new Date().toISOString();

  return memory;
}
