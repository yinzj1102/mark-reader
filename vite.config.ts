import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import {
  SCREENSHOT_FILES,
  buildManifest,
  type ManifestScreenshot,
} from './src/pwa/manifest'

/** 读取 PNG 的 IHDR 尺寸，让 manifest 里的 sizes 永远和真实文件一致。 */
function pngSize(path: string): { width: number; height: number } | null {
  try {
    const bytes = readFileSync(path)
    return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) }
  } catch {
    return null
  }
}

/** 截图是可选的：只有文件真的存在才写进 manifest，避免声明 404 资源。 */
function collectScreenshots(publicDir: string): ManifestScreenshot[] {
  const out: ManifestScreenshot[] = []
  for (const entry of Object.values(SCREENSHOT_FILES)) {
    const full = join(publicDir, 'screenshots', entry.file)
    if (!existsSync(full)) continue
    const size = pngSize(full)
    if (!size) continue

    const screenshot: ManifestScreenshot = {
      src: `/screenshots/${entry.file}`,
      sizes: `${size.width}x${size.height}`,
      type: 'image/png',
    }
    if ('form_factor' in entry) screenshot.form_factor = entry.form_factor
    out.push(screenshot)
  }
  return out
}

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      // 有新版本时自动接管，用户不需要手动点「刷新」
      registerType: 'autoUpdate',
      includeAssets: ['icons/apple-touch-icon.png'],
      manifest: buildManifest({ screenshots: collectScreenshots(join(process.cwd(), 'public')) }),
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,woff2}'],
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
      },
      devOptions: { enabled: false },
    }),
  ],
  build: {
    target: 'es2022',
  },
})
