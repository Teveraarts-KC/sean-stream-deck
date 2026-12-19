import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const api = 'http://127.0.0.1:4546';

export default defineConfig({
  root: 'src/web',
  publicDir: false,
  base: '/',
  plugins: [react()],
  build: { outDir: '../../dist/web', emptyOutDir: true },
  server: {
    port: 5174,
    proxy: {
      '/api': api,
      '/ws': { target: api, ws: true },
    },
  },
});
