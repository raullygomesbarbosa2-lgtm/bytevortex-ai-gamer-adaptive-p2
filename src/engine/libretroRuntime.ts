import { Nostalgist } from 'nostalgist';
import { BiosEntry, RetroSystemId, RomEntry } from '../types/bytevortex';
import { Ds4ButtonId } from '../components/Ds4VirtualController';
import { loadBiosBinary, loadRomBinary } from './romStorage';

export interface CoreResolution {
  coreId: string;
  label: string;
  fallbackUsed: boolean;
  note?: string;
}

const CORE_NAME_TO_ID: Record<string, string> = {
  snes9x: 'snes9x',
  bsnes: 'snes9x',
  'genesis plus gx': 'genesis_plus_gx',
  'picodrive': 'picodrive',
  mgba: 'mgba',
  fceumm: 'fceumm',
  nestopia: 'nestopia',
  gambatte: 'gambatte',
  'finalburn neo': 'fbneo',
  fbneo: 'fbneo',
  'mame 2003 plus': 'mame2003_plus',
  'mame 2003-plus': 'mame2003_plus',
  'mame 2003': 'mame2003',
  'mame 2000': 'mame2000',
};

export function resolveLibretroCore(system: RetroSystemId, preferredCore: string): CoreResolution {
  const norm = preferredCore.trim().toLowerCase();
  if (CORE_NAME_TO_ID[norm]) {
    return {
      coreId: CORE_NAME_TO_ID[norm],
      label: preferredCore,
      fallbackUsed: false,
    };
  }

  if (system === 'arcade') {
    if (norm.includes('2010') || norm.includes('2013')) {
      return {
        coreId: 'fbneo',
        label: 'FinalBurn Neo',
        fallbackUsed: true,
        note: `${preferredCore} não possui build WebAssembly leve para navegador; iniciando com FinalBurn Neo.`,
      };
    }
    return {
      coreId: 'fbneo',
      label: 'FinalBurn Neo',
      fallbackUsed: true,
    };
  }

  switch (system) {
    case 'snes':
      return { coreId: 'snes9x', label: 'Snes9x', fallbackUsed: false };
    case 'megadrive':
    case 'mastersystem':
      return { coreId: 'genesis_plus_gx', label: 'Genesis Plus GX', fallbackUsed: false };
    case 'gba':
      return { coreId: 'mgba', label: 'mGBA', fallbackUsed: false };
    case 'nes':
      return { coreId: 'fceumm', label: 'FCEUmm', fallbackUsed: false };
    case 'gameboy':
      return { coreId: 'gambatte', label: 'Gambatte', fallbackUsed: false };
    default:
      return { coreId: 'fbneo', label: 'FinalBurn Neo', fallbackUsed: true };
  }
}

export const DS4_TO_RETROPAD: Partial<Record<Ds4ButtonId, string>> = {
  UP: 'up',
  DOWN: 'down',
  LEFT: 'left',
  RIGHT: 'right',
  // Layout padrão SNES / RetroPad mapeado na geometria do controle DS4
  CROSS: 'b',
  CIRCLE: 'a',
  SQUARE: 'y',
  TRIANGLE: 'x',
  L1: 'l',
  L2: 'l2',
  L3: 'l3',
  R1: 'r',
  R2: 'r2',
  R3: 'r3',
  OPTIONS: 'start',
  SHARE: 'select',
};

export interface LaunchCoreParams {
  rom: RomEntry;
  biosVault: BiosEntry[];
  coreOverride?: string;
  canvas: HTMLCanvasElement;
  signal: AbortSignal;
  onStatus?: (msg: string) => void;
}

let wakeLockGuarded = false;
let resizeObserverGuarded = false;

