import React, { useState } from 'react';
import {
  Calendar,
  Check,
  CheckCircle2,
  Flag,
  Gift,
  ScrollText,
  Sparkles,
  Swords,
  Trophy,
  X,
} from 'lucide-react';
import {
  ASSET_IMAGES,
  CHAMPIONSHIP_REGULATIONS,
  RETRO_SYSTEMS,
  SYSTEM_BY_ID,
} from '../data/systems';
import { CalendarProposal, PrizeConfig, RetroSystemId } from '../types/bytevortex';
import { useByteVortex } from '../context/ByteVortexContext';

export const ChampionshipPage: React.FC = () => {
  const {
    championship,
    toggleChampionshipEnrollment,
    setChampionshipSystems,
    generateSmartCalendarProposal,
    approveAndPublishProposal,
    rejectPendingProposal,
    updateOfficialEventSchedule,
    updateChampionshipPrizes,
    closeCurrentSeasonAndPrepareNext,
    launchGameSession,
    roms,
    matchHistory,
    playerProfile,
    navigate,
  } = useByteVortex();

  const [activeTab, setActiveTab] = useState<'calendar' | 'organizer' | 'rules' | 'prizes' | 'history'>('calendar');
  const [proposalFormat, setProposalFormat] = useState<CalendarProposal['format']>('Pontos Corridos + Playoffs');
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [editDate, setEditDate] = useState('');
  const [editTime, setEditTime] = useState('');
  const [prizeDraft, setPrizeDraft] = useState<PrizeConfig>(championship.prizes);
  const [prizeSavedNotice, setPrizeSavedNotice] = useState(false);

  const officialMatches = matchHistory.filter((m) => m.mode === 'championship');

  const toggleSystemChoice = (sysId: RetroSystemId) => {
    const exists = championship.selectedSystems.includes(sysId);
    if (exists && championship.selectedSystems.length === 1) return;
    setChampionshipSystems(
      exists
        ? championship.selectedSystems.filter((s) => s !== sysId)
        : [...championship.selectedSystems, sysId]
    );
  };

  const handleStartOfficialMatch = () => {
    const selectedRom = roms.find((r) => championship.selectedSystems.includes(r.system)) ?? roms[0];
    if (!selectedRom) {
      navigate('library');
      return;
    }
    launchGameSession(
      {
        gameTitle: selectedRom.displayName,
        system: selectedRom.system,
        coreName: selectedRom.preferredCore,
        romId: selectedRom.id,
        isOfficialChampionship: true,
      },
      'play-with-me'
    );
  };

  return (
    <div className="space-y-6">
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8 p-6 sm:p-7 rounded-2xl bg-[#0B110E] border border-[#1A2B22] flex flex-col justify-between gap-5">
          <div className="space-y-2.5">
            <p className="text-xs font-medium text-[#39FF14]">
              Temporada Anual {championship.seasonYear} ·{' '}
              {championship.seasonStatus === 'inscricoes_abertas'
                ? 'Inscrições Abertas'
                : championship.seasonStatus === 'em_andamento'
                  ? 'Competição em Andamento'
                  : 'Temporada Encerrada'}
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-white">
              BYTEVORTEX RETRO CHAMPIONSHIP
            </h1>
            <p className="text-sm text-[#9BB3A5] leading-relaxed">
              Campeonato anual oficial de jogos retrô clássicos. Enfrente a Champion AI em partidas
              homologadas, com auditoria do ByteVortex Referee e calendário dinâmico aprovado pelo
              administrador.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={toggleChampionshipEnrollment}
              className={`px-4 py-2.5 rounded-lg text-sm font-semibold transition-colors flex items-center gap-2 whitespace-nowrap ${
                championship.isUserEnrolled
                  ? 'bg-[#122019] border border-[#39FF14] text-[#39FF14]'
                  : 'bg-[#39FF14] text-[#050807] hover:bg-[#52FF33] bv-neon-glow'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              {championship.isUserEnrolled ? 'Inscrito na Temporada' : 'Inscrever-se Agora'}
            </button>
            <button
              type="button"
              onClick={handleStartOfficialMatch}
              className="px-4 py-2.5 rounded-lg bg-[#122019] border border-[#243B2E] text-sm font-semibold text-white hover:border-[#39FF14] flex items-center gap-2 whitespace-nowrap"
            >
              <Swords className="w-4 h-4 text-[#39FF14]" />
              Disputar Partida Oficial vs Champion AI
            </button>
            <button
              type="button"
              onClick={() => navigate('ranking')}
              className="px-4 py-2.5 rounded-lg bg-[#0F1813] border border-[#1E3026] text-sm text-[#CFE2D7] hover:text-white whitespace-nowrap"
            >
              Ver Ranking Geral
            </button>
          </div>
        </div>

        <div className="lg:col-span-4 rounded-2xl overflow-hidden border border-[#1A2B22] bg-gradient-to-br from-[#0A1710] to-[#050807] relative min-h-[210px]">
          <img
            src={ASSET_IMAGES.trophyEmblem}
            alt="Troféu oficial ByteVortex Retro Championship em titânio preto e cristal verde neon"
            referrerPolicy="no-referrer"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#050807]/90 via-transparent to-transparent flex flex-col justify-end p-5">
            <p className="text-xs text-[#8CA396]">Seus pontos no campeonato</p>
            <p className="font-mono text-2xl font-bold text-[#39FF14] tabular-nums">
              {playerProfile.championshipPoints} pts
            </p>
            <p className="text-xs text-[#CFE2D7]">
              {officialMatches.length} partida(s) oficial(is) disputada(s)
            </p>
          </div>
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-[#0B110E] border border-[#192820] w-fit">
        {(
          [
            { id: 'calendar', label: 'Calendário Oficial', icon: Calendar },
            { id: 'organizer', label: 'Organizador Inteligente (Admin)', icon: Sparkles },
            { id: 'rules', label: 'Regulamento', icon: ScrollText },
            { id: 'prizes', label: 'Premiação', icon: Gift },
            { id: 'history', label: 'Resultados & Temporadas', icon: Trophy },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                activeTab === tab.id ? 'bg-[#39FF14] text-[#050807]' : 'text-[#9BB3A5] hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === 'calendar' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-white">
                Calendário Oficial — Temporada {championship.seasonYear}
              </h2>
              <p className="text-xs text-[#8CA396]">
                Datas e horários atualizáveis dinamicamente sem necessidade de reinstalar o aplicativo
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-[#8CA396]">Sistemas da temporada:</span>
              {RETRO_SYSTEMS.map((sys) => {
                const active = championship.selectedSystems.includes(sys.id);
                return (
                  <button
                    key={sys.id}
                    type="button"
                    onClick={() => toggleSystemChoice(sys.id)}
                    className={`px-2.5 py-1 rounded-md border transition-colors ${
                      active
                        ? 'bg-[#39FF14]/15 border-[#39FF14]/60 text-[#39FF14]'
                        : 'bg-[#0B110E] border-[#1B2B22] text-[#6C8577] hover:text-white'
                    }`}
                  >
                    {sys.shortName}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {championship.officialCalendar.map((ev) => {
              const isEditing = editingEventId === ev.id;
              return (
                <div key={ev.id} className="p-5 rounded-xl bg-[#0B110E] border border-[#192820] flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="font-display font-semibold text-base text-white">{ev.title}</h3>
                      <span className="font-mono text-xs text-[#39FF14] shrink-0 tabular-nums">{ev.dateIso}</span>
                    </div>
                    <p className="text-xs text-[#8CA396]">
                      Horário: <span className="font-mono text-white">{ev.timeLabel}</span> ·
                      Sistemas: {ev.systems.map((s) => SYSTEM_BY_ID[s].shortName).join(', ')}
                    </p>
                    <p className="text-xs text-[#CFE2D7]">
                      Jogos em destaque: {ev.featuredGames.join(' · ')}
                    </p>
                  </div>

                  {isEditing ? (
                    <div className="pt-3 border-t border-[#17241D] flex flex-wrap items-center gap-2">
                      <input
                        type="date"
                        value={editDate}
                        onChange={(e) => setEditDate(e.target.value)}
                        className="px-2.5 py-1.5 rounded-md bg-[#101915] border border-[#243B2E] text-xs text-white"
                      />
                      <input
                        type="text"
                        value={editTime}
                        onChange={(e) => setEditTime(e.target.value)}
                        placeholder="20:00 BRT"
                        className="w-28 px-2.5 py-1.5 rounded-md bg-[#101915] border border-[#243B2E] text-xs text-white"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (editDate && editTime) updateOfficialEventSchedule(ev.id, editDate, editTime);
                          setEditingEventId(null);
                        }}
                        className="px-3 py-1.5 rounded-md bg-[#39FF14] text-[#050807] text-xs font-semibold"
                      >
                        Salvar
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingEventId(null)}
                        className="px-2.5 py-1.5 rounded-md bg-[#121D17] text-xs text-[#9BB3A5]"
                      >
                        Cancelar
                      </button>
                    </div>
                  ) : (
                    <div className="pt-3 border-t border-[#17241D] flex items-center justify-between text-xs">
                      <span className="text-[#6C8577]">
                        Status: {ev.status === 'em_andamento' ? 'Em andamento' : ev.status === 'concluido' ? 'Concluído' : 'Agendado'}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingEventId(ev.id);
                          setEditDate(ev.dateIso);
                          setEditTime(ev.timeLabel);
                        }}
                        className="text-[#39FF14] hover:underline"
                      >
                        Atualizar data/horário
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {activeTab === 'organizer' && (
        <div className="space-y-6">
          <div className="p-6 rounded-xl bg-[#0B110E] border border-[#192820] space-y-4">
            <div>
              <h2 className="text-lg font-bold text-white">Organizador Inteligente de Temporada</h2>
              <p className="text-sm text-[#9BB3A5] mt-1">
                Propõe automaticamente datas, horários, seleção de jogos e formato de competição. O
                calendário proposto só é publicado oficialmente após aprovação explícita do administrador.
              </p>
            </div>
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label htmlFor="org-format" className="block text-xs text-[#8CA396] mb-1">
                  Formato da competição
                </label>
                <select
                  id="org-format"
                  value={proposalFormat}
                  onChange={(e) => setProposalFormat(e.target.value as CalendarProposal['format'])}
                  className="px-3 py-2 rounded-lg bg-[#101915] border border-[#22362B] text-sm text-white"
                >
                  <option value="Pontos Corridos + Playoffs">Pontos Corridos + Playoffs</option>
                  <option value="Eliminação Dupla">Eliminação Dupla</option>
                  <option value="Fase de Grupos + Final">Fase de Grupos + Final</option>
                </select>
              </div>
              <button
                type="button"
                onClick={() => generateSmartCalendarProposal(proposalFormat)}
                className="px-4 py-2 rounded-lg bg-[#39FF14] text-[#050807] font-semibold text-sm hover:bg-[#52FF33] flex items-center gap-2"
              >
                <Sparkles className="w-4 h-4" />
                Gerar Proposta de Calendário
              </button>
            </div>
          </div>

          {championship.pendingProposal && (
            <div className="p-6 rounded-xl bg-[#0F1B14] border border-[#39FF14]/55 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-[#39FF14]">Aguardando Aprovação do Administrador</p>
                  <h3 className="text-lg font-bold text-white mt-0.5">
                    Proposta Temporada {championship.pendingProposal.seasonYear} · {championship.pendingProposal.format}
                  </h3>
                  <p className="text-xs text-[#CFE2D7] mt-1">{championship.pendingProposal.rationale}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={approveAndPublishProposal}
                    className="px-4 py-2 rounded-lg bg-[#39FF14] text-[#050807] font-semibold text-xs hover:bg-[#52FF33] flex items-center gap-1.5"
                  >
                    <Check className="w-4 h-4" />
                    Aprovar e Publicar
                  </button>
                  <button
                    type="button"
                    onClick={rejectPendingProposal}
                    className="px-3.5 py-2 rounded-lg bg-[#121D17] border border-[#294032] text-xs text-red-300 hover:border-red-400 flex items-center gap-1.5"
                  >
                    <X className="w-4 h-4" />
                    Descartar
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                {championship.pendingProposal.proposedEvents.map((ev) => (
                  <div key={ev.id} className="p-3.5 rounded-lg bg-[#080E0B] border border-[#1B2F24]">
                    <p className="font-semibold text-white">{ev.title}</p>
                    <p className="font-mono text-[#39FF14] mt-1">
                      {ev.dateIso} · {ev.timeLabel}
                    </p>
                    <p className="text-[#8CA396] mt-0.5">{ev.featuredGames.join(' · ')}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="p-6 rounded-xl bg-[#0B110E] border border-[#192820] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Flag className="w-4 h-4 text-[#39FF14]" />
                Encerramento da Temporada {championship.seasonYear} &amp; Preparação {championship.seasonYear + 1}
              </h3>
              <p className="text-xs text-[#9BB3A5] mt-1">
                Arquiva os campeões atuais no histórico oficial e libera a preparação da temporada seguinte.
              </p>
            </div>
            <button
              type="button"
              onClick={closeCurrentSeasonAndPrepareNext}
              className="px-4 py-2 rounded-lg bg-[#121D17] border border-[#274032] text-xs font-semibold text-white hover:border-[#39FF14] whitespace-nowrap"
            >
              Encerrar Temporada e Preparar Próxima
            </button>
          </div>
        </div>
      )}

      {activeTab === 'rules' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {CHAMPIONSHIP_REGULATIONS.map((block) => (
            <div key={block.section} className="p-5 rounded-xl bg-[#0B110E] border border-[#192820] space-y-3">
              <h3 className="font-display font-bold text-base text-white">{block.section}</h3>
              <ul className="space-y-2 text-xs text-[#9BB3A5] leading-relaxed">
                {block.rules.map((r) => (
                  <li key={r} className="flex items-start gap-2">
                    <span className="text-[#39FF14] mt-0.5">•</span>
                    <span>{r}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'prizes' && (
        <div className="p-6 rounded-xl bg-[#0B110E] border border-[#192820] space-y-4 max-w-2xl">
          <h2 className="text-lg font-bold text-white">Premiação Configurável da Temporada</h2>
          <div className="space-y-3 text-xs">
            {(
              [
                { key: 'firstPlace', label: '1º Lugar Geral' },
                { key: 'secondPlace', label: '2º Lugar Geral' },
                { key: 'thirdPlace', label: '3º Lugar Geral' },
                { key: 'mvpAiChallenger', label: 'Destaque Desafiante vs Champion AI' },
              ] as const
            ).map((field) => (
              <div key={field.key}>
                <label className="block text-[#8CA396] mb-1">{field.label}</label>
                <input
                  type="text"
                  value={prizeDraft[field.key]}
                  onChange={(e) => setPrizeDraft((prev) => ({ ...prev, [field.key]: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg bg-[#101915] border border-[#22362B] text-sm text-white"
                />
              </div>
            ))}
          </div>
          <div className="flex items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                updateChampionshipPrizes(prizeDraft);
                setPrizeSavedNotice(true);
                setTimeout(() => setPrizeSavedNotice(false), 2500);
              }}
              className="px-4 py-2 rounded-lg bg-[#39FF14] text-[#050807] font-semibold text-xs hover:bg-[#52FF33]"
            >
              Salvar Premiação
            </button>
            {prizeSavedNotice && <span className="text-xs text-[#39FF14]">Premiação atualizada.</span>}
          </div>
        </div>
      )}

      {activeTab === 'history' && (
        <div className="space-y-6">
          <div className="space-y-3">
            <h2 className="text-lg font-bold text-white">
              Resultados Oficiais da Temporada {championship.seasonYear}
            </h2>
            {officialMatches.length === 0 ? (
              <div className="p-6 rounded-xl bg-[#0B110E] border border-[#192820] text-sm text-[#9BB3A5] flex flex-wrap items-center justify-between gap-4">
                <span>Nenhuma partida oficial registrada nesta temporada ainda.</span>
                <button
                  type="button"
                  onClick={handleStartOfficialMatch}
                  className="px-4 py-2 rounded-lg bg-[#39FF14] text-[#050807] font-semibold text-xs"
                >
                  Jogar Partida Oficial
                </button>
              </div>
            ) : (
              <div className="rounded-xl border border-[#192820] bg-[#0B110E] divide-y divide-[#142019]">
                {officialMatches.map((m) => (
                  <div key={m.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div>
                      <p className="text-sm font-semibold text-white">{m.gameTitle}</p>
                      <p className="text-[#8CA396]">
                        {new Date(m.playedAt).toLocaleString('pt-BR')} · vs {m.opponentLabel}
                      </p>
                    </div>
                    <div className="font-mono text-right tabular-nums">
                      <p className={m.result === 'win' ? 'text-[#39FF14]' : 'text-amber-400'}>
                        {m.result === 'win' ? 'Vitória' : m.result === 'loss' ? 'Derrota' : 'Empate'} · {m.playerScore} × {m.opponentScore}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-3">
            <h2 className="text-lg font-bold text-white">Histórico de Temporadas Encerradas</h2>
            {championship.seasonArchive.length === 0 ? (
              <p className="text-xs text-[#8CA396]">
                A temporada {championship.seasonYear} é a temporada inaugural em vigor.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {championship.seasonArchive.map((arc) => (
                  <div key={arc.closedAt} className="p-4 rounded-xl bg-[#0B110E] border border-[#192820] text-xs space-y-1">
                    <p className="text-sm font-bold text-[#39FF14]">Temporada {arc.year}</p>
                    <p className="text-white">Campeão Humano: {arc.championHuman}</p>
                    <p className="text-[#CFE2D7]">Campeã IA: {arc.championAi}</p>
                    <p className="text-[#6C8577]">
                      {arc.totalMatches} partida(s) oficial(is) · Encerrada em {new Date(arc.closedAt).toLocaleDateString('pt-BR')}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
