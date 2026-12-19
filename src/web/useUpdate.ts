import { useEffect, useState } from 'react';
import type { StudioBridge, UpdateStatus } from '../shared/update';

declare global {
  interface Window {
    /** Only inside the app window (preload); absent in OBS and in a normal browser. */
    studio?: StudioBridge;
  }
}

export function useUpdate(): { status: UpdateStatus | null; bridge: StudioBridge | undefined } {
  const bridge = window.studio;
  const [status, setStatus] = useState<UpdateStatus | null>(null);
  useEffect(() => {
    if (!bridge) return;
    void bridge.getUpdate().then(setStatus);
    return bridge.onUpdate(setStatus);
  }, [bridge]);
  return { status, bridge };
}