function guardEmscriptenResizeObserver(): void {
  if (
    resizeObserverGuarded ||
    typeof window === 'undefined' ||
    typeof window.ResizeObserver !== 'function'
  ) {
    return;
  }
  const OriginalResizeObserver = window.ResizeObserver;

  class SafeResizeObserver extends OriginalResizeObserver {
    constructor(callback: ResizeObserverCallback) {
      const wrapped: ResizeObserverCallback = (entries, observer) => {
        try {
          callback(entries, observer);
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err ?? '');
          const isWasmStaleError =
            (err instanceof WebAssembly.RuntimeError) ||
            message.includes('memory access out of bounds') ||
            message.includes('Aborted') ||
            message.includes('table index is out of bounds');
          if (isWasmStaleError) {
            try {
              observer.disconnect();
            } catch {
              // ignore disconnect error
            }
            return;
          }
          throw err;
        }
      };
      super(wrapped);
    }
  }

  try {
    Object.defineProperty(window, 'ResizeObserver', {
      configurable: true,
      writable: true,
      value: SafeResizeObserver,
    });
    resizeObserverGuarded = true;
  } catch {
    // Ignore if ResizeObserver cannot be wrapped
  }
}

function guardIframeWakeLock(): void {
  if (wakeLockGuarded || typeof navigator === 'undefined' || !('wakeLock' in navigator)) return;
  const wl = navigator.wakeLock;
  if (!wl || typeof wl.request !== 'function') return;

  const originalRequest = wl.request.bind(wl);
  const createNoopSentinel = (): WakeLockSentinel =>
    ({
      released: true,
      type: 'screen',
      onrelease: null,
      release: () => Promise.resolve(),
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    }) as WakeLockSentinel;

  const wrappedRequest = async (type?: WakeLockType): Promise<WakeLockSentinel> => {
    try {
      return await originalRequest(type);
    } catch (err) {
      if (
        err instanceof Error &&
        (err.name === 'NotAllowedError' || err.name === 'SecurityError')
      ) {
        return createNoopSentinel();
      }
      throw err;
    }
  };

  try {
    Object.defineProperty(wl, 'request', {
      configurable: true,
      writable: true,
      value: wrappedRequest,
    });
    wakeLockGuarded = true;
  } catch {
    // Ignore if navigator.wakeLock.request cannot be overridden
  }
}

export type VideoAspectMode = 'auto' | '4:3' | 'stretch';

export function getSystemAspectRatio(system: RetroSystemId): number {
  switch (system) {
    case 'gba':
      return 3 / 2; // 240x160
    case 'gameboy':
      return 10 / 9; // 160x144
    case 'snes':
    case 'nes':
    case 'megadrive':
    case 'mastersystem':
    case 'arcade':
    default:
      return 4 / 3;
  }
}

export function computeFittedFrameSize(
  containerWidth: number,
  containerHeight: number,
  aspect: number
): { width: number; height: number } {
  const cw = Math.max(1, Math.floor(containerWidth));
  const ch = Math.max(1, Math.floor(containerHeight));
  const safeAspect = aspect > 0.5 && aspect < 3 ? aspect : 4 / 3;

  if (cw / ch > safeAspect) {
    const height = ch;
    const width = Math.max(1, Math.floor(height * safeAspect));
    return { width, height };
  }
  const width = cw;
  const height = Math.max(1, Math.floor(width / safeAspect));
  return { width, height };
}

export function computeDprBufferSize(
  cssWidth: number,
  cssHeight: number
): { width: number; height: number } {
  // Emscripten/RetroArch renderiza glViewport usando cssSize * devicePixelRatio.
  // Se o buffer do canvas for menor que cssSize * dpr, o vídeo sai ampliado/cortado (sem barra de vida/tempo/P2).
  const dpr =
    typeof window !== 'undefined' && Number.isFinite(window.devicePixelRatio) && window.devicePixelRatio > 0
      ? window.devicePixelRatio
      : 1;
  let w = Math.max(256, Math.round(cssWidth * dpr));
  let h = Math.max(224, Math.round(cssHeight * dpr));
  if (w % 2 !== 0) w += 1;
  if (h % 2 !== 0) h += 1;
  return { width: w, height: h };
}

export function applyUncroppedCanvasStyle(canvas: HTMLCanvasElement): void {
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.maxWidth = '100%';
  canvas.style.maxHeight = '100%';
  canvas.style.display = 'block';
  canvas.style.objectFit = 'contain';
}

