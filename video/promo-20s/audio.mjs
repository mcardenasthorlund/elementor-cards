import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FFMPEG = process.env.FFMPEG || 'C:\\Users\\manue\\AppData\\Local\\Temp\\opencode\\ffmpeg\\ffmpeg-9.1-essentials_build\\bin\\ffmpeg.exe';
const FFPROBE = process.env.FFPROBE || FFMPEG.replace(/ffmpeg\.exe$/i, 'ffprobe.exe');
const SR = 48000;
const DURATION = 20;
const N = SR * DURATION;

const run = (args, label) => {
  const res = spawnSync(FFMPEG, args, { encoding: 'utf8', maxBuffer: 80 * 1024 * 1024 });
  if (res.status !== 0) {
    console.error(res.stderr || res.stdout);
    throw new Error(`ffmpeg failed: ${label}`);
  }
};

// ---------------------------------------------------------------------------
// Music bed: last 20 seconds of "Strength of the Titans" by Kevin MacLeod
// (incompetech.com, CC BY 4.0). Trim, fade and normalize.
// ---------------------------------------------------------------------------
const musicSrc = path.join(__dirname, 'audio', 'strength-of-the-titans.mp3');
const musicWav = path.join(__dirname, 'audio', 'music.wav');
if (!fs.existsSync(musicSrc)) throw new Error('Missing music source: ' + musicSrc);
run([
  '-y', '-v', 'error',
  '-ss', '41.8', '-t', '20.2', '-i', musicSrc,
  '-af', 'volume=1.05,afade=t=in:st=0:d=0.35,afade=t=out:st=18.0:d=2.0',
  '-ar', String(SR), '-ac', '2', '-c:a', 'pcm_s16le', musicWav,
], 'music trim');

// ---------------------------------------------------------------------------
// Tiny WAV helpers
// ---------------------------------------------------------------------------
function readWav(file) {
  const buf = fs.readFileSync(file);
  let offset = 12;
  let fmt = null;
  let data = null;
  while (offset < buf.length - 8) {
    const id = buf.toString('ascii', offset, offset + 4);
    const size = buf.readUInt32LE(offset + 4);
    if (id === 'fmt ') {
      fmt = {
        audioFormat: buf.readUInt16LE(offset + 8),
        channels: buf.readUInt16LE(offset + 10),
        sampleRate: buf.readUInt32LE(offset + 12),
        bits: buf.readUInt16LE(offset + 22),
      };
    } else if (id === 'data') {
      data = buf.subarray(offset + 8, offset + 8 + size);
      break;
    }
    offset += 8 + size + (size % 2);
  }
  if (!fmt || !data) throw new Error('Unsupported WAV: ' + file);
  const bytes = fmt.bits / 8;
  const channels = fmt.channels;
  const frames = Math.floor(data.length / (bytes * channels));
  const out = [new Float32Array(frames), new Float32Array(frames)];
  for (let i = 0; i < frames; i++) {
    for (let c = 0; c < 2; c++) {
      const p = (i * channels + Math.min(c, channels - 1)) * bytes;
      let v;
      if (fmt.bits === 16) v = data.readInt16LE(p) / 32768;
      else if (fmt.bits === 24) v = ((data.readUInt8(p) | (data.readUInt8(p + 1) << 8) | (data.readInt8(p + 2) << 16)) << 8) / 2147483648;
      else v = data.readInt32LE(p) / 2147483648;
      out[c][i] = v;
    }
  }
  return out;
}

