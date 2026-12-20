import {
  BiosEntry,
  IntegrityStatus,
  RetroSystemId,
  RomCheckIssue,
  RomCheckReport,
  RomEntry,
  ZipEntryMeta,
} from '../types/bytevortex';
import {
  NEOGEO_REQUIRED_BIOS_ENTRIES,
  PRIORITY_ARCADE_PROFILES,
  RETRO_SYSTEMS,
} from '../data/systems';

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

export function computeCrc32(bytes: Uint8Array): string {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return ((crc ^ 0xffffffff) >>> 0).toString(16).toUpperCase().padStart(8, '0');
}

export async function computeSha1(buffer: ArrayBuffer): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const hashBuffer = await crypto.subtle.digest('SHA-1', buffer);
    const arr = new Uint8Array(hashBuffer);
    return Array.from(arr)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase();
  }
  return 'INDISPONÍVEL_SEM_WEBCRYPTO';
}

export function parseZipDirectory(bytes: Uint8Array): ZipEntryMeta[] {
  const entries: ZipEntryMeta[] = [];
  if (bytes.length < 22) return entries;

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const decoder = new TextDecoder('utf-8', { fatal: false });

  const maxScan = Math.max(0, bytes.length - 65557);
  let eocdOffset = -1;
  for (let i = bytes.length - 22; i >= maxScan; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }

  if (eocdOffset !== -1) {
    const totalEntries = view.getUint16(eocdOffset + 10, true);
    const cdOffset = view.getUint32(eocdOffset + 16, true);
    let ptr = cdOffset;

    for (let i = 0; i < totalEntries && ptr + 46 <= bytes.length; i++) {
      if (view.getUint32(ptr, true) !== 0x02014b50) break;
      const compressionMethod = view.getUint16(ptr + 10, true);
      const crc = view.getUint32(ptr + 16, true).toString(16).toUpperCase().padStart(8, '0');
      const compressedSize = view.getUint32(ptr + 20, true);
      const uncompressedSize = view.getUint32(ptr + 24, true);
      const nameLen = view.getUint16(ptr + 28, true);
      const extraLen = view.getUint16(ptr + 30, true);
      const commentLen = view.getUint16(ptr + 32, true);

      const fileName = decoder.decode(bytes.slice(ptr + 46, ptr + 46 + nameLen));
      if (!fileName.endsWith('/')) {
        entries.push({ fileName, crc32: crc, compressedSize, uncompressedSize, compressionMethod });
      }
      ptr += 46 + nameLen + extraLen + commentLen;
    }
    return entries;
  }

  let ptr = 0;
  let guard = 0;
  while (ptr + 30 < bytes.length && guard < 256) {
    guard++;
    if (view.getUint32(ptr, true) !== 0x04034b50) break;
    const compressionMethod = view.getUint16(ptr + 8, true);
    const crc = view.getUint32(ptr + 14, true).toString(16).toUpperCase().padStart(8, '0');
    const compressedSize = view.getUint32(ptr + 18, true);
    const uncompressedSize = view.getUint32(ptr + 22, true);
    const nameLen = view.getUint16(ptr + 26, true);
    const extraLen = view.getUint16(ptr + 28, true);
    const fileName = decoder.decode(bytes.slice(ptr + 30, ptr + 30 + nameLen));
    entries.push({ fileName, crc32: crc, compressedSize, uncompressedSize, compressionMethod });
    if (compressedSize === 0) break;
    ptr += 30 + nameLen + extraLen + compressedSize;
  }

  return entries;
}

function readAscii(bytes: Uint8Array, start: number, length: number): string {
  if (start + length > bytes.length) return '';
  let out = '';
  for (let i = start; i < start + length; i++) {
    const ch = bytes[i];
    if (ch >= 32 && ch <= 126) out += String.fromCharCode(ch);
  }
  return out.replace(/\s+/g, ' ').trim();
}

function getExtension(fileName: string): string {
  const idx = fileName.lastIndexOf('.');
  return idx >= 0 ? fileName.slice(idx).toLowerCase() : '';
}

