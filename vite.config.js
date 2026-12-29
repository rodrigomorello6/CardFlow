import { defineConfig } from 'vite';

export default defineConfig({
  base: '/',
  optimizeDeps: {
    exclude: ['maplibre-gl'],
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: false,
    chunkSizeWarningLimit: 1150,
  },
});
