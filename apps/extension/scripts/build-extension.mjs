import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { build } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

execSync('npx tsc -p tsconfig.json --noEmit', { cwd: rootDir, stdio: 'inherit' });

// 1. Build popup HTML + React app (empties dist and copies public/)
await build({
  root: rootDir,
  configFile: false,
  plugins: [react()],
  base: './',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: path.resolve(rootDir, 'popup.html'),
    },
  },
});

// 2. Build background service worker as single ES module
await build({
  root: rootDir,
  configFile: false,
  publicDir: false,
  build: {
    outDir: 'dist',
    emptyOutDir: false,
    lib: {
      entry: path.resolve(rootDir, 'src/background.ts'),
      formats: ['es'],
      fileName: () => 'background.js',
    },
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
      },
    },
  },
});

// 3. Build dashboard bridge content script as self-contained IIFE
await build({
  root: rootDir,
  configFile: false,
  publicDir: false,
  build: {
    outDir: 'dist',
    emptyOutDir: false,
    lib: {
      entry: path.resolve(rootDir, 'src/dashboardBridge.ts'),
      name: 'AutoApplyDashboardBridge',
      formats: ['iife'],
      fileName: () => 'dashboardBridge.js',
    },
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
      },
    },
  },
});

// 4. Build job form autofill content script if present
const contentEntry = path.resolve(rootDir, 'src/content.ts');
if (fs.existsSync(contentEntry)) {
  await build({
    root: rootDir,
    configFile: false,
    publicDir: false,
    build: {
      outDir: 'dist',
      emptyOutDir: false,
      lib: {
        entry: contentEntry,
        name: 'AutoApplyContent',
        formats: ['iife'],
        fileName: () => 'content.js',
      },
      rollupOptions: {
        output: {
          inlineDynamicImports: true,
        },
      },
    },
  });
}
