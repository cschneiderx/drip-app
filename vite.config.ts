import { fileURLToPath } from 'node:url'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { APP_NAME, APP_TAGLINE, SITE_URL } from './src/config.ts'

const manifest = JSON.stringify({
  id: '/',
  name: APP_NAME,
  short_name: APP_NAME,
  description: APP_TAGLINE,
  start_url: '/feed',
  display: 'standalone',
  background_color: '#0a0a0a',
  theme_color: '#0a0a0a',
  lang: 'pt-BR',
  icons: [
    { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    { src: '/icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
})

/** Nome, descrição e manifest saem de src/config.ts: renomear o app é mudar um arquivo. */
function branding(): Plugin {
  return {
    name: 'branding',
    transformIndexHtml: (html) =>
      html
        .replaceAll('%APP_NAME%', APP_NAME)
        .replaceAll('%APP_TAGLINE%', APP_TAGLINE)
        .replaceAll('%SITE_URL%', SITE_URL),
    configureServer(server) {
      server.middlewares.use('/manifest.webmanifest', (_req, res) => {
        res.setHeader('Content-Type', 'application/manifest+json')
        res.end(manifest)
      })
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'manifest.webmanifest', source: manifest })
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), branding()],
  // O Firestore só usa o re2js (146 KB) para testar regex de "pipelines" no aparelho, que o app não usa
  resolve: { alias: { re2js: fileURLToPath(new URL('./src/lib/re2js.ts', import.meta.url)) } },
  build: {
    chunkSizeWarningLimit: 700,
    rolldownOptions: {
      output: {
        // vendors em chunks separados: mudam pouco, ficam em cache entre deploys
        codeSplitting: {
          groups: [
            // analytics fica de fora: só é baixado depois que a pessoa aceita a medição
            { name: 'firebase', test: /node_modules[\\/]@?firebase[\\/](?!analytics|installations)/, priority: 1 },
            { name: 'react', test: /node_modules[\\/](react|react-dom|react-router|scheduler)[\\/]/, priority: 1 },
            { name: 'vendor', test: /node_modules[\\/](?!@?firebase[\\/])/ },
          ],
        },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}'],
  },
})
