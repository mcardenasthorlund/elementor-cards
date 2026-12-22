import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const WIDTH = 3000;
const HEIGHT = 2200;
const root = 'frontend/public/assets/story/fuego';
const floorPath = path.join(root, 'ground-volcanic.webp');
const outPath = path.join(root, 'world-background.webp');

const paths = [
  {
    d: 'M 710 1640 C 760 1430 800 1210 1020 1040 C 1200 895 1360 890 1500 980',
    width: 68,
  },
  {
    d: 'M 850 1730 C 1120 1700 1380 1540 1640 1450 C 1900 1360 2180 1470 2380 1380 C 2480 1330 2460 1200 2450 1060',
    width: 74,
  },
  {
    d: 'M 830 1800 C 1080 1720 1320 1680 1580 1720 C 1840 1770 2100 1700 2320 1740',
    width: 70,
  },
  {
    d: 'M 2450 1060 C 2460 960 2460 820 2450 720 C 2420 690 2290 710 2150 735 C 1990 760 1820 730 1680 800 C 1580 850 1510 930 1500 980',
    width: 60,
  },
  {
    d: 'M 1500 1050 C 1500 1010 1500 970 1500 900',
    width: 64,
  },
];

const tileSize = 1000;
const tile = await sharp(floorPath)
  .resize(tileSize, tileSize, { fit: 'fill' })
  .webp({ quality: 84 })
  .toBuffer();

const tiles = [];
for (let row = 0; row < Math.ceil(HEIGHT / tileSize); row += 1) {
  for (let col = 0; col < Math.ceil(WIDTH / tileSize); col += 1) {
    tiles.push({ input: tile, left: col * tileSize, top: row * tileSize });
  }
}
const ground = await sharp({
  create: {
    width: WIDTH,
    height: HEIGHT,
    channels: 3,
    background: { r: 20, g: 11, b: 13 },
  },
})
  .composite(tiles)
  .png()
  .toBuffer();

const pathMarkup = paths
  .map(
    (item) => `
      <path d="${item.d}" fill="none" stroke="#1c0e0b" stroke-width="${item.width + 22}" stroke-linecap="round" stroke-linejoin="round" opacity="0.7" />
      <path d="${item.d}" fill="none" stroke="#4d3427" stroke-width="${item.width}" stroke-linecap="round" stroke-linejoin="round" opacity="0.92" />
      <path d="${item.d}" fill="none" stroke="#6a4935" stroke-width="${(item.width * 0.34).toFixed(1)}" stroke-linecap="round" stroke-linejoin="round" opacity="0.36" />
      <path d="${item.d}" fill="none" stroke="#b98a62" stroke-width="${(item.width * 0.72).toFixed(1)}" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="0.5 24" opacity="0.38" />
    `,
  )
  .join('');

const overlay = `
<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">
  <defs>
    <radialGradient id="volcanoGlow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#f97316" stop-opacity="0.2" />
      <stop offset="55%" stop-color="#c2410c" stop-opacity="0.08" />
      <stop offset="100%" stop-color="#f97316" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="townGlow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#f59e0b" stop-opacity="0.1" />
      <stop offset="100%" stop-color="#f59e0b" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="campGlow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#ef4444" stop-opacity="0.1" />
      <stop offset="100%" stop-color="#ef4444" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="plaza" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#090505" stop-opacity="0.44" />
      <stop offset="62%" stop-color="#0b0606" stop-opacity="0.28" />
      <stop offset="100%" stop-color="#0b0606" stop-opacity="0" />
    </radialGradient>
    <linearGradient id="shade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#0c0606" stop-opacity="0.08" />
      <stop offset="100%" stop-color="#050304" stop-opacity="0.36" />
    </linearGradient>
    <filter id="rough" x="-6%" y="-6%" width="112%" height="112%">
      <feTurbulence type="fractalNoise" baseFrequency="0.018" numOctaves="2" seed="11" result="noise" />
      <feDisplacementMap in="SourceGraphic" in2="noise" scale="16" xChannelSelector="R" yChannelSelector="G" />
    </filter>
  </defs>
  <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#shade)" />
  <ellipse cx="1500" cy="330" rx="760" ry="500" fill="url(#volcanoGlow)" />
  <ellipse cx="790" cy="1720" rx="720" ry="520" fill="url(#townGlow)" />
  <ellipse cx="2440" cy="1770" rx="560" ry="420" fill="url(#campGlow)" />
  <ellipse cx="700" cy="1760" rx="255" ry="195" fill="url(#plaza)" />
  <g filter="url(#rough)">${pathMarkup}</g>
</svg>`;

const overlayBuffer = Buffer.from(overlay);
const result = await sharp(ground)
  .composite([{ input: overlayBuffer, left: 0, top: 0 }])
  .webp({ quality: 82 })
  .toBuffer();
fs.writeFileSync(outPath, result);
console.log('world background:', outPath, result.length, 'bytes');
