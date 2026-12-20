import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import { InputError, NotFoundError, StateStore } from './stateStore.js';

export interface ServerOptions {
  /** Where state.json lives. */
  dataDir: string;
  /** The built web UI (index.html + assets). Optional in dev, where Vite serves it. */
  webDir?: string;
}

export function createBarsServer({ dataDir, webDir }: ServerOptions) {
  fs.mkdirSync(dataDir, { recursive: true });
  const state = new StateStore(dataDir);
  const app = express();
  app.use(express.json({ limit: '50kb' }));

  const api = express.Router();

  api.get('/state', (_req, res) => {
    res.json(state.get());
  });

  api.post('/bars', (req, res) => {
    res.status(201).json(state.addBar(req.body ?? {}));
  });

  // Before /bars/:id so "order" isn't taken for an id.
  api.put('/bars/order', (req, res) => {
    state.reorder(req.body?.ids);
    res.status(204).end();
  });

  api.put('/bars/:id', (req, res) => {
    const { name, max, color, visible, showValues, segments } = req.body ?? {};
    res.json(state.editBar(String(req.params.id), { name, max, color, visible, showValues, segments }));
  });

  api.post('/bars/:id/value', (req, res) => {
    res.json(state.setValue(String(req.params.id), req.body ?? {}));
  });

  api.delete('/bars/:id', (req, res) => {
    state.removeBar(String(req.params.id));
    res.status(204).end();
  });

  api.put('/layout', (req, res) => {
    res.json(state.setLayout(req.body ?? {}));
  });

  api.post('/hidden', (req, res) => {
    state.setHidden(Boolean(req.body?.on));
    res.status(204).end();
  });

  app.use('/api', api);
  if (webDir) {
    app.use(express.static(webDir, { index: false }));
    // Client-side routes (/, /overlay) all get the app shell.
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api/')) return next();
      res.sendFile(path.join(webDir, 'index.html'));
    });
  }

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof InputError) return res.status(400).json({ error: err.message });
    if (err instanceof NotFoundError) return res.status(404).json({ error: err.message });
    if (err instanceof SyntaxError) return res.status(400).json({ error: 'Invalid JSON' });
    console.error(err);
    res.status(500).json({ error: 'Something went wrong' });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });
  wss.on('connection', (ws) => {
    ws.send(JSON.stringify({ type: 'state', ...state.get() }));
  });
  state.subscribe((event) => {
    const payload = JSON.stringify(event);
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) client.send(payload);
    }
  });

  return {
    server,
    state,
    /** Listens on 127.0.0.1 only: nothing outside this PC can reach it. */
    listen(port: number): Promise<number> {
      return new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(port, '127.0.0.1', () => {
          server.off('error', reject);
          const addr = server.address();
          resolve(typeof addr === 'object' && addr ? addr.port : port);
        });
      });
    },
    close(): Promise<void> {
      for (const client of wss.clients) client.terminate();
      return new Promise((resolve) => server.close(() => resolve()));
    },
  };
}
