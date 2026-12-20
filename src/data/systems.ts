import {
  ArcadeCoreSpec,
  ChampionshipState,
  ControlConfig,
  NotificationPreferences,
  RetroSystemId,
  RetroSystemSpec,
} from '../types/bytevortex';

export const RETRO_SYSTEMS: RetroSystemSpec[] = [
  {
    id: 'snes',
    name: 'Super Nintendo (SNES)',
    shortName: 'SNES',
    manufacturer: 'Nintendo',
    releaseYear: 1990,
    extensions: ['.sfc', '.smc', '.fig', '.swc'],
    defaultCore: 'Snes9x (Núcleo Interno)',
    supportedCores: ['Snes9x (Núcleo Interno)', 'bsnes Balanced'],
    description:
      'Console 16-bit clássico com suporte a cabeçalhos LoROM, HiROM e detecção automática de cabeçalho SMC de 512 bytes.',
    nativeResolution: '256×224',
  },
  {
    id: 'megadrive',
    name: 'Sega Mega Drive',
    shortName: 'Mega Drive',
    manufacturer: 'Sega',
    releaseYear: 1988,
    extensions: ['.md', '.gen', '.smd', '.bin'],
    defaultCore: 'Genesis Plus GX (Núcleo Interno)',
    supportedCores: ['Genesis Plus GX (Núcleo Interno)', 'PicoDrive'],
    description:
      'Arquitetura 16-bit Motorola 68000 com validação de assinatura SEGA em 0x100 e suporte a 6 botões.',
    nativeResolution: '320×224',
  },
  {
    id: 'gba',
    name: 'Game Boy Advance',
    shortName: 'GBA',
    manufacturer: 'Nintendo',
    releaseYear: 2001,
    extensions: ['.gba'],
    defaultCore: 'mGBA (Núcleo Interno)',
    supportedCores: ['mGBA (Núcleo Interno)', 'VBA-M'],
    requiredBios: ['gba_bios.bin (opcional — HLE suportado)'],
    description:
      'Portátil 32-bit ARM7 com leitura real de título interno (0xA0) e código do cartucho (0xAC).',
    nativeResolution: '240×160',
  },
  {
    id: 'arcade',
    name: 'Arcade',
    shortName: 'Arcade',
    manufacturer: 'Neo Geo / CPS / MAME',
    releaseYear: 1990,
    extensions: ['.zip', '.7z'],
    defaultCore: 'FinalBurn Neo',
    supportedCores: [
      'FinalBurn Neo',
      'MAME 2003 Plus',
      'MAME 2003',
      'MAME 2010',
      'MAME 2000',
      'MAME 2013',
      'MAME 2013 Plus',
    ],
    requiredBios: ['neogeo.zip (obrigatório para jogos Neo Geo)'],
    description:
      'Interface Arcade própria da ByteVortex com múltiplos núcleos licenciados e prioridade para Neo Geo, KOF 2002 e Metal Slug 3.',
    nativeResolution: '320×224',
  },
  {
    id: 'nes',
    name: 'Nintendo NES',
    shortName: 'NES',
    manufacturer: 'Nintendo',
    releaseYear: 1983,
    extensions: ['.nes', '.fds', '.unf'],
    defaultCore: 'FCEUmm (Núcleo Interno)',
    supportedCores: ['FCEUmm (Núcleo Interno)', 'Nestopia UE'],
    description:
      'Clássico 8-bit com verificação real de cabeçalho iNES (NES\\x1A), bancos PRG/CHR e identificação de Mapper.',
    nativeResolution: '256×240',
  },
  {
    id: 'gameboy',
    name: 'Game Boy',
    shortName: 'Game Boy',
    manufacturer: 'Nintendo',
    releaseYear: 1989,
    extensions: ['.gb', '.gbc'],
    defaultCore: 'Gambatte (Núcleo Interno)',
    supportedCores: ['Gambatte (Núcleo Interno)', 'SameBoy'],
    description:
      'Suporte a Game Boy clássico (DMG) e Game Boy Color (GBC) com validação do checksum de cabeçalho em 0x14D.',
    nativeResolution: '160×144',
  },
  {
    id: 'mastersystem',
    name: 'Sega Master System',
    shortName: 'Master System',
    manufacturer: 'Sega',
    releaseYear: 1985,
    extensions: ['.sms', '.sg'],
    defaultCore: 'Genesis Plus GX (SMS)',
    supportedCores: ['Genesis Plus GX (SMS)', 'SMS Plus GX'],
    description:
      'Console 8-bit da Sega com detecção automática de assinatura TMR SEGA em 0x7FF0.',
    nativeResolution: '256×192',
  },
];

