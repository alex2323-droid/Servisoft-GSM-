import React, { useState, useRef, useEffect } from 'react';
import { Mic, MicOff, Volume2, Languages, X, AlertCircle } from 'lucide-react';

interface LiveTranslatorModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const TARGET_LANGUAGES = [
  { code: 'es', label: 'Español (ES)' },
  { code: 'en', label: 'Inglés (EN)' },
  { code: 'zh', label: 'Chino Mandarín (ZH)' },
  { code: 'pt', label: 'Portugués (PT)' },
  { code: 'de', label: 'Alemán (DE)' },
  { code: 'fr', label: 'Francés (FR)' },
  { code: 'ar', label: 'Árabe (AR)' },
];

const VOICE_PRESETS = ['Zephyr', 'Puck', 'Charon', 'Kore', 'Fenrir'] as const;

function float32ToBase64Pcm16(float32Array: Float32Array): string {
  const pcm16 = new Int16Array(float32Array.length);
  for (let i = 0; i < float32Array.length; i++) {
    const s = Math.max(-1, Math.min(1, float32Array[i]));
    pcm16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  const bytes = new Uint8Array(pcm16.buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64Pcm16ToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const pcm16 = new Int16Array(bytes.buffer);
  const float32 = new Float32Array(pcm16.length);
  for (let i = 0; i < pcm16.length; i++) {
    float32[i] = pcm16[i] / 32768.0;
  }
  return float32;
}

export const LiveTranslatorModal: React.FC<LiveTranslatorModalProps> = ({ isOpen, onClose }) => {
  const [targetLang, setTargetLang] = useState('en');
  const [voiceName, setVoiceName] = useState<string>('Zephyr');
  const [isStreaming, setIsStreaming] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<'idle' | 'connecting' | 'connected' | 'error'>('idle');
  const [errorText, setErrorText] = useState<string | null>(null);
  const [inputTranscript, setInputTranscript] = useState<string>('');
  const [outputTranscript, setOutputTranscript] = useState<string>('');

  const wsRef = useRef<WebSocket | null>(null);
  const inputAudioCtxRef = useRef<AudioContext | null>(null);
  const outputAudioCtxRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const nextStartTimeRef = useRef<number>(0);

  const stopSession = () => {
    setIsStreaming(false);
    setConnectionStatus('idle');

    if (processorRef.current) {
      try {
        processorRef.current.disconnect();
      } catch {
        // ignore
      }
      processorRef.current = null;
    }

    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }

    if (inputAudioCtxRef.current) {
      inputAudioCtxRef.current.close().catch(() => {});
      inputAudioCtxRef.current = null;
    }

    if (outputAudioCtxRef.current) {
      outputAudioCtxRef.current.close().catch(() => {});
      outputAudioCtxRef.current = null;
    }

    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    nextStartTimeRef.current = 0;
  };

  useEffect(() => {
    if (!isOpen) {
      stopSession();
    }
    return () => {
      stopSession();
    };
  }, [isOpen]);

  const scheduleAudioChunk = (base64Audio: string) => {
    const outCtx = outputAudioCtxRef.current;
    if (!outCtx) return;

    const float32Data = base64Pcm16ToFloat32(base64Audio);
    const audioBuffer = outCtx.createBuffer(1, float32Data.length, 24000);
    audioBuffer.getChannelData(0).set(float32Data);

    const sourceNode = outCtx.createBufferSource();
    sourceNode.buffer = audioBuffer;
    sourceNode.connect(outCtx.destination);

    const now = outCtx.currentTime;
    const startTime = Math.max(now, nextStartTimeRef.current);
    sourceNode.start(startTime);
    nextStartTimeRef.current = startTime + audioBuffer.duration;
  };

  const startSession = async () => {
    setErrorText(null);
    setInputTranscript('');
    setOutputTranscript('');
    setConnectionStatus('connecting');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const inputCtx = new AudioContext({ sampleRate: 16000 });
      const outputCtx = new AudioContext({ sampleRate: 24000 });
      inputAudioCtxRef.current = inputCtx;
      outputAudioCtxRef.current = outputCtx;
      nextStartTimeRef.current = outputCtx.currentTime;

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws/live-translate?targetLang=${encodeURIComponent(
        targetLang
      )}&voice=${encodeURIComponent(voiceName)}`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        const source = inputCtx.createMediaStreamSource(stream);
        const processor = inputCtx.createScriptProcessor(4096, 1, 1);
        processorRef.current = processor;

        processor.onaudioprocess = (e) => {
          if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
            const channelData = e.inputBuffer.getChannelData(0);
            const base64Pcm = float32ToBase64Pcm16(channelData);
            wsRef.current.send(JSON.stringify({ audio: base64Pcm }));
          }
        };

        source.connect(processor);
        processor.connect(inputCtx.destination);
        setIsStreaming(true);
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.status === 'connected') {
            setConnectionStatus('connected');
          }
          if (msg.inputTranscript) {
            setInputTranscript((prev) => `${prev} ${msg.inputTranscript}`.trim());
          }
          if (msg.outputTranscript) {
            setOutputTranscript((prev) => `${prev} ${msg.outputTranscript}`.trim());
          }
          if (msg.audio) {
            scheduleAudioChunk(msg.audio);
          }
          if (msg.interrupted && outputAudioCtxRef.current) {
            nextStartTimeRef.current = outputAudioCtxRef.current.currentTime;
          }
          if (msg.error) {
            setErrorText(msg.error);
            setConnectionStatus('error');
          }
        } catch {
          // ignore malformed messages
        }
      };

      ws.onerror = () => {
        setErrorText('Error de conexión WebSocket con el puente de traducción en vivo.');
        setConnectionStatus('error');
      };

      ws.onclose = () => {
        setIsStreaming(false);
      };
    } catch (err) {
      setErrorText(
        err instanceof Error
          ? err.message
          : 'No se pudo acceder al micrófono para iniciar la traducción en vivo.'
      );
      setConnectionStatus('error');
      stopSession();
    }
  };

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="live-translator-title"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="bg-[#10102D] border border-[#3535D9]/60 rounded-xl max-w-2xl w-full p-6 space-y-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-[#3535D9]/20 text-[#3535D9]">
              <Languages className="w-5 h-5" />
            </div>
            <div>
              <h2 id="live-translator-title" className="text-lg font-bold text-white">
                Traductor Técnico de Voz en Tiempo Real
              </h2>
              <p className="text-xs text-[#E5E7EB]/75">
                Interpretación simultánea voz a voz (16kHz PCM entrada · 24kHz PCM salida) para soporte GSM internacional
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar traductor en vivo"
            className="p-1.5 text-[#E5E7EB]/70 hover:text-white rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="target-lang-select" className="block text-xs font-medium text-[#E5E7EB] mb-1.5">
              Idioma de destino (Traducción hablada)
            </label>
            <select
              id="target-lang-select"
              value={targetLang}
              disabled={isStreaming}
              onChange={(e) => setTargetLang(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#080914] border border-white/20 rounded-lg text-white"
            >
              {TARGET_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="voice-preset-select" className="block text-xs font-medium text-[#E5E7EB] mb-1.5">
              Voz del intérprete
            </label>
            <select
              id="voice-preset-select"
              value={voiceName}
              disabled={isStreaming}
              onChange={(e) => setVoiceName(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#080914] border border-white/20 rounded-lg text-white"
            >
              {VOICE_PRESETS.map((voice) => (
                <option key={voice} value={voice}>
                  {voice}
                </option>
              ))}
            </select>
          </div>
        </div>

        {errorText && (
          <div className="p-3.5 rounded-lg bg-red-950/60 border border-red-500/40 flex items-start gap-2.5 text-xs text-red-200">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <span>{errorText}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-4 rounded-lg bg-[#080914] border border-white/10 space-y-2 min-h-[120px]">
            <div className="flex items-center justify-between text-xs text-[#E5E7EB]/70">
              <span>Transcripción de entrada (Micrófono 16kHz)</span>
              <Mic className="w-3.5 h-3.5 text-[#3535D9]" />
            </div>
            <p className="text-sm text-white leading-relaxed">
              {inputTranscript || 'Habla por el micrófono al iniciar la sesión para transcribir...'}
            </p>
          </div>

          <div className="p-4 rounded-lg bg-[#080914] border border-[#3535D9]/40 space-y-2 min-h-[120px]">
            <div className="flex items-center justify-between text-xs text-[#E5E7EB]/70">
              <span>Traducción hablada (Audio 24kHz)</span>
              <Volume2 className="w-3.5 h-3.5 text-[#3535D9]" />
            </div>
            <p className="text-sm text-white leading-relaxed">
              {outputTranscript || 'La traducción simultánea aparecerá y se reproducirá aquí...'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-white/10">
          <div className="text-xs text-[#E5E7EB]/75">
            Estado:{' '}
            <strong className="text-white">
              {connectionStatus === 'connected'
                ? 'Conectado en tiempo real'
                : connectionStatus === 'connecting'
                ? 'Conectando con Gemini Live...'
                : connectionStatus === 'error'
                ? 'Error de sesión'
                : 'Listo para iniciar'}
            </strong>
          </div>

          <div className="flex items-center gap-3">
            {!isStreaming ? (
              <button
                type="button"
                onClick={startSession}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#3535D9] hover:bg-[#2929B8] text-white rounded-lg transition-colors cursor-pointer"
              >
                <Mic className="w-4 h-4" />
                Iniciar traducción de voz
              </button>
            ) : (
              <button
                type="button"
                onClick={stopSession}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors cursor-pointer"
              >
                <MicOff className="w-4 h-4" />
                Detener sesión
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
