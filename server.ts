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

async function startServer() {
  const app = express();
  const server = http.createServer(app);
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'Servisoft GSM Server',
      liveTranslateConfigured: Boolean(process.env.GEMINI_API_KEY),
    });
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
      // Fallback between gemini-3.5-live-translate-preview and gemini-4-live-translate if one is unavailable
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
            .catch(() => {
              // Handled in sessionPromise catch
            });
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
