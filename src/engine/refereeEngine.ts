import { RefereeEventLog, RefereeReport, RetroSystemId } from '../types/bytevortex';

export class ByteVortexRefereeSession {
  public readonly matchId: string;
  public readonly startedAt: number;
  public pauseCount = 0;
  public interruptionsDetected = 0;
  public controlSwitchCount = 0;
  public emergencyStops = 0;
  public inputTimestamps: number[] = [];
  public irregularities: string[] = [];
  public ledger: RefereeEventLog[] = [];

  constructor(
    public readonly gameTitle: string,
    public readonly system: RetroSystemId,
    public readonly competitionType: RefereeReport['competitionType'],
    public readonly humanPlayer: string,
    public readonly aiOpponent: string
  ) {
    this.matchId = `mtc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    this.startedAt = Date.now();
    this.log('MATCH_START', `Partida iniciada: ${humanPlayer} vs ${aiOpponent}`, `${system.toUpperCase()} · ${gameTitle}`);
  }

  private elapsedSec(): number {
    return Math.round(((Date.now() - this.startedAt) / 1000) * 10) / 10;
  }

  public log(type: RefereeEventLog['type'], description: string, evidenceValue: string) {
    this.ledger.push({
      timestampMs: Date.now(),
      elapsedSec: this.elapsedSec(),
      type,
      description,
      evidenceValue,
    });
  }

  public recordHumanInput() {
    const now = Date.now();
    this.inputTimestamps.push(now);
    this.inputTimestamps = this.inputTimestamps.filter((t) => now - t <= 1000);
    if (this.inputTimestamps.length > 28) {
      const msg = `Taxa de comandos acima do limite humano normal (${this.inputTimestamps.length} inputs/s)`;
      if (!this.irregularities.includes(msg)) {
        this.irregularities.push(msg);
        this.log('INPUT_SPIKE', 'Anomalia de taxa de entrada detectada', `${this.inputTimestamps.length} cmd/s`);
      }
    }
  }

  public recordPause() {
    this.pauseCount += 1;
    this.log('PAUSE_DETECTED', `Pausa #${this.pauseCount} acionada durante a partida`, `pausas=${this.pauseCount}`);
    if (this.competitionType === 'BYTEVORTEX RETRO CHAMPIONSHIP' && this.pauseCount > 2) {
      const msg = `Excesso de pausas em partida oficial (${this.pauseCount} pausas; limite regulamentar: 2)`;
      if (!this.irregularities.includes(msg)) this.irregularities.push(msg);
    }
  }

  public recordControlSwitch(modeLabel: string) {
    this.controlSwitchCount += 1;
    this.log('CONTROL_SWITCH', `Modo de controle alterado para ${modeLabel}`, modeLabel);
    if (this.competitionType === 'BYTEVORTEX RETRO CHAMPIONSHIP' && modeLabel !== 'Controle Humano') {
      const msg = `Assistência de IA acionada durante partida oficial (${modeLabel})`;
      if (!this.irregularities.includes(msg)) this.irregularities.push(msg);
    }
  }

  public recordEmergencyAiStop() {
    this.emergencyStops += 1;
    this.log('AI_STOP_EMERGENCY', 'Parada imediata da IA executada pelo jogador', `paradas=${this.emergencyStops}`);
  }

  public recordRoundScore(roundNumber: number, winnerLabel: string, p1Score: number, p2Score: number) {
    this.log('ROUND_SCORE', `Round ${roundNumber} concluído — vencedor: ${winnerLabel}`, `${p1Score} x ${p2Score}`);
  }

  public recordInterruption(reason: string) {
    this.interruptionsDetected += 1;
    this.irregularities.push(`Interrupção registrada: ${reason}`);
    this.log('INTERRUPTION', reason, `interrupcoes=${this.interruptionsDetected}`);
  }

  public finalizeReport(
    humanScore: number,
    aiScore: number,
    winner: 'human' | 'ai' | 'draw' | 'interrupted'
  ): RefereeReport {
    const durationSec = Math.max(1, Math.round((Date.now() - this.startedAt) / 1000));
    this.log('MATCH_END', `Partida encerrada (${winner.toUpperCase()})`, `Placar ${humanScore} x ${aiScore} · ${durationSec}s`);

    const rulesChecked = [
      {
        rule: 'Limite de pausas regulamentares (máx. 2 em campeonato)',
        passed: this.competitionType !== 'BYTEVORTEX RETRO CHAMPIONSHIP' || this.pauseCount <= 2,
        evidence: `${this.pauseCount} pausa(s) registrada(s)`,
      },
      {
        rule: 'Ausência de interrupções abruptas ou desconexões',
        passed: this.interruptionsDetected === 0,
        evidence: `${this.interruptionsDetected} interrupção(ões) detectada(s)`,
      },
      {
        rule: 'Integridade da cadência de comandos locais',
        passed: !this.irregularities.some((i) => i.includes('Taxa de comandos')),
        evidence: 'Monitoramento contínuo de janela de 1000ms',
      },
      {
        rule: 'Conformidade de controle na modalidade escolhida',
        passed: !this.irregularities.some((i) => i.includes('Assistência de IA acionada')),
        evidence: `${this.controlSwitchCount} troca(s) de controle registradas`,
      },
    ];

    return {
      id: `ref-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      matchId: this.matchId,
      createdAt: new Date().toISOString(),
      gameTitle: this.gameTitle,
      system: this.system,
      competitionType: this.competitionType,
      humanPlayer: this.humanPlayer,
      aiOpponent: this.aiOpponent,
      humanScore,
      aiScore,
      winner,
      durationSec,
      pauseCount: this.pauseCount,
      interruptionsDetected: this.interruptionsDetected,
      irregularitiesDetected: [...this.irregularities],
      rulesChecked,
      eventLedger: [...this.ledger],
      reviewStatus: this.irregularities.length > 0 ? 'flagged_irregularity' : 'verified_auto',
      humanReviewNote: null,
    };
  }
}
