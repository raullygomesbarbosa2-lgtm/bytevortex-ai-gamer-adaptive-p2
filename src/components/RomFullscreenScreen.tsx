import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Nostalgist } from 'nostalgist';
import {
  AlertTriangle,
  Bluetooth,
  BluetoothConnected,
  Coins,
  Eye,
  EyeOff,
  Flame,
  FolderOpen,
  Gamepad2,
  Loader2,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Save,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Square,
  Swords,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  ControllerScalePreset,
  Ds4ButtonId,
  Ds4VirtualController,
} from './Ds4VirtualController';
import { RomEntry } from '../types/bytevortex';
import { SYSTEM_BY_ID } from '../data/systems';
import {
  DS4_TO_RETROPAD,
  VideoAspectMode,
  applyUncroppedCanvasStyle,
  computeFittedFrameSize,
  enableCanvasFrameCapture,
  getSystemAspectRatio,
  getWebCoreChoices,
  launchRomInCanvas,
  resolveLibretroCore,
  safeResizeEmulator,
} from '../engine/libretroRuntime';
import { useByteVortex } from '../context/ByteVortexContext';
import { useBluetoothGamepad } from '../hooks/useBluetoothGamepad';
import {
  P2AiTier,
  P2AutoState,
  Player2AiController,
  detectRomGenre,
} from '../engine/player2AiEngine';

interface RomFullscreenScreenProps {
  rom: RomEntry;
  mode: 'solo' | 'partner_ai';
  isOfficialChampionship?: boolean;
  onChangeRom: (rom: RomEntry) => void;
  onCloseRom: () => void;
}

const KEY_TO_DS4: Record<string, Ds4ButtonId> = {
  ArrowUp: 'UP',
  KeyW: 'UP',
  ArrowDown: 'DOWN',
  KeyS: 'DOWN',
  ArrowLeft: 'LEFT',
  KeyA: 'LEFT',
  ArrowRight: 'RIGHT',
  KeyD: 'RIGHT',
  KeyK: 'CROSS',
  KeyZ: 'CROSS',
  KeyL: 'CIRCLE',
  KeyX: 'CIRCLE',
  KeyJ: 'SQUARE',
  KeyC: 'SQUARE',
  KeyI: 'TRIANGLE',
  KeyV: 'TRIANGLE',
  KeyQ: 'L1',
  Digit1: 'L2',
  KeyE: 'R1',
  Digit3: 'R2',
  Enter: 'OPTIONS',
  ShiftRight: 'SHARE',
};

const P2_TIER_LABELS: Record<P2AiTier, string> = {
  desafiante: 'Desafiante',
  champion: 'Champion Pro',
  apelao: 'Apelão MAX',
  monstro: 'MONSTRO EVO',
  omega: 'ULTRA ÔMEGA BLAST',
  competitivo: 'Competitivo',
};

const P2_GENRE_LABELS = {
  luta: 'Luta',
  arcade_acao: 'Arcade/Tiro',
  esporte_corrida: 'Esporte/Corrida',
  plataforma_geral: 'Universal',
} as const;

type CoreStatus = 'loading' | 'running' | 'paused' | 'error';

