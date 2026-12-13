import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
        '@lvl/proof-model': path.resolve(__dirname, 'packages/proof-model/src/index.ts'),
        '@lvl/lean-protocol': path.resolve(__dirname, 'packages/lean-protocol/src/index.ts'),
        '@lvl/i18n': path.resolve(__dirname, 'packages/i18n/src/index.ts'),
        '@lvl/ui': path.resolve(__dirname, 'packages/ui/src/index.ts'),
        '@lvl/visualizations': path.resolve(__dirname, 'packages/visualizations/src/index.ts'),
        '@lvl/math-renderer': path.resolve(__dirname, 'packages/math-renderer/src/index.ts'),
        '@lvl/lean-bridge': path.resolve(__dirname, 'services/lean-bridge/src/index.ts'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