export function enableCanvasFrameCapture(canvas: HTMLCanvasElement): void {
  const marked = canvas as HTMLCanvasElement & { _bvCapturePatched?: boolean };
  if (marked._bvCapturePatched) return;
  marked._bvCapturePatched = true;
  const originalGetContext = canvas.getContext.bind(canvas);
  canvas.getContext = ((type: string, attrs?: unknown) => {
    if (type === 'webgl' || type === 'webgl2' || type === 'experimental-webgl') {
      const merged =
        attrs && typeof attrs === 'object'
          ? { ...(attrs as Record<string, unknown>), preserveDrawingBuffer: true }
          : { preserveDrawingBuffer: true };
      return originalGetContext(type, merged as WebGLContextAttributes);
    }
    return originalGetContext(type, attrs as CanvasRenderingContext2DSettings);
  }) as typeof canvas.getContext;
}

export function safeResizeEmulator(
  instance: Nostalgist | null,
  canvas: HTMLCanvasElement | null,
  cssWidth: number,
  cssHeight: number
): void {
  if (!instance || !canvas) return;
  const buf = computeDprBufferSize(cssWidth, cssHeight);
  try {
    instance.resize({ width: buf.width, height: buf.height });
  } catch {
    // Evita derrubar o renderer mobile durante transições de layout
  }
  applyUncroppedCanvasStyle(canvas);
}

// Mapeamentos explícitos e 100% separados:
// Player 1 = Jogador humano (toque DS4 / Bluetooth / teclado)
// Player 2 = ByteVortex AI (envia teclas exclusivas diretamente para o P2 do emulador)
const PLAYER1_AND_PLAYER2_KEYS = {
  input_player1_up: 'up',
  input_player1_down: 'down',
  input_player1_left: 'left',
  input_player1_right: 'right',
  input_player1_b: 'z',
  input_player1_a: 'x',
  input_player1_y: 'a',
  input_player1_x: 's',
  input_player1_l: 'q',
  input_player1_r: 'w',
  input_player1_l2: 'e',
  input_player1_r2: 'r',
  input_player1_l3: 'd',
  input_player1_r3: 'f',
  input_player1_start: 'enter',
  input_player1_select: 'shift',

  input_player2_up: 'i',
  input_player2_down: 'k',
  input_player2_left: 'j',
  input_player2_right: 'l',
  input_player2_b: 'u',
  input_player2_a: 'o',
  input_player2_y: 'y',
  input_player2_x: 'h',
  input_player2_l: 'p',
  input_player2_r: 'm',
  input_player2_l2: 't',
  input_player2_r2: 'g',
  input_player2_l3: 'b',
  input_player2_r3: 'n',
  input_player2_start: 'v',
  input_player2_select: 'c',
};