function writeWav(file, left, right) {
  const frames = Math.min(left.length, right.length);
  const data = Buffer.alloc(frames * 4);
  for (let i = 0; i < frames; i++) {
    const l = Math.max(-1, Math.min(1, left[i]));
    const r = Math.max(-1, Math.min(1, right[i]));
    data.writeInt16LE(Math.round(l * 32767), i * 4);
    data.writeInt16LE(Math.round(r * 32767), i * 4 + 2);
  }
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(2, 22);
  header.writeUInt32LE(SR, 24);
  header.writeUInt32LE(SR * 4, 28);
  header.writeUInt16LE(4, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(data.length, 40);
  fs.writeFileSync(file, Buffer.concat([header, data]));
}

const music = readWav(musicWav);
const L = new Float32Array(N);
const R = new Float32Array(N);
const add = (i, l, r) => {
  if (i < 0 || i >= N) return;
  L[i] += l;
  R[i] += r;
};

// ---------------------------------------------------------------------------
// SFX synthesis
// ---------------------------------------------------------------------------
let rngState = 0x9e3779b9;
const noise = () => {
  rngState ^= rngState << 13;
  rngState ^= rngState >>> 17;
  rngState ^= rngState << 5;
  return ((rngState >>> 0) / 4294967296) * 2 - 1;
};

function boom(t, gain = 0.6) {
  const start = Math.floor(t * SR);
  const len = Math.floor(1.5 * SR);
  for (let i = 0; i < len; i++) {
    const x = i / SR;
    const env = Math.exp(-x / 0.32);
    const f = 48 - 18 * x;
    const s = Math.sin(2 * Math.PI * (f * x - 6 * x * x)) * env * gain;
    const click = (i < 220 ? (1 - i / 220) * 0.35 : 0) * noise();
    add(start + i, s + click, s + click * 0.9);
  }
}

function whoosh(t, dur = 0.38, gain = 0.3, pan = 0) {
  const start = Math.floor(t * SR);
  const len = Math.floor(dur * SR);
  let lp = 0;
  let prev = 0;
  for (let i = 0; i < len; i++) {
    const x = i / len;
    const env = Math.sin(Math.PI * x) ** 1.7;
    const n = noise();
    const hp = n - prev;
    prev = n;
    lp = lp * 0.86 + hp * 0.14;
    const body = Math.sin(2 * Math.PI * (180 + 900 * x) * (i / SR)) * 0.12;
    const s = (lp * 0.9 + body) * env * gain;
    add(start + i, s * (1 - Math.max(0, pan) * 0.3), s * (1 + Math.min(0, pan) * 0.3));
  }
}

function impact(t, gain = 0.5) {
  const start = Math.floor(t * SR);
  const len = Math.floor(0.55 * SR);
  for (let i = 0; i < len; i++) {
    const x = i / SR;
    const env = Math.exp(-x / 0.16);
    const s = (Math.sin(2 * Math.PI * 72 * x) * 0.7 + noise() * 0.3) * env * gain;
    add(start + i, s, s * 0.94);
  }
}

function click(t, gain = 0.18, freq = 1800) {
  const start = Math.floor(t * SR);
  const len = Math.floor(0.035 * SR);
  for (let i = 0; i < len; i++) {
    const x = i / SR;
    const env = Math.exp(-x / 0.007);
    const s = (Math.sin(2 * Math.PI * freq * x) * 0.5 + noise() * 0.5) * env * gain;
    add(start + i, s, s);
  }
}

function dice(t) {
  const gaps = [0, 0.07, 0.13, 0.2, 0.27, 0.33, 0.4];
  gaps.forEach((g, i) => click(t + g, 0.13 + (i % 3) * 0.02, 1500 + i * 160));
  impact(t + 0.45, 0.2);
}

function riser(t, dur = 0.8, gain = 0.24) {
  const start = Math.floor(t * SR);
  const len = Math.floor(dur * SR);
  for (let i = 0; i < len; i++) {
    const x = i / len;
    const env = x * x;
    const f = 130 + 1100 * x * x;
    const s = Math.sin(2 * Math.PI * f * (i / SR)) * env * gain;
    add(start + i, s, s * 0.92);
  }
}

function chime(t, freq = 880, gain = 0.12, dur = 0.9, pan = 0) {
  const start = Math.floor(t * SR);
  const len = Math.floor(dur * SR);
  for (let i = 0; i < len; i++) {
    const x = i / SR;
    const env = Math.exp(-x / (dur * 0.28));
    const s = (Math.sin(2 * Math.PI * freq * x) + Math.sin(2 * Math.PI * freq * 2 * x) * 0.35 + Math.sin(2 * Math.PI * freq * 3 * x) * 0.15) * env * gain;
    add(start + i, s * (1 - pan * 0.35), s * (1 + pan * 0.35));
  }
}

function shimmer(t, gain = 0.16) {
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => chime(t + i * 0.035, f, gain, 2.2, (i - 1.5) * 0.25));
}

