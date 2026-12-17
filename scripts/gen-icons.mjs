// Generates the icon/splash source PNGs for @capacitor/assets.
// Design: Nothing-style, pure black background with a single centered red dot.
import sharp from 'sharp'
import { mkdir } from 'node:fs/promises'

const RED = '#e60012'
const BLACK = '#0a0a0a' // match the app background (Nothing off-black), not pure black

await mkdir('assets', { recursive: true })

function svg(size, { bg, r }) {
  const rect = bg ? `<rect width="${size}" height="${size}" fill="${bg}"/>` : ''
  const dot = r > 0 ? `<circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="${RED}"/>` : ''
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">${rect}${dot}</svg>`,
  )
}

async function png(buf, out) {
  await sharp(buf).png().toFile(out)
  console.log('wrote', out)
}

await png(svg(1024, { bg: BLACK, r: 160 }), 'assets/icon-only.png')
await png(svg(1024, { bg: null, r: 130 }), 'assets/icon-foreground.png')
await png(svg(1024, { bg: BLACK, r: 0 }), 'assets/icon-background.png')
await png(svg(2732, { bg: BLACK, r: 220 }), 'assets/splash.png')
await png(svg(2732, { bg: BLACK, r: 220 }), 'assets/splash-dark.png')