export const SYSTEM_BY_ID: Record<RetroSystemId, RetroSystemSpec> = RETRO_SYSTEMS.reduce(
  (acc, sys) => {
    acc[sys.id] = sys;
    return acc;
  },
  {} as Record<RetroSystemId, RetroSystemSpec>
);

export const ARCADE_CORES: ArcadeCoreSpec[] = [
  {
    id: 'fbneo',
    name: 'FinalBurn Neo',
    romsetVersion: 'FBNeo v1.0.0.3+',
    status: 'ready_profile',
    license: 'Licença FBNeo (uso não-comercial compatível)',
    bestFor: ['Neo Geo MVS/AES', 'KOF 2002 Magic Plus II', 'KOF 2002', 'Metal Slug 3', 'CPS-1 / CPS-2 / CPS-3'],
    neogeoSupport: 'Excelente',
    notes:
      'Núcleo prioritário para Neo Geo, suporte nativo a hacks descriptografados (Magic Plus II) e latência ultrabaixa para GameController.',
  },
  {
    id: 'mame2003plus',
    name: 'MAME 2003 Plus',
    romsetVersion: '0.78+ Expandido',
    status: 'ready_profile',
    license: 'MAME License (compatível com Libretro)',
    bestFor: ['Neo Geo', 'Metal Slug 3', 'KOF 2002', 'Clássicos anos 80/90', 'Dispositivos Android intermediários'],
    neogeoSupport: 'Excelente',
    notes:
      'Excelente equilíbrio entre desempenho em Android e ampla compatibilidade com conjuntos de ROMs 0.78 atualizados.',
  },
  {
    id: 'mame2003',
    name: 'MAME 2003',
    romsetVersion: '0.78',
    status: 'ready_profile',
    license: 'MAME License',
    bestFor: ['Conjuntos MAME 0.78 padrão', 'Arcades clássicos 1979–2002'],
    neogeoSupport: 'Bom',
    notes: 'Referência estável para romsets 0.78 originais sem patches extras.',
  },
  {
    id: 'mame2010',
    name: 'MAME 2010',
    romsetVersion: '0.139',
    status: 'ready_profile',
    license: 'MAME License',
    bestFor: ['Conjuntos MAME 0.139', 'Placas avançadas e jogos posteriores a 2003'],
    neogeoSupport: 'Bom',
    notes: 'Requer romset 0.139; recomendado para títulos não presentes em 0.78.',
  },
  {
    id: 'mame2000',
    name: 'MAME 2000',
    romsetVersion: '0.37b5',
    status: 'ready_profile',
    license: 'MAME License',
    bestFor: ['Hardware Android de entrada', 'Conjuntos leves 0.37b5'],
    neogeoSupport: 'Parcial',
    notes:
      'Baixíssimo uso de CPU, porém não suporta jogos Neo Geo mais recentes como KOF 2002 ou Metal Slug 3.',
  },
  {
    id: 'mame2013',
    name: 'MAME 2013',
    romsetVersion: '0.149 (Condicional)',
    status: 'conditional_integration',
    license: 'MAME License — sujeito a validação de build JNI compatível',
    bestFor: ['Conjuntos MAME 0.149', 'Uso condicional conforme ABI ARM64'],
    neogeoSupport: 'Condicional',
    notes:
      'Ativado apenas quando biblioteca nativa licenciada compatível estiver validada no dispositivo.',
  },
  {
    id: 'mame2013plus',
    name: 'MAME 2013 Plus',
    romsetVersion: '0.149+ (Condicional)',
    status: 'conditional_integration',
    license: 'MAME License — sujeito a validação de build JNI compatível',
    bestFor: ['Conjuntos 0.149 expandidos', 'Integração condicional ARM64'],
    neogeoSupport: 'Condicional',
    notes:
      'Disponível somente mediante integração compatível verificada; recomenda-se FinalBurn Neo ou MAME 2003 Plus para Neo Geo.',
  },
];

