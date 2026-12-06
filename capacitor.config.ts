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
    androidScheme: 'https',
    iosScheme: 'capacitor',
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
