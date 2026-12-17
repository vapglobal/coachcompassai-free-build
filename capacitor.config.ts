import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'ai.coachcompass.app',
  appName: 'CoachCompass',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    iosScheme: 'https',
  },
  ios: {
    contentInset: 'automatic',
    preferredContentMode: 'mobile',
    backgroundColor: '#361123',
  },
  plugins: {
    // Apply before the native transaction listener starts; the server grants access before finish.
    NativePurchases: {
      autoFinishTransactions: false,
    },
    SplashScreen: {
      launchShowDuration: 2000,
      // Same colour the splash image is filled with (brand-icons.manifest.json tile_color).
      backgroundColor: '#361123',
      showSpinner: false,
    },
    StatusBar: {
      style: 'dark',
    },
  },
};

export default config;
