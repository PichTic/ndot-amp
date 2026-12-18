// Generates a 1280x640 GitHub social-preview banner.
// Dark background + wordmark + tagline on the left, phone screenshot on the right.
import sharp from 'sharp'

const W = 1280
const H = 640
const RED = '#e60012'
const FG = '#ededed'
const DIM = '#8a8a8a'
const BG = '#0a0a0a'

// Phone screenshot, scaled to fit the banner height.
const shotH = 520
const shot = await sharp('docs/screenshot.png').resize({ height: shotH }).toBuffer()
const shotMeta = await sharp(shot).metadata()
const shotW = shotMeta.width
const shotX = W - shotW - 90
const shotY = Math.round((H - shotH) / 2)

const svg = Buffer.from(`
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <rect width="${W}" height="${H}" fill="${BG}"/>
  <g font-family="'Menlo','DejaVu Sans Mono',monospace">
    <text x="90" y="250" font-size="76" letter-spacing="6" fill="${FG}">ndot<tspan fill="${RED}">●</tspan>amp</text>
    <text x="92" y="320" font-size="30" fill="${DIM}">Lecteur de musique FTP, écoute hors-ligne</text>
    <text x="92" y="372" font-size="30" fill="${DIM}">Android · Vue + Capacitor</text>
    <rect x="92" y="420" width="150" height="4" fill="${RED}"/>
  </g>
</svg>`)

await sharp(svg)
  .composite([{ input: shot, left: shotX, top: shotY }])
  .png()
  .toFile('docs/social-preview.png')

console.log('wrote docs/social-preview.png')
