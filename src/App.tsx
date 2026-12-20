import React from 'react';
import { ByteVortexProvider, useByteVortex } from './context/ByteVortexContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Layout } from './components/Layout';
import { HomePage } from './pages/HomePage';
import { LibraryPage } from './pages/LibraryPage';
import { ArcadePage } from './pages/ArcadePage';
import { PlayWithMePage } from './pages/PlayWithMePage';
import { PlaySoloPage } from './pages/PlaySoloPage';
import { ChampionAiPage } from './pages/ChampionAiPage';
import { TrainingLabPage } from './pages/TrainingLabPage';
import { RomCheckerPage } from './pages/RomCheckerPage';
import { ChampionshipPage } from './pages/ChampionshipPage';
import { RefereePage } from './pages/RefereePage';
import { RankingPage } from './pages/RankingPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { SettingsPage } from './pages/SettingsPage';

const PageRouter: React.FC = () => {
  const { currentPage } = useByteVortex();

  switch (currentPage) {
    case 'home':
      return <HomePage />;
    case 'library':
      return <LibraryPage />;
    case 'arcade':
      return <ArcadePage />;
    case 'play-with-me':
      return <PlayWithMePage />;
    case 'play-solo':
      return <PlaySoloPage />;
    case 'champion-ai':
      return <ChampionAiPage />;
    case 'training-lab':
      return <TrainingLabPage />;
    case 'rom-checker':
      return <RomCheckerPage />;
    case 'championship':
      return <ChampionshipPage />;
    case 'referee':
      return <RefereePage />;
    case 'ranking':
      return <RankingPage />;
    case 'notifications':
      return <NotificationsPage />;
    case 'settings':
      return <SettingsPage />;
    default:
      return <HomePage />;
  }
};

export default function App() {
  return (
    <ErrorBoundary>
      <ByteVortexProvider>
        <Layout>
          <PageRouter />
        </Layout>
      </ByteVortexProvider>
    </ErrorBoundary>
  );
}
