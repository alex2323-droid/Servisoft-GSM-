import React, { useState } from 'react';
import {
  Download,
  Smartphone,
  Monitor,
  Laptop,
  ShieldCheck,
  FileCode,
  CheckCircle2,
  Copy,
  Check,
  Image as ImageIcon,
  FileText,
  ExternalLink,
  Terminal,
} from 'lucide-react';
import {
  BETA_RELEASE_PACKAGES,
  ORION_STORE_MANIFEST,
  validateOrionStoreManifest,
} from '../utils/catalogLogic';
import { usePWAInstall } from '../utils/usePWAInstall';

interface OrionStoreBetaViewProps {
  onOpenLegalPage: (pageId: string) => void;
}

const NATIVE_GITHUB_FILES = [
  {
    key: 'github-workflow',
    title: 'GitHub Actions CI/CD (.github/workflows/build-native-releases.yml)',
    platform: 'GitHub Releases & Orión Store',
    pathLabel: '.github/workflows/build-native-releases.yml',
    description:
      'Compila automáticamente las apps nativas en GitHub Actions (Ubuntu para Android .APK, Windows para .EXE, macOS para .DMG e iOS .IPA) y publica el Release con sumas SHA-256.',
  },
  {
    key: 'android-manifest',
    title: 'Android Nativo · AndroidManifest.xml (SDK 26–35)',
    platform: 'Android Nativo (Capacitor / Gradle)',
    pathLabel: 'android/app/src/main/AndroidManifest.xml',
    description:
      'Manifiesto nativo Android con package="com.servisoftgsm.app", MainActivity nativa y permisos oficiales verificados para Orión Store.',
  },
  {
    key: 'android-gradle',
    title: 'Android Nativo · build.gradle & MainActivity.java',
    platform: 'Android Studio / Gradle 8',
    pathLabel: 'android/app/build.gradle',
    description:
      'Configuración nativa Gradle con minSdkVersion 26, targetSdkVersion 35, versionCode 100 y versionName "0.1.0-beta.1".',
  },
  {
    key: 'electron-main',
    title: 'Windows PC & Mac Nativo · Electron Main Process',
    platform: 'Windows (.exe) & macOS (.dmg)',
    pathLabel: 'electron/main.cjs',
    description:
      'Proceso principal nativo de escritorio con ventana nativa, aislamiento de contexto (contextIsolation) y puente preload.',
  },
  {
    key: 'electron-builder',
    title: 'Configuración de Empaquetado Nativo (electron-builder.yml)',
    platform: 'NSIS Windows x64 & DMG Universal Apple Silicon',
    pathLabel: 'electron-builder.yml',
    description:
      'Define los objetivos de compilación nativa para generar el instalador .EXE de Windows y la imagen universal .DMG de Mac.',
  },
  {
    key: 'ios-plist',
    title: 'iPhone / iOS Nativo · Xcode Info.plist & Capacitor Config',
    platform: 'iOS 16.0+ arm64 (.IPA)',
    pathLabel: 'ios/App/App/Info.plist',
    description:
      'Archivo nativo de propiedades de paquete iOS (CFBundleIdentifier com.servisoftgsm.app) listo para Xcode y empaquetado .IPA.',
  },
];

const ORION_SCREENSHOTS = [
  {
    id: 'cap-1',
    title: 'Captura 1 · Portada Oficial y Navegación Modular',
    fileName: 'orion_store_captura_1_inicio.png',
    url: '/orion-store/screenshots/orion_store_captura_1_inicio.png',
    fallbackUrl: '/src/assets/images/hero_gsm_workstation_1796410046515.jpg',
    caption:
      'Vista principal Beta 0.1 con logotipo automático por temporada, menú superior izquierdo (3 rayitas para PC) y barra inferior Android.',
  },
  {
    id: 'cap-2',
    title: 'Captura 2 · Catálogo de Herramientas GSM y Filtros',
    fileName: 'orion_store_captura_2_herramientas.png',
    url: '/orion-store/screenshots/orion_store_captura_2_herramientas.png',
    fallbackUrl: '/src/assets/images/gsm_software_diagnostic_1796410043864.jpg',
    caption:
      'Apartado independiente de Herramientas GSM, FRP, diagnóstico de placa, firmware y gestión de taller.',
  },
  {
    id: 'cap-3',
    title: 'Captura 3 · Apps Nativas Beta .1 y Orión Store GitHub',
    fileName: 'orion_store_captura_3_beta_descargas.png',
    url: '/orion-store/screenshots/orion_store_captura_3_beta_descargas.png',
    fallbackUrl: '/src/assets/images/gsm_digital_licensing_1796410045772.jpg',
    caption:
      'Apartado de paquetes nativos (.APK, .EXE, .DMG, .IPA), código fuente nativo para GitHub, manifiesto apps.json y requisitos legales.',
  },
];

