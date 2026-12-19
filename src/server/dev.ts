/** Dev runner: the API on :4546 with data in ./data (or STAT_BARS_DATA); Vite serves the UI on :5174 and proxies to it. */
import path from 'node:path';
import { DEFAULT_PORT } from '../shared/types.js';
import { createBarsServer } from './app.js';

const root = process.cwd();
const dataDir = process.env.STAT_BARS_DATA || path.join(root, 'data');
const webDir = process.env.STAT_BARS_WEB || undefined;
const srv = createBarsServer({ dataDir, webDir });
const port = await srv.listen(Number(process.env.PORT) || DEFAULT_PORT);
console.log(`API on http://127.0.0.1:${port}${webDir ? '' : ' — UI on http://localhost:5174'}`);
