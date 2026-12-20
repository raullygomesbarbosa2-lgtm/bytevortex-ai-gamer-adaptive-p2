import React, { useRef, useState } from 'react';
import { Cpu, FolderPlus, Gamepad2, ShieldCheck, Trash2, Upload } from 'lucide-react';
import { ARCADE_CORES, ASSET_IMAGES, PRIORITY_ARCADE_PROFILES } from '../data/systems';
import { formatBytes } from '../engine/romAnalyzer';
import { ArcadeCoreId } from '../types/bytevortex';
import { useByteVortex } from '../context/ByteVortexContext';

export const ArcadePage: React.FC = () => {
  const {
    roms,
    biosVault,
    importBiosFiles,
    removeBios,
    controlConfig,
    updateControlConfig,
    launchGameSession,
    navigate,
  } = useByteVortex();

  const biosInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedCore, setSelectedCore] = useState<ArcadeCoreId>('fbneo');
  const [biosMessage, setBiosMessage] = useState<string | null>(null);

  const arcadeRoms = roms.filter((r) => r.system === 'arcade');
  const hasNeoGeoBios = biosVault.some((b) => b.normalizedName === 'neogeo.zip');
  const activeCoreObj = ARCADE_CORES.find((c) => c.id === selectedCore)!;

  const handleBiosSelect = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const count = await importBiosFiles(files);
    setBiosMessage(`${count} arquivo(s) BIOS adicionado(s) ao Cofre local em modo somente leitura.`);
  };

  return (
    <div className="space-y-8">
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 p-6 sm:p-7 rounded-2xl bg-[#0B110E] border border-[#1A2B22] flex flex-col justify-between gap-5">
          <div className="space-y-3">
            <p className="text-xs font-medium text-[#39FF14]">
              Interface Arcade Nativa ByteVortex · Motores internos licenciados
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-white">
              Sistema Arcade Avançado &amp; Neo Geo
            </h1>
            <p className="text-sm text-[#9BB3A5] leading-relaxed">
              Gerencie os núcleos FinalBurn Neo e família MAME diretamente pela interface própria da
              ByteVortex, sem expor menus do RetroArch. Prioridade para The King of Fighters 2002
              Magic Plus II, The King of Fighters 2002, Metal Slug 3 e catálogo Neo Geo MVS.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-3 border-t border-[#17241D] text-xs">
            <div>
              <p className="text-[#6C8577]">Núcleo Ativo</p>
              <p className="text-sm font-semibold text-white mt-0.5">{activeCoreObj.name}</p>
            </div>
            <div>
              <p className="text-[#6C8577]">ROMSet Alvo</p>
              <p className="font-mono text-sm text-[#39FF14] mt-0.5">{activeCoreObj.romsetVersion}</p>
            </div>
            <div>
              <p className="text-[#6C8577]">BIOS neogeo.zip</p>
              <p
                className={`text-sm font-semibold mt-0.5 ${
                  hasNeoGeoBios ? 'text-[#39FF14]' : 'text-amber-400'
                }`}
              >
                {hasNeoGeoBios ? 'Presente no Cofre' : 'Não importada'}
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 relative rounded-2xl overflow-hidden border border-[#1A2B22] bg-gradient-to-br from-[#0A1710] to-[#050807] min-h-[210px]">
          <img
            src={ASSET_IMAGES.arcadeCore}
            alt="Controle arcade profissional em alumínio preto fosco com botões iluminados em verde"
            referrerPolicy="no-referrer"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#050807]/85 via-transparent to-transparent flex items-end p-5">
            <div className="text-xs text-[#CFE2D7]">
              Aspecto: <span className="font-mono text-[#39FF14]">{controlConfig.arcadeAspect}</span>{' '}
              · Região: <span className="font-mono text-white">{controlConfig.arcadeRegion}</span>
            </div>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold text-white">Núcleos Arcade Suportados</h2>
            <p className="text-sm text-[#8CA396]">
              Selecione o núcleo interno padrão ou consulte o status real de compatibilidade
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <label className="flex items-center gap-2 text-[#9BB3A5]">
              Proporção:
              <select
                value={controlConfig.arcadeAspect}
                onChange={(e) =>
                  updateControlConfig({
                    arcadeAspect: e.target.value as '4:3' | '16:9' | 'pixel-perfect',
                  })
                }
                className="px-2.5 py-1.5 rounded-lg bg-[#0B110E] border border-[#22362B] text-white"
              >
                <option value="4:3">4:3 Arcade Original</option>
                <option value="16:9">16:9 Expandido</option>
                <option value="pixel-perfect">Pixel Perfect</option>
              </select>
            </label>
            <label className="flex items-center gap-2 text-[#9BB3A5]">
              Região DIP:
              <select
                value={controlConfig.arcadeRegion}
                onChange={(e) =>
                  updateControlConfig({
                    arcadeRegion: e.target.value as 'USA' | 'Japan' | 'Europe' | 'World',
                  })
                }
                className="px-2.5 py-1.5 rounded-lg bg-[#0B110E] border border-[#22362B] text-white"
              >
                <option value="World">World (MVS)</option>
                <option value="Japan">Japan</option>
                <option value="USA">USA</option>
                <option value="Europe">Europe</option>
              </select>
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {ARCADE_CORES.map((core) => {
            const selected = selectedCore === core.id;
            return (
              <button
                key={core.id}
                type="button"
                onClick={() => setSelectedCore(core.id)}
                className={`text-left p-5 rounded-xl border transition-colors flex flex-col justify-between gap-3 ${
                  selected
                    ? 'bg-[#0F1B14] border-[#39FF14] bv-neon-border-glow'
                    : 'bg-[#0B110E] border-[#192820] hover:border-[#2C4738]'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display font-semibold text-base text-white flex items-center gap-2">
                      <Cpu className="w-4 h-4 text-[#39FF14]" />
                      {core.name}
                    </span>
                    <span className="font-mono text-xs text-[#8CA396]">{core.romsetVersion}</span>
                  </div>
                  <p className="text-xs text-[#8CA396]">
                    Neo Geo: <span className="text-white font-medium">{core.neogeoSupport}</span> ·{' '}
                    {core.status === 'ready_profile'
                      ? 'Perfil pronto para integração JNI'
                      : 'Integração condicional (ABI compatível)'}
                  </p>
                  <p className="text-xs text-[#9BB3A5] leading-relaxed">{core.notes}</p>
                </div>
                <p className="text-[11px] text-[#6C8577] pt-2 border-t border-[#16231C]">
                  {core.bestFor.join(' · ')}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 p-6 rounded-xl bg-[#0B110E] border border-[#192820] space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-white">Cofre Local de BIOS</h2>
              <p className="text-xs text-[#8CA396] mt-0.5">
                Importe sua própria BIOS (ex.: neogeo.zip). Nenhum arquivo protegido é distribuído.
              </p>
            </div>
            <input
              ref={biosInputRef}
              type="file"
              multiple
              accept=".zip,.bin,.rom"
              className="hidden"
              onChange={(e) => {
                void handleBiosSelect(e.target.files);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => biosInputRef.current?.click()}
              className="px-3.5 py-2 rounded-lg bg-[#122019] border border-[#274133] text-xs font-semibold text-[#39FF14] hover:border-[#39FF14] flex items-center gap-1.5 whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              Importar BIOS
            </button>
          </div>
          {biosMessage && <p className="text-xs text-[#39FF14]">{biosMessage}</p>}
          {biosVault.length === 0 ? (
            <div className="p-4 rounded-lg bg-[#080D0B] border border-[#16231C] text-xs text-[#8CA396] space-y-1.5">
              <p className="font-medium text-[#CFE2D7]">Nenhuma BIOS cadastrada</p>
              <p>
                Para títulos Neo Geo (KOF 2002 Magic Plus II, KOF 2002, Metal Slug 3), importe seu
                arquivo <span className="font-mono text-white">neogeo.zip</span> pessoal.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#16231C] border-t border-[#16231C]">
              {biosVault.map((b) => (
                <div key={b.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-mono font-semibold text-white truncate">{b.fileName}</p>
                    <p className="font-mono text-[#6C8577] tabular-nums">
                      CRC32 {b.crc32} · {formatBytes(b.fileSize)} · {b.zipEntries.length} itens
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void removeBios(b.id)}
                    className="p-1.5 rounded-md text-[#8CA396] hover:text-red-400"
                    aria-label="Remover BIOS"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-7 p-6 rounded-xl bg-[#0B110E] border border-[#192820] space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-white">Seus Jogos Arcade Importados</h2>
              <p className="text-xs text-[#8CA396] mt-0.5">
                Arquivos .zip/.7z importados na sua Biblioteca Pessoal
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('library')}
              className="px-3.5 py-2 rounded-lg bg-[#39FF14] text-[#050807] text-xs font-semibold hover:bg-[#52FF33] flex items-center gap-1.5 whitespace-nowrap"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              Importar ROM Arcade
            </button>
          </div>

          {arcadeRoms.length === 0 ? (
            <div className="p-4 rounded-lg bg-[#080D0B] border border-[#16231C] text-xs text-[#9BB3A5]">
              Nenhuma ROM Arcade importada ainda. Utilize o botão acima para adicionar seus arquivos
              pessoais ou verifique no{' '}
              <button
                type="button"
                onClick={() => navigate('rom-checker')}
                className="text-[#39FF14] underline"
              >
                ROM Checker
              </button>
              .
            </div>
          ) : (
            <div className="divide-y divide-[#16231C] border-t border-[#16231C]">
              {arcadeRoms.map((rom) => (
                <div key={rom.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div>
                    <p className="text-sm font-semibold text-white">{rom.displayName}</p>
                    <p className="font-mono text-[#6C8577]">
                      {rom.fileName} · {rom.preferredCore} · CRC32 {rom.crc32}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        launchGameSession(
                          { gameTitle: rom.displayName, system: 'arcade', coreName: activeCoreObj.name, romId: rom.id },
                          'play-solo'
                        )
                      }
                      className="px-3 py-1.5 rounded-md bg-[#39FF14] text-[#050807] font-semibold flex items-center gap-1.5"
                    >
                      <Gamepad2 className="w-3.5 h-3.5" />
                      Executar
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('rom-checker')}
                      className="px-3 py-1.5 rounded-md bg-[#121E18] border border-[#243B2E] text-white hover:border-[#39FF14] flex items-center gap-1.5"
                    >
                      <ShieldCheck className="w-3.5 h-3.5 text-[#39FF14]" />
                      Checar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="pt-3 border-t border-[#16231C] space-y-2.5">
            <h3 className="text-sm font-semibold text-white">
              Perfis Prioritários de Compatibilidade Neo Geo
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {PRIORITY_ARCADE_PROFILES.slice(0, 4).map((prof) => (
                <div key={prof.officialTitle} className="p-3 rounded-lg bg-[#080D0B] border border-[#16231C]">
                  <p className="font-semibold text-white">{prof.officialTitle}</p>
                  <p className="text-[#39FF14] mt-0.5">Recomendado: {prof.recommendedCore}</p>
                  <p className="text-[#6C8577] mt-0.5 font-mono">
                    BIOS: {prof.requiredBios.join(', ')}
                    {prof.parentSet ? ` · Parent: ${prof.parentSet}` : ''}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
