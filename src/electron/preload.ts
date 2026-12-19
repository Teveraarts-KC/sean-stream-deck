import { contextBridge, ipcRenderer } from 'electron';
import type { StudioBridge, UpdateStatus } from '../shared/update';

const bridge: StudioBridge = {
  getUpdate: () => ipcRenderer.invoke('update:get'),
  checkUpdate: () => ipcRenderer.invoke('update:check'),
  downloadUpdate: () => ipcRenderer.invoke('update:download'),
  installUpdate: () => ipcRenderer.invoke('update:install'),
  onUpdate: (listener) => {
    const handler = (_e: unknown, status: UpdateStatus) => listener(status);
    ipcRenderer.on('update:status', handler);
    return () => ipcRenderer.off('update:status', handler);
  },
};

contextBridge.exposeInMainWorld('studio', bridge);
