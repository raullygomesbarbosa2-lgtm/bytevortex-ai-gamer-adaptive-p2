import React, { useState } from 'react';
import { Bluetooth, BluetoothConnected, Gamepad2, Layers, RotateCcw, Volume2 } from 'lucide-react';
import { AndroidSdkPanel } from '../components/AndroidSdkPanel';
import { GamepadButton } from '../types/bytevortex';
import { useByteVortex } from '../context/ByteVortexContext';
import { useBluetoothGamepad } from '../hooks/useBluetoothGamepad';

const BUTTON_LABELS: { id: GamepadButton; label: string }[] = [
  { id: 'UP', label: 'Direcional Cima / Pular' },
  { id: 'DOWN', label: 'Direcional Baixo / Defesa' },
  { id: 'LEFT', label: 'Direcional Esquerda' },
  { id: 'RIGHT', label: 'Direcional Direita' },
  { id: 'A', label: 'Botão A (Golpe Rápido)' },
  { id: 'B', label: 'Botão B (Defesa)' },
  { id: 'X', label: 'Botão X (Golpe Pesado)' },
  { id: 'Y', label: 'Botão Y (Especial)' },
  { id: 'L', label: 'Gatilho L (Escudo)' },
  { id: 'R', label: 'Gatilho R (Contra-Ataque)' },
  { id: 'START', label: 'START (Pausa)' },
];

