import path from 'path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, '.'),
      '@lvl/proof-model': path.resolve(import.meta.dirname, 'packages/proof-model/src/index.ts'),
      '@lvl/lean-protocol': path.resolve(import.meta.dirname, 'packages/lean-protocol/src/index.ts'),
      '@lvl/i18n': path.resolve(import.meta.dirname, 'packages/i18n/src/index.ts'),
      '@lvl/ui': path.resolve(import.meta.dirname, 'packages/ui/src/index.ts'),
      '@lvl/visualizations': path.resolve(import.meta.dirname, 'packages/visualizations/src/index.ts'),
      '@lvl/math-renderer': path.resolve(import.meta.dirname, 'packages/math-renderer/src/index.ts'),
      '@lvl/lean-bridge': path.resolve(import.meta.dirname, 'services/lean-bridge/src/index.ts'),
    },
  },
  test: {
    globals: true,
    include: ['tests/**/*.test.ts', 'tests/**/*.test.tsx'],
    environment: 'node',
    testTimeout: 15000,
  },
});
