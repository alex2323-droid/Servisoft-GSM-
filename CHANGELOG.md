# Changelog

All notable changes to **Servisoft GSM** (Android, Windows PC, macOS, and iOS) are documented in this file.

## [1.0.0] - 2026-12-06

### Added
- **Android Native App (`com.servisoftgsm.app`, versionCode `200`)**:
  - Signed universal release APK (`Servisoft-GSM-v1.0.0-universal.apk`) built transparently via GitHub Actions.
  - Strict HTTPS-only navigation (`usesCleartextTraffic="false"`), minimal permissions (`INTERNET` and `ACCESS_NETWORK_STATE`), and built-in offline fallback view.
  - Support for Google Sign-In popup flows inside the app for **Mis Pedidos** cloud order tracking.
- **Desktop & Apple Packages**:
  - Windows 64-bit installer (`Servisoft-GSM-v1.0.0-win64-setup.exe`).
  - macOS universal disk image (`Servisoft-GSM-v1.0.0-macos-universal.dmg`).
  - iOS arm64 package (`Servisoft-GSM-v1.0.0-ios.ipa`) and iPhone Home Screen profile.
- **Core GSM Toolkit Features**:
  - Curated catalog of GSM diagnostic utilities, FRP/firmware references, and software license compatibility guides (UnlockTool, TSM Tool, Knox Wizard Tool, Shell Tool, Fenix Tool).
  - Step-by-step USB driver installation and troubleshooting tutorials for mobile repair benches.
  - **Mis Pedidos** user panel backed by Firestore for real-time order and technical inquiry tracking.
  - **Hermes GSM** interactive technical catalog specialist with instant offline/local fallback responses.
- **Store Compliance & Integrity**:
  - Added Apache-2.0 `LICENSE`, `SECURITY.md`, `CONTRIBUTING.md`, `fastlane/metadata/android/`, and automated `SHA256SUMS.txt` generation in GitHub Releases.
