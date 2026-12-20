import type { P2Facing } from './player2AiEngine';

export type FighterDistance = 'colado' | 'medio' | 'longe';

export interface VisionSnapshot {
  valid: boolean;
  /** Direção automática para onde o Player 2 deve avançar para alcançar o Player 1 */
  detectedFacing: P2Facing;
  /** Confiança (0..100) da leitura automática do lado */
  sideConfidence: number;
  /** Distância estimada entre os dois lutadores / personagens */
  distance: FighterDistance;
  /** Detectou visualmente um projétil / magia atravessando entre os dois lados */
  projectileIncoming: boolean;
  /** Centro horizontal aproximado (0..1) da massa do P1 e P2 */
  p1X: number;
  p2X: number;
  /** Quantidade de movimento médio da cena (para saber se está em luta ativa) */
  sceneActivity: number;
  /** Se houve troca de lado (crossover) automática detectada neste tick */
  crossoverDetected: boolean;
}

const W = 64;
const H = 36;
// Faixa vertical de combate (ignora barras de vida/tempo no topo e sombra/chão embaixo)
const BAND_TOP = 8;
const BAND_BOTTOM = 31;
// Faixa média onde magias (Hadouken, Sonic Boom, Power Wave, tiros) atravessam
const PROJ_TOP = 13;
const PROJ_BOTTOM = 26;

export class P2VisionAnalyzer {
  private offscreen: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private prevLuma: Float32Array = new Float32Array(W * H);
  private prevProjCol: Float32Array = new Float32Array(W);
  private prevGapPeakX = -1;
  private hasPrevFrame = false;

  // Score contínuo: negativo => P2 na Direita (olha 'left'); positivo => P2 na Esquerda (olha 'right')
  private sideScore = -40;
  private detectedFacing: P2Facing = 'left';
  private lastDistance: FighterDistance = 'medio';
  private lastP1X = 0.28;
  private lastP2X = 0.72;
  private projectileHoldTicks = 0;

  // Correlação temporal entre inputs do P1 e explosão de pixels de cada lado
  private lastP1ActionAt = 0;
  private lastP1DirIntent: 'left' | 'right' | null = null;
  private wasCloseTicks = 0;
  private prevLeftCentroid = 18;
  private prevRightCentroid = 46;
  private pendingFlipSide: P2Facing | null = null;
  private pendingFlipTicks = 0;
  private lastFlipAt = 0;
  private projectileTravelStreak = 0;

  private ensureContext(): CanvasRenderingContext2D | null {
    if (typeof document === 'undefined') return null;
    if (!this.offscreen) {
      this.offscreen = document.createElement('canvas');
      this.offscreen.width = W;
      this.offscreen.height = H;
      this.ctx = this.offscreen.getContext('2d', { willReadFrequently: true });
    }
    return this.ctx;
  }

  public reset(): void {
    this.hasPrevFrame = false;
    this.prevProjCol.fill(0);
    this.prevGapPeakX = -1;
    this.sideScore = -40;
    this.detectedFacing = 'left';
    this.lastDistance = 'medio';
    this.lastP1X = 0.28;
    this.lastP2X = 0.72;
    this.projectileHoldTicks = 0;
    this.lastP1ActionAt = 0;
    this.lastP1DirIntent = null;
    this.wasCloseTicks = 0;
    this.prevLeftCentroid = 18;
    this.prevRightCentroid = 46;
    this.pendingFlipSide = null;
    this.pendingFlipTicks = 0;
    this.lastFlipAt = 0;
    this.projectileTravelStreak = 0;
  }

  public notifyPlayer1Action(ds4Button: string): void {
    this.lastP1ActionAt = performance.now();
    if (ds4Button === 'LEFT') this.lastP1DirIntent = 'left';
    else if (ds4Button === 'RIGHT') this.lastP1DirIntent = 'right';
  }

  public getCurrentFacing(): P2Facing {
    return this.detectedFacing;
  }

