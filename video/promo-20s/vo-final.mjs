import fs from 'node:fs';
import path from 'node:path';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
const lines = [
  { id: 'line1a', text: 'Ocho elementos.' },
  { id: 'line1b', text: 'Un solo campeón.' },
  { id: 'line3', text: 'Fusiona tu poder.' },
  { id: 'line4', text: 'Solo uno dominará.' },
  { id: 'line5a', text: 'Element Fights.' },
  { id: 'line5b', text: 'Comienza la batalla.' },
  { id: 'line6', text: 'Maniac Studio.' },
];
const voices = [
  { id: 'jorge', voice: 'es-MX-JorgeNeural' },
  { id: 'gonzalo', voice: 'es-CO-GonzaloNeural' },
];
for (const v of voices) {
  const tts = new MsEdgeTTS({ connectionTimeoutMs: 30000, synthesisTimeoutMs: 60000 });
  await tts.setMetadata(v.voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
  for (const line of lines) {
    const dir = path.resolve('video/promo-20s/audio', `vo-${v.id}`, line.id);
    fs.mkdirSync(dir, { recursive: true });
    await tts.toFile(dir, line.text, { pitch: '-28Hz', rate: 0.87 });
    console.log(v.id, line.id);
  }
}
console.log('final voice lines ready');
