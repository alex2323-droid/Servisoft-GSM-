<p align="center">
  <img src="public/pwa-512x512.png" alt="Servisoft GSM Icon" width="112" height="112" />
</p>

<h1 align="center">Servisoft GSM</h1>

<p align="center">
  <strong>Open-source GSM technician toolkit, USB driver guide, software license catalog, and order tracking utility for Android, Windows PC, macOS, and iOS.</strong>
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-Apache_2.0-3535D9?style=flat-square" alt="Apache 2.0 License" /></a>
  <a href="https://github.com/alex2323-droid/Servisoft-GSM-/releases/latest"><img src="https://img.shields.io/github/v/release/alex2323-droid/Servisoft-GSM-?style=flat-square&color=16A34A" alt="Latest Release" /></a>
  <a href="https://servisoft-gsm.vercel.app/"><img src="https://img.shields.io/badge/Web-servisoft--gsm.vercel.app-0E1028?style=flat-square" alt="Official Website" /></a>
</p>

---

## Overview (English)

**Servisoft GSM** is an open-source technical utility built for mobile phone repair laboratories, GSM technicians, and authorized device owners. It provides structured software tool catalogs, USB driver setup tutorials, official license & credit compatibility guides, real-time order tracking (**Mis Pedidos**), and the **Hermes GSM** technical catalog assistant.

- **Official Website:** https://servisoft-gsm.vercel.app/
- **Downloads (Android `.apk`, Windows `.exe`, macOS `.dmg`, iOS `.ipa`):** https://github.com/alex2323-droid/Servisoft-GSM-/releases
- **Orion Store Catalog Manifest:** [`public/orion-store/apps.json`](./public/orion-store/apps.json)
- **Fastlane Android Metadata:** [`fastlane/metadata/android/`](./fastlane/metadata/android/)

### Key Features

- **GSM Tools & Firmware Reference**: Categorized diagnostic suites, firmware restoration checklists, and authorized FRP/service workflows.
- **Software Licenses & Credits Directory**: Reference and activation support for UnlockTool, TSM Tool, Knox Wizard Tool, Shell Tool, Fenix Tool, and multi-brand utilities.
- **USB Driver & Troubleshooting Guides**: Step-by-step setup guides for Qualcomm, MediaTek, Samsung, and Spreadtrum drivers.
- **My Orders (`Mis Pedidos`)**: Track submitted service requests and license orders in real time with status filtering and notes updates.
- **Hermes GSM Assistant**: Instant catalog Q&A for supported tools, carriers, tutorials, and delivery channels.
- **Zero Trackers & Open Source**: No ad SDKs, no hidden trackers, HTTPS-only transport, and public GitHub Actions builds with `SHA256SUMS.txt`.

### Permissions Transparency (Android)

| Permission | Purpose |
| :--- | :--- |
| `INTERNET` | Loads live GSM tool catalogs, driver guides, and user order status over HTTPS. |
| `ACCESS_NETWORK_STATE` | Detects connectivity to display local offline guidance when disconnected. |

No access to Contacts, Location, Camera, Microphone, SMS, or Storage is requested. See [SECURITY.md](./SECURITY.md) for details.

---

## Descripción (Español)

**Servisoft GSM** es una plataforma abierta de herramientas GSM, software técnico, guías de drivers USB, licencias digitales, servicios de liberación y desbloqueo autorizado, seguimiento de pedidos (**Mis Pedidos**) y asistente técnico **Hermes GSM**.

---

## Screenshots / Capturas

![Inicio Servisoft GSM](public/orion-store/screenshots/orion_store_captura_1_inicio.png)
![Herramientas GSM](public/orion-store/screenshots/orion_store_captura_2_herramientas.png)
![App v1.0.0](public/orion-store/screenshots/orion_store_captura_3_beta_descargas.png)

---

## Build From Source

All releases are compiled transparently from this repository via [`.github/workflows/build-native-releases.yml`](./.github/workflows/build-native-releases.yml). See [CONTRIBUTING.md](./CONTRIBUTING.md) for local build instructions for Android (`gradle -p android :app:assembleRelease`) and Windows/macOS (`electron-builder`).

## Legal & Store Documentation

- [Política de Privacidad](./docs/legal/01-politica-de-privacidad.md)
- [Política de Cookies](./docs/legal/02-politica-de-cookies.md)
- [Aviso Legal](./docs/legal/03-aviso-legal.md)
- [Términos y Condiciones de Uso](./docs/legal/04-terminos-y-condiciones.md)
- [Condiciones de Contratación y Servicios](./docs/legal/05-condiciones-de-contratacion.md)
- [Política de Devoluciones y Reembolsos](./docs/legal/06-politica-de-devoluciones-y-reembolsos.md)
- [Política de Propiedad Intelectual](./docs/legal/07-propiedad-intelectual.md)
- [EULA v1.0.0 (Orión Store)](./docs/legal/08-eula-beta-orion-store.md)
- [Cumplimiento Orión Store](./docs/legal/09-cumplimiento-orion-store-sha256.md)
- [Declaración de Permisos Multiplataforma](./docs/legal/10-declaracion-permisos-multiplataforma.md)

## License

Licensed under the [Apache License 2.0](./LICENSE).