export interface PriorityArcadeProfile {
  shortNames: string[];
  officialTitle: string;
  system: 'arcade';
  platform: 'Neo Geo MVS';
  parentSet: string | null;
  requiredBios: string[];
  recommendedCore: string;
  alternativeCores: string[];
  romsetHint: string;
  expectedFilePatterns: string[];
  isPriorityNeoGeo: boolean;
  diagnosticNotes: string;
}

export const PRIORITY_ARCADE_PROFILES: PriorityArcadeProfile[] = [
  {
    shortNames: ['kf2k2mp2', 'kof2002mp2', 'kof2k2mp2', 'kof2002_magic_plus_2'],
    officialTitle: 'The King of Fighters 2002 Magic Plus II',
    system: 'arcade',
    platform: 'Neo Geo MVS',
    parentSet: 'kof2002.zip',
    requiredBios: ['neogeo.zip'],
    recommendedCore: 'FinalBurn Neo',
    alternativeCores: ['MAME 2003 Plus', 'MAME 2010'],
    romsetHint: 'FBNeo / MAME 0.78+ (Clone ou Non-Merged)',
    expectedFilePatterns: ['265-p1', '265-p2', 'kf2k2mp2', 'p1', 'c1', 's1', 'm1', 'v1'],
    isPriorityNeoGeo: true,
    diagnosticNotes:
      'Versão hack/bootleg amplamente jogada. Em conjuntos Split, exige o parent kof2002.zip e a BIOS neogeo.zip na mesma pasta. Em conjuntos Non-Merged, todos os arquivos C/V/M/P ficam dentro do próprio .zip.',
  },
  {
    shortNames: ['kof2002', 'kof2k2', 'kof2002nd'],
    officialTitle: 'The King of Fighters 2002',
    system: 'arcade',
    platform: 'Neo Geo MVS',
    parentSet: null,
    requiredBios: ['neogeo.zip'],
    recommendedCore: 'FinalBurn Neo',
    alternativeCores: ['MAME 2003 Plus', 'MAME 2010'],
    romsetHint: 'FBNeo / MAME 0.78+ / 0.139',
    expectedFilePatterns: ['265-p1', '265-p2', '265-m1', '265-v1', '265-c1', '265-c2'],
    isPriorityNeoGeo: true,
    diagnosticNotes:
      'Set parent oficial do KOF 2002 (NGM-265). Requer BIOS neogeo.zip válida (sp-s2.sp1, sfix.sfix, 000-lo.lo).',
  },
  {
    shortNames: ['mslug3', 'mslug3h', 'mslug3n', 'mslug3b6'],
    officialTitle: 'Metal Slug 3',
    system: 'arcade',
    platform: 'Neo Geo MVS',
    parentSet: null,
    requiredBios: ['neogeo.zip'],
    recommendedCore: 'FinalBurn Neo',
    alternativeCores: ['MAME 2003 Plus', 'MAME 2010'],
    romsetHint: 'FBNeo / MAME 0.78+ / 0.139',
    expectedFilePatterns: ['256-p1', '256-p2', '256-m1', '256-v1', '256-c1', '256-c2'],
    isPriorityNeoGeo: true,
    diagnosticNotes:
      'Set Neo Geo NGM-256 (Metal Slug 3). Evite MAME 2000 (incompatível com criptografia SMA/CMC42); utilize FinalBurn Neo ou MAME 2003 Plus.',
  },
  {
    shortNames: ['kof98', 'kof98h', 'kof98k'],
    officialTitle: 'The King of Fighters ’98',
    system: 'arcade',
    platform: 'Neo Geo MVS',
    parentSet: null,
    requiredBios: ['neogeo.zip'],
    recommendedCore: 'FinalBurn Neo',
    alternativeCores: ['MAME 2003 Plus', 'MAME 2003'],
    romsetHint: 'FBNeo / MAME 0.78+',
    expectedFilePatterns: ['242-p1', '242-c1', '242-v1', '242-m1'],
    isPriorityNeoGeo: true,
    diagnosticNotes: 'Clássico Neo Geo NGM-242 compatível com FBNeo e MAME 2003 Plus.',
  },
  {
    shortNames: ['mslug', 'mslug2', 'mslugx', 'mslug4', 'mslug5'],
    officialTitle: 'Metal Slug Series (Neo Geo)',
    system: 'arcade',
    platform: 'Neo Geo MVS',
    parentSet: null,
    requiredBios: ['neogeo.zip'],
    recommendedCore: 'FinalBurn Neo',
    alternativeCores: ['MAME 2003 Plus', 'MAME 2010'],
    romsetHint: 'FBNeo / MAME 0.78+',
    expectedFilePatterns: ['p1', 'c1', 'm1', 'v1'],
    isPriorityNeoGeo: true,
    diagnosticNotes: 'Série Metal Slug para placa Neo Geo MVS. Requer neogeo.zip intacto no Cofre de BIOS.',
  },
  {
    shortNames: ['garou', 'garouh', 'samsho2', 'lastblad', 'lastbld2', 'svc', 'kof97', 'blazstar'],
    officialTitle: 'Clássico Neo Geo MVS',
    system: 'arcade',
    platform: 'Neo Geo MVS',
    parentSet: null,
    requiredBios: ['neogeo.zip'],
    recommendedCore: 'FinalBurn Neo',
    alternativeCores: ['MAME 2003 Plus', 'MAME 2010'],
    romsetHint: 'FBNeo / MAME 0.78+',
    expectedFilePatterns: ['p1', 'c1', 'v1', 'm1'],
    isPriorityNeoGeo: true,
    diagnosticNotes: 'Título Neo Geo MVS reconhecido. Requer neogeo.zip compatível.',
  },
];

