import React, { useCallback, useRef, useState } from 'react';

export type Ds4ButtonId =
  | 'L1'
  | 'L2'
  | 'R1'
  | 'R2'
  | 'UP'
  | 'DOWN'
  | 'LEFT'
  | 'RIGHT'
  | 'TRIANGLE'
  | 'CIRCLE'
  | 'CROSS'
  | 'SQUARE'
  | 'SHARE'
  | 'OPTIONS'
  | 'TOUCHPAD'
  | 'MENU'
  | 'L3'
  | 'R3';

export type ControllerScalePreset = 'grande' | 'extra' | 'gigante';

interface AnalogState {
  x: number;
  y: number;
}

interface Ds4VirtualControllerProps {
  scalePreset: ControllerScalePreset;
  opacity?: number;
  activeButtons: Ds4ButtonId[];
  onButtonChange: (btn: Ds4ButtonId, pressed: boolean) => void;
  onAnalogChange?: (stick: 'left' | 'right', value: AnalogState) => void;
  onMenuPress?: () => void;
  isFullscreen?: boolean;
}

const SIZE_METRICS: Record<
  ControllerScalePreset,
  { face: number; dpad: number; shoulderH: number; stickOuter: number; stickKnob: number; font: string; gap: number }
> = {
  grande: { face: 58, dpad: 52, shoulderH: 46, stickOuter: 96, stickKnob: 46, font: 'text-xl', gap: 8 },
  extra: { face: 68, dpad: 60, shoulderH: 52, stickOuter: 110, stickKnob: 54, font: 'text-2xl', gap: 10 },
  gigante: { face: 78, dpad: 68, shoulderH: 58, stickOuter: 124, stickKnob: 60, font: 'text-3xl', gap: 12 },
};

const triggerHaptic = () => {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(12);
    }
  } catch {
    // ignore unsupported vibration API
  }
};

interface AnalogStickProps {
  label: string;
  outerSize: number;
  knobSize: number;
  onMove: (val: AnalogState) => void;
  onPressChange: (pressed: boolean) => void;
}

const AnalogStick: React.FC<AnalogStickProps> = ({
  label,
  outerSize,
  knobSize,
  onMove,
  onPressChange,
}) => {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [offset, setOffset] = useState<AnalogState>({ x: 0, y: 0 });
  const [active, setActive] = useState(false);

  const maxRadius = (outerSize - knobSize) / 2;

  const updateFromClient = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clamped = dist > maxRadius ? maxRadius / dist : 1;
    const nx = dx * clamped;
    const ny = dy * clamped;
    setOffset({ x: nx, y: ny });
    onMove({
      x: Math.round((nx / maxRadius) * 100) / 100,
      y: Math.round((ny / maxRadius) * 100) / 100,
    });
  };

  const handleRelease = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== null && e.pointerId !== pointerIdRef.current) return;
    pointerIdRef.current = null;
    setActive(false);
    setOffset({ x: 0, y: 0 });
    onMove({ x: 0, y: 0 });
    onPressChange(false);
  };

  return (
    <div
      ref={baseRef}
      role="application"
      aria-label={`Analógico ${label}`}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        pointerIdRef.current = e.pointerId;
        setActive(true);
        triggerHaptic();
        onPressChange(true);
        updateFromClient(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (pointerIdRef.current === e.pointerId) {
          updateFromClient(e.clientX, e.clientY);
        }
      }}
      onPointerUp={handleRelease}
      onPointerCancel={handleRelease}
      style={{ width: outerSize, height: outerSize }}
      className={`relative rounded-full bg-[#090E0B] border-2 select-none touch-none flex items-center justify-center transition-colors ${
        active ? 'border-[#39FF14]' : 'border-[#253B2F]'
      }`}
    >
      <div
        style={{
          width: knobSize,
          height: knobSize,
          transform: `translate(${offset.x}px, ${offset.y}px)`,
        }}
        className={`rounded-full border-2 flex items-center justify-center font-mono text-xs font-bold shadow-lg ${
          active
            ? 'bg-[#1A2F23] border-[#39FF14] text-[#39FF14]'
            : 'bg-[#161F1A] border-[#354E40] text-[#9BB3A5]'
        }`}
      >
        {label}
      </div>
    </div>
  );
};

