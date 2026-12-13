import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@lvl/proof-model': path.resolve(__dirname, '../../packages/proof-model/src/index.ts'),
      '@lvl/lean-protocol': path.resolve(__dirname, '../../packages/lean-protocol/src/index.ts'),
      '@lvl/i18n': path.resolve(__dirname, '../../packages/i18n/src/index.ts'),
      '@lvl/ui': path.resolve(__dirname, '../../packages/ui/src/index.ts'),
      '@lvl/visualizations': path.resolve(__dirname, '../../packages/visualizations/src/index.ts'),
      '@lvl/math-renderer': path.resolve(__dirname, '../../packages/math-renderer/src/index.ts'),
    },
  },
});
