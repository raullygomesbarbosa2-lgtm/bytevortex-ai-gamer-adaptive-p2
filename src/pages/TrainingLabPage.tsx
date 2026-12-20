import React, { useMemo, useState } from 'react';
import { FlaskConical, Play, RotateCcw, TrendingUp } from 'lucide-react';
import { AiDifficulty } from '../types/bytevortex';
import { useByteVortex } from '../context/ByteVortexContext';

export const TrainingLabPage: React.FC = () => {
  const { aiMemory, roms, runTraining, updateAiHyperparams, resetAiMemory } = useByteVortex();

  const [sparringDiff, setSparringDiff] = useState<AiDifficulty>('intermediario');
  const [targetGame, setTargetGame] = useState<string>('Calibração Q-Learning Local');
  const [isRunning, setIsRunning] = useState(false);

  const handleRunBatch = (count: number) => {
    setIsRunning(true);
    setTimeout(() => {
      runTraining(count, sparringDiff, targetGame);
      setIsRunning(false);
    }, 35);
  };

  const recent = aiMemory.recentEpisodes;
  const winRate =
    aiMemory.totalEpisodes > 0 ? Math.round((aiMemory.wins / aiMemory.totalEpisodes) * 100) : 0;
  const avgReward = useMemo(() => {
    if (recent.length === 0) return 0;
    return Math.round((recent.reduce((acc, e) => acc + e.totalReward, 0) / recent.length) * 10) / 10;
  }, [recent]);

  const chartPoints = useMemo(() => {
    if (recent.length < 2) return '';
    const minR = Math.min(...recent.map((e) => e.totalReward), -20);
    const maxR = Math.max(...recent.map((e) => e.totalReward), 40);
    const span = Math.max(1, maxR - minR);
    return recent
      .map((ep, idx) => {
        const x = (idx / (recent.length - 1)) * 560 + 20;
        const y = 165 - ((ep.totalReward - minR) / span) * 140;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [recent]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">
            Laboratório de Treinamento (GameTraining)
          </h1>
          <p className="text-sm text-[#9BB3A5] mt-1">
            Execute episódios reais de aprendizado por reforço (Q-Learning Bellman), ajuste
            hiperparâmetros e acompanhe a evolução da recompensa e dos erros táticos.
          </p>
        </div>

        <button
          type="button"
          onClick={resetAiMemory}
          className="px-3.5 py-2 rounded-lg bg-[#0F1813] border border-[#22362B] text-xs font-medium text-[#CFE2D7] hover:border-red-400 hover:text-red-300 flex items-center gap-1.5 self-start md:self-auto"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Zerar GameMemory
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 p-6 rounded-xl bg-[#0B110E] border border-[#192820] space-y-5">
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <FlaskConical className="w-4 h-4 text-[#39FF14]" />
            Sessão de Aprendizado Progressivo
          </h2>

          <div className="space-y-3 text-xs">
            <div>
              <label htmlFor="train-target-game" className="block text-[#8CA396] mb-1">
                Perfil de jogo alvo
              </label>
              <select
                id="train-target-game"
                value={targetGame}
                onChange={(e) => setTargetGame(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#101915] border border-[#22362B] text-white"
              >
                <option value="Calibração Q-Learning Local">
                  Calibração Q-Learning Local (Sem ROM)
                </option>
                {roms.map((r) => (
                  <option key={r.id} value={r.displayName}>
                    Biblioteca: {r.displayName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="train-sparring" className="block text-[#8CA396] mb-1">
                Oponente de Sparring
              </label>
              <select
                id="train-sparring"
                value={sparringDiff}
                onChange={(e) => setSparringDiff(e.target.value as AiDifficulty)}
                className="w-full px-3 py-2 rounded-lg bg-[#101915] border border-[#22362B] text-white"
              >
                <option value="iniciante">Sparring Iniciante</option>
                <option value="intermediario">Sparring Intermediário</option>
                <option value="avancado">Sparring Avançado</option>
                <option value="competitivo">Sparring Competitivo</option>
              </select>
            </div>

            <div className="pt-3 border-t border-[#17241D] space-y-3">
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-[#8CA396]">Taxa de Aprendizado (α)</span>
                  <span className="font-mono text-white tabular-nums">
                    {aiMemory.learningRate.toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min={0.05}
                  max={0.5}
                  step={0.01}
                  value={aiMemory.learningRate}
                  onChange={(e) => updateAiHyperparams({ learningRate: Number(e.target.value) })}
                  className="w-full accent-[#39FF14]"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-[#8CA396]">Fator de Desconto Futuro (γ)</span>
                  <span className="font-mono text-white tabular-nums">
                    {aiMemory.discountFactor.toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={0.99}
                  step={0.01}
                  value={aiMemory.discountFactor}
                  onChange={(e) => updateAiHyperparams({ discountFactor: Number(e.target.value) })}
                  className="w-full accent-[#39FF14]"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-[#8CA396]">Exploração Atual (ε)</span>
                  <span className="font-mono text-[#39FF14] tabular-nums">
                    {aiMemory.epsilon.toFixed(3)}
                  </span>
                </div>
                <input
                  type="range"
                  min={0.05}
                  max={0.8}
                  step={0.01}
                  value={aiMemory.epsilon}
                  onChange={(e) => updateAiHyperparams({ epsilon: Number(e.target.value) })}
                  className="w-full accent-[#39FF14]"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-2">
            {[5, 20, 50].map((qty) => (
              <button
                key={qty}
                type="button"
                disabled={isRunning}
                onClick={() => handleRunBatch(qty)}
                className={`py-2.5 px-3 rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 ${
                  qty === 20
                    ? 'bg-[#39FF14] text-[#050807] hover:bg-[#52FF33] bv-neon-glow'
                    : 'bg-[#122019] border border-[#243C2F] text-white hover:border-[#39FF14]'
                } disabled:opacity-50`}
              >
                <Play className="w-3.5 h-3.5" />+{qty} ep.
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 p-6 rounded-xl bg-[#0B110E] border border-[#192820] flex flex-col justify-between gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-white flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#39FF14]" />
                Curva Real de Recompensa por Episódio
              </h2>
              <p className="text-xs text-[#8CA396]">
                Últimos {recent.length} episódio(s) simulados na física local da arena
              </p>
            </div>
            <div className="flex items-center gap-5 font-mono text-xs tabular-nums">
              <div>
                <span className="text-[#6C8577] block">Vitórias</span>
                <span className="text-[#39FF14] font-semibold">
                  {aiMemory.wins}/{aiMemory.totalEpisodes} ({winRate}%)
                </span>
              </div>
              <div>
                <span className="text-[#6C8577] block">Recompensa Média</span>
                <span className="text-white font-semibold">{avgReward}</span>
              </div>
            </div>
          </div>

          <div className="rounded-lg bg-[#070C09] border border-[#16231C] p-3">
            {recent.length < 2 ? (
              <div className="h-[180px] flex items-center justify-center text-xs text-[#6C8577] text-center px-4">
                Execute pelo menos 5 episódios acima para gerar o gráfico real de recompensa da
                Training AI.
              </div>
            ) : (
              <svg viewBox="0 0 600 185" className="w-full h-[180px]" role="img" aria-label="Curva de recompensa">
                <line x1="20" y1="30" x2="580" y2="30" stroke="#16231C" strokeWidth="1" />
                <line x1="20" y1="95" x2="580" y2="95" stroke="#16231C" strokeWidth="1" strokeDasharray="4 4" />
                <line x1="20" y1="160" x2="580" y2="160" stroke="#16231C" strokeWidth="1" />
                <polyline
                  fill="none"
                  stroke="#39FF14"
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  points={chartPoints}
                />
              </svg>
            )}
          </div>

          <div className="space-y-2 border-t border-[#16231C] pt-4 text-xs">
            <p className="font-semibold text-white">Estratégias gravadas por jogo</p>
            <div className="space-y-1.5">
              {Object.entries(aiMemory.gameStrategies).map(([game, note]) => (
                <div
                  key={game}
                  className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 text-[#9BB3A5]"
                >
                  <span className="font-medium text-[#CFE2D7]">{game}</span>
                  <span className="text-[#8CA396]">{note}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-bold text-white">
          Análise de Erros e Desempenho por Episódio
        </h2>
        {recent.length === 0 ? (
          <p className="text-sm text-[#8CA396]">
            Nenhum episódio executado ainda. Clique em +5, +20 ou +50 episódios acima para iniciar o
            aprendizado progressivo.
          </p>
        ) : (
          <div className="rounded-xl border border-[#192820] bg-[#0B110E] overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[740px]">
              <thead>
                <tr className="border-b border-[#192820] text-[#6C8577]">
                  <th className="py-3 px-4">Episódio</th>
                  <th className="py-3 px-4">Resultado</th>
                  <th className="py-3 px-4 text-right">Recompensa</th>
                  <th className="py-3 px-4 text-right">Dano (F/S)</th>
                  <th className="py-3 px-4 text-right">Defesas</th>
                  <th className="py-3 px-4">Diagnóstico da Training AI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#142019]">
                {[...recent].reverse().slice(0, 12).map((ep) => (
                  <tr key={ep.episode} className="hover:bg-[#101915]/60">
                    <td className="py-2.5 px-4 font-mono text-white tabular-nums">#{ep.episode}</td>
                    <td className={`py-2.5 px-4 font-semibold ${ep.won ? 'text-[#39FF14]' : 'text-amber-400'}`}>
                      {ep.won ? 'Vitória' : 'Derrota'}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-white">
                      {ep.totalReward > 0 ? `+${ep.totalReward}` : ep.totalReward}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#9BB3A5]">
                      {ep.damageDealt} / {ep.damageTaken}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#9BB3A5]">
                      {ep.guardsSuccessful}
                    </td>
                    <td className="py-2.5 px-4 text-[#CFE2D7]">{ep.primaryError}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
