import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..', '..');
const require = createRequire(import.meta.url);
const puppeteer = require('../promo-20s/node_modules/puppeteer-core');

const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const FFMPEG =
  process.env.FFMPEG ||
  'C:\\Users\\manue\\AppData\\Local\\Temp\\opencode\\ffmpeg\\ffmpeg-9.1-essentials_build\\bin\\ffmpeg.exe';

const args = process.argv.slice(2);
const getArg = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};

const lang = getArg('lang', 'es');
const fps = Number(getArg('fps', 24));
const duration = 45;
const single = getArg('single', null);
const outFile = path.resolve(
  getArg('out', path.join(ROOT, 'frontend', 'public', 'assets', 'video', `how-to-play-${lang}.mp4`)),
);
const posterFile = path.resolve(
  getArg('poster', path.join(ROOT, 'frontend', 'public', 'assets', 'video', `how-to-play-${lang}.webp`)),
);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
};

const PORT = Number(process.env.PORT || 4331);
const server = http.createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, `http://127.0.0.1:${PORT}`).pathname);
  const rel = pathname.replace(/^\/+/, '');
  const file = path.resolve(ROOT, rel);
  if (!file.startsWith(ROOT)) {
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
const framesDir = fs.mkdtempSync(path.join(os.tmpdir(), `ef-howto-${lang}-`));
fs.mkdirSync(path.dirname(outFile), { recursive: true });

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: [
    '--hide-scrollbars',
    '--force-device-scale-factor=1',
    '--disable-lcd-text',
    '--font-render-hinting=none',
  ],
});

try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 720, deviceScaleFactor: 1 });
  page.on('pageerror', (err) => console.error('[pageerror]', err.message));
  await page.goto(`http://127.0.0.1:${PORT}/video/how-to-play/index.html?lang=${lang}`, {
    waitUntil: 'networkidle0',
    timeout: 60000,
  });
  await page.evaluate(async () => {
    await Promise.all(
      [...document.images].map((img) => (img.decode ? img.decode().catch(() => {}) : Promise.resolve())),
    );
  });

  if (single !== null) {
    await page.evaluate((time) => window.renderAt(Number(time)), single);
    const preview = path.join(os.tmpdir(), `ef-howto-preview-${lang}-${single}.jpg`);
    await page.screenshot({ path: preview, type: 'jpeg', quality: 92 });
    console.log(preview);
  } else {
    const total = Math.round(duration * fps);
    let last = performance.now();
    for (let f = 0; f < total; f += 1) {
      const t = f / fps;
      await page.evaluate((time) => window.renderAt(time), t);
      const file = path.join(framesDir, `f${String(f).padStart(5, '0')}.jpg`);
      await page.screenshot({ path: file, type: 'jpeg', quality: 92 });
      if ((f + 1) % 120 === 0 || f === total - 1) {
        const now = performance.now();
        const eta = (((now - last) / (f + 1)) * (total - f - 1)) / 1000;
        console.log(`${lang}: frame ${f + 1}/${total} eta ${eta.toFixed(1)}s`);
      }
    }

    const music = path.join(ROOT, 'audio-bed.mp3');
    const audioSrc = path.join(ROOT, 'assets', 'audios', 'juego.mp3');
    const fadeOutStart = (duration - 1.5).toFixed(2);
    const result = spawnSync(
      FFMPEG,
      [
        '-y',
        '-v',
        'error',
        '-framerate',
        String(fps),
        '-i',
        path.join(framesDir, 'f%05d.jpg'),
        '-stream_loop',
        '-1',
        '-i',
        audioSrc,
        '-filter_complex',
        `[1:a]atrim=0:${duration},volume=0.16,afade=t=in:st=0:d=1.2,afade=t=out:st=${fadeOutStart}:d=1.5[a]`,
        '-map',
        '0:v',
        '-map',
        '[a]',
        '-c:v',
        'libx264',
        '-preset',
        'medium',
        '-crf',
        '22',
        '-pix_fmt',
        'yuv420p',
        '-r',
        String(fps),
        '-c:a',
        'aac',
        '-b:a',
        '128k',
        '-ar',
        '48000',
        '-t',
        String(duration),
        '-movflags',
        '+faststart',
        outFile,
      ],
      { encoding: 'utf8', maxBuffer: 80 * 1024 * 1024 },
    );
    if (result.status !== 0) {
      console.error(result.stderr || result.stdout);
      throw new Error('ffmpeg failed');
    }

    const poster = spawnSync(
      FFMPEG,
      [
        '-y',
        '-v',
        'error',
        '-ss',
        '7.2',
        '-i',
        outFile,
        '-frames:v',
        '1',
        '-c:v',
        'libwebp',
        '-quality',
        '88',
        posterFile,
      ],
      { encoding: 'utf8' },
    );
    if (poster.status !== 0) console.warn(poster.stderr || 'No se pudo generar el poster');
    console.log(`Generado ${outFile} y ${posterFile}`);
  }
} finally {
  await browser.close();
  server.close();
  fs.rmSync(framesDir, { recursive: true, force: true });
}
