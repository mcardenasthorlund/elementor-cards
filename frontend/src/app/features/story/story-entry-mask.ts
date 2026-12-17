function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Máscara CSS con forma de título: opaca fuera de las letras y transparente
 * dentro, para dejar ver la capa fija del mundo a través de la tipografía.
 */
export function buildStoryEntryMask(title: string, width: number, height: number): string {
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));
  const text = escapeXml(title.toUpperCase());
  const chars = Math.max(1, title.length);
  const fontSize = Math.max(20, Math.min(h * 0.24, (w * 0.84) / (chars * 0.78)));
  const cx = (w / 2).toFixed(1);
  const cy = (h / 2).toFixed(1);
  const letterSpacing = (fontSize * 0.02).toFixed(2);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
    <defs>
      <mask id="story-entry-text-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="${w}" height="${h}">
        <rect width="${w}" height="${h}" fill="#ffffff"/>
        <text x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="central" font-family="Arial Black, Arial, Helvetica, sans-serif" font-weight="900" font-size="${fontSize.toFixed(1)}" letter-spacing="${letterSpacing}" fill="#000000">${text}</text>
      </mask>
    </defs>
    <rect width="${w}" height="${h}" fill="#000000" mask="url(#story-entry-text-mask)"/>
  </svg>`;

  return `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}")`;
}
