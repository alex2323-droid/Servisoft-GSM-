import React, { useEffect, useRef, useState } from 'react';
import { Send, X, RotateCcw, AlertCircle, ArrowUpRight } from 'lucide-react';
import {
  CatalogItemRecord,
  INITIAL_CATALOG_ITEMS,
  INITIAL_SITE_CONFIG,
  SiteConfigRecord,
} from '../utils/catalogLogic';
import {
  HermesChatMessage,
  generateHermesCatalogReply,
} from '../utils/hermesKnowledge';

interface HermesGsmChatProps {
  isOpen: boolean;
  onOpen: () => void;
  onClose: () => void;
  servicesCount: number;
  totalCatalogCount: number;
  catalogItems?: CatalogItemRecord[];
  siteConfig?: SiteConfigRecord;
}

const SUGGESTED_QUESTIONS = [
  '¿Qué licencias y créditos manejan (UnlockTool, TSM, Knox Wizard, Shell, Fenix)?',
  '¿Qué operadoras extranjeras desbloquean para iPhone?',
  '¿Cómo funcionan las asesorías técnicas GSM y servicios remotos?',
  '¿Cómo recibo mi licencia o servicio por WhatsApp y correo?',
];

const HermesEmblem: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg
    viewBox="0 0 28 28"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    className={className}
  >
    <path
      d="M5 8.5L13.5 5.5L23 8.5L19.5 12.5H8.5L5 8.5Z"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    <path
      d="M8.5 12.5V21.5M19.5 12.5V21.5M8.5 17H19.5"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M14 5.5V22.5"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeOpacity="0.55"
    />
  </svg>
);

const renderInlineFormatting = (line: string): React.ReactNode => {
  const tokens = line.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return tokens.map((token, idx) => {
    if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-white">
          {token.slice(2, -2)}
        </strong>
      );
    }
    if (token.startsWith('*') && token.endsWith('*') && token.length > 2) {
      return (
        <span key={idx} className="text-[#C7D0FF]">
          {token.slice(1, -1)}
        </span>
      );
    }
    return <React.Fragment key={idx}>{token}</React.Fragment>;
  });
};

const renderFormattedMessage = (text: string): React.ReactNode => {
  const lines = text.split('\n');
  return (
    <div className="space-y-1.5">
      {lines.map((rawLine, idx) => {
        const trimmed = rawLine.trim();
        if (!trimmed) {
          return <div key={idx} className="h-1" />;
        }
        const bulletMatch = trimmed.match(/^(?:[-*•])\s+(.*)$/);
        if (bulletMatch) {
          return (
            <div key={idx} className="flex items-start gap-2.5 pl-0.5">
              <span
                aria-hidden="true"
                className="w-1.5 h-1.5 rounded-full bg-[#7C8CFF] mt-2 shrink-0"
              />
              <span className="flex-1">{renderInlineFormatting(bulletMatch[1])}</span>
            </div>
          );
        }
        return <p key={idx}>{renderInlineFormatting(trimmed)}</p>;
      })}
    </div>
  );
};

