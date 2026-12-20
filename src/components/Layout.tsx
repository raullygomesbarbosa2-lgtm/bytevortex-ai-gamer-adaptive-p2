import React, { useState } from 'react';
import {
  Award,
  Bell,
  Brain,
  Cpu,
  FlaskConical,
  Gamepad2,
  Home,
  Joystick,
  Library,
  Menu,
  Scale,
  Settings,
  ShieldCheck,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { PageId } from '../types/bytevortex';
import { useByteVortex } from '../context/ByteVortexContext';
import { PWAInstallButton } from './PWAInstallButton';

interface NavGroup {
  label: string;
  items: { id: PageId; label: string; icon: React.ComponentType<{ className?: string }> }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Plataforma',
    items: [
      { id: 'home', label: 'Início', icon: Home },
      { id: 'library', label: 'Biblioteca', icon: Library },
      { id: 'arcade', label: 'Arcade', icon: Joystick },
      { id: 'rom-checker', label: 'ROM Checker', icon: ShieldCheck },
    ],
  },
  {
    label: 'Jogar & Inteligência Artificial',
    items: [
      { id: 'play-with-me', label: 'Jogar Comigo', icon: Users },
      { id: 'play-solo', label: 'Jogar Sozinho', icon: Gamepad2 },
      { id: 'champion-ai', label: 'Champion AI', icon: Brain },
      { id: 'training-lab', label: 'Laboratório de Treinamento', icon: FlaskConical },
    ],
  },
  {
    label: 'Competições & Conta',
    items: [
      { id: 'championship', label: 'Campeonatos', icon: Trophy },
      { id: 'referee', label: 'Juiz Virtual', icon: Scale },
      { id: 'ranking', label: 'Ranking', icon: Award },
      { id: 'notifications', label: 'Notificações', icon: Bell },
      { id: 'settings', label: 'Configurações', icon: Settings },
    ],
  },
];

const PAGE_TITLES: Record<PageId, string> = {
  home: 'Início',
  library: 'Biblioteca Pessoal de ROMs',
  arcade: 'Sistema Arcade ByteVortex',
  'play-with-me': 'Jogar Comigo · Partner AI',
  'play-solo': 'Jogar Sozinho · ROMs Pessoais',
  'champion-ai': 'ByteVortex Champion AI',
  'training-lab': 'Laboratório de Treinamento',
  'rom-checker': 'ByteVortex ROM Checker',
  championship: 'ByteVortex Retro Championship',
  referee: 'Juiz Virtual · ByteVortex Referee',
  ranking: 'Perfil e Ranking',
  notifications: 'Central de Notificações',
  settings: 'Configurações & Android SDK',
};

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentPage, navigate, unreadNotificationsCount, roms } = useByteVortex();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleSelectPage = (id: PageId) => {
    navigate(id);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#050807] text-[#ECF3EE] flex">
      <aside className="hidden lg:flex lg:flex-col w-64 shrink-0 border-r border-[#17241D] bg-[#080D0B] sticky top-0 h-screen">
        <div className="h-16 px-5 flex items-center gap-3 border-b border-[#17241D]">
          <button
            type="button"
            onClick={() => handleSelectPage('home')}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0"
          >
            <span className="w-8 h-8 rounded-lg bg-[#39FF14]/15 border border-[#39FF14]/45 flex items-center justify-center text-[#39FF14]">
              <Cpu className="w-4 h-4" />
            </span>
            <span className="font-display font-bold text-lg tracking-tight text-white">
              Byte<span className="text-[#39FF14]">Vortex</span>
            </span>
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6" aria-label="Navegação principal">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              <p className="px-3 mb-2 text-xs font-medium text-[#6C8577]">{group.label}</p>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = currentPage === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectPage(item.id)}
                      className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#39FF14]/12 text-[#39FF14] bv-neon-border-glow'
                          : 'text-[#A6BDB0] hover:text-white hover:bg-[#101A15]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 truncate">
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.id === 'notifications' && unreadNotificationsCount > 0 && (
                        <span className="font-mono text-xs tabular-nums text-[#39FF14]">
                          {unreadNotificationsCount}
                        </span>
                      )}
                      {item.id === 'library' && roms.length > 0 && (
                        <span className="font-mono text-xs tabular-nums text-[#8CA396]">
                          {roms.length}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="px-5 py-3.5 border-t border-[#17241D] text-xs text-[#6C8577]">
          7 sistemas retrô clássicos
        </div>
      </aside>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/75"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-[#080D0B] border-r border-[#17241D] h-full flex flex-col">
            <div className="h-14 px-4 flex items-center justify-between border-b border-[#17241D]">
              <span className="font-display font-bold text-lg text-white">
                Byte<span className="text-[#39FF14]">Vortex</span>
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 rounded-lg text-[#A6BDB0] hover:text-white hover:bg-[#101A15]"
                aria-label="Fechar menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
              {NAV_GROUPS.map((group) => (
                <div key={group.label}>
                  <p className="px-3 mb-1.5 text-xs font-medium text-[#6C8577]">{group.label}</p>
                  <div className="space-y-0.5">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const active = currentPage === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleSelectPage(item.id)}
                          className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                            active
                              ? 'bg-[#39FF14]/12 text-[#39FF14]'
                              : 'text-[#A6BDB0] hover:text-white hover:bg-[#101A15]'
                          }`}
                        >
                          <span className="flex items-center gap-2.5 truncate">
                            <Icon className="w-4 h-4 shrink-0" />
                            <span className="truncate">{item.label}</span>
                          </span>
                          {item.id === 'notifications' && unreadNotificationsCount > 0 && (
                            <span className="font-mono text-xs tabular-nums text-[#39FF14]">
                              {unreadNotificationsCount}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </nav>
          </aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 sticky top-0 z-30 bg-[#050807]/90 backdrop-blur-md border-b border-[#17241D] px-4 lg:px-8 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg text-[#A6BDB0] hover:text-white hover:bg-[#101A15]"
              aria-label="Abrir navegação"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="font-display font-semibold text-base lg:text-lg text-white truncate">
              {PAGE_TITLES[currentPage]}
            </span>
          </div>

          <nav className="hidden xl:flex items-center gap-6 text-sm font-medium text-[#9BB3A5]">
            <button
              type="button"
              onClick={() => handleSelectPage('library')}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 ${
                currentPage === 'library' ? 'text-[#39FF14]' : ''
              }`}
            >
              Biblioteca
            </button>
            <button
              type="button"
              onClick={() => handleSelectPage('arcade')}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 ${
                currentPage === 'arcade' ? 'text-[#39FF14]' : ''
              }`}
            >
              Arcade
            </button>
            <button
              type="button"
              onClick={() => handleSelectPage('rom-checker')}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 ${
                currentPage === 'rom-checker' ? 'text-[#39FF14]' : ''
              }`}
            >
              ROM Checker
            </button>
            <button
              type="button"
              onClick={() => handleSelectPage('championship')}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 ${
                currentPage === 'championship' ? 'text-[#39FF14]' : ''
              }`}
            >
              Campeonatos
            </button>
          </nav>

          <div className="shrink-0 flex items-center gap-2">
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={() => handleSelectPage(currentPage === 'library' ? 'settings' : 'library')}
              className="px-4 py-2 rounded-lg bg-[#39FF14] text-[#050807] font-semibold text-sm hover:bg-[#52FF33] transition-colors whitespace-nowrap shrink-0 bv-neon-glow"
            >
              {currentPage === 'library' ? 'Android SDK' : 'Ler ROMs'}
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
};
