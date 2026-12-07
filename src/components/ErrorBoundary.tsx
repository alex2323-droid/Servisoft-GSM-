import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

function sanitizeUserErrorMessage(rawMessage: string): string {
  const cleaned = (rawMessage || '').trim();
  if (!cleaned || /gemini|api_key|\bapi\b|http|fetch|firestore/i.test(cleaned)) {
    return 'Ocurrió un inconveniente temporal al procesar la solicitud. Pulsa en reintentar para continuar.';
  }
  return cleaned;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: sanitizeUserErrorMessage(error.message || ''),
    };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('ErrorBoundary caught error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#080914] text-white flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-[#10102D] border border-[#3535D9]/40 rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-3 text-[#E5E7EB]">
              <AlertTriangle className="w-6 h-6 text-[#3535D9] shrink-0" />
              <h2 className="text-lg font-bold">Aviso del Sistema Servisoft GSM</h2>
            </div>
            <p className="text-sm text-[#E5E7EB]/85 leading-relaxed break-words">
              {this.state.errorMessage}
            </p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, errorMessage: '' })}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#3535D9] hover:bg-[#2929B8] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              Reintentar y continuar
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