export const HermesGsmChat: React.FC<HermesGsmChatProps> = ({
  isOpen,
  onOpen,
  onClose,
  servicesCount,
  totalCatalogCount,
  catalogItems = INITIAL_CATALOG_ITEMS,
  siteConfig = INITIAL_SITE_CONFIG,
}) => {
  const [messages, setMessages] = useState<HermesChatMessage[]>([
    {
      role: 'model',
      text: 'Soy **Hermes GSM**, tu especialista técnico de Servisoft GSM. Consúltame sobre cualquier servicio, licencia, tarifa o entrega por WhatsApp y correo.',
    },
  ]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isLoading, isOpen]);

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || isLoading) return;

    setErrorMsg(null);
    const priorHistory = messages.slice(-10);
    const userMessage: HermesChatMessage = { role: 'user', text: trimmed };
    setMessages((prev) => [...prev, userMessage]);
    setInputValue('');
    setIsLoading(true);

    try {
      const res = await fetch('/api/hermes/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          history: priorHistory,
        }),
      });
      const contentType = res.headers.get('content-type') || '';
      const data = contentType.includes('application/json')
        ? await res.json().catch(() => ({}))
        : {};

      if (res.ok && typeof data.reply === 'string' && data.reply.trim()) {
        setMessages((prev) => [...prev, { role: 'model', text: data.reply.trim() }]);
        return;
      }

      // Fallback directly to live local catalog knowledge so Hermes GSM always answers
      const localReply = generateHermesCatalogReply(trimmed, catalogItems, siteConfig);
      setMessages((prev) => [...prev, { role: 'model', text: localReply }]);
    } catch {
      const localReply = generateHermesCatalogReply(trimmed, catalogItems, siteConfig);
      setMessages((prev) => [...prev, { role: 'model', text: localReply }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage(inputValue);
  };

  const handleReset = () => {
    setErrorMsg(null);
    setMessages([
      {
        role: 'model',
        text: 'Conversación reiniciada. Tengo mi conocimiento sincronizado con el catálogo actual de Servisoft GSM. ¿En qué te ayudo?',
      },
    ]);
  };

  return (
    <>
      {!isOpen && (
        <button
          type="button"
          onClick={onOpen}
          aria-label="Abrir asistente Hermes GSM"
          className="fixed bottom-5 right-5 sm:bottom-6 sm:right-6 z-40 group inline-flex items-center gap-3 pl-3.5 pr-5 py-3 rounded-2xl bg-[#111433]/95 hover:bg-[#3535D9] text-white text-sm font-semibold border border-[#5B6CFF]/45 shadow-[0_18px_50px_-12px_rgba(53,53,217,0.65)] backdrop-blur-md transition-snappy cursor-pointer"
        >
          <span className="w-8 h-8 rounded-xl bg-[#3535D9] group-hover:bg-white/15 text-white flex items-center justify-center shrink-0 transition-snappy">
            <HermesEmblem className="w-5 h-5" />
          </span>
          <span className="tracking-[-0.01em] whitespace-nowrap">Hermes GSM</span>
        </button>
      )}

      {isOpen && (
        <section
          role="dialog"
          aria-modal="false"
          aria-label="Asistente chat Hermes GSM"
          className="fixed bottom-4 right-3 left-3 sm:left-auto sm:bottom-6 sm:right-6 z-50 sm:w-[440px] h-[min(630px,calc(100dvh-5.5rem))] bg-[#0B0D22] border border-white/15 rounded-2xl shadow-[0_28px_80px_-20px_rgba(0,0,0,0.9)] flex flex-col overflow-hidden"
        >
          {/* Architectural Atmospheric Header */}
          <div className="px-5 py-4 bg-gradient-to-b from-[#1A1F54] via-[#12153A] to-[#0B0D22] border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#3535D9] text-white flex items-center justify-center shrink-0 shadow-[0_10px_28px_-6px_rgba(53,53,217,0.85)]">
                <HermesEmblem className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base font-bold text-white tracking-[-0.02em] truncate">
                  Hermes GSM
                </h2>
                <p className="text-sm text-[#C7D0FF]/75 truncate tabular-nums">
                  {servicesCount} servicios · {totalCatalogCount} fichas sincronizadas
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleReset}
                aria-label="Reiniciar conversación con Hermes GSM"
                className="p-2 text-[#E5E7EB]/65 hover:text-white hover:bg-white/8 rounded-xl transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Cerrar asistente Hermes GSM"
                className="p-2 text-[#E5E7EB]/65 hover:text-white hover:bg-white/8 rounded-xl transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Conversation Stream */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto px-5 py-5 space-y-4">
            {messages.map((msg, idx) => (
              <div
                key={`${msg.role}-${idx}`}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[88%] px-4 py-3 text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-[#3535D9] text-white rounded-2xl rounded-br-sm'
                      : 'bg-[#121636] text-[#E5E7EB] border border-white/10 rounded-2xl rounded-bl-sm'
                  }`}
                >
                  {msg.role === 'model' ? renderFormattedMessage(msg.text) : msg.text}
                </div>
              </div>
            ))}

            {isLoading && (
              <div className="flex justify-start">
                <div className="rounded-2xl rounded-bl-sm px-4 py-3 text-sm bg-[#121636] text-[#C7D0FF]/85 border border-white/10">
                  Consultando el catálogo actualizado de Servisoft GSM...
                </div>
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-red-950/60 border border-red-500/40 flex items-start gap-2.5 text-sm text-red-200"
              >
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {messages.length <= 1 && !isLoading && (
              <div className="pt-2 space-y-2.5">
                <p className="text-sm text-[#E5E7EB]/60">Consultas rápidas</p>
                <div className="divide-y divide-white/8 border-y border-white/10">
                  {SUGGESTED_QUESTIONS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => void sendMessage(q)}
                      className="w-full text-left py-3 px-1 hover:bg-white/4 text-sm text-[#E5E7EB] hover:text-white transition-colors cursor-pointer flex items-center justify-between gap-3"
                    >
                      <span>{q}</span>
                      <ArrowUpRight className="w-4 h-4 text-[#8F9BFF] shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Docked Composer */}
          <form
            onSubmit={handleSubmit}
            className="p-3.5 bg-[#0E112C] border-t border-white/10 shrink-0"
          >
            <label htmlFor="hermes-chat-input" className="sr-only">
              Escribe tu pregunta para Hermes GSM
            </label>
            <div className="flex items-center gap-2 bg-[#080914] border border-white/14 focus-within:border-[#3535D9] rounded-xl p-1.5 transition-colors">
              <input
                id="hermes-chat-input"
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder="Escribe tu consulta sobre servicios o licencias..."
                disabled={isLoading}
                className="flex-1 px-2.5 py-1.5 text-sm bg-transparent text-white placeholder:text-[#E5E7EB]/45 outline-none"
              />
              <button
                type="submit"
                disabled={isLoading || !inputValue.trim()}
                aria-label="Enviar mensaje a Hermes GSM"
                className="w-9 h-9 rounded-lg bg-[#3535D9] hover:bg-[#2929B8] disabled:opacity-45 text-white inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </form>
        </section>
      )}
    </>
  );
};
