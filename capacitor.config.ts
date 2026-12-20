import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.bytevortex.aigamer',
  appName: 'ByteVortex AI Gamer',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
};

export default config;
