import React, { useMemo, useState } from 'react';
import {
  Brain,
  Database,
  Download,
  Eye,
  FlaskConical,
  Gamepad2,
  SlidersHorizontal,
  Swords,
  Users,
} from 'lucide-react';
import { AI_ACTION_LABELS, extractTopLearnedPolicies } from '../engine/aiEngine';
import { AiDifficulty, AiPersonality } from '../types/bytevortex';
import { useByteVortex } from '../context/ByteVortexContext';

export const ChampionAiPage: React.FC = () => {
  const { aiMemory, aiDifficulty, setAiDifficulty, navigate } = useByteVortex();
  const [selectedPersonality, setSelectedPersonality] = useState<AiPersonality>('champion');

  const topPolicies = useMemo(() => extractTopLearnedPolicies(aiMemory, 10), [aiMemory]);
  const winRate =
    aiMemory.totalEpisodes > 0 ? Math.round((aiMemory.wins / aiMemory.totalEpisodes) * 100) : 0;

  const handleExportMemory = () => {
    const blob = new Blob([JSON.stringify(aiMemory, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bytevortex_gamememory_${aiMemory.totalEpisodes}ep.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const modules = [
    {
      icon: Eye,
      name: 'GAMEVISION',
      role: 'Reconhecimento visual da tela',
      detail:
        'Captura pixels diretamente do framebuffer local, mede distância entre lutadores, barras de vida, energia especial, projéteis e luminância ativa.',
      metric: 'Leitura local · 60Hz',
    },
    {
      icon: Brain,
      name: 'GAMEBRAIN',
      role: 'Decisão e estratégia competitiva',
      detail:
        'Combina política aprendida via Q-Learning com regras táticas de defesa, contra-ataque e gestão de energia calibradas por dificuldade.',
      metric: `Exploração ε = ${aiMemory.epsilon}`,
    },
    {
      icon: Gamepad2,
      name: 'GAMECONTROLLER',
      role: 'Acionamento direto do motor',
      detail:
        'Injeta comandos virtuais (D-Pad + A/B/X/Y/L/R) direto no barramento de entrada da emulação local, sem chamadas de internet por movimento.',
      metric: 'Parada imediata suportada',
    },
    {
      icon: Database,
      name: 'GAMEMEMORY',
      role: 'Experiências, estratégias e resultados',
      detail:
        'Armazena a Q-Table de estados visitados, histórico de episódios, vitórias/derrotas e resumos estratégicos por título em armazenamento local.',
      metric: `${Object.keys(aiMemory.qTable).length} estados gravados`,
    },
    {
      icon: FlaskConical,
      name: 'GAMETRAINING',
      role: 'Aprendizado por reforço progressivo',
      detail:
        'Executa rodadas reais de treino com atualização Bellman (α e γ configuráveis), diagnostica erros e evolui o desempenho de forma transparente.',
      metric: `${aiMemory.totalEpisodes} episódios reais`,
    },
  ];

  const personalities: {
    id: AiPersonality;
    name: string;
    icon: React.ComponentType<{ className?: string }>;
    summary: string;
    capabilities: string[];
    ctaLabel: string;
    ctaPage: 'play-solo' | 'play-with-me' | 'training-lab';
  }[] = [
    {
      id: 'champion',
      name: 'CHAMPION AI',
      icon: Swords,
      summary:
        'Adversária competitiva orientada a contra-ataques, defesa sob pressão, uso estratégico de especiais e aproveitamento real da Q-Table treinada.',
      capabilities: [
        '4 níveis reais de dificuldade (Iniciante a Competitivo)',
        'Sem habilidades fictícias: evolução baseada na política treinada',
        'Elegível para partidas oficiais do ByteVortex Retro Championship',
      ],
      ctaLabel: 'Enfrentar na Arena',
      ctaPage: 'play-solo',
    },
    {
      id: 'partner',
      name: 'PARTNER AI',
      icon: Users,
      summary:
        'Parceira do jogador no modo Jogar Comigo. Protege contra projéteis, executa combos sob solicitação e cede o controle instantaneamente ao toque humano.',
      capabilities: [
        'Assistência ativa sob demanda (Defender, Combo, Especial, Counter)',
        'Troca fluida entre controle humano e piloto automático',
        'Parada imediata com um clique em Parar IA Agora',
      ],
      ctaLabel: 'Abrir Jogar Comigo',
      ctaPage: 'play-with-me',
    },
    {
      id: 'training',
      name: 'TRAINING AI',
      icon: SlidersHorizontal,
      summary:
        'Especializada em aprendizado por reforço, exploração controlada e análise de falhas defensivas ou ofensivas após cada episódio.',
      capabilities: [
        'Atualização real de Q-Table com recompensa por dano, defesa e vitória',
        'Diagnóstico automático do principal erro em cada episódio',
        'Exportação e reinicialização completa da memória local',
      ],
      ctaLabel: 'Abrir Laboratório',
      ctaPage: 'training-lab',
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">ByteVortex Champion AI</h1>
          <p className="text-sm text-[#9BB3A5] mt-1">
            Inteligência artificial gamer modular com execução 100% local, sem chamadas de rede por
            movimento e evolução real medida por episódios treinados.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportMemory}
            className="px-3.5 py-2 rounded-lg bg-[#0F1813] border border-[#22362B] text-xs font-medium text-white hover:border-[#39FF14] flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5 text-[#39FF14]" />
            Exportar GameMemory (JSON)
          </button>
          <button
            type="button"
            onClick={() => navigate('training-lab')}
            className="px-4 py-2 rounded-lg bg-[#39FF14] text-[#050807] font-semibold text-xs hover:bg-[#52FF33] bv-neon-glow"
          >
            Treinar IA Agora
          </button>
        </div>
      </div>

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-[#0B110E] border border-[#192820]">
          <p className="text-xs text-[#8CA396]">Episódios Executados</p>
          <p className="font-mono text-2xl font-bold text-white tabular-nums mt-1">
            {aiMemory.totalEpisodes}
          </p>
        </div>
        <div className="p-4 rounded-xl bg-[#0B110E] border border-[#192820]">
          <p className="text-xs text-[#8CA396]">Taxa Real em Treino</p>
          <p className="font-mono text-2xl font-bold text-[#39FF14] tabular-nums mt-1">{winRate}%</p>
        </div>
        <div className="p-4 rounded-xl bg-[#0B110E] border border-[#192820]">
          <p className="text-xs text-[#8CA396]">Estados na Q-Table</p>
          <p className="font-mono text-2xl font-bold text-white tabular-nums mt-1">
            {Object.keys(aiMemory.qTable).length}
          </p>
        </div>
        <div className="p-4 rounded-xl bg-[#0B110E] border border-[#192820]">
          <p className="text-xs text-[#8CA396]">Dificuldade Ativa</p>
          <select
            value={aiDifficulty}
            onChange={(e) => setAiDifficulty(e.target.value as AiDifficulty)}
            className="mt-1 w-full px-2.5 py-1.5 rounded-lg bg-[#101915] border border-[#22362B] text-sm font-semibold text-white"
          >
            <option value="iniciante">Iniciante</option>
            <option value="intermediario">Intermediário</option>
            <option value="avancado">Avançado</option>
            <option value="competitivo">Competitivo</option>
          </select>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-bold text-white">Arquitetura dos 5 Módulos</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
          {modules.map((mod) => {
            const Icon = mod.icon;
            return (
              <div
                key={mod.name}
                className="p-5 rounded-xl bg-[#0B110E] border border-[#192820] flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <Icon className="w-5 h-5 text-[#39FF14]" />
                  <h3 className="font-display font-bold text-sm text-white">{mod.name}</h3>
                  <p className="text-xs font-medium text-[#CFE2D7]">{mod.role}</p>
                  <p className="text-xs text-[#8CA396] leading-relaxed">{mod.detail}</p>
                </div>
                <p className="font-mono text-[11px] text-[#39FF14] pt-2 border-t border-[#16231C]">
                  {mod.metric}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-bold text-white">3 Personalidades de Inteligência Artificial</h2>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {personalities.map((p) => {
            const Icon = p.icon;
            const active = selectedPersonality === p.id;
            return (
              <div
                key={p.id}
                onClick={() => setSelectedPersonality(p.id)}
                className={`p-6 rounded-xl border transition-colors flex flex-col justify-between gap-5 cursor-pointer ${
                  active
                    ? 'bg-[#0F1B14] border-[#39FF14] bv-neon-border-glow'
                    : 'bg-[#0B110E] border-[#192820] hover:border-[#2C4738]'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-display font-bold text-base text-white flex items-center gap-2">
                      <Icon className="w-5 h-5 text-[#39FF14]" />
                      {p.name}
                    </span>
                    <span className="text-xs text-[#6C8577]">
                      {active ? 'Selecionada' : 'Disponível'}
                    </span>
                  </div>
                  <p className="text-sm text-[#9BB3A5] leading-relaxed">{p.summary}</p>
                  <ul className="space-y-1.5 text-xs text-[#CFE2D7] pt-1">
                    {p.capabilities.map((cap) => (
                      <li key={cap} className="flex items-start gap-2">
                        <span className="text-[#39FF14] mt-0.5">•</span>
                        <span>{cap}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    navigate(p.ctaPage);
                  }}
                  className="w-full py-2 rounded-lg bg-[#122019] border border-[#284334] text-xs font-semibold text-[#39FF14] hover:bg-[#39FF14] hover:text-[#050807] transition-colors"
                >
                  {p.ctaLabel}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      <section className="space-y-3">
        <div>
          <h2 className="text-lg font-bold text-white">
            Política Real Aprendida (GameMemory Q-Table)
          </h2>
          <p className="text-xs text-[#8CA396]">
            Estados reais visitados durante sessões de treinamento por reforço
          </p>
        </div>

        {topPolicies.length === 0 ? (
          <div className="p-6 rounded-xl bg-[#0B110E] border border-[#192820] text-sm text-[#9BB3A5] flex flex-wrap items-center justify-between gap-4">
            <span>
              A Q-Table ainda não possui estados treinados. Execute episódios reais no Laboratório
              de Treinamento para construir a política da Champion AI.
            </span>
            <button
              type="button"
              onClick={() => navigate('training-lab')}
              className="px-4 py-2 rounded-lg bg-[#39FF14] text-[#050807] font-semibold text-xs"
            >
              Iniciar Treinamento
            </button>
          </div>
        ) : (
          <div className="rounded-xl border border-[#192820] bg-[#0B110E] overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[680px]">
              <thead>
                <tr className="border-b border-[#192820] text-[#6C8577]">
                  <th className="py-3 px-4">Estado GameVision</th>
                  <th className="py-3 px-4 text-right">Visitas</th>
                  <th className="py-3 px-4">Melhor Ação Aprendida</th>
                  <th className="py-3 px-4 text-right">Valor Q (Melhor)</th>
                  <th className="py-3 px-4 text-right">Q(Defesa)</th>
                  <th className="py-3 px-4 text-right">Q(Especial)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#142019] font-mono">
                {topPolicies.map((pol) => (
                  <tr key={pol.stateKey} className="hover:bg-[#101915]/60">
                    <td className="py-2.5 px-4 text-white">{pol.stateKey}</td>
                    <td className="py-2.5 px-4 text-right tabular-nums text-[#9BB3A5]">
                      {pol.visits}
                    </td>
                    <td className="py-2.5 px-4 font-sans font-medium text-[#39FF14]">
                      {AI_ACTION_LABELS[pol.bestAction]}
                    </td>
                    <td className="py-2.5 px-4 text-right tabular-nums text-white">
                      {(pol.qValues[pol.bestAction] ?? 0).toFixed(2)}
                    </td>
                    <td className="py-2.5 px-4 text-right tabular-nums text-[#8CA396]">
                      {(pol.qValues.GUARD ?? 0).toFixed(2)}
                    </td>
                    <td className="py-2.5 px-4 text-right tabular-nums text-[#8CA396]">
                      {(pol.qValues.SPECIAL_WAVE ?? 0).toFixed(2)}
                    </td>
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