export const NEOGEO_REQUIRED_BIOS_ENTRIES = ['sfix.sfix', '000-lo.lo', 'sm1.sm1', 'sp-s2.sp1'];

export const DEFAULT_CONTROL_CONFIG: ControlConfig = {
  keyMap: {
    UP: 'KeyW',
    DOWN: 'KeyS',
    LEFT: 'KeyA',
    RIGHT: 'KeyD',
    A: 'KeyJ',
    B: 'KeyK',
    X: 'KeyU',
    Y: 'KeyI',
    L: 'KeyQ',
    R: 'KeyE',
    START: 'Enter',
    SELECT: 'ShiftRight',
  },
  gamepadScale: 1,
  gamepadOpacity: 0.92,
  aiActionIntervalMs: 110,
  crtScanlines: true,
  audioEnabled: true,
  audioVolume: 0.45,
  arcadeAspect: '4:3',
  arcadeRegion: 'World',
};

export const INITIAL_CHAMPIONSHIP_STATE: ChampionshipState = {
  seasonYear: 2026,
  seasonStatus: 'inscricoes_abertas',
  isUserEnrolled: false,
  enrolledAt: null,
  selectedSystems: ['arcade', 'snes', 'megadrive'],
  officialCalendar: [
    {
      id: 'evt-2026-reg',
      title: 'Abertura Oficial das Inscrições — Temporada 2026',
      phase: 'inscricoes',
      dateIso: '2026-12-22',
      timeLabel: '19:00 BRT',
      systems: ['arcade', 'snes', 'megadrive', 'gba', 'nes', 'gameboy', 'mastersystem'],
      featuredGames: ['The King of Fighters 2002 Magic Plus II', 'Metal Slug 3', 'Arena Clássica 16-Bit'],
      status: 'em_andamento',
    },
    {
      id: 'evt-2026-qual',
      title: 'Qualificatórias Homologadas vs Champion AI',
      phase: 'qualificatorias',
      dateIso: '2026-12-28',
      timeLabel: '20:00 BRT',
      systems: ['arcade', 'snes', 'megadrive'],
      featuredGames: ['The King of Fighters 2002', 'The King of Fighters 2002 Magic Plus II'],
      status: 'agendado',
    },
    {
      id: 'evt-2026-groups',
      title: 'Fase de Grupos Retrô — Pontuação Auditada pelo Juiz Virtual',
      phase: 'fase_grupos',
      dateIso: '2027-01-10',
      timeLabel: '18:30 BRT',
      systems: ['arcade', 'snes', 'gba', 'nes'],
      featuredGames: ['Metal Slug 3', 'Clássicos SNES & Mega Drive'],
      status: 'agendado',
    },
    {
      id: 'evt-2026-final',
      title: 'Grande Final — ByteVortex Retro Championship',
      phase: 'final',
      dateIso: '2027-01-24',
      timeLabel: '21:00 BRT',
      systems: ['arcade', 'snes', 'megadrive'],
      featuredGames: ['The King of Fighters 2002 Magic Plus II', 'Metal Slug 3'],
      status: 'agendado',
    },
  ],
  pendingProposal: null,
  prizes: {
    firstPlace: 'Troféu Oficial ByteVortex + Insígnia Campeão Anual + Controle Arcade Pro',
    secondPlace: 'Medalha Vice-Campeão ByteVortex + Destaque no Hall da Fama',
    thirdPlace: 'Medalha Bronze Retrô + Perfil Verificado Temporada',
    mvpAiChallenger: 'Título Desafiante Supremo da Champion AI',
  },
  nextSeasonYear: 2027,
  nextSeasonPrepared: false,
  seasonArchive: [],
};

