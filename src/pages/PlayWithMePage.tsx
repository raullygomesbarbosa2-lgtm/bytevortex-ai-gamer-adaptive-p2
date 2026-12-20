import React from 'react';
import { RomFullscreenScreen } from '../components/RomFullscreenScreen';
import { RomGateCard } from '../components/RomGateCard';
import { useByteVortex } from '../context/ByteVortexContext';

export const PlayWithMePage: React.FC = () => {
  const { activeSession, roms, launchGameSession, clearActiveSession } = useByteVortex();

  const activeRom = activeSession ? roms.find((r) => r.id === activeSession.romId) : null;

  if (!activeSession || !activeRom) {
    return (
      <RomGateCard
        mode="partner_ai"
        title="Jogar Comigo · Partner AI"
        subtitle="Nenhum jogo de exemplo é carregado. Conecte sua pasta Downloads / ROMs para abrir em tela cheia com controle grande e Partner AI."
      />
    );
  }

  return (
    <RomFullscreenScreen
      rom={activeRom}
      mode="partner_ai"
      onChangeRom={(found) =>
        launchGameSession(
          {
            gameTitle: found.displayName,
            system: found.system,
            coreName: found.preferredCore,
            romId: found.id,
            isOfficialChampionship: false,
          },
          'play-with-me'
        )
      }
      onCloseRom={clearActiveSession}
    />
  );
};
