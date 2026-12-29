import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'solutions.dedalo.smartsagra',
  appName: 'SmartSagra',
  webDir: 'www',
  server: {
    // Con https il browser interno bloccherebbe il server della sagra, che nella rete locale risponde in http
    androidScheme: 'http'
  },
  plugins: {
    SystemBars: {
      initialViewportFitValueHint: 'cover'
    }
  }
};

export default config;