export const CHAMPIONSHIP_REGULATIONS: { section: string; rules: string[] }[] = [
  {
    section: '1. Elegibilidade e Sistemas Oficiais',
    rules: [
      'Apenas os 7 sistemas retrô clássicos suportados pela ByteVortex (SNES, Mega Drive, GBA, Arcade, NES, Game Boy e Master System) são elegíveis.',
      'Cada competidor deve utilizar suas próprias ROMs pessoais legalmente obtidas e previamente validadas pelo ByteVortex ROM Checker.',
      'Nenhuma ROM ou arquivo BIOS protegido é distribuído pela plataforma.',
    ],
  },
  {
    section: '2. Formato das Partidas contra a Champion AI',
    rules: [
      'As partidas oficiais ocorrem em melhor de 3 rounds com controle local direto e zero assistência automática durante o desafio oficial.',
      'O jogador pode pausar no máximo 2 vezes por partida por motivos técnicos; pausas excessivas são registradas pelo ByteVortex Referee.',
      'Vitória concede 100 pontos oficiais; empate concede 40 pontos; derrota com pontuação competitiva concede 15 pontos de participação.',
    ],
  },
  {
    section: '3. Auditoria do Juiz Virtual (ByteVortex Referee)',
    rules: [
      'Todas as partidas oficiais são acompanhadas de forma independente pelo módulo ByteVortex Referee.',
      'Interrupções inesperadas, fechamento forçado ou anomalias na taxa de comandos ficam registradas com timestamp verificável.',
      'O Juiz Virtual não altera resultados sem evidências verificáveis e qualquer decisão pode ser submetida à revisão humana.',
    ],
  },
  {
    section: '4. Calendário Dinâmico e Encerramento',
    rules: [
      'O Organizador Inteligente propõe datas, horários e formatos de competição, mas somente entram em vigor após aprovação do administrador.',
      'Ao encerramento da temporada anual, o ranking é arquivado e a temporada seguinte é preparada automaticamente sem necessidade de reinstalação.',
    ],
  },
];

export const DEFAULT_NOTIFICATION_PREFS: NotificationPreferences = {
  permissionStatus: 'default',
  remotePushPrepared: true,
  categories: {
    registrationOpen: true,
    calendarPublished: true,
    officialDate: true,
    countdown: true,
    competitionStart: true,
    matchSchedules: true,
    results: true,
    standings: true,
    nextSeason: true,
  },
};

export const ASSET_IMAGES = {
  heroArena: '/src/assets/images/hero_bytevortex_arena_1797799691142.jpg',
  arcadeCore: '/src/assets/images/arcade_cabinet_core_1797799691269.jpg',
  trophyEmblem: '/src/assets/images/championship_trophy_emblem_1797799691634.jpg',
};