export const OrionStoreBetaView: React.FC<OrionStoreBetaViewProps> = ({
  onOpenLegalPage,
}) => {
  const [copiedManifest, setCopiedManifest] = useState(false);
  const [failedShots, setFailedShots] = useState<Record<string, boolean>>({});
  const [showIosGuide, setShowIosGuide] = useState(false);
  const { isInstallable, isInstalled, promptInstall } = usePWAInstall();

  const manifestValidation = validateOrionStoreManifest(ORION_STORE_MANIFEST);
  const formattedAppsJson = JSON.stringify([ORION_STORE_MANIFEST], null, 2);

  const handleCopyManifest = async () => {
    try {
      await navigator.clipboard.writeText(formattedAppsJson);
      setCopiedManifest(true);
      setTimeout(() => setCopiedManifest(false), 2500);
    } catch {
      setCopiedManifest(false);
    }
  };

  const getPlatformIcon = (id: string) => {
    if (id === 'android') return Smartphone;
    if (id === 'windows') return Monitor;
    if (id === 'mac') return Laptop;
    return Smartphone;
  };

  return (
    <section
      id="orion-beta"
      className="py-10 lg:py-16 bg-gradient-to-b from-[#10102D] via-[#080914] to-[#080914]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        {/* Top Release Header */}
        <div className="bg-[#10102D] border border-[#3535D9]/60 rounded-2xl p-6 sm:p-8 space-y-6 shadow-xl">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-3 max-w-3xl">
              <div className="inline-flex flex-wrap items-center gap-2 text-xs font-mono-tabular text-[#E5E7EB]">
                <span className="px-2.5 py-1 rounded-md bg-[#3535D9] text-white font-bold">
                  NATIVE RELEASE v0.1.0-beta.1
                </span>
                <span>·</span>
                <span>ORIÓN STORE GITHUB READY</span>
                <span>·</span>
                <span>ANDROID · PC · MAC · IPHONE</span>
              </div>

              <h1 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight">
                Apps Nativas Beta .1 para Subir a GitHub y Orión Store
              </h1>

              <p className="text-sm sm:text-base text-[#E5E7EB]/85 leading-relaxed">
                Arquitectura nativa completa lista para tu repositorio de GitHub y{' '}
                <strong className="text-white">Orión Store</strong>: incluye los proyectos nativos
                en <strong className="text-white">Android (Gradle / Capacitor .APK)</strong>,{' '}
                <strong className="text-white">Windows PC (Electron NSIS .EXE)</strong>,{' '}
                <strong className="text-white">macOS (Universal .DMG)</strong> y{' '}
                <strong className="text-white">iPhone (Xcode / Capacitor .IPA)</strong>, junto con
                el pipeline <code className="text-white">build-native-releases.yml</code>, las 3
                capturas oficiales y los apartados legales.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row lg:flex-col gap-3 shrink-0">
              <a
                href="/api/releases/native-source/github-workflow"
                download="build-native-releases.yml"
                className="inline-flex items-center justify-center gap-2 px-5 py-3 text-xs font-bold text-white bg-[#3535D9] hover:bg-[#2929B8] rounded-xl transition-colors"
              >
                <Terminal className="w-4 h-4" />
                <span>Descargar Workflow Nativo GitHub (.yml)</span>
              </a>

              <a
                href="/api/orion-store/apps.json"
                download="apps.json"
                className="inline-flex items-center justify-center gap-2 px-5 py-3 text-xs font-bold text-white bg-[#080914] hover:bg-white/10 border border-[#3535D9]/60 rounded-xl transition-colors"
              >
                <FileCode className="w-4 h-4 text-[#3535D9]" />
                <span>Descargar apps.json para Orión Store</span>
              </a>

              {!isInstalled && (
                <button
                  type="button"
                  onClick={async () => {
                    if (isInstallable) {
                      await promptInstall();
                    } else {
                      setShowIosGuide(!showIosGuide);
                    }
                  }}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold text-[#E5E7EB] bg-[#080914] hover:bg-white/10 border border-white/15 rounded-xl transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4 text-[#3535D9]" />
                  <span>Instalar Acceso Directo en Dispositivo</span>
                </button>
              )}
            </div>
          </div>

          {showIosGuide && (
            <div className="p-4 rounded-xl bg-[#080914] border border-[#3535D9]/50 text-xs text-[#E5E7EB] space-y-1.5">
              <p className="font-bold text-white">
                Instalación Nativa en Android, Windows, Mac y iPhone:
              </p>
              <p>
                • <strong>En GitHub Releases / Orión Store:</strong> Sube el repositorio con las
                carpetas nativas <code>android/</code>, <code>ios/</code>, <code>electron/</code> y{' '}
                <code>.github/workflows/build-native-releases.yml</code> o descarga directamente los
                paquetes compilados <code>.apk</code>, <code>.exe</code>, <code>.dmg</code> e{' '}
                <code>.ipa</code> abajo.
              </p>
            </div>
          )}
        </div>

        {/* Native Project Architecture & Source Files for GitHub */}
        <div className="bg-[#10102D] border border-white/10 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="space-y-2 border-b border-white/10 pb-5">
            <div className="inline-flex items-center gap-2 text-xs text-[#3535D9] font-semibold">
              <Terminal className="w-4 h-4" />
              <span>CÓDIGO FUENTE NATIVO INCLUIDO EN EL PROYECTO PARA SUBIR A GITHUB</span>
            </div>
            <h2 className="text-2xl font-bold text-white">
              Estructura Nativa Multiplataforma (Android, Windows, Mac e iOS)
            </h2>
            <p className="text-xs sm:text-sm text-[#E5E7EB]/80">
              Todos los archivos nativos ya forman parte de la raíz del proyecto para que al subirlo
              a GitHub se compilen los binarios nativos mediante GitHub Actions y se publiquen en
              Orión Store. También puedes descargarlos individualmente aquí:
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {NATIVE_GITHUB_FILES.map((nf) => (
              <article
                key={nf.key}
                className="p-5 rounded-xl bg-[#080914] border border-white/15 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-2">
                  <div className="text-[11px] font-mono-tabular text-[#3535D9] font-bold">
                    {nf.platform}
                  </div>
                  <h3 className="text-sm font-bold text-white">{nf.title}</h3>
                  <code className="block text-[11px] text-[#E5E7EB]/70 font-mono-tabular bg-[#10102D] px-2.5 py-1 rounded border border-white/10">
                    /{nf.pathLabel}
                  </code>
                  <p className="text-xs text-[#E5E7EB]/80 leading-relaxed">{nf.description}</p>
                </div>

                <a
                  href={`/api/releases/native-source/${nf.key}`}
                  download
                  className="inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-[#10102D] hover:bg-[#3535D9] border border-[#3535D9]/50 rounded-lg transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Descargar archivo nativo</span>
                </a>
              </article>
            ))}
          </div>
        </div>

        {/* Multi-Platform Packages (.APK, .EXE, .DMG, .IPA) */}
        <div className="space-y-6">
          <div className="space-y-2">
            <div className="text-xs text-[#E5E7EB]/70">
              Binarios y Paquetes Nativos · Verificados con SHA-256
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-white">
              Paquetes Nativos Beta .1 (.APK, .EXE, .DMG y .IPA)
            </h2>
            <p className="text-sm text-[#E5E7EB]/80">
              Descarga los paquetes para cada plataforma listos para adjuntar en GitHub Releases y
              sincronizar con Orión Store.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {BETA_RELEASE_PACKAGES.map((pkg) => {
              const Icon = getPlatformIcon(pkg.id);
              return (
                <article
                  key={pkg.id}
                  className="bg-[#10102D] border border-white/10 hover:border-[#3535D9]/60 rounded-2xl p-6 flex flex-col justify-between space-y-6 transition-colors"
                >
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="p-3 rounded-xl bg-[#080914] border border-[#3535D9]/50 text-[#3535D9]">
                          <Icon className="w-6 h-6" />
                        </div>
                        <div>
                          <span className="text-xs font-mono-tabular text-[#3535D9] font-bold">
                            {pkg.badge}
                          </span>
                          <h3 className="text-lg font-bold text-white">{pkg.platformName}</h3>
                        </div>
                      </div>
                      <span className="px-2.5 py-1 text-xs font-mono-tabular font-bold bg-[#080914] border border-white/15 rounded-md text-white">
                        {pkg.extension}
                      </span>
                    </div>

                    <div className="p-3.5 rounded-xl bg-[#080914] border border-white/10 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between text-[#E5E7EB]/80">
                        <span>Archivo:</span>
                        <code className="text-white font-mono-tabular">{pkg.fileName}</code>
                      </div>
                      <div className="flex items-center justify-between text-[#E5E7EB]/80">
                        <span>Arquitectura:</span>
                        <span className="text-white text-right">{pkg.architecture}</span>
                      </div>
                      <div className="flex items-center justify-between text-[#E5E7EB]/80">
                        <span>Tamaño / Formato:</span>
                        <span className="text-white">{pkg.sizeLabel}</span>
                      </div>
                      <div className="pt-1.5 border-t border-white/10 text-[11px] text-[#E5E7EB]/70 break-all font-mono-tabular">
                        SHA-256: {pkg.sha256}
                      </div>
                    </div>

                    <ul className="space-y-1.5 text-xs text-[#E5E7EB]/85">
                      {pkg.requirements.map((req) => (
                        <li key={req} className="flex items-start gap-2">
                          <CheckCircle2 className="w-4 h-4 text-[#3535D9] shrink-0 mt-0.5" />
                          <span>{req}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-4 border-t border-white/10 space-y-2.5">
                    <a
                      href={pkg.downloadEndpoint}
                      download={pkg.fileName}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-xs font-bold text-white bg-[#3535D9] hover:bg-[#2929B8] rounded-xl transition-colors"
                    >
                      <Download className="w-4 h-4" />
                      <span>
                        Descargar {pkg.extension.toUpperCase()} ({pkg.fileName})
                      </span>
                    </a>

                    {pkg.secondaryEndpoint && pkg.secondaryLabel && (
                      <a
                        href={pkg.secondaryEndpoint}
                        download="Servisoft-GSM-v0.1.0-beta.1-iPhone-WebClip.mobileconfig"
                        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#E5E7EB] bg-[#080914] hover:bg-white/10 border border-white/15 rounded-xl transition-colors"
                      >
                        <Smartphone className="w-4 h-4 text-[#3535D9]" />
                        <span>{pkg.secondaryLabel}</span>
                      </a>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </div>

        {/* 3 Official Screenshots for Orion Store Submission */}
        <div className="bg-[#10102D] border border-white/10 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/10 pb-5">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 text-xs text-[#3535D9] font-semibold">
                <ImageIcon className="w-4 h-4" />
                <span>MATERIAL GRÁFICO OBLIGATORIO PARA ORIÓN STORE</span>
              </div>
              <h2 className="text-2xl font-bold text-white">
                3 Capturas Oficiales para Subir a Orión Store
              </h2>
              <p className="text-xs sm:text-sm text-[#E5E7EB]/80">
                Capturas de alta resolución en formato 16:9 listas para adjuntar en tu Pull Request
                o repositorio de Orión Store.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {ORION_SCREENSHOTS.map((shot, index) => {
              const useFallback = failedShots[shot.id];
              const displaySrc = useFallback ? shot.fallbackUrl : shot.url;
              return (
                <article
                  key={shot.id}
                  className="bg-[#080914] border border-white/15 rounded-xl overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <div className="relative aspect-video bg-[#10102D] border-b border-white/10 overflow-hidden">
                      <img
                        src={displaySrc}
                        alt={shot.title}
                        onError={() =>
                          setFailedShots((prev) => ({ ...prev, [shot.id]: true }))
                        }
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute top-3 left-3 px-2.5 py-1 rounded-md bg-[#080914]/90 border border-[#3535D9]/60 text-[11px] font-bold text-white">
                        Captura 0{index + 1} / 03
                      </span>
                    </div>

                    <div className="p-4 space-y-2">
                      <h3 className="text-sm font-bold text-white">{shot.title}</h3>
                      <p className="text-xs text-[#E5E7EB]/75 leading-relaxed">{shot.caption}</p>
                      <div className="text-[11px] font-mono-tabular text-[#E5E7EB]/60">
                        Archivo: {shot.fileName}
                      </div>
                    </div>
                  </div>

                  <div className="p-4 pt-0">
                    <a
                      href={displaySrc}
                      download={shot.fileName}
                      className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-white bg-[#10102D] hover:bg-[#3535D9] border border-[#3535D9]/50 rounded-lg transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Descargar Captura 0{index + 1}</span>
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        </div>

        {/* Orion Store GitHub Repository Manifest & Requirements Checklist */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 bg-[#10102D] border border-white/10 rounded-2xl p-6 space-y-5">
            <div className="space-y-1.5">
              <div className="text-xs text-emerald-400 font-semibold">
                {manifestValidation.valid
                  ? '✓ TODOS LOS REQUISITOS DE ORIÓN STORE CUMPLIDOS'
                  : 'Revisión de Manifiesto'}
              </div>
              <h2 className="text-xl font-bold text-white">
                Requisitos de Orión Store en GitHub
              </h2>
              <p className="text-xs text-[#E5E7EB]/80 leading-relaxed">
                Orión Store utiliza la arquitectura <em>Repo-as-a-Backend</em> mediante el archivo{' '}
                <code>apps.json</code> conectado a GitHub Releases.
              </p>
            </div>

            <ul className="space-y-3 text-xs text-[#E5E7EB]/90">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-white block">Identificador Único y PackageName</strong>
                  <code>id: &quot;servisoft-gsm&quot;</code> ·{' '}
                  <code>packageName: &quot;com.servisoftgsm.app&quot;</code>
                </div>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-white block">Filtro releaseKeyword y GitHub Repo</strong>
                  <code>githubRepo: &quot;servisoft-gsm/servisoft-gsm-release&quot;</code> ·{' '}
                  <code>releaseKeyword: &quot;Servisoft-GSM-v0.1.0-beta.1&quot;</code>
                </div>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-white block">3 Capturas Oficiales e Icono Estacional</strong>
                  Rutas declaradas en el arreglo <code>screenshots</code> + icono oficial de la
                  página que cambia automáticamente según la época del año.
                </div>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-white block">Integridad SHA-256 y Apartados Legales</strong>
                  Huellas criptográficas para cada binario nativo (.apk, .exe, .dmg, .ipa) y EULA
                  público.
                </div>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-7 bg-[#10102D] border border-white/10 rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-white">
                  Manifiesto Oficial <code>orion-store/apps.json</code>
                </h3>
                <p className="text-xs text-[#E5E7EB]/75">
                  Copia o descarga este bloque JSON para agregarlo al repositorio de datos de Orión
                  Store.
                </p>
              </div>

              <button
                type="button"
                onClick={handleCopyManifest}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#3535D9] hover:bg-[#2929B8] text-white rounded-lg transition-colors cursor-pointer"
              >
                {copiedManifest ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Copiado al portapapeles</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copiar apps.json</span>
                  </>
                )}
              </button>
            </div>

            <pre className="p-4 rounded-xl bg-[#080914] border border-white/15 text-xs font-mono-tabular text-[#E5E7EB] overflow-x-auto max-h-72">
              {formattedAppsJson}
            </pre>
          </div>
        </div>

        {/* Orion Store Legal Sections Cards */}
        <div className="bg-[#10102D] border border-white/10 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-xs text-[#3535D9] font-semibold">
              <ShieldCheck className="w-4 h-4" />
              <span>CUMPLIMIENTO NORMATIVO Y LEGAL</span>
            </div>
            <h2 className="text-2xl font-bold text-white">
              Apartados Legales Exigidos por Orión Store
            </h2>
            <p className="text-xs sm:text-sm text-[#E5E7EB]/80">
              Consulta y personaliza los tres documentos legales específicos para la distribución de
              la versión nativa Beta .1 en Orión Store y GitHub Releases.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[
              {
                id: 'orion-eula',
                number: '08',
                title: 'EULA y Licencia Beta 0.1',
                desc: 'Acuerdo de Licencia de Usuario Final para los paquetes nativos .APK, .EXE, .DMG e .IPA y uso exclusivo en dispositivos autorizados.',
              },
              {
                id: 'orion-cumplimiento',
                number: '09',
                title: 'Transparencia GitHub y SHA-256',
                desc: 'Verificación criptográfica de binarios, política antimalware y arquitectura Repo-as-a-Backend de Orión Store.',
              },
              {
                id: 'orion-permisos',
                number: '10',
                title: 'Declaración de Permisos SO',
                desc: 'Desglose técnico de permisos en AndroidManifest.xml (SDK 26–35), Windows, macOS y perfil en iPhone.',
              },
            ].map((item) => (
              <div
                key={item.id}
                className="p-5 rounded-xl bg-[#080914] border border-white/15 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-[#3535D9] font-mono-tabular font-bold">
                    <span>DOCUMENTO LEGAL {item.number}</span>
                    <FileText className="w-4 h-4" />
                  </div>
                  <h3 className="text-base font-bold text-white">{item.title}</h3>
                  <p className="text-xs text-[#E5E7EB]/80 leading-relaxed">{item.desc}</p>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenLegalPage(item.id)}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#10102D] hover:bg-[#3535D9] border border-[#3535D9]/50 rounded-lg transition-colors cursor-pointer"
                >
                  <span>Abrir apartado legal {item.number}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
