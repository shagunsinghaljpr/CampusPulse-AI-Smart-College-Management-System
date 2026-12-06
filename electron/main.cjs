const { app, BrowserWindow, dialog, Menu, shell } = require('electron');
const { join } = require('node:path');
const { pathToFileURL } = require('node:url');
const { createCampusPulseStaticServer } = require('./static-server.cjs');

const isDevelopment = !app.isPackaged;
const developmentUrl = process.env.CAMPUSPULSE_DEV_URL || 'http://127.0.0.1:4173';

let mainWindow;
let staticServer;
let applicationOrigin;
let staticApplicationUrl;

async function startStaticServer() {
  if (staticServer?.listening && staticApplicationUrl) return staticApplicationUrl;
  staticServer = createCampusPulseStaticServer(join(app.getAppPath(), 'client', 'dist'));

  await new Promise((resolveListen, rejectListen) => {
    staticServer.once('error', rejectListen);
    staticServer.listen(0, '127.0.0.1', resolveListen);
  });

  const address = staticServer.address();
  if (!address || typeof address === 'string') {
    throw new Error('The local CampusPulse web server did not provide a TCP port.');
  }
  staticApplicationUrl = `http://127.0.0.1:${address.port}`;
  return staticApplicationUrl;
}

function openExternalUrl(url) {
  try {
    const parsedUrl = new URL(url);
    if (!['http:', 'https:'].includes(parsedUrl.protocol)) return;
    shell.openExternal(parsedUrl.toString()).catch((error) => {
      console.error('Could not open an external CampusPulse link.', error);
    });
  } catch (error) {
    console.error('Blocked an invalid external CampusPulse link.', error);
  }
}

function installApplicationMenu() {
  const template = [
    {
      label: 'File',
      submenu: [{ role: 'quit' }]
    },
    { role: 'editMenu' },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'forceReload' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
        ...(isDevelopment ? [{ role: 'toggleDevTools' }] : [])
      ]
    },
    { role: 'windowMenu' },
    {
      label: 'Help',
      submenu: [{
        label: 'About CampusPulse AI',
        click: () => dialog.showMessageBox(mainWindow, {
          type: 'info',
          title: 'About CampusPulse AI',
          message: 'CampusPulse AI',
          detail: `Version ${app.getVersion()}`
        })
      }]
    }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

async function createWindow() {
  const iconPath = join(app.getAppPath(), 'electron', 'icons', 'campuspulse.ico');
  const loadingPagePath = join(app.getAppPath(), 'electron', 'loading.html');
  const loadingPageUrl = pathToFileURL(loadingPagePath).toString();
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 900,
    minHeight: 650,
    show: false,
    title: 'CampusPulse AI',
    icon: iconPath,
    backgroundColor: '#10152F',
    autoHideMenuBar: false,
    webPreferences: {
      preload: join(app.getAppPath(), 'electron', 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true
    }
  });

  mainWindow.once('ready-to-show', () => mainWindow.show());
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    openExternalUrl(url);
    return { action: 'deny' };
  });
  mainWindow.webContents.on('will-navigate', (event, url) => {
    let targetOrigin;
    try {
      targetOrigin = new URL(url).origin;
    } catch {
      event.preventDefault();
      return;
    }
    if (url === loadingPageUrl || targetOrigin === applicationOrigin) return;
    event.preventDefault();
    openExternalUrl(url);
  });
  mainWindow.webContents.on('did-fail-load', (_event, errorCode, errorDescription, validatedUrl, isMainFrame) => {
    if (!isMainFrame || errorCode === -3) return;
    console.error(`CampusPulse desktop page failed to load (${errorCode}): ${errorDescription}`, validatedUrl);
    dialog.showMessageBox(mainWindow, {
      type: 'error',
      title: 'CampusPulse could not load',
      message: 'The application could not open its workspace.',
      detail: isDevelopment
        ? 'Start the web application with npm run dev, then restart this desktop window.'
        : 'Restart CampusPulse AI. If the problem continues, reinstall the latest CampusPulse installer.',
      buttons: ['Retry', 'Close']
    }).then(({ response: choice }) => {
      if (choice === 0 && mainWindow && !mainWindow.isDestroyed()) mainWindow.loadURL(validatedUrl);
      else if (mainWindow && !mainWindow.isDestroyed()) mainWindow.close();
    }).catch((error) => console.error('Could not show the CampusPulse loading error.', error));
  });
  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  installApplicationMenu();
  await mainWindow.loadFile(loadingPagePath);

  if (isDevelopment) {
    applicationOrigin = new URL(developmentUrl).origin;
    await mainWindow.loadURL(developmentUrl);
    return;
  }

  const localUrl = await startStaticServer();
  applicationOrigin = new URL(localUrl).origin;
  await mainWindow.loadURL(localUrl);
}

app.whenReady().then(createWindow).catch((error) => {
  console.error('CampusPulse desktop startup failed.', error);
  dialog.showErrorBox('CampusPulse could not start', 'Restart CampusPulse AI. If the problem continues, reinstall the latest installer.');
  app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow().catch((error) => {
    console.error('Could not reopen the CampusPulse window.', error);
    dialog.showErrorBox('CampusPulse could not start', 'Restart CampusPulse AI. If the problem continues, reinstall the latest installer.');
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', () => {
  if (staticServer?.listening) staticServer.close();
});