function fire(t, dur = 0.6, gain = 0.2) {
  const start = Math.floor(t * SR);
  const len = Math.floor(dur * SR);
  let lp = 0;
  for (let i = 0; i < len; i++) {
    const x = i / len;
    const env = Math.sin(Math.PI * x) ** 1.3;
    const n = noise();
    lp = lp * 0.92 + n * 0.08;
    const crackle = (i % 997 < 4 ? 0.6 : 0) * noise();
    const s = (lp * 0.8 + crackle) * env * gain;
    add(start + i, s, s * 0.9);
  }
}

function zap(t, gain = 0.25) {
  const start = Math.floor(t * SR);
  const len = Math.floor(0.28 * SR);
  for (let i = 0; i < len; i++) {
    const x = i / SR;
    const env = Math.exp(-x / 0.08);
    const s = (noise() * 0.7 + Math.sin(2 * Math.PI * 2200 * x) * 0.3) * env * gain;
    add(start + i, s, s);
  }
}

// ---------------------------------------------------------------------------
// Sound design timeline
// ---------------------------------------------------------------------------
boom(0.0, 0.75);
whoosh(0.28, 0.45, 0.28, -0.4);
impact(0.62, 0.32);
whoosh(0.95, 0.32, 0.18, 0.5);
impact(1.23, 0.28);
whoosh(1.35, 0.4, 0.22, -0.4);
impact(1.55, 0.2);
whoosh(2.5, 0.4, 0.26, 0.4);

// deployment
whoosh(2.95, 0.35, 0.18, -0.5);
click(3.2, 0.08, 1200);
click(3.27, 0.08, 1400);
whoosh(3.38, 0.3, 0.2, 0.4);
click(3.55, 0.08, 1600);
click(3.62, 0.08, 1800);
dice(3.9);
impact(4.5, 0.38);
whoosh(4.62, 0.3, 0.2, -0.4);
impact(4.82, 0.45);
whoosh(5.25, 0.3, 0.2, 0.4);

// fusion triptych
riser(5.55, 0.75, 0.22);
fire(5.62, 0.8, 0.12);
impact(6.12, 0.38);
shimmer(6.18, 0.1);
whoosh(6.42, 0.32, 0.16, -0.5);
impact(6.7, 0.26);
chime(6.82, 1046.5, 0.08, 1.1, 0.35);

// board mayhem
whoosh(7.18, 0.4, 0.25, -0.5);
fire(7.55, 0.45, 0.16);
whoosh(7.9, 0.3, 0.16, 0.5);
zap(8.2, 0.22);
impact(8.32, 0.38);
whoosh(8.55, 0.25, 0.16, -0.6);
whoosh(8.68, 0.25, 0.16, 0.6);
whoosh(8.82, 0.25, 0.16, -0.6);
whoosh(8.96, 0.25, 0.16, 0.6);
whoosh(9.1, 0.25, 0.16, -0.6);
impact(9.24, 0.5);
riser(9.05, 0.35, 0.2);

// pizza reveal arpeggio (16 notes)
const notes = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1046.5, 880, 783.99, 659.25, 587.33, 523.25, 659.25, 783.99];
for (let i = 0; i < 16; i++) {
  chime(9.72 + i * 0.205, notes[i], 0.055, 0.55, i % 2 ? 0.6 : -0.6);
}
impact(13.25, 0.62);
shimmer(13.28, 0.2);
chime(13.5, 1567.98, 0.08, 1.5, 0);
whoosh(13.2, 0.35, 0.2, 0);
click(14.78, 0.1, 2400);
chime(14.8, 1046.5, 0.07, 0.7, 0.2);

