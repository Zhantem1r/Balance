import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwind()],
  server: { port: 5173, proxy: { '/api': 'http://localhost:5000' } },
  build: { rollupOptions: { output: { manualChunks: { framework: ['react', 'react-dom', 'react-router-dom'], charts: ['recharts'] } } } },
});
