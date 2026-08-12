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
  server: {
    // Plain HTTP dev server. strictPort so it always uses 5173 and fails loudly instead of
    // silently hopping to 5174/5175 (a moving origin was what broke SignalR CORS before).
    port: 5173,
    strictPort: true,
    // Both REST and SignalR are proxied through the dev server so the browser only ever talks
    // to its OWN origin (http://localhost:5173) — keeping the refresh cookie first-party (Lax is
    // enough) and letting SignalR reuse the same origin (no separate self-signed-cert trust for
    // :7048, no cross-origin CORS). Vite forwards both to the HTTPS backend.
    // secure:false — the backend uses a self-signed dev cert, so the server-side proxy hop must
    //   not reject it. ws:true on /hubs so the SignalR WebSocket upgrade is proxied too.
    // changeOrigin:true — rewrite the Host header to the target for correct TLS/SNI + routing.
    proxy: {
      '/api': {
        target: 'https://localhost:7048',
        changeOrigin: true,
        secure: false,
      },
      '/hubs': {
        target: 'https://localhost:7048',
        changeOrigin: true,
        secure: false,
        ws: true,
      },
    },
  },
  build: {
    // Split the heavy 3D deps into async chunks. `three` core is its own chunk so
    // both the globe and the chat robot (R3F) share one copy; globe-only and
    // R3F-only code sit in separate chunks so authenticated users don't download
    // globe.gl just to render the chat robot (rendered on every page).
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('globe.gl') || id.includes('react-globe')) return 'globe';
          if (id.includes('@react-three') || id.includes('three-stdlib') || id.includes('three-mesh-bvh')) return 'r3f';
          if (id.includes('node_modules/three/')) return 'three';
        },
      },
    },
  },
});
