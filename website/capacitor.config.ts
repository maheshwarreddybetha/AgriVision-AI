import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.ayvamai.app',
  appName: 'AYVAM AI',
  webDir: 'dist',
  server: {
    androidScheme: 'http'
  }
};

export default config;