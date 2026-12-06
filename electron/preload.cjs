const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('servisoftNative', {
  platform: process.platform,
  arch: process.arch,
  version: '0.1.0-beta.1',
  isNativeDesktop: true,
});
