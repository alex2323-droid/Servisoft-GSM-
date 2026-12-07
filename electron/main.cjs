const { app, BrowserWindow, shell } = require('electron');
const path = require('path');

const APP_URL = process.env.ELECTRON_START_URL || 'https://servisoft-gsm.vercel.app/';

function isInAppPopupUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    return (
      host === 'servisoft-gsm.vercel.app' ||
      (host.startsWith('servisoft-gsm-') && host.endsWith('.vercel.app')) ||
      host === 'accounts.google.com' ||
      host === 'apis.google.com' ||
      host.endsWith('.google.com') ||
      host.endsWith('.firebaseapp.com') ||
      host.endsWith('.web.app') ||
      host === 'localhost' ||
      host === '127.0.0.1' ||
      rawUrl === 'about:blank'
    );
  } catch {
    return rawUrl === 'about:blank';
  }
}

function attachWindowOpenPolicy(targetWindow) {
  targetWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isInAppPopupUrl(url)) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          parent: targetWindow,
          width: 540,
          height: 700,
          autoHideMenuBar: true,
          backgroundColor: '#080914',
          webPreferences: {
            contextIsolation: true,
            nodeIntegration: false,
          },
        },
      };
    }

    if (url && url !== 'about:blank') {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });
}

function createMainWindow() {
  const mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 960,
    minHeight: 640,
    title: 'Servisoft GSM',
    backgroundColor: '#080914',
    autoHideMenuBar: true,
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  attachWindowOpenPolicy(mainWindow);

  mainWindow.webContents.on('did-create-window', (childWindow) => {
    attachWindowOpenPolicy(childWindow);
  });

  const baseUa = mainWindow.webContents.getUserAgent();
  mainWindow.loadURL(APP_URL, {
    userAgent: `${baseUa} ServisoftGSM-Desktop/1.0.0`,
  });
}

app.whenReady().then(() => {
  createMainWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
