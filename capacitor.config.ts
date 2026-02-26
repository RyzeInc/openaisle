import { CapacitorConfig } from '@capacitor/cli';

// For development with live reload, set URL to your Mac's IP (e.g., http://192.168.1.100:3000)
// For production, use webDir: 'out' (static build)
const isDev = process.env.CAPACITOR_DEV === 'true';

const config: CapacitorConfig = {
  appId: 'com.openaisle.app',
  appName: 'OpenAisle',
  webDir: isDev ? undefined : 'out',
  server: isDev ? {
    androidScheme: 'http',
    iosScheme: 'http',
    // Set this to your Mac's IP address when developing!
    // Run: ipconfig getifaddr en0
    url: process.env.CAPACITOR_SERVER_URL || 'http://localhost:3000',
    cleartext: true // Allow HTTP in development
  } : {
    androidScheme: 'https',
    iosScheme: 'https',
    hostname: 'openaisle.app',
  },
  ios: {
    contentInset: 'always',
    scheme: 'OpenAisle'
  },
  plugins: {
    Camera: {
      permissions: [
        'camera'
      ]
    },
    SplashScreen: {
      launchShowDuration: 2000,
      backgroundColor: '#000000',
      showSpinner: false,
      androidSpinnerStyle: 'large',
      iosSpinnerStyle: 'small',
      spinnerColor: '#ffffff',
      splashFullScreen: true,
      splashImmersive: true
    }
  }
};

export default config;
