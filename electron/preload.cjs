const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('servisoftNative', {
  platform: process.platform,
  arch: process.arch,
  version: '1.0.0',
  isNativeDesktop: true,
});
