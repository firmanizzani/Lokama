import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  cacheDir: process.env.LOKAMA_VITE_CACHE_DIR,
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      '/api/v1': process.env.LOKAMA_DEV_API_TARGET || 'http://127.0.0.1:8080',
      '/api/geocoding/search': {
        target: 'https://photon.komoot.io',
        changeOrigin: true,
        rewrite: (path) => path.replace('/api/geocoding/search', '/api/'),
      },
      '/api/geocoding/reverse': {
        target: 'https://photon.komoot.io',
        changeOrigin: true,
        rewrite: (path) => path.replace('/api/geocoding/reverse', '/reverse'),
      },
    },
  },
});
