import path from 'node:path';
import { app, BrowserWindow, dialog, Menu, shell } from 'electron';
import { createBarsServer } from '../server/app';
import { DEFAULT_PORT } from '../shared/types';
import { setupUpdater } from './updater';

let mainWindow: BrowserWindow | null = null;
let stream: ReturnType<typeof createBarsServer> | null = null;

const baseUrl = `http://127.0.0.1:${DEFAULT_PORT}`;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 900,
    minHeight: 640,
    backgroundColor: '#0d1017',
    title: 'Stat Bars',
    autoHideMenuBar: true,
    show: false,
    webPreferences: { contextIsolation: true, sandbox: true, preload: path.join(__dirname, 'preload.cjs') },
  });
  mainWindow.once('ready-to-show', () => mainWindow?.show());
  // Links that leave the app (none today, but just in case) open in the normal browser.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http')) void shell.openExternal(url);
    return { action: 'deny' };
  });
  mainWindow.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith(baseUrl)) {
      e.preventDefault();
      void shell.openExternal(url);
    }
  });
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
  void mainWindow.loadURL(`${baseUrl}/`);
}

async function start() {
  // STAT_BARS_DATA lets a test run use a throwaway folder instead of the real bars.
  const dataDir = process.env.STAT_BARS_DATA || path.join(app.getPath('userData'), 'data');
  const webDir = path.join(__dirname, '..', 'web');
  stream = createBarsServer({ dataDir, webDir });
  try {
    await stream.listen(DEFAULT_PORT);
  } catch (err) {
    const inUse = (err as NodeJS.ErrnoException).code === 'EADDRINUSE';
    dialog.showErrorBox(
      'Stat Bars can’t start',
      inUse
        ? `Something else is already using port ${DEFAULT_PORT} on this PC. Close it (or restart the PC) and open Stat Bars again.`
        : `The overlay server didn’t start: ${String(err)}`,
    );
    app.quit();
    return;
  }
  // No File/Edit menu on Windows: the app has its own buttons. macOS keeps its default (needed for copy/paste).
  if (process.platform !== 'darwin') Menu.setApplicationMenu(null);
  setupUpdater();
  createWindow();
}

if (!app.requestSingleInstanceLock()) {
  // Already running: the first instance brings its window forward instead.
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return createWindow();
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });
  app.whenReady().then(start);
  app.on('activate', () => {
    if (stream && !mainWindow) createWindow();
  });
  // The overlay must keep running for OBS only while the app is open; closing the window quits.
  app.on('window-all-closed', () => app.quit());
  app.on('before-quit', () => {
    void stream?.close();
  });
}
