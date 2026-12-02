import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const BACKEND = 'http://localhost:3000';

// The dev server forwards API and WebSocket traffic to the backend,
// so the browser only ever talks to one address (no CORS setup needed).
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': { target: BACKEND, rewrite: (path) => path.replace(/^\/api/, '') },
      '/ws': { target: BACKEND, ws: true },
    },
  },
});