  /**
   * Analisa 1 quadro real do canvas do emulador (~0.2ms CPU).
   * Identifica distância, projéteis/magias vindo na tela e de que lado o P1 e o P2 estão.
   */
  public sample(sourceCanvas: HTMLCanvasElement | null): VisionSnapshot {
    const fallback: VisionSnapshot = {
      valid: false,
      detectedFacing: this.detectedFacing,
      sideConfidence: Math.min(100, Math.round(Math.abs(this.sideScore))),
      distance: this.lastDistance,
      projectileIncoming: this.projectileHoldTicks > 0,
      p1X: this.lastP1X,
      p2X: this.lastP2X,
      sceneActivity: 0,
      crossoverDetected: false,
    };

    if (!sourceCanvas || sourceCanvas.width < 16 || sourceCanvas.height < 16) {
      if (this.projectileHoldTicks > 0) this.projectileHoldTicks -= 1;
      return fallback;
    }

    const ctx = this.ensureContext();
    if (!ctx) return fallback;

    let data: Uint8ClampedArray;
    try {
      ctx.drawImage(sourceCanvas, 0, 0, W, H);
      data = ctx.getImageData(0, 0, W, H).data;
    } catch {
      if (this.projectileHoldTicks > 0) this.projectileHoldTicks -= 1;
      return fallback;
    }

    // Luminância atual + verificação se o buffer veio vazio/preto
    const currLuma = new Float32Array(W * H);
    let nonZeroAlpha = 0;
    let totalLuma = 0;
    for (let i = 0; i < W * H; i += 1) {
      const p = i * 4;
      const a = data[p + 3];
      if (a > 0) nonZeroAlpha += 1;
      const lum = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
      currLuma[i] = lum;
      totalLuma += lum;
    }

    if (nonZeroAlpha < W * H * 0.2 || totalLuma < 800) {
      if (this.projectileHoldTicks > 0) this.projectileHoldTicks -= 1;
      return fallback;
    }

    if (!this.hasPrevFrame) {
      this.prevLuma.set(currLuma);
      this.hasPrevFrame = true;
      return fallback;
    }

    // Diferença por coluna com compensação simples de rolagem global do cenário
    const rawColDiff = new Float32Array(W);
    const projColDiff = new Float32Array(W);
    const sortedDiffs: number[] = [];

    for (let x = 0; x < W; x += 1) {
      let colSum = 0;
      let projSum = 0;
      for (let y = BAND_TOP; y <= BAND_BOTTOM; y += 1) {
        const idx = y * W + x;
        const d = Math.abs(currLuma[idx] - this.prevLuma[idx]);
        colSum += d;
        if (y >= PROJ_TOP && y <= PROJ_BOTTOM) {
          projSum += d;
        }
      }
      const avg = colSum / (BAND_BOTTOM - BAND_TOP + 1);
      rawColDiff[x] = avg;
      projColDiff[x] = projSum / (PROJ_BOTTOM - PROJ_TOP + 1);
      sortedDiffs.push(avg);
    }

    this.prevLuma.set(currLuma);

    // Mediana da coluna = ruído/scroll de câmera global do fundo
    sortedDiffs.sort((a, b) => a - b);
    const bgNoise = sortedDiffs[Math.floor(sortedDiffs.length * 0.5)];
    const colMotion = new Float32Array(W);
    let sceneActivity = 0;
    for (let x = 0; x < W; x += 1) {
      const m = Math.max(0, rawColDiff[x] - bgNoise * 0.9 - 2.5);
      colMotion[x] = m;
      sceneActivity += m;
    }
    sceneActivity /= W;

    // Suavização horizontal [x-1, x, x+1] para unir cada personagem num único bloco
    const smooth = new Float32Array(W);
    for (let x = 0; x < W; x += 1) {
      const l = x > 0 ? colMotion[x - 1] : colMotion[x];
      const r = x < W - 1 ? colMotion[x + 1] : colMotion[x];
      smooth[x] = (l + colMotion[x] * 2 + r) * 0.25;
    }

    // Tela estática (ex.: carregamento/menu/pausa) -> mantém confiança anterior sem bagunçar o lado
    if (sceneActivity < 0.7) {
      this.projectileTravelStreak = 0;
      if (this.projectileHoldTicks > 0) this.projectileHoldTicks -= 1;
      return {
        ...fallback,
        valid: true,
        sceneActivity,
      };
    }

    // Encontra o pico mais forte à esquerda e o pico mais forte à direita
    const splitSearchStart = 12;
    const splitSearchEnd = W - 12;
    let bestLeftVal = -1;
    let bestLeftX = 16;
    let bestRightVal = -1;
    let bestRightX = W - 16;

    for (let x = 4; x < W - 4; x += 1) {
      if (x < W / 2 && smooth[x] > bestLeftVal) {
        bestLeftVal = smooth[x];
        bestLeftX = x;
      }
      if (x >= W / 2 && smooth[x] > bestRightVal) {
        bestRightVal = smooth[x];
        bestRightX = x;
      }
    }

    let splitX = Math.floor((bestLeftX + bestRightX) / 2);
    let minValley = Number.POSITIVE_INFINITY;
    const vStart = Math.max(splitSearchStart, Math.min(bestLeftX, bestRightX));
    const vEnd = Math.min(splitSearchEnd, Math.max(bestLeftX, bestRightX));
    if (vEnd - vStart >= 6) {
      for (let x = vStart + 2; x <= vEnd - 2; x += 1) {
        if (smooth[x] < minValley) {
          minValley = smooth[x];
          splitX = x;
        }
      }
    }

    let leftWeight = 0;
    let leftPosSum = 0;
    let rightWeight = 0;
    let rightPosSum = 0;
    for (let x = 2; x < W - 2; x += 1) {
      const val = smooth[x];
      if (val < 1.2) continue;
      if (x < splitX) {
        leftWeight += val;
        leftPosSum += val * x;
      } else {
        rightWeight += val;
        rightPosSum += val * x;
      }
    }

    const leftCentroid = leftWeight > 3 ? leftPosSum / leftWeight : this.prevLeftCentroid;
    const rightCentroid = rightWeight > 3 ? rightPosSum / rightWeight : this.prevRightCentroid;
    const gapCols = Math.max(0, rightCentroid - leftCentroid);

    let distance: FighterDistance = 'medio';
    if (gapCols <= 13) distance = 'colado';
    else if (gapCols >= 27) distance = 'longe';
    this.lastDistance = distance;

    const now = performance.now();
    const canFlipNow = now - this.lastFlipAt >= 2200;

    // IMPORTANTE: NÃO usa explosão de pixels de hit-spark/magia nem canto do P1 para trocar o lado!
    // Em jogos de luta, quando o P1 fica na esquerda lançando Hadouken, a explosão acontece na direita (no P2).
    // Só troca de lado em crossover REAL: os dois ficaram COLADOS e depois abriram espaço com P1 atravessando.
    let crossoverDetected = false;

    if (distance === 'colado') {
      this.wasCloseTicks = Math.min(14, this.wasCloseTicks + 1);
    } else if (this.wasCloseTicks >= 3 && gapCols >= 20 && canFlipNow) {
      const timeSinceP1 = now - this.lastP1ActionAt;
      if (timeSinceP1 < 950 && this.lastP1DirIntent) {
        const p1MovedRight = this.lastP1DirIntent === 'right';
        const currentlyP2LooksLeft = this.detectedFacing === 'left';
        if ((p1MovedRight && currentlyP2LooksLeft) || (!p1MovedRight && !currentlyP2LooksLeft)) {
          this.detectedFacing = this.detectedFacing === 'left' ? 'right' : 'left';
          this.sideScore = this.detectedFacing === 'left' ? -60 : 60;
          this.lastFlipAt = now;
          this.pendingFlipTicks = 0;
          this.pendingFlipSide = null;
          crossoverDetected = true;
        }
      }
      this.wasCloseTicks = 0;
    } else {
      this.wasCloseTicks = Math.max(0, this.wasCloseTicks - 1);
    }

    // Detecção visual de PROJÉTIL / MAGIA exigindo 2 frames em deslocamento real em direção ao P2
    // (elimina falsos disparos de cenário/brilho que faziam o P2 ficar pulando no mesmo lugar!)
    let projectileDetectedNow = false;
    if (gapCols >= 13) {
      const gapStart = Math.max(5, Math.floor(leftCentroid) + 6);
      const gapEnd = Math.min(W - 5, Math.floor(rightCentroid) - 6);
      if (gapEnd - gapStart >= 5) {
        let peakVal = 0;
        let peakX = -1;
        let avgGapVal = 0;
        let count = 0;
        for (let x = gapStart; x <= gapEnd; x += 1) {
          const d = Math.max(0, projColDiff[x] - bgNoise * 1.05);
          avgGapVal += d;
          count += 1;
          if (d > peakVal) {
            peakVal = d;
            peakX = x;
          }
        }
        avgGapVal = count > 0 ? avgGapVal / count : 0;

        if (peakX >= 0 && peakVal > 12 && peakVal > avgGapVal * 2.2) {
          if (this.prevGapPeakX >= 0) {
            const dx = peakX - this.prevGapPeakX;
            const travelingTowardP2 =
              (this.detectedFacing === 'left' && dx >= 1 && dx <= 14) ||
              (this.detectedFacing === 'right' && dx <= -1 && dx >= -14);
            if (travelingTowardP2) {
              this.projectileTravelStreak += 1;
              if (this.projectileTravelStreak >= 2) {
                projectileDetectedNow = true;
              }
            } else {
              this.projectileTravelStreak = 0;
            }
          } else {
            this.projectileTravelStreak = 1;
          }
          this.prevGapPeakX = peakX;
        } else {
          this.prevGapPeakX = -1;
          this.projectileTravelStreak = 0;
        }
      }
    } else {
      this.prevGapPeakX = -1;
      this.projectileTravelStreak = 0;
    }

    this.prevProjCol.set(projColDiff);
    if (projectileDetectedNow) {
      this.projectileHoldTicks = 3;
    } else if (this.projectileHoldTicks > 0) {
      this.projectileHoldTicks -= 1;
    }

    this.prevLeftCentroid = leftCentroid;
    this.prevRightCentroid = rightCentroid;

    if (this.detectedFacing === 'left') {
      this.lastP1X = leftCentroid / W;
      this.lastP2X = rightCentroid / W;
    } else {
      this.lastP1X = rightCentroid / W;
      this.lastP2X = leftCentroid / W;
    }

    return {
      valid: true,
      detectedFacing: this.detectedFacing,
      sideConfidence: Math.min(100, Math.round(Math.abs(this.sideScore))),
      distance,
      projectileIncoming: this.projectileHoldTicks > 0,
      p1X: this.lastP1X,
      p2X: this.lastP2X,
      sceneActivity,
      crossoverDetected,
    };
  }
}