export const Ds4VirtualController: React.FC<Ds4VirtualControllerProps> = ({
  scalePreset,
  opacity = 0.96,
  activeButtons,
  onButtonChange,
  onAnalogChange,
  onMenuPress,
  isFullscreen = false,
}) => {
  const m = SIZE_METRICS[scalePreset];

  const isPressed = useCallback(
    (btn: Ds4ButtonId) => activeButtons.includes(btn),
    [activeButtons]
  );

  const pressHandlers = (btn: Ds4ButtonId) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture?.(e.pointerId);
      triggerHaptic();
      onButtonChange(btn, true);
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      onButtonChange(btn, false);
    },
    onPointerCancel: () => onButtonChange(btn, false),
    onPointerLeave: (e: React.PointerEvent<HTMLButtonElement>) => {
      if (e.buttons === 1) onButtonChange(btn, false);
    },
  });

  const shoulderClass = (btn: Ds4ButtonId, wide = false) =>
    `select-none touch-none rounded-xl border-2 font-mono font-bold tracking-wider transition-all active:scale-95 flex items-center justify-center ${
      wide ? 'px-5 sm:px-7 min-w-[74px] sm:min-w-[92px]' : 'px-4 sm:px-6 min-w-[66px] sm:min-w-[82px]'
    } ${
      isPressed(btn)
        ? 'bg-[#39FF14] text-[#050807] border-[#39FF14] shadow-[0_0_16px_rgba(57,255,20,0.45)]'
        : 'bg-[#101814] text-white border-[#2B4336] hover:border-[#39FF14]/60'
    }`;

  const dpadClass = (btn: Ds4ButtonId) =>
    `select-none touch-none rounded-xl border-2 font-bold transition-all active:scale-95 flex items-center justify-center ${
      isPressed(btn)
        ? 'bg-[#39FF14] text-[#050807] border-[#39FF14] shadow-[0_0_14px_rgba(57,255,20,0.45)]'
        : 'bg-[#121C16] text-white border-[#2D4739] hover:border-[#39FF14]/60'
    }`;

  const faceClass = (btn: Ds4ButtonId, activeRing: string, symbolColor: string) =>
    `select-none touch-none rounded-full border-2 font-bold transition-all active:scale-95 flex items-center justify-center shadow-lg ${
      isPressed(btn)
        ? `${activeRing} text-[#050807] scale-95`
        : `bg-[#111915] border-[#304A3C] ${symbolColor}`
    }`;

  return (
    <div
      style={{ opacity }}
      className={`w-full rounded-2xl bg-[#0A100D]/95 border border-[#1E3327] select-none touch-none ${
        isFullscreen ? 'px-3 sm:px-6 py-3 sm:py-4' : 'px-4 sm:px-6 py-4 sm:py-5'
      }`}
    >
      {/* Ombros L2 / L1 + Touchpad / SHARE / OPTIONS + R1 / R2 */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 sm:pb-4 border-b border-[#16241C]">
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            style={{ height: m.shoulderH }}
            className={`${shoulderClass('L2', true)} text-sm sm:text-base`}
            {...pressHandlers('L2')}
          >
            L2
          </button>
          <button
            type="button"
            style={{ height: m.shoulderH }}
            className={`${shoulderClass('L1')} text-sm sm:text-base`}
            {...pressHandlers('L1')}
          >
            L1
          </button>
        </div>

        <div className="hidden md:flex items-center gap-3">
          <button
            type="button"
            className={`px-3.5 py-2 rounded-full border text-[11px] font-mono font-semibold tracking-wider select-none touch-none ${
              isPressed('SHARE')
                ? 'bg-[#39FF14] text-[#050807] border-[#39FF14]'
                : 'bg-[#111915] text-[#9BB3A5] border-[#263C30]'
            }`}
            {...pressHandlers('SHARE')}
          >
            SHARE
          </button>

          <button
            type="button"
            className={`w-44 lg:w-56 h-11 rounded-xl border-2 relative overflow-hidden select-none touch-none flex items-center justify-center text-[10px] font-mono tracking-widest ${
              isPressed('TOUCHPAD')
                ? 'bg-[#1A2D22] border-[#39FF14] text-[#39FF14]'
                : 'bg-[#0C120F] border-[#273D31] text-[#6C8577]'
            }`}
            {...pressHandlers('TOUCHPAD')}
          >
            <span className="absolute top-0 inset-x-4 h-1 rounded-b-full bg-[#39FF14]/80" />
            TOUCHPAD
          </button>

          <button
            type="button"
            className={`px-3.5 py-2 rounded-full border text-[11px] font-mono font-semibold tracking-wider select-none touch-none ${
              isPressed('OPTIONS')
                ? 'bg-[#39FF14] text-[#050807] border-[#39FF14]'
                : 'bg-[#111915] text-[#9BB3A5] border-[#263C30]'
            }`}
            {...pressHandlers('OPTIONS')}
          >
            OPTIONS
          </button>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            style={{ height: m.shoulderH }}
            className={`${shoulderClass('R1')} text-sm sm:text-base`}
            {...pressHandlers('R1')}
          >
            R1
          </button>
          <button
            type="button"
            style={{ height: m.shoulderH }}
            className={`${shoulderClass('R2', true)} text-sm sm:text-base`}
            {...pressHandlers('R2')}
          >
            R2
          </button>
        </div>
      </div>

      {/* Área principal ergonômica para dedos grandes */}
      <div
        className={`flex flex-col sm:flex-row items-center justify-between ${
          isFullscreen ? 'pt-2 sm:pt-3 gap-3 sm:gap-4' : 'pt-4 sm:pt-5 gap-6'
        }`}
      >
        {/* Esquerda: D-Pad Grande + Analógico L3 */}
        <div className="flex items-center justify-center gap-5 sm:gap-7">
          <div
            className="grid grid-cols-3 items-center justify-items-center"
            style={{ gap: m.gap }}
          >
            <div />
            <button
              type="button"
              aria-label="Cima"
              style={{ width: m.dpad, height: m.dpad }}
              className={`${dpadClass('UP')} text-xl sm:text-2xl`}
              {...pressHandlers('UP')}
            >
              ▲
            </button>
            <div />
            <button
              type="button"
              aria-label="Esquerda"
              style={{ width: m.dpad, height: m.dpad }}
              className={`${dpadClass('LEFT')} text-xl sm:text-2xl`}
              {...pressHandlers('LEFT')}
            >
              ◀
            </button>
            <div
              style={{ width: m.dpad * 0.72, height: m.dpad * 0.72 }}
              className="rounded-lg bg-[#080C0A] border border-[#192820]"
            />
            <button
              type="button"
              aria-label="Direita"
              style={{ width: m.dpad, height: m.dpad }}
              className={`${dpadClass('RIGHT')} text-xl sm:text-2xl`}
              {...pressHandlers('RIGHT')}
            >
              ▶
            </button>
            <div />
            <button
              type="button"
              aria-label="Baixo"
              style={{ width: m.dpad, height: m.dpad }}
              className={`${dpadClass('DOWN')} text-xl sm:text-2xl`}
              {...pressHandlers('DOWN')}
            >
              ▼
            </button>
            <div />
          </div>

          <AnalogStick
            label="L3"
            outerSize={m.stickOuter}
            knobSize={m.stickKnob}
            onMove={(val) => onAnalogChange?.('left', val)}
            onPressChange={(p) => onButtonChange('L3', p)}
          />
        </div>

        {/* Centro mobile: SHARE / MENU / OPTIONS */}
        <div className="flex flex-col items-center gap-3">
          <div className="flex md:hidden items-center gap-3">
            <button
              type="button"
              className={`px-3.5 py-2 rounded-full border text-xs font-mono font-semibold ${
                isPressed('SHARE')
                  ? 'bg-[#39FF14] text-[#050807] border-[#39FF14]'
                  : 'bg-[#111915] text-[#9BB3A5] border-[#263C30]'
              }`}
              {...pressHandlers('SHARE')}
            >
              SHARE
            </button>
            <button
              type="button"
              className={`px-3.5 py-2 rounded-full border text-xs font-mono font-semibold ${
                isPressed('OPTIONS')
                  ? 'bg-[#39FF14] text-[#050807] border-[#39FF14]'
                  : 'bg-[#111915] text-[#9BB3A5] border-[#263C30]'
              }`}
              {...pressHandlers('OPTIONS')}
            >
              OPTIONS
            </button>
          </div>

          <button
            type="button"
            onClick={onMenuPress}
            aria-label="Botão central menu"
            className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-[#101814] border-2 border-[#39FF14]/70 text-[#39FF14] font-display font-bold text-xs tracking-wider hover:bg-[#39FF14] hover:text-[#050807] transition-colors shadow-[0_0_20px_rgba(57,255,20,0.2)] flex items-center justify-center"
          >
            MENU
          </button>
        </div>

        {/* Direita: Analógico R3 + Botões △ ○ ✕ □ Grandes */}
        <div className="flex items-center justify-center gap-5 sm:gap-7">
          <AnalogStick
            label="R3"
            outerSize={m.stickOuter}
            knobSize={m.stickKnob}
            onMove={(val) => onAnalogChange?.('right', val)}
            onPressChange={(p) => onButtonChange('R3', p)}
          />

          <div
            className="grid grid-cols-3 items-center justify-items-center"
            style={{ gap: m.gap }}
          >
            <div />
            <button
              type="button"
              aria-label="Triângulo"
              style={{ width: m.face, height: m.face }}
              className={`${faceClass('TRIANGLE', 'bg-[#39FF14] border-[#39FF14]', 'text-[#39FF14]')} ${m.font}`}
              {...pressHandlers('TRIANGLE')}
            >
              △
            </button>
            <div />

            <button
              type="button"
              aria-label="Quadrado"
              style={{ width: m.face, height: m.face }}
              className={`${faceClass('SQUARE', 'bg-[#F472B6] border-[#F472B6]', 'text-[#F472B6]')} ${m.font}`}
              {...pressHandlers('SQUARE')}
            >
              □
            </button>
            <div />
            <button
              type="button"
              aria-label="Círculo"
              style={{ width: m.face, height: m.face }}
              className={`${faceClass('CIRCLE', 'bg-[#FF5F56] border-[#FF5F56]', 'text-[#FF5F56]')} ${m.font}`}
              {...pressHandlers('CIRCLE')}
            >
              ○
            </button>

            <div />
            <button
              type="button"
              aria-label="Xis"
              style={{ width: m.face, height: m.face }}
              className={`${faceClass('CROSS', 'bg-[#4DA6FF] border-[#4DA6FF]', 'text-[#4DA6FF]')} ${m.font}`}
              {...pressHandlers('CROSS')}
            >
              ✕
            </button>
            <div />
          </div>
        </div>
      </div>
    </div>
  );
};
