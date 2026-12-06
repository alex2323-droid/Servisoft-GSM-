/**
 * Capacitor Native Configuration for Android (.apk) and iOS/iPhone (.ipa)
 * Package ID: com.servisoftgsm.app
 * Version: 0.1.0-beta.1
 */
const config = {
  appId: 'com.servisoftgsm.app',
  appName: 'Servisoft GSM',
  webDir: 'dist',
  bundledWebRuntime: false,
  server: {
    url: 'https://servisoft-gsm.vercel.app/',
    hostname: 'servisoft-gsm.vercel.app',
    androidScheme: 'https',
    iosScheme: 'capacitor',
    allowNavigation: ['servisoft-gsm.vercel.app'],
  },
  android: {
    buildOptions: {
      keystorePath: 'release-key.jks',
      keystoreAlias: 'servisoftgsm',
      releaseType: 'APK',
    },
    backgroundColor: '#080914',
  },
  ios: {
    contentInset: 'always',
    backgroundColor: '#080914',
    scheme: 'ServisoftGSM',
  },
};

export default config;