export const SettingsPage: React.FC = () => {
  const { controlConfig, updateControlConfig, resetControlConfig } = useByteVortex();
  const [capturingButton, setCapturingButton] = useState<GamepadButton | null>(null);
  const { gamepads, isConnected, lastButtonLabel, refreshList } = useBluetoothGamepad({
    enabled: true,
  });

  const handleCaptureKey = (btn: GamepadButton) => {
    setCapturingButton(btn);
    const listener = (e: KeyboardEvent) => {
      e.preventDefault();
      updateControlConfig({ keyMap: { ...controlConfig.keyMap, [btn]: e.code } });
      setCapturingButton(null);
      window.removeEventListener('keydown', listener);
    };
    window.addEventListener('keydown', listener);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">
            Configurações &amp; Acesso Android SDK
          </h1>
          <p className="text-sm text-[#9BB3A5] mt-1">
            Exporte o módulo Android nativo sem WebView e personalize controles, velocidade da IA e
            preferências de exibição.
          </p>
        </div>

        <button
          type="button"
          onClick={resetControlConfig}
          className="px-3.5 py-2 rounded-lg bg-[#0F1813] border border-[#22362B] text-xs font-medium text-white hover:border-[#39FF14] flex items-center gap-1.5 self-start md:self-auto"
        >
          <RotateCcw className="w-3.5 h-3.5 text-[#39FF14]" />
          Restaurar Padrões
        </button>
      </div>

      <section className="p-5 sm:p-6 rounded-xl bg-[#0B110E] border border-[#1E3327] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            {isConnected ? (
              <BluetoothConnected className="w-4 h-4 text-[#39FF14]" />
            ) : (
              <Bluetooth className="w-4 h-4 text-[#39FF14]" />
            )}
            Controles Bluetooth &amp; USB (Universal)
          </h2>
          <p className="text-xs text-[#9BB3A5]">
            Compatível com qualquer controle Bluetooth pareado no aparelho (Xbox, DualShock 4,
            DualSense, 8BitDo, GameSir, iPega, Switch Pro ou HID genérico). Aperte qualquer botão
            para ativar.
          </p>
          {isConnected ? (
            <div className="pt-1.5 flex flex-wrap items-center gap-2 text-xs">
              {gamepads.map((gp) => (
                <span
                  key={`${gp.index}-${gp.id}`}
                  className="px-2.5 py-1 rounded-lg bg-[#102517] border border-[#39FF14]/50 text-[#39FF14] font-mono text-[11px]"
                >
                  P{gp.index + 1}: {gp.shortName} ({gp.mapping})
                </span>
              ))}
              {lastButtonLabel && (
                <span className="text-[#CFE2D7] font-mono text-[11px]">
                  Último botão: {lastButtonLabel}
                </span>
              )}
            </div>
          ) : (
            <p className="pt-1 font-mono text-[11px] text-[#6C8577]">
              Nenhum controle detectado ainda.
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={refreshList}
          className="px-3.5 py-2 rounded-lg bg-[#121D17] border border-[#243B2E] text-xs font-medium text-white hover:border-[#39FF14] self-start sm:self-center whitespace-nowrap"
        >
          Verificar Controles
        </button>
      </section>

      <AndroidSdkPanel />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 p-6 rounded-xl bg-[#0B110E] border border-[#192820] space-y-4">
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Gamepad2 className="w-4 h-4 text-[#39FF14]" />
            Mapeamento de Controles
          </h2>
          <p className="text-xs text-[#8CA396]">
            Clique em qualquer botão abaixo e pressione a tecla desejada para remapeamento imediato.
          </p>

          <div className="divide-y divide-[#142019] text-xs">
            {BUTTON_LABELS.map((b) => {
              const capturing = capturingButton === b.id;
              return (
                <div key={b.id} className="py-2.5 flex items-center justify-between gap-3">
                  <span className="text-[#CFE2D7]">{b.label}</span>
                  <button
                    type="button"
                    onClick={() => handleCaptureKey(b.id)}
                    className={`px-3 py-1.5 rounded-md font-mono text-xs border transition-colors ${
                      capturing
                        ? 'bg-[#39FF14] text-[#050807] border-[#39FF14] font-semibold'
                        : 'bg-[#101915] text-[#39FF14] border-[#22362B] hover:border-[#39FF14]'
                    }`}
                  >
                    {capturing ? 'Pressione uma tecla...' : controlConfig.keyMap[b.id]}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 space-y-5">
          <div className="p-6 rounded-xl bg-[#0B110E] border border-[#192820] space-y-4 text-xs">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Volume2 className="w-4 h-4 text-[#39FF14]" />
              Áudio, Vídeo e Velocidade da IA
            </h2>

            <div className="flex items-center justify-between py-2 border-b border-[#142019]">
              <span className="text-[#CFE2D7]">Efeitos sonoros sintetizados (Web Audio)</span>
              <button
                type="button"
                role="switch"
                aria-checked={controlConfig.audioEnabled}
                onClick={() => updateControlConfig({ audioEnabled: !controlConfig.audioEnabled })}
                className={`w-11 h-6 rounded-full p-0.5 transition-colors ${
                  controlConfig.audioEnabled ? 'bg-[#39FF14]' : 'bg-[#1D2D24]'
                }`}
              >
                <span
                  className={`block w-5 h-5 rounded-full bg-[#050807] transition-transform ${
                    controlConfig.audioEnabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <span className="text-[#8CA396]">Volume do Áudio</span>
                <span className="font-mono text-white tabular-nums">
                  {Math.round(controlConfig.audioVolume * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={controlConfig.audioVolume}
                onChange={(e) => updateControlConfig({ audioVolume: Number(e.target.value) })}
                className="w-full accent-[#39FF14]"
              />
            </div>

            <div className="flex items-center justify-between py-2 border-y border-[#142019]">
              <span className="text-[#CFE2D7]">Filtro CRT Scanlines na Arena</span>
              <button
                type="button"
                role="switch"
                aria-checked={controlConfig.crtScanlines}
                onClick={() => updateControlConfig({ crtScanlines: !controlConfig.crtScanlines })}
                className={`w-11 h-6 rounded-full p-0.5 transition-colors ${
                  controlConfig.crtScanlines ? 'bg-[#39FF14]' : 'bg-[#1D2D24]'
                }`}
              >
                <span
                  className={`block w-5 h-5 rounded-full bg-[#050807] transition-transform ${
                    controlConfig.crtScanlines ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <span className="text-[#8CA396]">Opacidade do Controle Virtual</span>
                <span className="font-mono text-white tabular-nums">
                  {Math.round(controlConfig.gamepadOpacity * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.45}
                max={1}
                step={0.05}
                value={controlConfig.gamepadOpacity}
                onChange={(e) => updateControlConfig({ gamepadOpacity: Number(e.target.value) })}
                className="w-full accent-[#39FF14]"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <span className="text-[#8CA396]">Intervalo de Decisão da IA</span>
                <span className="font-mono text-[#39FF14] tabular-nums">
                  {controlConfig.aiActionIntervalMs} ms
                </span>
              </div>
              <input
                type="range"
                min={60}
                max={280}
                step={10}
                value={controlConfig.aiActionIntervalMs}
                onChange={(e) => updateControlConfig({ aiActionIntervalMs: Number(e.target.value) })}
                className="w-full accent-[#39FF14]"
              />
            </div>
          </div>

          <div className="p-6 rounded-xl bg-[#0B110E] border border-[#192820] space-y-3 text-xs">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#39FF14]" />
              Arquitetura Modular ByteVortex
            </h2>
            <p className="text-[#9BB3A5] leading-relaxed">
              Especializada exclusivamente nos 7 consoles clássicos (SNES, Mega Drive, Game Boy
              Advance, Arcade, NES, Game Boy e Master System), com módulos desacoplados.
            </p>
            <div className="pt-2 border-t border-[#16231C] space-y-1 font-mono text-[11px] text-[#8CA396]">
              <p>core-emulation · 7 sistemas clássicos</p>
              <p>rom-checker · CRC32 / SHA-1 / ZIP / BIOS (somente leitura)</p>
              <p>champion-ai · GameVision / GameBrain / GameController / GameMemory / GameTraining</p>
              <p>championship · Calendário dinâmico + Organizador + ByteVortex Referee</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
