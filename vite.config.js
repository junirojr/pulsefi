import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    rollupOptions: {
      output: {
        manualChunks(moduleId) {
          if (moduleId.includes('node_modules/recharts') || moduleId.includes('node_modules/d3-')) {
            return 'charts-vendor';
          }
          if (moduleId.includes('node_modules/lucide-react')) {
            return 'icons-vendor';
          }
          if (moduleId.includes('node_modules/react')) {
            return 'react-vendor';
          }
          return undefined;
        },
      },
    },
  },
  test: {
    environment: 'node',
  },
});