// outro
shimmer(18.35, 0.08);
chime(18.4, 659.25, 0.05, 1.8, 0);

// ---------------------------------------------------------------------------
// Voiceover (Edge neural, es-ES-AlvaroNeural, pitched down)
// ---------------------------------------------------------------------------
const voDir = path.join(__dirname, 'audio', 'vo-jorge');
const voLines = [
  { id: 'line1a', t: 0.55 },
  { id: 'line1b', t: 2.85 },
  { id: 'line3', t: 5.90 },
  { id: 'line4', t: 8.35 },
  { id: 'line5a', t: 13.30 },
  { id: 'line5b', t: 15.62 },
  { id: 'line6', t: 18.02, tempo: 1.16 },
];
const vo = new Float32Array(N);
for (const line of voLines) {
  const mp3 = path.join(voDir, line.id, 'audio.mp3');
  const wav = path.join(voDir, line.id, 'voice.wav');
  if (!fs.existsSync(mp3)) throw new Error('Missing voice line: ' + mp3);
  run([
    '-y', '-v', 'error', '-i', mp3,
    '-af', `highpass=f=70,equalizer=f=105:t=q:w=1.0:g=5,equalizer=f=340:t=q:w=1.2:g=-2.5,equalizer=f=2800:t=q:w=1.0:g=2.5,acompressor=threshold=-18dB:ratio=3.5:attack=5:release=80${line.tempo ? ',atempo=' + line.tempo : ''}`,
    '-ar', String(SR), '-ac', '1', '-c:a', 'pcm_s16le', wav,
  ], 'voice ' + line.id);
  const [v] = readWav(wav);
  const start = Math.floor(line.t * SR);
  for (let i = 0; i < v.length && start + i < N; i++) {
    vo[start + i] += v[i] * 0.96;
  }
}

// smooth envelope from the voice track, used to duck the music bed
const env = new Float32Array(N);
let e = 0;
for (let i = 0; i < N; i++) {
  const x = Math.abs(vo[i]);
  e = x > e ? e + (x - e) * 0.22 : e * 0.9994;
  env[i] = Math.min(1, e * 2.2);
}
const rev = new Float32Array(N);
for (let i = 0; i < N; i++) {
  if (i > 1800) rev[i] += vo[i - 1800] * 0.12;
  if (i > 3600) rev[i] += vo[i - 3600] * 0.07;
  if (i > 5400) rev[i] += vo[i - 5400] * 0.04;
}

// ---------------------------------------------------------------------------
// Mix and master
// ---------------------------------------------------------------------------
const mixL = new Float32Array(N);
const mixR = new Float32Array(N);
for (let i = 0; i < N; i++) {
  const duck = 1 - 0.38 * env[i];
  const bedL = (music[0][i] * 0.82 + L[i] * 0.74) * duck;
  const bedR = (music[1][i] * 0.82 + R[i] * 0.74) * duck;
  mixL[i] = bedL + vo[i] * 2.35 + rev[i] * 0.28;
  mixR[i] = bedR + vo[i] * 2.35 + rev[i] * 0.30;
}
writeWav(path.join(__dirname, 'audio', 'mix-prewav.wav'), mixL, mixR);

const pre = path.join(__dirname, 'audio', 'mix-prewav.wav');
const out = path.join(__dirname, 'audio', 'mix.wav');
run([
  '-y', '-v', 'error', '-i', pre,
  '-af', 'alimiter=limit=0.94,loudnorm=I=-14:TP=-1.5:LRA=11',
  '-ar', String(SR), '-ac', '2', '-t', '20', '-c:a', 'pcm_s16le', out,
], 'master');

const probe = spawnSync(FFPROBE, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', out], { encoding: 'utf8' });
console.log('audio mix ready:', out, 'duration', (probe.stdout || '').trim());
