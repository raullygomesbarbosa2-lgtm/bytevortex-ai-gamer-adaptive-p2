import React, { useEffect, useState } from 'react';
import { Bell, BellRing, CheckCheck, Clock, Trash2 } from 'lucide-react';
import { NotificationPreferences } from '../types/bytevortex';
import { useByteVortex } from '../context/ByteVortexContext';

const CATEGORY_META: {
  key: keyof NotificationPreferences['categories'];
  label: string;
  desc: string;
}[] = [
  { key: 'registrationOpen', label: 'Abertura das inscrições', desc: 'Aviso imediato quando novas inscrições anuais forem liberadas' },
  { key: 'calendarPublished', label: 'Divulgação do calendário anual', desc: 'Alerta quando o administrador aprovar e publicar novas datas' },
  { key: 'officialDate', label: 'Data oficial do campeonato', desc: 'Lembretes confirmados sobre datas oficiais da temporada' },
  { key: 'countdown', label: 'Contagem regressiva', desc: 'Avisos automáticos antes das etapas oficiais' },
  { key: 'competitionStart', label: 'Início das competições', desc: 'Notificação no momento da abertura das rodadas' },
  { key: 'matchSchedules', label: 'Horários das partidas', desc: 'Atualizações dinâmicas de horários sem reinstalar o app' },
  { key: 'results', label: 'Resultados', desc: 'Confirmação de placares homologados pelo ByteVortex Referee' },
  { key: 'standings', label: 'Classificações', desc: 'Mudanças de posição no Ranking Humano e Ranking Champion AI' },
  { key: 'nextSeason', label: 'Próxima temporada', desc: 'Comunicados de encerramento anual e preparação da temporada seguinte' },
];

