# 10. Declaración de Permisos Multiplataforma — SERVISOFT GSM

**Última actualización:** 2026-12-06  
**Identificador de paquete:** `com.servisoftgsm.app` (`v0.1.0-beta.1`)  
**Sitio web oficial:** https://servisoft-gsm.vercel.app/

---

En cumplimiento de los requisitos de transparencia de **Orión Store**, a continuación se detallan todos los permisos del sistema operativo declarados por **SERVISOFT GSM** en cada plataforma. La aplicación aplica el **principio de mínimos privilegios**.

## 1. Android (`.apk` · SDK 26–35)
Declarados en [`android/app/src/main/AndroidManifest.xml`](../../android/app/src/main/AndroidManifest.xml):

| Permiso | Justificación técnica |
| :--- | :--- |
| `android.permission.INTERNET` | Conectar de forma cifrada (HTTPS) con [https://servisoft-gsm.vercel.app/](https://servisoft-gsm.vercel.app/), cargar el catálogo de herramientas/servicios, gestionar inicios de sesión y consultar al asistente **Hermes GSM**. |
| `android.permission.ACCESS_NETWORK_STATE` | Comprobar si el dispositivo dispone de conexión a Internet antes de enviar solicitudes de servicio o abrir enlaces de soporte. |

**Permisos NO solicitados en Android:** la aplicación **no solicita** acceso a micrófono (`RECORD_AUDIO`), cámara (`CAMERA`), contactos, SMS, ubicación GPS, almacenamiento externo general ni llamadas telefónicas.

## 2. Windows PC (`.exe`) y macOS (`.dmg`)
Configurados en [`electron/main.cjs`](../../electron/main.cjs) y [`electron-builder.yml`](../../electron-builder.yml):
- Ejecución con `contextIsolation: true` y `nodeIntegration: false`.
- Acceso exclusivo de red HTTPS hacia [https://servisoft-gsm.vercel.app/](https://servisoft-gsm.vercel.app/) y apertura externa controlada de enlaces (WhatsApp / GitHub Releases).
- Sin acceso oculto a archivos del sistema, micrófono ni cámara.

## 3. iPhone / iPad (`.ipa` y `.mobileconfig`)
Configurados en [`ios/App/App/Info.plist`](../../ios/App/App/Info.plist) y el perfil WebClip:
- Contenedor web seguro de pantalla completa apuntando a [https://servisoft-gsm.vercel.app/](https://servisoft-gsm.vercel.app/).
- Sin acceso a micrófono, cámara, fotos, contactos ni identificadores de seguimiento entre aplicaciones (`ATT` no requerido).
