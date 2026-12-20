import { useCallback, useEffect, useRef, useState } from 'react';
import { Ds4ButtonId } from '../components/Ds4VirtualController';

export interface ConnectedGamepadInfo {
  index: number;
  id: string;
  shortName: string;
  mapping: string;
  buttonsCount: number;
  axesCount: number;
}

interface AnalogVector {
  x: number;
  y: number;
}

interface UseBluetoothGamepadOptions {
  enabled?: boolean;
  deadzone?: number;
  preferredIndex?: number | null;
  onButtonChange?: (btn: Ds4ButtonId, pressed: boolean, source: 'gamepad') => void;
  onAnalogChange?: (stick: 'left' | 'right', value: AnalogVector) => void;
  onMenuPress?: () => void;
}

const STANDARD_BUTTON_MAP: Partial<Record<number, Ds4ButtonId>> = {
  0: 'CROSS', // A / ✕
  1: 'CIRCLE', // B / ○
  2: 'SQUARE', // X / □
  3: 'TRIANGLE', // Y / △
  4: 'L1',
  5: 'R1',
  6: 'L2',
  7: 'R2',
  8: 'SHARE', // Select / Share / View
  9: 'OPTIONS', // Start / Options / Menu
  10: 'L3',
  11: 'R3',
  12: 'UP',
  13: 'DOWN',
  14: 'LEFT',
  15: 'RIGHT',
  16: 'MENU', // Guide / PS / Xbox / Home
  17: 'TOUCHPAD',
};

const FRIENDLY_BUTTON_LABEL: Record<Ds4ButtonId, string> = {
  UP: '▲ Cima',
  DOWN: '▼ Baixo',
  LEFT: '◀ Esquerda',
  RIGHT: '▶ Direita',
  CROSS: '✕ / A',
  CIRCLE: '○ / B',
  SQUARE: '□ / X',
  TRIANGLE: '△ / Y',
  L1: 'L1 / LB',
  R1: 'R1 / RB',
  L2: 'L2 / LT',
  R2: 'R2 / RT',
  L3: 'L3',
  R3: 'R3',
  SHARE: 'Share / Select',
  OPTIONS: 'Options / Start',
  TOUCHPAD: 'Touchpad',
  MENU: 'Menu / Guide',
};

export function formatGamepadName(rawId: string): string {
  const cleaned = rawId
    .replace(/\(STANDARD GAMEPAD.*?\)/gi, '')
    .replace(/\(Vendor:.*?\)/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return 'Controle Bluetooth';
  return cleaned.length > 34 ? `${cleaned.slice(0, 32)}…` : cleaned;
}

function readHatSwitch(val: number | undefined): {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
} {
  // Muitos controles Bluetooth Android genéricos (iPega, Moga, HID) enviam D-Pad no eixo 9 (hat switch)
  if (val === undefined || Math.abs(val) > 1.2 || val > 1.05) {
    return { up: false, down: false, left: false, right: false };
  }
  const n = Math.round(val * 100) / 100;
  // Valores neutros típicos: > 1.0 ou ~3.28 (já filtrados acima)
  const up = n <= -0.85 || (n >= -1.05 && n <= -0.7) || (n >= 0.9 && n <= 1.05);
  const right = n >= -0.8 && n <= -0.15;
  const down = n >= -0.2 && n <= 0.4;
  const left = n >= 0.35 && n <= 0.85;
  return { up, down, left, right };
}

function safeListGamepads(): Gamepad[] {
  try {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      return [];
    }
    const raw = navigator.getGamepads();
    if (!raw) return [];
    const list: Gamepad[] = [];
    for (let i = 0; i < raw.length; i += 1) {
      const gp = raw[i];
      if (gp && gp.connected) list.push(gp);
    }
    return list;
  } catch {
    return [];
  }
}

