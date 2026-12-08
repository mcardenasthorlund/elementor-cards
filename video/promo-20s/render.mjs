import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = Number(process.env.PORT || 4317);
const args = process.argv.slice(2);
const getArg = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};
const fps = Number(getArg('fps', 60));
const duration = Number(getArg('duration', 20));
const startFrame = Number(getArg('start', 0));
const endFrame = Number(getArg('end', Math.round(fps * duration) - 1));
const singleTime = getArg('time', null);
const outArg = getArg('out', 'frames');
const outDir = path.isAbsolute(outArg)
  ? outArg
  : outArg === 'frames'
    ? path.join(__dirname, 'frames')
    : path.resolve(process.cwd(), outArg);
const quality = Number(getArg('quality', 95));
const pageName = getArg('page', 'index.html');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
};

const server = http.createServer((req, res) => {
  const url = decodeURIComponent(new URL(req.url, `http://127.0.0.1:${PORT}`).pathname);
  let file = path.join(__dirname, url === '/' ? 'index.html' : url);
  if (!file.startsWith(__dirname)) {
    res.writeHead(403).end('forbidden');
    return;
  }
  fs.readFile(file, (err, data) => {
    if (err) {
      res.writeHead(404).end('not found');
      return;
    }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-store',
    });
    res.end(data);
  });
});

await new Promise((resolve) => server.listen(PORT, '127.0.0.1', resolve));
fs.mkdirSync(outDir, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: [
    '--hide-scrollbars',
    '--force-device-scale-factor=1',
    '--disable-lcd-text',
    '--font-render-hinting=none',
    '--autoplay-policy=no-user-gesture-required',
  ],
});

try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1080, height: 1920, deviceScaleFactor: 1 });
  page.on('console', (msg) => {
    if (msg.type() === 'error') console.error('[page]', msg.text());
  });
  page.on('pageerror', (err) => console.error('[pageerror]', err.message));
  await page.goto(`http://127.0.0.1:${PORT}/${pageName}`, { waitUntil: 'networkidle0', timeout: 60000 });

  const preload = [
    'assets/fuego.png', 'assets/agua.png', 'assets/rayo.png', 'assets/tierra.png',
    'assets/aire.png', 'assets/hielo.png', 'assets/luz.png', 'assets/oscuridad.png',
    'assets/gravedad.png', 'assets/fuego-nivel2.png', 'assets/agua-nivel2.png',
    'assets/aire-nivel2.png', 'assets/rayo-nivel2.png', 'assets/hielo-nivel2.png',
    'assets/oscuridad-nivel2.png', 'assets/gravedad-nivel2.png',
    'assets/Logo-Maniac.png', 'assets/qr.png',
  ];
  await page.evaluate(async (list) => {
    await document.fonts.ready;
    await Promise.all(list.map((src) => new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve();
      img.onerror = () => resolve();
      img.src = src;
    })));
    await Promise.all([...document.images].map((img) => (img.decode ? img.decode().catch(() => {}) : Promise.resolve())));
    if (window.fitAllText) window.fitAllText();
  }, preload);

  await page.evaluate((time) => {
    if (window.fitAllText) window.fitAllText();
    window.renderAt(time);
  }, singleTime !== null ? Number(singleTime) : 0);
  if (args.includes('--debug')) {
    const fx = await page.evaluate(() => ({
      flash: getComputedStyle(document.getElementById('flash')).opacity,
      whiteout: getComputedStyle(document.getElementById('whiteout')).opacity,
      scene3: getComputedStyle(document.getElementById('scene3')).opacity,
      scene5: getComputedStyle(document.getElementById('scene5')).opacity,
    }));
    console.log('FX', JSON.stringify(fx));
    const info = await page.evaluate(() => [...document.querySelectorAll('.text-fx')].map((el) => {
      const fill = el.querySelector('.txt-fill');
      const range = document.createRange();
      range.selectNodeContents(fill);
      const cs = getComputedStyle(fill);
      return {
        id: el.id,
        size: el.style.fontSize,
        small: el.dataset.small || '',
        textW: Math.round(range.getBoundingClientRect().width),
        boxW: Math.round(el.getBoundingClientRect().width),
        stroke: cs.webkitTextStrokeWidth,
        fillColor: cs.webkitTextFillColor,
        bg: cs.backgroundImage.slice(0, 80),
        text: fill.textContent,
      };
    }));
    console.log(JSON.stringify(info, null, 2));
  }
  await new Promise((r) => setTimeout(r, 300));

  const frames = singleTime !== null
    ? [Math.round(Number(singleTime) * fps)]
    : Array.from({ length: endFrame - startFrame + 1 }, (_, i) => startFrame + i);
  const total = frames.length;
  let last = performance.now();
  for (let idx = 0; idx < frames.length; idx++) {
    const f = frames[idx];
    const t = f / fps;
    await page.evaluate((time) => window.renderAt(time), t);
    const file = path.join(outDir, `f${String(f).padStart(5, '0')}.jpg`);
    await page.screenshot({
      path: file,
      type: 'jpeg',
      quality,
      clip: { x: 0, y: 0, width: 1080, height: 1920 },
      captureBeyondViewport: false,
    });
    const now = performance.now();
    const done = idx + 1;
    if (done % 20 === 0 || done === total) {
      const eta = ((now - last) / done) * (total - done) / 1000;
      console.log(`frame ${f} (${done}/${total}) eta ${eta.toFixed(1)}s`);
    }
  }
  console.log(`done: ${total} frames -> ${outDir}`);
} finally {
  await browser.close();
  server.close();
}
