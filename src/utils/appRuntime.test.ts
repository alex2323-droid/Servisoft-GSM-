import test from 'node:test';
import assert from 'node:assert/strict';
import { detectAppRuntimeFromInput, isNewerVersion } from './appRuntime.ts';

test('detectAppRuntimeFromInput distinguishes installed PC, Android APK, and iOS apps from regular web browsers', () => {
  const webDesktop = detectAppRuntimeFromInput({
    userAgent:
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  });
  assert.equal(webDesktop.isInstalledApp, false);
  assert.equal(webDesktop.platform, 'web');

  const webAndroidChrome = detectAppRuntimeFromInput({
    userAgent:
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.6778.100 Mobile Safari/537.36',
  });
  assert.equal(webAndroidChrome.isInstalledApp, false);

  const pcApp = detectAppRuntimeFromInput({
    userAgent:
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Electron/32.0.0 ServisoftGSM-Desktop/1.0.0',
    isNativeDesktop: true,
    nativePlatform: 'win32',
    nativeVersion: '1.0.0',
  });
  assert.equal(pcApp.isInstalledApp, true);
  assert.equal(pcApp.platform, 'windows');
  assert.equal(pcApp.installedVersion, '1.0.0');

  const androidApk = detectAppRuntimeFromInput({
    userAgent:
      'Mozilla/5.0 (Linux; Android 14; Redmi Note 13 Build/UKQ1; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.100 Mobile Safari/537.36',
  });
  assert.equal(androidApk.isInstalledApp, true);
  assert.equal(androidApk.platform, 'android');
  assert.equal(androidApk.installedVersion, '1.0.0');

  const androidTaggedApk = detectAppRuntimeFromInput({
    userAgent:
      'Mozilla/5.0 (Linux; Android 14; wv) AppleWebKit/537.36 ServisoftGSM-Android/1.0.2',
  });
  assert.equal(androidTaggedApk.isInstalledApp, true);
  assert.equal(androidTaggedApk.installedVersion, '1.0.2');

  const iosStandalone = detectAppRuntimeFromInput({
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15',
    isIosStandalone: true,
  });
  assert.equal(iosStandalone.isInstalledApp, true);
  assert.equal(iosStandalone.platform, 'iphone');
});

test('isNewerVersion returns true only when latest version is strictly higher than installed version', () => {
  assert.equal(isNewerVersion('1.0.0', '1.0.0'), false);
  assert.equal(isNewerVersion('v1.0.0', '1.0.0'), false);
  assert.equal(isNewerVersion('0.9.9', '1.0.0'), false);
  assert.equal(isNewerVersion('1.0.1', '1.0.0'), true);
  assert.equal(isNewerVersion('v1.1.0', '1.0.9'), true);
  assert.equal(isNewerVersion('2.0.0', '1.9.9'), true);
});
