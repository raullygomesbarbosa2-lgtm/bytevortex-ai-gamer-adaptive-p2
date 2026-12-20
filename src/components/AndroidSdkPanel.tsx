import React, { useState } from 'react';
import { Check, Copy, Download, Smartphone } from 'lucide-react';
import { ANDROID_SDK_FILES } from '../data/androidSdkExport';

export const AndroidSdkPanel: React.FC = () => {
  const [selectedFileName, setSelectedFileName] = useState(ANDROID_SDK_FILES[1].fileName);
  const [copied, setCopied] = useState(false);

  const activeFile =
    ANDROID_SDK_FILES.find((f) => f.fileName === selectedFileName) ?? ANDROID_SDK_FILES[0];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback silencioso
    }
  };

  const handleDownload = (fileName: string, content: string) => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadAll = () => {
    ANDROID_SDK_FILES.forEach((f, idx) => {
      setTimeout(() => handleDownload(f.fileName, f.content), idx * 140);
    });
  };

  return (
    <section className="p-6 rounded-2xl bg-[#0B110E] border border-[#1E3327] space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <p className="text-xs font-medium text-[#39FF14] flex items-center gap-1.5">
            <Smartphone className="w-3.5 h-3.5" />
            Módulo Android SDK Nativo · Zero WebView
          </p>
          <h2 className="text-xl font-bold text-white">
            Leitura Direta de ROMs no Android (Kotlin + Jetpack Compose)
          </h2>
          <p className="text-xs text-[#9BB3A5] leading-relaxed">
            Como esta prévia roda em ambiente web, o navegador não pode compilar um APK nem invocar
            permissões nativas diretamente. Abaixo estão os arquivos reais do{' '}
            <strong className="text-white">Android SDK (API 24–35)</strong> sem WebView para ler a
            pasta <span className="font-mono text-[#CFE2D7]">Downloads</span> e qualquer pasta
            autorizada via <span className="font-mono text-[#CFE2D7]">Storage Access Framework</span>{' '}
            e <span className="font-mono text-[#CFE2D7]">MANAGE_EXTERNAL_STORAGE</span>.
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadAll}
          className="px-4 py-2 rounded-lg bg-[#39FF14] text-[#050807] font-semibold text-xs hover:bg-[#52FF33] flex items-center gap-1.5 whitespace-nowrap self-start bv-neon-glow"
        >
          <Download className="w-3.5 h-3.5" />
          Baixar Todos os Arquivos (.kt / .xml)
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-[#080D0B] border border-[#17241D]">
        {ANDROID_SDK_FILES.map((file) => {
          const active = file.fileName === activeFile.fileName;
          return (
            <button
              key={file.fileName}
              type="button"
              onClick={() => {
                setSelectedFileName(file.fileName);
                setCopied(false);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-mono transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#39FF14] text-[#050807] font-semibold'
                  : 'text-[#9BB3A5] hover:text-white'
              }`}
            >
              {file.fileName}
            </button>
          );
        })}
      </div>

      <div className="rounded-xl bg-[#060A08] border border-[#18271F] overflow-hidden">
        <div className="px-4 py-3 border-b border-[#18271F] flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="min-w-0">
            <p className="font-mono text-[#39FF14] truncate">{activeFile.targetPath}</p>
            <p className="text-[#8CA396] mt-0.5">{activeFile.description}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="px-3 py-1.5 rounded-md bg-[#111C16] border border-[#243B2E] text-[#CFE2D7] hover:border-[#39FF14] flex items-center gap-1.5"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#39FF14]" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copiado' : 'Copiar'}
            </button>
            <button
              type="button"
              onClick={() => handleDownload(activeFile.fileName, activeFile.content)}
              className="px-3 py-1.5 rounded-md bg-[#111C16] border border-[#243B2E] text-[#CFE2D7] hover:border-[#39FF14] flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5 text-[#39FF14]" />
              Baixar
            </button>
          </div>
        </div>
        <pre className="p-4 overflow-x-auto max-h-[380px] overflow-y-auto text-[11px] leading-relaxed font-mono text-[#CFE2D7]">
          <code>{activeFile.content}</code>
        </pre>
      </div>
    </section>
  );
};
