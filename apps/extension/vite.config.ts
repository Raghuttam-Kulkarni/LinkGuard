import { defineConfig, type Plugin } from 'vite'
import { resolve } from 'node:path'
import { copyFileSync, mkdirSync, existsSync } from 'node:fs'

/**
 * Copies the static extension files (manifest.json and HTML documents) into
 * the Vite output directory after the bundle is written. The JS entry points
 * (background.js, offscreen.js, popup.js, content.js) are produced by Rollup.
 */
function copyStaticAssets(): Plugin {
  return {
    name: 'linkguard:copy-static-assets',
    writeBundle() {
      const root = process.cwd()
      const outDir = resolve(root, 'dist')
      const assets: Array<{ from: string; to: string }> = [
        { from: resolve(root, 'manifest.json'), to: resolve(outDir, 'manifest.json') },
        { from: resolve(root, 'src/offscreen.html'), to: resolve(outDir, 'offscreen.html') },
        { from: resolve(root, 'src/popup.html'), to: resolve(outDir, 'popup.html') },
        { from: resolve(root, 'src/popup.css'), to: resolve(outDir, 'popup.css') },
        { from: resolve(root, 'src/warning.html'), to: resolve(outDir, 'warning.html') },
        { from: resolve(root, 'src/warning.css'), to: resolve(outDir, 'warning.css') },
      ]
      for (const asset of assets) {
        if (!existsSync(asset.from)) continue
        mkdirSync(resolve(asset.to, '..'), { recursive: true })
        copyFileSync(asset.from, asset.to)
      }
    },
  }
}

export default defineConfig({
  root: '.',
  base: './',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        background: resolve(process.cwd(), 'src/background.ts'),
        offscreen: resolve(process.cwd(), 'src/offscreen.ts'),
        popup: resolve(process.cwd(), 'src/popup.ts'),
        content: resolve(process.cwd(), 'src/content.ts'),
      },
      output: {
        entryFileNames: '[name].js',
        chunkFileNames: 'chunks/[name]-[hash].js',
        assetFileNames: 'assets/[name][extname]',
      },
    },
  },
  plugins: [copyStaticAssets()],
})
