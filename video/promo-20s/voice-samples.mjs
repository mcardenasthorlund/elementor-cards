import fs from 'node:fs';
import path from 'node:path';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
const voices = [
  { id: 'alvaro', voice: 'es-ES-AlvaroNeural', label: 'Álvaro (España)' },
  { id: 'jorge', voice: 'es-MX-JorgeNeural', label: 'Jorge (México)' },
  { id: 'gonzalo', voice: 'es-CO-GonzaloNeural', label: 'Gonzalo (Colombia)' },
];
const text = 'Solo uno dominará. Element Fights. Comienza la batalla.';
const outDir = path.resolve('assets/video/voice-samples');
fs.mkdirSync(outDir, { recursive: true });
const tts = new MsEdgeTTS({ connectionTimeoutMs: 30000, synthesisTimeoutMs: 60000 });
for (const v of voices) {
  await tts.setMetadata(v.voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
  const dir = path.join(outDir, v.id);
  fs.mkdirSync(dir, { recursive: true });
  const { audioFilePath } = await tts.toFile(dir, text, { pitch: '-28Hz', rate: 0.87 });
  fs.copyFileSync(audioFilePath, path.join(outDir, `voice-${v.id}.mp3`));
  console.log(v.id, v.voice);
}
fs.writeFileSync(path.join(outDir, 'index.html'), `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><title>Muestras de voz</title>
<style>body{background:#080b12;color:#f5e7c4;font-family:system-ui,Segoe UI,sans-serif;padding:40px;max-width:760px;margin:auto}h1{font-size:26px}section{margin:22px 0;padding:18px;border:1px solid #3a3020;border-radius:14px;background:#0e1420}audio{width:100%;margin-top:10px}a{color:#f2bf4c}code{color:#9fd0ff}</style></head>
<body><h1>Muestras de voz — Element Fights</h1>
<p>Misma frase, mismo pitch (−28 Hz) y misma velocidad (0,87). Elige la que más te guste.</p>
<section><strong>Álvaro (España)</strong><br><small>es-ES-AlvaroNeural</small><audio controls src="voice-alvaro.mp3"></audio></section>
<section><strong>Jorge (México)</strong><br><small>es-MX-JorgeNeural</small><audio controls src="voice-jorge.mp3"></audio></section>
<section><strong>Gonzalo (Colombia)</strong><br><small>es-CO-GonzaloNeural</small><audio controls src="voice-gonzalo.mp3"></audio></section>
<p>Cuando elijas, la voz final irá más grave y más lenta que antes, y con más presencia sobre la música.</p>
</body></html>`);
console.log('samples ready');
