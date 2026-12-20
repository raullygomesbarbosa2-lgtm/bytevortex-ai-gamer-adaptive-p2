import React from 'react';
import {
  ArrowRight,
  Brain,
  FolderPlus,
  Gamepad2,
  Joystick,
  Scale,
  ShieldCheck,
  Trophy,
  Users,
} from 'lucide-react';
import { ASSET_IMAGES, RETRO_SYSTEMS } from '../data/systems';
import { useByteVortex } from '../context/ByteVortexContext';

export const HomePage: React.FC = () => {
  const { navigate, roms, aiMemory, playerProfile, championship, refereeReports, matchHistory } =
    useByteVortex();

  const nextEvent = championship.officialCalendar[0];

  return (
    <div className="space-y-8">
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 p-6 sm:p-8 rounded-2xl bg-[#0B110E] border border-[#1A2B22] flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <p className="text-xs font-medium text-[#39FF14]">
              Zero jogos de exemplo · Leitura de ROMs reais · Módulo Android SDK sem WebView
            </p>
            <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-bold leading-[1.12] tracking-tight text-white">
              ByteVortex AI Gamer
            </h1>
            <p className="text-base text-[#9EB5A8] max-w-2xl leading-relaxed">
              Conecte sua pasta Downloads / ROMs para listar e verificar todos os seus jogos reais
              (CRC32, SHA-1, ZIP e BIOS) e exporte o módulo nativo Kotlin/Jetpack Compose para ler
              ROMs no Android sem usar WebView.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate('library')}
              className="px-5 py-2.5 rounded-lg bg-[#39FF14] text-[#050807] font-semibold text-sm hover:bg-[#52FF33] transition-colors flex items-center gap-2 whitespace-nowrap bv-neon-glow"
            >
              <FolderPlus className="w-4 h-4" />
              Ler Pasta Downloads / ROMs
            </button>
            <button
              type="button"
              onClick={() => navigate('settings')}
              className="px-5 py-2.5 rounded-lg bg-[#111C16] border border-[#243B2E] text-white font-medium text-sm hover:border-[#39FF14]/60 transition-colors flex items-center gap-2 whitespace-nowrap"
            >
              <Gamepad2 className="w-4 h-4 text-[#39FF14]" />
              Código Android SDK (Sem WebView)
            </button>
            <button
              type="button"
              onClick={() => navigate('rom-checker')}
              className="px-5 py-2.5 rounded-lg bg-[#111C16] border border-[#243B2E] text-white font-medium text-sm hover:border-[#39FF14]/60 transition-colors flex items-center gap-2 whitespace-nowrap"
            >
              <Users className="w-4 h-4 text-[#39FF14]" />
              ROM Checker
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 relative rounded-2xl overflow-hidden border border-[#1A2B22] bg-gradient-to-br from-[#0A1710] to-[#050807] min-h-[240px]">
          <img
            src={ASSET_IMAGES.heroArena}
            alt="Console e bancada arcade ByteVortex em preto fosco e luz verde neon"
            referrerPolicy="no-referrer"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
            className="w-full h-full object-cover lg:h-full"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#050807]/90 via-[#050807]/30 to-transparent flex flex-col justify-end p-6">
            <p className="text-xs text-[#39FF14] font-medium">
              Próxima etapa · ByteVortex Retro Championship {championship.seasonYear}
            </p>
            <p className="text-lg font-display font-semibold text-white mt-1">
              {nextEvent ? nextEvent.title : 'Temporada em preparação'}
            </p>
            <p className="text-xs font-mono text-[#CFE2D7] mt-1 tabular-nums">
              {nextEvent ? `${nextEvent.dateIso} · ${nextEvent.timeLabel}` : 'Aguardando calendário'}
            </p>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-xl bg-[#0B110E] border border-[#192820]">
          <p className="text-xs text-[#8CA396]">ROMs na Biblioteca Pessoal</p>
          <p className="font-mono text-2xl font-bold text-white tabular-nums mt-1.5">{roms.length}</p>
          <p className="text-xs text-[#6C8577] mt-1">
            {roms.length === 0 ? 'Nenhum jogo fictício pré-carregado' : 'Armazenamento local ativo'}
          </p>
        </div>

        <div className="p-5 rounded-xl bg-[#0B110E] border border-[#192820]">
          <p className="text-xs text-[#8CA396]">Episódios Treinados (IA)</p>
          <p className="font-mono text-2xl font-bold text-[#39FF14] tabular-nums mt-1.5">
            {aiMemory.totalEpisodes}
          </p>
          <p className="text-xs text-[#6C8577] mt-1">
            {Object.keys(aiMemory.qTable).length} estados aprendidos na Q-Table
          </p>
        </div>

        <div className="p-5 rounded-xl bg-[#0B110E] border border-[#192820]">
          <p className="text-xs text-[#8CA396]">Desempenho · {playerProfile.displayName}</p>
          <p className="font-mono text-2xl font-bold text-white tabular-nums mt-1.5">
            {playerProfile.wins}V / {playerProfile.losses}D
          </p>
          <p className="text-xs text-[#6C8577] mt-1">
            {playerProfile.points + playerProfile.championshipPoints} pontos acumulados
          </p>
        </div>

        <div className="p-5 rounded-xl bg-[#0B110E] border border-[#192820]">
          <p className="text-xs text-[#8CA396]">Auditorias do Juiz Virtual</p>
          <p className="font-mono text-2xl font-bold text-white tabular-nums mt-1.5">
            {refereeReports.length}
          </p>
          <p className="text-xs text-[#6C8577] mt-1">
            {matchHistory.length} partida(s) no histórico local
          </p>
        </div>
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="text-xl font-bold text-white">Módulos da Plataforma</h2>
          <p className="text-sm text-[#8CA396] mt-0.5">
            Arquitetura modular pronta para emulação clássica, verificação de ROMs e competições
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              page: 'arcade' as const,
              icon: Joystick,
              title: 'Sistema Arcade Próprio',
              meta: '7 núcleos · Neo Geo prioritário',
              desc: 'Interface nativa ByteVortex sem expor RetroArch, com FinalBurn Neo e família MAME.',
            },
            {
              page: 'rom-checker' as const,
              icon: ShieldCheck,
              title: 'ByteVortex ROM Checker',
              meta: 'CRC32 · SHA-1 · ZIP · BIOS',
              desc: 'Diagnóstico somente leitura com foco em KOF 2002 Magic Plus II, KOF 2002 e Metal Slug 3.',
            },
            {
              page: 'champion-ai' as const,
              icon: Brain,
              title: 'Champion AI & Laboratório',
              meta: '5 módulos · 3 personalidades',
              desc: 'GameVision, GameBrain, GameController, GameMemory e GameTraining com reforço local.',
            },
            {
              page: 'championship' as const,
              icon: Trophy,
              title: 'Retro Championship',
              meta: `Temporada ${championship.seasonYear} · Juiz Virtual`,
              desc: 'Organizador inteligente com aprovação do admin, calendário dinâmico e ranking separado.',
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.page}
                type="button"
                onClick={() => navigate(card.page)}
                className="text-left p-5 rounded-xl bg-[#0B110E] border border-[#192820] hover:border-[#39FF14]/50 transition-colors flex flex-col justify-between gap-4 group"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <Icon className="w-5 h-5 text-[#39FF14]" />
                    <ArrowRight className="w-4 h-4 text-[#6C8577] group-hover:text-[#39FF14] transition-transform group-hover:translate-x-0.5" />
                  </div>
                  <h3 className="font-display font-semibold text-base text-white">{card.title}</h3>
                  <p className="text-xs text-[#6C8577]">{card.meta}</p>
                  <p className="text-xs text-[#9EB5A8] leading-relaxed">{card.desc}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold text-white">7 Sistemas Retrô Suportados</h2>
            <p className="text-sm text-[#8CA396] mt-0.5">
              Especialização exclusiva em videogames retrô clássicos — arquitetura limpa e otimizada
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('referee')}
            className="text-xs font-medium text-[#39FF14] hover:underline flex items-center gap-1.5 self-start sm:self-auto"
          >
            <Scale className="w-3.5 h-3.5" />
            Abrir ByteVortex Referee
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {RETRO_SYSTEMS.map((sys) => {
            const count = roms.filter((r) => r.system === sys.id).length;
            return (
              <div
                key={sys.id}
                className="p-4 rounded-xl bg-[#0B110E] border border-[#192820] flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-display font-semibold text-sm text-white">{sys.name}</h3>
                    <span className="font-mono text-xs text-[#8CA396] tabular-nums">
                      {sys.releaseYear}
                    </span>
                  </div>
                  <p className="text-xs text-[#6C8577] mt-1">
                    {sys.manufacturer} · {sys.extensions.join(' ')}
                  </p>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-[#15221B] text-xs">
                  <span className="text-[#8CA396] truncate">{sys.defaultCore}</span>
                  <span className="font-mono text-[#39FF14] tabular-nums shrink-0 ml-2">
                    {count} ROM{count === 1 ? '' : 's'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
