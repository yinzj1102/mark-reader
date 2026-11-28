import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { appManifest } from './src/pwa/manifest'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      // 有新版本时自动接管，用户不需要手动点「刷新」
      registerType: 'autoUpdate',
      includeAssets: ['icons/apple-touch-icon.png'],
      manifest: appManifest,
      workbox: {
        // 预缓存应用外壳：HTML / JS / CSS / 图标
        globPatterns: ['**/*.{js,css,html,png,svg,woff2}'],
        // 超过 3MB 的资源不进预缓存（epubjs 分包约 350KB，没问题）
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        // SPA 路由回退：直接访问 /read/xxx 也能拿到 index.html
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
      },
      // 开发环境不启用 Service Worker，避免缓存干扰 HMR
      devOptions: { enabled: false },
    }),
  ],
  build: {
    target: 'es2022',
  },
})