export async function launchRomInCanvas({
  rom,
  biosVault,
  coreOverride,
  canvas,
  signal,
  onStatus,
}: LaunchCoreParams): Promise<{ instance: Nostalgist; resolution: CoreResolution }> {
  guardIframeWakeLock();
  guardEmscriptenResizeObserver();
  const resolution = resolveLibretroCore(rom.system, coreOverride ?? rom.preferredCore);

  onStatus?.(`Lendo binário local de ${rom.fileName}...`);
  const romBuffer = await loadRomBinary(rom.id);
  if (!romBuffer || romBuffer.byteLength === 0) {
    throw new Error(
      'O arquivo binário desta ROM não está salvo no cofre local (IndexedDB). Reimporte a ROM pela Biblioteca.'
    );
  }

  const romFile = new File([romBuffer], rom.fileName);

  // Carrega apenas BIOS reais importadas pelo usuário no Cofre local
  const matchingBiosFiles: File[] = [];
  for (const bios of biosVault) {
    const relevant =
      bios.targetSystems.includes(rom.system) ||
      (rom.system === 'arcade' &&
        (bios.normalizedName === 'neogeo.zip' ||
          bios.normalizedName === 'pgm.zip' ||
          bios.normalizedName === 'skns.zip'));
    if (!relevant) continue;
    const biosBuf = await loadBiosBinary(bios.id);
    if (biosBuf && biosBuf.byteLength > 0) {
      matchingBiosFiles.push(new File([biosBuf], bios.fileName));
    }
  }

  if (signal.aborted) {
    throw new DOMException('Inicialização cancelada', 'AbortError');
  }

  if (resolution.note) {
    onStatus?.(resolution.note);
  } else {
    onStatus?.(
      matchingBiosFiles.length > 0
        ? `Iniciando núcleo ${resolution.label} com ${matchingBiosFiles.length} BIOS do Cofre...`
        : `Baixando e iniciando núcleo WebAssembly ${resolution.label}...`
    );
  }

  const nativeAspect = getSystemAspectRatio(rom.system);
  const initialBox = computeFittedFrameSize(
    canvas.clientWidth || 360,
    canvas.clientHeight || 270,
    nativeAspect
  );
  const initialBuf = computeDprBufferSize(initialBox.width, initialBox.height);

  const instance = await Nostalgist.launch({
    element: canvas,
    core: resolution.coreId,
    rom: romFile,
    bios: matchingBiosFiles.length > 0 ? matchingBiosFiles : undefined,
    signal,
    respondToGlobalEvents: false,
    retroarchConfig: {
      menu_driver: 'null',
      suspend_screensaver_enable: false,
      notification_show_autoconfig: false,
      notification_show_cheats_applied: false,
      notification_show_config_override_load: false,
      notification_show_fast_forward: false,
      notification_show_netplay_extra: false,
      notification_show_patch_applied: false,
      notification_show_remap_load: false,
      notification_show_save_state: false,
      notification_show_screenshot: false,
      notification_show_set_initial_disk: false,
      video_font_enable: false,
      video_aspect_ratio_auto: true,
      video_force_aspect: true,
      aspect_ratio_index: 22,
      video_scale_integer: false,
      video_crop_overscan: false,
      video_smooth: false,
      audio_enable: true,
      pause_nonactive: false,
      input_autodetect_enable: false,
      input_menu_toggle_gamepad_combo: 0,
      input_quit_gamepad_combo: 0,
      input_max_users: 2,
      input_libretro_device_p1: 1,
      input_libretro_device_p2: 1,
      input_player1_joypad_index: 0,
      input_player2_joypad_index: 1,
      ...PLAYER1_AND_PLAYER2_KEYS,
    },
    size: initialBuf,
    style: {
      width: '100%',
      height: '100%',
      maxWidth: '100%',
      maxHeight: '100%',
      objectFit: 'contain',
      display: 'block',
    },
  });

  if (signal.aborted) {
    try {
      instance.exit({ removeCanvas: true });
    } catch {
      // ignore
    }
    throw new DOMException('Inicialização cancelada', 'AbortError');
  }

  applyUncroppedCanvasStyle(canvas);

  return { instance, resolution };
}

export function getWebCoreChoices(system: RetroSystemId): { label: string; coreId: string }[] {
  switch (system) {
    case 'arcade':
      return [
        { label: 'FinalBurn Neo', coreId: 'fbneo' },
        { label: 'MAME 2003 Plus', coreId: 'mame2003_plus' },
        { label: 'MAME 2003', coreId: 'mame2003' },
        { label: 'MAME 2000', coreId: 'mame2000' },
      ];
    case 'snes':
      return [{ label: 'Snes9x', coreId: 'snes9x' }];
    case 'megadrive':
    case 'mastersystem':
      return [{ label: 'Genesis Plus GX', coreId: 'genesis_plus_gx' }];
    case 'gba':
      return [{ label: 'mGBA', coreId: 'mgba' }];
    case 'nes':
      return [
        { label: 'FCEUmm', coreId: 'fceumm' },
        { label: 'Nestopia', coreId: 'nestopia' },
      ];
    case 'gameboy':
      return [{ label: 'Gambatte', coreId: 'gambatte' }];
    default:
      return [{ label: 'FinalBurn Neo', coreId: 'fbneo' }];
  }
}
