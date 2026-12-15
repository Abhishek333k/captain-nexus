import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.silenvault.allydocs',
  appName: 'AllyDocs',
  webDir: 'dist-captain',
  android: {
    allowMixedContent: false
  }
};

export default config;

