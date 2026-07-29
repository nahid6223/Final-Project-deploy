import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

// three is pinned to 0.180.0 (see package.json overrides). react-globe.gl breaks
// on >=0.185 (matrixWorld.determinantAffine) and <=0.169 (missing Timer import).
// dedupe keeps a single three instance so the globe module doesn't double-load it.
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@': path.resolve(__dirname, './src') },
    dedupe: ['three'],
  },
  server: { port: 5173 },
  build: {
    // isolate the heavy 3D globe into its own async chunk
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('three') || id.includes('globe.gl') || id.includes('react-globe')) {
            return 'globe';
          }
        },
      },
    },
  },
});