export function useBluetoothGamepad({
  enabled = true,
  deadzone = 0.38,
  preferredIndex = null,
  onButtonChange,
  onAnalogChange,
  onMenuPress,
}: UseBluetoothGamepadOptions = {}) {
  const [gamepads, setGamepads] = useState<ConnectedGamepadInfo[]>([]);
  const [lastButtonLabel, setLastButtonLabel] = useState<string | null>(null);
  const [apiSupported] = useState<boolean>(
    () => typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function'
  );

  const prevButtonsRef = useRef<Set<Ds4ButtonId>>(new Set());
  const prevAnalogLeftRef = useRef<AnalogVector>({ x: 0, y: 0 });
  const prevAnalogRightRef = useRef<AnalogVector>({ x: 0, y: 0 });
  const lastMenuAtRef = useRef<number>(0);

  const callbacksRef = useRef({ onButtonChange, onAnalogChange, onMenuPress });
  callbacksRef.current = { onButtonChange, onAnalogChange, onMenuPress };

  const refreshList = useCallback(() => {
    const active = safeListGamepads().map((gp) => ({
      index: gp.index,
      id: gp.id,
      shortName: formatGamepadName(gp.id),
      mapping: gp.mapping || 'generic',
      buttonsCount: gp.buttons.length,
      axesCount: gp.axes.length,
    }));
    setGamepads((prev) => {
      if (
        prev.length === active.length &&
        prev.every((p, idx) => p.index === active[idx]?.index && p.id === active[idx]?.id)
      ) {
        return prev;
      }
      return active;
    });
  }, []);

  useEffect(() => {
    if (!apiSupported) return;
    refreshList();
    const onConnected = () => refreshList();
    const onDisconnected = () => {
      // Solta botões presos ao desconectar Bluetooth
      prevButtonsRef.current.forEach((btn) => {
        callbacksRef.current.onButtonChange?.(btn, false, 'gamepad');
      });
      prevButtonsRef.current.clear();
      prevAnalogLeftRef.current = { x: 0, y: 0 };
      prevAnalogRightRef.current = { x: 0, y: 0 };
      callbacksRef.current.onAnalogChange?.('left', { x: 0, y: 0 });
      callbacksRef.current.onAnalogChange?.('right', { x: 0, y: 0 });
      refreshList();
    };
    window.addEventListener('gamepadconnected', onConnected);
    window.addEventListener('gamepaddisconnected', onDisconnected);
    return () => {
      window.removeEventListener('gamepadconnected', onConnected);
      window.removeEventListener('gamepaddisconnected', onDisconnected);
    };
  }, [apiSupported, refreshList]);

  useEffect(() => {
    if (!enabled || !apiSupported) return;

    let rafId = 0;

    const releaseAll = () => {
      if (prevButtonsRef.current.size > 0) {
        prevButtonsRef.current.forEach((btn) => {
          callbacksRef.current.onButtonChange?.(btn, false, 'gamepad');
        });
        prevButtonsRef.current.clear();
      }
    };

    const tick = () => {
      const list = safeListGamepads();
      if (list.length > 0) {
        const gp =
          (preferredIndex !== null
            ? list.find((g) => g.index === preferredIndex)
            : undefined) ?? list[0];

        const nextPressed = new Set<Ds4ButtonId>();

        // 1. Mapeamento padrão (Xbox, DS4, DualSense, Switch Pro, 8BitDo, GameSir, etc.)
        const buttonCount = gp.buttons.length;
        for (let i = 0; i < buttonCount; i += 1) {
          const btnObj = gp.buttons[i];
          if (!btnObj) continue;
          const isDown = btnObj.pressed || btnObj.value > 0.35;
          if (!isDown) continue;
          const mapped = STANDARD_BUTTON_MAP[i];
          if (mapped) nextPressed.add(mapped);
        }

        // 2. Suporte extra a controles Bluetooth/HID genéricos sem mapping "standard"
        const lx = gp.axes[0] ?? 0;
        const ly = gp.axes[1] ?? 0;
        const rx = gp.axes[2] ?? 0;
        const ry = gp.axes[3] ?? 0;

        const normLx = Math.abs(lx) > 0.14 ? Math.round(lx * 100) / 100 : 0;
        const normLy = Math.abs(ly) > 0.14 ? Math.round(ly * 100) / 100 : 0;
        const normRx = Math.abs(rx) > 0.14 ? Math.round(rx * 100) / 100 : 0;
        const normRy = Math.abs(ry) > 0.14 ? Math.round(ry * 100) / 100 : 0;

        if (normLx !== prevAnalogLeftRef.current.x || normLy !== prevAnalogLeftRef.current.y) {
          prevAnalogLeftRef.current = { x: normLx, y: normLy };
          callbacksRef.current.onAnalogChange?.('left', prevAnalogLeftRef.current);
        }
        if (normRx !== prevAnalogRightRef.current.x || normRy !== prevAnalogRightRef.current.y) {
          prevAnalogRightRef.current = { x: normRx, y: normRy };
          callbacksRef.current.onAnalogChange?.('right', prevAnalogRightRef.current);
        }

        // Converte analógico esquerdo para direcional quando passar da deadzone
        if (lx < -deadzone) nextPressed.add('LEFT');
        if (lx > deadzone) nextPressed.add('RIGHT');
        if (ly < -deadzone) nextPressed.add('UP');
        if (ly > deadzone) nextPressed.add('DOWN');

        // Fallback para controles HID que reportam D-Pad em axes[6]/axes[7] ou hat switch axes[9]
        if (gp.mapping !== 'standard') {
          const ax6 = gp.axes[6];
          const ax7 = gp.axes[7];
          if (ax6 !== undefined && Math.abs(ax6) <= 1.1) {
            if (ax6 < -0.5) nextPressed.add('LEFT');
            if (ax6 > 0.5) nextPressed.add('RIGHT');
          }
          if (ax7 !== undefined && Math.abs(ax7) <= 1.1) {
            if (ax7 < -0.5) nextPressed.add('UP');
            if (ax7 > 0.5) nextPressed.add('DOWN');
          }
          if (gp.axes.length > 9) {
            const hat = readHatSwitch(gp.axes[9]);
            if (hat.up) nextPressed.add('UP');
            if (hat.down) nextPressed.add('DOWN');
            if (hat.left) nextPressed.add('LEFT');
            if (hat.right) nextPressed.add('RIGHT');
          }
        }

        // Emite apenas mudanças reais (pressionar / soltar)
        nextPressed.forEach((btn) => {
          if (!prevButtonsRef.current.has(btn)) {
            if (btn === 'MENU') {
              const now = Date.now();
              if (now - lastMenuAtRef.current > 400) {
                lastMenuAtRef.current = now;
                callbacksRef.current.onMenuPress?.();
              }
            }
            setLastButtonLabel(FRIENDLY_BUTTON_LABEL[btn]);
            callbacksRef.current.onButtonChange?.(btn, true, 'gamepad');
          }
        });
        prevButtonsRef.current.forEach((btn) => {
          if (!nextPressed.has(btn)) {
            callbacksRef.current.onButtonChange?.(btn, false, 'gamepad');
          }
        });
        prevButtonsRef.current = nextPressed;
      } else if (prevButtonsRef.current.size > 0) {
        releaseAll();
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      releaseAll();
    };
  }, [apiSupported, deadzone, enabled, preferredIndex]);

  const activeGamepad =
    (preferredIndex !== null
      ? gamepads.find((g) => g.index === preferredIndex)
      : undefined) ?? gamepads[0] ?? null;

  return {
    apiSupported,
    gamepads,
    activeGamepad,
    isConnected: activeGamepad !== null,
    lastButtonLabel,
    refreshList,
  };
}
