import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { visualizer } from 'rollup-plugin-visualizer';
import { fileURLToPath } from 'url';

export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  plugins: [
    react(),
    // Bundle report on demand: ANALYZE=1 npm run build
    process.env.ANALYZE &&
      visualizer({
        filename: 'stats.html',
        open: false,
        gzipSize: true,
        brotliSize: true,
      }),
  ],
  json: {
    // Translation files are only read through their default export.
    namedExports: false,
  },
  define: {
    global: 'globalThis',
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            // Loaded only by the real estate map; Rollup keeps it next to that lazy import.
            if (id.includes('/leaflet/')) {
              return undefined;
            }
            if (id.includes('/chart.js/') || id.includes('/react-chartjs-2/') || id.includes('/@kurkle/')) {
              return 'chartjs';
            }
            if (id.includes('lucide-react')) {
              return 'lucide-react';
            }
            if (id.includes('@tanstack/')) {
              return 'tanstack-query';
            }
            if (id.includes('i18next')) {
              return 'i18n';
            }
            if (id.includes('/axios/') || id.includes('@stomp/stompjs')) {
              return 'network-realtime';
            }
            if (
              id.includes('/node_modules/react-dom/') ||
              id.includes('/node_modules/react-router') ||
              id.includes('/node_modules/scheduler/') ||
              id.includes('/node_modules/react/')
            ) {
              return 'react-vendor';
            }
            return 'vendor';
          }
        },
      },
    },
  },
});
