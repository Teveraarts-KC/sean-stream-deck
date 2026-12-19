import fs from 'node:fs';
import path from 'node:path';
import { app, BrowserWindow, ipcMain } from 'electron';
import { autoUpdater } from 'electron-updater';
import type { UpdateStatus } from '../shared/update';

/** How often a running app looks for a new release (it also looks right after starting). */
const CHECK_EVERY_MS = 6 * 60 * 60 * 1000;

let status: UpdateStatus = { state: 'idle', current: app.getVersion() };

function set(next: Partial<UpdateStatus>): void {
  status = { ...status, ...next, current: app.getVersion() };
  for (const win of BrowserWindow.getAllWindows()) win.webContents.send('update:status', status);
}

/** The installer build has app-update.yml next to the app; the zip, the portable exe and dev runs don't. */
function canUpdate(): boolean {
  return app.isPackaged && process.platform === 'win32' && fs.existsSync(path.join(process.resourcesPath, 'app-update.yml'));
}

/** A background check fails quietly (he may just be offline); one he asked for in Settings says why. */
async function check(manual: boolean): Promise<void> {
  if (!canUpdate() || status.state === 'downloading' || status.state === 'ready') return;
  set({ state: 'checking', message: undefined });
  try {
    await autoUpdater.checkForUpdates();
  } catch (err) {
    set(manual ? { state: 'error', message: errorText(err) } : { state: 'idle' });
  }
}

function errorText(err: unknown): string {
  const text = err instanceof Error ? err.message : String(err);
  if (/ENOTFOUND|ETIMEDOUT|ECONNRESET|net::ERR_/i.test(text)) return 'No internet connection, or GitHub can’t be reached.';
  return text.split('\n')[0].slice(0, 200);
}

/**
 * Updates come from the GitHub releases of Teveraarts-KC/sean-stream-deck (see "publish" in package.json).
 * Nothing downloads by itself: the app shows an "Update" button and he decides when. A downloaded update is
 * also installed when he simply closes the app.
 */
export function setupUpdater(): void {
  ipcMain.handle('update:get', () => status);
  ipcMain.handle('update:check', () => check(true));
  ipcMain.handle('update:download', async () => {
    if (!status.version || (status.state !== 'available' && status.state !== 'error')) return;
    set({ state: 'downloading', percent: 0, message: undefined });
    try {
      await autoUpdater.downloadUpdate();
    } catch (err) {
      set({ state: 'error', message: errorText(err) });
    }
  });
  ipcMain.handle('update:install', () => {
    if (status.state === 'ready') autoUpdater.quitAndInstall(true, true);
  });

  if (!canUpdate()) {
    status = { state: 'unsupported', current: app.getVersion() };
    return;
  }

  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.logger = console;
  autoUpdater.on('update-available', (info) => set({ state: 'available', version: info.version }));
  autoUpdater.on('update-not-available', () => set({ state: 'none' }));
  autoUpdater.on('download-progress', (p) => set({ state: 'downloading', percent: Math.round(p.percent) }));
  autoUpdater.on('update-downloaded', (info) => set({ state: 'ready', version: info.version, percent: 100 }));
  // Check failures are handled in check(); this covers errors while downloading.
  autoUpdater.on('error', (err) => {
    if (status.state === 'downloading') set({ state: 'error', message: errorText(err) });
  });

  setTimeout(() => void check(false), 5000);
  setInterval(() => void check(false), CHECK_EVERY_MS);
}