function getBaseName(fileName: string): string {
  const idx = fileName.lastIndexOf('.');
  return (idx >= 0 ? fileName.slice(0, idx) : fileName).trim();
}

function detectSystemFromExtension(ext: string): RetroSystemId | null {
  for (const sys of RETRO_SYSTEMS) {
    if (sys.extensions.includes(ext)) return sys.id;
  }
  return null;
}

function inspectConsoleHeader(
  system: RetroSystemId,
  bytes: Uint8Array
): { internalTitle: string | null; formatLabel: string; issues: RomCheckIssue[] } {
  const issues: RomCheckIssue[] = [];

  if (system === 'nes') {
    const magic =
      bytes.length >= 16 &&
      bytes[0] === 0x4e &&
      bytes[1] === 0x45 &&
      bytes[2] === 0x53 &&
      bytes[3] === 0x1a;
    if (magic) {
      const prgBanks = bytes[4];
      const chrBanks = bytes[5];
      const mapper = ((bytes[6] & 0xf0) >> 4) | (bytes[7] & 0xf0);
      const isNes2 = (bytes[7] & 0x0c) === 0x08;
      issues.push({
        severity: 'info',
        code: 'INES_VALID',
        title: `Cabeçalho ${isNes2 ? 'NES 2.0' : 'iNES'} válido`,
        detail: `PRG-ROM: ${prgBanks * 16} KB · CHR-ROM: ${chrBanks * 8} KB · Mapper #${mapper}.`,
      });
      return { internalTitle: null, formatLabel: isNes2 ? 'NES 2.0 (.nes)' : 'iNES Padrão (.nes)', issues };
    }
    issues.push({
      severity: 'warning',
      code: 'INES_MISSING_MAGIC',
      title: 'Assinatura iNES (NES\\x1A) não encontrada',
      detail: 'O arquivo não inicia com cabeçalho iNES padrão. Pode estar sem cabeçalho ou corrompido.',
    });
    return { internalTitle: null, formatLabel: 'NES sem cabeçalho', issues };
  }

  if (system === 'gba') {
    if (bytes.length >= 0xc0) {
      const title = readAscii(bytes, 0xa0, 12);
      const gameCode = readAscii(bytes, 0xac, 4);
      let compSum = 0;
      for (let i = 0xa0; i <= 0xbc; i++) compSum = (compSum - bytes[i]) & 0xff;
      compSum = (compSum - 0x19) & 0xff;
      const expectedComp = bytes[0xbd];
      if (compSum === expectedComp) {
        issues.push({
          severity: 'info',
          code: 'GBA_HEADER_OK',
          title: 'Cabeçalho GBA íntegro',
          detail: `Código do cartucho: ${gameCode || 'N/D'} · Complemento 0x${expectedComp.toString(16).toUpperCase()} verificado.`,
        });
      } else {
        issues.push({
          severity: 'warning',
          code: 'GBA_CHECKSUM_MISMATCH',
          title: 'Checksum do cabeçalho GBA divergente',
          detail: `Esperado 0x${compSum.toString(16).toUpperCase()}, encontrado 0x${expectedComp.toString(16).toUpperCase()}.`,
        });
      }
      return { internalTitle: title || null, formatLabel: 'Game Boy Advance ROM (.gba)', issues };
    }
    issues.push({
      severity: 'error',
      code: 'GBA_TRUNCATED',
      title: 'Arquivo GBA muito pequeno',
      detail: 'Tamanho inferior ao cabeçalho mínimo de 192 bytes do Game Boy Advance.',
    });
    return { internalTitle: null, formatLabel: 'GBA incompleto', issues };
  }

  if (system === 'gameboy') {
    if (bytes.length >= 0x150) {
      const title = readAscii(bytes, 0x134, 15);
      const cgbFlag = bytes[0x143];
      let x = 0;
      for (let i = 0x134; i <= 0x14c; i++) x = (x - bytes[i] - 1) & 0xff;
      const headerChecksum = bytes[0x14d];
      if (x === headerChecksum) {
        issues.push({
          severity: 'info',
          code: 'GB_CHECKSUM_OK',
          title: 'Checksum Game Boy verificado',
          detail: `Modo: ${cgbFlag === 0xc0 ? 'Exclusivo GBC' : cgbFlag === 0x80 ? 'Compatível DMG/GBC' : 'DMG Clássico'}.`,
        });
      } else {
        issues.push({
          severity: 'warning',
          code: 'GB_CHECKSUM_WARN',
          title: 'Checksum de cabeçalho Game Boy divergente',
          detail: 'Pode ocorrer em patches/traduções ou dumps incompletos.',
        });
      }
      return {
        internalTitle: title || null,
        formatLabel: cgbFlag === 0xc0 ? 'Game Boy Color (.gbc)' : 'Game Boy (.gb)',
        issues,
      };
    }
    issues.push({
      severity: 'error',
      code: 'GB_TRUNCATED',
      title: 'ROM Game Boy truncada',
      detail: 'Arquivo menor que o cabeçalho padrão de 0x150 bytes.',
    });
    return { internalTitle: null, formatLabel: 'Game Boy inválido', issues };
  }

  if (system === 'megadrive') {
    if (bytes.length >= 0x200) {
      const consoleSig = readAscii(bytes, 0x100, 16);
      const overseasTitle = readAscii(bytes, 0x150, 48) || readAscii(bytes, 0x120, 48);
      if (consoleSig.toUpperCase().includes('SEGA')) {
        issues.push({
          severity: 'info',
          code: 'MD_HEADER_OK',
          title: 'Assinatura Sega Mega Drive confirmada',
          detail: `Identificação em 0x100: "${consoleSig}".`,
        });
      } else {
        issues.push({
          severity: 'warning',
          code: 'MD_INTERLEAVED_OR_UNKNOWN',
          title: 'Assinatura SEGA ausente em 0x100',
          detail: 'O arquivo pode estar no formato intercalado (.smd) ou não ser uma ROM válida de Mega Drive.',
        });
      }
      return { internalTitle: overseasTitle || null, formatLabel: 'Sega Mega Drive / Genesis ROM', issues };
    }
    issues.push({
      severity: 'error',
      code: 'MD_TOO_SMALL',
      title: 'Arquivo Mega Drive truncado',
      detail: 'Tamanho menor que o bloco de cabeçalho 0x200.',
    });
    return { internalTitle: null, formatLabel: 'Mega Drive inválido', issues };
  }

  if (system === 'snes') {
    const hasSmcHeader = bytes.length % 1024 === 512;
    const offset = hasSmcHeader ? 512 : 0;
    const tryReadSnesHeader = (base: number) => {
      if (bytes.length < offset + base + 0x20) return null;
      const comp = bytes[offset + base + 0x1c] | (bytes[offset + base + 0x1d] << 8);
      const sum = bytes[offset + base + 0x1e] | (bytes[offset + base + 0x1f] << 8);
      const title = readAscii(bytes, offset + base, 21);
      return { valid: ((comp ^ sum) & 0xffff) === 0xffff, title };
    };

    const lo = tryReadSnesHeader(0x7fc0);
    const hi = tryReadSnesHeader(0xffc0);
    if (lo?.valid) {
      issues.push({
        severity: 'info',
        code: 'SNES_LOROM_OK',
        title: 'Cabeçalho SNES LoROM íntegro',
        detail: `${hasSmcHeader ? 'Cabeçalho SMC de 512 bytes detectado.' : 'ROM limpa sem cabeçalho SMC.'}`,
      });
      return {
        internalTitle: lo.title || null,
        formatLabel: hasSmcHeader ? 'SNES LoROM com cabeçalho SMC' : 'SNES LoROM (.sfc)',
        issues,
      };
    }
    if (hi?.valid) {
      issues.push({
        severity: 'info',
        code: 'SNES_HIROM_OK',
        title: 'Cabeçalho SNES HiROM íntegro',
        detail: `${hasSmcHeader ? 'Cabeçalho SMC de 512 bytes detectado.' : 'ROM limpa sem cabeçalho SMC.'}`,
      });
      return {
        internalTitle: hi.title || null,
        formatLabel: hasSmcHeader ? 'SNES HiROM com cabeçalho SMC' : 'SNES HiROM (.sfc)',
        issues,
      };
    }
    issues.push({
      severity: 'warning',
      code: 'SNES_HEADER_UNVERIFIED',
      title: 'Complemento de checksum SNES não confirmado',
      detail: 'Pode tratar-se de ROM traduzida/modificada ou arquivo truncado.',
    });
    return {
      internalTitle: lo?.title || hi?.title || null,
      formatLabel: hasSmcHeader ? 'SNES (.smc)' : 'SNES (.sfc)',
      issues,
    };
  }

  if (system === 'mastersystem') {
    const tmrOffsets = [0x7ff0, 0x3ff0, 0x1ff0];
    const found = tmrOffsets.some((off) => readAscii(bytes, off, 8) === 'TMR SEGA');
    issues.push(
      found
        ? {
            severity: 'info',
            code: 'SMS_TMR_OK',
            title: 'Assinatura TMR SEGA verificada',
            detail: 'Cabeçalho oficial do Sega Master System encontrado.',
          }
        : {
            severity: 'warning',
            code: 'SMS_TMR_MISSING',
            title: 'Assinatura TMR SEGA não localizada',
            detail: 'Alguns jogos japoneses ou homebrews omitem TMR SEGA; verifique compatibilidade no núcleo.',
          }
    );
    return { internalTitle: null, formatLabel: 'Sega Master System (.sms)', issues };
  }

  return { internalTitle: null, formatLabel: 'Arquivo ROM', issues };
}

