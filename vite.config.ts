import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';

const dir = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      '@core': dir('./src/core'),
      '@data': dir('./src/data'),
      '@ui': dir('./src/ui'),
      '@rendering': dir('./src/rendering'),
      '@audio': dir('./src/audio'),
    },
  },
  server: {
    port: 5173,
    open: false,
  },
  build: {
    target: 'es2023',
    sourcemap: false,
    chunkSizeWarningLimit: 1500,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'phaser', test: /node_modules[\\/]phaser/ },
            { name: 'supabase', test: /node_modules[\\/]@supabase/ },
          ],
        },
      },
    },
  },
});
