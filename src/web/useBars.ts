import { useEffect, useRef, useState } from 'react';
import type { BarsEvent, BarsState } from '../shared/types';

/**
 * Live state over the WebSocket. Reconnects with backoff: the overlay may stay open in OBS for hours.
 */
export function useBars(onState?: (state: BarsState) => void) {
  const [state, setState] = useState<BarsState | null>(null);
  const [connected, setConnected] = useState(false);
  const onStateRef = useRef(onState);
  onStateRef.current = onState;

  useEffect(() => {
    let ws: WebSocket | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let cancelled = false;
    let attempt = 0;

    function connect() {
      if (cancelled) return;
      ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
      ws.onopen = () => {
        attempt = 0;
        setConnected(true);
      };
      ws.onmessage = (msg) => {
        let event: BarsEvent;
        try {
          event = JSON.parse(msg.data);
        } catch {
          return;
        }
        if (event.type !== 'state') return;
        const { type: _type, ...rest } = event;
        setState(rest);
        onStateRef.current?.(rest);
      };
      ws.onclose = () => {
        if (cancelled) return;
        setConnected(false);
        attempt += 1;
        timer = setTimeout(connect, Math.min(500 * 2 ** attempt, 10000));
      };
      ws.onerror = () => ws?.close();
    }

    connect();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      ws?.close();
    };
  }, []);

  return { state, connected };
}
