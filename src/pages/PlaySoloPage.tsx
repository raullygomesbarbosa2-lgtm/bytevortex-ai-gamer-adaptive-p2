import React from 'react';
import { RomFullscreenScreen } from '../components/RomFullscreenScreen';
import { RomGateCard } from '../components/RomGateCard';
import { useByteVortex } from '../context/ByteVortexContext';

export const PlaySoloPage: React.FC = () => {
  const { activeSession, roms, launchGameSession, clearActiveSession } = useByteVortex();

  const activeRom = activeSession ? roms.find((r) => r.id === activeSession.romId) : null;

  if (!activeSession || !activeRom) {
    return (
      <RomGateCard
        mode="solo"
        title="Jogar Sozinho · ROMs Pessoais"
        subtitle="Nenhum jogo de exemplo é exibido. Selecione ou escaneie uma pasta com suas ROMs para abrir em tela cheia com controle grande."
      />
    );
  }

  return (
    <RomFullscreenScreen
      rom={activeRom}
      mode="solo"
      isOfficialChampionship={activeSession.isOfficialChampionship}
      onChangeRom={(found) =>
        launchGameSession(
          {
            gameTitle: found.displayName,
            system: found.system,
            coreName: found.preferredCore,
            romId: found.id,
            isOfficialChampionship: activeSession.isOfficialChampionship,
          },
          'play-solo'
        )
      }
      onCloseRom={clearActiveSession}
    />
  );
};