export async function analyzeRomFile(
  file: File,
  biosVault: BiosEntry[],
  existingRoms: RomEntry[]
): Promise<{ report: RomCheckReport; buffer: ArrayBuffer }> {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const crc32 = computeCrc32(bytes);
  const sha1 = await computeSha1(buffer);
  const ext = getExtension(file.name);
  const baseName = getBaseName(file.name);
  const normalizedBase = baseName.toLowerCase().replace(/[^a-z0-9_]/g, '');

  const issues: RomCheckIssue[] = [];
  let detectedSystem: RetroSystemId | null = detectSystemFromExtension(ext);
  let internalHeaderTitle: string | null = null;
  let detectedTitle = baseName;
  let formatLabel = ext ? `Formato ${ext.toUpperCase()}` : 'Formato desconhecido';
  let recommendedCore = 'Núcleo padrão do sistema';
  let alternativeCores: string[] = [];
  let romsetDetected: string | null = null;
  let requiredBios: string[] = [];
  let missingBios: string[] = [];
  let parentRomRequired: string | null = null;
  let missingParentRom = false;
  const missingInternalFiles: string[] = [];
  let zipEntries: ZipEntryMeta[] = [];
  let isPriorityNeoGeoTitle = false;

  const discRejectedExtensions = ['.iso', '.chd', '.pbp', '.cso', '.cue', '.mdf'];
  if (discRejectedExtensions.includes(ext)) {
    issues.push({
      severity: 'error',
      code: 'UNSUPPORTED_PLATFORM',
      title: 'Formato fora dos 7 sistemas retrô suportados',
      detail:
        'A ByteVortex AI Gamer é especializada exclusivamente em SNES, Mega Drive, Game Boy Advance, Arcade, Nintendo NES, Game Boy e Sega Master System.',
    });
  }

  if (bytes.length === 0) {
    issues.push({
      severity: 'error',
      code: 'EMPTY_FILE',
      title: 'Arquivo vazio (0 bytes)',
      detail: 'O arquivo selecionado não contém dados executáveis.',
    });
  }

  if (ext === '.zip') {
    const hasZipMagic =
      bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && (bytes[2] === 0x03 || bytes[2] === 0x05);

    if (!hasZipMagic) {
      issues.push({
        severity: 'error',
        code: 'INVALID_ZIP_MAGIC',
        title: 'Cabeçalho ZIP inválido ou corrompido',
        detail: 'O arquivo possui extensão .zip, mas não inicia com assinatura PK (0x504B0304).',
      });
    } else {
      zipEntries = parseZipDirectory(bytes);
      if (zipEntries.length === 0) {
        issues.push({
          severity: 'error',
          code: 'ZIP_NO_ENTRIES',
          title: 'Arquivo ZIP sem entradas legíveis',
          detail: 'Não foi possível ler o diretório central do ZIP. Verifique se o download/cópia não foi corrompido.',
        });
      } else {
        issues.push({
          severity: 'info',
          code: 'ZIP_PARSED',
          title: `${zipEntries.length} arquivo(s) interno(s) inspecionados`,
          detail: 'Diretório ZIP lido integralmente em modo somente leitura sem alterar o arquivo original.',
        });
      }
    }

    if (zipEntries.length === 1) {
      const innerExt = getExtension(zipEntries[0].fileName);
      const innerSys = detectSystemFromExtension(innerExt);
      if (innerSys && innerSys !== 'arcade') {
        detectedSystem = innerSys;
        formatLabel = `ROM ${innerSys.toUpperCase()} compactada em ZIP (${innerExt})`;
      }
    }

    if (detectedSystem === 'arcade') {
      formatLabel = 'Pacote Arcade ROMSet (.zip)';
      const matchedProfile = PRIORITY_ARCADE_PROFILES.find((p) =>
        p.shortNames.some((sn) => normalizedBase === sn || normalizedBase.includes(sn))
      );

      const entryNamesLower = zipEntries.map((e) => e.fileName.toLowerCase());
      const looksLikeNeoGeoByEntries = entryNamesLower.some(
        (n) => n.includes('-p1') || n.includes('-c1') || n.includes('-v1') || n.includes('-m1') || n.includes('.p1')
      );

      if (matchedProfile) {
        detectedTitle = matchedProfile.officialTitle;
        recommendedCore = matchedProfile.recommendedCore;
        alternativeCores = matchedProfile.alternativeCores;
        romsetDetected = matchedProfile.romsetHint;
        requiredBios = matchedProfile.requiredBios;
        parentRomRequired = matchedProfile.parentSet;
        isPriorityNeoGeoTitle = matchedProfile.isPriorityNeoGeo;

        issues.push({
          severity: 'info',
          code: 'NEOGEO_PROFILE_MATCH',
          title: `Perfil prioritário reconhecido: ${matchedProfile.officialTitle}`,
          detail: matchedProfile.diagnosticNotes,
        });

        const hasProgramRom = entryNamesLower.some((n) => n.includes('p1') || n.endsWith('.rom'));
        const hasGraphicsRom = entryNamesLower.some((n) => n.includes('c1') || n.includes('c2'));
        const hasSoundRom = entryNamesLower.some((n) => n.includes('m1') || n.includes('v1'));

        if (!hasProgramRom && zipEntries.length > 0) missingInternalFiles.push('ROM de Programa (*-p1.p1)');
        if (!hasGraphicsRom && zipEntries.length > 0) missingInternalFiles.push('ROMs de Sprites (*-c1.c1 / *-c2.c2)');
        if (!hasSoundRom && zipEntries.length > 0) missingInternalFiles.push('ROMs de Áudio (*-m1.m1 / *-v1.v1)');

        if (missingInternalFiles.length > 0) {
          issues.push({
            severity: 'warning',
            code: 'MISSING_INTERNAL_CHUNKS',
            title: 'Possíveis arquivos internos ausentes ou set Split',
            detail: `Não detectados no ZIP: ${missingInternalFiles.join(', ')}.`,
          });
        }

        if (parentRomRequired) {
          const parentPresent = existingRoms.some(
            (r) => r.fileName.toLowerCase() === parentRomRequired!.toLowerCase()
          );
          const seemsNonMerged = hasProgramRom && hasGraphicsRom && hasSoundRom && zipEntries.length >= 6;
          if (!parentPresent && !seemsNonMerged) {
            missingParentRom = true;
            issues.push({
              severity: 'warning',
              code: 'PARENT_ROM_MISSING',
              title: `Dependência de Parent ROM: ${parentRomRequired}`,
              detail: `${matchedProfile.officialTitle} normalmente depende de ${parentRomRequired} quando usado em formato Split.`,
            });
          } else if (seemsNonMerged) {
            issues.push({
              severity: 'info',
              code: 'NON_MERGED_DETECTED',
              title: 'Conjunto Non-Merged identificado',
              detail: 'O arquivo reúne blocos de programa, gráficos e som no mesmo pacote ZIP.',
            });
          }
        }
      } else if (looksLikeNeoGeoByEntries) {
        isPriorityNeoGeoTitle = true;
        recommendedCore = 'FinalBurn Neo';
        alternativeCores = ['MAME 2003 Plus', 'MAME 2010'];
        romsetDetected = 'Neo Geo MVS (FBNeo / MAME 0.78+)';
        requiredBios = ['neogeo.zip'];
        issues.push({
          severity: 'info',
          code: 'NEOGEO_HEURISTIC',
          title: 'Estrutura de cartucho Neo Geo detectada',
          detail: 'Padrão de arquivos P/C/V/M encontrado. Recomendado executar via FinalBurn Neo com BIOS neogeo.zip.',
        });
      } else {
        recommendedCore = 'MAME 2003 Plus';
        alternativeCores = ['FinalBurn Neo', 'MAME 2003', 'MAME 2010', 'MAME 2000'];
        romsetDetected = 'Arcade Genérico (Verificar Romset 0.78 / FBNeo)';
      }

      if (requiredBios.includes('neogeo.zip')) {
        const neoBios = biosVault.find((b) => b.normalizedName === 'neogeo.zip');
        if (!neoBios) {
          missingBios.push('neogeo.zip');
          issues.push({
            severity: 'error',
            code: 'MISSING_NEOGEO_BIOS',
            title: 'BIOS obrigatória ausente: neogeo.zip',
            detail:
              'Nenhum arquivo neogeo.zip foi importado no Cofre de BIOS. Importe sua própria BIOS neogeo.zip legal na aba Arcade.',
          });
        } else {
          const biosEntryNames = neoBios.zipEntries.map((e) => e.fileName.toLowerCase());
          const missingBiosChunks = NEOGEO_REQUIRED_BIOS_ENTRIES.filter(
            (req) => !biosEntryNames.some((n) => n.endsWith(req))
          );
          if (missingBiosChunks.length > 0 && neoBios.zipEntries.length > 0) {
            issues.push({
              severity: 'warning',
              code: 'INCOMPLETE_NEOGEO_BIOS',
              title: 'BIOS neogeo.zip possivelmente incompleta',
              detail: `Entradas recomendadas não encontradas dentro de neogeo.zip: ${missingBiosChunks.join(', ')}.`,
            });
          } else {
            issues.push({
              severity: 'info',
              code: 'NEOGEO_BIOS_PRESENT',
              title: 'BIOS neogeo.zip disponível no Cofre local',
              detail: `CRC32 ${neoBios.crc32} pronta para carregamento interno.`,
            });
          }
        }
      }
    }
  } else if (ext === '.7z') {
    detectedSystem = 'arcade';
    formatLabel = 'Pacote Compactado 7-Zip (.7z)';
    recommendedCore = 'FinalBurn Neo';
    alternativeCores = ['MAME 2003 Plus', 'MAME 2010'];
    romsetDetected = 'Arcade 7z';
    issues.push({
      severity: 'warning',
      code: 'SEVEN_ZIP_NOTICE',
      title: 'Arquivo 7-Zip detectado',
      detail: 'Para validação granular de arquivos internos e máxima velocidade de carga no Android, conjuntos Arcade em .zip são recomendados.',
    });
  } else if (detectedSystem) {
    const sysSpec = RETRO_SYSTEMS.find((s) => s.id === detectedSystem)!;
    recommendedCore = sysSpec.defaultCore;
    alternativeCores = sysSpec.supportedCores.slice(1);
    const headerCheck = inspectConsoleHeader(detectedSystem, bytes);
    internalHeaderTitle = headerCheck.internalTitle;
    formatLabel = headerCheck.formatLabel;
    issues.push(...headerCheck.issues);
  } else {
    issues.push({
      severity: 'error',
      code: 'UNKNOWN_EXTENSION',
      title: 'Extensão de ROM não reconhecida',
      detail:
        'Extensões aceitas: .sfc, .smc (SNES), .md, .gen, .smd (Mega Drive), .gba (GBA), .zip/.7z (Arcade), .nes (NES), .gb/.gbc (Game Boy), .sms (Master System).',
    });
  }

  const hasError = issues.some((i) => i.severity === 'error');
  const hasMissingDep = missingBios.length > 0 || missingParentRom;
  const hasWarning = issues.some((i) => i.severity === 'warning');

  let integrityStatus: IntegrityStatus = 'valid';
  if (
    bytes.length === 0 ||
    issues.some((i) =>
      [
        'INVALID_ZIP_MAGIC',
        'ZIP_NO_ENTRIES',
        'GBA_TRUNCATED',
        'GB_TRUNCATED',
        'MD_TOO_SMALL',
        'UNSUPPORTED_PLATFORM',
        'UNKNOWN_EXTENSION',
      ].includes(i.code)
    )
  ) {
    integrityStatus = 'corrupted';
  } else if (hasMissingDep) {
    integrityStatus = 'missing_dependency';
  } else if (hasError || hasWarning) {
    integrityStatus = 'warning';
  }

  const report: RomCheckReport = {
    id: `chk-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    checkedAt: new Date().toISOString(),
    fileName: file.name,
    fileSize: file.size,
    extension: ext,
    detectedSystem,
    detectedTitle,
    internalHeaderTitle,
    formatLabel,
    crc32,
    sha1,
    integrityStatus,
    recommendedCore,
    alternativeCores,
    romsetDetected,
    requiredBios,
    missingBios,
    parentRomRequired,
    missingParentRom,
    missingInternalFiles,
    zipEntries,
    issues,
    isPriorityNeoGeoTitle,
    readOnlyVerified: true,
  };

  return { report, buffer };
}

export async function analyzeBiosFile(file: File): Promise<{ bios: BiosEntry; buffer: ArrayBuffer }> {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const crc32 = computeCrc32(bytes);
  const sha1 = await computeSha1(buffer);
  const ext = getExtension(file.name);
  const zipEntries = ext === '.zip' ? parseZipDirectory(bytes) : [];
  const normalizedName = file.name.toLowerCase().trim();

  const targetSystems: RetroSystemId[] = normalizedName.includes('neogeo')
    ? ['arcade']
    : normalizedName.includes('gba')
      ? ['gba']
      : ['arcade'];

  const bios: BiosEntry = {
    id: `bios-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    fileName: file.name,
    normalizedName,
    fileSize: file.size,
    crc32,
    sha1,
    importedAt: new Date().toISOString(),
    zipEntries,
    targetSystems,
  };

  return { bios, buffer };
}

export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(sizes.length - 1, Math.floor(Math.log(bytes) / Math.log(k)));
  return `${(bytes / Math.pow(k, i)).toFixed(i === 0 ? 0 : 2)} ${sizes[i]}`;
}

export function isKnownBiosFileName(fileName: string): boolean {
  const lower = fileName.toLowerCase().trim();
  return (
    lower === 'neogeo.zip' ||
    lower === 'gba_bios.bin' ||
    lower === 'bios_u.sms' ||
    lower === 'bios_e.sms' ||
    lower === 'bios_j.sms' ||
    lower === 'gb_bios.bin' ||
    lower === 'gbc_bios.bin' ||
    lower === 'pgm.zip' ||
    lower === 'skns.zip' ||
    lower === 'cpzn1.zip' ||
    lower === 'cpzn2.zip'
  );
}

export function isSupportedRomFileName(fileName: string): boolean {
  const ext = getExtension(fileName);
  if (!ext) return false;
  return detectSystemFromExtension(ext) !== null;
}

