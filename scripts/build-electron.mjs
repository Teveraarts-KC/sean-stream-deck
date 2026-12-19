// Bundles the Electron main process (incl. the Express/ws server) into one CommonJS file, so the packaged
// app needs no node_modules at all.
import { build } from 'esbuild';

const common = {
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node22',
  sourcemap: true,
  external: ['electron', 'bufferutil', 'utf-8-validate'],
  logLevel: 'info',
};

await build({ ...common, entryPoints: ['src/electron/main.ts'], outfile: 'dist/electron/main.cjs' });
// The preload runs sandboxed: it may only require('electron'), so it's bundled on its own.
await build({ ...common, entryPoints: ['src/electron/preload.ts'], outfile: 'dist/electron/preload.cjs' });
