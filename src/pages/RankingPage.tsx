import React, { useState } from 'react';
import { Award, Brain, Edit3, Save, User } from 'lucide-react';
import { RETRO_SYSTEMS, SYSTEM_BY_ID } from '../data/systems';
import { RetroSystemId } from '../types/bytevortex';
import { useByteVortex } from '../context/ByteVortexContext';

export const RankingPage: React.FC = () => {
  const { playerProfile, updatePlayerProfile, humanRankings, aiRankings, roms, matchHistory } =
    useByteVortex();

  const [tab, setTab] = useState<'human' | 'champion_ai'>('human');
  const [editingProfile, setEditingProfile] = useState(false);
  const [nameDraft, setNameDraft] = useState(playerProfile.displayName);
  const [tagDraft, setTagDraft] = useState(playerProfile.gamerTag);
  const [favSysDraft, setFavSysDraft] = useState<RetroSystemId>(playerProfile.favoriteSystem);

  const favoriteGames = roms.filter((r) => r.favorite);
  const activeList = tab === 'human' ? humanRankings : aiRankings;
  const userRankPos = humanRankings.findIndex((r) => r.isCurrentUser) + 1;

  const saveProfile = () => {
    updatePlayerProfile({
      displayName: nameDraft.trim() || 'Jogador ByteVortex',
      gamerTag: tagDraft.trim().toUpperCase().slice(0, 8) || 'BVX-01',
      favoriteSystem: favSysDraft,
    });
    setEditingProfile(false);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-white">Perfil do Jogador e Ranking</h1>
        <p className="text-sm text-[#9BB3A5] mt-1">
          Estatísticas individuais, jogos favoritos e classificação oficial separada entre
          Jogadores Humanos e instâncias da Champion AI.
        </p>
      </div>

      <section className="p-6 rounded-2xl bg-[#0B110E] border border-[#192820] space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-13 h-13 rounded-xl bg-[#39FF14]/15 border border-[#39FF14]/45 flex items-center justify-center text-[#39FF14]">
              <User className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-mono text-[#39FF14]">
                TAG {playerProfile.gamerTag} · #{userRankPos} no Ranking Humano
              </p>
              <h2 className="text-xl font-bold text-white">{playerProfile.displayName}</h2>
              <p className="text-xs text-[#8CA396]">
                Sistema favorito: {SYSTEM_BY_ID[playerProfile.favoriteSystem].name}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setEditingProfile((v) => !v)}
            className="px-3.5 py-2 rounded-lg bg-[#121D17] border border-[#243B2E] text-xs font-medium text-white hover:border-[#39FF14] flex items-center gap-1.5 self-start sm:self-auto"
          >
            <Edit3 className="w-3.5 h-3.5 text-[#39FF14]" />
            {editingProfile ? 'Fechar Edição' : 'Editar Perfil'}
          </button>
        </div>

        {editingProfile && (
          <div className="p-4 rounded-xl bg-[#080D0B] border border-[#1B2D23] grid grid-cols-1 sm:grid-cols-4 gap-3 items-end text-xs">
            <div>
              <label className="block text-[#8CA396] mb-1">Nome do jogador</label>
              <input
                type="text"
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#101915] border border-[#22362B] text-white"
              />
            </div>
            <div>
              <label className="block text-[#8CA396] mb-1">Tag Competitiva</label>
              <input
                type="text"
                value={tagDraft}
                onChange={(e) => setTagDraft(e.target.value)}
                maxLength={8}
                className="w-full px-3 py-2 rounded-lg bg-[#101915] border border-[#22362B] font-mono text-white"
              />
            </div>
            <div>
              <label className="block text-[#8CA396] mb-1">Sistema Favorito</label>
              <select
                value={favSysDraft}
                onChange={(e) => setFavSysDraft(e.target.value as RetroSystemId)}
                className="w-full px-3 py-2 rounded-lg bg-[#101915] border border-[#22362B] text-white"
              >
                {RETRO_SYSTEMS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={saveProfile}
              className="py-2 px-4 rounded-lg bg-[#39FF14] text-[#050807] font-semibold flex items-center justify-center gap-1.5"
            >
              <Save className="w-3.5 h-3.5" />
              Salvar Perfil
            </button>
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-[#17241D] text-xs">
          <div>
            <p className="text-[#6C8577]">Vitórias / Derrotas</p>
            <p className="font-mono text-xl font-bold text-white tabular-nums mt-0.5">
              {playerProfile.wins}V · {playerProfile.losses}D
            </p>
          </div>
          <div>
            <p className="text-[#6C8577]">Pontuação Total</p>
            <p className="font-mono text-xl font-bold text-[#39FF14] tabular-nums mt-0.5">
              {playerProfile.points + playerProfile.championshipPoints}
            </p>
          </div>
          <div>
            <p className="text-[#6C8577]">Pontos no Campeonato</p>
            <p className="font-mono text-xl font-bold text-white tabular-nums mt-0.5">
              {playerProfile.championshipPoints}
            </p>
          </div>
          <div>
            <p className="text-[#6C8577]">Jogos Favoritos</p>
            <p className="font-mono text-xl font-bold text-white tabular-nums mt-0.5">
              {favoriteGames.length}
            </p>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[#0B110E] border border-[#192820]">
            <button
              type="button"
              onClick={() => setTab('human')}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 ${
                tab === 'human' ? 'bg-[#39FF14] text-[#050807]' : 'text-[#9BB3A5] hover:text-white'
              }`}
            >
              <Award className="w-3.5 h-3.5" />
              Ranking de Jogadores Humanos
            </button>
            <button
              type="button"
              onClick={() => setTab('champion_ai')}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 ${
                tab === 'champion_ai' ? 'bg-[#39FF14] text-[#050807]' : 'text-[#9BB3A5] hover:text-white'
              }`}
            >
              <Brain className="w-3.5 h-3.5" />
              Ranking Champion AI
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-[#192820] bg-[#0B110E] overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[660px]">
            <thead>
              <tr className="border-b border-[#192820] text-[#6C8577]">
                <th className="py-3 px-4 w-16">Pos.</th>
                <th className="py-3 px-4">Competidor</th>
                <th className="py-3 px-4">Sistema Principal</th>
                <th className="py-3 px-4 text-right">Vitórias / Derrotas</th>
                <th className="py-3 px-4 text-right">Aproveitamento</th>
                <th className="py-3 px-4 text-right">Pontuação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#142019]">
              {activeList.map((entry, idx) => (
                <tr key={entry.id} className={entry.isCurrentUser ? 'bg-[#39FF14]/8' : 'hover:bg-[#101915]/60'}>
                  <td className="py-3 px-4 font-mono font-bold text-[#39FF14] tabular-nums">#{idx + 1}</td>
                  <td className="py-3 px-4">
                    <p className="font-semibold text-white">
                      {entry.name}
                      {entry.isCurrentUser ? ' (Você)' : ''}
                    </p>
                    <p className="font-mono text-[11px] text-[#6C8577]">
                      {entry.tag}
                      {entry.trainedEpisodes !== undefined ? ` · ${entry.trainedEpisodes} episódios treinados` : ''}
                    </p>
                  </td>
                  <td className="py-3 px-4 text-[#CFE2D7]">{SYSTEM_BY_ID[entry.preferredSystem].shortName}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-[#CFE2D7]">
                    {entry.wins}V / {entry.losses}D
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-[#9BB3A5]">{entry.winRate}%</td>
                  <td className="py-3 px-4 text-right font-mono font-bold tabular-nums text-white">{entry.points}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold text-white">Histórico Completo de Partidas</h2>
        {matchHistory.length === 0 ? (
          <p className="text-sm text-[#8CA396]">Nenhuma partida concluída até o momento.</p>
        ) : (
          <div className="rounded-xl border border-[#192820] bg-[#0B110E] divide-y divide-[#142019] text-xs">
            {matchHistory.slice(0, 10).map((m) => (
              <div key={m.id} className="px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-white">{m.gameTitle}</p>
                  <p className="text-[#8CA396]">
                    {SYSTEM_BY_ID[m.system].shortName} · vs {m.opponentLabel} · {new Date(m.playedAt).toLocaleString('pt-BR')}
                  </p>
                </div>
                <span className="font-mono tabular-nums text-white">
                  {m.playerScore} × {m.opponentScore}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
