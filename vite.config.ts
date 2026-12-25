/// <reference types="vitest" />
/// <reference types="vite/client" />

import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import viteTsconfigPaths from 'vite-tsconfig-paths';

export default defineConfig({
  base: './',
  plugins: [react(), viteTsconfigPaths()],
  server: {
    port: 5173,
    strictPort: true,
  },
  preview: {
    port: 3000,
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/testing/setup-tests.ts',
    exclude: ['**/node_modules/**', '**/e2e/**'],
    coverage: {
      include: ['src/**'],
    },
  },
  optimizeDeps: { exclude: ['fsevents'] },
  build: {
    rollupOptions: {
      external: ['fs/promises'],
      output: {
        experimentalMinChunkSize: 3500,
        manualChunks(id) {
          if (id.includes('node_modules/@tanstack/react-query-devtools')) return 'devtools';
          if (id.includes('node_modules/react-dom') || id.includes('node_modules/react/') || id.includes('node_modules/scheduler')) return 'react-vendor';
          if (id.includes('node_modules/@tanstack/react-query') || id.includes('node_modules/react-query-auth')) return 'query-vendor';
          if (id.includes('node_modules/react-router')) return 'router-vendor';
          if (id.includes('node_modules/zod')) return 'zod-vendor';
          if (id.includes('node_modules/@radix-ui')) return 'radix-vendor';
          if (id.includes('node_modules/lucide-react')) return 'icons-vendor';
        },
      },
    },
  },
});
