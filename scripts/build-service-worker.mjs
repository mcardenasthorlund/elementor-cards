import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const templatePath = path.join(root, 'frontend', 'service-worker.template.js');
const outputPath = path.join(root, 'frontend', 'public', 'ngsw-worker.js');
const packagePath = path.join(root, 'package.json');

const template = readFileSync(templatePath, 'utf8');
const pkg = JSON.parse(readFileSync(packagePath, 'utf8'));
const version = `${pkg.version ?? '0.0.0'}-${Date.now()}`;

const output = template.replaceAll('__SW_VERSION__', version);
writeFileSync(outputPath, output, 'utf8');

console.log(`Service worker generado: ${path.relative(root, outputPath)} (${version})`);
