import { defineConfig } from 'vitest/config'
import { rmSync } from 'node:fs'
import pkg from './package.json' with { type: 'json' }

export default defineConfig({
  base: './',
  // The bundle folder is emptied by hand because the media beside it is kept between builds.
  plugins: [
    {
      name: 'fresh-bundle',
      apply: 'build',
      configResolved: ({ build }) => rmSync(`${build.outDir}/assets`, { recursive: true, force: true }),
    },
  ],
  define: { __VERSION__: JSON.stringify(pkg.version) },
  server: {
    port: 5188,
    strictPort: true,
    host: '127.0.0.1',
    watch: { ignored: ['**/reports/**', '**/dist/**', '**/release/**', '**/src-tauri/**'] },
  },
  // Finished builds under release/ hold a page of their own.
  optimizeDeps: { entries: ['index.html'] },
  preview: { port: 5189, strictPort: true, host: '127.0.0.1' },
  build: {
    target: 'es2023',
    sourcemap: false,
    chunkSizeWarningLimit: 3500,
    // The 1.3 GB public tree is mirrored incrementally by tools/media.mjs after the bundle is written.
    copyPublicDir: false,
    emptyOutDir: false,
  },
  test: { include: ['tests/**/*.test.ts'], environment: 'node', testTimeout: 60000 },
})
