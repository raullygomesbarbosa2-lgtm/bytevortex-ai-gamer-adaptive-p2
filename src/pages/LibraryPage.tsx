import React, { useMemo, useRef, useState } from 'react';
import {
  FolderOpen,
  FolderPlus,
  Gamepad2,
  RefreshCw,
  Search,
  ShieldCheck,
  Smartphone,
  Star,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { RETRO_SYSTEMS, SYSTEM_BY_ID } from '../data/systems';
import { formatBytes } from '../engine/romAnalyzer';
import { RetroSystemId } from '../types/bytevortex';
import { RomImportSummary, useByteVortex } from '../context/ByteVortexContext';

export const LibraryPage: React.FC = () => {
  const {
    roms,
    biosVault,
    connectedFolderName,
    supportsDirectoryPicker,
    importRomFiles,
    connectAndScanFolder,
    rescanConnectedFolder,
    removeRom,
    toggleFavoriteRom,
    setRomPreferredCore,
    launchGameSession,
    matchHistory,
    navigate,
  } = useByteVortex();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedSystem, setSelectedSystem] = useState<'all' | RetroSystemId>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [importFeedback, setImportFeedback] = useState<RomImportSummary | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFiles = async (files: FileList | File[], skipUnsupported = false) => {
    if (!files || files.length === 0) return;
    setIsImporting(true);
    setImportFeedback(null);
    try {
      const res = await importRomFiles(files, { skipUnsupported });
      setImportFeedback(res);
    } finally {
      setIsImporting(false);
    }
  };

  const handleScanFolder = async () => {
    setIsImporting(true);
    setImportFeedback(null);
    try {
      if (supportsDirectoryPicker) {
        const res = await connectAndScanFolder();
        if (res) {
          setImportFeedback(res);
        }
      } else {
        folderInputRef.current?.click();
      }
    } finally {
      setIsImporting(false);
    }
  };

  const handleRescan = async () => {
    setIsImporting(true);
    setImportFeedback(null);
    try {
      const res = await rescanConnectedFolder();
      if (res) setImportFeedback(res);
    } finally {
      setIsImporting(false);
    }
  };

  const filteredRoms = useMemo(() => {
    return roms.filter((r) => {
      if (selectedSystem !== 'all' && r.system !== selectedSystem) return false;
      if (onlyFavorites && !r.favorite) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          r.displayName.toLowerCase().includes(q) ||
          r.fileName.toLowerCase().includes(q) ||
          r.crc32.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [onlyFavorites, roms, searchQuery, selectedSystem]);

  const statusLabel = (status: string) => {
    switch (status) {
      case 'valid':
        return { text: 'Íntegra', cls: 'text-[#39FF14]' };
      case 'missing_dependency':
        return { text: 'Dependência/BIOS ausente', cls: 'text-amber-400' };
      case 'warning':
        return { text: 'Atenção no cabeçalho', cls: 'text-amber-300' };
      default:
        return { text: 'Erro de integridade', cls: 'text-red-400' };
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">Biblioteca Pessoal de ROMs</h1>
          <p className="text-sm text-[#9BB3A5] mt-1">
            Zero jogos de exemplo pré-instalados. Leia uma pasta inteira (ex.: Downloads) ou importe
            suas próprias ROMs e BIOS com cálculo CRC32/SHA-1 automático.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".sfc,.smc,.fig,.swc,.md,.gen,.smd,.bin,.gba,.zip,.7z,.nes,.fds,.unf,.gb,.gbc,.sms,.sg"
            className="hidden"
            onChange={(e) => {
              if (e.target.files) void handleFiles(e.target.files, false);
              e.target.value = '';
            }}
          />
          <input
            ref={folderInputRef}
            type="file"
            multiple
            webkitdirectory=""
            className="hidden"
            onChange={(e) => {
              if (e.target.files) void handleFiles(e.target.files, true);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => void handleScanFolder()}
            disabled={isImporting}
            className="px-4 py-2.5 rounded-lg bg-[#39FF14] text-[#050807] font-semibold text-sm hover:bg-[#52FF33] transition-colors flex items-center gap-2 whitespace-nowrap bv-neon-glow disabled:opacity-60"
          >
            <FolderOpen className="w-4 h-4" />
            {isImporting ? 'Lendo arquivos...' : 'Ler Pasta Downloads / ROMs'}
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isImporting}
            className="px-3.5 py-2.5 rounded-lg bg-[#121D17] border border-[#243B2E] text-sm font-medium text-white hover:border-[#39FF14] flex items-center gap-2 whitespace-nowrap disabled:opacity-60"
          >
            <FolderPlus className="w-4 h-4 text-[#39FF14]" />
            Arquivos
          </button>
        </div>
      </div>

      <div className="p-4 rounded-xl bg-[#0D1611] border border-[#1E3327] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div className="flex items-start gap-2.5 text-[#CFE2D7]">
          <Smartphone className="w-4 h-4 text-[#39FF14] shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            Precisa ler direto da pasta <span className="font-mono text-white">Downloads</span> no
            Android <strong>sem WebView</strong>? Exporte o módulo nativo em Kotlin/Jetpack Compose
            com <span className="font-mono text-[#39FF14]">Storage Access Framework</span> e{' '}
            <span className="font-mono text-[#39FF14]">MANAGE_EXTERNAL_STORAGE</span>.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('settings')}
          className="px-3.5 py-1.5 rounded-lg bg-[#122019] border border-[#2A4636] text-[#39FF14] font-semibold hover:border-[#39FF14] whitespace-nowrap self-start sm:self-auto"
        >
          Ver Código Android SDK
        </button>
      </div>

      {connectedFolderName && (
        <div className="p-3.5 rounded-xl bg-[#0B110E] border border-[#243B2E] flex flex-wrap items-center justify-between gap-3 text-xs">
          <span className="text-[#CFE2D7]">
            Pasta conectada nesta sessão:{' '}
            <span className="font-mono text-[#39FF14] font-semibold">{connectedFolderName}</span> ·
            BIOS no cofre: <span className="font-mono text-white">{biosVault.length}</span>
          </span>
          <button
            type="button"
            disabled={isImporting}
            onClick={() => void handleRescan()}
            className="px-3 py-1.5 rounded-md bg-[#122019] border border-[#243B2E] text-[#39FF14] hover:border-[#39FF14] flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Re-escanear Pasta
          </button>
        </div>
      )}

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          if (e.dataTransfer.files?.length) void handleFiles(e.dataTransfer.files, false);
        }}
        className={`p-6 rounded-xl border border-dashed transition-colors flex flex-col sm:flex-row items-center justify-between gap-4 ${
          isDragging ? 'border-[#39FF14] bg-[#39FF14]/10' : 'border-[#243B2E] bg-[#0B110E]'
        }`}
      >
        <div className="flex items-center gap-4">
          <div className="w-11 h-11 rounded-lg bg-[#111E17] border border-[#22392C] flex items-center justify-center text-[#39FF14] shrink-0">
            <Upload className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-semibold text-white">
              Arraste suas ROMs ou leia toda a pasta onde você baixou pelo Google
            </p>
            <p className="text-xs text-[#8CA396] mt-0.5">
              Detecta automaticamente .sfc, .smc (SNES) · .md, .gen, .smd (Mega Drive) · .gba (GBA) ·
              .zip, .7z (Arcade) · .nes (NES) · .gb, .gbc (Game Boy) · .sms (Master System) e BIOS
              como neogeo.zip.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => folderInputRef.current?.click()}
          className="px-4 py-2 rounded-lg bg-[#121D17] border border-[#243B2E] text-xs font-medium text-white hover:border-[#39FF14] whitespace-nowrap"
        >
          Escolher Pasta
        </button>
      </div>

      {importFeedback && (
        <div className="p-4 rounded-xl bg-[#0D1611] border border-[#233A2D] text-sm space-y-1.5">
          <p className="text-[#39FF14] font-medium">
            {importFeedback.imported} ROM(s) importada(s)
            {importFeedback.biosImported > 0
              ? ` · ${importFeedback.biosImported} BIOS enviada(s) ao Cofre`
              : ''}
            {importFeedback.duplicatesSkipped > 0
              ? ` · ${importFeedback.duplicatesSkipped} duplicata(s) ignorada(s)`
              : ''}
            {importFeedback.ignoredFiles > 0
              ? ` · ${importFeedback.ignoredFiles} arquivo(s) não-ROM ignorado(s)`
              : ''}
          </p>
          {importFeedback.rejected.length > 0 && (
            <div className="text-xs text-amber-300 space-y-1">
              <p className="font-semibold">Arquivos recusados:</p>
              {importFeedback.rejected.map((rej) => (
                <p key={rej}>— {rej}</p>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-[#0B110E] border border-[#192820]">
          <button
            type="button"
            onClick={() => setSelectedSystem('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              selectedSystem === 'all'
                ? 'bg-[#39FF14] text-[#050807] font-semibold'
                : 'text-[#9BB3A5] hover:text-white'
            }`}
          >
            Todos ({roms.length})
          </button>
          {RETRO_SYSTEMS.map((sys) => {
            const count = roms.filter((r) => r.system === sys.id).length;
            return (
              <button
                key={sys.id}
                type="button"
                onClick={() => setSelectedSystem(sys.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  selectedSystem === sys.id
                    ? 'bg-[#39FF14] text-[#050807] font-semibold'
                    : 'text-[#9BB3A5] hover:text-white'
                }`}
              >
                {sys.shortName} ({count})
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-[#6C8577] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar jogo ou CRC32..."
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#0B110E] border border-[#1E3026] text-xs text-white placeholder:text-[#6C8577]"
            />
          </div>
          <button
            type="button"
            onClick={() => setOnlyFavorites((v) => !v)}
            className={`px-3 py-2 rounded-lg border text-xs font-medium flex items-center gap-1.5 whitespace-nowrap ${
              onlyFavorites
                ? 'bg-[#39FF14]/15 border-[#39FF14] text-[#39FF14]'
                : 'bg-[#0B110E] border-[#1E3026] text-[#9BB3A5] hover:text-white'
            }`}
          >
            <Star className="w-3.5 h-3.5" />
            Favoritos
          </button>
        </div>
      </div>

      {filteredRoms.length === 0 ? (
        <div className="p-10 rounded-2xl bg-[#0B110E] border border-[#192820] text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-[#111E17] border border-[#22392C] flex items-center justify-center text-[#39FF14] mx-auto">
            <FolderOpen className="w-6 h-6" />
          </div>
          <div className="max-w-md mx-auto space-y-1.5">
            <h2 className="text-lg font-semibold text-white">
              {roms.length === 0
                ? 'Sua biblioteca pessoal está vazia'
                : 'Nenhuma ROM corresponde ao filtro atual'}
            </h2>
            <p className="text-sm text-[#8CA396]">
              {roms.length === 0
                ? 'Nenhum jogo de exemplo é pré-instalado. Conecte sua pasta Downloads / ROMs para listar todos os seus jogos automaticamente.'
                : 'Limpe a busca ou selecione outro sistema retrô acima.'}
            </p>
          </div>
          {roms.length === 0 && (
            <div className="pt-2 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => void handleScanFolder()}
                className="px-4 py-2 rounded-lg bg-[#39FF14] text-[#050807] font-semibold text-sm hover:bg-[#52FF33]"
              >
                Ler Pasta Downloads / ROMs
              </button>
              <button
                type="button"
                onClick={() => navigate('rom-checker')}
                className="px-4 py-2 rounded-lg bg-[#121D17] border border-[#243B2E] text-sm text-white hover:border-[#39FF14]"
              >
                Abrir ROM Checker
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-[#192820] bg-[#0B110E] overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[820px]">
            <thead>
              <tr className="border-b border-[#192820] text-xs text-[#6C8577]">
                <th className="py-3 px-4 font-medium">Jogo / Arquivo</th>
                <th className="py-3 px-4 font-medium">Console</th>
                <th className="py-3 px-4 font-medium">Núcleo Preferido</th>
                <th className="py-3 px-4 font-medium">Integridade · CRC32</th>
                <th className="py-3 px-4 font-medium text-right">Tamanho</th>
                <th className="py-3 px-4 font-medium text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#142019] text-sm">
              {filteredRoms.map((rom) => {
                const sys = SYSTEM_BY_ID[rom.system];
                const st = statusLabel(rom.integrityStatus);
                return (
                  <tr key={rom.id} className="hover:bg-[#101915]/70 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="flex items-start gap-2.5">
                        <button
                          type="button"
                          onClick={() => toggleFavoriteRom(rom.id)}
                          aria-label="Alternar favorito"
                          className={`mt-0.5 ${
                            rom.favorite ? 'text-[#39FF14]' : 'text-[#4F685A] hover:text-[#9BB3A5]'
                          }`}
                        >
                          <Star className="w-4 h-4" fill={rom.favorite ? 'currentColor' : 'none'} />
                        </button>
                        <div className="min-w-0">
                          <p className="font-semibold text-white truncate max-w-[260px]">
                            {rom.displayName}
                          </p>
                          <p className="text-xs font-mono text-[#6C8577] truncate max-w-[260px]">
                            {rom.fileName} · {rom.playCount} partida(s)
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#CFE2D7] whitespace-nowrap">
                      {sys.shortName}
                    </td>
                    <td className="py-3.5 px-4">
                      <select
                        value={rom.preferredCore}
                        onChange={(e) => setRomPreferredCore(rom.id, e.target.value)}
                        className="px-2.5 py-1 rounded-md bg-[#101915] border border-[#22362B] text-xs text-[#CFE2D7]"
                      >
                        {sys.supportedCores.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className={`text-xs font-medium ${st.cls}`}>{st.text}</p>
                      <p className="font-mono text-[11px] text-[#6C8577] tabular-nums">
                        CRC32 {rom.crc32}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs text-[#9BB3A5] tabular-nums whitespace-nowrap">
                      {formatBytes(rom.fileSize)}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            launchGameSession(
                              {
                                gameTitle: rom.displayName,
                                system: rom.system,
                                coreName: rom.preferredCore,
                                romId: rom.id,
                              },
                              'play-solo'
                            )
                          }
                          className="px-2.5 py-1.5 rounded-md bg-[#39FF14] text-[#050807] text-xs font-semibold hover:bg-[#52FF33] flex items-center gap-1"
                        >
                          <Gamepad2 className="w-3.5 h-3.5" />
                          Abrir
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            launchGameSession(
                              {
                                gameTitle: rom.displayName,
                                system: rom.system,
                                coreName: rom.preferredCore,
                                romId: rom.id,
                              },
                              'play-with-me'
                            )
                          }
                          className="px-2.5 py-1.5 rounded-md bg-[#121E18] border border-[#243B2E] text-xs text-white hover:border-[#39FF14] flex items-center gap-1"
                        >
                          <Users className="w-3.5 h-3.5 text-[#39FF14]" />
                          Partner
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate('rom-checker')}
                          title="Ver diagnóstico completo"
                          className="p-1.5 rounded-md bg-[#121E18] border border-[#243B2E] text-[#9BB3A5] hover:text-[#39FF14]"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void removeRom(rom.id)}
                          title="Remover ROM da biblioteca"
                          className="p-1.5 rounded-md bg-[#121E18] border border-[#243B2E] text-[#9BB3A5] hover:text-red-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <section className="space-y-3 pt-2">
        <h2 className="text-lg font-bold text-white">Histórico Recente de Partidas</h2>
        {matchHistory.length === 0 ? (
          <p className="text-sm text-[#8CA396]">
            Nenhuma partida concluída ainda. Importe uma ROM para iniciar seu histórico.
          </p>
        ) : (
          <div className="rounded-xl border border-[#192820] bg-[#0B110E] divide-y divide-[#142019]">
            {matchHistory.slice(0, 6).map((m) => (
              <div
                key={m.id}
                className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div>
                  <p className="text-sm font-medium text-white">{m.gameTitle}</p>
                  <p className="text-[#8CA396]">
                    {SYSTEM_BY_ID[m.system].shortName} · vs {m.opponentLabel} ·{' '}
                    {new Date(m.playedAt).toLocaleString('pt-BR')}
                  </p>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <p
                    className={
                      m.result === 'win'
                        ? 'text-[#39FF14] font-semibold'
                        : m.result === 'loss'
                          ? 'text-amber-400 font-semibold'
                          : 'text-[#CFE2D7]'
                    }
                  >
                    {m.result === 'win' ? 'Vitória' : m.result === 'loss' ? 'Derrota' : 'Empate'} (
                    {m.playerScore} × {m.opponentScore})
                  </p>
                  <p className="text-[#6C8577]">{m.durationSec}s</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
