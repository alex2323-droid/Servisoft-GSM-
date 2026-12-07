/**
 * Runtime detection for installed native/standalone apps (Electron PC/Mac,
 * Android APK WebView, iOS IPA/WebClip, installed PWA) vs regular web browser,
 * plus semantic version comparison for in-app update notifications.
 */

export type AppPlatformId = 'android' | 'windows' | 'mac' | 'iphone' | 'web';

export interface AppRuntimeInfo {
  isInstalledApp: boolean;
  platform: AppPlatformId;
  installedVersion: string;
}

export interface RuntimeProbeInput {
  userAgent: string;
  isNativeDesktop?: boolean;
  nativeVersion?: string;
  nativePlatform?: string;
  isCapacitorNative?: boolean;
  isStandaloneDisplay?: boolean;
  isIosStandalone?: boolean;
}

export const CURRENT_APP_VERSION = '1.0.0';

export function normalizeSemver(raw: string | null | undefined): [number, number, number] | null {
  if (!raw || typeof raw !== 'string') return null;
  const cleaned = raw.trim().replace(/^v/i, '');
  const match = cleaned.match(/^(\d+)(?:\.(\d+))?(?:\.(\d+))?/);
  if (!match) return null;
  const major = Number.parseInt(match[1], 10);
  const minor = match[2] ? Number.parseInt(match[2], 10) : 0;
  const patch = match[3] ? Number.parseInt(match[3], 10) : 0;
  if (Number.isNaN(major) || Number.isNaN(minor) || Number.isNaN(patch)) return null;
  return [major, minor, patch];
}

export function isNewerVersion(latestVersion: string, currentVersion: string): boolean {
  const latest = normalizeSemver(latestVersion);
  const current = normalizeSemver(currentVersion);
  if (!latest || !current) return false;
  if (latest[0] !== current[0]) return latest[0] > current[0];
  if (latest[1] !== current[1]) return latest[1] > current[1];
  return latest[2] > current[2];
}

function extractVersionFromUserAgent(userAgent: string): string | null {
  const match = userAgent.match(/ServisoftGSM-(?:Desktop|Android|iOS)\/v?(\d+\.\d+(?:\.\d+)?)/i);
  return match ? match[1] : null;
}

export function detectAppRuntimeFromInput(input: RuntimeProbeInput): AppRuntimeInfo {
  const ua = input.userAgent || '';
  const uaLower = ua.toLowerCase();

  const isElectron =
    Boolean(input.isNativeDesktop) ||
    uaLower.includes('electron/') ||
    uaLower.includes('servisoftgsm-desktop/');

  const isAndroidWebView =
    uaLower.includes('servisoftgsm-android/') ||
    Boolean(input.isCapacitorNative && uaLower.includes('android')) ||
    (uaLower.includes('android') &&
      (uaLower.includes('; wv)') ||
        (uaLower.includes('version/') && !uaLower.includes('firefox'))));

  const isIosApp =
    uaLower.includes('servisoftgsm-ios/') ||
    Boolean(input.isIosStandalone) ||
    Boolean(
      input.isCapacitorNative &&
        (uaLower.includes('iphone') || uaLower.includes('ipad') || uaLower.includes('ipod'))
    );

  const isStandalonePwa = Boolean(input.isStandaloneDisplay);

  const isInstalledApp = isElectron || isAndroidWebView || isIosApp || isStandalonePwa;

  let platform: AppPlatformId = 'web';
  if (isElectron) {
    const plat = (input.nativePlatform || '').toLowerCase();
    platform = plat === 'darwin' || uaLower.includes('macintosh') ? 'mac' : 'windows';
  } else if (isAndroidWebView) {
    platform = 'android';
  } else if (isIosApp) {
    platform = 'iphone';
  } else if (isStandalonePwa) {
    if (uaLower.includes('iphone') || uaLower.includes('ipad')) platform = 'iphone';
    else if (uaLower.includes('android')) platform = 'android';
    else if (uaLower.includes('macintosh')) platform = 'mac';
    else if (uaLower.includes('win')) platform = 'windows';
  }

  const installedVersion =
    input.nativeVersion || extractVersionFromUserAgent(ua) || CURRENT_APP_VERSION;

  return {
    isInstalledApp,
    platform,
    installedVersion,
  };
}

export function detectAppRuntime(): AppRuntimeInfo {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      isInstalledApp: false,
      platform: 'web',
      installedVersion: CURRENT_APP_VERSION,
    };
  }

  const win = window as Window & {
    servisoftNative?: {
      isNativeDesktop?: boolean;
      version?: string;
      platform?: string;
    };
    Capacitor?: {
      isNativePlatform?: () => boolean;
    };
  };

  const nav = navigator as Navigator & { standalone?: boolean };
  const isStandaloneDisplay =
    typeof window.matchMedia === 'function' &&
    (window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: minimal-ui)').matches);

  return detectAppRuntimeFromInput({
    userAgent: navigator.userAgent || '',
    isNativeDesktop: Boolean(win.servisoftNative?.isNativeDesktop),
    nativeVersion: win.servisoftNative?.version,
    nativePlatform: win.servisoftNative?.platform,
    isCapacitorNative: Boolean(win.Capacitor?.isNativePlatform?.()),
    isStandaloneDisplay,
    isIosStandalone: Boolean(nav.standalone),
  });
}
