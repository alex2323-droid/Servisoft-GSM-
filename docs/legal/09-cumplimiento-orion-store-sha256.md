# 09. Cumplimiento Orión Store y GitHub Releases — SERVISOFT GSM

**Sitio web oficial:** https://servisoft-gsm.vercel.app/  
**Repositorio GitHub:** https://github.com/alex2323-droid/Servisoft-GSM-  
**Release oficial:** https://github.com/alex2323-droid/Servisoft-GSM-/releases/latest

---

## 1. Requisitos de Orión Store
- **Identificador (`id`):** `servisoft-gsm`
- **Paquete (`packageName`):** `com.servisoftgsm.app`
- **Versión:** `0.1.0-beta.1` (`versionCode: 100`)
- **Categoría:** `Utility`
- **Repositorio (`githubRepo`):** `alex2323-droid/Servisoft-GSM-`
- **Filtro (`releaseKeyword`):** `Servisoft-GSM-v0.1.0-beta.1`
- **Manifiesto:** [`public/orion-store/apps.json`](../../public/orion-store/apps.json)

## 2. Compilación Nativa y Firma Verificada
Cada lanzamiento en GitHub Releases se compila directamente desde el código fuente público del repositorio mediante GitHub Actions:
- **Android (`.apk`):** compilado con Android SDK 35 y Gradle, alineado con `zipalign` y firmado con `apksigner` (esquemas v1, v2 y v3).
- **Windows PC (`.exe`):** compilado en `windows-latest` con Electron Builder (instalador NSIS x64).
- **macOS (`.dmg`):** compilado en `macos-latest` con Electron Builder (Universal).
- **iPhone / iOS (`.ipa` y `.mobileconfig`):** compilado con Swift/UIKit para arm64 junto con perfil WebClip apuntando a `https://servisoft-gsm.vercel.app/`.

## 3. Transparencia y Seguridad
Los paquetes oficiales no contienen malware, adware ni telemetría oculta, y conectan directamente con el sitio oficial HTTPS [https://servisoft-gsm.vercel.app/](https://servisoft-gsm.vercel.app/).
