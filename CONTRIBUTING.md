# Contributing to Servisoft GSM

Contributions, bug reports, driver tutorials, and build improvements are welcome.

## Building from Source

### Web Application
```bash
npm install
npm run build
```

### Android APK (`com.servisoftgsm.app`)
Requirements: JDK 17, Android SDK (API 35), Gradle 8.7.
```bash
gradle -p android :app:assembleRelease --no-daemon
```

### Windows PC (`.exe`) & macOS (`.dmg`)
Requirements: Node.js 22.
```bash
cd electron
npm install
npx electron-builder --win nsis --x64 --publish never
# or on macOS:
npx electron-builder --mac dmg --universal --publish never
```

## License

By contributing, you agree that your contributions will be licensed under the **Apache License 2.0** (`LICENSE`).
