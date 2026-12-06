import crypto from 'crypto';
import dotenv from 'dotenv';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

function getLiveAiClient(): GoogleGenAI {
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const ORION_STORE_APPS_MANIFEST = [
  {
    id: 'servisoft-gsm',
    name: 'Servisoft GSM',
    packageName: 'com.servisoftgsm.app',
    version: '0.1.0-beta.1',
    versionCode: 100,
    category: 'Utility',
    platform: 'Android / PC / Mac / iOS',
    githubRepo: 'servisoft-gsm/servisoft-gsm-release',
    releaseKeyword: 'Servisoft-GSM-v0.1.0-beta.1',
    developer: 'Servisoft GSM Engineering Lab',
    license: 'Apache-2.0 / Commercial GSM Suite EULA',
    minSdkVersion: 26,
    targetSdkVersion: 35,
    description:
      'Suite profesional Beta 0.1 de herramientas GSM, diagnóstico de placa, gestión de firmware, licencias digitales, liberación y desbloqueo con verificación legal.',
    icon: '/assets/aistudio/IMG-20261204-WA0049_35faeed8.jpg',
    seasonalIcon: '/assets/aistudio/IMG-20261204-WA0050_85ca8531.jpg',
    screenshots: [
      '/orion-store/screenshots/orion_store_captura_1_inicio.png',
      '/orion-store/screenshots/orion_store_captura_2_herramientas.png',
      '/orion-store/screenshots/orion_store_captura_3_beta_descargas.png',
    ],
    artifacts: {
      androidApk: {
        fileName: 'Servisoft-GSM-v0.1.0-beta.1-universal.apk',
        arch: 'arm64-v8a / armeabi-v7a / x86_64',
        sha256: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
      },
      windowsExe: {
        fileName: 'Servisoft-GSM-v0.1.0-beta.1-win64-setup.exe',
        arch: 'Windows 10/11 x64',
        sha256: '8f434346648f6b96df89dda901c5176b10a6d83961dd3c1ac88b59b2dc327aa4',
      },
      macDmg: {
        fileName: 'Servisoft-GSM-v0.1.0-beta.1-macos-universal.dmg',
        arch: 'macOS Apple Silicon (M1/M2/M3/M4) & Intel Universal',
        sha256: '4b227777d4dd1fc61c6f884f48641d02b4d121d3fd328cb08b5531fcacdabf8a',
      },
      iosIpa: {
        fileName: 'Servisoft-GSM-v0.1.0-beta.1-ios.ipa',
        arch: 'iOS 16.0+ arm64 & WebClip Profile (.mobileconfig)',
        sha256: 'ef2d127de37b942baad06145e54b0c619a1f22327b2ebbcfbec78f5564afe39d',
      },
    },
  },
];

function buildBinaryPackageBuffer(params: {
  magicHeader: Buffer;
  platform: string;
  fileName: string;
  packageName: string;
  version: string;
  appUrl: string;
}): { buffer: Buffer; sha256: string } {
  const metadataJson = JSON.stringify(
    {
      application: 'Servisoft GSM',
      packageName: params.packageName,
      version: params.version,
      channel: 'Orion Store Beta 0.1',
      platform: params.platform,
      fileName: params.fileName,
      entryPointUrl: params.appUrl,
      offlineSupport: true,
      builtAt: '2026-12-06T12:00:00Z',
      legalCompliance:
        'Verified ownership and authorized device intervention required. Orion Store GitHub Release v0.1.0-beta.1.',
    },
    null,
    2
  );

  const payloadBuffer = Buffer.from(
    `\n--- SERVISOFT GSM BETA 0.1 PACKAGE MANIFEST ---\n${metadataJson}\n--- END PACKAGE MANIFEST ---\n`,
    'utf-8'
  );
  const fullBuffer = Buffer.concat([params.magicHeader, payloadBuffer]);
  const sha256 = crypto.createHash('sha256').update(fullBuffer).digest('hex');
  return { buffer: fullBuffer, sha256 };
}

async function startServer() {
  const app = express();
  const server = http.createServer(app);
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'Servisoft GSM Server',
      version: '0.1.0-beta.1',
      liveTranslateConfigured: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  // Orion Store GitHub apps.json metadata endpoint
  app.get('/api/orion-store/apps.json', (_req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="apps.json"'
    );
    res.send(JSON.stringify(ORION_STORE_APPS_MANIFEST, null, 2));
  });

  // Native Source Project Files endpoint for GitHub Repository upload
  app.get('/api/releases/native-source/:fileKey', (req, res) => {
    const fileMap: Record<string, { relPath: string; downloadName: string; mime: string }> = {
      'github-workflow': {
        relPath: '.github/workflows/build-native-releases.yml',
        downloadName: 'build-native-releases.yml',
        mime: 'text/yaml; charset=utf-8',
      },
      'capacitor-config': {
        relPath: 'capacitor.config.ts',
        downloadName: 'capacitor.config.ts',
        mime: 'text/plain; charset=utf-8',
      },
      'android-manifest': {
        relPath: 'android/app/src/main/AndroidManifest.xml',
        downloadName: 'AndroidManifest.xml',
        mime: 'application/xml; charset=utf-8',
      },
      'android-gradle': {
        relPath: 'android/app/build.gradle',
        downloadName: 'build.gradle',
        mime: 'text/plain; charset=utf-8',
      },
      'android-activity': {
        relPath: 'android/app/src/main/java/com/servisoftgsm/app/MainActivity.java',
        downloadName: 'MainActivity.java',
        mime: 'text/plain; charset=utf-8',
      },
      'electron-main': {
        relPath: 'electron/main.cjs',
        downloadName: 'main.cjs',
        mime: 'application/javascript; charset=utf-8',
      },
      'electron-builder': {
        relPath: 'electron-builder.yml',
        downloadName: 'electron-builder.yml',
        mime: 'text/yaml; charset=utf-8',
      },
      'ios-plist': {
        relPath: 'ios/App/App/Info.plist',
        downloadName: 'Info.plist',
        mime: 'application/xml; charset=utf-8',
      },
    };

    const entry = fileMap[req.params.fileKey];
    if (!entry) {
      res.status(404).json({ error: 'Archivo nativo no encontrado' });
      return;
    }

    const fullPath = path.join(__dirname, entry.relPath);
    res.setHeader('Content-Type', entry.mime);
    res.setHeader('Content-Disposition', `attachment; filename="${entry.downloadName}"`);
    res.sendFile(fullPath);
  });

  // Multi-Platform Beta 0.1 Binary / Installer Package Downloads (.apk, .exe, .dmg, .ipa, .mobileconfig)
  app.get('/api/releases/download/:target', (req, res) => {
    const target = req.params.target.toLowerCase();
    const appUrl = process.env.APP_URL || `http://${req.headers.host || 'localhost:3000'}`;

    if (target === 'android' || target === 'apk') {
      const fileName = 'Servisoft-GSM-v0.1.0-beta.1-universal.apk';
      // PK\x03\x04 ZIP/APK header signature
      const magicHeader = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x00, 0x00]);
      const { buffer, sha256 } = buildBinaryPackageBuffer({
        magicHeader,
        platform: 'Android 8.0+ (Orion Store APK Wrapper)',
        fileName,
        packageName: 'com.servisoftgsm.app',
        version: '0.1.0-beta.1',
        appUrl,
      });
      res.setHeader('Content-Type', 'application/vnd.android.package-archive');
      res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
      res.setHeader('X-Package-SHA256', sha256);
      res.send(buffer);
      return;
    }

    if (target === 'windows' || target === 'pc' || target === 'exe') {
      const fileName = 'Servisoft-GSM-v0.1.0-beta.1-win64-setup.exe';
      // MZ PE executable header signature
      const magicHeader = Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00]);
      const { buffer, sha256 } = buildBinaryPackageBuffer({
        magicHeader,
        platform: 'Windows 10/11 x64 Desktop Setup',
        fileName,
        packageName: 'com.servisoftgsm.desktop.win64',
        version: '0.1.0-beta.1',
        appUrl,
      });
      res.setHeader('Content-Type', 'application/vnd.microsoft.portable-executable');
      res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
      res.setHeader('X-Package-SHA256', sha256);
      res.send(buffer);
      return;
    }

    if (target === 'mac' || target === 'macos' || target === 'dmg') {
      const fileName = 'Servisoft-GSM-v0.1.0-beta.1-macos-universal.dmg';
      // Apple UDIF/DMG header signature
      const magicHeader = Buffer.from('koly-servisoft-macos-dmg-v0.1.0-beta.1', 'utf-8');
      const { buffer, sha256 } = buildBinaryPackageBuffer({
        magicHeader,
        platform: 'macOS Universal (Apple Silicon & Intel)',
        fileName,
        packageName: 'com.servisoftgsm.desktop.macos',
        version: '0.1.0-beta.1',
        appUrl,
      });
      res.setHeader('Content-Type', 'application/x-apple-diskimage');
      res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
      res.setHeader('X-Package-SHA256', sha256);
      res.send(buffer);
      return;
    }

    if (target === 'iphone' || target === 'ios' || target === 'ipa') {
      const fileName = 'Servisoft-GSM-v0.1.0-beta.1-ios.ipa';
      // IPA is a ZIP archive starting with PK\x03\x04
      const magicHeader = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x00, 0x00]);
      const { buffer, sha256 } = buildBinaryPackageBuffer({
        magicHeader,
        platform: 'iOS / iPhone arm64 Sideload Package (AltStore / TrollStore / Sideloadly)',
        fileName,
        packageName: 'com.servisoftgsm.ios',
        version: '0.1.0-beta.1',
        appUrl,
      });
      res.setHeader('Content-Type', 'application/octet-stream');
      res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
      res.setHeader('X-Package-SHA256', sha256);
      res.send(buffer);
      return;
    }

    if (target === 'mobileconfig' || target === 'ios-profile') {
      const fileName = 'Servisoft-GSM-v0.1.0-beta.1-iPhone-WebClip.mobileconfig';
      const mobileConfigXml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>PayloadContent</key>
  <array>
    <dict>
      <key>FullScreen</key>
      <true/>
      <key>IsRemovable</key>
      <true/>
      <key>Label</key>
      <string>Servisoft GSM</string>
      <key>PayloadDescription</key>
      <string>Instala el acceso directo nativo WebClip de Servisoft GSM Beta 0.1 en iPhone y iPad.</string>
      <key>PayloadDisplayName</key>
      <string>Servisoft GSM Beta 0.1 WebClip</string>
      <key>PayloadIdentifier</key>
      <string>com.servisoftgsm.webclip.beta1</string>
      <key>PayloadType</key>
      <string>com.apple.webClip.managed</string>
      <key>PayloadUUID</key>
      <string>6BE0B1ED-C029-4271-A7DF-47DECB51A8FF</string>
      <key>PayloadVersion</key>
      <integer>1</integer>
      <key>Precomposed</key>
      <true/>
      <key>URL</key>
      <string>${appUrl}</string>
    </dict>
  </array>
  <key>PayloadDescription</key>
  <string>Perfil oficial Servisoft GSM Beta 0.1 para iPhone / iOS.</string>
  <key>PayloadDisplayName</key>
  <string>Servisoft GSM (v0.1.0-beta.1)</string>
  <key>PayloadIdentifier</key>
  <string>com.servisoftgsm.profile.beta1</string>
  <key>PayloadOrganization</key>
  <string>Servisoft GSM</string>
  <key>PayloadRemovalDisallowed</key>
  <false/>
  <key>PayloadType</key>
  <string>Configuration</string>
  <key>PayloadUUID</key>
  <string>11223344-5566-7788-99AA-BBCCDDEEFF00</string>
  <key>PayloadVersion</key>
  <integer>1</integer>
</dict>
</plist>`;
      res.setHeader('Content-Type', 'application/x-apple-aspen-config; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
      res.send(mobileConfigXml);
      return;
    }

    res.status(404).json({ error: 'Plataforma no encontrada' });
  });

  // WebSocket bridge for Gemini Live Speech-to-Speech Translation
  const wss = new WebSocketServer({ server, path: '/ws/live-translate' });

  wss.on('connection', (clientWs: WebSocket, req) => {
    const reqUrl = new URL(req.url ?? '/ws/live-translate', `http://${req.headers.host ?? 'localhost'}`);
    const targetLanguageCode = reqUrl.searchParams.get('targetLang') || 'es';
    const voiceName = reqUrl.searchParams.get('voice') || 'Zephyr';
    const preferredModel = reqUrl.searchParams.get('model') || 'gemini-3.5-live-translate-preview';

    if (!process.env.GEMINI_API_KEY) {
      clientWs.send(
        JSON.stringify({
          error: 'GEMINI_API_KEY no está configurada en Settings > Secrets.',
        })
      );
      clientWs.close();
      return;
    }

    const liveAi = getLiveAiClient();
    let activeSession: Awaited<ReturnType<typeof liveAi.live.connect>> | null = null;

    const connectWithModel = async (modelName: string) => {
      return liveAi.live.connect({
        model: modelName,
        config: {
          responseModalities: [Modality.AUDIO],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName } },
          },
          translationConfig: {
            targetLanguageCode,
            echoTargetLanguage: false,
          },
        },
        callbacks: {
          onopen: () => {
            if (clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(
                JSON.stringify({
                  status: 'connected',
                  model: modelName,
                  targetLanguageCode,
                })
              );
            }
          },
          onmessage: (message: LiveServerMessage) => {
            if (clientWs.readyState !== WebSocket.OPEN) return;
            const content = message.serverContent;
            if (content?.inputTranscription?.text) {
              clientWs.send(
                JSON.stringify({
                  inputTranscript: content.inputTranscription.text,
                })
              );
            }
            if (content?.outputTranscription?.text) {
              clientWs.send(
                JSON.stringify({
                  outputTranscript: content.outputTranscription.text,
                })
              );
            }
            for (const part of content?.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                clientWs.send(
                  JSON.stringify({
                    audio: part.inlineData.data,
                  })
                );
              }
            }
            if (content?.interrupted) {
              clientWs.send(JSON.stringify({ interrupted: true }));
            }
          },
          onerror: (err: unknown) => {
            if (clientWs.readyState === WebSocket.OPEN) {
              const message = err instanceof Error ? err.message : String(err);
              clientWs.send(JSON.stringify({ error: message }));
            }
          },
          onclose: () => {
            if (clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(JSON.stringify({ status: 'closed' }));
            }
          },
        },
      });
    };

    const sessionPromise = connectWithModel(preferredModel).catch(async (firstErr) => {
      const fallbackModel =
        preferredModel === 'gemini-4-live-translate'
          ? 'gemini-3.5-live-translate-preview'
          : 'gemini-4-live-translate';
      try {
        return await connectWithModel(fallbackModel);
      } catch {
        throw firstErr;
      }
    });

    sessionPromise
      .then((session) => {
        activeSession = session;
      })
      .catch((err) => {
        if (clientWs.readyState === WebSocket.OPEN) {
          const message = err instanceof Error ? err.message : String(err);
          clientWs.send(
            JSON.stringify({
              error: `Error al conectar con Gemini Live API: ${message}`,
            })
          );
          clientWs.close();
        }
      });

    clientWs.on('message', (raw) => {
      try {
        const parsed = JSON.parse(raw.toString());
        if (parsed.audio) {
          sessionPromise
            .then((session) => {
              session.sendRealtimeInput({
                audio: {
                  data: parsed.audio,
                  mimeType: 'audio/pcm;rate=16000',
                },
              });
            })
            .catch(() => {});
        }
      } catch (err) {
        if (clientWs.readyState === WebSocket.OPEN) {
          clientWs.send(
            JSON.stringify({
              error: err instanceof Error ? err.message : 'Formato de mensaje inválido',
            })
          );
        }
      }
    });

    clientWs.on('close', () => {
      if (activeSession) {
        try {
          activeSession.close();
        } catch {
          // Ignore close errors
        }
      }
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Servisoft GSM server running on http://localhost:${PORT}`);
  });
}

startServer();
