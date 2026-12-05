import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Page runs on 5173. Calls to /api are forwarded to the backend on 3000.
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { '/api': 'http://localhost:3000' } },
});