export const RomFullscreenScreen: React.FC<RomFullscreenScreenProps> = ({
  rom,
  mode,
  isOfficialChampionship = false,
  onChangeRom,
  onCloseRom,
}) => {
  const { roms, biosVault, controlConfig, setRomPreferredCore, importBiosFiles, navigate } =
    useByteVortex();

  const containerRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const emulatorRef = useRef<Nostalgist | null>(null);
  const savedStateRef = useRef<Blob | null>(null);
  const analogDirsRef = useRef<Set<string>>(new Set());
  const biosInputRef = useRef<HTMLInputElement | null>(null);
  const p2AiRef = useRef<Player2AiController | null>(null);
  const resizeTimerRef = useRef<number | null>(null);
  const lastResizedRef = useRef<{ w: number; h: number }>({ w: 0, h: 0 });

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(false);
  const [showController, setShowController] = useState(true);
  const [autoHideOnBt, setAutoHideOnBt] = useState(true);
  const [scalePreset, setScalePreset] = useState<ControllerScalePreset>('grande');
  const [aspectMode, setAspectMode] = useState<VideoAspectMode>('auto');
  const [frameSize, setFrameSize] = useState<{ width: number; height: number } | null>(null);
  const [activeButtons, setActiveButtons] = useState<Ds4ButtonId[]>([]);
  const [selectedCoreLabel, setSelectedCoreLabel] = useState<string>(rom.preferredCore);
  const [loadedCoreLabel, setLoadedCoreLabel] = useState<string>(rom.preferredCore);
  const [coreStatus, setCoreStatus] = useState<CoreStatus>('loading');
  const [statusMessage, setStatusMessage] = useState<string>('Inicializando núcleo...');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [launchAttempt, setLaunchAttempt] = useState(0);
  const [stateNotice, setStateNotice] = useState<string | null>(null);
  const [hasSavedState, setHasSavedState] = useState(false);
  const [lastOrientationMsg, setLastOrientationMsg] = useState<string | null>(null);

  // IA 100% AUTÔNOMA jogando como Player 2 (P1 = Você | P2 = Estratégia ULTRA ÔMEGA)
  const showP2AiBar = mode === 'partner_ai' || isOfficialChampionship;
  const [p2AiActive, setP2AiActive] = useState(false);
  const [p2AiTier, setP2AiTier] = useState<P2AiTier>('competitivo');
  const [p2AutoState, setP2AutoState] = useState<P2AutoState>({
    facing: 'left',
    distance: 'medio',
    strategy: 'fechar_tela',
    strategyLabel: 'Caça Total',
    p1Style: 'estudando',
    p1StyleLabel: 'Estudando P1',
    activeButtonsText: '—',
    visionActive: false,
    sideConfidence: 60,
    projectileAlert: false,
    fireballThreat: 0,
    moveLabel: 'Auto-IA pronta — estuda seus golpes sozinha',
  });

  // Usa metadados do analisador de ROM, inclusive os nomes internos de um ZIP arcade.
  const romAnalysisText = useMemo(
    () => [rom.displayName, rom.fileName, rom.lastReport.internalHeaderTitle ?? '',
      rom.lastReport.detectedTitle ?? '', rom.lastReport.formatLabel ?? '', rom.lastReport.romsetDetected ?? '',
      ...(rom.lastReport.zipEntries ?? []).map((entry) => entry.fileName)].join(' '),
    [rom.displayName, rom.fileName, rom.lastReport.internalHeaderTitle, rom.lastReport.detectedTitle,
      rom.lastReport.formatLabel, rom.lastReport.romsetDetected, rom.lastReport.zipEntries]
  );
  const resolvedP2Genre = useMemo(
    () => detectRomGenre(romAnalysisText, rom.system, loadedCoreLabel),
    [romAnalysisText, rom.system, loadedCoreLabel]
  );

  if (!p2AiRef.current) {
    p2AiRef.current = new Player2AiController(
      () => emulatorRef.current,
      () => canvasRef.current,
      (state) => setP2AutoState((prev) => {
        const unchanged =
          prev.facing === state.facing &&
          prev.distance === state.distance &&
          prev.strategy === state.strategy &&
          prev.strategyLabel === state.strategyLabel &&
          prev.p1Style === state.p1Style &&
          prev.p1StyleLabel === state.p1StyleLabel &&
          prev.activeButtonsText === state.activeButtonsText &&
          prev.visionActive === state.visionActive &&
          prev.sideConfidence === state.sideConfidence &&
          prev.projectileAlert === state.projectileAlert &&
          prev.fireballThreat === state.fireballThreat &&
          prev.moveLabel === state.moveLabel;
        return unchanged ? prev : state;
      })
    );
  }

  const sys = SYSTEM_BY_ID[rom.system];
  const coreChoices = getWebCoreChoices(rom.system);
  const needsNeoGeoBios = rom.lastReport.missingBios.includes('neogeo.zip');

  const nativeAspect = useMemo(() => getSystemAspectRatio(rom.system), [rom.system]);
  const effectiveAspect = aspectMode === '4:3' ? 4 / 3 : nativeAspect;

  const flashNotice = useCallback((text: string, durationMs = 2400) => {
    setStateNotice(text);
    window.setTimeout(() => {
      setStateNotice((cur) => (cur === text ? null : cur));
    }, durationMs);
  }, []);

  useEffect(() => {
    setSelectedCoreLabel(rom.preferredCore);
    setLoadedCoreLabel(rom.preferredCore);
  }, [rom.id, rom.preferredCore]);

  const sendRetroButton = useCallback((btn: string, pressed: boolean) => {
    const inst = emulatorRef.current;
    if (!inst) return;
    try {
      if (pressed) inst.pressDown(btn);
      else inst.pressUp(btn);
    } catch {
      // ignore if core isn't ready
    }
  }, []);

  const clearAiTimersAndRelease = useCallback(() => {
    p2AiRef.current?.stop();
  }, []);

  const stopPartnerAi = useCallback(
    (notify = false) => {
      setP2AiActive(false);
      p2AiRef.current?.stop();
      if (notify) flashNotice('IA Player 2 parada imediatamente.');
    },
    [flashNotice]
  );

  const stopEmulator = useCallback(() => {
    clearAiTimersAndRelease();
    setP2AiActive(false);
    if (resizeTimerRef.current !== null) {
      window.clearTimeout(resizeTimerRef.current);
      resizeTimerRef.current = null;
    }
    const inst = emulatorRef.current;
    emulatorRef.current = null;
    lastResizedRef.current = { w: 0, h: 0 };
    if (inst) {
      try {
        inst.exit({ removeCanvas: true });
      } catch {
        // ignore exit error during cleanup
      }
    }
    const oldCanvas = canvasRef.current;
    canvasRef.current = null;
    if (oldCanvas && oldCanvas.parentNode) {
      try {
        oldCanvas.parentNode.removeChild(oldCanvas);
      } catch {
        // ignore
      }
    }
    analogDirsRef.current.clear();
  }, [clearAiTimersAndRelease]);

  const handleButtonChange = useCallback(
    (btn: Ds4ButtonId, pressed: boolean) => {
      setActiveButtons((prev) => {
        if (pressed) return prev.includes(btn) ? prev : [...prev, btn];
        return prev.filter((item) => item !== btn);
      });
      const retroBtn = DS4_TO_RETROPAD[btn];
      if (retroBtn) {
        sendRetroButton(retroBtn, pressed);
      }
      // Teclas, touchscreen e Bluetooth/USB chegam por este callback compartilhado e alimentam a leitura do P2
      if (pressed) {
        p2AiRef.current?.notifyPlayer1Input(btn, true);
      }
    },
    [sendRetroButton]
  );

  const handleAnalogChange = useCallback(
    (stick: 'left' | 'right', val: { x: number; y: number }) => {
      if (stick !== 'left') return;
      const deadzone = 0.38;
      const desired = new Set<string>();
      if (val.x < -deadzone) desired.add('left');
      if (val.x > deadzone) desired.add('right');
      if (val.y < -deadzone) desired.add('up');
      if (val.y > deadzone) desired.add('down');

      analogDirsRef.current.forEach((dir) => {
        if (!desired.has(dir)) {
          sendRetroButton(dir, false);
          analogDirsRef.current.delete(dir);
        }
      });
      desired.forEach((dir) => {
        if (!analogDirsRef.current.has(dir)) {
          sendRetroButton(dir, true);
          analogDirsRef.current.add(dir);
          p2AiRef.current?.notifyPlayer1Input(dir.toUpperCase(), true);
        }
      });
    },
    [sendRetroButton]
  );

  const handlePauseToggle = useCallback(() => {
    const inst = emulatorRef.current;
    if (!inst) return;
    if (coreStatus === 'running') {
      clearAiTimersAndRelease();
      try {
        inst.pause();
      } catch {
        // ignore
      }
      setCoreStatus('paused');
    } else if (coreStatus === 'paused') {
      try {
        inst.resume();
      } catch {
        // ignore
      }
      setCoreStatus('running');
    }
  }, [clearAiTimersAndRelease, coreStatus]);

  // Suporte universal a qualquer controle Bluetooth ou USB (Web Gamepad API)
  const {
    activeGamepad,
    isConnected: hasBluetoothPad,
    lastButtonLabel: lastBtButton,
    gamepads,
    refreshList,
  } = useBluetoothGamepad({
    enabled: true,
    onButtonChange: handleButtonChange,
    onAnalogChange: handleAnalogChange,
    onMenuPress: handlePauseToggle,
  });

  // Oculta automaticamente o toque se o jogador ativou essa preferência ao conectar Bluetooth
  const prevBtRef = useRef(false);
  useEffect(() => {
    if (hasBluetoothPad && !prevBtRef.current) {
      flashNotice(`Controle conectado: ${activeGamepad?.shortName ?? 'Bluetooth'}`);
      if (autoHideOnBt) setShowController(false);
    } else if (!hasBluetoothPad && prevBtRef.current) {
      flashNotice('Controle Bluetooth desconectado. Toque reativado.');
      setShowController(true);
    }
    prevBtRef.current = hasBluetoothPad;
  }, [activeGamepad?.shortName, autoHideOnBt, flashNotice, hasBluetoothPad]);

  // Recalcula o tamanho exato da imagem (sem cortes em tela pequena nem em tela cheia)
  const measureAndSyncFrame = useCallback(
    (forceResizeCore = false) => {
      const vp = viewportRef.current;
      const canvas = canvasRef.current;
      if (!vp) return;

      const cw = vp.clientWidth;
      const ch = vp.clientHeight;
      if (cw <= 0 || ch <= 0) return;

      const fitted =
        aspectMode === 'stretch'
          ? { width: cw, height: ch }
          : computeFittedFrameSize(cw, ch, effectiveAspect);

      setFrameSize((prev) => {
        if (prev && prev.width === fitted.width && prev.height === fitted.height) return prev;
        return fitted;
      });

      if (canvas) {
        applyUncroppedCanvasStyle(canvas);
      }

      // Não recria/redimensiona o framebuffer por reflow de botões ou estado da IA:
      // isso podia piscar a imagem do emulador. O CSS mantém a proporção e ajusta a exibição.
      // Só mudanças explícitas de janela/orientação/tela cheia redimensionam o núcleo.
      if (forceResizeCore && coreStatus === 'running' && emulatorRef.current && canvas) {
        if (resizeTimerRef.current !== null) {
          window.clearTimeout(resizeTimerRef.current);
        }
        resizeTimerRef.current = window.setTimeout(() => {
          const prev = lastResizedRef.current;
          if (
            Math.abs(prev.w - fitted.width) >= 12 ||
            Math.abs(prev.h - fitted.height) >= 12
          ) {
            lastResizedRef.current = { w: fitted.width, h: fitted.height };
            safeResizeEmulator(emulatorRef.current, canvasRef.current, fitted.width, fitted.height);
          }
        }, 200);
      }
    },
    [aspectMode, coreStatus, effectiveAspect]
  );

  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;

    measureAndSyncFrame(false);

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => measureAndSyncFrame(false));
      observer.observe(vp);
    }
    const onResize = () => measureAndSyncFrame(true);
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, [isFullscreen, showController, aspectMode, mode, measureAndSyncFrame]);

  const romRef = useRef(rom);
  romRef.current = rom;
  const biosSignature = biosVault.map((b) => `${b.id}:${b.fileSize}`).join('|');

  // Executa o núcleo Libretro real em WebAssembly criando um canvas NOVO a cada execução
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const currentRom = romRef.current;
    let cancelled = false;
    const controller = new AbortController();

    stopEmulator();
    const canvas = document.createElement('canvas');
    enableCanvasFrameCapture(canvas);
    canvas.className = 'w-full h-full max-w-full max-h-full object-contain block bg-black';
    applyUncroppedCanvasStyle(canvas);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      if (cancelled) return;
      stopPartnerAi(false);
      setCoreStatus('error');
      setErrorMessage(
        'O navegador reiniciou o vídeo WebGL (memória baixa ou rotação rápida). Toque em "Tentar Novamente" para voltar sem travar.'
      );
    };
    canvas.addEventListener('webglcontextlost', onContextLost);

    stage.appendChild(canvas);
    canvasRef.current = canvas;

    setCoreStatus('loading');
    setErrorMessage(null);
    setHasSavedState(false);
    savedStateRef.current = null;

    const resolved = resolveLibretroCore(currentRom.system, selectedCoreLabel);
    setStatusMessage(`Carregando núcleo ${resolved.label} para ${currentRom.displayName}...`);

    void launchRomInCanvas({
      rom: currentRom,
      biosVault,
      coreOverride: selectedCoreLabel,
      canvas,
      signal: controller.signal,
      onStatus: (msg) => {
        if (!cancelled) setStatusMessage(msg);
      },
    })
      .then(({ instance, resolution }) => {
        if (cancelled) {
          try {
            instance.exit({ removeCanvas: true });
          } catch {
            // ignore
          }
          return;
        }
        emulatorRef.current = instance;
        setLoadedCoreLabel(resolution.label);
        setCoreStatus('running');
        setStatusMessage(`Executando ao vivo · ${resolution.label}`);
        applyUncroppedCanvasStyle(canvas);
        window.setTimeout(() => {
          if (!cancelled) measureAndSyncFrame(true);
        }, 160);
      })
      .catch((err: unknown) => {
        if (cancelled || controller.signal.aborted) return;
        const msg =
          err instanceof Error
            ? err.message
            : 'Não foi possível iniciar o núcleo de emulação para esta ROM.';
        setCoreStatus('error');
        setErrorMessage(msg);
      });

    return () => {
      cancelled = true;
      canvas.removeEventListener('webglcontextlost', onContextLost);
      controller.abort();
      stopEmulator();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [biosSignature, launchAttempt, rom.id, selectedCoreLabel, stopEmulator]);

  // Liga/desliga a IA 100% autônoma controlando exclusivamente o PLAYER 2
  useEffect(() => {
    if (!showP2AiBar || !p2AiActive || coreStatus !== 'running') {
      p2AiRef.current?.stop();
      return;
    }
    p2AiRef.current?.start(p2AiTier, resolvedP2Genre, rom.displayName, loadedCoreLabel, rom.crc32);
    return () => {
      p2AiRef.current?.stop();
    };
  }, [coreStatus, p2AiActive, p2AiTier, resolvedP2Genre, rom.displayName, loadedCoreLabel, rom.crc32, showP2AiBar]);

  const handleRestart = useCallback(() => {
    clearAiTimersAndRelease();
    const inst = emulatorRef.current;
    if (!inst) {
      setLaunchAttempt((n) => n + 1);
      return;
    }
    try {
      inst.restart();
      setCoreStatus('running');
      window.setTimeout(() => measureAndSyncFrame(true), 160);
    } catch {
      setLaunchAttempt((n) => n + 1);
    }
  }, [clearAiTimersAndRelease, measureAndSyncFrame]);

  const handleSaveState = useCallback(async () => {
    const inst = emulatorRef.current;
    if (!inst) return;
    try {
      const { state } = await inst.saveState();
      savedStateRef.current = state;
      setHasSavedState(true);
      flashNotice('Estado salvo!');
    } catch {
      flashNotice('Não foi possível salvar estado neste núcleo.');
    }
  }, [flashNotice]);

  const handleLoadState = useCallback(async () => {
    const inst = emulatorRef.current;
    const saved = savedStateRef.current;
    if (!inst || !saved) return;
    try {
      await inst.loadState(saved);
      flashNotice('Estado carregado!');
    } catch {
      flashNotice('Falha ao restaurar estado salvo.');
    }
  }, [flashNotice]);

  // Tela Cheia SEGURA (CSS full-viewport — evita crash sad-face de WebGL no celular)
  const toggleFullscreen = useCallback(() => {
    setIsFullscreen((prev) => {
      const next = !prev;
      if (!next && document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => undefined);
      }
      // Try the orientation lock directly in the user gesture. Android browsers
      // may reject it unless fullscreen/PWA policy allows it; CSS layout remains fallback.
      if (next) {
        const orientation = screen.orientation as unknown as { lock?: (mode: string) => Promise<void> };
        void orientation?.lock?.('landscape').catch(() => undefined);
      } else {
        const orientation = screen.orientation as unknown as { unlock?: () => void };
        orientation?.unlock?.();
      }
      return next;
    });
    window.setTimeout(() => measureAndSyncFrame(true), 220);
  }, [measureAndSyncFrame]);

  // Modo Tela Cheia Nativa (opcional, protegido contra erro/crash em iframes e WebViews)
  const toggleNativeFullscreen = useCallback(async () => {
    if (!isNativeFullscreen) {
      if (!document.fullscreenEnabled || !containerRef.current?.requestFullscreen) {
        setIsFullscreen(true);
        setLastOrientationMsg('Tela cheia segura ativada (navegador sem fullscreen nativo).');
        window.setTimeout(() => setLastOrientationMsg(null), 2800);
        return;
      }
      try {
        setIsFullscreen(true);
        await containerRef.current.requestFullscreen();
        setIsNativeFullscreen(true);
        const orientation = screen.orientation as unknown as {
          lock?: (mode: string) => Promise<void>;
        };
        if (orientation?.lock) {
          await orientation.lock('landscape').catch(() => undefined);
        }
      } catch {
        setLastOrientationMsg('Modo tela cheia segura mantido para evitar travamento do vídeo.');
        window.setTimeout(() => setLastOrientationMsg(null), 2800);
      }
    } else {
      try {
        if (document.fullscreenElement) {
          await document.exitFullscreen();
        }
      } catch {
        // ignore
      }
      setIsNativeFullscreen(false);
    }
    window.setTimeout(() => measureAndSyncFrame(true), 250);
  }, [isNativeFullscreen, measureAndSyncFrame]);

  const lockLandscape = useCallback(async () => {
    try {
      const orientation = screen.orientation as unknown as {
        lock?: (mode: string) => Promise<void>;
      };
      if (orientation && typeof orientation.lock === 'function') {
        await orientation.lock('landscape');
        setLastOrientationMsg('Tela travada na horizontal.');
        window.setTimeout(() => setLastOrientationMsg(null), 2400);
        return;
      }
    } catch {
      // Fallback
    }
    setLastOrientationMsg('Gire o aparelho na horizontal para ampliar a imagem inteira.');
    window.setTimeout(() => setLastOrientationMsg(null), 3000);
  }, []);

  useEffect(() => {
    const onFsChange = () => {
      const fs = Boolean(document.fullscreenElement);
      setIsNativeFullscreen(fs);
      window.setTimeout(() => measureAndSyncFrame(true), 180);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, [measureAndSyncFrame]);

  // Impede rolagem de fundo enquanto estiver em tela cheia segura
  useEffect(() => {
    if (!isFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isFullscreen]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Escape' && isFullscreen && !document.fullscreenElement) {
        setIsFullscreen(false);
        return;
      }
      const mapped = KEY_TO_DS4[e.code];
      if (mapped) {
        e.preventDefault();
        if (!e.repeat) handleButtonChange(mapped, true);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const mapped = KEY_TO_DS4[e.code];
      if (mapped) {
        handleButtonChange(mapped, false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [handleButtonChange, isFullscreen]);

  const handleCoreSwitch = (label: string) => {
    setSelectedCoreLabel(label);
    setRomPreferredCore(rom.id, label);
    setLaunchAttempt((n) => n + 1);
  };

  const handleImportBiosQuick = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    await importBiosFiles(files);
    setLaunchAttempt((n) => n + 1);
  };

  const handleCycleAspect = () => {
    setAspectMode((cur) => {
      const next: VideoAspectMode = cur === 'auto' ? '4:3' : cur === '4:3' ? 'stretch' : 'auto';
      flashNotice(
        next === 'auto'
          ? 'Proporção: Original (sem cortes)'
          : next === '4:3'
            ? 'Proporção: 4:3 Clássico'
            : 'Proporção: Preencher tela'
      );
      return next;
    });
  };

  return (
    <div
      ref={containerRef}
      className={
        isFullscreen
          ? 'fixed inset-0 z-50 h-[100dvh] w-screen bg-[#050807] flex flex-col p-1 sm:p-1.5 gap-1 overflow-hidden'
          : 'space-y-3'
      }
    >
      {/* Barra superior compacta com controles de execução, Bluetooth, proporção e Tela Cheia segura */}
      <div className="shrink-0 p-2 sm:p-3 rounded-xl bg-[#0B110E] border border-[#1E3327] flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="font-mono text-[#39FF14] font-semibold shrink-0">
            {isOfficialChampionship
              ? 'CAMPEONATO · P1 vs IA P2'
              : mode === 'partner_ai'
                ? 'P1 vs IA P2'
                : 'SOLO'}
          </span>

          {roms.length > 1 && !isFullscreen ? (
            <select
              value={rom.id}
              onChange={(e) => {
                const found = roms.find((r) => r.id === e.target.value);
                if (found) onChangeRom(found);
              }}
              className="px-2.5 py-1.5 rounded-lg bg-[#101915] border border-[#22362B] text-white max-w-[180px]"
            >
              {roms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.displayName} ({SYSTEM_BY_ID[r.system].shortName})
                </option>
              ))}
            </select>
          ) : (
            <span className="font-display font-bold text-xs sm:text-sm text-white truncate max-w-[160px] sm:max-w-[220px]">
              {rom.displayName}
            </span>
          )}

          {coreChoices.length > 1 && (
            <select
              value={selectedCoreLabel}
              onChange={(e) => handleCoreSwitch(e.target.value)}
              title="Trocar núcleo de emulação"
              className="px-2 py-1 rounded-lg bg-[#0F1A14] border border-[#274133] text-[#39FF14] font-mono text-[11px]"
            >
              {coreChoices.map((c) => (
                <option key={c.coreId} value={c.label}>
                  {c.label}
                </option>
              ))}
            </select>
          )}

          {/* Status real do controle Bluetooth / USB */}
          <button
            type="button"
            onClick={() => {
              refreshList();
              if (hasBluetoothPad) {
                flashNotice(
                  `${gamepads.length} controle(s) Bluetooth/USB ativo(s): ${activeGamepad?.shortName}${lastBtButton ? ` · Último: ${lastBtButton}` : ''}`
                );
              } else {
                flashNotice(
                  'Pareie qualquer controle Bluetooth no aparelho e aperte qualquer botão para ativar.',
                  3600
                );
              }
            }}
            className={`px-2 py-1 rounded-lg border flex items-center gap-1 text-[11px] font-medium transition-colors ${
              hasBluetoothPad
                ? 'bg-[#102517] border-[#39FF14]/60 text-[#39FF14]'
                : 'bg-[#121D17] border-[#243B2E] text-[#8CA396] hover:text-white'
            }`}
            title="Verificar controles Bluetooth / USB conectados"
          >
            {hasBluetoothPad ? (
              <BluetoothConnected className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <Bluetooth className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="hidden sm:inline truncate max-w-[120px]">
              {hasBluetoothPad ? activeGamepad?.shortName ?? 'BT Ativo' : 'Bluetooth'}
            </span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(coreStatus === 'running' || coreStatus === 'paused') && (
            <>
              <button
                type="button"
                onClick={handlePauseToggle}
                className="px-2 py-1.5 rounded-lg bg-[#121D17] border border-[#243B2E] text-white hover:border-[#39FF14] flex items-center gap-1"
                title={coreStatus === 'paused' ? 'Continuar' : 'Pausar'}
              >
                {coreStatus === 'paused' ? (
                  <Play className="w-3.5 h-3.5 text-[#39FF14]" />
                ) : (
                  <Pause className="w-3.5 h-3.5" />
                )}
              </button>
              <button
                type="button"
                onClick={handleRestart}
                className="px-2 py-1.5 rounded-lg bg-[#121D17] border border-[#243B2E] text-white hover:border-[#39FF14]"
                title="Reiniciar jogo"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => void handleSaveState()}
                className="px-2 py-1.5 rounded-lg bg-[#121D17] border border-[#243B2E] text-[#CFE2D7] hover:border-[#39FF14]"
                title="Salvar estado"
              >
                <Save className="w-3.5 h-3.5 text-[#39FF14]" />
              </button>
              {hasSavedState && (
                <button
                  type="button"
                  onClick={() => void handleLoadState()}
                  className="px-2 py-1.5 rounded-lg bg-[#122019] border border-[#39FF14]/50 text-[#39FF14] text-[11px] font-semibold"
                >
                  Load
                </button>
              )}
            </>
          )}

          {/* Seletor de proporção sem corte */}
          <button
            type="button"
            onClick={handleCycleAspect}
            className="px-2 py-1.5 rounded-lg bg-[#121D17] border border-[#243B2E] text-[#CFE2D7] hover:border-[#39FF14] font-mono text-[11px]"
            title="Alternar proporção da imagem"
          >
            {aspectMode === 'auto' ? 'Auto' : aspectMode === '4:3' ? '4:3' : 'Cheia'}
          </button>

          {showController && (
            <div className="hidden sm:flex items-center rounded-lg bg-[#080D0B] border border-[#1D3025] p-0.5">
              {(
                [
                  { id: 'grande', label: 'G' },
                  { id: 'extra', label: 'GG' },
                  { id: 'gigante', label: 'GGG' },
                ] as { id: ControllerScalePreset; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  title={`Tamanho do controle: ${opt.label}`}
                  onClick={() => setScalePreset(opt.id)}
                  className={`px-2 py-0.5 rounded-md font-mono font-bold text-[11px] transition-colors ${
                    scalePreset === opt.id
                      ? 'bg-[#39FF14] text-[#050807]'
                      : 'text-[#8CA396] hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}

          {hasBluetoothPad && (
            <button
              type="button"
              onClick={() => setAutoHideOnBt((v) => !v)}
              className={`px-2 py-1.5 rounded-lg border text-[11px] flex items-center gap-1 ${
                autoHideOnBt
                  ? 'bg-[#102517] border-[#39FF14]/50 text-[#39FF14]'
                  : 'bg-[#121D17] border-[#243B2E] text-[#8CA396]'
              }`}
              title="Ocultar controle de toque automaticamente com Bluetooth"
            >
              <Gamepad2 className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowController((v) => !v)}
            className="px-2 py-1.5 rounded-lg bg-[#121D17] border border-[#243B2E] text-[#CFE2D7] hover:border-[#39FF14]"
            title="Mostrar ou ocultar controle de toque"
          >
            {showController ? (
              <EyeOff className="w-3.5 h-3.5 text-[#39FF14]" />
            ) : (
              <Eye className="w-3.5 h-3.5 text-[#39FF14]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => void lockLandscape()}
            className="px-2 py-1.5 rounded-lg bg-[#121D17] border border-[#243B2E] text-[#CFE2D7] hover:border-[#39FF14]"
            title="Girar para horizontal"
          >
            <RotateCw className="w-3.5 h-3.5 text-[#39FF14]" />
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            className="px-3 py-1.5 rounded-lg bg-[#39FF14] text-[#050807] font-bold hover:bg-[#52FF33] flex items-center gap-1 whitespace-nowrap bv-neon-glow"
            title="Tela cheia segura (sem travar o vídeo)"
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
            <span>{isFullscreen ? 'Sair' : 'Tela Cheia'}</span>
          </button>

          {isFullscreen && (
            <button
              type="button"
              onClick={() => void toggleNativeFullscreen()}
              className="hidden sm:flex px-2 py-1.5 rounded-lg bg-[#121D17] border border-[#243B2E] text-[#CFE2D7] hover:border-[#39FF14] items-center gap-1 text-[11px]"
              title="Fullscreen nativo do navegador (opcional)"
            >
              {isNativeFullscreen ? 'Janela' : 'Nativo'}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              stopEmulator();
              onCloseRom();
            }}
            className="p-1.5 rounded-lg bg-[#121D17] border border-[#243B2E] text-[#9BB3A5] hover:text-white"
            aria-label="Fechar ROM"
            title="Fechar ROM"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Barra da IA jogando REALMENTE como Player 2 (P1 = Você | P2 = ULTRA ÔMEGA BLAST) */}
      {showP2AiBar && (
        <div className="shrink-0 px-2.5 py-2 rounded-xl bg-[#0A130E] border border-[#1F3A2B] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            {p2AiTier === 'omega' || p2AiTier === 'monstro' || p2AiTier === 'apelao' ? (
              <Flame className="w-4 h-4 text-[#FF3B30] shrink-0" />
            ) : (
              <Users className="w-4 h-4 text-[#39FF14] shrink-0" />
            )}
            <span className="font-semibold text-white">Você (P1) vs IA (P2)</span>
            <span
              className={`font-mono text-[11px] truncate max-w-[260px] ${
                p2AiActive
                  ? p2AutoState.projectileAlert
                    ? 'text-[#FF3B30] font-bold'
                    : p2AiTier === 'omega'
                      ? 'text-amber-300'
                      : p2AiTier === 'monstro' || p2AiTier === 'apelao'
                        ? 'text-[#FF8A80]'
                        : 'text-[#39FF14]'
                  : 'text-[#8CA396]'
              }`}
            >
              {p2AutoState.moveLabel}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {rom.system === 'arcade' && (
              <button
                type="button"
                disabled={coreStatus !== 'running'}
                onClick={() => {
                  p2AiRef.current?.insertCoinP2();
                  flashNotice('Ficha inserida no Player 2!');
                }}
                className="px-2 py-1 rounded-lg bg-[#1A160B] border border-amber-500/50 text-amber-300 hover:border-amber-300 text-[11px] font-semibold flex items-center gap-1 disabled:opacity-45"
                title="Inserir ficha (COIN/SELECT) no Player 2"
              >
                <Coins className="w-3 h-3" />
                Ficha P2
              </button>
            )}

            <button
              type="button"
              disabled={coreStatus !== 'running'}
              onClick={() => {
                p2AiRef.current?.joinAsPlayer2();
                flashNotice('START enviado ao Player 2! Escolha seu lutador como P1.');
              }}
              className="px-2.5 py-1 rounded-lg bg-[#122019] border border-[#2C4A3A] text-white hover:border-[#39FF14] text-[11px] font-semibold flex items-center gap-1 disabled:opacity-45"
              title="Pressiona START exclusivamente no Player 2 para entrar no modo Versus / 2P"
            >
              <UserPlus className="w-3 h-3 text-[#39FF14]" />
              Entrar P2
            </button>

            <button
              type="button"
              disabled={coreStatus !== 'running'}
              onClick={() => {
                p2AiRef.current?.pickRandomFighter();
                flashNotice('Seleção P2 enviada; use na tela de escolha do jogo.');
              }}
              className="px-2.5 py-1 rounded-lg bg-[#122019] border border-[#2C4A3A] text-[#CFE2D7] hover:border-[#39FF14] text-[11px] flex items-center gap-1 disabled:opacity-45"
              title="Faz o P2 avançar uma posição no cursor e confirmar; requer tela de seleção do jogo"
            >
              <Sparkles className="w-3 h-3 text-[#39FF14]" />
              Escolher P2
            </button>

            <button
              type="button"
              disabled={coreStatus !== 'running'}
              onClick={() => {
                p2AiRef.current?.pickDifferentFighterAfterLoss();
                flashNotice('Tentando escolher outro lutador P2; precisa estar na tela de seleção.');
              }}
              className="px-2.5 py-1 rounded-lg bg-[#21120E] border border-[#70402A] text-orange-200 hover:border-orange-300 text-[11px] flex items-center gap-1 disabled:opacity-45"
              title="Depois de uma derrota, na tela de seleção, avança o cursor para tentar escolher outro lutador"
            >
              <Sparkles className="w-3 h-3 text-orange-300" />
              Trocar P2
            </button>

            <button
              type="button"
              disabled={!p2AiActive}
              onClick={() => flashNotice(p2AiRef.current?.recordCompetitionResult('win') ?? 'Ative a IA P2 para registrar o resultado.')}
              className="px-2 py-1 rounded-lg bg-[#102319] border border-[#39FF14]/50 text-[#9DFF8A] text-[11px] disabled:opacity-40"
              title="Registra manualmente a vitória do P2 nesta partida; salva estatística anual local por jogo e ajusta as estratégias usadas"
            >
              P2 venceu
            </button>
            <button
              type="button"
              disabled={!p2AiActive}
              onClick={() => flashNotice(p2AiRef.current?.recordCompetitionResult('loss') ?? 'Ative a IA P2 para registrar o resultado.')}
              className="px-2 py-1 rounded-lg bg-[#21120E] border border-[#70402A] text-orange-200 text-[11px] disabled:opacity-40"
              title="Registra a derrota do P2 e tenta automaticamente avançar para outro personagem; depende da tela de seleção desta ROM"
            >
              P2 perdeu
            </button>
            <span className="px-2 py-1 rounded-lg border border-[#22362B] bg-[#0E1612] text-[#9BC0AA] font-mono text-[10px]">
              {p2AiRef.current?.getCompetitionRecordText() ?? 'COMP 0V/0D · 0%'}
            </span>

            {/* Indicador automático de leitura visual e de comandos */}
            <span
              className={`px-2 py-1 rounded-lg border font-mono text-[11px] ${
                p2AiActive && p2AutoState.projectileAlert
                  ? 'bg-[#2E0F0F] border-[#FF3B30] text-[#FF8A80]'
                  : 'bg-[#0E1612] border-[#22362B] text-[#9BC0AA]'
              }`}
              title={`Perfil automático pela ROM: ${rom.displayName}; sistema ${rom.system}; núcleo ativo ${loadedCoreLabel}. A leitura usa nome/identificação registrada da ROM e heurísticas, não decodifica o código interno universalmente.`}
            >
              AUTO · {P2_GENRE_LABELS[resolvedP2Genre]} · {loadedCoreLabel}
              {p2AiActive
                ? ` · P1: ${p2AutoState.p1StyleLabel} · ${p2AutoState.strategyLabel} · ${p2AutoState.facing === 'left' ? '←' : '→'} · ${p2AutoState.activeButtonsText}`
                : ''}
            </span>

            <select
              value={p2AiTier}
              onChange={(e) => setP2AiTier(e.target.value as P2AiTier)}
              title="Perfil da IA Player 2; Competitivo ainda não foi validado em torneios"
              className={`px-2 py-1 rounded-lg bg-[#0E1612] border font-mono text-[11px] font-semibold ${
                p2AiTier === 'competitivo'
                  ? 'border-fuchsia-400 text-fuchsia-200'
                  : p2AiTier === 'omega'
                  ? 'border-amber-400 text-amber-300'
                  : p2AiTier === 'monstro'
                    ? 'border-[#FF3B30] text-[#FF6961]'
                    : p2AiTier === 'apelao'
                      ? 'border-[#FF5F56]/70 text-[#FF8A80]'
                      : 'border-[#22362B] text-[#39FF14]'
              }`}
            >
              <option value="desafiante">Desafiante</option>
              <option value="champion">Champion Pro</option>
              <option value="apelao">Apelão MAX</option>
              <option value="monstro">MONSTRO EVO</option>
              <option value="omega">ULTRA ÔMEGA BLAST</option>
              <option value="competitivo">Competitivo</option>
            </select>
            {p2AiTier === 'competitivo' && (
              <span className="text-[10px] text-fuchsia-200" title="Perfil com decisões mais frequentes e adaptação local. Ainda não foi validado em torneios.">
                Ainda não validado em torneios
              </span>
            )}

            {p2AiActive ? (
              <button
                type="button"
                onClick={() => stopPartnerAi(true)}
                className="px-3 py-1 rounded-lg bg-red-600 hover:bg-red-500 text-white font-bold text-[11px] flex items-center gap-1"
              >
                <Square className="w-3 h-3 fill-current" />
                Parar IA P2
              </button>
            ) : (
              <button
                type="button"
                disabled={coreStatus !== 'running'}
                onClick={() => {
                  setP2AiActive(true);
                  flashNotice(
                    `IA Player 2 ativada (${P2_TIER_LABELS[p2AiTier]} · ${P2_GENRE_LABELS[resolvedP2Genre]}). Você é o P1!`
                  );
                }}
                className={`px-3 py-1 rounded-lg font-bold text-[11px] flex items-center gap-1 disabled:opacity-45 ${
                  p2AiTier === 'competitivo'
                    ? 'bg-gradient-to-r from-fuchsia-500 to-violet-500 hover:opacity-95 text-white'
                    : p2AiTier === 'omega'
                    ? 'bg-gradient-to-r from-[#FF3B30] to-amber-500 hover:opacity-95 text-[#050807]'
                    : p2AiTier === 'monstro' || p2AiTier === 'apelao'
                      ? 'bg-[#FF3B30] hover:bg-[#ff5e54] text-white'
                      : 'bg-[#39FF14] hover:bg-[#52FF33] text-[#050807]'
                }`}
              >
                <Swords className="w-3 h-3" />
                Lutar vs IA P2
              </button>
            )}
          </div>
        </div>
      )}

      {(lastOrientationMsg || stateNotice) && (
        <div className="shrink-0 px-3 py-1.5 rounded-lg bg-[#102016] border border-[#39FF14]/40 text-xs text-[#39FF14]">
          {stateNotice ?? lastOrientationMsg}
        </div>
      )}

      {/* Viewport REAL sincronizado: imagem NUNCA corta na tela pequena nem na tela cheia */}
      <div
        ref={viewportRef}
        className={`relative w-full rounded-2xl border border-[#21362A] bg-black overflow-hidden flex items-center justify-center ${
          isFullscreen
            ? 'flex-1 min-h-0 min-w-0'
            : 'h-[48vh] min-h-[240px] sm:h-[54vh] sm:min-h-[340px] max-h-[560px]'
        }`}
      >
        {/* Caixa interna travada na proporção nativa real do jogo (canvas criado por execução) */}
        <div
          style={
            frameSize
              ? { width: `${frameSize.width}px`, height: `${frameSize.height}px` }
              : { width: '100%', height: '100%' }
          }
          className="relative flex items-center justify-center bg-black shrink-0"
        >
          <div
            ref={stageRef}
            className="w-full h-full flex items-center justify-center bg-black"
          />

          {controlConfig.crtScanlines && coreStatus === 'running' && (
            <div className="pointer-events-none absolute inset-0 bv-scanlines opacity-30" />
          )}
        </div>

        {/* Overlay de carregamento real do núcleo WASM */}
        {coreStatus === 'loading' && (
          <div className="absolute inset-0 bg-[#050807]/90 flex flex-col items-center justify-center p-6 text-center gap-3">
            <Loader2 className="w-9 h-9 text-[#39FF14] animate-spin" />
            <div className="space-y-1 max-w-md">
              <p className="font-display font-bold text-base text-white">
                Iniciando {rom.displayName}
              </p>
              <p className="text-xs text-[#9BB3A5]">{statusMessage}</p>
              <p className="font-mono text-[11px] text-[#6C8577]">
                {sys.name} · CRC32 {rom.crc32}
              </p>
            </div>
          </div>
        )}

        {/* Overlay de erro real com ações rápidas (trocar núcleo / importar BIOS) */}
        {coreStatus === 'error' && (
          <div className="absolute inset-0 bg-[#050807]/95 flex flex-col items-center justify-center p-6 text-center gap-4 overflow-y-auto">
            <AlertTriangle className="w-9 h-9 text-amber-400" />
            <div className="space-y-1.5 max-w-lg">
              <h2 className="font-display font-bold text-lg text-white">
                O núcleo não conseguiu iniciar esta ROM
              </h2>
              <p className="text-xs text-amber-200/90 leading-relaxed">{errorMessage}</p>
              {needsNeoGeoBios && (
                <p className="text-xs text-[#9BB3A5]">
                  Este título Neo Geo exige a BIOS{' '}
                  <span className="font-mono text-white">neogeo.zip</span> no Cofre local.
                </p>
              )}
            </div>

            <input
              ref={biosInputRef}
              type="file"
              accept=".zip,.bin,.rom"
              className="hidden"
              onChange={(e) => {
                void handleImportBiosQuick(e.target.files);
                e.target.value = '';
              }}
            />

            <div className="flex flex-wrap items-center justify-center gap-2.5 text-xs">
              <button
                type="button"
                onClick={() => setLaunchAttempt((n) => n + 1)}
                className="px-4 py-2 rounded-lg bg-[#39FF14] text-[#050807] font-bold hover:bg-[#52FF33]"
              >
                Tentar Novamente
              </button>
              {needsNeoGeoBios && (
                <button
                  type="button"
                  onClick={() => biosInputRef.current?.click()}
                  className="px-3.5 py-2 rounded-lg bg-[#122019] border border-[#39FF14]/60 text-[#39FF14] font-semibold flex items-center gap-1.5"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Importar neogeo.zip
                </button>
              )}
              <button
                type="button"
                onClick={() => navigate('rom-checker')}
                className="px-3.5 py-2 rounded-lg bg-[#121D17] border border-[#243B2E] text-white hover:border-[#39FF14] flex items-center gap-1.5"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[#39FF14]" />
                ROM Checker
              </button>
              <button
                type="button"
                onClick={() => navigate('settings')}
                className="px-3.5 py-2 rounded-lg bg-[#121D17] border border-[#243B2E] text-[#CFE2D7] hover:border-[#39FF14] flex items-center gap-1.5"
              >
                <Smartphone className="w-3.5 h-3.5 text-[#39FF14]" />
                Android SDK
              </button>
              <button
                type="button"
                onClick={() => navigate('library')}
                className="px-3.5 py-2 rounded-lg bg-[#121D17] border border-[#243B2E] text-[#9BB3A5] hover:text-white flex items-center gap-1.5"
              >
                <FolderOpen className="w-3.5 h-3.5 text-[#39FF14]" />
                Biblioteca
              </button>
            </div>
          </div>
        )}

        {/* Badge de Pausa */}
        {coreStatus === 'paused' && (
          <div className="absolute inset-0 bg-black/65 flex flex-col items-center justify-center gap-3">
            <p className="font-display font-bold text-2xl text-white">Pausado</p>
            <button
              type="button"
              onClick={handlePauseToggle}
              className="px-5 py-2.5 rounded-lg bg-[#39FF14] text-[#050807] font-bold text-sm flex items-center gap-2"
            >
              <Play className="w-4 h-4" />
              Continuar
            </button>
          </div>
        )}
      </div>

      {/* Controle Grande Estilo DS4 (fica recolhido se quiser usar 100% da tela com Bluetooth) */}
      {showController && (
        <div className={isFullscreen ? 'shrink-0 max-h-[42dvh] overflow-y-auto overscroll-contain' : ''}>
          <Ds4VirtualController
            scalePreset={isFullscreen ? 'grande' : scalePreset}
            opacity={controlConfig.gamepadOpacity}
            activeButtons={activeButtons}
            onButtonChange={handleButtonChange}
            onAnalogChange={handleAnalogChange}
            onMenuPress={handlePauseToggle}
            isFullscreen={isFullscreen}
          />
        </div>
      )}
    </div>
  );
};
