import QRCode from 'qrcode';
import fs from 'node:fs';
const url = 'https://elementfights.misappsfantasticas.cloud/';
await QRCode.toFile('video/promo-20s/assets/qr.png', url, {
  errorCorrectionLevel: 'H',
  margin: 1,
  width: 720,
  color: { dark: '#081018', light: '#fff7e6' }
});
await QRCode.toString(url, { type: 'svg', errorCorrectionLevel: 'H', margin: 1, color: { dark: '#081018', light: '#fff7e6' } }).then(svg => fs.writeFileSync('video/promo-20s/assets/qr.svg', svg));
console.log('QR generated');
