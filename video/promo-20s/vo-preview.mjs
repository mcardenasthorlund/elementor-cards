import fs from 'node:fs';

const SR = 48000;
const N = SR * 20;
const lines = [
  ['line1a', 0.55],
  ['line1b', 2.85],
  ['line3', 5.9],
  ['line4', 8.35],
  ['line5', 13.2],
  ['line6', 18.02],
];

function readWav(file) {
  const b = fs.readFileSync(file);
  let o = 12;
  let fmt = null;
  let data = null;
  while (o < b.length - 8) {
    const id = b.toString('ascii', o, o + 4);
    const sz = b.readUInt32LE(o + 4);
    if (id === 'fmt ') fmt = { ch: b.readUInt16LE(o + 10), sr: b.readUInt32LE(o + 12), bits: b.readUInt16LE(o + 22) };
    else if (id === 'data') { data = b.subarray(o + 8, o + 8 + sz); break; }
    o += 8 + sz + (sz % 2);
  }
  const n = Math.floor(data.length / (fmt.ch * fmt.bits / 8));
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = data.readInt16LE(i * 2) / 32768;
  return out;
}

const L = new Float32Array(N);
const R = new Float32Array(N);
for (const [id, t] of lines) {
  const d = readWav(`video/promo-20s/audio/vo-jorge/${id}/voice.wav`);
  const s = Math.floor(t * SR);
  for (let i = 0; i < d.length && s + i < N; i++) {
    L[s + i] += d[i] * 2.45;
    R[s + i] += d[i] * 2.45;
  }
}
let peak = 0;
for (let i = 0; i < N; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
const lim = peak > 0.9 ? 0.9 / peak : 1;
const buf = Buffer.alloc(N * 4);
for (let i = 0; i < N; i++) {
  buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i] * lim)) * 32767), i * 4);
  buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i] * lim)) * 32767), i * 4 + 2);
}
const h = Buffer.alloc(44);
h.write('RIFF', 0);
h.writeUInt32LE(36 + buf.length, 4);
h.write('WAVE', 8);
h.write('fmt ', 12);
h.writeUInt32LE(16, 16);
h.writeUInt16LE(1, 20);
h.writeUInt16LE(2, 22);
h.writeUInt32LE(SR, 24);
h.writeUInt32LE(SR * 4, 28);
h.writeUInt16LE(4, 32);
h.writeUInt16LE(16, 34);
h.write('data', 36);
h.writeUInt32LE(buf.length, 40);
fs.writeFileSync('video/promo-20s/audio/vo-jorge-preview.wav', Buffer.concat([h, buf]));
console.log('peak', peak, 'limiter', lim);