export const NotificationsPage: React.FC = () => {
  const {
    notifications,
    notificationPrefs,
    requestNotificationPermission,
    toggleNotificationCategory,
    pushNotification,
    markAllNotificationsRead,
    clearNotifications,
    championship,
  } = useByteVortex();

  const [countdownLabel, setCountdownLabel] = useState('--');
  const nextScheduled =
    championship.officialCalendar.find((e) => e.status !== 'concluido') ??
    championship.officialCalendar[0];

  useEffect(() => {
    const updateCountdown = () => {
      if (!nextScheduled) {
        setCountdownLabel('Sem evento agendado');
        return;
      }
      const target = new Date(`${nextScheduled.dateIso}T20:00:00-03:00`).getTime();
      const diff = target - Date.now();
      if (diff <= 0) {
        setCountdownLabel('Evento em andamento');
        return;
      }
      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
      const mins = Math.floor((diff / (1000 * 60)) % 60);
      setCountdownLabel(`${days}d ${String(hours).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m`);
    };
    updateCountdown();
    const timer = setInterval(updateCountdown, 30000);
    return () => clearInterval(timer);
  }, [nextScheduled]);

  const permissionText =
    notificationPrefs.permissionStatus === 'granted'
      ? 'Autorização concedida'
      : notificationPrefs.permissionStatus === 'denied'
        ? 'Bloqueada pelo navegador/sistema'
        : notificationPrefs.permissionStatus === 'unsupported'
          ? 'Notificações nativas indisponíveis (usando caixa local)'
          : 'Aguardando autorização do usuário';

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">Notificações Automáticas</h1>
          <p className="text-sm text-[#9BB3A5] mt-1">
            Sistema de avisos locais ativo com arquitetura preparada para notificações remotas
            (FCM Android) e atualização dinâmica de calendário sem reinstalação.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void requestNotificationPermission()}
            className="px-4 py-2 rounded-lg bg-[#39FF14] text-[#050807] font-semibold text-xs hover:bg-[#52FF33] flex items-center gap-1.5 bv-neon-glow"
          >
            <BellRing className="w-4 h-4" />
            Autorizar Notificações
          </button>
          <button
            type="button"
            onClick={() =>
              pushNotification(
                'countdown',
                `Contagem regressiva · ${nextScheduled?.title ?? 'Campeonato'}`,
                `Faltam ${countdownLabel} para a próxima etapa oficial do ByteVortex Retro Championship.`
              )
            }
            className="px-3.5 py-2 rounded-lg bg-[#121D17] border border-[#243B2E] text-xs font-medium text-white hover:border-[#39FF14]"
          >
            Disparar Aviso de Teste
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-5 rounded-xl bg-[#0B110E] border border-[#192820] flex items-center justify-between gap-4">
          <div>
            <p className="text-xs text-[#8CA396]">Próxima etapa do calendário oficial</p>
            <p className="text-sm font-semibold text-white mt-0.5">
              {nextScheduled ? nextScheduled.title : 'Nenhuma etapa agendada'}
            </p>
            <p className="font-mono text-xs text-[#6C8577] mt-0.5">
              {nextScheduled ? `${nextScheduled.dateIso} · ${nextScheduled.timeLabel}` : '--'}
            </p>
          </div>
          <div className="text-right shrink-0">
            <p className="text-xs text-[#8CA396] flex items-center justify-end gap-1">
              <Clock className="w-3.5 h-3.5 text-[#39FF14]" />
              Contagem
            </p>
            <p className="font-mono text-lg font-bold text-[#39FF14] tabular-nums mt-0.5">
              {countdownLabel}
            </p>
          </div>
        </div>

        <div className="p-5 rounded-xl bg-[#0B110E] border border-[#192820] flex items-center justify-between gap-4">
          <div>
            <p className="text-xs text-[#8CA396]">Permissão do Sistema (Android / Web)</p>
            <p className="text-sm font-semibold text-white mt-0.5">{permissionText}</p>
            <p className="text-xs text-[#6C8577] mt-0.5">Canal local ativo · Canal remoto preparado para FCM</p>
          </div>
          <Bell className="w-6 h-6 text-[#39FF14] shrink-0" />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 p-6 rounded-xl bg-[#0B110E] border border-[#192820] space-y-3">
          <h2 className="text-base font-bold text-white">Tipos de Avisos Ativos</h2>
          <div className="divide-y divide-[#142019]">
            {CATEGORY_META.map((cat) => {
              const enabled = notificationPrefs.categories[cat.key];
              return (
                <div key={cat.key} className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium text-white">{cat.label}</p>
                    <p className="text-xs text-[#8CA396]">{cat.desc}</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={enabled}
                    onClick={() => toggleNotificationCategory(cat.key)}
                    className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 ${
                      enabled ? 'bg-[#39FF14]' : 'bg-[#1D2D24]'
                    }`}
                  >
                    <span
                      className={`block w-5 h-5 rounded-full bg-[#050807] transition-transform ${
                        enabled ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-6 p-6 rounded-xl bg-[#0B110E] border border-[#192820] space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-white">Caixa de Avisos ({notifications.length})</h2>
            <div className="flex items-center gap-2 text-xs">
              <button
                type="button"
                onClick={markAllNotificationsRead}
                className="text-[#39FF14] hover:underline flex items-center gap-1"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                Marcar lidas
              </button>
              <button
                type="button"
                onClick={clearNotifications}
                className="text-[#8CA396] hover:text-red-400 flex items-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Limpar
              </button>
            </div>
          </div>

          {notifications.length === 0 ? (
            <p className="text-sm text-[#8CA396] py-6 text-center">Nenhuma notificação na caixa de entrada.</p>
          ) : (
            <div className="space-y-2.5 max-h-[480px] overflow-y-auto">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className={`p-4 rounded-xl border text-xs space-y-1 ${
                    n.read ? 'bg-[#080D0B] border-[#16231C]' : 'bg-[#0F1B14] border-[#2C4D3A]'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-sm font-semibold text-white">{n.title}</p>
                    <span className="font-mono text-[11px] text-[#6C8577] shrink-0">
                      {new Date(n.createdAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <p className="text-[#9BB3A5] leading-relaxed">{n.body}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
