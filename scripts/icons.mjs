// Gera os ícones e a imagem de prévia de links a partir de src/config.ts
import { writeFileSync } from 'node:fs'
import sharp from 'sharp'
import { APP_NAME, APP_TAGLINE } from '../src/config.ts'

const letter = APP_NAME[0]
const icon = (radius, font) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="${radius}" fill="#0a0a0a"/>
  <text x="32" y="${32 + font * 0.34}" text-anchor="middle" font-family="Playfair Display, Georgia, serif" font-weight="700" font-size="${font}" fill="#c8a96e">${letter}</text>
</svg>\n`
const png = (svg, size, file) =>
  sharp(Buffer.from(svg), { density: 72 * (size / 64) }).resize(size, size).png().toFile(`public/${file}`)

writeFileSync('public/favicon.svg', icon(16, 36))
await Promise.all([
  png(icon(14, 36), 192, 'icon-192.png'),
  png(icon(14, 36), 512, 'icon-512.png'),
  png(icon(0, 28), 512, 'icon-maskable.png'),
  png(icon(0, 34), 180, 'icon-180.png'),
  sharp(
    Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
    <rect width="1200" height="630" fill="#0a0a0a"/>
    <text x="600" y="330" text-anchor="middle" font-family="Playfair Display, Georgia, serif" font-weight="700" font-size="190" fill="#fff">${APP_NAME}</text>
    <text x="600" y="430" text-anchor="middle" font-family="DM Sans, Segoe UI, sans-serif" font-size="34" fill="#c8a96e">${APP_TAGLINE}</text>
  </svg>`),
  )
    .png()
    .toFile('public/og.png'),
])
