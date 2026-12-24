import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import './scripts/build-icons.mjs';

export default defineConfig({
  plugins: [react()],
  server: { host: '0.0.0.0', allowedHosts: true },
});
