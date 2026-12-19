/** Update status, sent from the Electron main process to the app window (see src/electron/updater.ts). */
export type UpdateState =
  | 'unsupported' // not an installed build (dev run, or zip/portable): updates can't be installed
  | 'idle'
  | 'checking'
  | 'none' // checked: this is the newest version
  | 'available'
  | 'downloading'
  | 'ready' // downloaded: restart to install
  | 'error';

export interface UpdateStatus {
  state: UpdateState;
  /** The running version. */
  current: string;
  /** The newer version, once one is found. */
  version?: string;
  percent?: number;
  message?: string;
}

/** What the preload script exposes as window.studio (only inside the app window, not in OBS). */
export interface StudioBridge {
  getUpdate(): Promise<UpdateStatus>;
  checkUpdate(): Promise<void>;
  downloadUpdate(): Promise<void>;
  installUpdate(): Promise<void>;
  onUpdate(listener: (status: UpdateStatus) => void): () => void;
}
