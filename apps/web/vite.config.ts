import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// The dev server proxies /api to the TruSpend API so the session cookie stays same-origin.
export default defineConfig({
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    proxy: { '/api': { target: process.env.TRUSPEND_API_URL ?? 'http://127.0.0.1:4000', changeOrigin: false } },
  },
  preview: {
    host: '127.0.0.1',
    port: 5173,
    proxy: { '/api': { target: process.env.TRUSPEND_API_URL ?? 'http://127.0.0.1:4000', changeOrigin: false } },
  },
});
