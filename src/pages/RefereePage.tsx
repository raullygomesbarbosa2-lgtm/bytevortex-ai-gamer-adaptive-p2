import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, FileCheck2, Scale, ShieldCheck } from 'lucide-react';
import { ReviewStatus } from '../types/bytevortex';
import { useByteVortex } from '../context/ByteVortexContext';
import { SYSTEM_BY_ID } from '../data/systems';

export const RefereePage: React.FC = () => {
  const { refereeReports, submitHumanRefereeReview, navigate } = useByteVortex();
  const [selectedId, setSelectedId] = useState<string | null>(refereeReports[0]?.id ?? null);
  const [reviewNote, setReviewNote] = useState('');

  const activeReport = refereeReports.find((r) => r.id === selectedId) ?? refereeReports[0] ?? null;

  const reviewLabel = (status: ReviewStatus) => {
    switch (status) {
      case 'verified_auto':
        return { text: 'Verificado automaticamente', cls: 'text-[#39FF14]' };
      case 'human_confirmed':
        return { text: 'Confirmado por revisão humana', cls: 'text-[#39FF14]' };
      case 'under_human_review':
        return { text: 'Em revisão humana', cls: 'text-amber-300' };
      default:
        return { text: 'Irregularidade sinalizada', cls: 'text-amber-400' };
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-white">Juiz Virtual · BYTEVORTEX REFEREE</h1>
        <p className="text-sm text-[#9BB3A5] mt-1">
          Inteligência de auditoria independente que acompanha partidas, verifica regras, registra
          pontuações, detecta interrupções e produz relatórios com evidências verificáveis.
        </p>
      </div>

      {refereeReports.length === 0 ? (
        <div className="p-10 rounded-2xl bg-[#0B110E] border border-[#192820] text-center space-y-4">
          <Scale className="w-8 h-8 text-[#39FF14] mx-auto" />
          <div className="max-w-md mx-auto space-y-1.5">
            <h2 className="text-lg font-semibold text-white">Nenhum relatório de partida auditado ainda</h2>
            <p className="text-sm text-[#8CA396]">
              Conclua uma partida em Jogar Sozinho, Jogar Comigo ou no ByteVortex Retro Championship
              para gerar automaticamente o relatório do ByteVortex Referee.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('play-solo')}
            className="px-4 py-2 rounded-lg bg-[#39FF14] text-[#050807] font-semibold text-sm"
          >
            Iniciar Partida Auditada
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4 space-y-2.5">
            <h2 className="text-sm font-semibold text-[#9BB3A5]">Relatórios Emitidos ({refereeReports.length})</h2>
            <div className="space-y-2 max-h-[640px] overflow-y-auto">
              {refereeReports.map((rep) => {
                const active = activeReport?.id === rep.id;
                const rl = reviewLabel(rep.reviewStatus);
                return (
                  <button
                    key={rep.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(rep.id);
                      setReviewNote(rep.humanReviewNote ?? '');
                    }}
                    className={`w-full text-left p-4 rounded-xl border transition-colors text-xs space-y-1 ${
                      active ? 'bg-[#0F1B14] border-[#39FF14]' : 'bg-[#0B110E] border-[#192820] hover:border-[#284234]'
                    }`}
                  >
                    <p className="font-semibold text-white truncate">{rep.gameTitle}</p>
                    <p className="text-[#8CA396]">
                      {rep.competitionType} · {SYSTEM_BY_ID[rep.system].shortName}
                    </p>
                    <div className="flex items-center justify-between pt-1">
                      <span className={`font-medium ${rl.cls}`}>{rl.text}</span>
                      <span className="font-mono text-white tabular-nums">
                        {rep.humanScore} × {rep.aiScore}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {activeReport && (
            <div className="lg:col-span-8 p-6 rounded-2xl bg-[#0B110E] border border-[#192820] space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-[#17241D]">
                <div>
                  <p className="text-xs font-medium text-[#39FF14]">{activeReport.competitionType}</p>
                  <h2 className="text-xl font-bold text-white mt-0.5">{activeReport.gameTitle}</h2>
                  <p className="text-xs text-[#8CA396] mt-0.5">
                    {activeReport.humanPlayer} vs {activeReport.aiOpponent} · {new Date(activeReport.createdAt).toLocaleString('pt-BR')} · {activeReport.durationSec}s
                  </p>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <p className="text-2xl font-bold text-white">
                    {activeReport.humanScore} × {activeReport.aiScore}
                  </p>
                  <p className={`text-xs font-sans font-semibold ${reviewLabel(activeReport.reviewStatus).cls}`}>
                    {reviewLabel(activeReport.reviewStatus).text}
                  </p>
                </div>
              </div>

              <div className="space-y-2.5">
                <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#39FF14]" />
                  Verificação de Regras e Evidências
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {activeReport.rulesChecked.map((rc) => (
                    <div key={rc.rule} className="p-3.5 rounded-lg bg-[#080D0B] border border-[#16231C] space-y-1">
                      <p className={`font-semibold flex items-center gap-1.5 ${rc.passed ? 'text-[#39FF14]' : 'text-amber-400'}`}>
                        {rc.passed ? <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> : <AlertTriangle className="w-3.5 h-3.5 shrink-0" />}
                        {rc.passed ? 'Conforme' : 'Atenção'}
                      </p>
                      <p className="text-white">{rc.rule}</p>
                      <p className="font-mono text-[#6C8577]">{rc.evidence}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5">
                <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                  <FileCheck2 className="w-4 h-4 text-[#39FF14]" />
                  Trilha Verificável de Eventos ({activeReport.eventLedger.length})
                </h3>
                <div className="max-h-56 overflow-y-auto rounded-lg border border-[#16231C] bg-[#080D0B] divide-y divide-[#121D17] text-xs">
                  {activeReport.eventLedger.map((ev, idx) => (
                    <div key={`${ev.timestampMs}-${idx}`} className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono text-[#39FF14] mr-2 tabular-nums">+{ev.elapsedSec.toFixed(1)}s</span>
                        <span className="text-[#CFE2D7]">{ev.description}</span>
                      </div>
                      <span className="font-mono text-[#6C8577]">{ev.evidenceValue}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#080D0B] border border-[#1D3025] space-y-3">
                <h3 className="text-sm font-semibold text-white">Revisão Humana de Decisão</h3>
                <textarea
                  rows={2}
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                  placeholder="Descreva a justificativa verificável da revisão humana..."
                  className="w-full px-3 py-2 rounded-lg bg-[#0E1612] border border-[#22362B] text-xs text-white placeholder:text-[#6C8577]"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => submitHumanRefereeReview(activeReport.id, 'human_confirmed', reviewNote)}
                    className="px-3.5 py-2 rounded-lg bg-[#39FF14] text-[#050807] font-semibold text-xs hover:bg-[#52FF33]"
                  >
                    Confirmar Resultado
                  </button>
                  <button
                    type="button"
                    onClick={() => submitHumanRefereeReview(activeReport.id, 'under_human_review', reviewNote)}
                    className="px-3.5 py-2 rounded-lg bg-[#121D17] border border-[#243B2E] text-xs text-amber-300 hover:border-amber-400"
                  >
                    Marcar em Revisão Humana
                  </button>
                  <button
                    type="button"
                    onClick={() => submitHumanRefereeReview(activeReport.id, 'flagged_irregularity', reviewNote)}
                    className="px-3.5 py-2 rounded-lg bg-[#121D17] border border-[#243B2E] text-xs text-red-300 hover:border-red-400"
                  >
                    Sinalizar Irregularidade
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
