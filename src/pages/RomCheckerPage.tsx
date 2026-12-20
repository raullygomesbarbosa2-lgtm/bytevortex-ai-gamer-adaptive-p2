import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileSearch,
  Info,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { PRIORITY_ARCADE_PROFILES, SYSTEM_BY_ID } from '../data/systems';
import { formatBytes } from '../engine/romAnalyzer';
import { RomCheckReport } from '../types/bytevortex';
import { useByteVortex } from '../context/ByteVortexContext';

export const RomCheckerPage: React.FC = () => {
  const { roms, biosVault, checkReports, inspectRomWithoutImporting, importRomFiles } =
    useByteVortex();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [activeReport, setActiveReport] = useState<RomCheckReport | null>(
    checkReports[0] ?? null
  );
  const [isScanning, setIsScanning] = useState(false);

  const handleAnalyzeOnly = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setIsScanning(true);
    try {
      const report = await inspectRomWithoutImporting(files[0]);
      setActiveReport(report);
    } finally {
      setIsScanning(false);
    }
  };

  const handleAnalyzeAndImport = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setIsScanning(true);
    try {
      await importRomFiles(files);
      const report = await inspectRomWithoutImporting(files[0]);
      setActiveReport(report);
    } finally {
      setIsScanning(false);
    }
  };

  const statusMeta = (status: RomCheckReport['integrityStatus']) => {
    switch (status) {
      case 'valid':
        return { label: 'ROM Íntegra e Pronta', color: 'text-[#39FF14]', icon: CheckCircle2 };
      case 'missing_dependency':
        return { label: 'Dependência ou BIOS Ausente', color: 'text-amber-400', icon: AlertTriangle };
      case 'warning':
        return { label: 'Atenção — Verificar Detalhes', color: 'text-amber-300', icon: Info };
      default:
        return { label: 'Erro de Integridade / Formato', color: 'text-red-400', icon: ShieldAlert };
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">ByteVortex ROM Checker</h1>
          <p className="text-sm text-[#9BB3A5] mt-1">
            Analise integridade binária, CRC32/SHA-1, entradas internas de arquivos ZIP, versão de
            ROMSet, dependências parent/clone e BIOS necessária — em modo estritamente somente leitura.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept=".sfc,.smc,.fig,.swc,.md,.gen,.smd,.bin,.gba,.zip,.7z,.nes,.fds,.unf,.gb,.gbc,.sms,.sg"
            className="hidden"
            onChange={(e) => {
              void handleAnalyzeOnly(e.target.files);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isScanning}
            className="px-4 py-2.5 rounded-lg bg-[#39FF14] text-[#050807] font-semibold text-sm hover:bg-[#52FF33] transition-colors flex items-center gap-2 whitespace-nowrap bv-neon-glow"
          >
            <FileSearch className="w-4 h-4" />
            {isScanning ? 'Verificando bytes...' : 'Verificar Arquivo ROM'}
          </button>
        </div>
      </div>

      <div className="p-4 rounded-xl bg-[#0B110E] border border-[#1E3327] flex flex-wrap items-center justify-between gap-3 text-xs text-[#9BB3A5]">
        <span className="flex items-center gap-2">
          <Lock className="w-4 h-4 text-[#39FF14] shrink-0" />
          <span>
            Garantia de integridade: o ROM Checker{' '}
            <strong className="text-white">nunca altera ROMs ou BIOS automaticamente</strong> e nunca
            distribui arquivos protegidos.
          </span>
        </span>
        <span className="font-mono text-[#CFE2D7]">
          BIOS no Cofre: {biosVault.length} · ROMs na Biblioteca: {roms.length}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-5">
          {!activeReport ? (
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                void handleAnalyzeAndImport(e.dataTransfer.files);
              }}
              className="p-10 rounded-2xl bg-[#0B110E] border border-dashed border-[#243B2E] text-center space-y-4"
            >
              <Upload className="w-8 h-8 text-[#39FF14] mx-auto" />
              <div className="max-w-lg mx-auto space-y-1.5">
                <h2 className="text-lg font-semibold text-white">
                  Selecione ou solte uma ROM para diagnóstico completo
                </h2>
                <p className="text-sm text-[#8CA396]">
                  Suporte prioritário para{' '}
                  <strong className="text-white">The King of Fighters 2002 Magic Plus II</strong>,{' '}
                  <strong className="text-white">The King of Fighters 2002</strong>,{' '}
                  <strong className="text-white">Metal Slug 3</strong>, outros jogos Neo Geo e os 7
                  sistemas clássicos suportados.
                </p>
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-4 py-2 rounded-lg bg-[#121F18] border border-[#284233] text-sm font-medium text-[#39FF14] hover:border-[#39FF14]"
              >
                Escolher arquivo do armazenamento
              </button>
            </div>
          ) : (
            <div className="p-6 rounded-2xl bg-[#0B110E] border border-[#192820] space-y-6">
              {(() => {
                const st = statusMeta(activeReport.integrityStatus);
                const StIcon = st.icon;
                return (
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-[#17241D]">
                    <div className="space-y-1">
                      <p className={`text-xs font-semibold flex items-center gap-1.5 ${st.color}`}>
                        <StIcon className="w-4 h-4" />
                        {st.label}
                        {activeReport.isPriorityNeoGeoTitle ? ' · Perfil Prioritário Neo Geo' : ''}
                      </p>
                      <h2 className="text-2xl font-bold text-white">{activeReport.detectedTitle}</h2>
                      <p className="font-mono text-xs text-[#8CA396]">
                        {activeReport.fileName} · {formatBytes(activeReport.fileSize)} ·{' '}
                        {activeReport.formatLabel}
                      </p>
                    </div>
                    <div className="sm:text-right shrink-0">
                      <p className="text-xs text-[#6C8577]">Núcleo Recomendado</p>
                      <p className="text-base font-display font-bold text-[#39FF14] mt-0.5">
                        {activeReport.recommendedCore}
                      </p>
                      {activeReport.alternativeCores.length > 0 && (
                        <p className="text-[11px] text-[#8CA396] mt-0.5">
                          Alternativos: {activeReport.alternativeCores.join(', ')}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })()}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
                <div className="p-3.5 rounded-lg bg-[#080D0B] border border-[#16231C]">
                  <p className="text-[#6C8577]">Sistema Identificado</p>
                  <p className="text-sm font-semibold text-white mt-1">
                    {activeReport.detectedSystem
                      ? SYSTEM_BY_ID[activeReport.detectedSystem].name
                      : 'Não suportado'}
                  </p>
                </div>
                <div className="p-3.5 rounded-lg bg-[#080D0B] border border-[#16231C]">
                  <p className="text-[#6C8577]">CRC32 (Calculado dos bytes)</p>
                  <p className="font-mono text-sm text-[#39FF14] tabular-nums mt-1">
                    {activeReport.crc32}
                  </p>
                </div>
                <div className="p-3.5 rounded-lg bg-[#080D0B] border border-[#16231C]">
                  <p className="text-[#6C8577]">Versão ROMSet / Cabeçalho</p>
                  <p className="text-sm font-medium text-white mt-1">
                    {activeReport.romsetDetected ??
                      activeReport.internalHeaderTitle ??
                      activeReport.formatLabel}
                  </p>
                </div>
                <div className="sm:col-span-2 lg:col-span-3 p-3.5 rounded-lg bg-[#080D0B] border border-[#16231C]">
                  <p className="text-[#6C8577]">Assinatura SHA-1</p>
                  <p className="font-mono text-xs text-[#CFE2D7] break-all mt-1">
                    {activeReport.sha1}
                  </p>
                </div>
              </div>

              {(activeReport.requiredBios.length > 0 || activeReport.parentRomRequired) && (
                <div className="p-4 rounded-xl bg-[#080D0B] border border-[#182820] space-y-2 text-xs">
                  <h3 className="text-sm font-semibold text-white">BIOS e Dependências</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <p className="text-[#6C8577]">BIOS Necessária</p>
                      <p className="font-mono text-white mt-0.5">
                        {activeReport.requiredBios.length > 0
                          ? activeReport.requiredBios.join(', ')
                          : 'Nenhuma obrigatória'}
                      </p>
                      {activeReport.missingBios.length > 0 && (
                        <p className="text-amber-400 mt-1">
                          Ausente no Cofre local: {activeReport.missingBios.join(', ')}
                        </p>
                      )}
                    </div>
                    <div>
                      <p className="text-[#6C8577]">Dependência Parent ROM</p>
                      <p className="font-mono text-white mt-0.5">
                        {activeReport.parentRomRequired ?? 'Independente (Parent/Standalone)'}
                      </p>
                      {activeReport.missingParentRom && (
                        <p className="text-amber-400 mt-1">
                          Importe {activeReport.parentRomRequired} se o pacote for Split.
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              <div className="space-y-2.5">
                <h3 className="text-sm font-semibold text-white">
                  Diagnóstico Automático ({activeReport.issues.length} verificação(ões))
                </h3>
                <div className="space-y-2">
                  {activeReport.issues.map((iss, idx) => (
                    <div
                      key={`${iss.code}-${idx}`}
                      className="p-3.5 rounded-lg bg-[#080D0B] border border-[#16231C] text-xs space-y-1"
                    >
                      <p
                        className={`font-semibold ${
                          iss.severity === 'error'
                            ? 'text-red-400'
                            : iss.severity === 'warning'
                              ? 'text-amber-400'
                              : 'text-[#39FF14]'
                        }`}
                      >
                        {iss.title}
                      </p>
                      <p className="text-[#9BB3A5] leading-relaxed">{iss.detail}</p>
                    </div>
                  ))}
                </div>
              </div>

              {activeReport.zipEntries.length > 0 && (
                <div className="space-y-2.5">
                  <h3 className="text-sm font-semibold text-white">
                    Arquivos Internos do Pacote ZIP ({activeReport.zipEntries.length})
                  </h3>
                  <div className="max-h-56 overflow-y-auto rounded-lg border border-[#16231C] bg-[#080D0B]">
                    <table className="w-full text-left text-xs font-mono">
                      <thead>
                        <tr className="border-b border-[#16231C] text-[#6C8577]">
                          <th className="py-2 px-3">Arquivo interno</th>
                          <th className="py-2 px-3">CRC32</th>
                          <th className="py-2 px-3 text-right">Tamanho</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#111C16] text-[#CFE2D7]">
                        {activeReport.zipEntries.map((entry) => (
                          <tr key={`${entry.fileName}-${entry.crc32}`}>
                            <td className="py-1.5 px-3">{entry.fileName}</td>
                            <td className="py-1.5 px-3 text-[#39FF14] tabular-nums">{entry.crc32}</td>
                            <td className="py-1.5 px-3 text-right tabular-nums text-[#8CA396]">
                              {formatBytes(entry.uncompressedSize)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="lg:col-span-4 space-y-5">
          <div className="p-5 rounded-xl bg-[#0B110E] border border-[#192820] space-y-3">
            <h2 className="text-base font-semibold text-white">Verificações Recentes</h2>
            {checkReports.length === 0 ? (
              <p className="text-xs text-[#8CA396]">Nenhum arquivo verificado ainda nesta sessão.</p>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto">
                {checkReports.map((rep) => (
                  <button
                    key={rep.id}
                    type="button"
                    onClick={() => setActiveReport(rep)}
                    className={`w-full text-left p-3 rounded-lg border transition-colors text-xs ${
                      activeReport?.id === rep.id
                        ? 'bg-[#102017] border-[#39FF14]/60'
                        : 'bg-[#080D0B] border-[#16231C] hover:border-[#253D30]'
                    }`}
                  >
                    <p className="font-semibold text-white truncate">{rep.detectedTitle}</p>
                    <p className="font-mono text-[#6C8577] truncate mt-0.5">
                      {rep.fileName} · {rep.recommendedCore}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="p-5 rounded-xl bg-[#0B110E] border border-[#192820] space-y-3">
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#39FF14]" />
              Matriz Prioritária Neo Geo
            </h2>
            <div className="space-y-3 text-xs">
              {PRIORITY_ARCADE_PROFILES.slice(0, 3).map((p) => (
                <div key={p.officialTitle} className="pb-3 border-b border-[#16231C] last:border-0 last:pb-0">
                  <p className="font-semibold text-white">{p.officialTitle}</p>
                  <p className="font-mono text-[#39FF14] mt-0.5">
                    {p.shortNames.slice(0, 2).map((s) => `${s}.zip`).join(' / ')}
                  </p>
                  <p className="text-[#8CA396] mt-1 leading-relaxed">{p.diagnosticNotes}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
