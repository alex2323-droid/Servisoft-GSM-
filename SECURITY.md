# Security & Privacy Policy

## Zero Trackers & Minimal Permissions

**Servisoft GSM** is built with a strict privacy-first architecture for mobile repair technicians and end users:

- **Zero advertising SDKs** and **zero third-party behavioral trackers**.
- **Minimal Android permissions**:
  - `android.permission.INTERNET` — required to load the live GSM catalog, tutorials, and user order status.
  - `android.permission.ACCESS_NETWORK_STATE` — used solely to detect offline state and show local fallback guidance.
- **No access** to Camera, Microphone, Contacts, Location, SMS, Call Logs, or External Storage.
- **HTTPS-only transport**: cleartext HTTP traffic is disabled (`android:usesCleartextTraffic="false"`).
- **Verifiable builds**: Every `.apk`, `.exe`, `.dmg`, and `.ipa` release is compiled directly from this public repository via `.github/workflows/build-native-releases.yml` with published `SHA256SUMS.txt` checksums.

## Authorized Ownership Compliance

All GSM repair services, remote sessions, carrier unlocks, and software licensing inquiries require explicit confirmation of legitimate device ownership or verifiable authorization from the device owner.

## Reporting a Vulnerability

If you discover a security or privacy issue in Servisoft GSM, please report it responsibly by opening a private security advisory on GitHub or contacting **contacto@servisoftgsm.com**. We review reports promptly and publish fixes transparently in `CHANGELOG.md`.
