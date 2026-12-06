import React, { useEffect, useState } from 'react';
import { X, Lock, User, ShieldCheck, AlertCircle, CheckCircle2 } from 'lucide-react';
import { PublicUserAccount } from '../utils/authLogic';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMode?: 'login' | 'register';
  onAuthenticated: (token: string, account: PublicUserAccount) => void;
}

interface AuthStatusResponse {
  adminUsername: string;
  adminClaimed: boolean;
  adminEnvConfigured: boolean;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  initialMode = 'login',
  onAuthenticated,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusInfo, setStatusInfo] = useState<AuthStatusResponse | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setMode(initialMode);
    setErrorMsg(null);
    let cancelled = false;
    fetch('/api/auth/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: AuthStatusResponse | null) => {
        if (!cancelled && data) {
          setStatusInfo(data);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isOpen, initialMode]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const trimmedUser = username.trim();
    if (!trimmedUser) {
      setErrorMsg('Ingresa un nombre de usuario.');
      return;
    }
    if (password.length < 8 && mode === 'register') {
      setErrorMsg('La contraseña debe tener al menos 8 caracteres.');
      return;
    }
    if (mode === 'register' && password !== confirmPassword) {
      setErrorMsg('Las contraseñas no coinciden.');
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = mode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: trimmedUser, password }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(typeof data.error === 'string' ? data.error : 'No se pudo completar el acceso.');
        return;
      }

      if (typeof data.token === 'string' && data.user) {
        setUsername('');
        setPassword('');
        setConfirmPassword('');
        onAuthenticated(data.token, data.user as PublicUserAccount);
        onClose();
      } else {
        setErrorMsg('Respuesta de autenticación incompleta.');
      }
    } catch {
      setErrorMsg('Error de conexión con el servidor de autenticación.');
    } finally {
      setSubmitting(false);
    }
  };

  const prefillAdminClaim = () => {
    setMode('register');
    setUsername(statusInfo?.adminUsername || 'ServisoftGSM');
    setErrorMsg(null);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="bg-[#0E1028] border border-white/15 rounded-2xl max-w-md w-full p-6 sm:p-7 space-y-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <h2 id="auth-modal-title" className="text-xl font-bold text-white tracking-tight">
              {mode === 'login' ? 'Iniciar sesión' : 'Crear cuenta nueva'}
            </h2>
            <p className="text-sm text-[#E5E7EB]/75">
              {mode === 'login'
                ? 'Accede con tu usuario y contraseña de Servisoft GSM.'
                : 'Registra tu usuario y contraseña para guardar tus consultas.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana de acceso"
            className="p-2 text-[#E5E7EB]/70 hover:text-white rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div
          role="tablist"
          aria-label="Modo de acceso"
          className="grid grid-cols-2 gap-1 p-1 bg-[#080914] border border-white/10 rounded-xl"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            onClick={() => {
              setMode('login');
              setErrorMsg(null);
            }}
            className={`py-2 px-3 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
              mode === 'login'
                ? 'bg-[#3535D9] text-white'
                : 'text-[#E5E7EB]/75 hover:text-white'
            }`}
          >
            Iniciar sesión
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            onClick={() => {
              setMode('register');
              setErrorMsg(null);
            }}
            className={`py-2 px-3 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
              mode === 'register'
                ? 'bg-[#3535D9] text-white'
                : 'text-[#E5E7EB]/75 hover:text-white'
            }`}
          >
            Crear cuenta
          </button>
        </div>

        {statusInfo && !statusInfo.adminClaimed && (
          <div className="p-3.5 rounded-xl bg-[#3535D9]/15 border border-[#3535D9]/45 text-sm text-[#E5E7EB] space-y-2">
            <div className="flex items-center gap-2 font-semibold text-white">
              <ShieldCheck className="w-4 h-4 text-[#7C8CFF] shrink-0" />
              <span>Configuración inicial de administrador</span>
            </div>
            <p className="text-sm text-[#E5E7EB]/80 leading-relaxed">
              La cuenta administradora <strong className="text-white">ServisoftGSM</strong> aún no
              tiene contraseña asignada. Regístrala primero para activar el Panel Admin.
            </p>
            <button
              type="button"
              onClick={prefillAdminClaim}
              className="text-sm font-semibold text-[#9BA7FF] hover:text-white underline cursor-pointer"
            >
              Activar cuenta ServisoftGSM ahora
            </button>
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

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="auth-username" className="block text-sm font-medium text-[#E5E7EB]">
              Usuario
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-[#E5E7EB]/50 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="auth-username"
                name="username"
                type="text"
                autoComplete="username"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Ej. ServisoftGSM o tu_usuario"
                className="w-full pl-10 pr-4 py-2.5 text-sm bg-[#080914] border border-white/15 focus:border-[#3535D9] rounded-xl text-white placeholder:text-[#E5E7EB]/40 outline-none transition-colors"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="auth-password" className="block text-sm font-medium text-[#E5E7EB]">
              Contraseña
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#E5E7EB]/50 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="auth-password"
                name="password"
                type="password"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'register' ? 'Mínimo 8 caracteres' : 'Ingresa tu contraseña'}
                className="w-full pl-10 pr-4 py-2.5 text-sm bg-[#080914] border border-white/15 focus:border-[#3535D9] rounded-xl text-white placeholder:text-[#E5E7EB]/40 outline-none transition-colors"
              />
            </div>
          </div>

          {mode === 'register' && (
            <div className="space-y-1.5">
              <label
                htmlFor="auth-confirm-password"
                className="block text-sm font-medium text-[#E5E7EB]"
              >
                Confirmar contraseña
              </label>
              <div className="relative">
                <CheckCircle2 className="w-4 h-4 text-[#E5E7EB]/50 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-confirm-password"
                  name="confirmPassword"
                  type="password"
                  autoComplete="new-password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repite tu contraseña"
                  className="w-full pl-10 pr-4 py-2.5 text-sm bg-[#080914] border border-white/15 focus:border-[#3535D9] rounded-xl text-white placeholder:text-[#E5E7EB]/40 outline-none transition-colors"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 px-4 text-sm font-semibold text-white bg-[#3535D9] hover:bg-[#2929B8] disabled:opacity-60 rounded-xl transition-colors cursor-pointer"
          >
            {submitting
              ? 'Verificando...'
              : mode === 'login'
              ? 'Entrar a Servisoft GSM'
              : 'Registrar cuenta'}
          </button>
        </form>

        <p className="text-sm text-[#E5E7EB]/60 text-center">
          Administrador designado: <span className="text-[#E5E7EB]">ServisoftGSM</span>
        </p>
      </div>
    </div>
  );
};
