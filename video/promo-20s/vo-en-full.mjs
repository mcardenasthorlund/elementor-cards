import fs from 'node:fs';
import path from 'node:path';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
const lines = [
  { id: 'line1', text: 'Eight elements. One true champion.' },
  { id: 'line2', text: 'Deploy. Risk it.' },
  { id: 'line3', text: 'Fuse your power.' },
  { id: 'line4', text: 'Only one will rule.' },
  { id: 'line5', text: 'Elemental Fights.' },
  { id: 'line6', text: 'The battle begins.' },
  { id: 'line7', text: 'Maniac Studio.' },
];
const tts = new MsEdgeTTS({ connectionTimeoutMs: 30000, synthesisTimeoutMs: 60000 });
await tts.setMetadata('en-US-AndrewNeural', OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
for (const line of lines) {
  const dir = path.resolve('video/promo-20s/audio/vo-en-full', line.id);
  fs.mkdirSync(dir, { recursive: true });
  await tts.toFile(dir, line.text, { pitch: '-22Hz', rate: 0.9 });
  console.log(line.id);
}
