import React, { useRef, useState } from 'react';
import { FolderOpen, FolderPlus, ShieldCheck, Smartphone } from 'lucide-react';
import { useByteVortex } from '../context/ByteVortexContext';
import { SYSTEM_BY_ID } from '../data/systems';

interface RomGateCardProps {
  mode: 'solo' | 'partner_ai';
  title: string;
  subtitle: string;
}

export const RomGateCard: React.FC<RomGateCardProps> = ({ mode, title, subtitle }) => {
  const {
    roms,
    importRomFiles,
    connectAndScanFolder,
    supportsDirectoryPicker,
    launchGameSession,
    navigate,
  } = useByteVortex();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const [isScanning, setIsScanning] = useState(false);

  const handleFolderClick = async () => {
    setIsScanning(true);
    try {
      if (supportsDirectoryPicker) {
        const res = await connectAndScanFolder();
        if (res === null) {
          // User cancelled or picker blocked inside iframe -> do nothing
        }
      } else {
        folderInputRef.current?.click();
      }
    } finally {
      setIsScanning(false);
    }
  };

  const handleFilesSelected = async (files: FileList | null, skipUnsupported: boolean) => {
    if (!files || files.length === 0) return;
    setIsScanning(true);
    try {
      await importRomFiles(files, { skipUnsupported });
    } finally {
      setIsScanning(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-white">{title}</h1>
        <p className="text-sm text-[#9BB3A5] mt-1">{subtitle}</p>
      </div>

      <div className="p-8 sm:p-10 rounded-2xl bg-[#0B110E] border border-[#1E3327] text-center space-y-5">
        <div className="w-12 h-12 rounded-xl bg-[#111E17] border border-[#243B2E] flex items-center justify-center text-[#39FF14] mx-auto">
          <FolderOpen className="w-6 h-6" />
        </div>

        <div className="max-w-xl mx-auto space-y-2">
          <h2 className="text-xl font-bold text-white">
            {roms.length === 0
              ? 'Nenhuma ROM carregada — zero jogos de exemplo'
              : 'Selecione uma ROM real da sua Biblioteca Pessoal'}
          </h2>
          <p className="text-sm text-[#8CA396] leading-relaxed">
            A ByteVortex não inclui nenhum jogo de exemplo ou demonstração pré-instalada. Conecte a
            pasta onde você baixou suas ROMs (por exemplo, <span className="font-mono text-white">Downloads</span>) ou importe seus arquivos diretamente.
          </p>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".sfc,.smc,.fig,.swc,.md,.gen,.smd,.bin,.gba,.zip,.7z,.nes,.fds,.unf,.gb,.gbc,.sms,.sg"
          className="hidden"
          onChange={(e) => {
            void handleFilesSelected(e.target.files, false);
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
            void handleFilesSelected(e.target.files, true);
            e.target.value = '';
          }}
        />

        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <button
            type="button"
            disabled={isScanning}
            onClick={() => void handleFolderClick()}
            className="px-5 py-2.5 rounded-lg bg-[#39FF14] text-[#050807] font-semibold text-sm hover:bg-[#52FF33] transition-colors flex items-center gap-2 bv-neon-glow disabled:opacity-60"
          >
            <FolderOpen className="w-4 h-4" />
            {isScanning ? 'Lendo pasta...' : 'Ler Pasta Downloads / ROMs'}
          </button>
          <button
            type="button"
            disabled={isScanning}
            onClick={() => fileInputRef.current?.click()}
            className="px-4 py-2.5 rounded-lg bg-[#121D17] border border-[#243B2E] text-sm font-medium text-white hover:border-[#39FF14] flex items-center gap-2"
          >
            <FolderPlus className="w-4 h-4 text-[#39FF14]" />
            Selecionar Arquivos ROM
          </button>
          <button
            type="button"
            onClick={() => navigate('settings')}
            className="px-4 py-2.5 rounded-lg bg-[#121D17] border border-[#243B2E] text-sm font-medium text-[#CFE2D7] hover:border-[#39FF14] flex items-center gap-2"
          >
            <Smartphone className="w-4 h-4 text-[#39FF14]" />
            Módulo Android SDK (Sem WebView)
          </button>
        </div>

        {roms.length > 0 && (
          <div className="pt-6 border-t border-[#17241D] text-left space-y-3">
            <p className="text-xs font-semibold text-[#CFE2D7]">
              Suas ROMs pessoais importadas ({roms.length})
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {roms.map((rom) => (
                <button
                  key={rom.id}
                  type="button"
                  onClick={() =>
                    launchGameSession(
                      {
                        gameTitle: rom.displayName,
                        system: rom.system,
                        coreName: rom.preferredCore,
                        romId: rom.id,
                        isOfficialChampionship: false,
                      },
                      mode === 'partner_ai' ? 'play-with-me' : 'play-solo'
                    )
                  }
                  className="text-left p-4 rounded-xl bg-[#080D0B] border border-[#192820] hover:border-[#39FF14] transition-colors space-y-1"
                >
                  <p className="font-semibold text-sm text-white truncate">{rom.displayName}</p>
                  <p className="text-xs text-[#8CA396]">
                    {SYSTEM_BY_ID[rom.system].shortName} · {rom.preferredCore}
                  </p>
                  <p className="font-mono text-[11px] text-[#39FF14] tabular-nums">
                    CRC32 {rom.crc32}
                  </p>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="p-4 rounded-xl bg-[#0B110E] border border-[#192820] flex flex-wrap items-center justify-between gap-3 text-xs text-[#8CA396]">
        <span className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#39FF14] shrink-0" />
          Nenhum arquivo protegido ou jogo de exemplo é distribuído. Os arquivos são lidos em modo
          somente leitura.
        </span>
        <button
          type="button"
          onClick={() => navigate('rom-checker')}
          className="text-[#39FF14] hover:underline whitespace-nowrap"
        >
          Abrir ROM Checker
        </button>
      </div>
    </div>
  );
};
